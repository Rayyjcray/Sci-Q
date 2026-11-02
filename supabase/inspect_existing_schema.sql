-- Read-only. Inspect an existing backend before choosing a migration path.
-- This returns one JSON value; it does not read student rows or change anything.
SELECT jsonb_pretty(jsonb_build_object(
  'columns', (
    SELECT jsonb_agg(jsonb_build_object(
      'table', table_name, 'column', column_name, 'type', udt_name,
      'nullable', is_nullable, 'default', column_default
    ) ORDER BY table_name, ordinal_position)
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name NOT IN ('chapter_leaderboard', 'cumulative_leaderboard')
  ),
  'constraints', (
    SELECT jsonb_agg(jsonb_build_object(
      'table', c.relname, 'name', co.conname,
      'definition', pg_get_constraintdef(co.oid)
    ) ORDER BY c.relname, co.conname)
    FROM pg_constraint co
    JOIN pg_class c ON c.oid = co.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
  ),
  'helpers', (
    SELECT jsonb_agg(jsonb_build_object(
      'schema', n.nspname, 'name', p.proname,
      'definition', pg_get_functiondef(p.oid)
    ) ORDER BY n.nspname, p.proname)
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname IN ('public', 'private')
      AND p.proname IN (
        'handle_new_user', 'protect_profile_role', 'current_role',
        'is_super_admin', 'is_quest_master', 'can_manage_campaign',
        'can_manage_chapter', 'can_manage_quest', 'is_enrolled_in_chapter'
      )
      AND p.prokind = 'f'
  ),
  'policies', (
    SELECT jsonb_agg(jsonb_build_object(
      'table', tablename, 'name', policyname, 'command', cmd,
      'using', qual, 'check', with_check
    ) ORDER BY tablename, policyname)
    FROM pg_policies WHERE schemaname = 'public'
  )
)) AS schema_details;
