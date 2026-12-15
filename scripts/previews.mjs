// Capture the actual local demos with clean storage, without any user drafts.
// npm run previews builds once for capture and again to include the new assets.
import { once } from 'node:events'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { createArcadeServer } from './serve.mjs'

const root = new URL('../public/previews/', import.meta.url)
const server = await createArcadeServer({ address: () => '127.0.0.1' })
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const browser = await chromium.launch(
  process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' },
)
try {
  await mkdir(root, { recursive: true })
  const slugs = [
    'astra',
    'palmline',
    'shadow',
    'grain',
    'garden',
    'pollen',
    'groove',
    'post',
    'gravity',
    'kiln',
    'metro',
    'press',
    'arcade',
    'bay',
    'fruup',
  ]
  for (const slug of slugs) {
    if (process.argv.length > 2 && !process.argv.slice(2).includes(slug)) continue
    const p = await browser.newPage({
      viewport: { width: 1100, height: 690 },
      reducedMotion: 'reduce',
      colorScheme: 'light',
    })
    if (slug === 'arcade')
      await p.addInitScript(() => localStorage.setItem('pocket.arcade.palette', JSON.stringify('blueprint')))
    const cdp = await p.context().newCDPSession(p)
    for (const lang of ['zh', 'en']) {
      const view = slug === 'astra' ? '#model=pcb&view=layers' : ''
      await p.goto('http://127.0.0.1:' + server.address().port + '/?demo=' + slug + '&lang=' + lang + view)
      await p.waitForSelector(
        slug === 'arcade' ? '#arcade[data-renderer][data-palette=blueprint]' : '#shop .shop-page',
      )
      // Palmline's recovery screen uses the existing cover. Never capture it
      // (or Astra's fallback video) as the next model preview.
      if (slug === 'astra' || slug === 'palmline')
        await p.waitForSelector('.' + slug + '[data-renderer=webgl]', { timeout: 45000 })
      else if (['bay', 'pollen', 'gravity', 'kiln', 'shadow', 'grain', 'garden'].includes(slug))
        await p.waitForSelector('.' + slug + '[data-renderer]')
      await p.evaluate(async () => {
        await Promise.all(
          Array.from(document.images)
            .filter((i) => i.offsetWidth > 0)
            .map((i) => i.decode().catch(() => {})),
        )
        await document.fonts.ready
      })
      for (const colorScheme of ['light', 'dark']) {
        await p.emulateMedia({ colorScheme })
        await p.waitForSelector('html[data-theme="' + colorScheme + '"]')
        await p.waitForTimeout(460)
        const shot = await cdp.send('Page.captureScreenshot', { format: 'webp', quality: 86 })
        const bytes = Buffer.from(shot.data, 'base64')
        if (bytes.length < 8000) throw new Error('Unexpectedly small preview for ' + slug)
        const suffix = colorScheme === 'dark' ? '.dark.webp' : '.webp'
        await writeFile(new URL(slug + '.' + lang + suffix, root), bytes)
      }
    }
    await p.close()
    console.log('Captured ' + slug)
  }
} finally {
  await browser.close()
  server.close()
  server.closeAllConnections()
}
