# Sci-Q Super Admin dashboard

A confirmed school account with the database role `super_admin` lands at
`/admin`. The dashboard also links to the existing teaching tools. The login
form's Student and Quest Master buttons do not assign privileges.

## Rollout

1. In a testing project, apply the missing SQL files from [migration](migration)
   in filename order using the Supabase SQL Editor. If the game dashboard and
   profile pictures are already installed, apply
   [20261104000000_superadmin.sql](migration/20261104000000_superadmin.sql)
   then [20261105000000_test_account_login.sql](migration/20261105000000_test_account_login.sql).
   If Super Admin is already installed, run only the second file. It replaces
   the token hook without recreating accounts. Preserve any project-specific
   hook rules when integrating the changes.
2. Keep email confirmation on for public signups. Enable both
   [school account hooks](SCHOOL_EMAIL_SETUP.md) under Authentication → Hooks.
   **Before User Created** still accepts only school signups.
   **Custom Access Token** also permits a registered test ID with its exact
   email and trusted test marker. Rerunning the original hooks migration
   after the Super Admin migration would disable test sign-in.
3. Deploy the Edge Function from the repository root with the Supabase CLI.
   Replace the project reference with the intended testing project.

   ```sh
   npx supabase functions deploy create-test-account --remote=YOUR_PROJECT_REF --no-verify-jwt --use-api
   ```

   The handler passes the caller's bearer token to PostgREST for JWT verification
   and calls `admin_actor()` to check the current role before contacting the Auth
   Admin API. This works with newer asymmetric signing keys as well as legacy
   JWTs. The function uses the hosted runtime's `SUPABASE_URL`,
   `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY`. Keep the service role
   key entirely server-side. Never add it to a Vite variable or a client bundle.
4. Keep existing Super Admins. If there are none, a database administrator
   can bootstrap one confirmed school user in the SQL Editor. Verify the
   account's UUID and email in Authentication → Users first. Replace both
   placeholders and check that exactly one row is returned.

   ```sql
   update public.profiles p
   set role = 'super_admin'
   from auth.users u
   where p.id = u.id
     and u.id = 'VERIFIED_USER_UUID'::uuid
     and lower(u.email) = 'verified.admin@aup.edu.ph'
     and u.email_confirmed_at is not null
     and not exists (select from private.test_accounts t where t.id = u.id)
   returning p.id, p.role;
   ```
5. Deploy the frontend with its existing public Supabase settings, then sign
   out and back in. Demo mode has no admin access.

## Test without a mailbox

1. Open **Accounts → Create test account** and enter a display name and a
   unique username such as `alex`. The form adds the fixed `@sciq.test`
   suffix to create `alex@sciq.test`. The username starts
   with a letter or digit and allows letters, digits, dots, dashes and
   underscores up to 40 characters.
2. Select **Student** or **Quest Master**. Generate a password or enter one
   with at least 12 characters and at most 72 bytes. Create the account.
   Save the password securely before dismissing the result. The dashboard
   cannot retrieve it later. These accounts have no inbox for password resets.
3. Open a private browser window. On the regular login form, enter the full
   issued address in **School email** and use the issued password. No Google account or
   confirmation email is needed. New students choose a character and can join
   a published chapter with a code. After the [Quest Master migration](GAME_DASHBOARD_SETUP.md),
   Quest Masters can create a campaign and publish their first chapter in
   **Chapter access** or work in chapters assigned to them.
4. Use **Test accounts only** to find the account. Check that it cannot be
   promoted to Super Admin. Check **Audit** for the target ID, action, time
   and administrator. The dashboard logs new test creations, deletions, role
   changes and publication actions. Existing or direct SQL changes are not
   backfilled.
5. **Delete test** permanently removes the issued identity and cascades to
   its profile and game progress. Transfer any owned campaigns and remove
   owned Storage objects first. Audit records remain. Deletion prevents new
   sign-ins, refresh and game RPC access. Already issued JWTs can remain valid
   until expiry for services that check only the token.

Test users have real role permissions in this project. Use test campaigns and
avoid real student data. The account total includes tests. School Student and
Quest Master counts and other players' leaderboard results exclude test users.

## Check an existing test account

If the login form shows the school-only error for an issued test account,
check that the app and SQL Editor use the same project. Leave both hooks
enabled and apply [the test login migration](migration/20261105000000_test_account_login.sql)
last. An enabled hook can still point to the original school-only function
body. This update needs no Edge Function redeployment.

Replace `test@sciq.test` with the issued address in the SQL Editor and run
the following read-only check. It simulates the token hook without a
password, creating a session or exposing a token.

```sql
select exists (
  select from private.test_accounts t
  where t.email = 'test@sciq.test'
    and public.school_email_access_token(jsonb_build_object(
      'user_id', t.id, 'authentication_method', 'password',
      'claims', jsonb_build_object('sub', t.id, 'email', t.email)
    )) #> '{claims,app_metadata,sciq_test}' = 'true'::jsonb
) as test_login_ready;
```

A true result means this hook recognizes the account. Try the complete
email and password in a private window. A false result means the hook
or account needs attention. Check **Accounts → Test accounts only** and
the confirmed email in **Authentication → Users**. Only use accounts issued
by the Super Admin dashboard. Public signup and Google still require AUP
credentials.

## Local verification

Run `npm run test:backend`, `npm run test:ui`, `npm run build` and
`npm run lint`. The broader `npm test` includes both test groups. The database
suite runs the SQL migrations in PGlite, exercises the Edge handler with
simulated Auth HTTP calls and checks permission boundaries. Playwright uses
local sample data. Run the checklist above on a staging project to verify
hosted Auth, hooks and function deployment together.
