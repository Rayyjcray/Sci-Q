-- Apply after the existing migrations. All game mutations are authenticated RPCs.
BEGIN;

-- Repair the signup trigger replaced by the manual-signup migration: email is required.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  INSERT INTO public.profiles(id, email, display_name, role)
  VALUES (new.id, coalesce(new.email, ''), coalesce(nullif(trim(new.raw_user_meta_data->>'display_name'), ''),
    nullif(trim(new.raw_user_meta_data->>'full_name'), ''), split_part(new.email, '@', 1)), 'student')
  ON CONFLICT (id) DO NOTHING;
  RETURN new;
END $$;

-- Direct profile edits cannot change role; trusted admin RPCs still can.
CREATE OR REPLACE FUNCTION public.protect_profile_role()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF current_user IN ('anon','authenticated') THEN new.role:=old.role; END IF;
  RETURN new;
END $$;

CREATE TABLE public.player_settings (
  student_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  theme text CHECK (theme IN ('light', 'dark')),
  mute boolean NOT NULL DEFAULT false,
  chapter_id uuid REFERENCES public.chapters(id) ON DELETE SET NULL
);
ALTER TABLE public.player_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.player_settings FROM public, anon, authenticated;

CREATE TABLE private.chapter_codes (
  chapter_id uuid PRIMARY KEY REFERENCES public.chapters(id) ON DELETE CASCADE,
  code text NOT NULL UNIQUE,
  CHECK (length(code) >= 6)
);
CREATE TABLE private.game_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  quest_id uuid NOT NULL REFERENCES public.quests(id) ON DELETE CASCADE,
  attempt_id uuid NOT NULL REFERENCES public.student_attempts(id) ON DELETE CASCADE,
  questions jsonb NOT NULL,
  state jsonb NOT NULL,
  finished boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX game_one_active_run ON private.game_runs(student_id) WHERE NOT finished;
REVOKE ALL ON private.chapter_codes, private.game_runs FROM public, anon, authenticated;

ALTER TABLE public.accessories ADD COLUMN equip_key text UNIQUE CHECK (equip_key IN ('hat', 'gl', 'cape'));
ALTER TABLE public.accessories ADD COLUMN unlock_level integer NOT NULL DEFAULT 1 CHECK (unlock_level > 0);
INSERT INTO public.accessories(name, category, rarity, image_path, equip_key, unlock_level)
VALUES ('Red cap', 'hat', 'common', '/favicon.svg', 'hat', 1),
       ('Lab goggles', 'accessory', 'rare', '/favicon.svg', 'gl', 2),
       ('Gold cape', 'clothes', 'mythic', '/favicon.svg', 'cape', 3)
ON CONFLICT (name) DO UPDATE SET equip_key = excluded.equip_key, unlock_level = excluded.unlock_level;

-- One source of truth for the 20 EXP level rule (also used by existing bulk scoring).
CREATE FUNCTION private.game_level() RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN new.level := floor(new.cumulative_xp / 20)::integer + 1; RETURN new; END $$;
CREATE TRIGGER game_level BEFORE INSERT OR UPDATE ON public.student_levels
FOR EACH ROW EXECUTE FUNCTION private.game_level();
UPDATE public.student_levels SET level = floor(cumulative_xp / 20)::integer + 1;

CREATE FUNCTION private.game_user() RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE u uuid := auth.uid();
BEGIN
  IF u IS NULL OR NOT EXISTS (SELECT 1 FROM auth.users WHERE id=u AND lower(email) ~ '^[^[:space:]@]+@aup[.]edu[.]ph$') THEN
    RAISE EXCEPTION 'Sign in with your school account.';
  END IF;
  RETURN u;
END $$;

CREATE FUNCTION private.game_quests(p_chapter uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT coalesce(jsonb_agg(item ORDER BY is_boss, line_order, sort_order, id), '[]'::jsonb) FROM (
    SELECT q.id, q.is_boss, ql.sort_order line_order, q.sort_order,
      jsonb_build_object('id',q.id,'title',q.title,'boss',q.is_boss,'xp',q.xp_value,
        'maxAttempts',q.max_attempts,'attempts',coalesce(sp.attempts_used,0),
        'questionCount',(SELECT count(*) FROM public.questions WHERE quest_id=q.id),
        'supported',q.quest_type IN ('multiple_choice','true_false','short_answer'),
        'status',CASE WHEN sp.status='completed' THEN 'done'
          WHEN NOT EXISTS (
            SELECT 1 FROM public.quests prev JOIN public.questlines pl ON pl.id=prev.questline_id
            LEFT JOIN public.student_progress pp ON pp.quest_id=prev.id AND pp.student_id=auth.uid()
            WHERE pl.chapter_id=p_chapter AND prev.is_published
              AND (prev.is_boss,pl.sort_order,prev.sort_order,prev.id)<(q.is_boss,ql.sort_order,q.sort_order,q.id)
              AND coalesce(pp.status::text,'locked')<>'completed'
          ) AND NOT EXISTS (
            SELECT 1 FROM public.quest_prerequisites pr
            LEFT JOIN public.student_progress pp ON pp.quest_id=pr.prerequisite_quest_id AND pp.student_id=auth.uid()
            WHERE pr.quest_id=q.id AND coalesce(pp.status::text,'locked')<>'completed'
          ) THEN 'now' ELSE 'lock' END) item
    FROM public.quests q JOIN public.questlines ql ON ql.id=q.questline_id
    LEFT JOIN public.student_progress sp ON sp.quest_id=q.id AND sp.student_id=auth.uid()
    WHERE ql.chapter_id=p_chapter AND q.is_published
  ) quests;
$$;

-- Return answer keys only for questions already answered, never future questions.
CREATE FUNCTION private.game_payload(p_run uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT r.state || jsonb_build_object('sessionId',r.id,'qs',(
    SELECT jsonb_agg((q - 'accepted') || CASE
      WHEN (pos-1)<(r.state->>'i')::integer OR ((pos-1)=(r.state->>'i')::integer AND r.state->'ans'<>'null'::jsonb)
        THEN '{}'::jsonb
      ELSE jsonb_build_object('a',CASE WHEN q->>'t'='sa' THEN '""'::jsonb ELSE '-1'::jsonb END,'f','') END ORDER BY pos)
    FROM jsonb_array_elements(r.questions) WITH ORDINALITY v(q,pos)
  )) FROM private.game_runs r WHERE r.id=p_run AND r.student_id=auth.uid();
$$;

CREATE FUNCTION public.game_dashboard(p_chapter uuid DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE u uuid := private.game_user(); c uuid; result jsonb; xp numeric;
BEGIN
  INSERT INTO public.profiles(id,email,display_name,role)
    SELECT id,email,coalesce(nullif(raw_user_meta_data->>'display_name',''),split_part(email,'@',1)),'student'
    FROM auth.users WHERE id=u ON CONFLICT DO NOTHING;
  INSERT INTO public.student_levels(student_id) VALUES(u) ON CONFLICT DO NOTHING;
  INSERT INTO public.player_settings(student_id) VALUES(u) ON CONFLICT DO NOTHING;
  IF p_chapter IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.chapter_enrollments ce JOIN public.chapters ch ON ch.id=ce.chapter_id
    WHERE ce.student_id=u AND ce.chapter_id=p_chapter AND ce.is_active AND ch.is_published
  ) THEN RAISE EXCEPTION 'You are not enrolled in that chapter.'; END IF;
  SELECT coalesce(p_chapter,(SELECT chapter_id FROM public.player_settings WHERE student_id=u)) INTO c;
  IF c IS NULL OR NOT EXISTS (SELECT 1 FROM public.chapter_enrollments ce JOIN public.chapters ch ON ch.id=ce.chapter_id
    WHERE ce.student_id=u AND ce.chapter_id=c AND ce.is_active AND ch.is_published) THEN
    SELECT ce.chapter_id INTO c FROM public.chapter_enrollments ce JOIN public.chapters ch ON ch.id=ce.chapter_id
    WHERE ce.student_id=u AND ce.is_active AND ch.is_published ORDER BY ch.sort_order,ch.id LIMIT 1;
  END IF;
  UPDATE public.player_settings SET chapter_id=c WHERE student_id=u;
  SELECT cumulative_xp INTO xp FROM public.student_levels WHERE student_id=u;
  INSERT INTO public.student_accessories(student_id,accessory_id,equipped)
    SELECT u,a.id,a.equip_key='hat' FROM public.accessories a
    WHERE a.is_active AND a.equip_key IS NOT NULL AND a.unlock_level<=floor(xp/20)+1
    ON CONFLICT DO NOTHING;
  SELECT jsonb_build_object(
    'userId',u,'name',p.display_name,'role',CASE WHEN p.role::text='student' THEN 'student' ELSE 'master' END,
    'exp',xp,'theme',s.theme,'mute',s.mute,'chapterId',c,
    'chapters',coalesce((SELECT jsonb_agg(jsonb_build_object('id',ch.id,'title',ch.title,'totalXp',ch.total_xp) ORDER BY ch.sort_order,ch.id)
      FROM public.chapters ch JOIN public.chapter_enrollments ce ON ce.chapter_id=ch.id
      WHERE ce.student_id=u AND ce.is_active AND ch.is_published),'[]'::jsonb),
    'quests',private.game_quests(c),
    'chapterXp',coalesce((SELECT chapter_xp FROM public.student_chapter_stats WHERE student_id=u AND chapter_id=c),0),
    'inventory',coalesce((SELECT jsonb_agg(jsonb_build_object('id',a.id,'key',a.equip_key,'name',a.name,
      'level',a.unlock_level,'owned',sa.student_id IS NOT NULL,'equipped',coalesce(sa.equipped,false)) ORDER BY a.unlock_level,a.name)
      FROM public.accessories a LEFT JOIN public.student_accessories sa ON sa.accessory_id=a.id AND sa.student_id=u
      WHERE a.is_active AND a.equip_key IS NOT NULL),'[]'::jsonb),
    'play',(SELECT private.game_payload(id) FROM private.game_runs WHERE student_id=u AND NOT finished),
    'leaderboard',coalesce((SELECT jsonb_agg(row_to_json(lb) ORDER BY lb.rank,lb.id) FROM (
      SELECT sc.student_id id,p2.display_name name,sc.chapter_xp score,
        rank() OVER (ORDER BY sc.chapter_xp DESC,sc.total_attempts_used,sc.boss_completed_at NULLS LAST) rank,
        sc.student_id=u you FROM public.student_chapter_stats sc JOIN public.profiles p2 ON p2.id=sc.student_id
        JOIN public.chapter_enrollments ce ON ce.chapter_id=sc.chapter_id AND ce.student_id=sc.student_id AND ce.is_active
      WHERE sc.chapter_id=c) lb),'[]'::jsonb),
    'overall',coalesce((SELECT jsonb_agg(row_to_json(lb) ORDER BY lb.rank,lb.id) FROM (
      SELECT sl.student_id id,p2.display_name name,sl.cumulative_xp score,
        rank() OVER (ORDER BY sl.cumulative_xp DESC) rank,sl.student_id=u you
      FROM public.student_levels sl JOIN public.profiles p2 ON p2.id=sl.student_id
      WHERE sl.student_id=u OR EXISTS(SELECT 1 FROM public.chapter_enrollments mine JOIN public.chapter_enrollments peer ON peer.chapter_id=mine.chapter_id
        WHERE mine.student_id=u AND peer.student_id=sl.student_id AND mine.is_active AND peer.is_active)) lb),'[]'::jsonb)
  ) INTO result FROM public.profiles p JOIN public.player_settings s ON s.student_id=p.id WHERE p.id=u;
  RETURN result;
END $$;

CREATE FUNCTION public.game_join_chapter(p_code text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE u uuid := private.game_user(); c uuid;
BEGIN
  IF (SELECT role::text FROM public.profiles WHERE id=u)<>'student' THEN RAISE EXCEPTION 'Only students can join chapters.'; END IF;
  SELECT cc.chapter_id INTO c FROM private.chapter_codes cc JOIN public.chapters ch ON ch.id=cc.chapter_id
    JOIN public.campaigns ca ON ca.id=ch.campaign_id
    WHERE cc.code=upper(trim(p_code)) AND ch.is_published AND ca.is_published;
  IF c IS NULL THEN RAISE EXCEPTION 'That enrollment code is invalid or the chapter is not published.'; END IF;
  INSERT INTO public.chapter_enrollments(chapter_id,student_id,enrollment_code) VALUES(c,u,upper(trim(p_code)))
    ON CONFLICT(chapter_id,student_id) DO UPDATE SET is_active=true;
  INSERT INTO public.student_chapter_stats(student_id,chapter_id) VALUES(u,c) ON CONFLICT DO NOTHING;
  RETURN public.game_dashboard(c);
END $$;

CREATE FUNCTION public.game_chapter_code(p_chapter uuid) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE code_value text;
BEGIN
  PERFORM private.game_user();
  IF NOT private.can_manage_chapter(p_chapter) THEN RAISE EXCEPTION 'Only the chapter teacher can create enrollment codes.'; END IF;
  INSERT INTO private.chapter_codes(chapter_id,code) VALUES(p_chapter,upper(substr(replace(gen_random_uuid()::text,'-',''),1,10)))
    ON CONFLICT(chapter_id) DO UPDATE SET code=private.chapter_codes.code RETURNING code INTO code_value;
  RETURN code_value;
END $$;

CREATE FUNCTION public.game_teacher_chapters() RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM private.game_user();
  IF NOT private.is_quest_master() THEN RAISE EXCEPTION 'A Quest Master account is required.'; END IF;
  RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id',c.id,'title',c.title,'published',c.is_published AND ca.is_published,
    'questCount',(SELECT count(*) FROM public.quests q JOIN public.questlines ql ON ql.id=q.questline_id WHERE ql.chapter_id=c.id AND q.is_published)) ORDER BY c.sort_order,c.id)
    FROM public.chapters c JOIN public.campaigns ca ON ca.id=c.campaign_id WHERE private.can_manage_chapter(c.id)), '[]'::jsonb);
END $$;

CREATE FUNCTION public.game_settings(p_theme text, p_mute boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  INSERT INTO public.player_settings(student_id,theme,mute) VALUES(private.game_user(),p_theme,p_mute)
    ON CONFLICT(student_id) DO UPDATE SET theme=excluded.theme,mute=excluded.mute;
END $$;

CREATE FUNCTION public.game_equip(p_key text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE u uuid := private.game_user(); a uuid;
BEGIN
  PERFORM 1 FROM public.profiles WHERE id=u FOR UPDATE;
  SELECT sa.accessory_id INTO a FROM public.student_accessories sa JOIN public.accessories ac ON ac.id=sa.accessory_id
    JOIN public.student_levels sl ON sl.student_id=sa.student_id
    WHERE sa.student_id=u AND ac.equip_key=p_key AND ac.is_active AND ac.unlock_level<=sl.level;
  IF a IS NULL THEN RAISE EXCEPTION 'Unlock this accessory before equipping it.'; END IF;
  UPDATE public.student_accessories SET equipped=NOT equipped WHERE student_id=u AND accessory_id=a;
  RETURN public.game_dashboard();
END $$;

CREATE FUNCTION public.game_start_quest(p_quest uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE u uuid := private.game_user(); q record; qs jsonb; r uuid; attempt uuid; used integer; n integer;
BEGIN
  PERFORM 1 FROM public.profiles WHERE id=u AND role::text='student' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'A student account is required.'; END IF;
  SELECT qq.*,ql.chapter_id INTO q FROM public.quests qq JOIN public.questlines ql ON ql.id=qq.questline_id
    JOIN public.chapters ch ON ch.id=ql.chapter_id JOIN public.campaigns ca ON ca.id=ch.campaign_id
    WHERE qq.id=p_quest AND qq.is_published AND ch.is_published AND ca.is_published;
  IF NOT FOUND OR NOT private.is_enrolled_in_chapter(u,q.chapter_id) THEN RAISE EXCEPTION 'Join this chapter before playing.'; END IF;
  IF q.quest_type NOT IN ('multiple_choice','true_false','short_answer') THEN RAISE EXCEPTION 'This activity requires teacher review and cannot be played in the lobby yet.'; END IF;
  IF EXISTS(SELECT 1 FROM jsonb_array_elements(private.game_quests(q.chapter_id)) item WHERE item->>'id'=p_quest::text AND item->>'status'='lock') THEN
    RAISE EXCEPTION 'Clear the prerequisite quests first.';
  END IF;
  SELECT id INTO r FROM private.game_runs WHERE student_id=u AND NOT finished;
  IF r IS NOT NULL THEN
    IF EXISTS(SELECT 1 FROM private.game_runs WHERE id=r AND quest_id=p_quest) THEN RETURN private.game_payload(r); END IF;
    RAISE EXCEPTION 'Finish or leave your current quest first.';
  END IF;
  SELECT coalesce(max(attempt_number),0) INTO used FROM public.student_attempts WHERE student_id=u AND quest_id=p_quest;
  IF used>=q.max_attempts THEN RAISE EXCEPTION 'No attempts left. Ask your Quest Master for support.'; END IF;
  SELECT jsonb_agg(jsonb_build_object('id',qu.id,'t',CASE q.quest_type WHEN 'short_answer' THEN 'sa' WHEN 'true_false' THEN 'tf' ELSE 'mc' END,
    'q',qu.prompt,'points',qu.points,'o',coalesce(qu.choices,'[]'::jsonb),'a',CASE WHEN q.quest_type='short_answer' THEN to_jsonb(coalesce(k.answer_key->>'answer',k.answer_key->'accepted'->>0))
      ELSE to_jsonb(coalesce((SELECT (ord-1)::integer FROM jsonb_array_elements_text(qu.choices) WITH ORDINALITY choices(option,ord)
        WHERE lower(trim(option))=lower(trim(k.answer_key->>'answer')) LIMIT 1),
        CASE WHEN upper(k.answer_key->>'answer') ~ '^[A-Z]$' THEN ascii(upper(k.answer_key->>'answer'))-65 ELSE -1 END)) END,
    'accepted',coalesce(k.answer_key->'accepted','[]'::jsonb),'f',coalesce(q.feedback_text,'')) ORDER BY qu.sort_order,qu.id)
    INTO qs FROM public.questions qu JOIN public.question_answer_keys k ON k.question_id=qu.id WHERE qu.quest_id=p_quest;
  IF qs IS NULL OR jsonb_array_length(qs)<>(SELECT count(*) FROM public.questions WHERE quest_id=p_quest) THEN RAISE EXCEPTION 'This quest is missing questions or answer keys.'; END IF;
  IF EXISTS(SELECT 1 FROM jsonb_array_elements(qs) x WHERE x->'a'='null'::jsonb OR (x->>'t'<>'sa' AND ((x->>'a')::integer<0 OR (x->>'a')::integer>=jsonb_array_length(x->'o')))) THEN RAISE EXCEPTION 'This quest has an invalid answer key.'; END IF;
  INSERT INTO public.student_attempts(student_id,quest_id,attempt_number) VALUES(u,p_quest,used+1) RETURNING id INTO attempt;
  INSERT INTO public.student_progress(student_id,quest_id,status,attempts_used) VALUES(u,p_quest,'in_progress',used+1)
    ON CONFLICT(student_id,quest_id) DO UPDATE SET attempts_used=used+1;
  INSERT INTO public.student_chapter_stats(student_id,chapter_id,total_attempts_used) VALUES(u,q.chapter_id,1)
    ON CONFLICT(student_id,chapter_id) DO UPDATE SET total_attempts_used=public.student_chapter_stats.total_attempts_used+1;
  SELECT ord::integer INTO n FROM jsonb_array_elements(private.game_quests(q.chapter_id)) WITH ORDINALITY x(item,ord) WHERE item->>'id'=p_quest::text;
  INSERT INTO private.game_runs(student_id,quest_id,attempt_id,questions,state) VALUES(u,p_quest,attempt,qs,
    jsonb_build_object('n',n,'title',q.title,'boss',q.is_boss,'i',0,'h',3,'st',0,'pu',NULL,'sh',false,'ans',NULL,'ok',NULL,
      'hint',false,'pick',false,'end',false,'hit',false,'version',0,'hintLetter','','hiddenOptions','[]'::jsonb,
      'deadline',CASE WHEN q.time_limit_seconds IS NULL THEN NULL ELSE now()+make_interval(secs=>q.time_limit_seconds) END)) RETURNING id INTO r;
  RETURN private.game_payload(r);
END $$;

CREATE FUNCTION public.game_action(p_run uuid, p_version integer, p_action text, p_value jsonb DEFAULT 'null'::jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE u uuid := private.game_user(); r private.game_runs; s jsonb; question jsonb; correct boolean; idx integer; hearts integer;
  streak integer; q record; score numeric; passed boolean; gained numeric:=0; inserted integer; old_level integer; xp numeric; was_complete boolean;
BEGIN
  PERFORM 1 FROM public.profiles WHERE id=u FOR UPDATE;
  SELECT * INTO r FROM private.game_runs WHERE id=p_run AND student_id=u FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Quest session not found.'; END IF;
  s:=r.state;
  -- A retried or stale request returns the committed state, without applying twice.
  IF r.finished OR p_version IS DISTINCT FROM (s->>'version')::integer THEN RETURN private.game_payload(r.id); END IF;
  IF p_action<>'leave' AND NOT EXISTS(SELECT 1 FROM public.quests qq JOIN public.questlines ql ON ql.id=qq.questline_id
    JOIN public.chapters ch ON ch.id=ql.chapter_id JOIN public.campaigns ca ON ca.id=ch.campaign_id
    WHERE qq.id=r.quest_id AND qq.is_published AND ch.is_published AND ca.is_published AND private.is_enrolled_in_chapter(u,ch.id)) THEN
    RAISE EXCEPTION 'This chapter is no longer available to your account.';
  END IF;
  idx:=(s->>'i')::integer; hearts:=(s->>'h')::integer; streak:=(s->>'st')::integer; question:=r.questions->idx;
  IF s->>'deadline' IS NOT NULL AND (s->>'deadline')::timestamptz<=now() THEN p_action:='leave'; END IF;
  IF p_action='answer' THEN
    IF s->'ans'<>'null'::jsonb OR s->>'pick'='true' THEN RETURN private.game_payload(r.id); END IF;
    IF question->>'t'='sa' THEN
      IF jsonb_typeof(p_value)<>'string' OR length(trim(p_value#>>'{}'))=0 THEN RAISE EXCEPTION 'Enter an answer.'; END IF;
      correct:=lower(trim(p_value#>>'{}'))=lower(trim(question->>'a')) OR EXISTS(SELECT 1 FROM jsonb_array_elements_text(question->'accepted') accepted WHERE lower(trim(accepted))=lower(trim(p_value#>>'{}')));
    ELSE
      IF jsonb_typeof(p_value)<>'number' OR (p_value#>>'{}')::numeric<>trunc((p_value#>>'{}')::numeric) OR (p_value#>>'{}')::integer<0 OR (p_value#>>'{}')::integer>=jsonb_array_length(question->'o') THEN RAISE EXCEPTION 'Choose a valid answer.'; END IF;
      correct:=p_value=question->'a';
    END IF;
    INSERT INTO public.attempt_answers(attempt_id,question_id,response_text,response_json,is_correct,points_earned)
      VALUES(r.attempt_id,(question->>'id')::uuid,p_value#>>'{}',p_value,correct,CASE WHEN correct THEN (question->>'points')::numeric ELSE 0 END);
    IF correct THEN streak:=streak+1;
    ELSE streak:=0; IF s->>'sh'<>'true' THEN hearts:=greatest(0,hearts-1); END IF; END IF;
    s:=s||jsonb_build_object('ans',p_value,'ok',correct,'h',hearts,'hit',NOT correct AND s->>'sh'<>'true',
      'sh',CASE WHEN NOT correct THEN false ELSE (s->>'sh')::boolean END,'st',CASE WHEN streak>=2 AND s->'pu'='null'::jsonb THEN 0 ELSE least(streak,2) END,
      'pick',streak>=2 AND s->'pu'='null'::jsonb);
  ELSIF p_action='pick' THEN
    IF s->>'pick'<>'true' OR p_value#>>'{}' NOT IN ('shield','heal','hint') THEN RAISE EXCEPTION 'Choose an earned Power-Up.'; END IF;
    s:=s||jsonb_build_object('pu',p_value,'pick',false);
  ELSIF p_action='use' THEN
    IF s->'ans'<>'null'::jsonb OR s->'pu'='null'::jsonb THEN RAISE EXCEPTION 'No Power-Up available.'; END IF;
    IF s->>'pu'='heal' AND hearts>=3 THEN RAISE EXCEPTION 'Your hearts are already full.'; END IF;
    IF s->>'pu'='hint' AND question->>'t'='tf' THEN RAISE EXCEPTION 'Hints do not work on true or false questions.'; END IF;
    s:=s||jsonb_build_object('h',CASE WHEN s->>'pu'='heal' THEN least(3,hearts+1) ELSE hearts END,
      'sh',s->>'pu'='shield' OR s->>'sh'='true','hint',s->>'pu'='hint',
      'hintLetter',CASE WHEN s->>'pu'='hint' AND question->>'t'='sa' THEN left(question->>'a',1) ELSE '' END,
      'hiddenOptions',CASE WHEN s->>'pu'='hint' AND question->>'t'<>'sa' THEN
        (SELECT coalesce(jsonb_agg(v),'[]'::jsonb) FROM (SELECT v FROM generate_series(0,jsonb_array_length(question->'o')-1) v WHERE v<>(question->>'a')::integer LIMIT 2) hidden)
        ELSE '[]'::jsonb END,'pu',NULL);
  ELSIF p_action IN ('next','leave') THEN
    IF p_action='next' AND (s->'ans'='null'::jsonb OR s->>'pick'='true') THEN RAISE EXCEPTION 'Answer the question and choose any earned Power-Up first.'; END IF;
    IF p_action='leave' OR hearts=0 OR idx+1>=jsonb_array_length(r.questions) THEN
      SELECT qq.*,ql.chapter_id INTO q FROM public.quests qq JOIN public.questlines ql ON ql.id=qq.questline_id WHERE qq.id=r.quest_id;
      SELECT 100.0*coalesce(sum(points_earned),0)/(SELECT sum((x->>'points')::numeric) FROM jsonb_array_elements(r.questions) x)
        INTO score FROM public.attempt_answers WHERE attempt_id=r.attempt_id;
      passed:=p_action<>'leave' AND hearts>0 AND score>=q.passing_score_percent;
      SELECT level INTO old_level FROM public.student_levels WHERE student_id=u;
      UPDATE public.student_attempts SET status='scored',score_percent=score,is_passing=passed WHERE id=r.attempt_id;
      SELECT status='completed' INTO was_complete FROM public.student_progress WHERE student_id=u AND quest_id=r.quest_id;
      UPDATE public.student_progress SET status=CASE WHEN passed THEN 'completed'::public.progress_status ELSE status END,
        best_score_percent=greatest(best_score_percent,score),completed_at=CASE WHEN passed THEN coalesce(completed_at,now()) ELSE completed_at END WHERE student_id=u AND quest_id=r.quest_id;
      IF passed THEN
        INSERT INTO public.xp_transactions(student_id,quest_id,chapter_id,amount,source)
          SELECT u,r.quest_id,q.chapter_id,q.xp_value,CASE WHEN q.is_boss THEN 'boss_quest' ELSE 'regular_quest' END WHERE q.xp_value>0 ON CONFLICT DO NOTHING;
        GET DIAGNOSTICS inserted=ROW_COUNT;
        IF inserted>0 THEN gained:=q.xp_value; END IF;
        UPDATE public.student_chapter_stats SET chapter_xp=chapter_xp+gained,
          regular_quests_completed=regular_quests_completed+CASE WHEN NOT was_complete AND NOT q.is_boss THEN 1 ELSE 0 END,
          boss_completed=boss_completed OR q.is_boss,boss_completed_at=CASE WHEN q.is_boss THEN coalesce(boss_completed_at,now()) ELSE boss_completed_at END
          WHERE student_id=u AND chapter_id=q.chapter_id;
      END IF;
      SELECT coalesce(sum(amount),0) INTO xp FROM public.xp_transactions WHERE student_id=u;
      INSERT INTO public.student_levels(student_id,cumulative_xp) VALUES(u,xp) ON CONFLICT(student_id) DO UPDATE SET cumulative_xp=xp;
      s:=s||jsonb_build_object('end',true,'result',jsonb_build_object('kind','result','win',passed,'n',(s->>'n')::integer,
        'gain',gained,'first',passed AND NOT was_complete,'leveled',floor(xp/20)+1>coalesce(old_level,1),'level',floor(xp/20)+1,'accessory','',
        'attemptsLeft',greatest(0,q.max_attempts-(SELECT attempt_number FROM public.student_attempts WHERE id=r.attempt_id))));
      UPDATE private.game_runs SET finished=true WHERE id=r.id;
    ELSE s:=s||jsonb_build_object('i',idx+1,'ans',NULL,'ok',NULL,'hint',false,'hit',false,'hiddenOptions','[]'::jsonb,'hintLetter',''); END IF;
  ELSE RAISE EXCEPTION 'Unknown game action.';
  END IF;
  UPDATE private.game_runs SET state=s||jsonb_build_object('version',(s->>'version')::integer+1) WHERE id=r.id;
  RETURN private.game_payload(r.id);
END $$;

-- Prevent callers bypassing the new heart/attempt/prerequisite checks via the old RPC.
REVOKE EXECUTE ON FUNCTION public.submit_quest_attempt(uuid,jsonb) FROM public,anon,authenticated;
REVOKE ALL ON FUNCTION private.game_level(),private.game_user(),private.game_quests(uuid),private.game_payload(uuid) FROM public,anon,authenticated;
REVOKE ALL ON FUNCTION public.game_dashboard(uuid),public.game_join_chapter(text),public.game_chapter_code(uuid),public.game_teacher_chapters(),public.game_settings(text,boolean),public.game_equip(text),public.game_start_quest(uuid),public.game_action(uuid,integer,text,jsonb) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.game_dashboard(uuid),public.game_join_chapter(text),public.game_chapter_code(uuid),public.game_teacher_chapters(),public.game_settings(text,boolean),public.game_equip(text),public.game_start_quest(uuid),public.game_action(uuid,integer,text,jsonb) TO authenticated;
COMMIT;
