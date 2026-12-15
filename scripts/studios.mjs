import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { unsealLetter } from '../src/studios/letter.js'
import { flowerName } from '../src/studios/flowers.js'

const demos = [
  'arcade',
  'bay',
  'fruup',
  'pollen',
  'groove',
  'post',
  'gravity',
  'kiln',
  'metro',
  'press',
  'shadow',
  'grain',
  'garden',
]
const active = '#shop .studio:not([hidden])'
const control = (p, key) => p.locator(active + ' [data-control="' + key + '"]:visible').last()
const click = (page, key) => control(page, key).click()
const stored = (page, key) => page.evaluate((k) => JSON.parse(localStorage.getItem('pocket.' + k)), key)
async function download(page, key, pattern, dimensions) {
  const [result] = await Promise.all([page.waitForEvent('download', { timeout: 30000 }), click(page, key)])
  assert.match(result.suggestedFilename(), pattern)
  const bytes = await readFile(await result.path())
  assert(bytes.length > 4096, result.suggestedFilename() + ' was empty')
  if (dimensions) {
    assert.equal(bytes.toString('ascii', 1, 4), 'PNG')
    assert.deepEqual([bytes.readUInt32BE(16), bytes.readUInt32BE(20)], dimensions)
  }
  await result.delete()
  return bytes
}
async function drag(page, selector, start, end) {
  const b = await page.locator(selector).boundingBox()
  assert(b, 'Missing canvas ' + selector)
  const coords = ([x, y]) => [b.x + b.width * x, b.y + b.height * y]
  await page.mouse.move(...coords(start))
  await page.mouse.down()
  await page.mouse.move(...coords(end), { steps: 6 })
  await page.mouse.up()
}
async function checkControls(p) {
  const measure = () =>
    p.locator(active + ' .shop-page').evaluate((el) => {
      const failures = []
      for (const b of el.querySelectorAll('button,input[type=range],input[type=text]')) {
        const r = b.getBoundingClientRect()
        if (!r.width || !r.height || b.closest('dialog') || b.disabled) continue
        const name = b.dataset.control || b.dataset.station || b.className || b.tagName
        if (Math.min(r.top, r.left, innerWidth - r.right, innerHeight - r.bottom) < -1)
          failures.push('outside viewport ' + name)
        if (!b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)))
          failures.push('obscured ' + name)
      }
      return failures
    })
  let errors = await measure()
  // WebKit may finish applying the new container-query font size on the
  // next paint after a landscape-to-portrait resize.
  if (errors.length) {
    await p.evaluate(async () => {
      await document.fonts.ready
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
    })
    errors = await measure()
  }
  assert.deepEqual(errors, [], p.url() + ' at ' + JSON.stringify(p.viewportSize()) + ' ' + errors.join(', '))
}
async function portraitPost({ url, openPage, menuAction, frame }) {
  const page = await openPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 })
  await page.addInitScript(() => {
    // Count the static landscape separately from the animated birds.
    const transform = CanvasRenderingContext2D.prototype.setTransform
    window.landscapes = 0
    CanvasRenderingContext2D.prototype.setTransform = function (...args) {
      if (this.canvas.classList.contains('far-art')) window.landscapes++
      return transform.apply(this, args)
    }
  })
  await page.goto(url + '?demo=gravity')
  const stars = page.locator('.gravity[data-renderer]')
  const renderer = await stars.getAttribute('data-renderer')
  await menuAction(page, '[data-tab="' + demos.indexOf('post') + '"]')
  await page.waitForSelector('.far-art')
  await frame(page)
  await frame(page)
  assert.equal(await page.evaluate(() => window.landscapes), 1)
  await menuAction(page, '[data-tab="' + demos.indexOf('gravity') + '"]')
  await frame(page)
  assert.equal(await stars.getAttribute('data-renderer'), renderer, 'Portrait landscape lost the stars context')
  await page.close()
}
export async function studios({ url, openPage, menuAction, checkViewport, frame }) {
  await portraitPost({ url, openPage, menuAction, frame })
  const p = await openPage({ viewport: { width: 1320, height: 790 }, colorScheme: 'light' })
  const models = []
  p.on('request', (request) => {
    if (request.url().includes('/hardware/')) models.push(request.url())
  })
  // Only the page's substitute clipboard is used. The OS clipboard is untouched.
  await p.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: async (s) => (window.__link = s) },
    })
  })
  const choose = async (slug) => {
    await menuAction(p, '[data-tab="' + demos.indexOf(slug) + '"]')
    await p.locator('.' + slug + ' .shop-page').waitFor()
    await frame(p)
    assert.equal(new URL(p.url()).searchParams.get('demo'), slug)
  }
  await p.goto(url + '?gallery=new&lang=zh')
  await p.waitForSelector('#gallery[open]')
  assert.equal(await p.locator('[data-project]:visible').count(), 5)
  assert.deepEqual(
    await p.locator('[data-project]:visible').evaluateAll((links) => links.map((a) => a.dataset.project)),
    ['astra', 'palmline', 'shadow', 'grain', 'garden'],
  )
  await p.click('[data-show=qr]')
  await p.waitForSelector('#phone-link canvas')
  assert.equal(new URL(await p.inputValue('#phone-link input')).searchParams.get('gallery'), 'new')
  await p.click('#phone-link header button')
  await p.click('[data-mode=all]')
  assert.equal(await p.locator('[data-project]:visible').count(), 15)
  await p.click('[data-mode=play]')
  assert.equal(await p.locator('[data-project]:visible').count(), 4)
  await p.click('[data-mode=create]')
  await p.click('[data-project=pollen]')
  await p.waitForSelector('#gallery', { state: 'hidden' })
  await p.waitForSelector('.pollen[data-renderer]')
  await frame(p)
  assert(!new URL(p.url()).searchParams.has('gallery'))
  assert.deepEqual(models, [])
  const portrait = await p.locator('.bloom-parents canvas').first().elementHandle()
  await click(p, 'donor-2')
  await click(p, 'breed')
  assert(await portrait.evaluate((el) => el.isConnected), 'Choosing a parent repainted its portrait')
  const flower = await stored(p, 'flowers.last')
  assert.equal(flower.generation, 1)
  assert(flower.ancestry[2] > 0)
  await click(p, 'save')
  assert.deepEqual((await stored(p, 'flowers.collection'))[0], flower)
  await click(p, 'collection')
  await click(p, 'open-0')
  await download(p, 'export', /Pollen-.*\.png$/, [1800, 2250])
  await click(p, 'stamp')
  await p.waitForSelector('.far-write[open]')
  assert.equal(await p.locator('.stamp-name').textContent(), flowerName(flower, 'zh') + ' ↻')
  const message = '远方的花。🌼\nOne sky, two shores. <test> &'
  await p.fill('.far-note textarea', message)
  await p.fill('.far-note input', '阿青')
  await click(p, 'close')
  await click(p, 'next')
  await click(p, 'night')
  await drag(p, '.far-art', [0.13, 0.36], [0.57, 0.25])
  const world = (await stored(p, 'post.draft')).world
  assert(world.ridge.some(Boolean))
  assert.equal(world.place, 1)
  assert(world.night)
  await click(p, 'undo')
  assert(!(await stored(p, 'post.draft')).world.ridge.some(Boolean))
  await p.locator('.far-art').press('ArrowRight')
  assert((await stored(p, 'post.draft')).world.sun[0] > world.sun[0])
  await choose('groove')
  await click(p, 'clear')
  assert(await control(p, 'wave').isDisabled())
  const v = await p.locator('.gr-record').boundingBox()
  await p.mouse.click(v.x + v.width * 0.5, v.y + v.height * 0.069)
  assert.equal((await stored(p, 'groove.score')).lanes[0], 1)
  await click(p, 'undo')
  assert(await control(p, 'wave').isDisabled())
  await click(p, 'next')
  await click(p, 'shuffle')
  await p.locator('[data-slider=bpm]').press('ArrowRight')
  await click(p, 'mute-0')
  const song = await stored(p, 'groove.score')
  assert.equal(song.muted, 1)
  const wav = await download(p, 'wave', /\.wav$/)
  assert.equal(wav.toString('ascii', 0, 4), 'RIFF')
  assert.equal(wav.readUInt32LE(24), 44100)
  await click(p, 'play')
  await p.waitForSelector('.gr-on')
  await click(p, 'mail')
  await p.waitForSelector('.far-write[open]')
  assert.equal(await p.locator('.far-note textarea').inputValue(), message)
  assert.equal(await control(p, 'attach').getAttribute('aria-pressed'), 'true')
  await click(p, 'flip')
  assert(await p.locator('.far-front').isVisible())
  await click(p, 'flip')
  await click(p, 'listen')
  assert.equal(await control(p, 'listen').getAttribute('aria-pressed'), 'true')
  await click(p, 'listen')
  await download(p, 'export', /Faraway-.*\.png$/, [3160, 3840])
  await click(p, 'copy')
  const link = await p.evaluate(() => window.__link)
  await click(p, 'qr')
  await p.waitForSelector('#phone-link canvas')
  assert(await p.locator('#phone-link canvas').evaluate((c) => c.clientWidth <= c.parentElement.clientWidth))
  assert.equal(await p.inputValue('#phone-link input'), link)
  await p.click('#phone-link header button')
  assert(await p.locator('.far-write[open]').isVisible())
  const decoded = unsealLetter(new URL(link).hash.slice(8))
  assert.deepEqual(decoded.flower, flower)
  assert.deepEqual(decoded.beat, song)
  assert.equal(decoded.message, message)
  await click(p, 'close')
  const other = await openPage({ viewport: { width: 375, height: 812 }, hasTouch: true })
  await other.goto(link)
  await other.waitForSelector('.far-write[open]')
  assert.equal(await other.locator('.far-note textarea').inputValue(), message)
  assert.equal(await other.locator('.far-note input').inputValue(), '阿青')
  assert.equal(await stored(other, 'post.draft'), null)
  await control(other, 'flip').tap()
  assert(await other.locator('.far-front').isVisible())
  await other.close()
  console.log('Flower, sequencer, postcard link and original PNG/WAV downloads passed')

  await choose('gravity')
  const range = p.locator('.cosmic-controls input')
  await click(p, 'play')
  await p.waitForFunction(() => document.querySelector('.cosmic-controls input').valueAsNumber > 12)
  await click(p, 'rewind')
  assert.equal(await range.inputValue(), '0')
  await range.press('ArrowRight')
  assert.equal(await range.inputValue(), '1')
  await click(p, 'force')
  assert.equal(await control(p, 'force').getAttribute('aria-pressed'), 'true')
  await drag(p, '.gr-suns', [0.52, 0.46], [0.65, 0.35])
  await click(p, 'next')
  await download(p, 'photo', /Lagrange-02\.png$/, [1320, 790])

  await choose('kiln')
  await click(p, 'shape-2')
  await click(p, 'glaze-1')
  const before = await stored(p, 'kiln')
  await drag(p, '.kw-pot', [0.68, 0.52], [0.56, 0.52])
  assert.notDeepEqual((await stored(p, 'kiln')).radii, before.radii)
  await click(p, 'undo')
  assert.deepEqual(await stored(p, 'kiln'), before)
  await p.locator('.kw-tools input').press('ArrowLeft')
  await click(p, 'fire')
  await p.waitForSelector('.kw-done')
  assert((await stored(p, 'kiln')).fired)
  const stl = await download(p, 'stl', /\.stl$/)
  assert.equal(stl.length, 84 + 50 * stl.readUInt32LE(80))
  await download(p, 'photo', /Kiln-.*\.png$/, [1960, 2240])
  await choose('metro')
  for (const n of [6, 3, 0, 1, 2]) await p.locator('[data-station="' + n + '"]').click()
  await p.emulateMedia({ colorScheme: 'dark' })
  await p.waitForSelector('.rt-city.rt-night')
  await p.emulateMedia({ colorScheme: 'light' })
  await p.waitForSelector('.rt-city:not(.rt-night)')
  assert.equal(await p.locator('.rt-hubs').textContent(), '9 / 9')
  await click(p, 'undo')
  assert.equal(await p.locator('.rt-hubs').textContent(), '8 / 9')
  await click(p, 'reverse')
  assert.deepEqual((await stored(p, 'metro')).lines[2], [1, 0, 3, 6])
  await click(p, 'speed')
  await click(p, 'theme')
  await click(p, 'play')
  await p.waitForFunction(() => Number(document.querySelector('.rt-riders').textContent) > 0)
  await click(p, 'play')
  await click(p, 'help')
  await click(p, 'close')
  await download(p, 'photo', /Rail-Town\.png$/, [2400, 1600])
  await choose('press')
  await p.fill('[data-word="0"]', '生如夏花')
  await p.fill('[data-word="1"]', 'LIGHT & <INK>')
  await p.emulateMedia({ colorScheme: 'dark' })
  await p.waitForSelector('html[data-theme=dark]')
  await click(p, 'side-1')
  assert.equal(await p.locator('.fp-angle').textContent(), '+42°')
  await click(p, 'plus')
  await click(p, 'color-4')
  await drag(p, '.fp-surface canvas', [0.87, 0.48], [0.15, 0.48])
  assert.equal(await p.locator('.fp-angle').textContent(), '-42°')
  await click(p, 'sheet')
  await download(p, 'flat', /Fold-Type-10-sheet\.png$/, [3360, 2376])
  await click(p, 'close')
  await menuAction(p, '#language')
  assert.equal(await p.inputValue('[data-word="0"]'), '生如夏花')
  assert.equal(await p.inputValue('[data-word="1"]'), 'LIGHT & <INK>')
  await menuAction(p, '[data-action=gallery]')
  await p.click('[data-mode=play]')
  await p.click('[data-project=arcade]')
  await p.waitForSelector('#arcade[data-renderer]')
  assert(models.length > 0)
  await choose('press')
  await p.reload()
  await p.waitForSelector('.fp-room')
  assert.equal(await p.inputValue('[data-word="1"]'), 'LIGHT & <INK>')
  console.log('Rewind, clay modelling and STL, passenger routing, custom type and flat paper export passed')
  await p.close()

  const touch = await openPage({ hasTouch: true, viewport: { width: 390, height: 844 } })
  await touch.addInitScript(() => {
    const ctx = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
      if (kind.startsWith('webgl')) return null
      return ctx.call(this, kind, ...args)
    }
  })
  await touch.goto(url + '?demo=pollen&lang=en')
  await touch.waitForSelector('.pollen[data-renderer=fallback]')
  for (const [n, slug] of demos.slice(3).entries()) {
    if (n) await menuAction(touch, '[data-tab="' + (n + 3) + '"]')
    await touch.locator('.' + slug + ' .shop-page').waitFor()
    if (['gravity', 'kiln', 'shadow', 'grain', 'garden'].includes(slug)) {
      await touch.waitForSelector('.' + slug + '[data-renderer]')
      assert.equal(await touch.getAttribute('.' + slug, 'data-renderer'), 'fallback')
    }
    await touch.evaluate(() => document.fonts.ready)
    for (const [width, height] of [
      [320, 568],
      [390, 844],
      [844, 390],
      [1366, 768],
    ]) {
      await touch.setViewportSize({ width, height })
      await checkViewport(touch, '.' + slug + ' .shop-page')
      await checkControls(touch)
    }
    if (slug === 'metro') {
      await touch.setViewportSize({ width: 390, height: 844 })
      await frame(touch)
      for (const i of [6, 3, 0, 1, 2]) await touch.locator('[data-station="' + i + '"]').tap()
      assert.equal(await touch.locator('.rt-hubs').textContent(), '9 / 9')
    }
  }
  await touch.close()
  console.log('All ten studios fit the viewport in portrait and landscape, including canvas fallbacks')
}

// Check actual pixels of the rendered card, not just a successful download
// or a correctly decoded link.
async function sampleCard(p) {
  return p.locator('.far-front').evaluate((canvas) => {
    const c = document.createElement('canvas')
    c.width = 40
    c.height = 24
    const g = c.getContext('2d')
    g.drawImage(canvas, 0, 0, c.width, c.height)
    return Array.from(g.getImageData(0, 0, 40, 24).data)
  })
}
export async function artworks({ url, openPage, menuAction, checkViewport, frame }) {
  const p = await openPage({ viewport: { width: 1120, height: 700 }, colorScheme: 'light' })
  let samplesLoaded = 0
  p.on('request', (r) => {
    if (r.url().endsWith('/grain/camera.webp')) samplesLoaded++
  })
  const shaderErrors = []
  p.on('console', (msg) => {
    if (msg.type() === 'error' || /INVALID_OPERATION|shader error/i.test(msg.text()))
      shaderErrors.push(msg.text().slice(0, 400))
  })
  const select = async (slug) => {
    await menuAction(p, '[data-tab="' + demos.indexOf(slug) + '"]')
    await p.locator('.' + slug + ':visible .shop-page').waitFor()
    await frame(p)
  }
  const render = async (slug) => {
    const sel = '.' + slug + '[data-renderer]'
    await p.waitForSelector(sel)
    const mode = await p.getAttribute(sel, 'data-renderer')
    const gpu = await p.evaluate(() => !!document.createElement('canvas').getContext('webgl2'))
    if (gpu) assert.equal(mode, 'webgl')
    await checkViewport(p, sel + ' .shop-page')
    await checkControls(p)
  }
  await p.goto(url + '?gallery=new&lang=zh')
  await p.click('[data-project=shadow]')
  await render('shadow')
  const first = await p.textContent('.sh-score')
  await drag(p, '.sh-world', [0.71, 0.44], [0.8, 0.52])
  await frame(p)
  assert.notEqual(await p.textContent('.sh-score'), first)
  for (let i = 0; i < 8; i++) {
    if (await control(p, 'hint').isDisabled()) break
    await click(p, 'hint')
    await frame(p)
  }
  await p.waitForFunction(() => document.querySelector('.sh-score').textContent.includes('100%'))
  await click(p, 'edit')
  await p.fill('.sh-editor input', '风')
  await click(p, 'apply')
  assert.equal(await p.textContent('.sh-title'), '风')
  await click(p, 'edit')
  await click(p, 'draw')
  await drag(p, '.sh-editor canvas', [0.16, 0.73], [0.81, 0.23])
  await click(p, 'apply')
  assert(Array.isArray((await stored(p, 'shadow')).ink))
  await click(p, 'finish-2')
  assert.equal((await stored(p, 'shadow')).finish, 2)
  await download(p, 'export', /Shadow-6\.png$/, [3000, 1875])
  await click(p, 'prev')
  await click(p, 'next')
  await menuAction(p, '#language')
  assert.equal(await p.textContent('.sh-title'), 'Sketch')
  await select('grain')
  await render('grain')
  const samples = new Set()
  for (const k of ['dust', 'pin', 'glass', 'silk']) {
    await click(p, k)
    await frame(p)
    samples.add(await p.textContent('.gr-count'))
    assert.equal(await control(p, k).getAttribute('aria-pressed'), 'true')
  }
  assert.equal(samples.size, 4)
  await p.locator('[data-param=depth]').press('ArrowRight')
  assert.equal((await stored(p, 'grain')).depth, 39)
  await click(p, 'in')
  assert.equal(await control(p, 'home').textContent(), '120%')
  await click(p, 'home')
  await drag(p, '.gr-photo', [0.37, 0.42], [0.46, 0.51])
  await click(p, 'scatter')
  await click(p, 'scatter')
  const image = await readFile(new URL('../public/previews/post.zh.webp', import.meta.url))
  await p
    .locator('.grain input[type=file]')
    .setInputFiles({ name: 'sample.webp', mimeType: 'image/webp', buffer: image })
  await p.waitForFunction(() => document.querySelector('.gr-name').textContent === 'sample.webp')
  const settings = await stored(p, 'grain')
  assert.deepEqual(Object.keys(settings).sort(), ['density', 'depth', 'light', 'mode'])
  await download(p, 'export', /Grain-silk\.png$/, [3200, 2007])
  await click(p, 'sample')
  await p.waitForFunction(() => document.querySelector('.gr-name').textContent !== 'sample.webp')
  assert.equal(samplesLoaded, 1, 'Reloading the sample must reuse its original image')
  await select('pollen')
  await click(p, 'donor-2')
  await click(p, 'breed')
  const flower = await stored(p, 'flowers.last')
  await click(p, 'garden')
  await render('garden')
  assert.deepEqual((await stored(p, 'garden')).flower, flower)
  await click(p, 'arrange')
  await click(p, 'kiln')
  await p.waitForSelector('.kiln[data-renderer]')
  await click(p, 'shape-3')
  await click(p, 'glaze-2')
  await click(p, 'garden')
  await render('garden')
  assert.deepEqual((await stored(p, 'garden')).vessel, await stored(p, 'kiln'))
  await click(p, 'season-2')
  await p.locator('.gd-hour input').press('ArrowLeft')
  await drag(p, '.gd-art', [0.53, 0.37], [0.44, 0.4])
  const g = await stored(p, 'garden')
  assert.equal(g.season, 2)
  assert.equal(g.minute, 975)
  assert(g.pan !== 0)
  await download(p, 'export', /Garden-Autumn\.png$/, [3000, 1875])
  await click(p, 'post')
  await p.waitForSelector('.far-write[open]')
  await p.fill('.far-note textarea', '听风与秋色')
  await click(p, 'flip')
  const original = await sampleCard(p)
  assert(new Set(original).size > 50)
  await click(p, 'qr')
  await p.waitForSelector('#phone-link canvas')
  const link = await p.inputValue('#phone-link input')
  const letter = unsealLetter(new URL(link).hash.slice(8))
  assert.equal(letter.world.garden.season, 2)
  assert.equal(letter.world.garden.vessel.glaze, 2)
  assert.deepEqual(letter.world.garden.flower, flower)
  await p.click('#phone-link header button')
  const receiver = await openPage({ viewport: { width: 390, height: 844 }, hasTouch: true })
  await receiver.goto(link)
  await receiver.waitForSelector('.far-write[open]')
  assert.equal(await receiver.inputValue('.far-note textarea'), '听风与秋色')
  await control(receiver, 'flip').tap()
  const received = await sampleCard(receiver)
  const diff = received.reduce((total, v, i) => total + Math.abs(v - original[i]), 0) / received.length
  assert(diff < 3, 'Received postcard colour drift: ' + diff)
  assert.equal(await stored(receiver, 'post.draft'), null)
  await click(receiver, 'close')
  await receiver.locator('.far-header [data-control=garden]').tap()
  await receiver.waitForSelector('.garden[data-renderer]')
  assert.equal((await stored(receiver, 'garden')).pan, g.pan)
  await receiver.close()
  await click(p, 'close')
  await click(p, 'landscape')
  assert.equal((await stored(p, 'post.draft')).world.garden, undefined)
  await click(p, 'undo')
  assert.equal((await stored(p, 'post.draft')).world.garden.season, 2)
  await p.close()
  assert.deepEqual(shaderErrors, [])
  console.log(
    'Shadow projections, Grain photo processing, Garden, PNGs and independently rendered postcards passed',
  )
}
