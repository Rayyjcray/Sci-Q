import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { expect } from '@playwright/test'
import { createServer } from 'vite'
import { launchBrowser } from './launch-browser.mjs'

test('student lobby: character setup, enrollment, chapter carousel, shop, items, play, refresh recovery, inventory, settings and leaderboard', async () => {
  process.env.VITE_SUPABASE_URL = 'http://127.0.0.1:54399'
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY = 'test-public-key'
  const server = await createServer({
    server: { host: '127.0.0.1', port: 4174, strictPort: true },
  })
  let browser
  try {
    await server.listen()
    browser = await launchBrowser()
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
      bag: {
        gold: id === alice ? 12450 : 0,
        gems: id === alice ? 320 : 0,
        potion: id === alice ? 3 : 0,
        leaf: id === alice ? 8 : 0,
        blade: 0,
        equipped: false,
        version: 0,
      },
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
    let rejectFirstCode = true
    const library = { drafts: [], published: [] }
    const classes = [
      {
        ...chapter,
        campaign: 'Grade 7 Science',
        campaignId: 'campaign',
        campaignPublished: true,
        owned: true,
        questCount: 2,
        published: true,
      },
      {
        id: 'chapter-2',
        title: 'Motion',
        campaign: 'Grade 7 Science',
        campaignId: 'campaign',
        campaignPublished: true,
        owned: true,
        questCount: 0,
        published: false,
      },
    ]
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
        assert(['girl', 'boy'].includes(args.data.character))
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
          questionCount: 4,
          supported: true,
          status: index ? 'lock' : 'now',
        }))
        state.leaderboard = [
          { id, name: state.name, score: 0, rank: 1, you: true },
        ]
        state.overall = state.leaderboard
      } else if (rpc === 'game_shop') {
        const bag = state.bag
        assert.equal(args.p_version, bag.version)
        if (args.p_item === 'potion') {
          bag.gold -= 80
          bag.potion++
        } else if (args.p_item === 'blade') {
          bag.gems -= 150
          bag.blade = 1
        } else if (args.p_item === 'equip') {
          assert.equal(bag.blade, 1)
          bag.equipped = true
        } else throw new Error('Unexpected shop action')
        bag.version++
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
          qs: Array.from({ length: 4 }, (_, i) => ({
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
        if (args.p_action === 'item') {
          const id = args.p_value
          assert(state.bag[id] > 0)
          state.bag[id]--
          state.bag.version++
          if (id === 'potion') play.h++
          if (id === 'leaf') {
            play.hint = true
            play.hiddenOptions = [0]
          }
        } else if (args.p_action === 'answer') {
          play.ans = args.p_value
          const question = play.qs[play.i]
          question.a = question.t === 'sa' ? 'evaporation' : 1
          play.ok = args.p_value === question.a
          if (!play.ok) play.h--
          play.st = play.ok ? play.st + 1 : 0
          play.pick = play.st >= 2 && !play.pu
          if (play.pick) play.st = 0
        } else if (args.p_action === 'leave') {
          play.end = true
        } else if (args.p_action === 'use') {
          assert.equal(play.pu, 'hint')
          play.pu = null
          play.hint = true
          play.hintLetter = 'e'
        } else if (args.p_action === 'pick') {
          play.pick = false
          play.pu = args.p_value
        } else if (args.p_action === 'next') {
          if (play.i + 1 < play.qs.length) {
            play.i++
            play.hint = false
            play.ans = null
            play.ok = null
          } else {
            play.end = true
            play.result = {
              kind: 'result',
              win: true,
              gain: 7.5,
              gold: 250,
              gems: 0,
              first: true,
              n: 1,
              leveled: false,
              level: 1,
              accessory: '',
              attemptsLeft: 2,
            }
            state.bag.gold += 250
            state.bag.version++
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
      } else if (rpc === 'game_teacher_chapters') {
        assert.equal(state.role, 'master')
        response = classes
      } else if (rpc === 'game_teacher_roster') {
        assert.equal(state.role, 'master')
        response =
          args.p_chapter === chapter.id
            ? {
                total: 2,
                students: [
                  {
                    id: '1',
                    name: 'Classmate A',
                    score: 0,
                    cleared: 0,
                    started: true,
                    test: true,
                  },
                  {
                    id: '2',
                    name: 'Classmate B',
                    score: null,
                    cleared: 0,
                    started: false,
                    test: false,
                  },
                  {
                    id: '3',
                    name: 'Classmate C',
                    score: 88,
                    cleared: 2,
                    started: true,
                    test: false,
                  },
                ],
              }
            : { total: 0, students: [] }
      } else if (rpc === 'game_create_chapter') {
        assert.equal(state.role, 'master')
        assert.equal(args.p_campaign_title, 'Grade 8')
        classes.push({
          id: args.p_id,
          title: args.p_title,
          campaign: args.p_campaign_title,
          campaignId: 'new',
          published: true,
          owned: true,
          campaignPublished: true,
          questCount: 0,
        })
        response = args.p_id
      } else if (rpc === 'game_teacher_quests') {
        assert.equal(state.role, 'master')
        response = library
      } else if (rpc === 'game_save_quest') {
        assert.equal(args.p_chapter, classes.at(-1).id)
        assert.equal(state.role, 'master')
        const content = args.p_content
        assert.equal(content.npc, 'Wisp')
        assert.equal(content.maxAttempts, 2)
        assert.equal(content.difficulty, 3)
        assert.equal(content.timeLimit, 600)
        assert.equal(content.feedback, false)
        assert.equal(content.questions[0].correct, 0)
        if (args.p_publish) {
          assert.equal(args.p_id, library.drafts[0].id)
          assert.equal(args.p_revision, 1)
          library.drafts = []
          library.published.push({
            id: args.p_id,
            title: content.title,
            type: content.type,
            questionCount: content.questions.length,
            boss: content.boss,
          })
          classes.at(-1).questCount++
        } else library.drafts = [{ id: args.p_id, revision: 1, content }]
        response = args.p_revision + 1
      } else if (rpc === 'game_chapter_code') {
        assert.equal(state.role, 'master')
        assert.equal(args.p_chapter, chapter.id)
        if (rejectFirstCode) {
          rejectFirstCode = false
          await route.fulfill({
            status: 400,
            json: { message: 'Could not get code.' },
          })
          return
        }
        response = 'SCIQ123456'
      } else if (rpc === 'game_settings') {
        state.theme = args.p_theme
        state.mute = args.p_mute
        response = null
      } else if (rpc === 'game_dashboard') {
        if (args.p_chapter) {
          assert(state.chapters.some((c) => c.id === args.p_chapter))
          state.chapterId = args.p_chapter
        }
        if (state.chapterId && state.chapterId !== chapter.id)
          response = { ...state, quests: [], leaderboard: [] }
      } else {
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
      page.getByRole('button', { name: /^Alice, level/ }),
    ).toBeVisible()
    await expect(
      page.getByRole('img', { name: 'Girl character' }),
    ).toBeVisible()
    assert.equal(characters[alice], 'girl')
    await expect(
      page.getByRole('button', { name: 'Play', exact: true }),
    ).toHaveCount(0)
    await page
      .getByRole('button', { name: 'Join chapter', exact: true })
      .click()
    await page.getByLabel('Enrollment code', { exact: true }).fill('SCIQ123456')
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Join chapter', exact: true })
      .click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    const activeCard = page.locator('.lobby-card[data-pos="0"]')
    const chapterHeading = activeCard.locator('h2')
    await expect(chapterHeading).toHaveText(chapter.title)
    await expect(
      page.getByRole('button', { name: 'Next chapter' }),
    ).toHaveCount(0)
    await expect(
      page.getByRole('button', { name: 'Play', exact: true }),
    ).toBeEnabled()
    mkdirSync('test-results', { recursive: true })
    await expect(
      page.getByText('Chapter joined.', { exact: true }),
    ).toBeHidden()
    await page.getByRole('button', { name: 'Settings', exact: true }).click()
    await page.getByRole('button', { name: 'Mute sound', exact: true }).click()
    await expect(
      page.getByRole('button', { name: 'Mute sound', exact: true }),
    ).toHaveAttribute('aria-pressed', 'true')
    assert.equal(accounts[alice].mute, true)
    await page.getByRole('button', { name: 'Mute sound', exact: true }).click()
    await expect(
      page.getByRole('button', { name: 'Mute sound' }),
    ).toHaveAttribute('aria-pressed', 'false')
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await page.getByRole('button', { name: 'Switch to day' }).click()
    await expect(
      page.getByRole('button', { name: 'Switch to night' }),
    ).toBeVisible()
    const dialog = page.getByRole('dialog')
    const button = (name) => page.getByRole('button', { name, exact: true })
    const link = (name) => page.getByRole('link', { name, exact: true })
    await expect(button('12,450 gold. Open shop')).toBeEnabled()
    for (const viewport of [
      { width: 1366, height: 768 },
      { width: 1363, height: 936 },
      { width: 320, height: 568 },
      { width: 1024, height: 768 },
      { width: 1920, height: 900 },
      { width: 390, height: 664 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(viewport)
      const card = await activeCard.boundingBox()
      const next = await activeCard.locator('.lobby-next').boundingBox()
      const playButton = await activeCard.locator('.lobby-button').boundingBox()
      assert(
        next.y + next.height <= playButton.y + 1,
        'Play must stay below the next quest',
      )
      assert(
        playButton.y + playButton.height <= card.y + card.height,
        'Play must fit inside the chapter card',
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
      assert(
        card.y + card.height <= navigation.y,
        'The selected chapter must clear the navigation',
      )
      assert(
        Math.abs(navigation.x) <= 1 &&
          Math.abs(navigation.width - viewport.width) <= 1,
        'Bottom bar must span the entire browser width',
      )
      assert(
        Math.abs(navigation.y + navigation.height - viewport.height) <= 1,
        'Bottom navigation must sit at the browser bottom',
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
    const cloudAnimation = () =>
      page
        .locator('.lobby-sky .skyClouds')
        .evaluate(
          (element) => getComputedStyle(element, '::before').animationName,
        )
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    const characterFrames = page
      .getByRole('img', { name: 'Girl character' })
      .locator('img')
    await expect(characterFrames).toHaveCount(2)
    await expect(characterFrames.last()).toHaveCSS('opacity', '1')
    await expect(characterFrames.last()).toHaveCSS('opacity', '0')
    await expect.poll(cloudAnimation).toBe('clouds-west')
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect(characterFrames.first()).toHaveCSS('opacity', '1')
    await expect(characterFrames.last()).toHaveCSS('opacity', '0')
    await expect(characterFrames.last()).toHaveCSS('animation-name', 'none')
    await expect.poll(cloudAnimation).toBe('none')
    accounts[alice].chapters.push(
      { id: 'chapter-2', title: 'Forces and Motion', totalXp: 80 },
      { id: 'chapter-3', title: 'Ecosystems', totalXp: 50 },
    )
    await page.reload()
    await page.getByRole('button', { name: 'Next chapter' }).click()
    await expect(chapterHeading).toHaveText('Forces and Motion')
    await expect(
      activeCard.getByRole('link', { name: 'View quests' }),
    ).toBeVisible()
    await button('Hero').click()
    await dialog.getByRole('link', { name: /Leaderboard/ }).click()
    await expect(dialog).toHaveAccessibleName('Leaderboard')
    await expect(dialog).toContainText('Forces and Motion')
    await expect(dialog).toContainText('No scores yet')
    await button('Close').click()
    await page.getByRole('button', { name: 'Journey', exact: true }).click()
    await page.getByLabel('Enrollment code', { exact: true }).press('ArrowLeft')
    await expect(chapterHeading).toHaveText('Forces and Motion')
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await page.keyboard.press('ArrowLeft')
    await expect(chapterHeading).toHaveText(chapter.title)
    await page.getByRole('button', { name: 'Previous chapter' }).click()
    await expect(chapterHeading).toHaveText('Ecosystems')
    await page.getByRole('button', { name: 'Select ' + chapter.title }).click()
    await expect(chapterHeading).toHaveText(chapter.title)
    await page
      .getByRole('button', { name: 'Chapter 2, Forces and Motion' })
      .click()
    await expect(chapterHeading).toHaveText('Forces and Motion')
    const scene = await activeCard.locator('.lobby-scene').boundingBox()
    await page.mouse.move(scene.x + 60, scene.y + 60)
    await page.mouse.down()
    await page.mouse.move(scene.x + 170, scene.y + 60, { steps: 6 })
    await page.mouse.up()
    await expect(chapterHeading).toHaveText(chapter.title)
    assert.equal(accounts[alice].chapterId, chapter.id)
    await page.getByRole('button', { name: 'Hero', exact: true }).click()
    await expect(dialog).toContainText('Chapter rank #1')
    await button('Boy').click()
    await expect(button('Boy')).toHaveAttribute('aria-pressed', 'true')
    await page.reload()
    await expect(button('Boy')).toHaveAttribute('aria-pressed', 'true')
    assert.equal(characters[alice], 'boy')
    await button('Close').click()
    await expect(page.getByRole('img', { name: 'Boy character' })).toBeVisible()
    await page.setViewportSize({ width: 390, height: 844 })
    await link('Shop').click()
    await expect(dialog).toHaveAccessibleName('Village shop')
    await button('Buy Healing draught for 80 gold').click()
    await expect(dialog).toContainText('12,370')
    await button('Buy Azure blade for 150 gems').click()
    await expect(button('Azure blade owned')).toBeDisabled()
    await expect(dialog).toContainText('170')
    await link('View inventory').click()
    await expect(dialog).toHaveAccessibleName('Inventory')
    await expect(dialog).toContainText('× 4')
    await button('Equip').click()
    await expect(button('Unequip')).toBeVisible()
    await page.reload()
    await expect(button('Unequip')).toBeVisible()
    assert.equal(accounts[alice].exp, 0)
    assert.equal(accounts[alice].quests[0].attempts, 0)
    await button('Close').click()
    await button('12,370 gold. Open shop').click()
    await expect(button('Azure blade owned')).toBeDisabled()
    await button('Close').click()
    await button('Hero').click()
    await expect(dialog).toContainText('Azure blade')
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
    await page.setViewportSize({ width: 1440, height: 1000 })
    await link('Quests').click()
    await expect(dialog).toHaveAccessibleName('Quests')
    await expect(dialog.locator('.lobby-step')).toHaveCount(3)
    await button('All quests').click()
    await expect(
      dialog.getByRole('button', { name: /States of Matter.*Locked/ }),
    ).toBeDisabled()
    await button('Continue quest').click()
    await expect(button('Start quest')).toBeEnabled()
    await button('Not now').click()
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
    await page.goto('http://127.0.0.1:4174/dashboard')
    await activeCard.getByRole('link', { name: 'Resume quest' }).click()
    await expect(
      page.getByRole('heading', { name: 'Matter question 1' }),
    ).toBeVisible()
    assert.equal(accounts[alice].quests[0].attempts, 1)
    const actor = page.getByRole('img', { name: 'Boy character' })
    await expect(page.locator('.quest-art .lobby-scene')).toHaveAttribute(
      'data-scene',
      'matter',
    )
    await expect(page.locator('.quest-art [data-item="hat"]')).toBeVisible()
    await expect(page.locator('.quest-trail [data-status="now"]')).toHaveText(
      '1',
    )
    for (const viewport of [
      { width: 1440, height: 900 },
      { width: 844, height: 390 },
      { width: 320, height: 568 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(viewport)
      await expect(actor).toBeVisible()
      assert((await actor.boundingBox()).width > 50)
      assert(
        await page
          .locator('.quest-scroll')
          .evaluate((el) => el.scrollWidth <= el.clientWidth),
      )
    }
    await button('Sound effects').click()
    await expect(button('Sound effects')).toHaveAttribute(
      'aria-pressed',
      'false',
    )
    await button('Sound effects').click()
    await expect(button('Sound effects')).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await button('Leave quest').click()
    await expect(dialog).toHaveAccessibleName('Leave this quest?')
    await button('Keep playing').click()
    await expect(button('Heal (4)')).toBeDisabled()
    await page.keyboard.press('1')
    await expect(page.getByRole('status')).toContainText('Not quite.')
    await expect(
      page.getByRole('button', { name: /Next question/ }),
    ).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.locator('.quest-trail [data-status="now"]')).toHaveText(
      '2',
    )
    await button('Heal (4)').click()
    await expect(button('Heal (3)')).toBeDisabled()
    await button('Clue (8)').click()
    await expect(button('Clue (7)')).toBeDisabled()
    await expect(page.getByRole('button', { name: /Solid/ })).toBeDisabled()
    await page.reload()
    await expect(button('Clue (7)')).toBeDisabled()
    await expect(button('Heal (3)')).toBeDisabled()
    await page.keyboard.press('1')
    for (let i = 0; i < 3; i++) {
      await page.getByRole('button', { name: /Liquid/ }).click()
      await expect(page.getByRole('status')).toContainText('Correct!')
      if (i === 1) {
        await expect(button('Heal')).toBeInViewport()
        await button('Heal').click()
      }
      await page
        .getByRole('button', { name: i < 2 ? /Next question/ : /See results/ })
        .click()
    }
    await expect(
      page.getByRole('heading', { name: 'Quest cleared!' }),
    ).toBeVisible()
    await expect(dialog).toContainText('+250 gold')
    await page.getByRole('button', { name: 'Back to quest map' }).click()
    await button('All quests').click()
    await expect(
      page.getByRole('button', { name: /Meet the Matter.*Cleared/ }),
    ).toBeVisible()
    // Restore a timed boss run with the Azure blade's fourth heart.
    accounts[alice].play = {
      sessionId: 'boss-run',
      version: 0,
      title: 'Matter Boss',
      boss: true,
      n: 3,
      i: 0,
      h: 4,
      maxHearts: 4,
      st: 0,
      pu: 'hint',
      sh: false,
      ans: null,
      ok: null,
      hint: false,
      pick: false,
      end: false,
      hit: false,
      deadline: new Date(Date.now() + 180000).toISOString(),
      qs: [
        { t: 'sa', q: 'Name the change from liquid to gas.', a: '', f: '' },
        { t: 'tf', q: 'Ice is a gas.', o: ['True', 'False'], a: -1, f: '' },
      ],
    }
    await page.setViewportSize({ width: 320, height: 568 })
    await page.goto('http://127.0.0.1:4174/play')
    await expect(page.getByRole('img', { name: 'Crystal golem' })).toBeVisible()
    await expect(page.getByLabel('4 hearts left')).toBeVisible()
    await expect(page.getByRole('timer')).toContainText('Time left')
    await button('Switch to night').click()
    await expect(button('Switch to day')).toBeEnabled()
    await button('Use Hint').click()
    await expect(page.getByRole('status')).toContainText('Starts with "E"')
    await page.getByLabel('Your answer').fill('evaporation')
    await button('Check').click()
    await expect(page.getByRole('status')).toContainText('Correct!')
    await page.getByRole('button', { name: /Next question/ }).click()
    await expect(button('Clue (7)')).toBeDisabled()
    await page.getByRole('button', { name: /True/ }).click()
    await expect(page.getByRole('status')).toContainText('Not quite.')
    await expect(page.getByLabel('3 hearts left')).toBeVisible()
    await button('Switch to day').click()
    await expect(button('Switch to night')).toBeEnabled()
    await button('Leave quest').click()
    await dialog.getByRole('button', { name: 'Leave quest' }).click()
    await expect(dialog).toHaveAccessibleName('Quests')
    assert.equal(accounts[alice].play, null)
    await page.setViewportSize({ width: 1440, height: 1000 })
    await page.goto('http://127.0.0.1:4174/inventory')
    await expect(page.getByRole('dialog', { name: 'Inventory' })).toBeVisible()
    await page.getByRole('button', { name: 'Equipped', exact: true }).click()
    await expect(
      page.getByRole('button', { name: 'Equip', exact: true }),
    ).toBeVisible()
    assert.equal(accounts[alice].inventory[0].equipped, false)
    await link('Profile picture settings').click()
    await expect(page).toHaveURL(/\/settings$/)
    await expect(dialog).toHaveAccessibleName('Profile settings')
    await expect(dialog.locator('.boy-portrait')).toBeVisible()
    await expect(page.locator('.lobby-sky')).toBeVisible()
    await expect(page.locator('header.top')).toHaveCount(0)
    await button('Sound effects').click()
    await expect(button('Sound effects')).toHaveAttribute(
      'aria-pressed',
      'false',
    )
    assert.equal(accounts[alice].mute, true)
    await button('Night mode').click()
    await expect(button('Night mode')).toHaveAttribute('aria-pressed', 'true')
    await page.reload()
    await expect(button('Night mode')).toHaveAttribute('aria-pressed', 'true')
    await expect(button('Sound effects')).toHaveAttribute(
      'aria-pressed',
      'false',
    )
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await button('Close').click()
    await expect(page).toHaveURL(/\/dashboard$/)
    accounts[alice].overall = Array.from({ length: 24 }, (_, i) => ({
      id: i === 23 ? alice : 'student-' + i,
      name:
        i === 23
          ? 'Alice'
          : i === 2
            ? 'VeryLongStudentNameWithoutSpaces'
            : 'Student ' + (i + 1),
      score: i === 23 ? 17.5 : i < 2 ? 100 : 100 - i,
      rank: i === 1 ? 1 : i + 1,
      you: i === 23,
    }))
    await page.goto('http://127.0.0.1:4174/leaderboard')
    await expect(dialog).toHaveAccessibleName('Leaderboard')
    await expect(page.locator('.lobby-sky')).toBeVisible()
    await expect(button('This chapter')).toHaveAttribute('aria-pressed', 'true')
    await expect(dialog).toContainText(chapter.title)
    await expect(dialog.getByText('Alice (you)', { exact: true })).toBeVisible()
    await expect(dialog.getByText('7.5 EXP', { exact: true })).toBeVisible()
    await button('Overall').click()
    await expect(button('Overall')).toHaveAttribute('aria-pressed', 'true')
    await expect(dialog).toContainText('Cumulative EXP')
    await expect(dialog.locator('[data-rank="1"]')).toHaveCount(2)
    await expect(dialog.locator('[data-rank="2"]')).toHaveCount(0)
    await page.setViewportSize({ width: 320, height: 568 })
    const rankings = dialog.getByRole('list', { name: 'All chapters rankings' })
    assert(
      await rankings.evaluate(
        (list) =>
          list.scrollWidth <= list.clientWidth &&
          list.scrollHeight > list.clientHeight,
      ),
    )
    const myScore = rankings.locator('li[aria-current="true"]')
    await expect(myScore).not.toBeInViewport()
    await button('Your rank #24').click()
    await expect(myScore).toBeFocused()
    await expect(myScore).toBeInViewport({ ratio: 1 })
    await expect(myScore).toContainText('17.5 EXP')
    await button('This chapter').click()
    await expect(dialog.getByRole('listitem')).toHaveCount(1)
    await expect(dialog).toContainText('7.5 EXP')
    await page.keyboard.press('Escape')
    await expect(page).toHaveURL('http://127.0.0.1:4174/dashboard')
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
    await expect(
      activeCard.getByRole('button', { name: 'Continue' }),
    ).toBeVisible()
    await expect(activeCard).toContainText('1 of 3 quests')
    await page.getByRole('button', { name: 'Settings', exact: true }).click()
    await link('Profile settings').click()
    await expect(dialog).toHaveAccessibleName('Profile settings')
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
      page.getByRole('button', { name: /^Bob, level/ }),
    ).toBeVisible()
    await expect(
      page.getByRole('button', { name: 'Play', exact: true }),
    ).toHaveCount(0)
    await expect(
      page.getByRole('heading', { name: 'Start your journey' }),
    ).toBeVisible()
    // Student home stays distinct from the quest map, including after refresh.
    await page.reload()
    await expect(
      page.getByRole('button', { name: /^Bob, level/ }),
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
    await page.goto('http://127.0.0.1:4174/login?next=/leaderboard')
    await expect(page).toHaveURL('http://127.0.0.1:4174/leaderboard')
    await expect(dialog).toContainText('Join a chapter to see its leaderboard.')
    await expect(dialog.getByLabel('Enrollment code')).toBeVisible()
    await expect(dialog).not.toContainText('Alice')
    await button('Close').click()
    await page.goto('http://127.0.0.1:4174/login?next=/quests')
    await expect(page).toHaveURL('http://127.0.0.1:4174/quests')
    await page.goto('http://127.0.0.1:4174/dashboard')
    await page
      .getByRole('navigation', { name: 'Main', exact: true })
      .getByRole('link', { name: 'Quests', exact: true })
      .click()
    await expect(page).toHaveURL('http://127.0.0.1:4174/quests')
    await expect(dialog).toContainText('Join a chapter')
    await button('Back to chapters').click()
    await expect(button('0 gold. Open shop')).toBeVisible()
    await button('0 gems. Open shop').click()
    await expect(button('Buy Azure blade for 150 gems')).toBeDisabled()
    await button('Close').click()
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
      page.getByRole('heading', { name: 'Students', exact: true }),
    ).toBeVisible()
    await checkTeacherDashboard(page)
    assert.equal(accounts[bob].theme, 'light')
    assert.equal(accounts[bob].mute, true)
    assert.equal(errors.length, 0, errors.join('\n'))
    console.log(
      'Verified character setup, dashboard enrollment, play, refresh, rewards, inventory, settings, mobile layout, account switch and Quest Master tools.',
    )
    await context.close()
  } finally {
    await browser?.close()
    await server.close()
  }
})

async function checkTeacherDashboard(page) {
  const button = (name) => page.getByRole('button', { name, exact: true })
  const link = (name) => page.getByRole('link', { name, exact: true })
  const main = page.getByRole('main')
  const checkLayout = async () => {
    for (const viewport of [
      { width: 1366, height: 768 },
      { width: 768, height: 1024 },
      { width: 844, height: 390 },
      { width: 320, height: 568 },
    ]) {
      await page.setViewportSize(viewport)
      for (const selector of ['.master-scroll', '.lobby-nav']) {
        assert(
          await page
            .locator(selector)
            .evaluate((el) => el.scrollWidth <= el.clientWidth),
          selector + ' overflow at ' + viewport.width,
        )
      }
    }
  }

  await expect(link('Admin')).toHaveCount(0)
  await expect(link('Students')).toHaveAttribute('aria-current', 'page')
  const rows = main.getByRole('table').locator('tbody tr')
  await expect(rows).toHaveCount(3)
  await expect(rows.first()).toContainText('Test account')
  await expect(rows.nth(1)).toContainText('Not started')
  await expect(rows.last()).toContainText('2 of 2')
  await checkLayout()
  await button('Review support list').click()
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText('Classmate A')
  await expect(rows.first()).toContainText('0%')
  await button('Show all students').click()
  await expect(rows).toHaveCount(3)
  const picker = main.getByRole('combobox', { name: 'Chapter', exact: true })
  await picker.selectOption('chapter-2')
  await expect(main).toContainText('No students have joined')
  await picker.selectOption('chapter-1')
  await expect(rows).toHaveCount(3)
  await button('Switch to day').click()
  await expect(button('Switch to night')).toBeEnabled()

  await link('Chapter access').click()
  await expect(main.getByText('Not published yet')).toBeVisible()
  const showCode = button('Show enrollment code')
  await expect(showCode).toHaveCount(1)
  await showCode.click()
  await expect(main.getByRole('alert')).toHaveText('Could not get code.')
  await expect(showCode).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(main.getByLabel('Enrollment code')).toHaveText('SCIQ123456')
  await checkLayout()
  await expect(button('Hide enrollment code')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(main.getByText('SCIQ123456')).toHaveCount(0)

  await button('+ New chapter').click()
  await page.getByLabel('Campaign title').fill('Grade 8')
  await page.getByLabel('Chapter title').fill('Gravity and motion')
  await button('Create and publish chapter').click()
  await expect(
    main.getByRole('heading', { name: 'Gravity and motion' }),
  ).toBeVisible()
  await link('Create quest').click()
  await expect(picker.locator('option:checked')).toContainText(
    'Gravity and motion',
  )
  await button('Publish quest').click()
  await expect(main.getByRole('alert')).toContainText('at least 3 characters')
  const title = page.getByLabel('Quest title')
  await expect(title).toBeFocused()
  await title.fill('Gravity')
  page.once('dialog', (dialog) => dialog.dismiss())
  await link('Students').click()
  await expect(title).toHaveValue('Gravity')
  await button('Publish quest').click()
  await expect(main.getByRole('alert')).toContainText('needs a prompt')
  await page
    .getByLabel('Prompt')
    .fill('Which force pulls objects towards Earth?')
  await page.getByLabel('Choice 1', { exact: true }).fill('Gravity')
  await page.getByLabel('Choice 2', { exact: true }).fill('Friction')
  await page.getByLabel('Mark choice 1 correct').check()
  await button('+ Add question').click()
  await button('Remove question 2').click()
  await button('Hard').click()
  await page.getByLabel('Attempts').fill('2')
  await page.getByLabel('Time limit').selectOption('10 minutes')
  await page.getByLabel('Show feedback after each answer').uncheck()
  for (const npc of ['Slime', 'Golem', 'Wisp']) {
    await button(npc).click()
    await expect(button(npc)).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByAltText(npc + ' preview')).toBeVisible()
  }
  await checkLayout()
  await button('Save draft').click()
  await expect(button('Edit Gravity')).toBeVisible()
  await page.reload()
  await button('Edit Gravity').click()
  await expect(title).toHaveValue('Gravity')
  await expect(page.getByLabel('Choice 1', { exact: true })).toHaveValue(
    'Gravity',
  )
  await button('Publish quest').click()
  await expect(main.getByRole('listitem')).toContainText('Gravity')
  await expect(button('Edit Gravity')).toHaveCount(0)
  await expect(title).toHaveValue('')
  await picker.selectOption('chapter-2')
  await expect(button('Publish quest')).toBeDisabled()
  await link('Settings').click()
  await expect(main).toContainText('bob@aup.edu.ph')
  await expect(main).toContainText('Quest Master')
  await checkLayout()
  await page
    .locator('input[type=file]')
    .setInputFiles('public/landing/student.webp')
  await expect(
    page.getByRole('dialog', { name: 'Crop profile picture' }),
  ).toBeVisible()
  await button('Cancel').click()
  await main.getByRole('button', { name: 'Sound effects' }).click()
  await link('Students').click()
  await expect(link('Students')).toHaveAttribute('aria-current', 'page')
  await expect(
    page.getByRole('banner').getByRole('button', { name: 'Sound effects' }),
  ).toHaveAttribute('aria-pressed', 'false')
  await link('Profile picture settings').click()
  await expect(page).toHaveURL(/class\/settings$/)
  await main.getByRole('button', { name: 'Log out' }).click()
  await expect(page).toHaveURL('http://127.0.0.1:4174/')
}

test('Quest Master demo adds quests before the boss and respects the chapter limit', async () => {
  process.env.VITE_SUPABASE_URL = ''
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY = ''
  const server = await createServer({
    server: { host: '127.0.0.1', port: 4174, strictPort: true },
  })
  let browser
  try {
    await server.listen()
    browser = await launchBrowser()
    const page = await browser.newPage({ reducedMotion: 'reduce' })
    await page.addInitScript(() =>
      localStorage.setItem(
        'sciq',
        JSON.stringify({
          role: 'master',
          email: 'teacher@aup.edu.ph',
          name: 'Demo',
        }),
      ),
    )
    await page.goto('http://127.0.0.1:4174/class/new')
    await page.getByLabel('Quest type').selectOption('Short answer')
    await page.getByRole('button', { name: 'Medium' }).click()
    const title = page.getByLabel('Quest title')
    const add = page.getByRole('button', { name: 'Add quest' })
    for (let i = 3; i <= 10; i++) {
      await title.fill('Test quest ' + i)
      await add.click()
      await expect(title).toHaveValue('')
    }
    const quests = page.getByRole('listitem')
    await expect(quests).toHaveCount(11)
    await expect(quests.nth(9)).toContainText('Test quest 10')
    await expect(quests.nth(9)).toContainText('Short answer · Medium')
    await expect(quests.last()).toContainText('Boss')
    await title.fill('Extra quest')
    await add.click()
    await expect(
      page.getByText('Chapter 1 already has 10 quests.'),
    ).toBeVisible()
    await expect(quests).toHaveCount(11)
    await page.getByRole('link', { name: 'Chapter access' }).click()
    await expect(
      page.getByText(/Sign in with a Quest Master account/),
    ).toBeVisible()
  } finally {
    await browser?.close()
    await server.close()
  }
})
