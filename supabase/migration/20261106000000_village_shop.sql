-- Apply after 20261105000000_test_account_login.sql.
-- Balances, ownership, and item effects belong to the authenticated student.
BEGIN;

CREATE TABLE private.village_bags (
  student_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  gold integer NOT NULL DEFAULT 0 CHECK (gold >= 0),
  gems integer NOT NULL DEFAULT 0 CHECK (gems >= 0),
  potion integer NOT NULL DEFAULT 0 CHECK (potion >= 0),
  leaf integer NOT NULL DEFAULT 0 CHECK (leaf >= 0),
  blade smallint NOT NULL DEFAULT 0 CHECK (blade IN (0,1)),
  equipped boolean NOT NULL DEFAULT false CHECK (NOT equipped OR blade = 1),
  version integer NOT NULL DEFAULT 0
);
REVOKE ALL ON private.village_bags FROM PUBLIC, anon, authenticated;
ALTER TABLE private.village_bags ENABLE ROW LEVEL SECURITY;

-- Keep the existing role, enrollment and ranking checks. A first visit creates
-- one bag, shared across chapters and devices, including for issued test users.
CREATE OR REPLACE FUNCTION public.game_dashboard(p_chapter uuid DEFAULT NULL) RETURNS jsonb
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
    JOIN public.campaigns ca ON ca.id=ch.campaign_id
    WHERE ce.student_id=u AND ce.chapter_id=p_chapter AND ce.is_active AND ch.is_published AND ca.is_published
  ) THEN RAISE EXCEPTION 'You are not enrolled in that chapter.'; END IF;
  SELECT coalesce(p_chapter,(SELECT chapter_id FROM public.player_settings WHERE student_id=u)) INTO c;
  IF c IS NULL OR NOT EXISTS (SELECT 1 FROM public.chapter_enrollments ce JOIN public.chapters ch ON ch.id=ce.chapter_id
    JOIN public.campaigns ca ON ca.id=ch.campaign_id
    WHERE ce.student_id=u AND ce.chapter_id=c AND ce.is_active AND ch.is_published AND ca.is_published) THEN
    SELECT ce.chapter_id INTO c FROM public.chapter_enrollments ce JOIN public.chapters ch ON ch.id=ce.chapter_id
    JOIN public.campaigns ca ON ca.id=ch.campaign_id
    WHERE ce.student_id=u AND ce.is_active AND ch.is_published AND ca.is_published ORDER BY ch.sort_order,ch.id LIMIT 1;
  END IF;
  UPDATE public.player_settings SET chapter_id=c WHERE student_id=u;
  SELECT cumulative_xp INTO xp FROM public.student_levels WHERE student_id=u;
  INSERT INTO public.student_accessories(student_id,accessory_id,equipped)
    SELECT u,a.id,a.equip_key='hat' FROM public.accessories a
    WHERE a.is_active AND a.equip_key IS NOT NULL AND a.unlock_level<=floor(xp/20)+1
    ON CONFLICT DO NOTHING;
  SELECT jsonb_build_object(
    'userId',u,'name',p.display_name,'role',CASE WHEN p.role='quest_master' THEN 'master' ELSE p.role::text END,
    'exp',xp,'theme',s.theme,'mute',s.mute,'chapterId',c,
    'chapters',coalesce((SELECT jsonb_agg(jsonb_build_object('id',ch.id,'title',ch.title,'totalXp',ch.total_xp) ORDER BY ch.sort_order,ch.id)
      FROM public.chapters ch JOIN public.chapter_enrollments ce ON ce.chapter_id=ch.id
      JOIN public.campaigns ca ON ca.id=ch.campaign_id
      WHERE ce.student_id=u AND ce.is_active AND ch.is_published AND ca.is_published),'[]'::jsonb),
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
      WHERE sc.chapter_id=c AND (sc.student_id=u OR NOT EXISTS (SELECT FROM private.test_accounts WHERE id=sc.student_id))) lb),'[]'::jsonb),
    'overall',coalesce((SELECT jsonb_agg(row_to_json(lb) ORDER BY lb.rank,lb.id) FROM (
      SELECT sl.student_id id,p2.display_name name,sl.cumulative_xp score,
        rank() OVER (ORDER BY sl.cumulative_xp DESC) rank,sl.student_id=u you
      FROM public.student_levels sl JOIN public.profiles p2 ON p2.id=sl.student_id
      WHERE sl.student_id=u OR (NOT EXISTS (SELECT FROM private.test_accounts WHERE id=sl.student_id) AND EXISTS(SELECT 1 FROM public.chapter_enrollments mine JOIN public.chapter_enrollments peer ON peer.chapter_id=mine.chapter_id
        WHERE mine.student_id=u AND peer.student_id=sl.student_id AND mine.is_active AND peer.is_active))) lb),'[]'::jsonb)
  ) INTO result FROM public.profiles p JOIN public.player_settings s ON s.student_id=p.id WHERE p.id=u;
  IF result->>'role' = 'student' THEN
    INSERT INTO private.village_bags(student_id) VALUES(u) ON CONFLICT DO NOTHING;
    result := result || jsonb_build_object('bag',
      (SELECT to_jsonb(b) - 'student_id' FROM private.village_bags b WHERE b.student_id=u));
  END IF;
  RETURN result;
END $$;

-- Never take a price, balance, or target user from the browser. The bag
-- revision prevents a retry or another tab from spending the same funds twice.
CREATE FUNCTION public.game_shop(p_item text, p_version integer) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE u uuid := private.game_user(); bag private.village_bags;
BEGIN
  PERFORM 1 FROM public.profiles WHERE id=u AND role='student' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'A student account is required.'; END IF;
  SELECT * INTO bag FROM private.village_bags WHERE student_id=u FOR UPDATE;
  IF NOT FOUND OR p_version IS DISTINCT FROM bag.version THEN
    RAISE EXCEPTION 'Inventory changed. Check your balance and try again.';
  END IF;
  CASE p_item
    WHEN 'potion' THEN
      IF bag.gold < 80 THEN RAISE EXCEPTION 'Not enough gold.'; END IF;
      bag.gold := bag.gold - 80;
      bag.potion := bag.potion + 1;
    WHEN 'leaf' THEN
      IF bag.gold < 30 THEN RAISE EXCEPTION 'Not enough gold.'; END IF;
      bag.gold := bag.gold - 30;
      bag.leaf := bag.leaf + 1;
    WHEN 'blade' THEN
      IF bag.blade = 1 THEN RAISE EXCEPTION 'You already own the Azure blade.'; END IF;
      IF bag.gems < 150 THEN RAISE EXCEPTION 'Not enough gems.'; END IF;
      bag.gems := bag.gems - 150;
      bag.blade := 1;
    WHEN 'equip', 'unequip' THEN
      IF bag.blade <> 1 THEN RAISE EXCEPTION 'Purchase the Azure blade first.'; END IF;
      bag.equipped := p_item = 'equip';
    ELSE RAISE EXCEPTION 'Unknown shop item.';
  END CASE;
  UPDATE private.village_bags SET gold=bag.gold, gems=bag.gems,
    potion=bag.potion, leaf=bag.leaf, blade=bag.blade, equipped=bag.equipped,
    version=bag.version+1 WHERE student_id=u;
  RETURN public.game_dashboard();
END $$;
REVOKE ALL ON FUNCTION public.game_shop(text,integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.game_shop(text,integer) TO authenticated;

-- Snapshot the blade bonus at quest start. Equipping it later never changes
-- an existing attempt, including when the player resumes after a refresh.
CREATE OR REPLACE FUNCTION public.game_start_quest(p_quest uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE u uuid := private.game_user(); q record; qs jsonb; r uuid; attempt uuid; used integer; n integer; max_hearts integer := 3;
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
  INSERT INTO private.village_bags(student_id) VALUES(u) ON CONFLICT DO NOTHING;
  IF q.is_boss AND (SELECT equipped FROM private.village_bags WHERE student_id=u) THEN
    max_hearts := 4;
  END IF;
  INSERT INTO private.game_runs(student_id,quest_id,attempt_id,questions,state) VALUES(u,p_quest,attempt,qs,
    jsonb_build_object('n',n,'title',q.title,'boss',q.is_boss,'i',0,'h',max_hearts,'maxHearts',max_hearts,'st',0,'pu',NULL,'sh',false,'ans',NULL,'ok',NULL,
      'hint',false,'pick',false,'end',false,'hit',false,'version',0,'hintLetter','','hiddenOptions','[]'::jsonb,
      'deadline',CASE WHEN q.time_limit_seconds IS NULL THEN NULL ELSE now()+make_interval(secs=>q.time_limit_seconds) END)) RETURNING id INTO r;
  RETURN private.game_payload(r);
END $$;

CREATE OR REPLACE FUNCTION public.game_action(p_run uuid, p_version integer, p_action text, p_value jsonb DEFAULT 'null'::jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE u uuid := private.game_user(); r private.game_runs; s jsonb; question jsonb; correct boolean; idx integer; hearts integer;
  streak integer; q record; score numeric; passed boolean; gained numeric:=0; inserted integer; old_level integer; xp numeric; was_complete boolean;
  power text; max_hearts integer; gold_gain integer := 0; gem_gain integer := 0;
BEGIN
  PERFORM 1 FROM public.profiles WHERE id=u AND role='student' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'A student account is required.'; END IF;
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
  ELSIF p_action IN ('use','item') THEN
    -- Reuse the existing power-up rules. A purchased item never replaces a
    -- streak reward. The run revision and both row locks cover consumption.
    IF s->'ans'<>'null'::jsonb OR s->>'pick'='true' OR hearts<=0 THEN
      RAISE EXCEPTION 'Use items before answering a question.';
    END IF;
    max_hearts := coalesce((s->>'maxHearts')::integer,3);
    IF p_action='item' THEN
      power := CASE p_value#>>'{}' WHEN 'potion' THEN 'heal' WHEN 'leaf' THEN 'hint' END;
      IF power IS NULL THEN RAISE EXCEPTION 'Unknown quest item.'; END IF;
    ELSE
      power := s->>'pu';
      IF power IS NULL THEN RAISE EXCEPTION 'No Power-Up available.'; END IF;
    END IF;
    IF power='heal' AND hearts>=max_hearts THEN RAISE EXCEPTION 'Your hearts are already full.'; END IF;
    IF power='hint' THEN
      IF s->>'hint'='true' THEN RAISE EXCEPTION 'A clue is already active.'; END IF;
      IF question->>'t'='tf' OR (question->>'t'='mc' AND jsonb_array_length(question->'o')<=2) THEN
        RAISE EXCEPTION 'Hints need a short answer or at least three choices.';
      END IF;
    END IF;
    IF p_action='item' THEN
      UPDATE private.village_bags SET
        potion=potion-CASE WHEN power='heal' THEN 1 ELSE 0 END,
        leaf=leaf-CASE WHEN power='hint' THEN 1 ELSE 0 END,
        version=version+1
      WHERE student_id=u AND CASE WHEN power='heal' THEN potion ELSE leaf END > 0;
      IF NOT FOUND THEN RAISE EXCEPTION 'You have no more of this item.'; END IF;
    ELSE
      s:=s||jsonb_build_object('pu',NULL);
    END IF;
    IF power='heal' THEN
      s:=s||jsonb_build_object('h',hearts+1,'hit',false);
    ELSIF power='shield' THEN
      s:=s||jsonb_build_object('sh',true);
    ELSE
      -- Keep at least two possibilities. Never disclose the answer key.
      s:=s||jsonb_build_object('hint',true,
        'hintLetter',CASE WHEN question->>'t'='sa' THEN left(question->>'a',1) ELSE '' END,
        'hiddenOptions',CASE WHEN question->>'t'='mc' THEN
          (SELECT coalesce(jsonb_agg(v),'[]'::jsonb) FROM (
            SELECT v FROM generate_series(0,jsonb_array_length(question->'o')-1) v
            WHERE v<>(question->>'a')::integer ORDER BY random()
            LIMIT least(2,jsonb_array_length(question->'o')-2)) hidden)
          ELSE '[]'::jsonb END);
    END IF;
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
      -- Only first clears after rollout pay out. No backfill for old quests.
      IF passed AND NOT was_complete THEN
        gold_gain:=250;
        gem_gain:=CASE WHEN q.is_boss THEN 30 ELSE 0 END;
        -- Also covers attempts started before this migration.
        INSERT INTO private.village_bags(student_id) VALUES(u) ON CONFLICT DO NOTHING;
        UPDATE private.village_bags SET gold=gold+gold_gain,gems=gems+gem_gain,version=version+1
          WHERE student_id=u;
      END IF;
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
        'gold',gold_gain,'gems',gem_gain,'gain',gained,'first',passed AND NOT was_complete,'leveled',floor(xp/20)+1>coalesce(old_level,1),'level',floor(xp/20)+1,'accessory','',
        'attemptsLeft',greatest(0,q.max_attempts-(SELECT attempt_number FROM public.student_attempts WHERE id=r.attempt_id))));
      UPDATE private.game_runs SET finished=true WHERE id=r.id;
    ELSE s:=s||jsonb_build_object('i',idx+1,'ans',NULL,'ok',NULL,'hint',false,'hit',false,'hiddenOptions','[]'::jsonb,'hintLetter',''); END IF;
  ELSE RAISE EXCEPTION 'Unknown game action.';
  END IF;
  UPDATE private.game_runs SET state=s||jsonb_build_object('version',(s->>'version')::integer+1) WHERE id=r.id;
  RETURN private.game_payload(r.id);
END $$;

COMMIT;
