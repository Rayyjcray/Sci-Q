# Enable the game dashboard

The frontend now uses Supabase for authenticated game data. It does not import
browser demo scores, equipment, or roles into real accounts. Login continues to
use your existing Supabase authentication project and callback settings.

## Database rollout

1. Use the testing Supabase project first. Back up existing data before a rollout.
2. For a new project, apply the files in `migration/` once in filename order.
   For an existing project, only apply missing migrations. The Village shop
   depends on the game dashboard and [Super Admin setup](SUPERADMIN_SETUP.md)
   through `20261105000000_test_account_login.sql`.
3. If your database is up to date through that file, open **SQL Editor** in
   Supabase, choose **New query**, paste the entire
   [Village shop migration](migration/20261106000000_village_shop.sql), and
   select **Run** once. The shop needs no new Edge Function or client secret.
4. Deploy the updated frontend. Until the migration is applied, the Shop
   displays a setup message and disables purchases.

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
code. Students enter that code from **Journey** or **Quests**. Codes are not exposed
to arbitrary students through a public table.

## Rules and limits

- A level requires 20 cumulative EXP, matching the existing frontend/reference.
- Quest EXP and maximum attempts come from the quest record; the sample uses
  7.5 EXP for a regular quest and 25 for the Boss.
- Published quests unlock in chapter order, with any explicit prerequisites also
  enforced. The Boss follows regular quests.
- Server sessions enforce heart limits, earned Power-Ups, per-question answers,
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
- Image/drawing activities still need their separate upload/review workflow.
  They are labelled as teacher activities and cannot be launched in the lobby.
- Existing teacher roster/quest-authoring demo screens are not a complete content
  administration system. Populate reviewed content through the database for now;
  local demo quest creation cannot silently publish online content.

## Village shop and rewards

Students start with zero gold, zero gems, and no shop items. Existing accessories
and progress stay intact. Each new first clear earns 250 gold. First boss clears
also earn 30 gems. Previous clears, replays, and failed attempts earn no currency.
The bag follows the student across chapters and devices.

| Item | Price | Effect |
| --- | --- | --- |
| Healing draught | 80 gold | Restores one missing heart. |
| Moonleaf | 30 gold | Shows a short answer’s first letter or hides up to two incorrect options, leaving at least two choices. |
| Azure blade | 150 gems | Adds 12 to the displayed Attack stat and grants four hearts instead of three when starting a boss quest while equipped. |

Use **Heal** or **Clue** before submitting an answer. Neither consumes an
earned Power-Up. Equip the blade in **Inventory** before starting a boss.
Changing equipment during an attempt leaves its heart limit unchanged.
Attack does not affect grading.

## Verification

Run `npm run test:backend` to test all migrations against a local PostgreSQL engine
(PGlite), including enrollment permissions, hidden future answer keys, attempt
limits, prerequisite locks, replay protection, equipment ownership, rankings, and
account isolation. This test never connects to your hosted database.

Run `npm run test:ui` for the browser integration checks and desktop/mobile
screenshots in `test-results/`. These checks use a mocked Supabase API and never
connect to the hosted database. Google Chrome must be installed, or set
`PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to an installed Chromium executable.

To verify a new test account, clear one regular quest, buy one draught and
one Moonleaf, and refresh. Inventory should show one of each and 140 gold.
Replay the cleared quest and verify the balance stays at 140 gold. In a new
attempt, try a clue on a multiple-choice question with three or more options.
After a wrong answer, advance and use Heal. Reload to verify the restored heart
and that both items were consumed.

After deploying, sign in as two different students, join the same chapter, clear
a quest, reload mid-quest, equip an unlocked accessory, and compare rankings.
Also verify that a student without enrollment cannot start a quest from that chapter.
