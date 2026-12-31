import { test } from 'node:test'
import { expect } from '@playwright/test'
import { createServer } from 'vite'
import { launchBrowser } from './launch-browser.mjs'

test('landing page works on a phone and desktop', async (t) => {
  const server = await createServer({
    server: { host: '127.0.0.1', port: 4190 },
  })
  t.after(() => server.close())
  await server.listen()
  const browser = await launchBrowser()
  t.after(() => browser.close())

  for (const width of [390, 1280]) {
    await t.test(width + 'px', async () => {
      const page = await browser.newPage({
        viewport: { width, height: 850 },
        reducedMotion: 'reduce',
      })
      await page.route('https://fonts.googleapis.com/**', (route) =>
        route.abort(),
      )
      await page.goto(server.resolvedUrls.local[0])
      await expect(page.locator('vite-error-overlay')).toHaveCount(0)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      // A fallback font can render a visible heading even when the font file is missing.
      for (const [family, weights] of [
        ['Pixelify Sans', [500, 700]],
        ['Nunito Sans', [400, 600, 800]],
      ]) {
        for (const weight of weights) {
          const font = `${weight} 16px "${family}"`
          const loadedWeights = await page.evaluate(async (font) => {
            const faces = await document.fonts.load(font, 'Sci-Q')
            return faces.map((face) => face.weight)
          }, font)
          expect(loadedWeights, font).toContain(String(weight))
        }
      }
      await expect(
        page.getByRole('link', { name: 'Start your Quest' }),
      ).toHaveAttribute('href', '/login?role=student&mode=signup')
      const battle = page.locator('#try')
      const choose = (name) => battle.getByRole('button', { name }).click()
      await choose('Solid')
      await expect(
        battle.getByRole('img', { name: '1 of 2 hearts remaining' }),
      ).toBeVisible()
      await choose('Liquid')
      await choose('Zap')
      await expect(battle.getByRole('status')).toContainText(
        'golem was defeated',
      )
      await choose('Try again')
      await choose('Gas')
      await choose('Solid')
      await expect(battle.getByRole('status')).toContainText('Out of hearts')
      await choose('Try again')
      const guide = page.locator('#feat')
      const traveler = guide.locator('.traveler')
      const base = await traveler.locator('img').first().getAttribute('src')
      expect(base).toMatch(/boy-idle\.png/)
      await guide.getByRole('button', { name: 'Quest types' }).click()
      await guide.getByRole('button', { name: 'Short answer' }).click()
      await guide.getByText('Show sample answer').click()
      await expect(guide.getByText(/Vaporization/)).toBeVisible()
      await guide.getByRole('button', { name: 'Rewards', exact: true }).click()
      await expect(traveler).not.toHaveClass(/running/)
      const selected = guide.getByRole('img', { name: 'Selected look' })
      for (const [index, name] of [
        'Red cap',
        'Lab goggles',
        'Gold cape',
      ].entries()) {
        const button = guide.getByRole('button', { name: new RegExp(name) })
        await button.click()
        await expect(button).toHaveAttribute('aria-pressed', 'true')
        await expect(guide.getByText(name, { exact: true })).toBeVisible()
        for (const preview of [
          traveler.locator('.explorer'),
          button,
          selected,
        ]) {
          const layers = preview.locator('img')
          await expect(layers.first()).toHaveAttribute('src', base)
          await expect(layers.first()).toHaveAttribute('draggable', 'false')
          await expect(layers).toHaveCount(index + 2)
          await expect(layers.last()).toHaveJSProperty('complete', true)
          expect(
            await layers.last().evaluate((img) => img.naturalWidth),
          ).toBeGreaterThan(0)
        }
      }
      await guide.getByText('View as list').click()
      await expect(guide.getByRole('article')).toHaveCount(5)
      await expect(selected.locator('img').first()).toHaveAttribute('src', base)
      await page.getByRole('navigation').getByText('For Teachers').click()
      await expect(
        guide.getByRole('link', { name: 'Create teacher account' }),
      ).toHaveAttribute('href', '/login?role=master&mode=signup')
      await guide
        .getByRole('button', { name: /Everything a chapter needs/ })
        .click()
      await expect(guide.getByRole('article')).toHaveCount(0)
      await page.getByRole('navigation').getByText('Features').click()
      await expect(
        guide.getByText('Quests and a map', { exact: true }),
      ).toBeVisible()
      await page.locator('#faq summary').first().click()
      await expect(page.locator('#faq details p').first()).toBeVisible()

      const clouds = page.locator('.questSky .skyClouds, #faq .skyClouds')
      const breeze = page.locator('.questSky .canopyBreeze')
      await expect(clouds).toHaveCount(2)
      await expect(breeze).toBeHidden()
      for (const layer of await clouds.all()) {
        // This legacy URL can still serve a cached sky with stationary clouds.
        expect(
          await layer.evaluate(
            (el) => getComputedStyle(el.parentElement).backgroundImage,
          ),
        ).not.toContain('/landing/sky.svg')
        expect(
          await layer.evaluate(
            (el) => el.getAnimations({ subtree: true }).length,
          ),
        ).toBe(0)
      }
      await page.emulateMedia({ reducedMotion: 'no-preference' })
      for (const layer of await clouds.all()) {
        const drift = await layer.evaluate((el) => {
          const [animation] = el.getAnimations({ subtree: true })
          animation.pause()
          const position = (time) => {
            animation.currentTime = time
            return new DOMMatrix(getComputedStyle(el, '::before').transform)
          }
          const start = position(0)
          const later = position(10000)
          const tileWidth =
            parseFloat(getComputedStyle(el, '::before').width) / 2
          return {
            x: (later.m41 - start.m41) / tileWidth,
            y: later.m42 - start.m42,
          }
        })
        // The original cloud tile took 180 seconds to cross. Move 15% faster.
        expect(drift.x).toBeCloseTo((-10 * 1.15) / 180, 5)
        expect(drift.y).toBe(0)
      }
      await expect(breeze).toBeVisible()
      // Measure in one frame, even if the page is still scrolling to the FAQ.
      const bounds = await breeze.evaluate((el) => {
        const band = el.getBoundingClientRect()
        const hero = el.closest('.questSky')
        return {
          top: band.top,
          bottom: band.bottom,
          gradeBottom: hero.querySelector('strong').getBoundingClientRect()
            .bottom,
          heroBottom: hero.getBoundingClientRect().bottom,
        }
      })
      expect(bounds.top).toBeCloseTo(bounds.gradeBottom, 1)
      expect(bounds.bottom).toBeLessThan(bounds.heroBottom)
      const gusts = breeze.locator('svg')
      await expect(gusts).toHaveCount(2)
      for (const gust of await gusts.all()) {
        // Seek the rendered strokes and leaf together, independent of frame rate.
        const frames = await gust.evaluate((svg) => {
          const crest = svg.querySelector('.windCrest')
          const leaf = svg.querySelector('image')
          const [draw] = crest.getAnimations()
          const { duration, delay } = draw.effect.getTiming()
          const animations = svg.getAnimations({ subtree: true })
          for (const animation of animations) animation.pause()
          return [0, 0.1, 0.25, 0.4, 0.7, 1.1].map((phase) => {
            for (const animation of animations) {
              animation.currentTime = delay + duration * (1 + phase)
            }
            const style = getComputedStyle(crest)
            return {
              opacity: Number(style.opacity),
              offset: parseFloat(style.strokeDashoffset),
              x: leaf.getBoundingClientRect().x,
            }
          })
        })
        const [start, early, curl, late, faded, repeat] = frames
        expect(start.opacity).toBe(0)
        expect(curl.opacity).toBe(1)
        expect(faded.opacity).toBe(0)
        // The trail draws progressively while the leaf travels west.
        expect(early.offset).toBeGreaterThan(curl.offset)
        expect(curl.offset).toBeGreaterThan(late.offset)
        expect(early.x).toBeGreaterThan(curl.x)
        expect(curl.x).toBeGreaterThan(late.x)
        expect(repeat).toEqual(early)
      }
      await page.close()
    })
  }

  await t.test(
    'the explorer runs along the paths and follows the latest tab',
    async () => {
      const page = await browser.newPage({ reducedMotion: 'no-preference' })
      await page.route('https://fonts.googleapis.com/**', (route) =>
        route.abort(),
      )
      await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') })
      await page.goto(server.resolvedUrls.local[0])
      const map = page.locator('.questMap')
      const traveler = map.locator('.traveler')
      const sprite = traveler.locator('.runSprite')
      const frame = () => sprite.evaluate((el) => [el.style.left, el.style.top])
      const select = (name) =>
        map.getByRole('button', { name, exact: true }).click()
      const position = () =>
        traveler.evaluate((el) => [el.style.left, el.style.top])
      await expect(traveler).toBeVisible()
      await sprite.evaluate((img) => img.decode())
      await page.clock.pauseAt(new Date('2026-01-01T00:01:00Z'))
      await select('Rewards')
      await page.clock.runFor(160)
      await expect(sprite).toBeVisible()
      expect(await frame()).toEqual(['-100%', '-1100%']) // Running right
      // At 35% of the map width per second, the first 144ms cover 5.04%.
      expect(parseFloat((await position())[0])).toBeCloseTo(29.04)
      await page.clock.runFor(240)
      expect(await frame()).toEqual(['-400%', '-900%']) // Turning up
      const midway = await position()
      await select('Quest types')
      expect(await position()).toEqual(midway)
      await page.clock.runFor(1500)
      await expect(traveler).not.toHaveClass(/running/)
      expect(await position()).toEqual(['20.5%', '40%'])
      await select('Rewards')
      await page.clock.runFor(800)
      await expect(sprite).toBeVisible()
      await page.clock.runFor(200)
      await expect(sprite).toBeHidden()
      await expect(traveler.locator('.explorer .hat')).toBeVisible()
      expect(await position()).toEqual(['45%', '46%'])
      await page.close()
    },
  )
})
