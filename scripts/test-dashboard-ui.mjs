import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { chromium, expect } from '@playwright/test'
import { createServer } from 'vite'

test('student lobby: character setup, enrollment, play, refresh recovery, inventory and settings', async () => {
  process.env.VITE_SUPABASE_URL = 'http://127.0.0.1:54399'
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY = 'test-public-key'
  const server = await createServer({
    server: { host: '127.0.0.1', port: 4174, strictPort: true },
  })
  await server.listen()
  const browser = await chromium.launch(
    process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
      ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH }
      : { channel: 'chrome', headless: true },
  )
  try {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 1000 },
      reducedMotion: 'reduce',
    })
    const alice = '00000000-0000-0000-0000-000000000002'
    const bob = '00000000-0000-0000-0000-000000000003'
    const chapter = {
      id: 'chapter-1',
      title: 'Chapter 1: Matter',
      totalXp: 100,
    }
    const makeDashboard = (id, name) => ({
      userId: id,
      name,
      role: 'student',
      exp: 0,
      theme: 'dark',
      mute: false,
      chapterId: null,
      chapters: [],
      quests: [],
      chapterXp: 0,
      play: null,
      inventory: [
        {
          id: 'cap',
          key: 'hat',
          name: 'Red cap',
          level: 1,
          owned: true,
          equipped: true,
        },
        {
          id: 'goggles',
          key: 'gl',
          name: 'Lab goggles',
          level: 2,
          owned: false,
          equipped: false,
        },
        {
          id: 'cape',
          key: 'cape',
          name: 'Gold cape',
          level: 3,
          owned: false,
          equipped: false,
        },
      ],
      leaderboard: [],
      overall: [],
    })
    const accounts = {
      [alice]: makeDashboard(alice, 'Alice'),
      [bob]: makeDashboard(bob, 'Bob'),
    }
    const characters = {}
    let rejectCharacterSave = true
    const session = (id, name) => {
      const exp = Math.floor(Date.now() / 1000) + 3600
      const encode = (value) =>
        Buffer.from(JSON.stringify(value)).toString('base64url')
      return {
        access_token: `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: id, aud: 'authenticated', role: 'authenticated', exp })}.test`,
        refresh_token: 'test-refresh',
        token_type: 'bearer',
        expires_in: 3600,
        expires_at: exp,
        user: {
          id,
          aud: 'authenticated',
          role: 'authenticated',
          email: name.toLowerCase() + '@aup.edu.ph',
          app_metadata: { provider: 'email' },
          user_metadata: { display_name: name, character: characters[id] },
          created_at: new Date().toISOString(),
        },
      }
    }
    await context.addInitScript(
      ({ value }) => {
        if (!localStorage.getItem('ui-session-initialized')) {
          localStorage.setItem('sb-127-auth-token', JSON.stringify(value))
          localStorage.setItem('ui-session-initialized', 'true')
        }
      },
      { value: session(alice, 'Alice') },
    )
    await context.route('http://127.0.0.1:54399/**', async (route) => {
      const request = route.request()
      if (request.method() === 'OPTIONS') {
        await route.fulfill({ status: 204 })
        return
      }
      if (request.url().includes('/rest/v1/profiles')) {
        await route.fulfill({ json: { avatar_url: null } })
        return
      }
      if (request.url().includes('/auth/v1/logout')) {
        await route.fulfill({ json: {} })
        return
      }
      if (request.url().endsWith('/auth/v1/token?grant_type=password')) {
        assert.equal(request.postDataJSON().email, 'bob@aup.edu.ph')
        await route.fulfill({ json: session(bob, 'Bob') })
        return
      }
      const token = request.headers().authorization?.replace('Bearer ', '')
      const id =
        token?.split('.').length === 3
          ? JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString())
              .sub
          : alice
      const state = accounts[id]
      const args = request.postDataJSON() ?? {}
      if (
        request.method() === 'PUT' &&
        request.url().endsWith('/auth/v1/user')
      ) {
        if (rejectCharacterSave) {
          rejectCharacterSave = false
          await route.fulfill({
            status: 400,
            json: { message: 'Could not save character' },
          })
          return
        }
        assert.equal(args.data.character, id === alice ? 'girl' : 'boy')
        characters[id] = args.data.character
        await route.fulfill({ json: session(id, state.name).user })
        return
      }
      const rpc = request.url().split('/').at(-1)
      let response = state
      if (rpc === 'game_join_chapter') {
        assert.equal(args.p_code, 'SCIQ123456')
        state.chapters = [chapter]
        state.chapterId = chapter.id
        state.quests = [
          'Meet the Matter',
          'States of Matter',
          'Matter Boss',
        ].map((title, index) => ({
          id: 'quest-' + index,
          title,
          boss: index === 2,
          xp: index === 2 ? 25 : 7.5,
          maxAttempts: 3,
          attempts: 0,
          questionCount: 3,
          supported: true,
          status: index ? 'lock' : 'now',
        }))
        state.leaderboard = [
          { id, name: state.name, score: 0, rank: 1, you: true },
        ]
        state.overall = state.leaderboard
      } else if (rpc === 'game_start_quest') {
        state.quests[0].attempts++
        response = state.play = {
          sessionId: 'run-1',
          version: 0,
          title: 'Meet the Matter',
          n: 1,
          i: 0,
          h: 3,
          st: 0,
          pu: null,
          sh: false,
          ans: null,
          ok: null,
          hint: false,
          pick: false,
          end: false,
          hit: false,
          qs: Array.from({ length: 3 }, (_, i) => ({
            id: 'question-' + i,
            t: 'mc',
            q: 'Matter question ' + (i + 1),
            o: ['Solid', 'Liquid', 'Gas'],
            a: -1,
            f: '',
          })),
        }
      } else if (rpc === 'game_action') {
        const play = state.play
        assert.equal(args.p_version, play.version)
        if (args.p_action === 'answer') {
          play.ans = args.p_value
          play.ok = args.p_value === 1
          play.qs[play.i].a = 1
          play.st++
          play.pick = play.st >= 2 && !play.pu
          if (play.pick) play.st = 0
        } else if (args.p_action === 'pick') {
          play.pick = false
          play.pu = args.p_value
        } else if (args.p_action === 'next') {
          if (play.i < 2) {
            play.i++
            play.ans = null
            play.ok = null
          } else {
            play.end = true
            play.result = {
              kind: 'result',
              win: true,
              gain: 7.5,
              first: true,
              n: 1,
              leveled: false,
              level: 1,
              accessory: '',
              attemptsLeft: 2,
            }
            state.exp = 7.5
            state.chapterXp = 7.5
            state.quests[0].status = 'done'
            state.quests[1].status = 'now'
            state.leaderboard[0].score = 7.5
          }
        }
        play.version++
        response = structuredClone(play)
        if (play.end) state.play = null
      } else if (rpc === 'game_equip') {
        const item = state.inventory.find((item) => item.key === args.p_key)
        assert(item.owned)
        item.equipped = !item.equipped
      } else if (rpc === 'game_settings') {
        state.theme = args.p_theme
        state.mute = args.p_mute
        response = null
      } else if (rpc !== 'game_dashboard') {
        throw new Error('Unexpected RPC: ' + rpc)
      }
      await route.fulfill({ json: response })
    })
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.goto('http://127.0.0.1:4174/dashboard')
    await expect(page).toHaveURL('http://127.0.0.1:4174/dashboard')
    await expect(
      page.getByRole('heading', { name: 'Choose your character' }),
    ).toBeVisible()
    const continueButton = page.getByRole('button', {
      name: 'Continue',
      exact: true,
    })
    const pickerBreathFrames = page.locator(
      '.character-option-sprite img:nth-child(2)',
    )
    await expect(pickerBreathFrames).toHaveCount(2)
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    for (const frame of await pickerBreathFrames.all()) {
      await expect(frame).toHaveJSProperty('naturalWidth', 64)
      await expect(frame).toHaveCSS('opacity', '1')
    }
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect(continueButton).toBeDisabled()
    await page.getByText('Girl', { exact: true }).click()
    await continueButton.click()
    await expect(page.getByRole('alert')).toHaveText(
      'Could not save your character. Please try again.',
    )
    await expect(page.getByRole('radio', { name: 'Girl' })).toBeChecked()
    await continueButton.click()
    await expect(
      page.getByRole('heading', { name: 'Alice', exact: true }),
    ).toBeVisible()
    await expect(
      page.getByRole('img', { name: 'Girl character' }),
    ).toBeVisible()
    assert.equal(characters[alice], 'girl')
    await expect(
      page.getByRole('button', { name: 'Play', exact: true }),
    ).toBeDisabled()
    await page.getByLabel('Enrollment code', { exact: true }).fill('SCIQ123456')
    await page
      .getByRole('button', { name: 'Join chapter', exact: true })
      .click()
    await expect(
      page.getByRole('heading', { name: chapter.title }),
    ).toBeVisible()
    await expect(
      page.getByRole('button', { name: 'Play', exact: true }),
    ).toBeEnabled()
    mkdirSync('test-results', { recursive: true })
    await expect(
      page.getByText('Chapter joined.', { exact: true }),
    ).toBeHidden()
    await page.getByRole('button', { name: 'Mute sound', exact: true }).click()
    await expect(
      page.getByRole('button', { name: 'Mute sound', exact: true }),
    ).toHaveAttribute('aria-pressed', 'true')
    assert.equal(accounts[alice].mute, true)
    await page.getByRole('button', { name: 'Mute sound', exact: true }).click()
    await expect(
      page.getByRole('button', { name: 'Buy coins (coming soon)' }),
    ).toBeDisabled()
    for (const viewport of [
      { width: 1366, height: 768 },
      { width: 1024, height: 768 },
      { width: 1920, height: 900 },
      { width: 390, height: 664 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(viewport)
      const panel = await page.locator('.lobby-chapter').boundingBox()
      const next = await page.locator('.lobby-next').boundingBox()
      assert(
        panel.y + panel.height <= next.y,
        'Chapter and next quest must not overlap',
      )
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        'Dashboard must not overflow horizontally',
      )
      assert(
        await page.evaluate(
          () => document.documentElement.scrollHeight <= innerHeight,
        ),
        `Dashboard must fit viewport height at ${viewport.width}x${viewport.height}`,
      )
      const navigation = await page.locator('.lobby-nav').boundingBox()
      const playButton = await page.locator('.lobby-play').boundingBox()
      const footer = await page.locator('.lobby-footer').boundingBox()
      assert(
        Math.abs(footer.x) <= 1 && Math.abs(footer.width - viewport.width) <= 1,
        'Bottom bar must span the entire browser width',
      )
      assert(
        Math.abs(footer.y + footer.height - viewport.height) <= 1,
        'Bottom bar must be flush with the browser bottom',
      )
      assert(
        Math.abs(
          playButton.x +
            (viewport.width <= 650 ? 14 : 28) -
            navigation.x -
            navigation.width,
        ) <= 1,
        'Angled Play edge must connect to the navigation',
      )
      assert(
        Math.abs(playButton.height - navigation.height) <= 1,
        'Play and navigation must have matching heights',
      )
      const homeButton = await page
        .locator('.lobby-nav a')
        .first()
        .boundingBox()
      assert(
        playButton.width > homeButton.width,
        'Play must be wider than each navigation button',
      )
      assert(
        Math.abs(
          playButton.y + playButton.height - navigation.y - navigation.height,
        ) <= 1,
        'Play and navigation must share the same bottom edge',
      )
      assert(
        navigation.y + navigation.height <= viewport.height,
        'Bottom navigation must be fully visible',
      )
      await page.screenshot({
        path: `test-results/dashboard-${viewport.width}.png`,
        fullPage: true,
      })
    }
    await page.setViewportSize({ width: 1440, height: 1000 })
    await page.screenshot({
      path: 'test-results/dashboard-desktop.png',
      fullPage: true,
    })
    const backgroundFrame = () =>
      page
        .locator('.armory-background canvas')
        .nth(1)
        .evaluate((canvas) => canvas.toDataURL())
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    const characterFrames = page
      .getByRole('img', { name: 'Girl character' })
      .locator('img')
    await expect(characterFrames).toHaveCount(2)
    await expect(characterFrames.last()).toHaveCSS('opacity', '1')
    await expect(characterFrames.last()).toHaveCSS('opacity', '0')
    const initialFrame = await backgroundFrame()
    await expect.poll(backgroundFrame).not.toBe(initialFrame)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect(characterFrames.first()).toHaveCSS('opacity', '1')
    await expect(characterFrames.last()).toHaveCSS('opacity', '0')
    await expect(characterFrames.last()).toHaveCSS('animation-name', 'none')
    await expect
      .poll(() =>
        page
          .locator('.armory-smoke i')
          .first()
          .evaluate((layer) => getComputedStyle(layer).animationName),
      )
      .toBe('none')
    await page.getByRole('button', { name: 'Play', exact: true }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.getByRole('button', { name: 'Start quest', exact: true }).click()
    await expect(
      page.getByRole('heading', { name: 'Matter question 1' }),
    ).toBeVisible()
    await page.reload()
    await expect(
      page.getByRole('heading', { name: 'Matter question 1' }),
    ).toBeVisible()
    for (let i = 0; i < 3; i++) {
      await page.getByRole('button', { name: /Liquid/ }).click()
      if (i === 1)
        await page.getByRole('button', { name: 'Heal', exact: true }).click()
      await page
        .getByRole('button', { name: i < 2 ? /Next question/ : /See results/ })
        .click()
    }
    await expect(
      page.getByRole('heading', { name: 'Quest cleared!' }),
    ).toBeVisible()
    await page.getByRole('button', { name: 'Back to quest map' }).click()
    await expect(
      page.getByRole('button', { name: /Meet the Matter.*Cleared/ }),
    ).toBeVisible()
    await page.goto('http://127.0.0.1:4174/inventory')
    await expect(
      page.getByRole('heading', { name: 'Avatar inventory' }),
    ).toBeVisible()
    await page.getByRole('button', { name: 'Equipped', exact: true }).click()
    await expect(
      page.getByRole('button', { name: 'Equip', exact: true }),
    ).toBeVisible()
    assert.equal(accounts[alice].inventory[0].equipped, false)
    await page.goto('http://127.0.0.1:4174/settings')
    await page
      .getByRole('main')
      .getByRole('button', { name: 'Sound effects' })
      .click()
    await expect(
      page.getByRole('main').getByRole('button', { name: 'Sound effects' }),
    ).toHaveAttribute('aria-pressed', 'false')
    assert.equal(accounts[alice].mute, true)
    await page.goto('http://127.0.0.1:4174/leaderboard')
    await expect(page.getByText('Alice (you)', { exact: true })).toBeVisible()
    await expect(page.getByText('7.5 EXP', { exact: true })).toBeVisible()
    await page.goto('http://127.0.0.1:4174/dashboard')
    await page.setViewportSize({ width: 390, height: 844 })
    await page.screenshot({
      path: 'test-results/dashboard-mobile.png',
      fullPage: true,
    })
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      'Mobile layout must not overflow horizontally',
    )
    await page.getByRole('button', { name: 'Log out', exact: true }).click()
    await expect(page).toHaveURL('http://127.0.0.1:4174/')
    await page.goto('http://127.0.0.1:4174/login')
    await page.getByLabel('School email').fill('bob@aup.edu.ph')
    await page.getByLabel('Password', { exact: true }).fill('test-password')
    await page.getByRole('button', { name: 'Log in', exact: true }).click()
    await expect(
      page.getByRole('heading', { name: 'Choose your character' }),
    ).toBeVisible()
    await page.getByText('Boy', { exact: true }).click()
    await continueButton.click()
    await expect(
      page.getByRole('heading', { name: 'Bob', exact: true }),
    ).toBeVisible()
    await expect(
      page.getByRole('button', { name: 'Play', exact: true }),
    ).toBeDisabled()
    await expect(
      page.getByText('0 of 0 quests cleared', { exact: true }),
    ).toBeVisible()
    // Student home stays distinct from the quest map, including after refresh.
    await page.reload()
    await expect(
      page.getByRole('heading', { name: 'Bob', exact: true }),
    ).toBeVisible()
    await expect(page.getByRole('img', { name: 'Boy character' })).toBeVisible()
    assert.equal(characters[bob], 'boy')
    await expect(page).toHaveURL('http://127.0.0.1:4174/dashboard')
    for (const next of [
      '',
      '?role=master',
      '?next=/quest',
      '?next=/login',
      '?next=/class',
      '?next=//example.com',
    ]) {
      await page.goto('http://127.0.0.1:4174/login' + next)
      await expect(page).toHaveURL('http://127.0.0.1:4174/dashboard')
    }
    await page.goto('http://127.0.0.1:4174/login?next=/quests')
    await expect(page).toHaveURL('http://127.0.0.1:4174/quests')
    await page.goto('http://127.0.0.1:4174/dashboard')
    await page
      .getByRole('navigation', { name: 'Main', exact: true })
      .getByRole('link', { name: 'Quests', exact: true })
      .click()
    await expect(page).toHaveURL('http://127.0.0.1:4174/quests')
    await page
      .getByRole('navigation', { name: 'Main', exact: true })
      .filter({ visible: true })
      .getByRole('link', { name: 'Home', exact: true })
      .click()
    await expect(page).toHaveURL('http://127.0.0.1:4174/dashboard')
    accounts[bob].role = 'master'
    delete characters[bob]
    await page.evaluate(
      (value) =>
        localStorage.setItem('sb-127-auth-token', JSON.stringify(value)),
      session(bob, 'Bob'),
    )
    await page.goto('http://127.0.0.1:4174/login?role=student&next=/quests')
    await expect(page).toHaveURL('http://127.0.0.1:4174/class')
    await expect(
      page.getByRole('heading', { name: 'Chapter 1 students' }),
    ).toBeVisible()
    assert.equal(errors.length, 0, errors.join('\n'))
    console.log(
      'Verified character setup, dashboard enrollment, play, refresh, rewards, inventory, settings, mobile layout and account switch.',
    )
    await context.close()
  } finally {
    await browser.close()
    await server.close()
  }
})
