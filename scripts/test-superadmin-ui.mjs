import { test } from 'node:test'
import { expect } from '@playwright/test'
import { createServer } from 'vite'
import { launchBrowser } from './launch-browser.mjs'

test('superadmin navigation, test account lifecycle, audit, teaching tools and password login', async (t) => {
  const api = 'http://127.0.0.1:54399'
  process.env.VITE_SUPABASE_URL = api
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY = 'test-public-key'
  const server = await createServer({
    server: { host: '127.0.0.1', port: 4192 },
  })
  t.after(() => server.close())
  await server.listen()
  const browser = await launchBrowser()
  t.after(() => browser.close())
  const page = await browser.newPage({
    viewport: { width: 1440, height: 960 },
    reducedMotion: 'reduce',
    colorScheme: 'dark',
  })
  page.setDefaultTimeout(10000)
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  const base = server.resolvedUrls.local[0]
  const admin = {
    id: crypto.randomUUID(),
    name: 'School Admin',
    email: 'admin@aup.edu.ph',
    test: false,
    role: 'super_admin',
  }
  const accounts = [
    {
      id: crypto.randomUUID(),
      name: 'Maya Santos',
      email: 'maya@sciq.test',
      test: true,
      role: 'student',
    },
    {
      id: crypto.randomUUID(),
      name: 'Leo Cruz',
      email: 'leo@sciq.test',
      test: true,
      role: 'quest_master',
    },
    {
      id: crypto.randomUUID(),
      name: 'Ana Garcia',
      email: 'ana@aup.edu.ph',
      test: false,
      role: 'student',
    },
    admin,
  ]
  const events = [
    ['Maya Santos', 'Test account created'],
    ['Leo Cruz', 'Test account created'],
    ['States of Matter', 'Chapter published'],
    ['Natural Sciences', 'Campaign published'],
    ['Ana Garcia', 'Role changed to Student'],
  ].map(([name, action], i) => ({
    id: 6 - i,
    at: new Date(Date.UTC(2026, 10, 7, 10 - i, 24)).toISOString(),
    reference: crypto.randomUUID(),
    name,
    action,
    actor: admin.email,
  }))
  let theme = 'dark',
    current = admin,
    issued,
    adminCalls = 0,
    published = false
  const session = () => {
    const exp = Math.floor(Date.now() / 1000) + 3600
    const encode = (value) =>
      Buffer.from(JSON.stringify(value)).toString('base64url')
    return {
      access_token:
        encode({ alg: 'HS256', typ: 'JWT' }) +
        '.' +
        encode({
          sub: current.id,
          email: current.email,
          role: 'authenticated',
          app_metadata: { sciq_test: current.test },
          exp,
        }) +
        '.test',
      token_type: 'bearer',
      expires_in: 3600,
      expires_at: exp,
      refresh_token: 'fake-refresh',
      user: {
        id: current.id,
        email: current.email,
        aud: 'authenticated',
        role: 'authenticated',
        // The custom hook can set claims absent from the user object.
        app_metadata: { provider: 'email' },
        user_metadata: { display_name: current.name },
        created_at: new Date().toISOString(),
      },
    }
  }
  await page.route(api + '/**', async (route) => {
    const req = route.request()
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204 })
    const rpc = new URL(req.url()).pathname.split('/').at(-1)
    const args = req.postDataJSON() ?? {}
    const reply = (json) => route.fulfill({ json })
    if (rpc === 'token') {
      current = accounts.find((a) => a.email === args.email)
      if (current.test) expect(args.password).toBe(issued.password)
      return reply(session())
    }
    if (rpc === 'user') return reply(session().user)
    if (rpc === 'logout') return reply({})
    if (rpc === 'profiles') return reply({ avatar_url: null })
    if (rpc === 'game_dashboard')
      return reply({
        userId: current.id,
        name: current.name,
        role: current.role === 'quest_master' ? 'master' : current.role,
        theme,
        mute: false,
        exp: 0,
        chapterId: null,
        chapters: [],
        quests: [],
        chapterXp: 0,
        play: null,
        inventory: [],
        leaderboard: [],
        overall: [],
      })
    if (rpc === 'game_settings') {
      theme = args.p_theme
      return reply({})
    }
    if (rpc === 'game_teacher_chapters') return reply([])
    adminCalls++
    if (rpc === 'admin_overview')
      return reply({
        accounts: 24,
        students: 19,
        tests: 2,
        teachers: 2,
        admins: 1,
        campaigns: 3,
        chapters: 8,
        quests: 52,
        recent: events.slice(0, 5),
      })
    if (rpc === 'admin_accounts') {
      const rows = accounts.filter(
        (a) =>
          (!args.p_tests || a.test) &&
          [a.name, a.id, a.email]
            .join(' ')
            .toLowerCase()
            .includes(args.p_search.toLowerCase()),
      )
      return reply({ total: rows.length, rows })
    }
    if (rpc === 'create-test-account') {
      issued = args
      const record = {
        id: crypto.randomUUID(),
        name: args.name,
        email: args.email,
        role: args.role,
        test: true,
      }
      accounts.unshift(record)
      events.unshift({
        ...events[0],
        id: 7,
        reference: record.id,
        name: args.name,
      })
      return reply({ id: record.id, email: record.email })
    }
    if (rpc === 'admin_set_user_role') {
      accounts.find((a) => a.id === args.p_user_id).role = args.p_role
      return reply({})
    }
    if (rpc === 'admin_delete_test_account') {
      accounts.splice(
        accounts.findIndex((a) => a.id === args.p_user_id),
        1,
      )
      return reply({})
    }
    if (rpc === 'admin_activity')
      return reply({ rows: events, total: events.length })
    if (rpc === 'admin_campaigns')
      return reply([
        {
          id: 'campaign',
          title: 'Natural Sciences',
          owner: 'Leo Cruz',
          published,
          chapters: [
            {
              id: 'matter',
              title: 'States of Matter',
              published: true,
              quests: 10,
            },
            {
              id: 'energy',
              title: 'Motion and Energy',
              published: false,
              quests: 8,
            },
          ],
        },
      ])
    if (rpc === 'admin_publish') {
      published = args.p_publish
      return reply({})
    }
    errors.push(rpc)
    return route.abort()
  })
  const field = (name) => page.getByLabel(name, { exact: true })
  const button = (name) => page.getByRole('button', { name, exact: true })
  const link = (name) => page.getByRole('link', { name, exact: true })
  const screenshot = async (name) => {
    if (process.env.ADMIN_SHOTS) {
      await page.evaluate(() => document.fonts.ready)
      const viewport = page.viewportSize()
      const height = await page.evaluate(
        () => document.documentElement.scrollHeight,
      )
      // Include the fixed treeline at the bottom of full-page captures.
      await page.setViewportSize({ width: viewport.width, height })
      await page.screenshot({
        path: process.env.ADMIN_SHOTS + '/' + name + '.png',
        fullPage: true,
        animations: 'disabled',
      })
      await page.setViewportSize(viewport)
    }
  }
  const checkWidth = async (width) => {
    await page.setViewportSize({ width, height: 844 })
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width)
  }
  const login = async (email, password) => {
    await field('School email').fill(email)
    await field('Password').fill(password)
    await button('Log in').click()
  }
  await page.goto(base + 'admin')
  await expect(page).toHaveURL(/login\?/)
  await login(admin.email, 'school-pass')
  await expect(page.getByText('Recent admin activity')).toBeVisible()
  await expect(page.getByText('Maya Santos')).toBeVisible()
  await expect(page.locator('.sa .skyClouds')).toBeAttached()
  await expect(page.locator('.sa .canopyBreeze')).toBeHidden()
  await expect(page.getByRole('heading', { name: 'Super Admin' })).toHaveCSS(
    'font-family',
    /Pixelify Sans/,
  )
  await expect(link('Overview')).toHaveAttribute('aria-current', 'page')
  await screenshot('Sci-Q-admin-overview')
  await button('Light mode').click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await screenshot('Sci-Q-admin-light')
  await checkWidth(320)
  await checkWidth(390)
  await screenshot('Sci-Q-admin-overview-mobile')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await expect(page.locator('.sa .canopyBreeze')).toBeVisible()
  await expect(page.locator('.sa .skyClouds')).toHaveCSS(
    'pointer-events',
    'none',
  )
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1440, height: 960 })
  await button('Dark mode').click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await link('2 test accounts').click()
  await expect(field('Test accounts only')).toBeChecked()
  await expect(page.getByText('2 accounts', { exact: true })).toBeVisible()
  // The checkbox follows the router's search params after navigation.
  await field('Test accounts only').click()
  await expect(field('Test accounts only')).not.toBeChecked()
  await expect(page.getByText('4 accounts', { exact: true })).toBeVisible()
  await page.getByText('Create test account', { exact: true }).click()
  await expect(button('Create account')).toHaveCSS(
    'background-color',
    'rgb(255, 220, 103)',
  )
  const username = field('Test email')
  const suffix = page.locator('#test-email-suffix')
  await expect(username).toHaveValue('')
  await expect(username).toHaveAccessibleDescription('@sciq.test')
  await expect(suffix).toHaveText('@sciq.test')
  await expect(suffix).not.toHaveAttribute('contenteditable', 'true')
  await field('Display name').fill('Test Explorer')
  await username.fill('alex@sciq.test')
  await expect(username).toHaveValue('alex')
  await screenshot('Sci-Q-admin-accounts')
  for (const width of [900, 768, 320, 390]) {
    await checkWidth(width)
    const lines = await suffix.evaluate((node) => {
      const range = document.createRange()
      range.selectNodeContents(node)
      return range.getClientRects().length
    })
    expect(lines).toBe(1)
  }
  await screenshot('Sci-Q-admin-mobile')
  await username.clear()
  await expect(suffix).toBeVisible()
  await username.fill('alex@gmail.com')
  await button('Generate password').click()
  const password = await field('Test password').inputValue()
  expect(password.length).toBeGreaterThanOrEqual(12)
  await button('Hide password').click()
  await button('Create account').click()
  await expect(page.getByText(/Enter only the username/)).toBeVisible()
  expect(issued).toBeUndefined()
  await username.fill('Alex')
  await button('Create account').click()
  await expect(page.getByText(/is ready/)).toBeVisible()
  expect(issued).toEqual({
    name: 'Test Explorer',
    role: 'student',
    email: 'alex@sciq.test',
    password,
  })
  await button('Show password').click()
  await expect(field('Issued password')).toHaveValue(password)
  await button('Done').click()
  await expect(username).toHaveValue('')
  await expect(suffix).toHaveText('@sciq.test')
  await expect(field('Test password')).toHaveValue('')
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(
    password,
  )
  await field('Search accounts').fill('alex')
  await button('Search').click()
  await expect(page.getByText('1 account', { exact: true })).toBeVisible()
  await expect(page.getByText('Test Explorer')).toBeVisible()
  await page.setViewportSize({ width: 1440, height: 960 })
  await link('Audit').click()
  await button('Refresh audit').click()
  await expect(page.getByText('Test Explorer')).toBeVisible()
  await screenshot('Sci-Q-admin-audit')
  await checkWidth(390)
  await link('Campaigns').click()
  await expect(button('Publish campaign')).toBeVisible()
  await checkWidth(320)
  await page.setViewportSize({ width: 1440, height: 960 })
  page.on('dialog', (dialog) => dialog.accept())
  await screenshot('Sci-Q-admin-campaigns')
  await button('Publish campaign').click()
  await expect(button('Unpublish campaign')).toBeVisible()
  await link('Chapter access').click()
  await expect(page).toHaveURL(/class\/chapters$/)
  await page.locator('header').getByText('Admin', { exact: true }).click()
  await link('Accounts').click()
  const role = field('Role for maya@sciq.test')
  await expect(role.locator('option')).toHaveCount(2)
  await role.selectOption('quest_master')
  await expect(role).toHaveValue('quest_master')
  await page
    .locator('li')
    .filter({ hasText: 'maya@sciq.test' })
    .getByText('Delete test')
    .click()
  await expect(page.getByText('Maya Santos')).toHaveCount(0)
  await expect(button('Delete test')).toHaveCount(2)
  await button('Log out').click()
  await expect(page).toHaveURL(base)
  await page.goto(base + 'login?next=/admin')
  const count = adminCalls
  await login(issued.email, password)
  await expect(page.getByText('Choose your character')).toBeVisible()
  await page.reload()
  await expect(page.getByText('Choose your character')).toBeVisible()
  await page.goto(base + 'admin/accounts')
  await expect(page).toHaveURL(/dashboard$/)
  expect(adminCalls).toBe(count)
  expect(errors).toEqual([])
})
