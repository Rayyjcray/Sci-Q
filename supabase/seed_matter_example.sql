-- OPTIONAL sample content. Run only on your testing backend after all migrations.
-- Change teacher_email to an existing Quest Master's school email before running.
-- This is starter content for testing the integration, not a reviewed curriculum.
DO $$
DECLARE teacher_email text := 'teacher@aup.edu.ph'; teacher_id uuid;
  campaign uuid := 'c0000000-0000-0000-0000-000000000001';
  chapter uuid := 'c0000000-0000-0000-0000-000000000002';
  line uuid := 'c0000000-0000-0000-0000-000000000003';
  quest uuid; question uuid; entry jsonb; i integer; j integer;
  titles text[] := ARRAY['Meet the Matter','States of Matter','Physical Properties','Chemical Properties','Mixtures','Solutions','Separating Mixtures','Density','Elements','Compounds','The Matter Master'];
  pool jsonb := '[
    {"prompt":"Which state keeps its volume but takes the shape of its container?","choices":["Solid","Liquid","Gas"],"answer":"Liquid"},
    {"prompt":"Which is a mixture?","choices":["Salt","Saltwater","Oxygen"],"answer":"Saltwater"},
    {"prompt":"Which formula calculates density?","choices":["Mass divided by volume","Volume divided by mass","Mass plus volume"],"answer":"Mass divided by volume"},
    {"prompt":"What is the change from gas to liquid called?","choices":["Evaporation","Condensation","Melting"],"answer":"Condensation"},
    {"prompt":"Which change is physical?","choices":["Rusting iron","Burning wood","Boiling water"],"answer":"Boiling water"},
    {"prompt":"What contains only one kind of atom?","choices":["An element","A mixture","A solution"],"answer":"An element"}
  ]';
BEGIN
  SELECT id INTO teacher_id FROM public.profiles WHERE lower(email)=lower(teacher_email) AND role::text IN ('quest_master','super_admin');
  IF teacher_id IS NULL THEN RAISE EXCEPTION 'Set teacher_email to an existing Quest Master profile. An administrator must assign the role first.'; END IF;
  INSERT INTO public.campaigns(id,title,owner_id,is_published) VALUES(campaign,'Science sample campaign',teacher_id,true) ON CONFLICT DO NOTHING;
  IF NOT EXISTS(SELECT 1 FROM public.campaigns WHERE id=campaign AND owner_id=teacher_id) THEN RAISE EXCEPTION 'The sample campaign already belongs to another teacher.'; END IF;
  INSERT INTO public.chapters(id,campaign_id,title,is_published) VALUES(chapter,campaign,'Chapter 1: Matter',true) ON CONFLICT DO NOTHING;
  INSERT INTO public.questlines(id,chapter_id,title) VALUES(line,chapter,'Matter trail') ON CONFLICT DO NOTHING;
  FOR i IN 1..11 LOOP
    quest:=md5('sciq-sample-quest-'||i)::uuid;
    INSERT INTO public.quests(id,questline_id,title,quest_type,is_boss,sort_order,xp_value,is_published)
      VALUES(quest,line,titles[i],'multiple_choice',i=11,i,CASE WHEN i=11 THEN 25 ELSE 7.5 END,true) ON CONFLICT DO NOTHING;
    FOR j IN 1..CASE WHEN i=11 THEN 5 ELSE 3 END LOOP
      question:=md5('sciq-sample-question-'||i||'-'||j)::uuid;
      entry:=pool->((i+j-2)%jsonb_array_length(pool));
      INSERT INTO public.questions(id,quest_id,prompt,choices,sort_order) VALUES(question,quest,entry->>'prompt',entry->'choices',j) ON CONFLICT DO NOTHING;
      INSERT INTO public.question_answer_keys(question_id,answer_key) VALUES(question,jsonb_build_object('answer',entry->>'answer')) ON CONFLICT DO NOTHING;
    END LOOP;
  END LOOP;
END $$;
