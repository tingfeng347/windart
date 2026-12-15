import assert from 'node:assert/strict'
import { once } from 'node:events'
import { chromium, webkit } from 'playwright-core'
import { games } from '../src/games.js'
import { createArcadeServer } from './serve.mjs'
import { studios, artworks } from './studios.mjs'
import { appearance, arcadeScreens, arcadeStartup } from './appearance.mjs'
import { scenes } from './scenes.mjs'

// This test never binds the development machine's LAN interface or needs
// another device. The production server issues a single-use loopback link.
const server = await createArcadeServer({ address: () => '127.0.0.1' })
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const url = 'http://127.0.0.1:' + server.address().port + '/'
const arcadeUrl = url + '?demo=arcade'
const errors = []
let browser
async function openPage(options = {}, sharedContext = false) {
  const settings = {
    viewport: { width: 961, height: 836 },
    reducedMotion: 'reduce',
    ...options,
  }
  const page = sharedContext
    ? await (await browser.newContext(settings)).newPage()
    : await browser.newPage(settings)
  page.setDefaultTimeout(15000)
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('response', (r) => {
    if (!r.ok() && r.status() !== 304 && !r.url().includes('/api/handoff/'))
      errors.push(r.status() + ' ' + r.url())
  })
  return page
}
async function ready(page, link = arcadeUrl) {
  await page.goto(link)
  await page.waitForSelector('#arcade[data-renderer]')
  await page.evaluate(() => document.fonts.ready)
}
async function digest(page) {
  return page.locator('#game').evaluate(async (c) => {
    const pixels = c.getContext('2d').getImageData(0, 0, c.width, c.height).data
    const hash = await crypto.subtle.digest('SHA-256', pixels)
    return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('')
  })
}
async function choose(page, mode) {
  await page.locator('#player [data-action=device]').click()
  await page.locator('[data-mode-choice=' + mode + ']').click()
  await page.locator('#arcade[data-mode=' + mode + ']').waitFor()
}
async function frame(page) {
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
  )
}
async function openMenu(page) {
  await page.locator('.demo-toggle:visible:not([inert] *)').click()
  await page.locator('#demo-menu[open]').waitFor()
}
async function menuAction(page, selector) {
  await openMenu(page)
  await page.locator('#demo-menu ' + selector).click()
  await page.locator('#demo-menu').waitFor({ state: 'hidden' })
}
async function checkViewport(page, selector) {
  await frame(page)
  const actual = await page.locator(selector).evaluate((element) => {
    const bounds = element.getBoundingClientRect()
    const doc = document.documentElement
    return [
      bounds.x,
      bounds.y,
      bounds.width - innerWidth,
      bounds.height - innerHeight,
      doc.scrollWidth - innerWidth,
      doc.scrollHeight - innerHeight,
    ]
  })
  assert(
    actual.every((n) => Math.abs(n) < 1),
    selector + ' should fill ' + JSON.stringify(page.viewportSize()) + ', delta ' + actual,
  )
}
async function geometry(page) {
  await checkViewport(page, '#arcade')
  const problems = await page.evaluate(() => {
    const bounds = (s) => (typeof s === 'string' ? document.querySelector(s) : s).getBoundingClientRect()
    const overlaps = (a, b) => {
      const r = bounds(a),
        s = bounds(b)
      return (
        r.width &&
        s.width &&
        r.right > s.left + 1 &&
        s.right > r.left + 1 &&
        r.bottom > s.top + 1 &&
        s.bottom > r.top + 1
      )
    }
    const issues = []
    if (document.documentElement.scrollWidth > innerWidth + 1) issues.push('horizontal overflow')
    if (overlaps('.wordmark', '.plot-tools')) issues.push('home tools overlap brand')
    if (document.querySelector('#arcade').dataset.mode === 'home') {
      if (
        bounds('#home [data-palette-choice=blueprint]').right >
        bounds('#home [data-palette-choice=print]').left
      )
        issues.push('blueprint swatch should be on the left')
      for (const swatch of document.querySelectorAll('#home [data-palette-choice]')) {
        const r = bounds(swatch)
        if (!swatch.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)))
          issues.push('palette control covered')
      }
      for (const part of document.querySelectorAll('.part:not([hidden])')) {
        if (overlaps(part, '.selector') || overlaps(part, '.plot-head'))
          issues.push('part ' + part.dataset.part + ' covered')
      }
    } else {
      for (const area of ['.game-head', '.game-foot', '#touch .pad', '#touch .ab']) {
        if (overlaps(area, '#lcd')) issues.push(area + ' covers screen')
      }
      if (
        overlaps('.game-head .tools:last-child', '.now') ||
        overlaps('.game-head .tools:first-child', '.now')
      )
        issues.push('title covered')
      if (overlaps('.game-head .tools:first-child', '.game-head .tools:last-child'))
        issues.push('header tools overlap')
      if (overlaps('#touch .pad', '#touch .ab')) issues.push('controls overlap')
    }
    return issues
  })
  assert.deepEqual(problems, [], JSON.stringify(page.viewportSize()) + ' ' + problems.join(', '))
}
async function desktop() {
  const a = await openPage()
  await a.goto(url)
  await a.waitForSelector('#gallery[open] [data-mode=all][aria-pressed=true]')
  assert.equal(await a.title(), '互动作品集')
  assert.equal(await a.locator('#gallery [data-project]:visible').count(), 15)
  assert.equal(a.url(), url)
  await a.click('#gallery [data-show=close]')
  await a.waitForSelector('#arcade[data-renderer]')
  assert.equal(a.url(), arcadeUrl)
  await a.evaluate(() => document.fonts.ready)
  console.log('Display', await a.locator('#arcade').getAttribute('data-renderer'))
  assert.deepEqual(await a.locator('#game').evaluate((c) => [c.width, c.height]), [640, 576])
  await geometry(a)
  assert.equal(await a.locator('#title').innerText(), games[0].titleZh)
  await openMenu(a)
  await a.keyboard.press('ArrowDown')
  assert.equal(await a.locator(':focus').getAttribute('data-tab'), '1')
  await a.keyboard.press('Escape')
  assert.equal(await a.locator('#demo-menu').isVisible(), false)
  await a.locator('.lang-quick').click()
  assert.equal(await a.locator('#title').innerText(), games[0].title)
  await menuAction(a, '[data-action=help]')
  await a.locator('#panel [data-action=language]').click()
  assert.equal(await a.locator('#panel-title').innerText(), '操作说明')
  await a.locator('#panel [data-action=language]').click()
  await a.locator('#panel [data-action=close]').click()
  await a.locator('#home .sound').click()
  assert.equal(await a.locator('#home .sound').getAttribute('aria-pressed'), 'true')
  await a.locator('.part[data-part="1"]').click()
  assert.equal(await a.locator('#detail strong').innerText(), 'Circuit board')
  await a.locator('#annotations button').first().click()
  assert.equal(await a.locator('#detail [data-action=spread]').innerText(), 'Join')
  await a.locator('[data-action=flip]').click()
  await a.locator('#annotations').waitFor({ state: 'hidden' })
  await a.keyboard.press('Escape')
  await a.keyboard.press('PageDown')
  await a.locator('.part[data-part="1"]').waitFor({ state: 'hidden' })
  await a.keyboard.press('PageUp')
  await a.locator('.part[data-part="1"]').waitFor()
  await a.locator('.selection').click()
  await checkViewport(a, '#library')
  await openMenu(a)
  await a.keyboard.press('Escape')
  assert.equal(await a.locator('.lib-row').count(), games.length)
  await a.locator('.lib-row').nth(1).click()
  await a.locator('.lib-play').click()
  await a.locator('#arcade[data-mode=handheld]').waitFor()
  await a.locator('#hits [data-key=a]').click()
  await a.keyboard.down('ArrowRight')
  await a.keyboard.down('z')
  await a.waitForFunction(() => JSON.parse(localStorage.getItem('pocket.lastGame')) === 1)
  await a.waitForFunction(() => parseInt(document.querySelector('.best').textContent.split(' ').at(-1)) > 0)
  await a.keyboard.up('z')
  await a.keyboard.up('ArrowRight')
  await a.locator('#player [data-action=device]').click()
  await a.locator('[data-action=share]').click()
  const link = await a.locator('#transfer input').inputValue()
  assert(link.startsWith(url + '#join='))
  assert(await a.locator('#transfer canvas').isVisible())
  const snapshot = await digest(a)
  const save = await a.evaluate(() => JSON.parse(localStorage.getItem('pocket.save.1')))
  assert(save.frames > 1 && save.changes.length > 0)
  console.log('Blueprint, languages, audio preference, hardware buttons and QR generation passed')
  return { a, link, snapshot }
}
async function handoff({ a, link, snapshot }) {
  const b = await openPage({ isMobile: true, hasTouch: true, viewport: { width: 390, height: 844 } })
  await ready(b, link)
  await b.locator('#resume').waitFor()
  await b.locator('#arcade[data-mode=phone]').waitFor()
  assert.equal(await b.locator('html').getAttribute('lang'), 'en')
  assert.equal(await digest(b), snapshot)
  assert.equal(b.url(), arcadeUrl)
  assert.equal((await b.request.get(url + 'api/handoff/' + new URL(link).hash.slice(6))).status(), 404)
  await b.tap('#resume')
  await b.tap('#screen')
  await b.waitForFunction(() => document.fullscreenElement || document.querySelector('#arcade.expanded'))
  assert(await b.locator('#touch [data-key=a]').isVisible())
  await b.tap('#player [data-action=full]')
  await b.waitForFunction(() => !document.fullscreenElement && !document.querySelector('#arcade.expanded'))
  await b.tap('#touch [data-key=a]')
  await frame(b)
  await b.tap('#player [data-action=pause]')
  const progressed = await digest(b)
  assert.notEqual(progressed, snapshot)
  for (const mode of ['pc', 'handheld', 'phone']) {
    await choose(b, mode)
    assert.equal(await digest(b), progressed)
    for (const [width, height] of [
      [320, 568],
      [390, 844],
      [568, 320],
      [844, 390],
      [768, 1024],
      [1366, 768],
      [1634, 943],
    ]) {
      await b.setViewportSize({ width, height })
      await geometry(b)
    }
  }
  await b.setViewportSize({ width: 390, height: 844 })
  await b.reload()
  await b.waitForSelector('#arcade[data-renderer]')
  assert.equal(await b.locator('#title').innerText(), games[1].title)
  assert.equal(await b.locator('#play span').innerText(), 'Resume')
  await b.tap('#play')
  await b.tap('#player [data-action=pause]')
  const restored = await b.evaluate(() => JSON.parse(localStorage.getItem('pocket.save.1')))
  assert(restored.frames > 1 && restored.changes.length >= 2)
  await b.close()
  console.log(
    'Independent touch session reproduced frame ' +
      snapshot.slice(0, 12) +
      ' and passed resume, rotation and device checks',
  )
  await a.locator('#panel [data-action=close]').click()
  await choose(a, 'pc')
  await a.locator('#player [data-action=home]').click()
  await a.reload()
  await a.waitForSelector('#arcade[data-renderer]')
  assert.equal(await a.locator('#home .sound').getAttribute('aria-pressed'), 'true')
  assert.equal(await a.locator('#title').innerText(), games[1].title)
  await a.locator('#play').click()
  const frames = new Set()
  for (let n = 0; n < games.length; n++) {
    const i = (n + 1) % games.length
    assert.equal(await a.locator('#playing').innerText(), games[i].title)
    await a.keyboard.press('p')
    frames.add(await digest(a))
    await a.keyboard.press(']')
  }
  assert.equal(frames.size, games.length)
  assert.equal(await a.locator('#playing').innerText(), games[1].title)
  await a.keyboard.press('r')
  assert.equal(await a.evaluate(() => JSON.parse(localStorage.getItem('pocket.save.1')).frames), 1)
  await a.close()
  console.log('All ' + games.length + ' cartridges rendered unique frames, wrapped and restarted')
}
async function fallback() {
  const page = await openPage({ colorScheme: 'light' })
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (kind, ...options) {
      if (kind === 'webgl2') return null
      return get.call(this, kind, ...options)
    }
    window.testPad = { axes: [0, 0], buttons: Array.from({ length: 16 }, () => ({ pressed: false })) }
    Object.defineProperty(navigator, 'getGamepads', { value: () => [window.testPad] })
  })
  await ready(page)
  await page.waitForSelector('#arcade[data-renderer=fallback] #fallback canvas')
  await page.evaluate(() =>
    Promise.all([...document.querySelectorAll('#fallback img')].map((img) => img.decode())),
  )
  assert.equal(await page.locator('#fallback img').count(), 10)
  const parts = page.locator('#fallback canvas:visible')
  assert.equal(await parts.count(), 10)
  const board = () =>
    page.locator('#fallback img[src$="/1.webp"] + canvas').evaluate((canvas) => {
      const ctx = canvas.getContext('2d')
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data
      let vermilion = 0
      for (let i = 0; i < data.length; i += 4)
        if (data[i] > 160 && data[i + 1] < 90 && data[i + 3] > 230) vermilion++
      return vermilion / (data.length / 4)
    })
  assert((await board()) > 0.25, 'Paper print uses a vermilion circuit board')
  await page.click('#home [data-action=toggleTheme]')
  await frame(page)
  assert((await board()) < 0.01, 'Gilt print reserves red for the lacquered keys and batteries')
  await page.click('#home [data-palette-choice=blueprint]')
  await page.waitForSelector('#fallback img')
  assert.equal(await parts.count(), 0)
  await page.click('#home [data-palette-choice=print]')
  await page.waitForSelector('#fallback canvas')
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [568, 320],
    [844, 390],
    [768, 1024],
    [1366, 768],
    [1634, 943],
    [1920, 1080],
    [2560, 1440],
  ]) {
    await page.setViewportSize({ width, height })
    await geometry(page)
  }
  async function pad(n) {
    await page.evaluate((i) => (window.testPad.buttons[i].pressed = true), n)
    await frame(page)
    await page.evaluate((i) => (window.testPad.buttons[i].pressed = false), n)
    await frame(page)
  }
  await pad(15)
  assert.equal(await page.locator('#title').innerText(), games[1].titleZh)
  await pad(0)
  await page.waitForSelector('#arcade[data-mode=handheld]')
  await pad(5)
  assert.equal(await page.locator('#playing').innerText(), games[2].titleZh)
  await pad(9)
  assert(await page.locator('#resume').isVisible())
  await menuAction(page, '[data-tab="1"]')
  await page.locator('.bay[data-renderer=fallback] .bay-elevation svg').waitFor()
  const before = await page.locator('.bay-elevation svg').getAttribute('viewBox')
  await page.click('.bay [data-shop=wDec]')
  assert.notEqual(await page.locator('.bay-elevation svg').getAttribute('viewBox'), before)
  await page.close()
  console.log('WebGL fallback, simulated gamepad input and home layouts passed')
}

async function shops() {
  const p = await openPage({ viewport: { width: 1280, height: 900 } })
  // Nothing in the interactive demos should request data from a remote site.
  await p.route('**/*', (route) => {
    if (route.request().url().startsWith(url)) return route.continue()
    errors.push('Unexpected external resource ' + route.request().url())
    return route.abort()
  })
  await ready(p)
  await p.click('#play')
  await menuAction(p, '[data-tab="1"]')
  await p.locator('.bay[data-renderer]').waitFor()
  await checkViewport(p, '.bay .shop-page')
  const button = (action) => p.locator('#shop [data-shop="' + action + '"]:visible').first()
  const press = (action) => button(action).click()
  const price = () => p.locator('.bay-buy b').innerText()
  assert.equal(await price(), '$2,480')
  if ((await p.locator('.bay').getAttribute('data-renderer')) === 'webgl2') {
    const scene = p.locator('.bay-model')
    const rect = await scene.boundingBox()
    const x = rect.x + rect.width * 0.4,
      y = rect.y + rect.height * 0.6
    await p.mouse.move(x, y)
    await p.mouse.down()
    await p.mouse.move(x + 100, y + 20, { steps: 3 })
    await p.mouse.up()
    await press('reset')
  }
  await press('front')
  await press('wInc')
  assert.equal(await p.inputValue('#bay-w'), '245 cm')
  assert.notEqual(await price(), '$2,480')
  await p.selectOption('#bay-depth', '48')
  await p.selectOption('#bay-count', '4')
  await press('paint-3')
  assert.equal(await p.locator('.bay-finish span').innerText(), '冷杉绿')
  await press('options')
  await press('open')
  await press('save')
  assert.equal(await p.locator('.bay .bay-item').count(), 1)
  await press('close')
  await press('buy')
  await press('choose-0')
  await press('hInc')
  await press('buy')
  assert.equal(await p.locator('.bay .bay-item').count(), 1)
  await press('review')
  await press('done')
  await press('close')
  for (let i = 1; i <= 3; i++) {
    await press('catalog')
    await press('choose-' + i)
    await frame(p)
    assert.equal(await p.locator('.bay-title>button').innerText(), '组合 0' + (i + 1))
  }
  await menuAction(p, '#language')
  assert.equal(await p.locator('.bay-title>button').innerText(), 'System 04')
  await menuAction(p, '[data-tab="2"]')
  await p.locator('.fruit .shop-page').waitFor()
  await checkViewport(p, '.fruit .shop-page')
  const photo = () => p.locator('.fruit-photo img').getAttribute('src')
  for (let i = 0; i < 5; i++) {
    await press('flavour-' + i)
    assert.equal(await photo(), './shops/fruit/ice' + i + '.webp')
  }
  await press('similar')
  await press('plus')
  await press('add')
  assert.equal(await p.locator('.fruit-slot img').count(), 2)
  await press('size-12')
  await press('slot-1')
  await press('pick-3')
  await press('fill')
  assert.equal(await p.locator('.fruit-slot img').count(), 12)
  await press('checkout')
  await press('route-1')
  await p.fill('#fruit-note', '山谷 <hi> & friends')
  await menuAction(p, '#language')
  assert.equal(await p.inputValue('#fruit-note'), '山谷 <hi> & friends')
  await press('done')
  assert.equal(await p.locator('blockquote').innerText(), '山谷 <hi> & friends')
  await p.locator('.fruit .sheet-close').click()
  await menuAction(p, '[data-tab="0"]')
  assert(await p.locator('#resume').isVisible())
  assert.equal(new URL(p.url()).searchParams.get('demo'), 'arcade')
  await p.reload()
  await menuAction(p, '[data-tab="2"]')
  await press('box')
  assert.equal(await p.locator('.fruit-slot img').count(), 12)
  await menuAction(p, '[data-tab="1"]')
  await press('bag')
  assert.equal(await p.locator('.bay .bay-item').count(), 1)
  for (const [i, slug] of [
    [1, 'mossbound'],
    [2, 'neon-maze'],
  ]) {
    await ready(p, url + '?game=' + slug)
    assert.equal(await p.locator('#title').innerText(), games[i].titleZh)
  }
  for (const [slug, scope] of [
    ['fruup', '.fruit'],
    ['bay', '.bay'],
  ]) {
    await p.goto(url + '?demo=' + slug + '&lang=en')
    await p.locator(scope + ' .shop-page').waitFor()
    assert.equal(await p.locator('html').getAttribute('lang'), 'en')
    if (await p.evaluate(() => document.fullscreenEnabled)) {
      await menuAction(p, '[data-action=full]')
      await p.waitForFunction(() => document.fullscreenElement?.tagName === 'MAIN')
      await checkViewport(p, scope + ' .shop-page')
      await menuAction(p, '[data-action=full]')
      await p.waitForFunction(() => !document.fullscreenElement)
    }
    for (const [width, height] of [
      [1625, 941],
      [1920, 1080],
      [1366, 768],
      [768, 432],
      [390, 844],
      [844, 390],
      [320, 568],
    ]) {
      await p.setViewportSize({ width, height })
      await checkViewport(p, scope + ' .shop-page')
      const buttons =
        slug === 'fruup'
          ? ['.fruit-buy', '.fruit-box', '.fruit-foil.active']
          : ['.bay-buy .shop-solid', '.bay-view button']
      for (const button of buttons) {
        const clickable = await p
          .locator(button)
          .first()
          .evaluate((el) => {
            const r = el.getBoundingClientRect()
            return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
          })
        assert(clickable, button + ' must be reachable at ' + width + ' × ' + height)
      }
      await openMenu(p)
      assert(await p.locator('#demo-menu [aria-current]').isVisible())
      await p.keyboard.press('Escape')
    }
  }
  await p.close()
  console.log(
    'Bilingual shelving, gift boxes, local persistence, full-window sizing and demo switching passed',
  )
}

try {
  const chrome = process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }
  browser =
    process.env.ENGINE === 'webkit'
      ? await webkit.launch({ headless: true })
      : await chromium.launch({ ...chrome, headless: true })
  await arcadeStartup({ openPage, url })
  await handoff(await desktop())
  await arcadeScreens({ openPage, menuAction, frame, url })
  await fallback()
  await shops()
  await appearance({ openPage, openMenu, frame, url })
  await studios({ url, openPage, menuAction, checkViewport, frame })
  await artworks({ url, openPage, menuAction, checkViewport, frame })
  await scenes({ url, openPage, openMenu, menuAction, checkViewport })
  assert.deepEqual(errors, [])
} finally {
  await browser?.close()
  server.close()
  server.closeAllConnections()
}
