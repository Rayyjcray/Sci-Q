# AUP school-account restriction

The application rejects email login/signup outside `@aup.edu.ph`, checks the
actual email returned from Google, and rejects saved non-school sessions.
The Google hosted-domain parameter is only an account-picker hint; it is not
the security boundary.

To enforce the same policy in Supabase, including requests made outside the app:

1. Run `migration/20261031000000_school_email_auth_hooks.sql` in your project's
   Supabase SQL Editor. It can run independently of the older profile migrations.
2. Under **Authentication > Hooks**, enable these Postgres hooks:
   - **Before User Created**: `public.school_email_before_user_created`
   - **Custom Access Token**: `public.school_email_access_token`
3. Keep email confirmation enabled for password signups, so users must prove
   that they own the school email address.
4. Test a new personal Google account, an existing personal account, a personal
   email/password account, and real school accounts through both sign-in methods.

If either hook is already configured, merge this domain check into the existing
hook rather than replacing its other rules. The migration creates the functions;
it does not enable them in the hosted project's settings or remove existing users.
Previously issued access tokens remain valid until expiry; the token hook denies
their refresh, and the application immediately rejects non-school sessions.

The development-only demo also checks the school email suffix, but does not verify
mailbox ownership or passwords. Production must have Supabase configured.

References:
- https://supabase.com/docs/guides/auth/auth-hooks/before-user-created-hook
- https://supabase.com/docs/guides/auth/auth-hooks/custom-access-token-hook
- https://supabase.com/docs/guides/auth/auth-hooks
