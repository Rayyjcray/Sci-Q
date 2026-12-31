import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { PGlite } from '@electric-sql/pglite'
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto'
import { migrateTestDb } from './game-test-db.mjs'
import { handleCreateTestAccount } from '../supabase/functions/create-test-account/handler.ts'

const env = {
  url: 'https://supabase.invalid',
  anonKey: 'client-key',
  serviceKey: 'server-only',
}
const admin = crypto.randomUUID(),
  teacher = crypto.randomUUID(),
  student = crypto.randomUUID()
const payload = {
  role: 'student',
  email: ' Alex@SCIQ.test ',
  name: 'Alex',
  password: 'example-strong-123',
}
const request = (body, token = 'Bearer test') =>
  new Request('https://example.test', {
    method: 'POST',
    headers: { authorization: token },
    body: JSON.stringify(body),
  })

test('test account endpoint fails closed and rejects privileged roles or arbitrary emails', async () => {
  let calls = 0
  const deny = async () => {
    calls++
    return new Response(null, { status: 403 })
  }
  assert.equal(
    (await handleCreateTestAccount(request(payload, ''), env, deny)).status,
    401,
  )
  assert.equal(
    (await handleCreateTestAccount(request(payload), env, deny)).status,
    403,
  )
  assert.equal(calls, 1)
  const check = async (url) => {
    assert(url.endsWith('/rpc/admin_actor'))
    return Response.json(admin)
  }
  for (const invalid of [
    { role: 'super_admin' },
    { email: 'alex@aup.edu.ph' },
    { email: 'alex@gmail.com' },
    { email: 'alex@sciq.test.example' },
    { password: 'short' },
    { name: ' ' },
  ]) {
    assert.equal(
      (
        await handleCreateTestAccount(
          request({ ...payload, ...invalid }),
          env,
          check,
        )
      ).status,
      400,
    )
  }
  const duplicate = await handleCreateTestAccount(
    request(payload),
    env,
    async (url) =>
      url.endsWith('/rpc/admin_actor')
        ? check(url)
        : Response.json(
            { code: 'email_exists', msg: payload.password },
            { status: 422 },
          ),
  )
  assert.equal(duplicate.status, 409)
  assert(!(await duplicate.text()).includes(payload.password))
})

test('superadmin permissions, confirmed test accounts, hooks, roles, rankings, publication and audit', async () => {
  const db = new PGlite({ extensions: { pgcrypto } })
  const rpc = async (name, ...args) =>
    (
      await db.query(
        'SELECT public.' +
          name +
          '(' +
          args.map((_, i) => '$' + (i + 1)).join(',') +
          ') value',
        args,
      )
    ).rows[0].value
  async function as(id) {
    await db.exec('RESET ROLE')
    await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)", [
      id ?? '',
    ])
    await db.exec(id ? 'SET ROLE authenticated' : 'SET ROLE anon')
  }
  const insert = (id, email, meta = {}) =>
    db.query(
      'INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES($1,$2,$3)',
      [id, email, meta],
    )
  const token = (id, email, marker = true) =>
    rpc('school_email_access_token', {
      user_id: id,
      claims: { email, app_metadata: { sciq_test: marker } },
    })
  try {
    await migrateTestDb(db)
    await insert(admin, 'admin@aup.edu.ph')
    await insert(teacher, 'teacher@aup.edu.ph')
    await insert(student, 'student@aup.edu.ph', { role: 'super_admin' })
    await db.query(
      "UPDATE public.profiles SET role='super_admin' WHERE id=$1",
      [admin],
    )
    await db.query(
      "UPDATE public.profiles SET role='quest_master' WHERE id=$1",
      [teacher],
    )
    const campaign = crypto.randomUUID(),
      chapter = crypto.randomUUID()
    await db.query(
      "INSERT INTO public.campaigns(id,title,owner_id) VALUES($1,'Science',$2)",
      [campaign, teacher],
    )
    await db.query(
      "INSERT INTO public.chapters(id,campaign_id,title) VALUES($1,$2,'Matter')",
      [chapter, campaign],
    )
    for (const id of [null, student, teacher]) {
      await as(id)
      for (const name of [
        'admin_actor',
        'admin_accounts',
        'admin_overview',
        'admin_campaigns',
        'admin_activity',
      ]) {
        await assert.rejects(
          rpc(name),
          /permission denied|Super Admin access required/,
        )
      }
      await assert.rejects(
        rpc('admin_set_user_role', student, 'super_admin'),
        /permission denied|Super Admin access required/,
      )
      await assert.rejects(
        rpc('admin_delete_test_account', student),
        /permission denied|Super Admin access required/,
      )
      await assert.rejects(
        rpc('admin_publish', 'chapter', chapter, true),
        /permission denied|Super Admin access required/,
      )
      await assert.rejects(
        db.query('SELECT * FROM private.test_accounts'),
        /permission denied/,
      )
    }
    await as(admin)
    assert.equal((await rpc('game_dashboard')).role, 'super_admin')
    assert.equal((await rpc('admin_overview')).students, 1)
    await assert.rejects(
      rpc('admin_set_user_role', admin, 'student'),
      /your own role/,
    )
    await assert.rejects(
      rpc('admin_set_user_role', teacher, 'student'),
      /ownership/,
    )
    await assert.rejects(
      rpc('admin_delete_test_account', student),
      /Only issued/,
    )
    await rpc('admin_publish', 'campaign', campaign, true)
    await rpc('admin_publish', 'chapter', chapter, true)
    assert.equal((await rpc('admin_campaigns'))[0].chapters[0].published, true)
    assert.equal((await rpc('game_teacher_chapters'))[0].published, true)
    const code = await rpc('game_chapter_code', chapter)
    await db.exec('RESET ROLE')
    const spoof = crypto.randomUUID()
    await insert(spoof, 'fake@sciq.test', {
      sciq_test: true,
      sciq_creator: admin,
      sciq_role: 'super_admin',
    })
    assert.equal((await token(spoof, 'fake@sciq.test')).error.http_code, 403)
    await as(spoof)
    await assert.rejects(rpc('game_dashboard'), /school account/)
    await db.exec('RESET ROLE')
    await db.query('DELETE FROM auth.users WHERE id=$1', [spoof])

    // Simulate the two GoTrue writes, running the real Edge handler and SQL trigger.
    async function provision(input) {
      const id = crypto.randomUUID()
      await as(admin)
      const response = await handleCreateTestAccount(
        request(input),
        env,
        async (url, options) => {
          if (url.endsWith('/rpc/admin_actor')) {
            assert.equal(options.headers.authorization, 'Bearer test')
            assert.equal(options.headers.apikey, env.anonKey)
            return Response.json(await rpc('admin_actor'))
          }
          assert.equal(url, env.url + '/auth/v1/admin/users')
          assert.equal(
            options.headers.authorization,
            'Bearer ' + env.serviceKey,
          )
          const user = JSON.parse(options.body)
          assert.equal(user.email_confirm, true)
          assert.equal(user.app_metadata.sciq_creator, admin)
          assert.equal(user.password, payload.password)
          await db.exec('RESET ROLE')
          await insert(id, user.email, user.user_metadata)
          await db.query(
            'UPDATE auth.users SET raw_app_meta_data=$1 WHERE id=$2',
            [user.app_metadata, id],
          )
          return Response.json({ ...user, id })
        },
      )
      assert.equal(response.status, 201)
      assert.deepEqual(await response.json(), {
        id,
        email: input.email.trim().toLowerCase(),
      })
      return id
    }
    const alex = await provision({ ...payload, creator: teacher })
    const sam = await provision({
      ...payload,
      email: 'sam@sciq.test',
      name: 'Sam',
      role: 'quest_master',
    })
    // Reproduce the reported error when the old hook has been reinstalled
    // after a test account was issued, then upgrade without recreating users.
    const migration = (file) =>
      readFileSync(
        new URL('../supabase/migration/' + file, import.meta.url),
        'utf8',
      )
    await db.exec(migration('20261031000000_school_email_auth_hooks.sql'))
    assert.match(
      (await token(alex, 'alex@sciq.test')).error.message,
      /Only AUP school accounts/,
    )
    await db.exec(migration('20261105000000_test_account_login.sql'))
    await db.exec('SET ROLE supabase_auth_admin')
    for (const [id, email] of [
      [alex, 'alex@sciq.test'],
      [sam, 'sam@sciq.test'],
    ]) {
      for (const method of ['password', 'token_refresh']) {
        const claims = {
          sub: id,
          email,
          role: 'authenticated',
          app_metadata: { provider: 'email' },
        }
        const result = await rpc('school_email_access_token', {
          user_id: id,
          authentication_method: method,
          claims,
        })
        assert.deepEqual(result.claims, {
          ...claims,
          app_metadata: { provider: 'email', sciq_test: true },
        })
      }
    }
    const checkHook = (claims) =>
      rpc('school_email_access_token', { user_id: alex, claims })
    assert.equal(
      (await checkHook({ email: 'alex@sciq.test' })).claims.app_metadata
        .sciq_test,
      true,
    )
    assert.equal(
      (await checkHook({ sub: sam, email: 'alex@sciq.test' })).error.http_code,
      403,
    )
    assert.equal(
      (await checkHook({ email: 'alex@gmail.com' })).error.http_code,
      403,
    )
    await db.exec('RESET ROLE')
    await db.query("UPDATE auth.users SET raw_app_meta_data='{}' WHERE id=$1", [
      alex,
    ])
    assert.equal((await token(alex, 'alex@sciq.test')).error.http_code, 403)
    await db.query('UPDATE auth.users SET raw_app_meta_data=$1 WHERE id=$2', [
      { sciq_test: true },
      alex,
    ])
    await db.exec('SET ROLE supabase_auth_admin')
    assert.equal(
      (
        await rpc('school_email_before_user_created', {
          user: { email: 'alex@sciq.test' },
        })
      ).error.http_code,
      403,
    )
    assert.equal(
      (await token(alex, 'alex@sciq.test')).claims.email,
      'alex@sciq.test',
    )
    assert.equal(
      (await token(alex, 'alex@sciq.test', false)).error.http_code,
      403,
    )
    assert.equal((await token(sam, 'alex@sciq.test')).error.http_code, 403)
    assert.equal(
      (await token(student, 'student@aup.edu.ph', false)).claims.email,
      'student@aup.edu.ph',
    )
    await as(sam)
    assert.equal((await rpc('game_dashboard')).role, 'master')
    await assert.rejects(rpc('admin_actor'), /Super Admin/)
    await as(alex)
    assert.equal((await rpc('game_dashboard')).role, 'student')
    await rpc('game_join_chapter', code)
    await as(student)
    const dashboard = await rpc('game_join_chapter', code)
    for (const rows of [dashboard.overall, dashboard.leaderboard])
      assert(!rows.some((row) => row.id === alex))
    await as(admin)
    const overview = await rpc('admin_overview')
    assert.equal(overview.accounts, 5)
    assert.equal(overview.teachers, 1)
    assert.equal(overview.tests, 2)
    assert.equal(overview.recent[0].name, 'Sam')
    assert.equal((await rpc('admin_accounts', 'ALEX', true)).rows[0].id, alex)
    assert.equal((await rpc('admin_accounts', sam)).total, 1)
    assert.equal((await rpc('admin_accounts', '@aup.edu.ph', true)).total, 0)
    await assert.rejects(
      rpc('admin_set_user_role', alex, 'super_admin'),
      /Only school/,
    )
    await rpc('admin_set_user_role', alex, 'quest_master')
    await as(alex)
    assert.equal((await rpc('game_dashboard')).role, 'master')
    await as(admin)
    await rpc('admin_delete_test_account', alex)
    assert.equal((await rpc('admin_accounts', '', true)).total, 1)
    const audit = await rpc('admin_activity', 0, 2)
    assert.equal(audit.total, 6)
    assert.equal(audit.rows.length, 2)
    assert.equal(audit.rows[0].action, 'Test account deleted')
    assert.equal(audit.rows[0].actor, 'admin@aup.edu.ph')
    assert.equal(audit.rows[0].reference, alex)
    assert.equal(
      (await rpc('admin_activity', 3, 1)).rows[0].action,
      'Test account created',
    )
    await rpc('admin_publish', 'campaign', campaign, false)
    await as(student)
    assert.equal((await rpc('game_dashboard')).chapters.length, 0)
    await assert.rejects(rpc('game_join_chapter', code), /not published/)
    await as(admin)
    await rpc('admin_set_user_role', student, 'super_admin')
    await as(student)
    assert.equal(await rpc('admin_actor'), student)
    await as(admin)
    await rpc('admin_set_user_role', student, 'student')
    await as(student)
    await assert.rejects(rpc('admin_accounts'), /Super Admin/)
    await as(alex)
    await assert.rejects(rpc('game_dashboard'), /school account/)
    await db.exec('RESET ROLE')
    assert.equal((await token(alex, 'alex@sciq.test')).error.http_code, 403)
  } finally {
    await db.close()
  }
})
