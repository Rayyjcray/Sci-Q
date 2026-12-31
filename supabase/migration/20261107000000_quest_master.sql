-- Apply after the Village Shop migration. This does not seed students or courses.
BEGIN;

-- Unpublished work belongs to its author. Keep it out of the public content
-- tables (including questions), even when the parent chapter is already live.
CREATE TABLE private.quest_drafts (
  id uuid PRIMARY KEY,
  author_id uuid NOT NULL REFERENCES public.profiles ON DELETE CASCADE,
  chapter_id uuid NOT NULL REFERENCES public.chapters ON DELETE CASCADE,
  content jsonb NOT NULL,
  revision integer NOT NULL DEFAULT 1,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX teacher_drafts ON private.quest_drafts(author_id,chapter_id);
ALTER TABLE private.quest_drafts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.quest_drafts FROM PUBLIC, anon, authenticated;

ALTER TABLE public.quests ADD COLUMN show_feedback boolean NOT NULL DEFAULT true;
INSERT INTO public.npc_sprites(name,image_path) VALUES
  ('Slime','/dashboard/slime.svg'),('Golem','/landing/golem.webp'),('Wisp','/dashboard/wisp.svg')
ON CONFLICT(name) DO NOTHING;

CREATE FUNCTION private.require_teacher(p_chapter uuid) RETURNS uuid
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE actor uuid := private.game_user();
BEGIN
  IF NOT private.is_quest_master() OR NOT private.can_manage_chapter(p_chapter)
      OR NOT EXISTS(SELECT FROM public.chapters WHERE id=p_chapter) THEN
    RAISE EXCEPTION 'A Quest Master assigned to this chapter is required.';
  END IF;
  RETURN actor;
END $$;
REVOKE ALL ON FUNCTION private.require_teacher(uuid) FROM PUBLIC, anon, authenticated;

-- Owners can launch their own classes. Teaching assignments still grant
-- access to that campaign's existing chapters, not ownership of the campaign.
CREATE OR REPLACE FUNCTION public.game_teacher_chapters() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE actor uuid := private.game_user();
BEGIN
  IF NOT private.is_quest_master() THEN RAISE EXCEPTION 'A Quest Master account is required.'; END IF;
  RETURN coalesce((SELECT jsonb_agg(jsonb_build_object(
    'id',ch.id,'title',ch.title,'campaign',ca.title,'campaignId',ca.id,
    'published',ch.is_published AND ca.is_published,
    'owned',ca.owner_id=actor,'campaignPublished',ca.is_published,
    'questCount',(SELECT count(*) FROM public.quests q JOIN public.questlines l ON l.id=q.questline_id
      WHERE l.chapter_id=ch.id AND q.is_published))
    ORDER BY ca.sort_order,ca.id,ch.sort_order,ch.id)
    FROM public.chapters ch JOIN public.campaigns ca ON ca.id=ch.campaign_id
    WHERE private.can_manage_chapter(ch.id)), '[]'::jsonb);
END $$;

CREATE FUNCTION public.game_create_chapter(
  p_id uuid, p_title text, p_campaign uuid, p_campaign_title text
) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE actor uuid := private.game_user(); parent uuid := p_campaign;
BEGIN
  IF NOT private.is_quest_master() THEN RAISE EXCEPTION 'A Quest Master account is required.'; END IF;
  IF p_id IS NULL OR p_title IS NULL OR length(btrim(p_title)) NOT BETWEEN 2 AND 120
    OR p_title !~ '[^[:space:]]' THEN RAISE EXCEPTION 'Enter a chapter title of 2 to 120 characters.'; END IF;
  IF parent IS NULL THEN
    IF p_campaign_title IS NULL OR length(btrim(p_campaign_title)) NOT BETWEEN 2 AND 120
      OR p_campaign_title !~ '[^[:space:]]' THEN RAISE EXCEPTION 'Enter a campaign title of 2 to 120 characters.'; END IF;
    INSERT INTO public.campaigns(title,owner_id,is_published)
      VALUES(btrim(p_campaign_title),actor,true) RETURNING id INTO parent;
  ELSE
    PERFORM FROM public.campaigns WHERE id=parent AND owner_id=actor AND is_published FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Choose a published campaign you own.'; END IF;
  END IF;
  INSERT INTO public.chapters(id,campaign_id,title,is_published,sort_order)
    SELECT p_id,parent,btrim(p_title),true,coalesce(max(sort_order),0)+1 FROM public.chapters WHERE campaign_id=parent;
  RETURN p_id;
END $$;

CREATE FUNCTION public.game_publish_chapter(p_chapter uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE actor uuid := private.require_teacher(p_chapter);
BEGIN
  UPDATE public.chapters ch SET is_published=true FROM public.campaigns ca
    WHERE ch.id=p_chapter AND ca.id=ch.campaign_id AND ca.owner_id=actor AND ca.is_published;
  IF NOT FOUND THEN RAISE EXCEPTION 'Only the owner of a published campaign can publish this chapter.'; END IF;
END $$;

CREATE FUNCTION public.game_teacher_roster(p_chapter uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM private.require_teacher(p_chapter);
  RETURN (
    WITH live AS (
      SELECT q.id FROM public.quests q JOIN public.questlines l ON l.id=q.questline_id
      WHERE l.chapter_id=p_chapter AND q.is_published
    ), progress AS (
      SELECT sp.student_id, count(*) FILTER (WHERE sp.status='completed') AS cleared,
        bool_or(sp.attempts_used>0) AS started
      FROM public.student_progress sp JOIN live ON live.id=sp.quest_id GROUP BY sp.student_id
    ), scores AS (
      SELECT a.student_id, round(avg(a.score_percent),2) AS average
      FROM public.student_attempts a JOIN live ON live.id=a.quest_id
      WHERE a.status='scored' GROUP BY a.student_id
    )
    SELECT jsonb_build_object('total',(SELECT count(*) FROM live),
      'students',coalesce(jsonb_agg(jsonb_build_object(
        'id',p.id,'name',p.display_name,'cleared',coalesce(pr.cleared,0),
        'started',coalesce(pr.started,false),'score',s.average,
        'test',t.id IS NOT NULL
      ) ORDER BY lower(p.display_name),p.id),'[]'::jsonb))
    FROM public.chapter_enrollments e JOIN public.profiles p ON p.id=e.student_id
    LEFT JOIN progress pr ON pr.student_id=p.id LEFT JOIN scores s ON s.student_id=p.id
    LEFT JOIN private.test_accounts t ON t.id=p.id
    WHERE e.chapter_id=p_chapter AND e.is_active AND p.role='student'
  );
END $$;

CREATE FUNCTION public.game_teacher_quests(p_chapter uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE actor uuid := private.require_teacher(p_chapter);
BEGIN
  RETURN jsonb_build_object(
    'drafts',coalesce((SELECT jsonb_agg(jsonb_build_object('id',id,'content',content,'revision',revision)
      ORDER BY updated_at DESC,id) FROM private.quest_drafts
      WHERE chapter_id=p_chapter AND author_id=actor),'[]'::jsonb),
    'published',coalesce((SELECT jsonb_agg(jsonb_build_object(
      'id',q.id,'title',q.title,'type',q.quest_type,'boss',q.is_boss,
      'questionCount',(SELECT count(*) FROM public.questions WHERE quest_id=q.id))
      ORDER BY q.is_boss,l.sort_order,q.sort_order,q.id)
      FROM public.quests q JOIN public.questlines l ON l.id=q.questline_id
      WHERE l.chapter_id=p_chapter AND q.is_published),'[]'::jsonb));
END $$;

-- A client-generated id survives retries. Serialize publication per chapter,
-- reject stale edits, and never overwrite an existing quest or its attempts.
CREATE FUNCTION public.game_save_quest(
  p_chapter uuid, p_id uuid, p_revision integer, p_content jsonb, p_publish boolean
) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  actor uuid := private.require_teacher(p_chapter);
  title_text text := btrim(p_content->>'title');
  kind text := p_content->>'type';
  boss boolean;
  version integer;
  sprite uuid;
  line_id uuid;
  position_no integer;
  item jsonb;
  question_id uuid;
  question_no integer := 0;
  options jsonb;
  solution text;
BEGIN
  PERFORM FROM public.chapters WHERE id=p_chapter FOR UPDATE;
  IF p_id IS NULL OR p_revision IS NULL OR p_revision<0 OR p_publish IS NULL OR
     p_content IS NULL OR octet_length(p_content::text)>262144 THEN
    RAISE EXCEPTION 'Invalid or oversized quest.';
  END IF;
  IF jsonb_typeof(p_content->'title') IS DISTINCT FROM 'string' OR
     length(title_text) NOT BETWEEN 3 AND 120 OR title_text !~ '[^[:space:]]' THEN
    RAISE EXCEPTION 'Give the quest a title of 3 to 120 characters.';
  END IF;
  IF kind IS NULL OR kind NOT IN ('multiple_choice','true_false','short_answer') THEN
    RAISE EXCEPTION 'Choose a playable quest type.';
  END IF;
  IF NOT coalesce((p_content->'difficulty') IN ('1','2','3') AND
      (p_content->'maxAttempts') IN ('1','2','3','4','5') AND
      (p_content->'timeLimit') IN ('0','300','600','900') AND
      jsonb_typeof(p_content->'boss')='boolean' AND jsonb_typeof(p_content->'feedback')='boolean',false) THEN
    RAISE EXCEPTION 'Check your difficulty, attempts, timer, boss and feedback settings.';
  END IF;
  boss := (p_content->>'boss')::boolean;
  SELECT id INTO sprite FROM public.npc_sprites
    WHERE name=p_content->>'npc' AND name IN ('Slime','Golem','Wisp') AND is_active;
  IF sprite IS NULL THEN RAISE EXCEPTION 'Choose an available NPC.'; END IF;
  IF jsonb_typeof(p_content->'questions') IS DISTINCT FROM 'array' OR
      jsonb_array_length(p_content->'questions') NOT BETWEEN 1 AND 30 THEN
    RAISE EXCEPTION 'Include 1 to 30 questions.';
  END IF;
  IF EXISTS(SELECT FROM public.quests WHERE id=p_id) THEN
    RAISE EXCEPTION 'This quest already exists. Refresh the quest list.';
  END IF;
  IF p_revision=0 THEN
    INSERT INTO private.quest_drafts(id,author_id,chapter_id,content) VALUES(p_id,actor,p_chapter,p_content)
      ON CONFLICT DO NOTHING RETURNING revision INTO version;
  ELSE
    UPDATE private.quest_drafts SET content=p_content,revision=revision+1,updated_at=clock_timestamp()
      WHERE id=p_id AND author_id=actor AND chapter_id=p_chapter AND revision=p_revision
      RETURNING revision INTO version;
  END IF;
  IF version IS NULL THEN RAISE EXCEPTION 'Draft changed or unavailable. Reload before editing.'; END IF;

  IF p_publish THEN
    IF NOT EXISTS(SELECT FROM public.chapters ch JOIN public.campaigns ca ON ca.id=ch.campaign_id
      WHERE ch.id=p_chapter AND ch.is_published AND ca.is_published FOR SHARE OF ca) THEN
      RAISE EXCEPTION 'Save a draft until your campaign and chapter are published.';
    END IF;
    IF (SELECT count(*) FROM public.quests q JOIN public.questlines l ON l.id=q.questline_id
        WHERE l.chapter_id=p_chapter AND q.is_boss=boss AND q.is_published)
        >= (CASE WHEN boss THEN 1 ELSE 10 END) THEN
      RAISE EXCEPTION 'A chapter can have 10 regular quests and one boss.';
    END IF;
    SELECT id INTO line_id FROM public.questlines WHERE chapter_id=p_chapter
      ORDER BY sort_order DESC,id DESC LIMIT 1;
    IF line_id IS NULL THEN
      INSERT INTO public.questlines(chapter_id,title) VALUES(p_chapter,'Chapter trail') RETURNING id INTO line_id;
    END IF;
    SELECT coalesce(max(q.sort_order),0)+1 INTO position_no FROM public.quests q
      JOIN public.questlines l ON l.id=q.questline_id WHERE l.chapter_id=p_chapter;
    INSERT INTO public.quests(id,questline_id,title,quest_type,is_boss,difficulty,max_attempts,
      time_limit_seconds,xp_value,npc_sprite_id,show_feedback,sort_order,is_published)
    VALUES (p_id,line_id,title_text,kind::public.quest_type,boss,(p_content->>'difficulty')::integer,
      (p_content->>'maxAttempts')::integer,nullif((p_content->>'timeLimit')::integer,0),
      CASE WHEN boss THEN 25 ELSE 7.5 END,sprite,(p_content->>'feedback')::boolean,position_no,true);
  END IF;

  FOR item IN SELECT value FROM jsonb_array_elements(p_content->'questions') LOOP
    question_no := question_no + 1;
    IF jsonb_typeof(item->'prompt') IS DISTINCT FROM 'string' OR length(item->>'prompt')>1000
       OR jsonb_typeof(item->'explanation') IS DISTINCT FROM 'string' OR length(item->>'explanation')>600
       OR jsonb_typeof(item->'answer') IS DISTINCT FROM 'string' OR length(item->>'answer')>250
       OR jsonb_typeof(item->'choices') IS DISTINCT FROM 'array' OR jsonb_array_length(item->'choices') NOT BETWEEN 2 AND 4
       OR jsonb_typeof(item->'correct') IS DISTINCT FROM 'number' OR (item->>'correct') !~ '^(-1|[0-3])$'
       OR EXISTS(SELECT FROM jsonb_array_elements(item->'choices') c WHERE jsonb_typeof(c)<>'string' OR length(c#>>'{}')>250)
    THEN RAISE EXCEPTION 'Check the fields of question %.',question_no; END IF;
    IF NOT p_publish THEN CONTINUE; END IF;
    IF item->>'prompt' !~ '[^[:space:]]' THEN RAISE EXCEPTION 'Enter a prompt for question %.',question_no; END IF;
    IF kind='short_answer' THEN
      options := NULL;
      solution := btrim(item->>'answer');
    ELSE
      IF kind='true_false' THEN
        options := '["True","False"]'::jsonb;
      ELSE
        SELECT jsonb_agg(btrim(v) ORDER BY n) INTO options
          FROM jsonb_array_elements_text(item->'choices') WITH ORDINALITY x(v,n);
        IF EXISTS(SELECT FROM jsonb_array_elements_text(options) v WHERE v !~ '[^[:space:]]')
          OR (SELECT count(DISTINCT lower(v)) FROM jsonb_array_elements_text(options) v)<>jsonb_array_length(options)
        THEN RAISE EXCEPTION 'Enter distinct choices for question %.',question_no; END IF;
      END IF;
      IF (item->>'correct')::integer NOT BETWEEN 0 AND jsonb_array_length(options)-1 THEN
        RAISE EXCEPTION 'Choose the correct answer for question %.',question_no;
      END IF;
      solution := options->>((item->>'correct')::integer);
    END IF;
    IF solution !~ '[^[:space:]]' THEN RAISE EXCEPTION 'Enter an answer for question %.',question_no; END IF;
    INSERT INTO public.questions(quest_id,prompt,choices,sort_order)
    VALUES(p_id,btrim(item->>'prompt'),options,question_no)
    RETURNING id INTO question_id;
    INSERT INTO public.question_answer_keys(question_id,answer_key)
      VALUES(question_id,jsonb_build_object('answer',solution,'explanation',nullif(btrim(item->>'explanation'),'')));
  END LOOP;
  IF p_publish THEN DELETE FROM private.quest_drafts WHERE id=p_id; END IF;
  RETURN version;
END $$;

REVOKE ALL ON FUNCTION public.game_create_chapter(uuid,text,uuid,text),public.game_publish_chapter(uuid),
  public.game_teacher_roster(uuid),public.game_teacher_quests(uuid),
  public.game_save_quest(uuid,uuid,integer,jsonb,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.game_create_chapter(uuid,text,uuid,text),public.game_publish_chapter(uuid),
  public.game_teacher_roster(uuid),public.game_teacher_quests(uuid),
  public.game_save_quest(uuid,uuid,integer,jsonb,boolean) TO authenticated;

-- Return the selected NPC on start and resume. Explanations stay private
-- until the answer was submitted, even for a restored game.
CREATE OR REPLACE FUNCTION private.game_payload(p_run uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT r.state || jsonb_build_object('sessionId',r.id,'npc',n.name,'feedback',q.show_feedback,'qs',(
    SELECT jsonb_agg((v.item - 'accepted') || CASE
      WHEN q.show_feedback AND ((pos-1)<(r.state->>'i')::integer OR
        ((pos-1)=(r.state->>'i')::integer AND r.state->'ans'<>'null'::jsonb))
      THEN jsonb_build_object('f',coalesce(k.answer_key->>'explanation',v.item->>'f',''))
      ELSE jsonb_build_object('a',CASE WHEN v.item->>'t'='sa' THEN '""'::jsonb ELSE '-1'::jsonb END,'f','')
      END ORDER BY pos)
    FROM jsonb_array_elements(r.questions) WITH ORDINALITY v(item,pos)
    LEFT JOIN public.question_answer_keys k ON k.question_id=(v.item->>'id')::uuid
  )) FROM private.game_runs r JOIN public.quests q ON q.id=r.quest_id
  LEFT JOIN public.npc_sprites n ON n.id=q.npc_sprite_id AND n.name IN ('Slime','Golem','Wisp')
  WHERE r.id=p_run AND r.student_id=auth.uid();
$$;
COMMIT;
