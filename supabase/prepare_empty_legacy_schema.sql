-- ONE-TIME SQL Editor preparation for the empty legacy schema in Result.txt.
-- Run manually BEFORE the migrations, never as part of the migration chain.
-- Removes empty legacy public tables and conflicting enum types only.
-- auth and storage are not modified. No CASCADE: unexpected dependencies stop it.
BEGIN;

DO $$
DECLARE
  item record;
  has_rows boolean;
  expected_tables text[] := ARRAY[
    'accessories', 'achievements', 'attempt_answers', 'campaigns', 'chapters',
    'npc_sprites', 'powerups', 'progression_rules', 'questions', 'questlines',
    'quests', 'student_accessories', 'student_achievements', 'student_attempts',
    'student_chapter_stats', 'student_levels', 'student_levelups',
    'student_powerups', 'student_progress', 'users', 'xp_transactions'
  ];
BEGIN
  IF to_regclass('public.profiles') IS NOT NULL OR NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'users'
      AND column_name = 'uid' AND udt_name = 'text'
  ) THEN
    RAISE EXCEPTION 'Stopped: this is not the expected legacy schema, or preparation already ran.';
  END IF;

  IF EXISTS (SELECT 1 FROM auth.users) THEN
    RAISE EXCEPTION 'Stopped: auth.users contains accounts. Preserve and map accounts before migrating.';
  END IF;

  FOR item IN
    SELECT c.relname FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
    ORDER BY c.relname
  LOOP
    IF NOT (item.relname = ANY(expected_tables)) THEN
      RAISE EXCEPTION 'Stopped: unexpected public table %. Review it before proceeding.', item.relname;
    END IF;
    -- Keep writes out between the emptiness check and DROP.
    EXECUTE format('LOCK TABLE public.%I IN ACCESS EXCLUSIVE MODE', item.relname);
    EXECUTE format('SELECT EXISTS (SELECT 1 FROM public.%I LIMIT 1)', item.relname)
      INTO has_rows;
    IF has_rows THEN
      RAISE EXCEPTION 'Stopped: public.% contains data. No tables have been removed.', item.relname;
    END IF;
  END LOOP;
END $$;

DROP VIEW IF EXISTS public.chapter_leaderboard, public.cumulative_leaderboard;

-- A single DROP handles foreign keys between the listed legacy tables.
DROP TABLE IF EXISTS
  public.accessories, public.achievements, public.attempt_answers,
  public.campaigns, public.chapters, public.npc_sprites, public.powerups,
  public.progression_rules, public.questions, public.questlines, public.quests,
  public.student_accessories, public.student_achievements, public.student_attempts,
  public.student_chapter_stats, public.student_levels, public.student_levelups,
  public.student_powerups, public.student_progress, public.users,
  public.xp_transactions;

DROP TYPE IF EXISTS public.user_role, public.quest_type, public.rarity,
  public.accessory_category, public.progress_status, public.rule_action,
  public.attempt_status;

COMMIT;
