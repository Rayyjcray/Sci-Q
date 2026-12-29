# Enable the game dashboard

The frontend now uses Supabase for authenticated game data. It does not import
browser demo scores, equipment, or roles into real accounts. Login continues to
use your existing Supabase authentication project and callback settings.

## Database rollout

1. Use the testing Supabase project first. Back up existing data before a rollout.
2. If this project has no game tables, run the existing migrations in filename
   order from `migration/`. Do not rerun the initial schema on an existing database.
3. Run `migration/20261102000000_game_dashboard.sql` in the Supabase SQL Editor.
   Skip this step if the dashboard migration has already been applied.
   It reuses the existing chapters, quests, attempts, progress, EXP, and inventory tables.
4. For admin tools and password-only test users, follow the
   [Super Admin setup](SUPERADMIN_SETUP.md).
5. Deploy the updated frontend. The app displays a setup error with a retry button
   if the new RPCs are not available; it does not substitute sample online scores.

The migration does not create or enroll students in any chapter automatically.
Real accounts start with no chapters and zero EXP, plus the starter red cap.
Browser settings can remain local for the signed-out/demo experience; authenticated
sound/theme settings and chapter selection are saved per account.

## Assign a Quest Master and prepare content

School accounts created through public signup remain students. A role selector or
user metadata cannot grant teacher privileges. An administrator can assign an
existing profile through the SQL Editor:

```sql
update public.profiles
set role = 'quest_master'
where email = 'YOUR_TEACHER@aup.edu.ph';
```

The teacher needs an owned campaign or a `campaign_teachers` assignment. Publish
the campaign, chapter, and its quests. Each objective question needs an answer key
in `question_answer_keys`. Supported quest types in the lobby are
`multiple_choice`, `true_false`, and `short_answer`.

For testing without preparing a full chapter, edit the `teacher_email` value in
`seed_matter_example.sql`, then run that optional script. It creates the sample
Matter chapter with ten quests and a Boss. Review/replace its sample questions
before using it for an actual class. Rerunning it does not duplicate the sample.

Log out and back in after changing a role. The teacher's **Chapter access** page
lists their assigned chapters and retrieves each published chapter's enrollment
code. Students enter that code from **Home** or **Quests**. Codes are not exposed
to arbitrary students through a public table.

## Rules and limits

- A level requires 20 cumulative EXP, matching the existing frontend/reference.
- Quest EXP and maximum attempts come from the quest record; the sample uses
  7.5 EXP for a regular quest and 25 for the Boss.
- Published quests unlock in chapter order, with any explicit prerequisites also
  enforced. The Boss follows regular quests.
- Server sessions enforce three hearts, earned Power-Ups, per-question answers,
  and the quest's configured passing score. With three questions and a 70% passing
  score, two correct answers do not pass (66.67%).
- Starting consumes an attempt. Starting the same active quest again resumes it;
  refreshing restores the current question. Leaving ends the attempt without EXP.
- Retried actions use a version number so duplicate requests cannot apply twice.
- Replays consume attempts but award no additional EXP. No frontend can write EXP
  directly. The old bulk submission RPC is revoked to prevent bypassing live checks.
- Chapter rankings use chapter EXP, attempts, and Boss completion time. Overall
  rankings use cumulative EXP among students who share enrolled chapters.
- The three current avatar accessories unlock at levels 1, 2, and 3. Ownership and
  equipment changes are verified on the server.
- Coins/Bunnies, payments, and store purchases are intentionally absent until their
  rules are defined. The new inventory currently covers avatar accessories;
  Power-Ups are earned and consumed within a quest session.
- Image/drawing activities still need their separate upload/review workflow.
  They are labelled as teacher activities and cannot be launched in the lobby.
- Existing teacher roster/quest-authoring demo screens are not a complete content
  administration system. Populate reviewed content through the database for now;
  local demo quest creation cannot silently publish online content.

## Verification

Run `npm run test:backend` to test all migrations against a local PostgreSQL engine
(PGlite), including enrollment permissions, hidden future answer keys, attempt
limits, prerequisite locks, replay protection, equipment ownership, rankings, and
account isolation. This test never connects to your hosted database.

Run `npm run test:ui` for the browser integration checks and desktop/mobile
screenshots in `test-results/`. These checks use a mocked Supabase API and never
connect to the hosted database. Google Chrome must be installed, or set
`PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to an installed Chromium executable.

After deploying, sign in as two different students, join the same chapter, clear
a quest, reload mid-quest, equip an unlocked accessory, and compare rankings.
Also verify that a student without enrollment cannot start a quest from that chapter.
