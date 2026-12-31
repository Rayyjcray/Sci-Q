import { readFileSync, readdirSync } from 'node:fs'

export async function migrateTestDb(db) {
  // Supabase owns these schemas; reproduce their relevant contracts for local tests.
  await db.exec(`
      CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE supabase_auth_admin;
      CREATE SCHEMA auth;
      CREATE TABLE auth.users(id uuid PRIMARY KEY, email text, email_confirmed_at timestamptz DEFAULT now(), raw_app_meta_data jsonb DEFAULT '{}', raw_user_meta_data jsonb DEFAULT '{}');
      CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
        $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
      CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS
        $$ SELECT coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb $$;
      GRANT USAGE ON SCHEMA auth TO authenticated,anon;
      GRANT EXECUTE ON FUNCTION auth.uid() TO authenticated,anon;
      CREATE SCHEMA storage;
      CREATE TABLE storage.buckets(id text PRIMARY KEY,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
      CREATE TABLE storage.objects(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),bucket_id text,name text,owner_id text);
      CREATE FUNCTION storage.foldername(text) RETURNS text[] LANGUAGE sql AS $$ SELECT string_to_array($1,'/') $$;
    `)
  for (const file of readdirSync(
    new URL('../supabase/migration/', import.meta.url),
  )
    .filter((f) => f.endsWith('.sql'))
    .sort()) {
    try {
      await db.exec(
        readFileSync(
          new URL('../supabase/migration/' + file, import.meta.url),
          'utf8',
        ),
      )
    } catch (error) {
      throw new Error(`Migration ${file}: ${error.message}`, { cause: error })
    }
  }
}
