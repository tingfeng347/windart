import assert from 'node:assert/strict'

const choice = (value) => '#demo-menu [data-theme-choice="' + value + '"]'
const quick = '[data-action="toggleTheme"]'
const palette = (p, value, mode = value) =>
  p.waitForSelector('html[data-theme="' + value + '"][data-theme-mode="' + mode + '"]')

export async function appearance({ openPage, openMenu, frame, url }) {
  const p = await openPage(
    { colorScheme: 'light', viewport: { width: 390, height: 844 }, hasTouch: true },
    true,
  )
  const preview = '#gallery [data-project="pollen"] img'
  await p.goto(url + '?gallery=new&lang=zh')
  await p.waitForSelector('#gallery[open]')
  assert.equal(await p.title(), '互动作品集')
  const github = p.getByRole('link', { name: /GitHub.*WindArt|WindArt.*GitHub/ })
  assert(await github.isVisible())
  assert.equal(await github.getAttribute('href'), 'https://github.com/tingfeng347/windart')
  assert.equal(await github.getAttribute('target'), '_blank')
  assert.match(await github.getAttribute('rel'), /\bnoopener\b/)
  await palette(p, 'light', 'system')
  const paper = await p.locator('#gallery').evaluate((el) => getComputedStyle(el).backgroundColor)
  await p.emulateMedia({ colorScheme: 'dark' })
  await palette(p, 'dark', 'system')
  assert.notEqual(await p.locator('#gallery').evaluate((el) => getComputedStyle(el).backgroundColor), paper)
  assert.match(await p.getAttribute(preview, 'src'), /zh\.dark\.webp$/)
  await p.locator('#gallery ' + quick).tap()
  await palette(p, 'light')
  await p.emulateMedia({ colorScheme: 'light' })
  await p.emulateMedia({ colorScheme: 'dark' })
  await frame(p)
  await palette(p, 'light')
  await p.reload()
  await p.waitForSelector('#gallery[open]')
  await palette(p, 'light')
  await p.click('[data-show=language]')
  assert.equal(await p.title(), 'Playground')
  assert.match(await github.getAttribute('aria-label'), /Star WindArt on GitHub/)
  assert.equal(await p.getAttribute('#gallery ' + quick, 'aria-label'), 'Switch to dark mode')
  await p.click('[data-mode=play]')
  await p.click('#gallery ' + quick)
  await palette(p, 'dark')
  assert.equal(await p.locator('[data-project]:visible').count(), 3)
  assert.match(await p.getAttribute(preview, 'src'), /en\.dark\.webp$/)
  await p.click('[data-project=arcade]')
  await p.waitForSelector('#arcade[data-renderer]')
  assert.equal(await p.title(), 'Pocket Arcade')
  await p.setViewportSize({ width: 320, height: 568 })
  await p.locator('#home ' + quick).tap()
  await palette(p, 'light')
  await openMenu(p)
  assert.equal(await p.getAttribute(choice('light'), 'aria-pressed'), 'true')
  await p.locator(choice('dark')).tap()
  await palette(p, 'dark')
  for (const [width, height] of [
    [500, 330],
    [568, 320],
    [320, 568],
  ]) {
    await p.setViewportSize({ width, height })
    await frame(p)
    assert(
      await p
        .locator('#demo-menu')
        .evaluate((el) => el.scrollWidth <= el.clientWidth + 1 && el.scrollHeight <= el.clientHeight + 1),
      'Menu should fit ' + width + ' × ' + height,
    )
  }
  assert.equal(await p.getAttribute(choice('dark'), 'aria-pressed'), 'true')
  assert(await p.isVisible('#demo-menu[open]'))
  await p.locator(choice('system')).tap()
  await palette(p, 'dark', 'system')
  await p.emulateMedia({ colorScheme: 'light' })
  await palette(p, 'light', 'system')
  assert.equal(await p.getAttribute(choice('system'), 'aria-pressed'), 'true')
  await p.click('[data-tab="5"]')
  await p.waitForSelector('.far-page')
  await p.emulateMedia({ colorScheme: 'dark' })
  await p.waitForSelector('.post.moonlit')
  await p.locator('.far-art').press('ArrowRight')
  const draft = () => p.evaluate(() => localStorage.getItem('pocket.post.draft'))
  const saved = await draft()
  assert(JSON.parse(saved).world.night)
  await p.emulateMedia({ colorScheme: 'light' })
  await palette(p, 'light', 'system')
  assert(await p.isVisible('.post.moonlit'))
  assert.equal(await draft(), saved)
  // Another tab changes the device preference without refreshing this editor.
  const peer = await p.context().newPage()
  await peer.goto(url + '?gallery=new')
  await peer.click('#gallery ' + quick)
  await palette(p, 'dark')
  assert.equal(await draft(), saved)
  await p.context().close()
  console.log('Themes, system changes, bilingual covers, cross-tab preferences and authored lighting passed')
}
