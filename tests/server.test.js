import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { createArcadeServer } from '../scripts/serve.mjs'

async function fixture(t, opts = {}) {
  const base = await mkdtemp(join(tmpdir(), 'pocket-arcade-'))
  const directory = join(base, 'dist')
  await mkdir(directory)
  await writeFile(join(directory, 'index.html'), '<title>Arcade</title>')
  await writeFile(join(base, 'private.js'), 'private')
  await symlink(join(base, 'private.js'), join(directory, 'link.js'))
  const server = await createArcadeServer({ directory, address: () => '192.168.1.9', ...opts })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve))
    await rm(base, { force: true, recursive: true })
  })
  const port = server.address().port
  const origin = 'http://127.0.0.1:' + port
  const api = origin + '/api/handoff'
  const post = (body = '{}', headers = {}) =>
    fetch(api, {
      method: 'POST',
      body,
      headers: { 'Content-Type': 'application/json', origin, ...headers },
    })
  const claim = (url) => fetch(api + '/' + url.split('#join=')[1])
  return { origin, post, claim, api, port, directory }
}

test('serves the formats referenced by the bundled font styles', async (t) => {
  const { origin, directory } = await fixture(t)
  for (const format of ['woff', 'woff2', 'ttf']) {
    const file = 'type.' + format
    await writeFile(join(directory, file), 'font data')
    const reply = await fetch(origin + '/' + file)
    assert.equal(reply.status, 200)
    assert.equal(reply.headers.get('content-type'), 'font/' + format)
    assert.equal(await reply.text(), 'font data')
  }
})

test('serves local textures, STEP downloads and seekable engineering videos', async (t) => {
  const { origin, directory } = await fixture(t)
  for (const [ext, type] of [
    ['step', 'model/step'],
    ['jpg', 'image/jpeg'],
    ['mp4', 'video/mp4'],
  ]) {
    await writeFile(join(directory, 'sample.' + ext), '0123456789')
    const info = await fetch(origin + '/sample.' + ext, { method: 'HEAD' })
    assert.equal(info.headers.get('content-type'), type)
    if (ext === 'mp4') assert.equal(info.headers.get('accept-ranges'), 'bytes')
  }
  const get = (spec) => fetch(origin + '/sample.mp4', { headers: { range: 'bytes=' + spec } })
  for (const [range, clipped, expected] of [
    ['0-1', '0-1', '01'],
    ['3-6', '3-6', '3456'],
    ['7-', '7-9', '789'],
    ['-4', '6-9', '6789'],
    ['8-15', '8-9', '89'],
  ]) {
    const reply = await get(range)
    assert.equal(reply.status, 206)
    assert.equal(reply.headers.get('content-range'), 'bytes ' + clipped + '/10')
    assert.equal(await reply.text(), expected)
  }
  assert.equal((await get('10-')).status, 416)
})

test('a QR preview gets only the LAN origin and rejects cross-origin requests', async (t) => {
  const { origin, port } = await fixture(t)
  const url = origin + '/api/lan'
  const reply = await fetch(url)
  assert.equal(reply.status, 200)
  assert.equal(reply.headers.get('cache-control'), 'no-store')
  assert.deepEqual(await reply.json(), { origin: 'http://192.168.1.9:' + port })
  assert.equal((await fetch(url, { headers: { origin: 'https://example.org' } })).status, 403)
  const offline = await fixture(t, { address: () => undefined })
  assert.equal((await fetch(offline.origin + '/api/lan')).status, 503)
})

test('serves only files inside the built site, including HEAD requests', async (t) => {
  const { origin } = await fixture(t)
  const page = await fetch(origin)
  assert.equal(page.status, 200)
  assert.equal(await page.text(), '<title>Arcade</title>')
  const head = await fetch(origin + '/index.html?v=1', { method: 'HEAD' })
  assert.match(head.headers.get('content-type'), /text\/html/)
  assert.equal(await head.text(), '')
  for (const path of ['/private.js', '/%2E%2E%2Fprivate.js', '/link.js', '/index.html%00.js']) {
    assert.equal((await fetch(origin + path)).status, 404)
  }
})

test('a local client receives a LAN URL and only one claimant gets the save', async (t) => {
  const { post, claim, port } = await fixture(t)
  const save = {
    level: 4,
    game: '霓虹飞驰',
    history: [
      [1, 0],
      [3, 8],
    ],
  }
  const result = await post(JSON.stringify(save))
  assert.equal(result.status, 201)
  assert.equal(result.headers.get('cache-control'), 'no-store')
  const { url } = await result.json()
  assert.equal(new URL(url).origin, 'http://192.168.1.9:' + port)
  assert.match(new URL(url).hash, /^#join=[\w-]{32}$/)
  const pair = await Promise.all([claim(url), claim(url)])
  assert.deepEqual(pair.map((r) => r.status).sort(), [200, 404])
  const success = pair.find((r) => r.ok)
  assert.deepEqual(await success.json(), save)
  assert.equal(success.headers.get('cache-control'), 'no-store')
})

test('rejects cross-site or non-JSON uploads and never consumes a token cross-site', async (t) => {
  const { post, api, claim } = await fixture(t)
  const origin = 'https://example.org'
  assert.equal((await post('{}', { origin })).status, 403)
  assert.equal((await post('{}', { 'Content-Type': 'text/plain' })).status, 415)
  assert.equal((await post('not-json')).status, 400)
  assert.equal((await post('[]')).status, 400)
  assert.equal((await post('null')).status, 400)
  const { url } = await (await post()).json()
  const path = api + '/' + url.split('#join=')[1]
  assert.equal((await fetch(path, { headers: { origin } })).status, 403)
  assert.equal((await claim(url)).status, 200)
})

test('limits saves by bytes, including when Content-Length is absent', async (t) => {
  const { post, api, origin } = await fixture(t)
  const full = JSON.stringify({ x: 'a'.repeat(128 * 1024 - 8) })
  assert.equal((await post(full)).status, 201)
  assert.equal((await post(full + ' ')).status, 413)
  const chunked = await fetch(api, {
    method: 'POST',
    duplex: 'half',
    headers: { origin, 'Content-Type': 'application/json' },
    body: new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode(full))
        controller.enqueue(new TextEncoder().encode(' '))
        controller.close()
      },
    }),
  })
  assert.equal(chunked.status, 413)
})

test('storage is bounded and five-minute expiry frees capacity', async (t) => {
  let time = 0
  const { post, claim } = await fixture(t, { now: () => time })
  const { url } = await (await post()).json()
  for (let i = 1; i < 64; i++) assert.equal((await post()).status, 201)
  time += 299999
  assert.equal((await post()).status, 429)
  time += 1
  assert.equal((await claim(url)).status, 404)
  assert.equal((await post()).status, 201)
})

test('missing local network does not return an unusable loopback QR code', async (t) => {
  const { post } = await fixture(t, { address: () => undefined })
  const response = await post()
  assert.equal(response.status, 503)
  assert.deepEqual(await response.json(), { error: 'no_lan' })
})
