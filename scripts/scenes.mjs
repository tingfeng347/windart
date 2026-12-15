import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

async function drawing(page, name, signature) {
  const [file] = await Promise.all([page.waitForEvent('download'), page.click('.as-model a.save')])
  assert.equal(file.suggestedFilename(), name)
  assert.match(await readFile(await file.path(), 'utf8'), signature)
}

async function modelViewport(p, checkViewport) {
  const canvas = '.as-model .workbench canvas'
  const zoom = '.as-model [data-tool=zoomReset]'
  const title = p.locator('.as-model .model-name')
  await p.setViewportSize({ width: 1220, height: 654 })
  await checkViewport(p, canvas)
  assert(await title.isVisible())
  for (const selector of ['.as-head', '.astra .scene-footer']) {
    const style = await p.locator(selector).evaluate((el) => {
      const css = getComputedStyle(el)
      return [css.backgroundColor, css.borderTopWidth, css.borderBottomWidth]
    })
    assert.deepEqual(style, ['rgba(0, 0, 0, 0)', '0px', '0px'])
  }
  // Wheel over the right-hand description, outside the former 58% canvas.
  await p.mouse.move(1010, 330)
  await p.mouse.wheel(0, -600)
  await p.waitForSelector('.as-model.focused')
  await checkViewport(p, canvas)
  assert(await title.isHidden())
  assert(await p.locator(canvas).evaluate((el) => document.elementFromPoint(1010, 330) === el))
  await p.mouse.wheel(0, -240)
  await p.waitForFunction(
    () => parseInt(document.querySelector('.as-model [data-tool=zoomReset]').textContent) > 300,
  )
  await checkViewport(p, canvas)
  await p.keyboard.down('Shift')
  await p.mouse.down()
  await p.mouse.move(845, 260, { steps: 4 })
  await p.mouse.up()
  await p.keyboard.up('Shift')
  assert.equal(await p.locator(canvas).evaluate((el) => getComputedStyle(el).outlineStyle), 'none')
  assert.equal(await p.locator('.workbench.keyboard-focus').count(), 0)
  await p.click(zoom)
  await title.waitFor()
  assert.equal(await p.innerText(zoom), '100%')
  if (await p.evaluate(() => document.fullscreenEnabled)) {
    const full = '.as-head [data-action=full]'
    await p.click(full)
    await p.waitForSelector('.as-model.focused')
    assert(await p.evaluate(() => document.fullscreenElement?.tagName === 'MAIN'))
    await checkViewport(p, canvas)
    await p.click(full)
    await title.waitFor()
    await p.keyboard.press('f')
    await p.waitForSelector('.as-model.focused')
    await p.keyboard.press('f')
    await title.waitFor()
  }
}

async function modelSnapshot(page) {
  return page.locator('.as-model canvas').evaluate(async (canvas) => {
    await new Promise(requestAnimationFrame)
    await new Promise(requestAnimationFrame)
    const sample = document.createElement('canvas')
    const context = sample.getContext('2d')
    context.drawImage(canvas, 0, 0, sample.width, sample.height)
    const pixels = context.getImageData(0, 0, sample.width, sample.height).data
    if (!pixels.some((value, index) => index % 4 === 3 && value)) throw new Error('Empty model')
    return sample.toDataURL()
  })
}

async function withoutWebGL({ url, openPage, menuAction }) {
  const p = await openPage({ viewport: { width: 390, height: 844 } })
  const films = []
  p.on('request', (request) => {
    if (request.url().endsWith('.mp4')) films.push(request.url())
  })
  await p.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type.includes('webgl') ? null : get.call(this, type, ...args)
    }
  })
  await p.goto(url + '?demo=astra')
  await p.waitForSelector('.astra[data-renderer]')
  assert(await p.isHidden('.as-film video'), 'Opening Astra must keep the interactive model visible')
  const initial = await modelSnapshot(p)
  await p.mouse.move(150, 220)
  await p.mouse.down()
  await p.mouse.move(240, 260)
  await p.mouse.up()
  assert(initial !== (await modelSnapshot(p)), 'Dragging must rotate the bracket')
  for (const part of ['bracket', 'pcb', 'flex']) {
    await p.click('#as-' + part)
    await p.waitForSelector('.astra[data-renderer=canvas][data-part=' + part + ']')
    await p.click('.as-model .views [data-view="1"]')
    const before = await modelSnapshot(p)
    await p.fill('.as-model .parameter', '290')
    assert(before !== (await modelSnapshot(p)), 'Slider must change the ' + part + ' model')
    if (part === 'pcb') {
      await p.click('.layer-list [data-layer="2"]')
      assert.equal(new URL(p.url()).hash, '#model=pcb&view=layers&progress=29&layer=3')
    } else {
      await p.click('.as-model .views [data-view="2"]')
      await p.waitForSelector('.as-model .sheet svg')
    }
  }
  assert.deepEqual(films, [])
  await p.click('.as-switch')
  await p.waitForSelector('.as-film video')
  await p.click('.as-switch')
  await p.waitForSelector('.astra[data-renderer=canvas] .sheet svg')
  await menuAction(p, '[data-tab="14"]')
  await p.waitForSelector('.palmline[data-renderer=fallback] .palm-recovery')
  await p.click('.palm-recovery [data-action=gallery]')
  await p.waitForSelector('#gallery[open]')
  await p.close()
}

async function recoverModel({ url, openPage }) {
  const page = await openPage()
  const route = '**/astra/bracket.bin*'
  await page.route(route, (request) => request.abort())
  await page.goto(url + '?demo=astra#model=bracket&view=section&progress=42')
  await page.waitForSelector('.astra[data-renderer=error] .as-status button')
  assert(await page.isHidden('.as-film video'))
  await page.click('#as-pcb')
  await page.waitForSelector('.astra[data-part=pcb] .as-model .views')
  await page.click('#as-bracket')
  await page.waitForSelector('.as-status button')
  await page.unroute(route)
  await page.click('.as-status button')
  await page.waitForSelector('.astra[data-renderer=webgl] .as-model canvas')
  await page.click('.as-model .views [data-view="1"]')
  await page.fill('.as-model .parameter', '420')
  const loss = await page.evaluateHandle(() => {
    const context = document.querySelector('.as-model canvas').getContext('webgl2')
    const extension = context.getExtension('WEBGL_lose_context')
    extension?.loseContext()
    return extension
  })
  if (await loss.evaluate((extension) => !!extension)) {
    await page.waitForSelector('.astra[data-renderer=canvas]')
    assert.equal(await page.inputValue('.as-model .parameter'), '420')
    const before = await modelSnapshot(page)
    await page.fill('.as-model .parameter', '610')
    assert(before !== (await modelSnapshot(page)), 'Section must still move during WebGL loss')
    await loss.evaluate((extension) => extension.restoreContext())
    await page.waitForSelector('.astra[data-renderer=webgl]')
    assert.equal(await page.inputValue('.as-model .parameter'), '610')
    assert.equal(new URL(page.url()).hash, '#model=bracket&view=section&progress=61')
  }
  assert.equal(await page.getAttribute('.as-film video', 'src'), null)
  await page.close()
}

export async function scenes(helpers) {
  const { url, openPage, openMenu, menuAction, checkViewport } = helpers
  await withoutWebGL(helpers)
  const p = await openPage({ viewport: { width: 1100, height: 690 } })
  const assets = []
  p.on('request', (request) => {
    const { pathname } = new URL(request.url())
    if (/^\/(astra|palmline)\//.test(pathname)) assets.push(pathname)
  })
  await p.goto(url + '?gallery=new')
  await p.waitForSelector('#gallery[open]')
  assert.deepEqual(assets, [], 'Gallery covers must not preload models, videos or city textures')
  if (!(await p.evaluate(() => Boolean(document.createElement('canvas').getContext('webgl2'))))) {
    await p.close()
    console.log('Astra interactive Canvas and Palmline recovery passed. WebGL 2 unavailable in this browser.')
    return
  }

  await recoverModel(helpers)
  await p.click('#gallery [data-project=astra]')
  await p.waitForSelector('.astra[data-renderer=webgl]')
  await checkViewport(p, '.astra .shop-page')
  const extraFrames = await p.evaluate(async () => {
    const frame = () => new Promise(requestAnimationFrame)
    await document.fonts.ready
    await frame()
    await frame()
    const panel = document.querySelector('.as-model .title-block')
    const gl = document.querySelector('.as-model canvas').getContext('webgl2')
    const clear = gl.clear
    let draws = 0
    gl.clear = function (mask) {
      draws++
      return clear.call(this, mask)
    }
    panel.style.height = panel.offsetHeight + 2 + 'px'
    await frame()
    await frame()
    gl.clear = clear
    panel.style.height = ''
    return draws
  })
  assert.equal(extraFrames, 0, 'Unchanged layout redrew the static Astra model')
  const meshes = () => assets.filter((path) => path.endsWith('.bin')).sort()
  assert.deepEqual(meshes(), ['/astra/bracket.bin', '/astra/edges.bin'])
  assert(!assets.some((path) => path.endsWith('.mp4') || path.startsWith('/palmline/')))
  await drawing(p, 'rear-bracket.step', /^ISO-10303-21/)
  await p.click('.as-model [data-tool=notes]')
  await p.click('.as-model [data-spot="0"]')
  await p.waitForSelector('.as-model .back-to-model')
  await p.keyboard.press('Escape')
  await p.waitForSelector('.as-model .back-to-model', { state: 'hidden' })
  const view = (i) => p.click('.as-model .views [data-view="' + i + '"]')
  await view(2)
  await drawing(p, 'rear-bracket.svg', /<svg/)
  await p.click('#as-pcb')
  await p.waitForSelector('.astra[data-renderer=webgl][data-part=pcb]')
  await view(1)
  await p.fill('.as-model .parameter', '370')
  const layer = '.layer-list [data-layer="2"]'
  await p.click(layer)
  assert.equal(new URL(p.url()).hash, '#model=pcb&view=layers&progress=37&layer=3')
  await p.reload()
  await p.waitForSelector(layer + '[aria-pressed=true]')
  assert.equal(meshes().length, 2, 'A shared PCB view must not request the bracket mesh')
  assert.equal(await p.inputValue('.as-model .parameter'), '370')
  await drawing(p, 'pcb-L3.svg', /<svg/)
  for (const [width, height] of [
    [390, 844],
    [568, 320],
  ]) {
    await p.setViewportSize({ width, height })
    await checkViewport(p, '.astra .shop-page')
    await checkViewport(p, '.as-model .workbench canvas')
    await p.click('.as-model [data-tool=in]')
    await checkViewport(p, '.as-model .workbench canvas')
    await p.click('.as-model [data-tool=zoomReset]')
    await p.click(layer)
  }
  await p.click('#as-flex')
  await p.waitForSelector('.astra[data-renderer=webgl][data-part=flex]')
  await modelViewport(p, checkViewport)
  await p.setViewportSize({ width: 568, height: 320 })
  await view(1)
  await p.click('.as-switch')
  const video = p.locator('.as-film video')
  if (await video.evaluate((v) => v.canPlayType('video/mp4; codecs="avc1.42E01E"'))) {
    await p.waitForFunction(() => Number.isFinite(document.querySelector('.as-film video').duration))
    await p.selectOption('.as-film select', '1.5')
    assert.equal(await video.evaluate((v) => v.playbackRate), 1.5)
    await video.evaluate((v) => v.play())
    await openMenu(p)
    assert(await video.evaluate((v) => v.paused))
    await p.keyboard.press('Escape')
    await p.waitForFunction(() => !document.querySelector('.as-film video').paused)
    const clip = new URL(p.url())
    clip.hash = 'model=bracket&mode=video&t=2.750'
    await p.goto(clip.href)
    await p.waitForSelector('.astra[data-part=bracket] .as-film video')
    await p.waitForFunction(() => {
      const film = document.querySelector('.as-film video')
      return film.readyState >= 2 && Math.abs(film.currentTime - 2.75) < 0.05
    })
  }
  await menuAction(p, '[data-tab="14"]')
  await p.waitForSelector('.palmline[data-renderer=webgl]', { timeout: 45000 })
  assert.equal(new URL(p.url()).hash, '')
  assert(await video.evaluate((v) => v.paused))
  await checkViewport(p, '.palmline .shop-page')
  const pedal = await p.locator('[data-drive=KeyW]').boundingBox()
  await p.mouse.move(pedal.x + pedal.width / 2, pedal.y + pedal.height / 2)
  await p.mouse.down()
  await p.waitForFunction(() => Number(document.querySelector('#palm-speed').textContent) > 0)
  await p.mouse.up()
  await p.setViewportSize({ width: 390, height: 844 })
  await checkViewport(p, '.palmline .shop-page')
  await p.click('#palm-radar')
  await p.waitForSelector('#palm-map')
  await p.click('[data-panel=options]')
  await p.emulateMedia({ colorScheme: 'dark' })
  await p.waitForFunction(() => document.querySelector('#palm-lighting').value === '1')
  await p.selectOption('#palm-lighting', '3')
  await p.emulateMedia({ colorScheme: 'light' })
  await p.waitForSelector('html[data-theme=light]')
  assert.equal(await p.inputValue('#palm-lighting'), '3')
  await p.click('[data-panel=trips]')
  assert.equal(await p.locator('#palm-taskList .trip').count(), 4)
  await p.click('[data-panel=garage]')
  await p.click('#palm-colors button:nth-child(2)')
  const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('pocket.palmline')))
  assert.equal(saved.cash, 1850)
  assert.equal(saved.paint, saved.owned[1])
  await menuAction(p, '#language')
  await p.waitForSelector('#palm-menu[open] #palm-garage')
  assert.equal(await p.innerText('#palm-menuTitle'), 'Garage')
  await menuAction(p, '[data-tab="13"]')
  await p.waitForSelector('.astra[data-renderer=video]')
  assert.equal(await p.locator('#palm-menu[open]').count(), 0)
  await menuAction(p, '[data-tab="14"]')
  await p.waitForSelector('#palm-menu[open] #palm-garage')
  await p.setViewportSize({ width: 1100, height: 690 })
  await p.keyboard.press('Escape')
  const city = p.locator('#palm-city')
  const cityOutline = () => city.evaluate((el) => getComputedStyle(el).outlineStyle)
  await p.waitForSelector('#palm-city:focus')
  assert.equal(await cityOutline(), 'none', 'resuming should leave the road borderless')
  await p.keyboard.press('r')
  await p.keyboard.press('f')
  await p.waitForSelector('#palm-cluster[hidden]', { state: 'attached' })
  await p.keyboard.press('r')
  await city.click()
  await p.keyboard.down('w')
  await p.waitForFunction(() => Number(document.querySelector('#palm-speed').textContent) > 0)
  await p.keyboard.up('w')
  assert.equal(await cityOutline(), 'none', 'driving after a canvas click should leave the road borderless')
  await menuAction(p, '[data-action=gallery]')
  await p.waitForSelector('#gallery[open]')
  await p.goto(url + '?demo=palmline')
  await p.waitForSelector('.palmline[data-renderer=webgl]', { timeout: 45000 })
  assert.equal(await p.innerText('#palm-cash'), '$1,850')
  await p.click('#palm-pause')
  await p.click('[data-panel=garage]')
  assert.equal(await p.getAttribute('#palm-colors button:nth-child(2)', 'aria-pressed'), 'true')
  await p.close()
  console.log(
    'Astra models, downloads, shared layers and video, Palmline driving, garage and recovery passed',
  )
}
