-- Run after the Super Admin migration. Safe to reapply if the original
-- school-only access token hook was restored. Public signup stays school-only.
BEGIN;

DO $$
BEGIN
  IF to_regclass('private.test_accounts') IS NULL THEN
    RAISE EXCEPTION 'Apply 20261104000000_superadmin.sql before test account login.';
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.school_email_access_token(event jsonb)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  claims jsonb := event->'claims';
  mail text := lower(trim(claims->>'email'));
  subject text := coalesce(event->>'user_id', claims->>'sub');
  metadata jsonb := coalesce(nullif(claims->'app_metadata', 'null'::jsonb), '{}'::jsonb);
BEGIN
  IF mail ~ '^[^[:space:]@]+@aup[.]edu[.]ph$' THEN
    RETURN jsonb_build_object('claims', claims);
  END IF;

  -- The incoming JWT may have only the provider or no app_metadata yet.
  -- Verify the issued identity against Auth and the private registry before
  -- supplying the marker. Never accept a suffix or editable user_metadata alone.
  IF mail ~ '^[a-z0-9][a-z0-9._-]{0,39}@sciq[.]test$'
    AND coalesce(claims->>'sub', subject) = subject
    AND jsonb_typeof(metadata) = 'object'
    AND coalesce(metadata->'sciq_test', 'true'::jsonb) = 'true'::jsonb
    AND EXISTS (
      SELECT FROM private.test_accounts t
      JOIN auth.users u ON u.id=t.id AND u.email=t.email
      WHERE t.email=mail AND t.id::text=subject
        AND u.email_confirmed_at IS NOT NULL
        AND u.raw_app_meta_data->'sciq_test' = 'true'::jsonb
    ) THEN
    RETURN jsonb_build_object('claims', jsonb_set(claims, '{app_metadata}',
      metadata || '{"sciq_test":true}'::jsonb));
  END IF;

  RETURN jsonb_build_object('error', jsonb_build_object('http_code',403,
    'message','Use your AUP school email or a test account issued by a Super Admin.'));
END $$;

REVOKE ALL ON FUNCTION public.school_email_access_token(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.school_email_access_token(jsonb) TO supabase_auth_admin;

COMMIT;
