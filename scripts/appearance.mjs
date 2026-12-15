import assert from 'node:assert/strict'

const choice = (value) => '#demo-menu [data-theme-choice="' + value + '"]'
const quick = '[data-action="toggleTheme"]'
const swatch = (value) => '#arcade [data-palette-choice="' + value + '"]'
const palette = (p, value, mode = value) =>
  p.waitForSelector('html[data-theme="' + value + '"][data-theme-mode="' + mode + '"]')

// Hold the application scripts so even a single frame of the HTML shell is observable.
async function firstPaint({ openPage, frame, url }) {
  const p = await openPage({ colorScheme: 'dark' })
  const tint = () => p.getAttribute('meta[name=theme-color]', 'content')
  const paper = (selector) => p.locator(selector).evaluate((el) => getComputedStyle(el).backgroundColor)
  await p.goto(url)
  await p.waitForSelector('#gallery[open]')
  for (const demo of ['', 'pollen']) {
    if (demo) await p.emulateMedia({ colorScheme: 'light' })
    await palette(p, demo ? 'light' : 'dark', 'system')
    const background = await paper('#gallery')
    const color = await tint()
    const gate = Promise.withResolvers()
    await p.route('**/*.js', async (route) => {
      await gate.promise
      await route.continue()
    })
    try {
      if (demo) await p.goto(url + '?demo=' + demo, { waitUntil: 'commit' })
      else await p.reload({ waitUntil: 'commit' })
      await p.waitForSelector('#gallery', { state: 'attached' })
      await frame(p)
      assert(await p.locator('#arcade').isHidden(), 'Pocket Arcade flashed before startup')
      assert.equal(await paper('html'), background)
      assert.equal(await tint(), color)
    } finally {
      gate.resolve()
    }
    await p.waitForSelector(demo ? '#shop .studio' : '#gallery[open]')
    await p.unroute('**/*.js')
    assert(await p.locator('#arcade').isHidden())
    assert.equal(await tint(), color)
  }
  await p.close()
}

// Exercise normal motion as the rest of the suite uses reduced motion.
// Test work submitted, not a wall-clock limit that varies between GPUs.
export async function arcadeStartup({ openPage, url }) {
  const p = await openPage({ reducedMotion: 'no-preference', viewport: { width: 1280, height: 800 } })
  const hardware = []
  p.on('request', (r) => {
    if (r.url().includes('/hardware/')) hardware.push(new URL(r.url()).pathname)
  })
  await p.addInitScript(() => {
    const context = HTMLCanvasElement.prototype.getContext
    window.cartridges = 0
    HTMLCanvasElement.prototype.getContext = function (...args) {
      if (this.id === 'game') window.cartridges++
      return context.apply(this, args)
    }
    window.scans = []
    window.atlases = []
    const gl = window.WebGL2RenderingContext?.prototype
    if (!gl) return
    const upload = gl.texImage2D
    gl.texImage2D = function (...args) {
      if (this.canvas.id === 'model') {
        const image = args.at(-1)
        window.atlases.push([image.width, image.height])
      }
      return upload.apply(this, args)
    }
    const uniform = gl.uniform1f
    gl.uniform1f = function (slot, value) {
      if (this.canvas.id === 'model') window.scans.push(value)
      return uniform.call(this, slot, value)
    }
  })
  await p.goto(url)
  await p.waitForSelector('#gallery[open]')
  assert.deepEqual(hardware, [], 'Gallery should not load the arcade model')
  assert.equal(await p.evaluate(() => window.cartridges), 0, 'Gallery initialized a hidden cartridge')
  assert.equal(await p.locator('#library canvas').count(), 0)
  await p.click('[data-project=arcade]')
  const arcade = await p.waitForSelector('#arcade[data-renderer]')
  if (hardware.includes('/hardware/engineering.bin')) {
    assert.equal(await arcade.getAttribute('data-renderer'), 'webgl2')
    await p.waitForFunction(() => window.scans.includes(1))
    const scans = await p.evaluate(() => window.scans)
    assert(scans[0] > 0, 'The first CAD pass must not be fully discarded by the scan')
    assert.deepEqual(await p.evaluate(() => window.atlases), [[4096, 4096]])
    assert.deepEqual(hardware.sort(), ['/hardware/engineering.bin', '/hardware/engraving.webp'])
    assert.deepEqual(await p.locator('#model').evaluate((c) => [c.width, c.height]), [2112, 1320])
  }
  await p.close()
}

// Inspect the composited screen. A CSS filter or cover can change what the
// player sees even when the source canvas still has exactly the same pixels.
export async function arcadeScreens({ openPage, menuAction, frame, url }) {
  const p = await openPage({ colorScheme: 'light', viewport: { width: 1440, height: 900 } })
  await p.addInitScript(() => {
    // Keep drawing with reduced motion, but don't advance the game clock.
    const request = window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame = (callback) => request(() => callback(100))
  })
  await p.goto(url + '?game=mossbound')
  await p.waitForSelector('#arcade[data-renderer] #game')
  await p.evaluate(() => document.fonts.ready)
  async function screen() {
    await frame(p)
    const canvas = p.locator('#game:visible, .lib-lcd canvas:visible')
    const { x, y, width, height } = await canvas.boundingBox()
    // Stay inside the slanted LCD and exclude the coloured bezel.
    return p.screenshot({
      clip: {
        x: Math.ceil(x + width * 0.06),
        y: Math.ceil(y + height * 0.18),
        width: Math.floor(width * 0.88),
        height: Math.floor(height * 0.64),
      },
    })
  }
  for (const pose of ['exploded', 'assembled']) {
    if (pose === 'assembled') await p.click('#home [data-action=pack]')
    const original = await screen()
    await p.click('#home ' + quick)
    assert(original.equals(await screen()), pose + ' LCD changed with the theme')
    await p.click(swatch('blueprint'))
    assert(original.equals(await screen()), pose + ' LCD changed with the palette')
    await p.click(swatch('print'))
  }
  for (const [control, view, next] of [
    ['.selection', 'library', 'blueprint'],
    ['.lib-play', 'game', 'print'],
  ]) {
    await p.click(control)
    const original = await screen()
    await menuAction(p, '[data-palette-choice=' + next + ']')
    assert.equal(await p.getAttribute('#arcade', 'data-palette'), next)
    assert(original.equals(await screen()), view + ' LCD changed with the palette')
  }
  await p.close()
  console.log('LCD colours preserved on exploded and assembled consoles, library and gameplay')
}

export async function appearance({ openPage, openMenu, frame, url }) {
  await firstPaint({ openPage, frame, url })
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
  assert.equal(await p.getAttribute(preview, 'src'), null, 'Hidden previews should wait for their filter')
  assert.match(await p.getAttribute('[data-project=palmline] img', 'src'), /zh\.dark\.webp$/)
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
  assert.equal(await p.locator('[data-project]:visible').count(), 4)
  assert.equal(await p.getAttribute(preview, 'src'), null)
  await p.click('[data-mode=all]')
  await p.locator(preview).scrollIntoViewIfNeeded()
  await p.waitForFunction((selector) => document.querySelector(selector).naturalWidth > 0, preview)
  assert.match(await p.getAttribute(preview, 'src'), /en\.dark\.webp$/)
  await p.click('[data-mode=play]')
  await p.click('[data-project=arcade]')
  await p.waitForSelector('#arcade[data-renderer]')
  assert.equal(await p.title(), 'Pocket Arcade')
  assert.equal(await p.getAttribute('#arcade', 'data-palette'), 'print')
  assert.equal(await p.getAttribute(swatch('print'), 'aria-pressed'), 'true')
  assert.match(await p.getAttribute(swatch('print'), 'aria-label'), /Black & gold/)
  await p.setViewportSize({ width: 320, height: 568 })
  await p.locator('#home ' + quick).tap()
  await palette(p, 'light')
  assert.match(await p.getAttribute(swatch('print'), 'aria-label'), /Vermilion/)
  const ink = () => p.locator('#arcade').evaluate((el) => getComputedStyle(el).color)
  const warm = await ink()
  await p.tap(swatch('blueprint'))
  assert.notEqual(await ink(), warm)
  await palette(p, 'light')
  await p.reload()
  await p.waitForSelector('#arcade[data-renderer][data-palette=blueprint]')
  assert.equal(await p.getAttribute(swatch('blueprint'), 'aria-pressed'), 'true')
  await p.tap('.part[data-part="1"]')
  await p.tap('#detail [data-action=spread]')
  await p.tap(swatch('print'))
  assert.equal(await ink(), warm)
  assert.equal(await p.innerText('#detail strong'), 'Circuit board')
  assert.equal(await p.innerText('#detail [data-action=spread]'), 'Join')
  await p.tap('#detail [data-action=closePart]')
  await openMenu(p)
  const menu = p.locator('#demo-menu')
  assert.equal(await menu.locator('a').count(), 0, 'No Pocket Arcade source link')
  assert.equal(await menu.locator('.tabs [data-tab]').count(), 14)
  assert.equal(await menu.locator('.menu-cover [aria-current]').getAttribute('data-tab'), '0')
  assert.equal(await menu.locator('#actions button:visible').count(), 4)
  await p.keyboard.press('ArrowDown')
  await p.keyboard.press('ArrowDown')
  assert.equal(await p.getAttribute(':focus', 'data-tab'), '3', 'Arrows follow the two-column grid')
  await p.keyboard.press('Home')
  assert.equal(await p.getAttribute(':focus', 'data-tab'), '0')
  assert.equal(await p.getAttribute(choice('light'), 'aria-pressed'), 'true')
  await p.locator(choice('dark')).tap()
  await palette(p, 'dark')
  for (const [width, height] of [
    [500, 330],
    [568, 320],
    [844, 390],
    [1024, 720],
    [390, 844],
    [320, 568],
  ]) {
    await p.setViewportSize({ width, height })
    await frame(p)
    assert(
      await menu.evaluate((el) => {
        if (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1) return false
        return [...el.querySelectorAll('button')].every((button) => {
          if (!button.offsetWidth) return true
          const r = button.getBoundingClientRect()
          return button.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))
        })
      }),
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
  await openMenu(p)
  assert.equal(await menu.locator('.menu-cover [aria-current] .menu-name').innerText(), 'Faraway Post')
  assert.equal(await menu.locator('#actions').isVisible(), false)
  assert.equal(await menu.locator('.tabs [data-tab="0"]').count(), 1)
  await p.keyboard.press('Escape')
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
  await peer.click('#gallery [data-show=close]')
  await peer.click(swatch('blueprint'))
  await p.waitForSelector('#arcade[data-palette=blueprint]', { state: 'attached' })
  await palette(p, 'dark')
  assert.equal(await draft(), saved)
  await p.context().close()
  console.log('First paint, themes, Arcade palettes, bilingual covers, cross-tab preferences and authored lighting passed')
}
