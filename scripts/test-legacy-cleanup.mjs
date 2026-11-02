import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'

const cleanup = readFileSync(
  new URL('../supabase/prepare_empty_legacy_schema.sql', import.meta.url), 'utf8',
)

for (const scenario of ['empty', 'content', 'account', 'unexpected', 'dependency']) {
  test(`legacy cleanup: ${scenario}`, async () => {
    const db = new PGlite()
    try {
      await db.exec(`
        CREATE SCHEMA auth;
        CREATE TABLE auth.users(id text);
        CREATE TYPE public.user_role AS ENUM ('student');
        CREATE TABLE public.users(uid text PRIMARY KEY, role public.user_role);
        CREATE TABLE public.campaigns(created_by text REFERENCES public.users(uid));
        CREATE TABLE public.accessories(name text);
      `)
      if (scenario === 'content') await db.exec("INSERT INTO public.accessories VALUES ('Keep me')")
      if (scenario === 'account') await db.exec("INSERT INTO auth.users VALUES ('Keep me')")
      if (scenario === 'unexpected') await db.exec('CREATE TABLE public.unrelated(id int)')
      if (scenario === 'dependency') await db.exec('CREATE VIEW public.unexpected_view AS SELECT * FROM public.users')
      if (scenario === 'empty') {
        await db.exec(cleanup)
        const result = await db.query("SELECT to_regclass('public.users') AS legacy, to_regclass('auth.users') AS auth")
        assert.equal(result.rows[0].legacy, null)
        assert.equal(result.rows[0].auth, 'auth.users')
      } else {
        await assert.rejects(db.exec(cleanup))
        await db.exec('ROLLBACK')
        const result = await db.query("SELECT to_regclass('public.users') AS legacy")
        assert.equal(result.rows[0].legacy, 'users')
        if (scenario === 'content') {
          assert.equal((await db.query('SELECT name FROM public.accessories')).rows[0].name, 'Keep me')
        }
      }
    } finally {
      await db.close()
    }
  })
}
