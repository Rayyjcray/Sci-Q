import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, mkdirSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { expect } from '@playwright/test'
import { createServer } from 'vite'
import { launchBrowser } from './launch-browser.mjs'

test('profile picture storage: own-folder writes, school access and isolation', async () => {
  const db = new PGlite()
  const alice = '00000000-0000-0000-0000-000000000001'
  const bob = '00000000-0000-0000-0000-000000000002'
  try {
    await db.exec(`
      CREATE ROLE authenticated; CREATE ROLE anon;
      CREATE SCHEMA auth; CREATE SCHEMA storage;
      CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT current_setting('test.uid')::uuid $$;
      CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql AS $$ SELECT jsonb_build_object('email',current_setting('test.email')) $$;
      CREATE FUNCTION storage.foldername(text) RETURNS text[] LANGUAGE sql AS $$ SELECT string_to_array($1,'/') $$;
      CREATE TABLE storage.buckets(id text PRIMARY KEY, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
      CREATE TABLE storage.objects(bucket_id text, name text PRIMARY KEY);
      ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
      GRANT USAGE ON SCHEMA auth,storage TO authenticated,anon;
      GRANT SELECT,INSERT,DELETE ON storage.objects TO authenticated,anon;
    `)
    const migration = readFileSync(
      new URL(
        '../supabase/migration/20261103000000_profile_pictures.sql',
        import.meta.url,
      ),
      'utf8',
    )
    await db.exec(migration)
    await db.exec(migration)
    await db.query(
      "SELECT set_config('test.uid',$1,false),set_config('test.email','alice@aup.edu.ph',false)",
      [alice],
    )
    await db.exec('SET ROLE authenticated')
    await db.query(
      "INSERT INTO storage.objects VALUES('profile-pictures',$1)",
      [alice + '/one.png'],
    )
    await assert.rejects(
      db.query("INSERT INTO storage.objects VALUES('profile-pictures',$1)", [
        bob + '/one.png',
      ]),
    )
    await db.query(
      "SELECT set_config('test.uid',$1,false),set_config('test.email','bob@aup.edu.ph',false)",
      [bob],
    )
    assert.equal(
      (await db.query('SELECT * FROM storage.objects')).rows.length,
      1,
    )
    await db.query('DELETE FROM storage.objects WHERE name=$1', [
      alice + '/one.png',
    ])
    assert.equal(
      (await db.query('SELECT * FROM storage.objects')).rows.length,
      1,
    )
    await db.exec("SELECT set_config('test.email','bob@gmail.com',false)")
    assert.equal(
      (await db.query('SELECT * FROM storage.objects')).rows.length,
      0,
    )
    await assert.rejects(
      db.query("INSERT INTO storage.objects VALUES('profile-pictures',$1)", [
        bob + '/two.png',
      ]),
    )
    await db.exec('SET ROLE anon')
    assert.equal(
      (await db.query('SELECT * FROM storage.objects')).rows.length,
      0,
    )
    await assert.rejects(
      db.query("INSERT INTO storage.objects VALUES('profile-pictures',$1)", [
        bob + '/three.png',
      ]),
    )
    await db.exec(
      "SET ROLE authenticated; SELECT set_config('test.email','alice@aup.edu.ph',false)",
    )
    await db.query("SELECT set_config('test.uid',$1,false)", [alice])
    await db.query('DELETE FROM storage.objects WHERE name=$1', [
      alice + '/one.png',
    ])
    assert.equal(
      (await db.query('SELECT * FROM storage.objects')).rows.length,
      0,
    )
  } finally {
    await db.close()
  }
})

test('profile pictures: cropping, save, reload, replacement rollback and removal', async () => {
  process.env.VITE_SUPABASE_URL = 'http://127.0.0.1:54399'
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY = 'test-public-key'
  const server = await createServer({
    server: { host: '127.0.0.1', port: 4175, strictPort: true },
  })
  let browser
  try {
    await server.listen()
    browser = await launchBrowser()
    const context = await browser.newContext({
      viewport: { width: 1280, height: 900 },
      reducedMotion: 'reduce',
    })
    const id = '00000000-0000-0000-0000-000000000001'
    const exp = Math.floor(Date.now() / 1000) + 3600
    const encode = (value) =>
      Buffer.from(JSON.stringify(value)).toString('base64url')
    const session = {
      access_token: `${encode({ alg: 'HS256' })}.${encode({ sub: id, exp, role: 'authenticated' })}.test`,
      refresh_token: 'refresh',
      token_type: 'bearer',
      expires_at: exp,
      expires_in: 3600,
      user: {
        id,
        email: 'alice@aup.edu.ph',
        user_metadata: { display_name: 'Alice', character: 'girl' },
        app_metadata: { provider: 'email' },
      },
    }
    await context.addInitScript(
      (session) =>
        localStorage.setItem('sb-127-auth-token', JSON.stringify(session)),
      session,
    )
    let path = null
    let failSave = false
    const files = new Map()
    const errors = []
    await context.route('http://127.0.0.1:54399/**', async (route) => {
      const request = route.request()
      const url = new URL(request.url())
      if (request.method() === 'OPTIONS') return route.fulfill({ status: 204 })
      if (url.pathname.endsWith('/rpc/game_dashboard'))
        return route.fulfill({
          json: {
            userId: id,
            name: 'Alice',
            role: 'student',
            exp: 0,
            theme: 'dark',
            mute: false,
            chapterId: null,
            chapters: [],
            quests: [],
            chapterXp: 0,
            inventory: [],
            leaderboard: [],
            overall: [],
            play: null,
          },
        })
      if (url.pathname.startsWith('/rest/v1/profiles')) {
        if (request.method() === 'PATCH') {
          if (failSave)
            return route.fulfill({ status: 403, json: { message: 'Denied' } })
          path = request.postDataJSON().avatar_url
          return route.fulfill({ json: { id } })
        }
        return route.fulfill({ json: { avatar_url: path } })
      }
      if (url.pathname.startsWith('/storage/v1/object/sign/')) {
        const filePath = url.pathname.split('/profile-pictures/')[1]
        if (request.method() === 'POST')
          return route.fulfill({
            json: {
              signedURL: `/object/sign/profile-pictures/${filePath}?token=test`,
            },
          })
        return route.fulfill({
          contentType: 'image/png',
          body: files.get(filePath),
        })
      }
      if (
        url.pathname === '/storage/v1/object/profile-pictures' &&
        request.method() === 'DELETE'
      ) {
        for (const name of request.postDataJSON().prefixes) files.delete(name)
        return route.fulfill({ json: [] })
      }
      if (
        url.pathname.startsWith('/storage/v1/object/profile-pictures/') &&
        request.method() === 'POST'
      ) {
        const bytes = request.postDataBuffer()
        const start = bytes.indexOf(
          Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
        )
        const end = bytes.indexOf(Buffer.from('IEND'), start) + 8
        assert(start >= 0 && end > start, 'Uploaded file must be PNG')
        files.set(
          url.pathname.split('/profile-pictures/')[1],
          bytes.subarray(start, end),
        )
        return route.fulfill({ json: { Key: url.pathname, Id: 'uploaded' } })
      }
      return route.fulfill({
        status: 404,
        json: { message: 'Unexpected request' },
      })
    })
    const page = await context.newPage()
    page.on('pageerror', (error) => errors.push(error.message))
    await page.goto('http://127.0.0.1:4175/settings')
    await expect(
      page.getByRole('button', { name: 'Upload picture', exact: true }),
    ).toBeEnabled()
    const profile = page.getByRole('dialog', { name: 'Profile settings' })
    const cropDialog = page.getByRole('dialog', {
      name: 'Crop profile picture',
    })
    await expect(profile).toBeVisible()
    await expect(profile.locator('.girl-portrait')).toBeVisible()
    await expect(profile).toContainText('alice@aup.edu.ph')
    const fixture = await page.evaluate(() => {
      const canvas = document.createElement('canvas')
      canvas.width = 800
      canvas.height = 400
      const ctx = canvas.getContext('2d')
      ctx.fillStyle = 'red'
      ctx.fillRect(0, 0, 400, 400)
      ctx.fillStyle = 'blue'
      ctx.fillRect(400, 0, 400, 400)
      return canvas.toDataURL().split(',')[1]
    })
    async function savePicture() {
      // Chromium can defer canvas.toBlob beyond the default UI assertion timeout.
      // Start checking the save result once the cropped PNG reaches the upload.
      await Promise.all([
        page.waitForRequest(
          (request) =>
            request.method() === 'POST' &&
            request.url().includes('/storage/v1/object/profile-pictures/'),
        ),
        page.getByRole('button', { name: 'Save picture', exact: true }).click(),
      ])
    }
    const choose = () =>
      page.locator('input[type=file]').setInputFiles({
        name: 'two-colors.png',
        mimeType: 'image/png',
        buffer: Buffer.from(fixture, 'base64'),
      })
    await choose()
    await expect(cropDialog).toBeVisible()
    await page.getByLabel('Horizontal crop position').fill('100')
    const pixel = await page
      .locator('.picture-crop-preview')
      .evaluate((canvas) => [
        ...canvas.getContext('2d').getImageData(128, 128, 1, 1).data,
      ])
    assert.deepEqual(pixel, [0, 0, 255, 255])
    await savePicture()
    await expect(page.getByRole('status')).toHaveText('Profile picture saved.')
    assert.equal(files.size, 1)
    const savedPath = path
    const output = files.get(path)
    assert.equal(output.readUInt32BE(16), 256)
    assert.equal(output.readUInt32BE(20), 256)
    const outputPixel = await page.evaluate(async (base64) => {
      const image = await createImageBitmap(
        await (await fetch('data:image/png;base64,' + base64)).blob(),
      )
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 256
      const ctx = canvas.getContext('2d')
      ctx.drawImage(image, 0, 0)
      return [...ctx.getImageData(128, 128, 1, 1).data]
    }, output.toString('base64'))
    assert.deepEqual(outputPixel, [0, 0, 255, 255])
    await page.reload()
    await expect(
      page.getByRole('button', { name: 'Replace picture', exact: true }),
    ).toBeVisible()
    await expect(
      profile.getByRole('img', { name: 'Alice profile picture' }),
    ).toBeVisible()
    await expect(profile.locator('.girl-portrait')).toHaveCount(0)
    await page.getByRole('button', { name: 'Adjust crop', exact: true }).click()
    await expect(cropDialog).toBeVisible()
    await page.getByRole('button', { name: 'Cancel', exact: true }).click()
    await page.locator('input[type=file]').setInputFiles({
      name: 'bad.svg',
      mimeType: 'image/svg+xml',
      buffer: Buffer.from('<svg/>'),
    })
    await expect(page.getByRole('alert')).toContainText(
      'Choose a PNG, JPEG, or WebP',
    )
    await choose()
    await page.getByLabel('Crop zoom').fill('2')
    await page.getByRole('button', { name: 'Reset crop', exact: true }).click()
    await expect(page.getByLabel('Crop zoom')).toHaveValue('1')
    await page.getByRole('button', { name: 'Cancel', exact: true }).click()
    assert.equal(path, savedPath)
    failSave = true
    await choose()
    await savePicture()
    await expect(cropDialog.getByRole('alert')).toContainText('Unable to save')
    assert.equal(
      files.size,
      1,
      'Failed profile save must remove the new upload',
    )
    assert.equal(path, savedPath)
    failSave = false
    await savePicture()
    await expect(cropDialog).not.toBeVisible()
    assert.notEqual(path, savedPath)
    assert.equal(files.size, 1, 'Replaced file must be removed')
    for (const width of [320, 390]) {
      await page.setViewportSize({ width, height: width === 320 ? 568 : 844 })
      assert(
        await profile.evaluate((el) => el.scrollWidth <= el.clientWidth),
        'Photo controls should fit the profile panel',
      )
    }
    await choose()
    await expect(cropDialog).toBeVisible()
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    )
    mkdirSync('test-results', { recursive: true })
    await page.screenshot({
      path: 'test-results/profile-crop-mobile.png',
      fullPage: true,
    })
    await page.keyboard.press('Escape')
    await expect(cropDialog).not.toBeVisible()
    await expect(profile).toBeVisible()
    await expect(page).toHaveURL(/\/settings$/)
    await page
      .getByRole('button', { name: 'Remove picture', exact: true })
      .click()
    await expect(page.getByRole('status')).toHaveText(
      'Profile picture removed.',
    )
    assert.equal(path, null)
    assert.equal(files.size, 0)
    await expect(profile.locator('.girl-portrait')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page).toHaveURL(/\/dashboard$/)
    assert.deepEqual(errors, [])
    await context.close()
  } finally {
    await browser?.close()
    await server.close()
  }
})
