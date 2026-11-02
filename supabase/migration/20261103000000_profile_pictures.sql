  -- Profile pictures are private; authenticated school accounts may view them.
  -- Each user may upload and delete files only inside their own UUID folder.
  BEGIN;

  INSERT INTO storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
  VALUES ('profile-pictures', 'profile-pictures', false, 1048576, ARRAY['image/png'])
  ON CONFLICT (id) DO UPDATE SET public = false,
    file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

  DROP POLICY IF EXISTS profile_picture_read ON storage.objects;
  CREATE POLICY profile_picture_read ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'profile-pictures'
    AND lower((SELECT auth.jwt()) ->> 'email') ~ '^[^[:space:]@]+@aup[.]edu[.]ph$');

  DROP POLICY IF EXISTS profile_picture_upload ON storage.objects;
  CREATE POLICY profile_picture_upload ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'profile-pictures'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
    AND lower((SELECT auth.jwt()) ->> 'email') ~ '^[^[:space:]@]+@aup[.]edu[.]ph$');

  DROP POLICY IF EXISTS profile_picture_delete ON storage.objects;
  CREATE POLICY profile_picture_delete ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'profile-pictures'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);

  COMMIT;
