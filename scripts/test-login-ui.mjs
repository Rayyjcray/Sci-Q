import { test } from 'node:test'
import { expect } from '@playwright/test'
import { createServer } from 'vite'
import { launchBrowser } from './launch-browser.mjs'

test('login and signup use the quest scenery and preserve school access', async (t) => {
  const api = 'http://127.0.0.1:54399'
  process.env.VITE_SUPABASE_URL = api
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY = 'test-public-key'
  const server = await createServer({
    server: { host: '127.0.0.1', port: 4191 },
  })
  t.after(() => server.close())
  await server.listen()
  const browser = await launchBrowser()
  t.after(() => browser.close())
  const page = await browser.newPage({
    viewport: { width: 1280, height: 720 },
    reducedMotion: 'no-preference',
    colorScheme: 'light',
  })
  const submissions = []
  await page.route(api + '/**', async (route) => {
    const request = route.request()
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204 })
    if (request.url().includes('/auth/v1/token')) {
      const { email } = request.postDataJSON()
      expect(email).toBe('test@sciq.test')
      return route.fulfill({
        status: 403,
        json: {
          message:
            'Only AUP school accounts (@aup.edu.ph) can access Sci-Q. Please use your school email.',
        },
      })
    }
    if (!request.url().includes('/auth/v1/signup')) return route.abort()
    const { email, data } = request.postDataJSON()
    submissions.push({ email, data })
    await route.fulfill({
      json: { id: 'test-user', email, user_metadata: data },
    })
  })
  const button = (name) => page.getByRole('button', { name, exact: true })
  const field = (name) => page.getByLabel(name, { exact: true })
  const checkEmailPrompt = async () => {
    await expect(field('School email')).toHaveAttribute(
      'placeholder',
      'name@aup.edu.ph',
    )
    await expect(page.locator('.login-page')).not.toContainText(
      /sciq\.test|test (?:email|account)/i,
    )
  }
  const base = server.resolvedUrls.local[0]
  await page.goto(base + 'login?next=/quests')
  await expect(
    page.getByRole('heading', { name: 'Welcome Back, Adventurer!' }),
  ).toBeVisible()
  await expect(page.locator('.authCrest')).toBeInViewport({ ratio: 1 })
  await expect(button('Log in')).toBeInViewport({ ratio: 1 })
  const clouds = page.locator('.skyClouds')
  const wind = page.locator('.canopyBreeze')
  await expect(clouds).toHaveCSS('pointer-events', 'none')
  await expect(wind).toBeVisible()
  const animations = () =>
    page
      .locator('.authLandscape')
      .evaluate((el) =>
        el
          .getAnimations({ subtree: true })
          .map((animation) => animation.animationName),
      )
  expect(await animations()).toEqual(
    expect.arrayContaining(['clouds-west', 'wind-stroke', 'wind-leaf']),
  )
  await button('Sound effects').click()
  await expect(button('Sound effects')).toHaveAttribute('aria-pressed', 'false')
  await button('Switch light or dark theme').click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await button('Forgot password?').click()
  await expect(page.getByText('Reset your password')).toBeVisible()
  await button('Got it').click()

  await checkEmailPrompt()
  await field('School email').fill('test@example.org')
  await field('Password').fill('Test-user-1')
  await button('Show password').click()
  await expect(field('Password')).toHaveAttribute('type', 'text')
  await button('Log in').click()
  await expect(page.locator('#school-email-error')).toContainText(
    'Only AUP school accounts',
  )
  await checkEmailPrompt()
  await field('School email').fill('test@sciq.test')
  await button('Log in').click()
  await expect(page.getByText(/We could not verify this account/)).toBeVisible()
  await checkEmailPrompt()
  await button('Create account').click()
  await expect(field('Password')).toHaveAttribute('type', 'password')
  await expect(button('Join Class')).toBeInViewport({ ratio: 1 })
  expect(new URL(page.url()).searchParams.get('next')).toBe('/quests')
  await button('Continue with Google').click()
  await expect(field('Enrollment code')).toBeFocused()
  await expect(
    page.getByText('Enter the code from your Quest Master.'),
  ).toBeVisible()
  await field('Full name').fill('Test Student')
  await field('Enrollment code').fill('sci-7a')
  await field('School email').fill('test@sciq.test')
  await button('Join Class').click()
  await expect(page.getByText(/Only AUP school accounts/)).toBeVisible()
  expect(submissions).toHaveLength(0)
  await field('School email').fill('student@aup.edu.ph')
  await button('Join Class').click()
  await expect(page.getByText(/Account created/)).toBeVisible()
  expect(submissions).toEqual([
    {
      email: 'student@aup.edu.ph',
      data: {
        display_name: 'Test Student',
        role: 'student',
        enrollment_code: 'SCI-7A',
      },
    },
  ])

  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(wind).toBeHidden()
  expect(await animations()).toEqual([])
  await expect(button('Join Class')).toBeInViewport({ ratio: 1 })
  await button('Quest Master').click()
  await expect(field('Enrollment code')).toHaveCount(0)
  await expect(page.getByText(/Account created/)).toHaveCount(0)
  await page.reload()
  await expect(button('Quest Master')).toHaveAttribute('aria-pressed', 'true')
  await field('Full name').fill('Test Teacher')
  await field('School email').fill('teacher@aup.edu.ph')
  await field('Password').fill('Test-user-2')
  await button('Create account').click()
  await expect(page.getByText(/Account created/)).toBeVisible()
  expect(submissions[1]).toEqual({
    email: 'teacher@aup.edu.ph',
    data: { display_name: 'Test Teacher', role: 'master' },
  })
  await button('Log in').click()
  await expect(field('Full name')).toHaveCount(0)
  await checkEmailPrompt()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  )
  await page.getByRole('link', { name: 'Back to home' }).click()
  await expect(page).toHaveURL(base)
})
