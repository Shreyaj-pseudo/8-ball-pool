import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { createMatch } from '../src/simulation.js'
import { step } from '../src/physics.js'
import { testShot } from '../src/shots.js'

const server = await createServer({ server: { host: '127.0.0.1', port: 0 } })
await server.listen()
let browser
try {
  browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
  const page = await browser.newPage()
  page.on('pageerror', error => console.error(error))
  await page.goto(server.resolvedUrls.local[0])
  await page.waitForFunction(() => window.initialMatch, null, { timeout: 10000 })
  assert.deepEqual(await page.evaluate(() => window.initialMatch), createMatch(42))
  await page.fill('#seed', '0')
  await page.click('form button')
  await page.waitForFunction(() => window.initialMatch?.seed === 0)
  await page.reload()
  await page.waitForFunction(() => window.initialMatch?.seed === 0)
  assert.deepEqual(await page.evaluate(() => window.initialMatch), createMatch(0))
  await page.screenshot({ path: 'dist/Standing.png' })
  for (const view of ['Overhead', 'Rack']) {
    await page.getByRole('button', { name: view, exact: true }).click()
    await page.screenshot({ path: 'dist/' + view + '.png' })
  }
  await page.click('#shoot')
  await page.waitForFunction(() => window.lastShot, null, { timeout: 25000 })
  const expected = testShot(0, 'Break')
  while (expected.restTicks !== 12) step(expected)
  const actual = await page.evaluate(() => window.lastShot)
  for (const [i, ball] of actual.balls.entries()) {
    for (const key of ['position', 'orientation']) {
      for (const [j, value] of ball[key].entries()) {
        assert.ok(Math.abs(value - expected.balls[i][key][j]) < 1e-9)
      }
      ball[key] = expected.balls[i][key]
    }
  }
  assert.deepEqual(actual, expected)
  await page.click('#reset')
  assert.equal(await page.textContent('#turn'), 'Ethan to break')
  console.log('Browser and Node match for both seeds and the settled break. Reset passed.')
} finally {
  await browser?.close()
  await server.close()
}
