# Profile pictures

Apply `migration/20261103000000_profile_pictures.sql` in the SQL Editor of the
Supabase project configured in `VITE_SUPABASE_URL`. This requires the existing
`public.profiles` table, its `avatar_url` column, and its self-update policy from
the initial schema. Do not rerun the initial schema on an existing project.

The migration adds a private `profile-pictures` bucket (PNG only, 1 MB limit).
Authenticated AUP accounts can view pictures through temporary signed URLs.
Uploads and deletions are limited to the signed-in user's UUID folder. Photos
are stored as `<auth-user-id>/<random-id>.png`; `profiles.avatar_url` stores that
path, not an expiring signed URL. Existing HTTPS picture URLs are still displayed.

Open Settings or Avatar to upload a PNG, JPEG, or WebP up to 10 MB. Drag the
preview or use zoom/position sliders. Save exports a square 256 × 256 PNG.
Cancel leaves the saved image alone. Adjust crop edits the saved square image;
upload the original again to recover areas removed by a previous crop.
Replace uploads a new file and saves its path before deleting the previous file.
Remove clears the profile path, then deletes the managed image. A failed profile
save removes the new upload and retains the previous image. Failed old-file
deletion can leave an unused object; it does not discard the saved profile photo.

Pictures appear in the dashboard profile card, shared app header, and quest-map
profile card. Cosmetic equipment and the game character are separate. Students
open their game home at `/dashboard`; `/quests` opens the quest map.

Run `npm run test:profile` for local storage-policy checks and mocked browser
tests of cropping, uploads, reload, errors, replacement and removal. The browser
test requires installed Google Chrome. It never contacts the hosted database.

After applying the migration, verify with two real school accounts: save a photo,
reload, adjust the crop, replace it, and remove it. Check that the second account
has its own photo and cannot upload into or delete the first account's folder.
