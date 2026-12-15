import { randomBytes } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { realpath, stat } from 'node:fs/promises'
import { createServer } from 'node:http'
import { networkInterfaces } from 'node:os'
import { extname, join, resolve, sep } from 'node:path'
import { pipeline } from 'node:stream/promises'
import { fileURLToPath } from 'node:url'
import { createGzip } from 'node:zlib'

const dist = fileURLToPath(new URL('../dist/', import.meta.url))
const maxBytes = 128 * 1024
const maxItems = 64
const lifespan = 5 * 60 * 1000
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.jpg': 'image/jpeg',
  '.step': 'model/step',
  '.mp4': 'video/mp4',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.bin': 'application/octet-stream',
}

function lanAddress() {
  const entries = Object.entries(networkInterfaces()).flatMap(([name, addresses]) =>
    addresses
      .filter(
        (info) =>
          info.family === 'IPv4' &&
          !info.internal &&
          /^(?:192\.168\.|10\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(info.address),
      )
      .map((info) => ({ name, address: info.address })),
  )
  // Prefer physical Ethernet / Wi-Fi over VPNs and virtual adapters.
  return (entries.find((item) => /^(en|eth|wl|wi-fi)/i.test(item.name)) ?? entries[0])?.address
}

function json(res, status, payload) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
  res.end(JSON.stringify(payload))
}

function sameOrigin(req) {
  const { host, origin, 'sec-fetch-site': site } = req.headers
  if (site && site !== 'same-origin' && site !== 'none') return false
  const { localAddress, localPort } = req.socket
  const port = localPort === 80 ? '' : ':' + localPort
  const validHost = ['localhost', '127.0.0.1', '[::1]', localAddress].some((name) => host === name + port)
  if (!validHost) return false
  // Browsers omit Origin on most same-origin GETs but send it on JSON POSTs.
  return (!origin && req.method === 'GET') || origin === 'http://' + host
}

async function readSave(req) {
  if (Number(req.headers['content-length']) > maxBytes) return
  const chunks = []
  let bytes = 0
  for await (const part of req.iterator({ destroyOnReturn: false })) {
    bytes += part.length
    if (bytes > maxBytes) return
    chunks.push(part)
  }
  const raw = Buffer.concat(chunks, bytes)
  try {
    const save = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(raw))
    if (save && typeof save === 'object' && !Array.isArray(save)) return raw
  } catch {
    /* invalid JSON */
  }
  return null
}

function acceptsGzip(header = '') {
  return header.split(',').some((entry) => {
    const [encoding, weight = '1'] = entry.trim().toLowerCase().split(/\s*;\s*q=/)
    return encoding === 'gzip' && Number(weight) > 0
  })
}

async function sendFile(req, res, root, pathname) {
  if (!['GET', 'HEAD'].includes(req.method)) return json(res, 405, { error: 'method' })
  if (pathname === '/') pathname = '/index.html'
  const type = types[extname(pathname)]
  if (
    !type ||
    pathname.includes('\\') ||
    pathname.includes('\0') ||
    pathname.split('/').some((segment) => segment.startsWith('.'))
  ) {
    return json(res, 404, { error: 'not_found' })
  }
  // Verify the resolved destination too, including any intermediate symlinks.
  const file = await realpath(join(root, pathname))
  if (!file.startsWith(root + sep)) return json(res, 404, { error: 'not_found' })
  const info = await stat(file)
  if (!info.isFile()) return json(res, 404, { error: 'not_found' })
  // Vite changes the URL of a fingerprinted asset when its contents change.
  // Public models, textures and the HTML keep stable URLs across builds.
  const tag = `W/"${info.size}-${info.mtimeMs}"`
  const fingerprinted = /^\/assets\/[^/]+-[\w-]{8}\.(js|css|woff2?)$/.test(pathname)
  const headers = {
    'Cache-Control': fingerprinted ? 'public, max-age=31536000, immutable' : 'no-cache',
    ETag: tag,
  }
  // Astra serves raw vertex data. The Arcade mesh is already gzip-packed.
  const compressible =
    info.size >= 1024 &&
    (type.startsWith('text/') ||
      type === 'font/ttf' ||
      type === 'image/svg+xml' ||
      type === 'model/step' ||
      (type === 'application/octet-stream' && pathname.startsWith('/astra/')))
  if (compressible) headers.Vary = 'Accept-Encoding'
  const validators = req.headers['if-none-match']?.split(',').map((value) => value.trim())
  if (validators?.some((value) => value === '*' || value === tag || value === tag.slice(2))) {
    res.writeHead(304, headers)
    return res.end()
  }
  headers['Content-Type'] = type
  if (compressible && acceptsGzip(req.headers['accept-encoding'])) {
    headers['Content-Encoding'] = 'gzip'
    res.writeHead(200, headers)
    if (req.method === 'HEAD') return res.end()
    return pipeline(createReadStream(file), createGzip({ level: 4 }), res)
  }
  headers['Content-Length'] = info.size
  // A player can seek without downloading the entire film, including on iOS.
  if (type === 'video/mp4') {
    headers['Accept-Ranges'] = 'bytes'
    const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range)
    if (req.method === 'GET' && range && (range[1] || range[2])) {
      const start = range[1] ? Number(range[1]) : Math.max(0, info.size - Number(range[2]))
      const end = range[1] && range[2] ? Math.min(info.size - 1, Number(range[2])) : info.size - 1
      if (start > end) {
        res.writeHead(416, { 'Content-Range': 'bytes */' + info.size })
        return res.end()
      }
      headers['Content-Range'] = `bytes ${start}-${end}/${info.size}`
      headers['Content-Length'] = end - start + 1
      res.writeHead(206, headers)
      return pipeline(createReadStream(file, { start, end }), res)
    }
  }
  res.writeHead(200, headers)
  if (req.method === 'HEAD') return res.end()
  await pipeline(createReadStream(file), res)
}

export async function createArcadeServer({ directory = dist, address = lanAddress, now = Date.now } = {}) {
  const root = await realpath(directory)
  const saves = new Map()
  function prune() {
    const time = now()
    for (const [id, item] of saves) if (item.expiry <= time) saves.delete(id)
  }
  function lanOrigin(req) {
    const local = req.socket.localAddress
    const ip = local.startsWith('127.') || local.includes(':') ? address() : local
    return ip ? `http://${ip}:${req.socket.localPort}` : null
  }
  async function handoff(req, res, path) {
    if (!sameOrigin(req)) return json(res, 403, { error: 'origin' })
    if (path === '/api/lan' && req.method === 'GET') {
      // The QR code and its private letter fragment stay entirely in the browser.
      const origin = lanOrigin(req)
      return origin ? json(res, 200, { origin }) : json(res, 503, { error: 'no_lan' })
    }
    if (path === '/api/handoff' && req.method === 'POST') {
      if (req.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') {
        return json(res, 415, { error: 'content_type' })
      }
      const raw = await readSave(req)
      if (raw === undefined) {
        res.setHeader('Connection', 'close')
        return json(res, 413, { error: 'too_large' })
      }
      if (!raw) return json(res, 400, { error: 'invalid_save' })
      // A phone may already be using a different local interface. Keep that route.
      const origin = lanOrigin(req)
      if (!origin) return json(res, 503, { error: 'no_lan' })
      prune()
      if (saves.size >= maxItems) return json(res, 429, { error: 'full' })
      const id = randomBytes(24).toString('base64url')
      saves.set(id, { raw, expiry: now() + lifespan })
      return json(res, 201, { url: `${origin}/#join=${id}` })
    }
    const match = /^\/api\/handoff\/([A-Za-z0-9_-]{32})$/.exec(path)
    if (match && req.method === 'GET') {
      const item = saves.get(match[1])
      saves.delete(match[1])
      if (item && item.expiry > now()) {
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
        return res.end(item.raw)
      }
    }
    return json(res, 404, { error: 'not_found' })
  }

  const server = createServer({ requestTimeout: 15000 }, async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'no-referrer')
    try {
      const pathname = decodeURIComponent(req.url.split('?')[0])
      if (pathname.startsWith('/api/')) await handoff(req, res, pathname)
      else await sendFile(req, res, root, pathname)
    } catch (error) {
      if (res.headersSent) return res.destroy()
      if (error instanceof URIError) return json(res, 400, { error: 'bad_url' })
      if (['ENOENT', 'EISDIR', 'ENOTDIR', 'EACCES', 'ELOOP'].includes(error.code)) {
        return json(res, 404, { error: 'not_found' })
      }
      json(res, 500, { error: 'server_error' })
    }
  })
  const timer = setInterval(prune, 30_000).unref()
  server.on('close', () => {
    clearInterval(timer)
    saves.clear()
  })
  return server
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT ?? 4173)
  const server = await createArcadeServer()
  server.listen(port, '0.0.0.0', () => {
    const lan = lanAddress()
    const active = server.address().port
    console.log(`WindArt  http://localhost:${active}/`)
    if (lan) console.log(`LAN      http://${lan}:${active}/`)
  })
}
