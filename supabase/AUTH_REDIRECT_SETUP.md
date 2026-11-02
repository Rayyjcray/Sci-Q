# Authentication redirects for deployed sites

Google login and signup confirmation use the current browser origin followed by
`/auth/callback`. This keeps the PKCE login flow on the same site where it started.
The application already passes this URL in `src/features/auth/services/auth.service.ts`.

If login from Vercel returns to `http://localhost:5173/?code=...`, check the hosted
Supabase project's **Authentication > URL Configuration**. An unapproved redirect
can fall back to the project's Site URL. Changing application code or Vercel's
`VITE_APP_URL` does not change this Supabase allowlist.

## Configure the testing deployment

1. Open the Supabase project used by the testing deployment's
   `VITE_SUPABASE_URL`.
2. Set **Site URL** to the canonical deployed website. If this project currently
   serves only the testing deployment, use:
   `https://sci-q-git-testing-sci-q.vercel.app`
   If production shares this Supabase project, retain the production Site URL;
   add testing as an additional redirect instead.
3. Add these exact entries under **Redirect URLs**:
   - `https://sci-q-git-testing-sci-q.vercel.app/auth/callback`
   - `http://localhost:5173/auth/callback`
4. Add the production website's exact `/auth/callback` URL when it is available.
   Add other preview hosts explicitly as needed. A preview host and a branch alias
   are different origins, so each needs an allowed callback.
5. Save the settings and start a fresh Google login from the testing website.

The expected return URL is
`https://sci-q-git-testing-sci-q.vercel.app/auth/callback?code=...`, after which
the app exchanges the code and opens the dashboard. Do not copy a failed code
between localhost and the deployed site; restart login on the intended site.

These hosted settings take effect without rebuilding the app. If the deployed
bundle is older than the current auth service, deploy the current code as well.
The Google provider's authorized redirect URI remains Supabase's provider
callback URL, as shown in Supabase's Google provider settings.

## Verify

- Google login from testing returns to testing and opens the dashboard.
- Local development login returns to localhost while the development server runs.
- Email signup confirmation returns to the allowed callback for its starting site.
- Reloading after successful login preserves the session.

References:
- https://supabase.com/docs/guides/auth/redirect-urls
- https://supabase.com/kb/troubleshooting/why-am-i-being-redirected-to-the-wrong-url-when-using-auth-redirectto-option-_vqIeO
