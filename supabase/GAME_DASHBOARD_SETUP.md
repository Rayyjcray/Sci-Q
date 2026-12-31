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
4. After Village Shop, run the entire
   [Quest Master migration](migration/20261107000000_quest_master.sql) once
   in **SQL Editor → New query**. This adds chapter creation, private drafts,
   publishing, roster queries, and NPC and feedback settings for gameplay.
   No Edge Function or new client secret is required.
5. Deploy the updated frontend. The Quest Master tools require the new database
   functions.

These migrations do not create or enroll students automatically.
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

Sign out and back in after a role change. Quest Masters can start immediately.
They can also work in chapters assigned through `campaign_teachers`.

1. Open **Chapter access**. Use the first chapter form or **+ New chapter**.
   Enter a campaign and chapter title or select an existing published campaign
   you own. **Create and publish chapter** makes the chapter live immediately.
   Owners can also publish existing chapters within a live campaign. Ask a
   Super Admin to reactivate a paused campaign.
2. Choose **Add a quest**. Set the title, type, difficulty, attempts (1–5),
   time limit, NPC, feedback and optional final boss. Enter 1–30 questions.
   Use 2–4 distinct choices for multiple choice, mark True or False, or provide
   a short answer. Short answers ignore case and surrounding spaces.
3. **Save draft** stores unfinished work for your account only. Reopen it
   under **My drafts**. Save before leaving the page. **Publish quest** checks
   all questions and adds a playable quest to the chapter. Published quests
   stay separate from editable drafts to preserve student attempts.
4. In **Chapter access**, select **Show enrollment code** and share it with
   your class. Students enter the code from **Journey** or **Quests**.
5. Open **Students** and choose the chapter. The roster shows active student
   enrollments, labels test accounts, and counts cleared published quests.
   The average includes all scored attempts on published quests, including
   retries. Only students with a score below 40% are flagged for support.
   Use **Refresh** or wait for the automatic refresh every 30 seconds while
   the page is visible.

The optional `seed_matter_example.sql` script creates a sample chapter with all
ten regular quests and a boss. Set `teacher_email` in the script before running
it. Start a new chapter to publish more quests if the sample is full.

## Rules and limits

- A level requires 20 cumulative EXP, matching the existing frontend/reference.
- The editor allows up to 10 regular quests (7.5 EXP each) and one boss
  (25 EXP) per chapter, with a passing score of 70%.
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
- Local demo quests stay in the browser session. Only authenticated Quest
  Masters and Super Admins can publish online content in chapters they manage.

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
(PGlite), including chapter creation, draft privacy, publishing, roster scores,
enrollment permissions, hidden future answer keys, attempt limits, prerequisite
locks, replay protection, equipment ownership, rankings, and account isolation. This test never connects to your hosted database.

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
