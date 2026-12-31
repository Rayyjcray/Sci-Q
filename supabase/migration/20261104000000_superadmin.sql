-- Apply after the dashboard and profile picture migrations.
BEGIN;

CREATE TABLE private.test_accounts (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL UNIQUE
);
CREATE TABLE private.admin_activity (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  occurred_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  actor_id uuid NOT NULL,
  actor_email text NOT NULL,
  action text NOT NULL,
  target_id uuid NOT NULL,
  target_name text NOT NULL
);
REVOKE ALL ON private.test_accounts, private.admin_activity FROM PUBLIC, anon, authenticated;

CREATE FUNCTION private.log_admin(actor uuid, action_name text, target uuid, label text)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  INSERT INTO private.admin_activity(actor_id, actor_email, action, target_id, target_name)
  VALUES (actor, (SELECT email FROM auth.users WHERE id=actor), action_name, target, label);
$$;
REVOKE ALL ON FUNCTION private.log_admin(uuid,text,uuid,text) FROM PUBLIC, anon, authenticated;

-- Only the Auth Admin API can write raw_app_meta_data. GoTrue can apply it in
-- a second statement within the create-user transaction. Ignore user_metadata.
CREATE FUNCTION private.register_test_account() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  creator uuid;
  requested text := NEW.raw_app_meta_data->>'sciq_role';
  label text;
BEGIN
  IF NEW.raw_app_meta_data->'sciq_test' IS DISTINCT FROM 'true'::jsonb
    OR EXISTS (SELECT FROM private.test_accounts WHERE id=NEW.id) THEN
    RETURN NEW;
  END IF;
  creator := (NEW.raw_app_meta_data->>'sciq_creator')::uuid;
  IF coalesce(NEW.email, '') !~ '^[a-z0-9][a-z0-9._-]{0,39}@sciq[.]test$'
    OR coalesce(requested,'') NOT IN ('student','quest_master')
    OR NOT EXISTS (SELECT FROM public.profiles p JOIN auth.users u ON u.id=p.id
      WHERE p.id=creator AND p.role='super_admin' AND u.email_confirmed_at IS NOT NULL AND lower(u.email) ~ '^[^[:space:]@]+@aup[.]edu[.]ph$') THEN
    RAISE EXCEPTION 'Invalid test account request.';
  END IF;
  UPDATE public.profiles SET role=requested::public.user_role WHERE id=NEW.id
    RETURNING display_name INTO STRICT label;
  INSERT INTO private.test_accounts(id,email) VALUES (NEW.id,NEW.email);
  PERFORM private.log_admin(creator,'Test account created',NEW.id,label);
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION private.register_test_account() FROM PUBLIC, anon, authenticated;
-- Runs after on_auth_user_created, including on GoTrue versions inserting all metadata at once.
CREATE TRIGGER sciq_register_test AFTER INSERT OR UPDATE OF raw_app_meta_data ON auth.users
FOR EACH ROW EXECUTE FUNCTION private.register_test_account();

-- The before-user-created hook still rejects every public non-school signup.
-- Password sign-in and refresh also admit explicitly provisioned test identities.
CREATE OR REPLACE FUNCTION public.school_email_access_token(event jsonb)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE mail text := lower(trim(event #>> '{claims,email}'));
BEGIN
  IF coalesce(mail,'') ~ '^[^[:space:]@]+@aup[.]edu[.]ph$' OR (
    event #> '{claims,app_metadata,sciq_test}' = 'true'::jsonb
    AND EXISTS (SELECT FROM private.test_accounts t
      WHERE t.id::text=event->>'user_id' AND t.email=mail)
  ) THEN
    RETURN jsonb_build_object('claims',event->'claims');
  END IF;
  RETURN jsonb_build_object('error', jsonb_build_object('http_code',403,
    'message','Only AUP school accounts and issued test accounts can sign in.'));
END $$;
REVOKE ALL ON FUNCTION public.school_email_access_token(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.school_email_access_token(jsonb) TO supabase_auth_admin;

CREATE OR REPLACE FUNCTION private.game_user() RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE u uuid := auth.uid();
BEGIN
  IF NOT EXISTS (SELECT FROM auth.users a LEFT JOIN private.test_accounts t ON t.id=a.id
    WHERE a.id=u AND (lower(a.email) ~ '^[^[:space:]@]+@aup[.]edu[.]ph$'
      OR (a.email=t.email AND a.raw_app_meta_data->'sciq_test'='true'::jsonb))) THEN
    RAISE EXCEPTION 'Sign in with your school account.';
  END IF;
  RETURN u;
END $$;

-- Allow issued test users to exercise their own picture flow.
CREATE POLICY test_picture_read ON storage.objects FOR SELECT TO authenticated
USING (bucket_id='profile-pictures' AND (storage.foldername(name))[1]=(SELECT auth.uid())::text
  AND (SELECT auth.jwt()) #> '{app_metadata,sciq_test}'='true'::jsonb);
CREATE POLICY test_picture_upload ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id='profile-pictures' AND (storage.foldername(name))[1]=(SELECT auth.uid())::text
  AND (SELECT auth.jwt()) #> '{app_metadata,sciq_test}'='true'::jsonb);

-- Return the server-assigned role. Keep test scores out of real students' rankings.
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
  RETURN result;
END $$;

-- Recheck the current caller for every read and mutation, including Edge requests.
CREATE FUNCTION public.admin_actor() RETURNS uuid
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE actor uuid := private.game_user();
BEGIN
  IF NOT private.is_super_admin() OR EXISTS (SELECT FROM private.test_accounts WHERE id=actor)
    OR NOT EXISTS (SELECT FROM auth.users WHERE id=actor AND email_confirmed_at IS NOT NULL) THEN
    RAISE EXCEPTION 'Super Admin access required.' USING ERRCODE='42501';
  END IF;
  RETURN actor;
END $$;

CREATE FUNCTION public.admin_activity(p_offset integer DEFAULT 0, p_limit integer DEFAULT 20)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM public.admin_actor();
  RETURN jsonb_build_object('total',(SELECT count(*) FROM private.admin_activity),
    'rows',coalesce((SELECT jsonb_agg(item ORDER BY item.id DESC) FROM (
      SELECT id, occurred_at AS "at", actor_email AS actor, action, target_id AS reference, target_name AS name
      FROM private.admin_activity ORDER BY id DESC LIMIT least(50,greatest(1,p_limit)) OFFSET greatest(0,p_offset)
    ) item),'[]'::jsonb));
END $$;

CREATE FUNCTION public.admin_overview() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM public.admin_actor();
  RETURN jsonb_build_object(
    'accounts',count(*),'tests',count(t.id),
    'students',count(*) FILTER (WHERE p.role='student' AND t.id IS NULL),
    'teachers',count(*) FILTER (WHERE p.role='quest_master' AND t.id IS NULL),
    'admins',count(*) FILTER (WHERE p.role='super_admin'),
    'campaigns',(SELECT count(*) FROM public.campaigns),
    'chapters',(SELECT count(*) FROM public.chapters),
    'quests',(SELECT count(*) FROM public.quests),
    'recent',public.admin_activity(0,5)->'rows'
  ) FROM public.profiles p LEFT JOIN private.test_accounts t ON t.id=p.id;
END $$;

CREATE FUNCTION public.admin_accounts(p_search text DEFAULT '', p_tests boolean DEFAULT false, p_offset integer DEFAULT 0)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE term text := lower(trim(coalesce(p_search,'')));
BEGIN
  PERFORM public.admin_actor();
  RETURN (WITH matches AS (
    SELECT p.id, p.display_name AS name, a.email, p.role, t.id IS NOT NULL AS test, p.created_at AS created
    FROM public.profiles p JOIN auth.users a ON p.id=a.id
    LEFT JOIN private.test_accounts t ON t.id=p.id
    WHERE (NOT p_tests OR t.id IS NOT NULL)
      AND (term='' OR strpos(lower(p.display_name),term)>0 OR strpos(lower(a.email),term)>0 OR strpos(p.id::text,term)>0)
  ) SELECT jsonb_build_object('total',(SELECT count(*) FROM matches),
    'rows',coalesce((SELECT jsonb_agg(r ORDER BY created DESC,id) FROM (
      SELECT * FROM matches ORDER BY created DESC,id LIMIT 20 OFFSET greatest(0,p_offset)
    ) r),'[]'::jsonb)));
END $$;

CREATE OR REPLACE FUNCTION public.admin_set_user_role(p_user_id uuid, p_role public.user_role)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE actor uuid := public.admin_actor(); account public.profiles;
BEGIN
  IF actor=p_user_id THEN RAISE EXCEPTION 'You cannot change your own role.'; END IF;
  -- Lock in UUID order so two admins cannot concurrently demote each other.
  PERFORM id FROM public.profiles WHERE id IN (actor,p_user_id) ORDER BY id FOR UPDATE;
  PERFORM public.admin_actor();
  SELECT * INTO account FROM public.profiles WHERE id=p_user_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Profile not found.'; END IF;
  IF account.role=p_role THEN RETURN; END IF;
  IF p_role='super_admin' AND (EXISTS (SELECT FROM private.test_accounts WHERE id=p_user_id)
      OR NOT EXISTS (SELECT FROM auth.users WHERE id=p_user_id AND email_confirmed_at IS NOT NULL AND lower(email) ~ '^[^[:space:]@]+@aup[.]edu[.]ph$')) THEN
    RAISE EXCEPTION 'Only school accounts with a confirmed email can become Super Admins.';
  END IF;
  IF p_role='student' THEN
    IF EXISTS (SELECT FROM public.campaigns WHERE owner_id=p_user_id) THEN
      RAISE EXCEPTION 'Transfer campaign ownership before assigning the Student role.';
    END IF;
    DELETE FROM public.campaign_teachers WHERE teacher_id=p_user_id;
  END IF;
  UPDATE public.profiles SET role=p_role WHERE id=p_user_id;
  PERFORM private.log_admin(actor,'Role changed to ' || initcap(replace(p_role::text,'_',' ')),p_user_id,account.display_name);
END $$;

-- Lock and verify the issued identity before deleting it. The profile, progress,
-- and registry entry cascade; the audit record survives. No real-account delete.
CREATE FUNCTION public.admin_delete_test_account(p_user_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE actor uuid := public.admin_actor(); label text;
BEGIN
  SELECT p.display_name INTO label FROM private.test_accounts t
    JOIN public.profiles p ON p.id=t.id JOIN auth.users a ON a.id=t.id AND a.email=t.email
    WHERE t.id=p_user_id AND p.role<>'super_admin' AND a.raw_app_meta_data->'sciq_test'='true'::jsonb
    FOR UPDATE OF p,a;
  IF NOT FOUND THEN RAISE EXCEPTION 'Only issued test accounts can be deleted.'; END IF;
  DELETE FROM auth.users WHERE id=p_user_id;
  PERFORM private.log_admin(actor,'Test account deleted',p_user_id,label);
EXCEPTION WHEN foreign_key_violation THEN
  RAISE EXCEPTION 'Transfer owned content or remove stored files before deletion.';
END $$;

CREATE FUNCTION public.admin_campaigns() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM public.admin_actor();
  RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id',ca.id,'title',ca.title,
    'published',ca.is_published,'owner',p.display_name,'chapters',coalesce((
      SELECT jsonb_agg(jsonb_build_object('id',ch.id,'title',ch.title,'published',ch.is_published,
        'quests',(SELECT count(*) FROM public.quests q JOIN public.questlines l ON l.id=q.questline_id WHERE l.chapter_id=ch.id))
        ORDER BY ch.sort_order,ch.id) FROM public.chapters ch WHERE ch.campaign_id=ca.id
    ),'[]'::jsonb)) ORDER BY ca.sort_order,ca.id)
    FROM public.campaigns ca JOIN public.profiles p ON p.id=ca.owner_id),'[]'::jsonb);
END $$;

CREATE FUNCTION public.admin_publish(p_kind text,p_id uuid,p_publish boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE actor uuid := public.admin_actor(); label text;
BEGIN
  IF p_kind='campaign' THEN
    UPDATE public.campaigns SET is_published=p_publish WHERE id=p_id RETURNING title INTO label;
  ELSIF p_kind='chapter' THEN
    UPDATE public.chapters SET is_published=p_publish WHERE id=p_id RETURNING title INTO label;
  ELSE RAISE EXCEPTION 'Unknown content type.';
  END IF;
  IF NOT FOUND THEN RAISE EXCEPTION 'Content not found.'; END IF;
  PERFORM private.log_admin(actor,initcap(p_kind) || CASE WHEN p_publish THEN ' published' ELSE ' unpublished' END,p_id,label);
END $$;

REVOKE ALL ON FUNCTION public.admin_actor(), public.admin_activity(integer,integer), public.admin_overview(),
  public.admin_accounts(text,boolean,integer), public.admin_set_user_role(uuid,public.user_role),
  public.admin_delete_test_account(uuid), public.admin_campaigns(), public.admin_publish(text,uuid,boolean)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_actor(), public.admin_activity(integer,integer), public.admin_overview(),
  public.admin_accounts(text,boolean,integer), public.admin_set_user_role(uuid,public.user_role),
  public.admin_delete_test_account(uuid), public.admin_campaigns(), public.admin_publish(text,uuid,boolean)
  TO authenticated;
COMMIT;
