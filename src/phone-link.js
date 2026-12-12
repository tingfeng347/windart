import { icon } from './icons.js'
import './phone-link.css'

const githubPages = import.meta.env.VITE_GITHUB_PAGES === 'true'

// An address is requested only when the visitor asks for a QR code and the
// current hostname would point back at the scanning device itself.
async function mobileURL(link) {
  if (!['localhost', '127.0.0.1', '[::1]'].includes(link.hostname)) return link
  const result = await fetch('./api/lan', { cache: 'no-store' })
  if (!result.ok || !result.headers.get('Content-Type')?.includes('application/json'))
    throw Error('No LAN address')
  const { origin } = await result.json()
  const mobile = new URL(origin)
  if (mobile.protocol !== 'http:' || !/^\d+\.\d+\.\d+\.\d+$/.test(mobile.hostname))
    throw Error('Invalid LAN address')
  const url = new URL(link)
  url.host = mobile.host
  return url
}

export async function phoneLink(language, link) {
  const t = (zh, en) => (language === 'zh' ? zh : en)
  const dialog = document.createElement('dialog')
  dialog.id = 'phone-link'
  dialog.setAttribute('aria-labelledby', 'phone-title')
  const isLetter = link.hash.startsWith('#letter=')
  const instructions = githubPages
    ? t('用手机相机扫码，或复制下方链接。', 'Scan with your phone camera or copy the link below.')
    : t('用同一局域网内的设备扫码，电脑需保持运行。', 'Scan on the same local network. Keep this computer running.')
  const linkLabel = githubPages ? t('分享链接', 'Share link') : t('局域网链接', 'Local network link')
  dialog.innerHTML = `<header>
    <h2 id="phone-title">${isLetter ? t('扫码收明信片', 'Scan to open the postcard') : t('在手机上打开', 'Open on your phone')}</h2>
    <button aria-label="${t('关闭', 'Close')}">${icon('close')}</button>
    </header>
    <div class="phone-code"></div>
    <p>${instructions}${isLetter ? t('二维码含留言和作品设置。', ' The code includes your note and artwork settings.') : ''}</p>
    <div class="phone-url" hidden>
      <input type="text" aria-label="${linkLabel}" readonly>
      <button>${t('复制', 'Copy')}</button>
    </div>
    <output role="status">${t('正在生成…', 'Preparing…')}</output>`
  document.querySelector('main').append(dialog)
  dialog.querySelector('header button').onclick = () => dialog.close()
  dialog.addEventListener('close', () => dialog.remove(), { once: true })
  dialog.addEventListener('click', (e) => {
    if (e.target !== dialog) return
    const b = dialog.getBoundingClientRect()
    if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) dialog.close()
  })
  dialog.showModal()
  const status = dialog.querySelector('output')
  try {
    const url = githubPages ? link : await mobileURL(link)
    if (!dialog.open) return
    const field = dialog.querySelector('input')
    field.value = url.href
    field.onfocus = () => field.select()
    dialog.querySelector('.phone-url').hidden = false
    dialog.querySelector('.phone-url button').onclick = async () => {
      try {
        await navigator.clipboard.writeText(url.href)
        status.textContent = githubPages ? t('已复制链接', 'Link copied') : t('已复制局域网链接', 'Local network link copied')
      } catch {
        field.focus()
        field.select()
        status.textContent = t('请复制上方选中的链接', 'Copy the selected link above')
      }
    }
    try {
      const { default: qr } = await import('qrcode')
      const canvas = document.createElement('canvas')
      canvas.setAttribute('aria-label', t('扫码打开', 'Scan to open'))
      await qr.toCanvas(canvas, url.href, { scale: 7, margin: 4, errorCorrectionLevel: 'M' })
      // qrcode also sets inline CSS dimensions. Keep the high-resolution
      // bitmap but let the dialog fit the full quiet zone on every screen.
      canvas.style.removeProperty('width')
      canvas.style.removeProperty('height')
      dialog.querySelector('.phone-code').append(canvas)
      status.textContent = ''
    } catch {
      status.textContent = t('无法生成二维码，可复制链接。', 'QR unavailable. Copy the link instead.')
    }
  } catch {
    dialog.querySelector('p').hidden = true
    status.textContent = t(
      '没有可用的局域网地址。请连接 Wi-Fi，并使用局域网服务打开此页。',
      'No local network address. Connect to Wi-Fi and open this page from the LAN server.',
    )
  }
}
