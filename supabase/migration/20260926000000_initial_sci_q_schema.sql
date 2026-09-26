-- ============================================================
-- SCI-Q INITIAL DATABASE SCHEMA
-- Supabase / PostgreSQL
-- ============================================================
--
-- Authentication:
--   Supabase Auth: auth.users
--   Application profile: public.profiles
--
-- Roles:
--   student
--   quest_master
--   super_admin
--
-- Important:
--   Students cannot directly write scores, correctness, XP,
--   level, or progression records.
--   Attempt submission is handled by public.submit_quest_attempt().
-- ============================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE SCHEMA IF NOT EXISTS private;

-- ============================================================
-- ENUM TYPES
-- ============================================================

CREATE TYPE public.user_role AS ENUM (
  'student',
  'quest_master',
  'super_admin'
);

CREATE TYPE public.quest_type AS ENUM (
  'multiple_choice',
  'true_false',
  'short_answer',
  'image_based',
  'drawing_submit'
);

CREATE TYPE public.rarity AS ENUM (
  'common',
  'rare',
  'mythic',
  'radiant'
);

CREATE TYPE public.accessory_category AS ENUM (
  'hat',
  'clothes',
  'bag',
  'accessory',
  'badge'
);

CREATE TYPE public.progress_status AS ENUM (
  'locked',
  'available',
  'in_progress',
  'completed'
);

CREATE TYPE public.attempt_status AS ENUM (
  'submitted',
  'pending_review',
  'scored'
);

CREATE TYPE public.rule_action AS ENUM (
  'unlock_next',
  'retry',
  'remediation'
);

-- ============================================================
-- PROFILES
-- ============================================================

CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL CHECK (length(trim(display_name)) >= 2),
  avatar_url TEXT,
  role public.user_role NOT NULL DEFAULT 'student',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.profiles IS
'Application profile connected to Supabase Auth users.';

COMMENT ON COLUMN public.profiles.role IS
'Authorization role. Never accept this value from user metadata or public signup forms.';

-- Prevent ordinary authenticated users from changing protected profile fields.
CREATE OR REPLACE FUNCTION private.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER profiles_set_updated_at
BEFORE UPDATE ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION private.set_updated_at();

-- Safely create a student profile after Supabase Auth signup.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles (
    id,
    email,
    display_name,
    role
  )
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(
      NULLIF(trim(NEW.raw_user_meta_data ->> 'display_name'), ''),
      NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''),
      split_part(COALESCE(NEW.email, 'student'), '@', 1)
    ),
    'student'
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW
EXECUTE FUNCTION public.handle_new_user();

-- ============================================================
-- AUTHORIZATION HELPER FUNCTIONS
-- ============================================================

CREATE OR REPLACE FUNCTION private.current_role()
RETURNS public.user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT p.role
  FROM public.profiles p
  WHERE p.id = (SELECT auth.uid());
$$;

CREATE OR REPLACE FUNCTION private.is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = (SELECT auth.uid())
      AND p.role = 'super_admin'
  );
$$;

CREATE OR REPLACE FUNCTION private.is_quest_master()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = (SELECT auth.uid())
      AND p.role IN ('quest_master', 'super_admin')
  );
$$;

-- ============================================================
-- CONTENT HIERARCHY
-- Campaign > Chapter > Questline > Quest > Question
-- ============================================================

CREATE TABLE public.campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL CHECK (length(trim(title)) >= 2),
  description TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  owner_id UUID NOT NULL REFERENCES public.profiles(id),
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.campaign_teachers (
  campaign_id UUID NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  teacher_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (campaign_id, teacher_id)
);

CREATE TABLE public.chapters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (length(trim(title)) >= 2),
  description TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  total_xp NUMERIC(8,2) NOT NULL DEFAULT 100.00 CHECK (total_xp > 0),
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.questlines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  chapter_id UUID NOT NULL REFERENCES public.chapters(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (length(trim(title)) >= 2),
  description TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.npc_sprites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  image_path TEXT NOT NULL,
  is_boss_sprite BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.quests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  questline_id UUID NOT NULL REFERENCES public.questlines(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (length(trim(title)) >= 2),
  description TEXT,
  quest_type public.quest_type NOT NULL,
  is_boss BOOLEAN NOT NULL DEFAULT FALSE,
  difficulty INTEGER NOT NULL DEFAULT 1 CHECK (difficulty BETWEEN 1 AND 3),
  max_attempts INTEGER NOT NULL DEFAULT 3 CHECK (max_attempts > 0),
  time_limit_seconds INTEGER CHECK (
    time_limit_seconds IS NULL OR time_limit_seconds > 0
  ),
  passing_score_percent NUMERIC(5,2) NOT NULL DEFAULT 70.00 CHECK (
    passing_score_percent BETWEEN 0 AND 100
  ),
  xp_value NUMERIC(8,2) NOT NULL DEFAULT 7.50 CHECK (xp_value >= 0),
  npc_sprite_id UUID REFERENCES public.npc_sprites(id) ON DELETE SET NULL,
  feedback_text TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT boss_xp_check
    CHECK (
      (is_boss = FALSE AND xp_value <= 100)
      OR
      (is_boss = TRUE AND xp_value = 25.00)
    )
);

CREATE UNIQUE INDEX one_boss_per_questline
ON public.quests (questline_id)
WHERE is_boss = TRUE;

CREATE TABLE public.quest_prerequisites (
  quest_id UUID NOT NULL REFERENCES public.quests(id) ON DELETE CASCADE,
  prerequisite_quest_id UUID NOT NULL REFERENCES public.quests(id) ON DELETE CASCADE,
  PRIMARY KEY (quest_id, prerequisite_quest_id),
  CHECK (quest_id <> prerequisite_quest_id)
);

CREATE TABLE public.questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quest_id UUID NOT NULL REFERENCES public.quests(id) ON DELETE CASCADE,
  prompt TEXT NOT NULL,
  image_path TEXT,
  choices JSONB,
  sort_order INTEGER NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  points NUMERIC(8,2) NOT NULL DEFAULT 1.00 CHECK (points > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Answer keys are stored separately from questions.
-- Students receive question content but not this table.
CREATE TABLE public.question_answer_keys (
  question_id UUID PRIMARY KEY REFERENCES public.questions(id) ON DELETE CASCADE,
  answer_key JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON COLUMN public.question_answer_keys.answer_key IS
'Examples: {"answer":"A"}, {"answer":"true"}, {"accepted":["mitosis","cell division"]}.';

-- ============================================================
-- STUDENT ENROLLMENT
-- ============================================================

CREATE TABLE public.chapter_enrollments (
  chapter_id UUID NOT NULL REFERENCES public.chapters(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  enrolled_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  enrollment_code TEXT,
  enrolled_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  PRIMARY KEY (chapter_id, student_id)
);

-- ============================================================
-- REWARD CATALOGS
-- ============================================================

CREATE TABLE public.accessories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  category public.accessory_category NOT NULL,
  rarity public.rarity NOT NULL DEFAULT 'common',
  image_path TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.powerups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  effect_description TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.achievements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL,
  condition_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  badge_image_path TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================
-- STUDENT PROGRESS
-- ============================================================

CREATE TABLE public.student_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  quest_id UUID NOT NULL REFERENCES public.quests(id) ON DELETE CASCADE,
  status public.progress_status NOT NULL DEFAULT 'locked',
  attempts_used INTEGER NOT NULL DEFAULT 0 CHECK (attempts_used >= 0),
  best_score_percent NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (
    best_score_percent BETWEEN 0 AND 100
  ),
  completed_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (student_id, quest_id)
);

CREATE TABLE public.student_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  quest_id UUID NOT NULL REFERENCES public.quests(id) ON DELETE CASCADE,
  attempt_number INTEGER NOT NULL CHECK (attempt_number > 0),
  score_percent NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (
    score_percent BETWEEN 0 AND 100
  ),
  status public.attempt_status NOT NULL DEFAULT 'submitted',
  is_passing BOOLEAN NOT NULL DEFAULT FALSE,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (student_id, quest_id, attempt_number)
);

CREATE TABLE public.attempt_answers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_id UUID NOT NULL REFERENCES public.student_attempts(id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  response_text TEXT,
  response_json JSONB,
  response_image_path TEXT,
  is_correct BOOLEAN NOT NULL DEFAULT FALSE,
  points_earned NUMERIC(8,2) NOT NULL DEFAULT 0 CHECK (points_earned >= 0),
  consecutive_correct_before INTEGER NOT NULL DEFAULT 0 CHECK (
    consecutive_correct_before >= 0
  ),
  UNIQUE (attempt_id, question_id)
);

CREATE TABLE public.student_chapter_stats (
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  chapter_id UUID NOT NULL REFERENCES public.chapters(id) ON DELETE CASCADE,
  chapter_xp NUMERIC(8,2) NOT NULL DEFAULT 0 CHECK (chapter_xp >= 0),
  regular_quests_completed INTEGER NOT NULL DEFAULT 0 CHECK (
    regular_quests_completed >= 0
  ),
  boss_completed BOOLEAN NOT NULL DEFAULT FALSE,
  boss_completed_at TIMESTAMPTZ,
  total_attempts_used INTEGER NOT NULL DEFAULT 0 CHECK (
    total_attempts_used >= 0
  ),
  PRIMARY KEY (student_id, chapter_id)
);

-- ============================================================
-- XP, LEVELS, REWARDS, AND ACHIEVEMENTS
-- ============================================================

CREATE TABLE public.student_levels (
  student_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  level INTEGER NOT NULL DEFAULT 1 CHECK (level >= 1),
  cumulative_xp NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (cumulative_xp >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.xp_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  quest_id UUID REFERENCES public.quests(id) ON DELETE SET NULL,
  chapter_id UUID REFERENCES public.chapters(id) ON DELETE SET NULL,
  amount NUMERIC(8,2) NOT NULL CHECK (amount > 0),
  source TEXT NOT NULL CHECK (
    source IN ('regular_quest', 'boss_quest', 'achievement', 'admin_adjustment')
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX one_xp_reward_per_quest
ON public.xp_transactions (student_id, quest_id)
WHERE quest_id IS NOT NULL
  AND source IN ('regular_quest', 'boss_quest');

CREATE TABLE public.student_levelups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  new_level INTEGER NOT NULL CHECK (new_level >= 1),
  offered_accessory_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  chosen_accessory_id UUID REFERENCES public.accessories(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.student_accessories (
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  accessory_id UUID NOT NULL REFERENCES public.accessories(id) ON DELETE CASCADE,
  equipped BOOLEAN NOT NULL DEFAULT FALSE,
  unlocked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (student_id, accessory_id)
);

CREATE TABLE public.student_powerups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  powerup_id UUID NOT NULL REFERENCES public.powerups(id) ON DELETE RESTRICT,
  earned_quest_id UUID NOT NULL REFERENCES public.quests(id) ON DELETE RESTRICT,
  earned_attempt_id UUID REFERENCES public.student_attempts(id) ON DELETE SET NULL,
  activated_at TIMESTAMPTZ,
  earned_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.student_achievements (
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  achievement_id UUID NOT NULL REFERENCES public.achievements(id) ON DELETE CASCADE,
  earned_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (student_id, achievement_id)
);

-- ============================================================
-- ADMINISTRATIVE PROGRESSION RULES
-- ============================================================

CREATE TABLE public.progression_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quest_id UUID REFERENCES public.quests(id) ON DELETE CASCADE,
  chapter_id UUID REFERENCES public.chapters(id) ON DELETE CASCADE,
  condition_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  action public.rule_action NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (quest_id IS NOT NULL OR chapter_id IS NOT NULL)
);

-- ============================================================
-- INDEXES
-- ============================================================

CREATE INDEX campaigns_owner_id_idx
ON public.campaigns(owner_id);

CREATE INDEX campaign_teachers_teacher_id_idx
ON public.campaign_teachers(teacher_id);

CREATE INDEX chapters_campaign_id_idx
ON public.chapters(campaign_id);

CREATE INDEX questlines_chapter_id_idx
ON public.questlines(chapter_id);

CREATE INDEX quests_questline_id_idx
ON public.quests(questline_id);

CREATE INDEX quests_published_idx
ON public.quests(is_published);

CREATE INDEX questions_quest_id_idx
ON public.questions(quest_id);

CREATE INDEX enrollments_student_id_idx
ON public.chapter_enrollments(student_id);

CREATE INDEX progress_student_id_idx
ON public.student_progress(student_id);

CREATE INDEX progress_quest_id_idx
ON public.student_progress(quest_id);

CREATE INDEX attempts_student_quest_idx
ON public.student_attempts(student_id, quest_id);

CREATE INDEX attempt_answers_attempt_id_idx
ON public.attempt_answers(attempt_id);

CREATE INDEX xp_student_id_idx
ON public.xp_transactions(student_id);

CREATE INDEX chapter_stats_chapter_id_idx
ON public.student_chapter_stats(chapter_id);

-- ============================================================
-- CONTENT OWNERSHIP HELPERS
-- ============================================================

CREATE OR REPLACE FUNCTION private.can_manage_campaign(p_campaign_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT
    private.is_super_admin()
    OR EXISTS (
      SELECT 1
      FROM public.campaigns c
      WHERE c.id = p_campaign_id
        AND (
          c.owner_id = (SELECT auth.uid())
          OR EXISTS (
            SELECT 1
            FROM public.campaign_teachers ct
            WHERE ct.campaign_id = c.id
              AND ct.teacher_id = (SELECT auth.uid())
          )
        )
    );
$$;

CREATE OR REPLACE FUNCTION private.can_manage_chapter(p_chapter_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT
    private.is_super_admin()
    OR EXISTS (
      SELECT 1
      FROM public.chapters ch
      JOIN public.campaigns c ON c.id = ch.campaign_id
      LEFT JOIN public.campaign_teachers ct ON ct.campaign_id = c.id
      WHERE ch.id = p_chapter_id
        AND (
          c.owner_id = (SELECT auth.uid())
          OR ct.teacher_id = (SELECT auth.uid())
        )
    );
$$;

CREATE OR REPLACE FUNCTION private.can_manage_quest(p_quest_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.quests q
    JOIN public.questlines ql ON ql.id = q.questline_id
    WHERE q.id = p_quest_id
      AND private.can_manage_chapter(ql.chapter_id)
  );
$$;

CREATE OR REPLACE FUNCTION private.is_enrolled_in_chapter(
  p_student_id UUID,
  p_chapter_id UUID
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.chapter_enrollments ce
    WHERE ce.student_id = p_student_id
      AND ce.chapter_id = p_chapter_id
      AND ce.is_active = TRUE
  );
$$;

-- ============================================================
-- PROFILE ROLE ADMINISTRATION
-- ============================================================

CREATE OR REPLACE FUNCTION public.admin_set_user_role(
  p_user_id UUID,
  p_role public.user_role
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT private.is_super_admin() THEN
    RAISE EXCEPTION 'Only a Super Admin may change user roles';
  END IF;

  UPDATE public.profiles
  SET role = p_role,
      updated_at = now()
  WHERE id = p_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profile not found';
  END IF;
END;
$$;

-- ============================================================
-- SERVER-SIDE ATTEMPT SUBMISSION
-- ============================================================
--
-- p_answers format:
-- [
--   {
--     "question_id": "uuid",
--     "response_text": "answer"
--   }
-- ]
--
-- For image or drawing answers:
-- [
--   {
--     "question_id": "uuid",
--     "response_image_path": "student-id/attempt-id/file.png"
--   }
-- ]
--
-- Drawing activities are marked pending_review until a teacher
-- reviews them. Objective question types are scored automatically.
-- ============================================================

CREATE OR REPLACE FUNCTION public.submit_quest_attempt(
  p_quest_id UUID,
  p_answers JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_student_id UUID := (SELECT auth.uid());
  v_quest RECORD;
  v_chapter_id UUID;
  v_attempt_number INTEGER;
  v_attempt_id UUID;
  v_total_questions INTEGER;
  v_answered_questions INTEGER;
  v_total_points NUMERIC := 0;
  v_earned_points NUMERIC := 0;
  v_score_percent NUMERIC(5,2);
  v_is_drawing BOOLEAN := FALSE;
  v_is_passing BOOLEAN := FALSE;
  v_question RECORD;
  v_response JSONB;
  v_response_text TEXT;
  v_expected_answer TEXT;
  v_is_correct BOOLEAN;
  v_consecutive INTEGER := 0;
BEGIN
  IF v_student_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF jsonb_typeof(p_answers) <> 'array' THEN
    RAISE EXCEPTION 'Answers must be a JSON array';
  END IF;

  SELECT
    q.*,
    ql.chapter_id
  INTO v_quest
  FROM public.quests q
  JOIN public.questlines ql ON ql.id = q.questline_id
  WHERE q.id = p_quest_id
    AND q.is_published = TRUE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Quest not found or not published';
  END IF;

  v_chapter_id := v_quest.chapter_id;

  IF NOT private.is_enrolled_in_chapter(v_student_id, v_chapter_id) THEN
    RAISE EXCEPTION 'Student is not enrolled in this Chapter';
  END IF;

  SELECT COALESCE(MAX(sa.attempt_number), 0) + 1
  INTO v_attempt_number
  FROM public.student_attempts sa
  WHERE sa.student_id = v_student_id
    AND sa.quest_id = p_quest_id;

  IF v_attempt_number > v_quest.max_attempts THEN
    RAISE EXCEPTION 'Maximum number of attempts has been reached';
  END IF;

  SELECT COUNT(*)
  INTO v_total_questions
  FROM public.questions qu
  WHERE qu.quest_id = p_quest_id;

  SELECT COUNT(*)
  INTO v_answered_questions
  FROM jsonb_array_elements(p_answers);

  IF v_total_questions = 0 THEN
    RAISE EXCEPTION 'Quest has no questions';
  END IF;

  IF v_answered_questions <> v_total_questions THEN
    RAISE EXCEPTION 'Every question must have an answer';
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.questions qu
    WHERE qu.quest_id = p_quest_id
      AND EXISTS (
        SELECT 1
        FROM jsonb_array_elements(p_answers) a
        WHERE (a ->> 'question_id')::UUID = qu.id
          AND a ? 'response_image_path'
      )
  )
  INTO v_is_drawing;

  INSERT INTO public.student_attempts (
    student_id,
    quest_id,
    attempt_number,
    status
  )
  VALUES (
    v_student_id,
    p_quest_id,
    v_attempt_number,
    CASE
      WHEN v_quest.quest_type = 'drawing_submit'
        THEN 'pending_review'::public.attempt_status
      ELSE 'submitted'::public.attempt_status
    END
  )
  RETURNING id INTO v_attempt_id;

  FOR v_question IN
    SELECT
      qu.id,
      qu.points,
      qk.answer_key
    FROM public.questions qu
    LEFT JOIN public.question_answer_keys qk
      ON qk.question_id = qu.id
    WHERE qu.quest_id = p_quest_id
    ORDER BY qu.sort_order, qu.id
  LOOP
    v_response :=
      (
        SELECT a
        FROM jsonb_array_elements(p_answers) a
        WHERE (a ->> 'question_id')::UUID = v_question.id
        LIMIT 1
      );

    v_response_text := NULLIF(
      lower(trim(v_response ->> 'response_text')),
      ''
    );

    v_expected_answer := lower(trim(
      COALESCE(v_question.answer_key ->> 'answer', '')
    ));

    v_is_correct :=
      CASE
        WHEN v_quest.quest_type = 'drawing_submit' THEN FALSE
        WHEN v_expected_answer = '' THEN FALSE
        WHEN v_response_text = v_expected_answer THEN TRUE
        WHEN jsonb_typeof(v_question.answer_key -> 'accepted') = 'array'
          AND EXISTS (
            SELECT 1
            FROM jsonb_array_elements_text(
              v_question.answer_key -> 'accepted'
            ) accepted_answer
            WHERE lower(trim(accepted_answer)) = v_response_text
          )
          THEN TRUE
        ELSE FALSE
      END;

    INSERT INTO public.attempt_answers (
      attempt_id,
      question_id,
      response_text,
      response_json,
      response_image_path,
      is_correct,
      points_earned,
      consecutive_correct_before
    )
    VALUES (
      v_attempt_id,
      v_question.id,
      v_response_text,
      v_response,
      NULLIF(v_response ->> 'response_image_path', ''),
      v_is_correct,
      CASE WHEN v_is_correct THEN v_question.points ELSE 0 END,
      v_consecutive
    );

    v_total_points := v_total_points + v_question.points;

    IF v_is_correct THEN
      v_earned_points := v_earned_points + v_question.points;
      v_consecutive := v_consecutive + 1;
    ELSE
      v_consecutive := 0;
    END IF;
  END LOOP;

  IF v_quest.quest_type = 'drawing_submit' THEN
    v_score_percent := 0;
    v_is_passing := FALSE;
  ELSE
    v_score_percent := ROUND(
      (v_earned_points / NULLIF(v_total_points, 0)) * 100,
      2
    );
    v_is_passing := v_score_percent >= v_quest.passing_score_percent;
  END IF;

  UPDATE public.student_attempts
  SET score_percent = v_score_percent,
      is_passing = v_is_passing,
      status = CASE
        WHEN v_quest.quest_type = 'drawing_submit'
          THEN 'pending_review'::public.attempt_status
        ELSE 'scored'::public.attempt_status
      END
  WHERE id = v_attempt_id;

  INSERT INTO public.student_progress (
    student_id,
    quest_id,
    status,
    attempts_used,
    best_score_percent,
    completed_at
  )
  VALUES (
    v_student_id,
    p_quest_id,
    CASE
      WHEN v_is_passing THEN 'completed'::public.progress_status
      ELSE 'in_progress'::public.progress_status
    END,
    1,
    v_score_percent,
    CASE WHEN v_is_passing THEN now() ELSE NULL END
  )
  ON CONFLICT (student_id, quest_id)
  DO UPDATE SET
    status = CASE
      WHEN EXCLUDED.status = 'completed'::public.progress_status
        THEN 'completed'::public.progress_status
      ELSE public.student_progress.status
    END,
    attempts_used = public.student_progress.attempts_used + 1,
    best_score_percent = GREATEST(
      public.student_progress.best_score_percent,
      EXCLUDED.best_score_percent
    ),
    completed_at = COALESCE(
      public.student_progress.completed_at,
      EXCLUDED.completed_at
    ),
    updated_at = now();

  INSERT INTO public.student_chapter_stats (
    student_id,
    chapter_id,
    total_attempts_used,
    regular_quests_completed
  )
  VALUES (
    v_student_id,
    v_chapter_id,
    1,
    CASE
      WHEN v_is_passing AND v_quest.is_boss = FALSE THEN 1
      ELSE 0
    END
  )
  ON CONFLICT (student_id, chapter_id)
  DO UPDATE SET
    total_attempts_used =
      public.student_chapter_stats.total_attempts_used + 1,
    regular_quests_completed =
      public.student_chapter_stats.regular_quests_completed
      + CASE
          WHEN v_is_passing AND v_quest.is_boss = FALSE THEN 1
          ELSE 0
        END;

  -- Award XP only once after a successful objective quest.
  IF v_is_passing
     AND v_quest.quest_type <> 'drawing_submit'
  THEN
    INSERT INTO public.xp_transactions (
      student_id,
      quest_id,
      chapter_id,
      amount,
      source
    )
    VALUES (
      v_student_id,
      p_quest_id,
      v_chapter_id,
      v_quest.xp_value,
      CASE
        WHEN v_quest.is_boss
          THEN 'boss_quest'
        ELSE 'regular_quest'
      END
    )
    ON CONFLICT DO NOTHING;

    INSERT INTO public.student_levels (
      student_id,
      level,
      cumulative_xp
    )
    VALUES (
      v_student_id,
      1,
      v_quest.xp_value
    )
    ON CONFLICT (student_id)
    DO UPDATE SET
      cumulative_xp =
        public.student_levels.cumulative_xp + v_quest.xp_value,
      level = FLOOR(
        (public.student_levels.cumulative_xp + v_quest.xp_value) / 100
      )::INTEGER + 1,
      updated_at = now();

    UPDATE public.student_chapter_stats
    SET chapter_xp = chapter_xp + v_quest.xp_value,
        boss_completed = CASE
          WHEN v_quest.is_boss THEN TRUE
          ELSE boss_completed
        END,
        boss_completed_at = CASE
          WHEN v_quest.is_boss THEN now()
          ELSE boss_completed_at
        END
    WHERE student_id = v_student_id
      AND chapter_id = v_chapter_id;
  END IF;

  RETURN jsonb_build_object(
    'attempt_id', v_attempt_id,
    'attempt_number', v_attempt_number,
    'score_percent', v_score_percent,
    'is_passing', v_is_passing,
    'status',
      CASE
        WHEN v_quest.quest_type = 'drawing_submit'
          THEN 'pending_review'
        ELSE 'scored'
      END
  );
END;
$$;

-- Only authenticated users may submit attempts through the function.
REVOKE ALL ON FUNCTION public.submit_quest_attempt(UUID, JSONB)
FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.submit_quest_attempt(UUID, JSONB)
TO authenticated;

REVOKE ALL ON FUNCTION public.admin_set_user_role(UUID, public.user_role)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.admin_set_user_role(UUID, public.user_role)
TO authenticated;

-- ============================================================
-- LEADERBOARD VIEWS
-- ============================================================

CREATE OR REPLACE VIEW public.chapter_leaderboard
WITH (security_invoker = true)
AS
SELECT
  scs.chapter_id,
  scs.student_id,
  p.display_name,
  scs.chapter_xp,
  scs.boss_completed,
  RANK() OVER (
    PARTITION BY scs.chapter_id
    ORDER BY
      scs.chapter_xp DESC,
      scs.total_attempts_used ASC,
      scs.boss_completed_at ASC NULLS LAST
  ) AS rank
FROM public.student_chapter_stats scs
JOIN public.profiles p
  ON p.id = scs.student_id;

CREATE OR REPLACE VIEW public.cumulative_leaderboard
WITH (security_invoker = true)
AS
SELECT
  sl.student_id,
  p.display_name,
  sl.cumulative_xp,
  sl.level,
  RANK() OVER (
    ORDER BY sl.cumulative_xp DESC
  ) AS rank
FROM public.student_levels sl
JOIN public.profiles p
  ON p.id = sl.student_id;

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaign_teachers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chapters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.questlines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.npc_sprites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quest_prerequisites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_answer_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chapter_enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.accessories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.powerups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attempt_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_chapter_stats ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_levels ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.xp_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_levelups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_accessories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_powerups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.progression_rules ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- PROFILE POLICIES
-- ============================================================

CREATE POLICY profiles_select_authenticated
ON public.profiles
FOR SELECT
TO authenticated
USING (TRUE);

CREATE POLICY profiles_update_self
ON public.profiles
FOR UPDATE
TO authenticated
USING ((SELECT auth.uid()) = id)
WITH CHECK ((SELECT auth.uid()) = id);

CREATE POLICY profiles_super_admin_all
ON public.profiles
FOR ALL
TO authenticated
USING (private.is_super_admin())
WITH CHECK (private.is_super_admin());

-- ============================================================
-- CONTENT POLICIES
-- ============================================================

CREATE POLICY campaigns_select_authenticated
ON public.campaigns
FOR SELECT
TO authenticated
USING (
  is_published = TRUE
  OR owner_id = (SELECT auth.uid())
  OR private.is_super_admin()
  OR EXISTS (
    SELECT 1
    FROM public.campaign_teachers ct
    WHERE ct.campaign_id = campaigns.id
      AND ct.teacher_id = (SELECT auth.uid())
  )
);

CREATE POLICY campaigns_insert_teacher
ON public.campaigns
FOR INSERT
TO authenticated
WITH CHECK (
  private.is_super_admin()
  OR (
    private.is_quest_master()
    AND owner_id = (SELECT auth.uid())
  )
);

CREATE POLICY campaigns_update_manager
ON public.campaigns
FOR UPDATE
TO authenticated
USING (private.can_manage_campaign(id))
WITH CHECK (
  private.can_manage_campaign(id)
);

CREATE POLICY campaigns_delete_manager
ON public.campaigns
FOR DELETE
TO authenticated
USING (private.can_manage_campaign(id));

CREATE POLICY campaign_teachers_select_manager
ON public.campaign_teachers
FOR SELECT
TO authenticated
USING (
  teacher_id = (SELECT auth.uid())
  OR private.can_manage_campaign(campaign_id)
);

CREATE POLICY campaign_teachers_admin_manage
ON public.campaign_teachers
FOR ALL
TO authenticated
USING (private.is_super_admin() OR private.can_manage_campaign(campaign_id))
WITH CHECK (private.is_super_admin() OR private.can_manage_campaign(campaign_id));

CREATE POLICY chapters_select_authenticated
ON public.chapters
FOR SELECT
TO authenticated
USING (
  is_published = TRUE
  OR private.can_manage_chapter(id)
  OR private.is_super_admin()
);

CREATE POLICY chapters_manager_insert
ON public.chapters
FOR INSERT
TO authenticated
WITH CHECK (
  private.is_super_admin()
  OR private.can_manage_campaign(campaign_id)
);

CREATE POLICY chapters_manager_update
ON public.chapters
FOR UPDATE
TO authenticated
USING (private.can_manage_chapter(id))
WITH CHECK (private.can_manage_chapter(id));

CREATE POLICY chapters_manager_delete
ON public.chapters
FOR DELETE
TO authenticated
USING (private.can_manage_chapter(id));

CREATE POLICY questlines_select_authenticated
ON public.questlines
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.chapters ch
    WHERE ch.id = questlines.chapter_id
      AND (
        ch.is_published = TRUE
        OR private.can_manage_chapter(ch.id)
        OR private.is_super_admin()
      )
  )
);

CREATE POLICY questlines_manager_insert
ON public.questlines
FOR INSERT
TO authenticated
WITH CHECK (
  private.is_super_admin()
  OR private.can_manage_chapter(chapter_id)
);

CREATE POLICY questlines_manager_update
ON public.questlines
FOR UPDATE
TO authenticated
USING (private.can_manage_chapter(chapter_id))
WITH CHECK (private.can_manage_chapter(chapter_id));

CREATE POLICY questlines_manager_delete
ON public.questlines
FOR DELETE
TO authenticated
USING (private.can_manage_chapter(chapter_id));

CREATE POLICY quests_select_authenticated
ON public.quests
FOR SELECT
TO authenticated
USING (
  is_published = TRUE
  OR private.can_manage_quest(id)
  OR private.is_super_admin()
);

CREATE POLICY quests_manager_insert
ON public.quests
FOR INSERT
TO authenticated
WITH CHECK (
  private.is_super_admin()
  OR private.can_manage_chapter(
    (SELECT ql.chapter_id
     FROM public.questlines ql
     WHERE ql.id = questline_id)
  )
);

CREATE POLICY quests_manager_update
ON public.quests
FOR UPDATE
TO authenticated
USING (private.can_manage_quest(id))
WITH CHECK (private.can_manage_quest(id));

CREATE POLICY quests_manager_delete
ON public.quests
FOR DELETE
TO authenticated
USING (private.can_manage_quest(id));

CREATE POLICY prerequisites_select_authenticated
ON public.quest_prerequisites
FOR SELECT
TO authenticated
USING (TRUE);

CREATE POLICY prerequisites_manager_manage
ON public.quest_prerequisites
FOR ALL
TO authenticated
USING (
  private.is_super_admin()
  OR private.can_manage_quest(quest_id)
)
WITH CHECK (
  private.is_super_admin()
  OR private.can_manage_quest(quest_id)
);

CREATE POLICY sprites_select_authenticated
ON public.npc_sprites
FOR SELECT
TO authenticated
USING (is_active = TRUE OR private.is_super_admin());

CREATE POLICY sprites_admin_manage
ON public.npc_sprites
FOR ALL
TO authenticated
USING (private.is_super_admin())
WITH CHECK (private.is_super_admin());

CREATE POLICY questions_select_authenticated
ON public.questions
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.quests q
    WHERE q.id = questions.quest_id
      AND (
        q.is_published = TRUE
        OR private.can_manage_quest(q.id)
        OR private.is_super_admin()
      )
  )
);

CREATE POLICY questions_manager_manage
ON public.questions
FOR ALL
TO authenticated
USING (
  private.is_super_admin()
  OR private.can_manage_quest(quest_id)
)
WITH CHECK (
  private.is_super_admin()
  OR private.can_manage_quest(quest_id)
);

-- Answer keys are never directly readable by normal clients.
CREATE POLICY answer_keys_manager_manage
ON public.question_answer_keys
FOR ALL
TO authenticated
USING (
  private.is_super_admin()
  OR EXISTS (
    SELECT 1
    FROM public.questions q
    WHERE q.id = question_answer_keys.question_id
      AND private.can_manage_quest(q.quest_id)
  )
)
WITH CHECK (
  private.is_super_admin()
  OR EXISTS (
    SELECT 1
    FROM public.questions q
    WHERE q.id = question_answer_keys.question_id
      AND private.can_manage_quest(q.quest_id)
  )
);

-- ============================================================
-- ENROLLMENT POLICIES
-- ============================================================

CREATE POLICY enrollment_student_select
ON public.chapter_enrollments
FOR SELECT
TO authenticated
USING (
  student_id = (SELECT auth.uid())
  OR private.can_manage_chapter(chapter_id)
  OR private.is_super_admin()
);

CREATE POLICY enrollment_manager_manage
ON public.chapter_enrollments
FOR ALL
TO authenticated
USING (
  private.is_super_admin()
  OR private.can_manage_chapter(chapter_id)
)
WITH CHECK (
  private.is_super_admin()
  OR private.can_manage_chapter(chapter_id)
);

-- ============================================================
-- REWARD POLICIES
-- ============================================================

CREATE POLICY accessories_select_authenticated
ON public.accessories
FOR SELECT
TO authenticated
USING (is_active = TRUE OR private.is_super_admin());

CREATE POLICY accessories_admin_manage
ON public.accessories
FOR ALL
TO authenticated
USING (private.is_super_admin())
WITH CHECK (private.is_super_admin());

CREATE POLICY powerups_select_authenticated
ON public.powerups
FOR SELECT
TO authenticated
USING (is_active = TRUE OR private.is_super_admin());

CREATE POLICY powerups_admin_manage
ON public.powerups
FOR ALL
TO authenticated
USING (private.is_super_admin())
WITH CHECK (private.is_super_admin());

CREATE POLICY achievements_select_authenticated
ON public.achievements
FOR SELECT
TO authenticated
USING (is_active = TRUE OR private.is_super_admin());

CREATE POLICY achievements_admin_manage
ON public.achievements
FOR ALL
TO authenticated
USING (private.is_super_admin())
WITH CHECK (private.is_super_admin());

-- ============================================================
-- STUDENT DATA POLICIES
-- ============================================================

CREATE POLICY progress_student_select
ON public.student_progress
FOR SELECT
TO authenticated
USING (
  student_id = (SELECT auth.uid())
  OR private.can_manage_quest(quest_id)
  OR private.is_super_admin()
);

CREATE POLICY progress_student_update
ON public.student_progress
FOR UPDATE
TO authenticated
USING (student_id = (SELECT auth.uid()))
WITH CHECK (student_id = (SELECT auth.uid()));

CREATE POLICY progress_manager_select
ON public.student_progress
FOR SELECT
TO authenticated
USING (
  private.can_manage_quest(quest_id)
  OR private.is_super_admin()
);

CREATE POLICY attempts_student_select
ON public.student_attempts
FOR SELECT
TO authenticated
USING (
  student_id = (SELECT auth.uid())
  OR private.can_manage_quest(quest_id)
  OR private.is_super_admin()
);

CREATE POLICY attempt_answers_student_select
ON public.attempt_answers
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.student_attempts sa
    WHERE sa.id = attempt_answers.attempt_id
      AND (
        sa.student_id = (SELECT auth.uid())
        OR private.can_manage_quest(sa.quest_id)
        OR private.is_super_admin()
      )
  )
);

CREATE POLICY chapter_stats_student_select
ON public.student_chapter_stats
FOR SELECT
TO authenticated
USING (
  student_id = (SELECT auth.uid())
  OR private.can_manage_chapter(chapter_id)
  OR private.is_super_admin()
);

CREATE POLICY levels_student_select
ON public.student_levels
FOR SELECT
TO authenticated
USING (
  student_id = (SELECT auth.uid())
  OR private.is_super_admin()
);

CREATE POLICY xp_student_select
ON public.xp_transactions
FOR SELECT
TO authenticated
USING (
  student_id = (SELECT auth.uid())
  OR private.is_super_admin()
);

CREATE POLICY levelups_student_select
ON public.student_levelups
FOR SELECT
TO authenticated
USING (
  student_id = (SELECT auth.uid())
  OR private.is_super_admin()
);

CREATE POLICY accessories_student_select
ON public.student_accessories
FOR SELECT
TO authenticated
USING (
  student_id = (SELECT auth.uid())
  OR private.is_super_admin()
);

CREATE POLICY accessories_student_update
ON public.student_accessories
FOR UPDATE
TO authenticated
USING (student_id = (SELECT auth.uid()))
WITH CHECK (student_id = (SELECT auth.uid()));

CREATE POLICY powerups_student_select
ON public.student_powerups
FOR SELECT
TO authenticated
USING (
  student_id = (SELECT auth.uid())
  OR private.is_super_admin()
);

CREATE POLICY achievements_student_select
ON public.student_achievements
FOR SELECT
TO authenticated
USING (
  student_id = (SELECT auth.uid())
  OR private.is_super_admin()
);

CREATE POLICY progression_manager_manage
ON public.progression_rules
FOR ALL
TO authenticated
USING (
  private.is_super_admin()
  OR (
    quest_id IS NOT NULL
    AND private.can_manage_quest(quest_id)
  )
  OR (
    chapter_id IS NOT NULL
    AND private.can_manage_chapter(chapter_id)
  )
)
WITH CHECK (
  private.is_super_admin()
  OR (
    quest_id IS NOT NULL
    AND private.can_manage_quest(quest_id)
  )
  OR (
    chapter_id IS NOT NULL
    AND private.can_manage_chapter(chapter_id)
  )
);

-- ============================================================
-- PRIVILEGES
-- ============================================================

REVOKE ALL ON ALL TABLES IN SCHEMA public
FROM anon;

GRANT USAGE ON SCHEMA public TO authenticated;

GRANT SELECT (
  id,
  display_name,
  avatar_url,
  role,
  created_at,
  updated_at
)
ON public.profiles
TO authenticated;

GRANT UPDATE (
  display_name,
  avatar_url,
  updated_at
)
ON public.profiles
TO authenticated;

GRANT SELECT ON
  public.campaigns,
  public.campaign_teachers,
  public.chapters,
  public.questlines,
  public.npc_sprites,
  public.quests,
  public.quest_prerequisites,
  public.questions,
  public.chapter_enrollments,
  public.accessories,
  public.powerups,
  public.achievements,
  public.student_progress,
  public.student_attempts,
  public.attempt_answers,
  public.student_chapter_stats,
  public.student_levels,
  public.xp_transactions,
  public.student_levelups,
  public.student_accessories,
  public.student_powerups,
  public.student_achievements,
  public.progression_rules,
  public.chapter_leaderboard,
  public.cumulative_leaderboard
TO authenticated;

GRANT INSERT, UPDATE, DELETE ON
  public.campaigns,
  public.campaign_teachers,
  public.chapters,
  public.questlines,
  public.npc_sprites,
  public.quests,
  public.quest_prerequisites,
  public.questions,
  public.question_answer_keys,
  public.chapter_enrollments,
  public.accessories,
  public.powerups,
  public.achievements,
  public.progression_rules
TO authenticated;

-- Students must use the trusted RPC instead of inserting attempts directly.
REVOKE INSERT, UPDATE, DELETE ON
  public.student_attempts,
  public.attempt_answers,
  public.student_progress,
  public.student_chapter_stats,
  public.student_levels,
  public.xp_transactions,
  public.student_levelups,
  public.student_powerups,
  public.student_achievements
FROM authenticated;

-- ============================================================
-- STORAGE BUCKETS AND STORAGE POLICIES
-- ============================================================
--
-- Supabase Storage metadata tables should not be modified directly
-- outside bucket creation and policies. Use the Storage API for
-- actual uploads and deletes.
-- ============================================================

INSERT INTO storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
VALUES
  (
    'sciq-assets',
    'sciq-assets',
    TRUE,
    5242880,
    ARRAY[
      'image/png',
      'image/jpeg',
      'image/webp',
      'image/svg+xml'
    ]
  ),
  (
    'sciq-submissions',
    'sciq-submissions',
    FALSE,
    10485760,
    ARRAY[
      'image/png',
      'image/jpeg',
      'image/webp',
      'application/pdf'
    ]
  )
ON CONFLICT (id) DO NOTHING;

CREATE POLICY storage_assets_authenticated_read
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'sciq-assets'
);

CREATE POLICY storage_assets_admin_insert
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'sciq-assets'
  AND private.is_super_admin()
);

CREATE POLICY storage_assets_admin_update
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'sciq-assets'
  AND private.is_super_admin()
)
WITH CHECK (
  bucket_id = 'sciq-assets'
  AND private.is_super_admin()
);

CREATE POLICY storage_assets_admin_delete
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'sciq-assets'
  AND private.is_super_admin()
);

CREATE POLICY storage_submissions_student_insert
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'sciq-submissions'
  AND (storage.foldername(name))[1] = (SELECT auth.uid())::TEXT
);

CREATE POLICY storage_submissions_student_read
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'sciq-submissions'
  AND (
    owner_id = (SELECT auth.uid())::TEXT
    OR (storage.foldername(name))[1] = (SELECT auth.uid())::TEXT
  )
);

CREATE POLICY storage_submissions_student_delete
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'sciq-submissions'
  AND owner_id = (SELECT auth.uid())::TEXT
);