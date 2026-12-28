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
      await guide.getByRole('button', { name: 'Quest types' }).click()
      await guide.getByRole('button', { name: 'Short answer' }).click()
      await guide.getByText('Show sample answer').click()
      await expect(guide.getByText(/Vaporization/)).toBeVisible()
      await guide.getByText('View as list').click()
      await expect(guide.getByRole('article')).toHaveCount(5)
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
      await page.close()
    })
  }
})
