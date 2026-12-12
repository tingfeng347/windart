import { icon } from '../icons.js'
import { translate } from '../i18n.js'
import './sheet.css'

export function demoButton(lang) {
  const label = translate(lang, 'demos')
  return `<button class="demo-toggle" data-action="demos" aria-label="${label}" title="${label}" aria-haspopup="dialog" aria-controls="demo-menu">${icon('apps')}</button>`
}

// The drawer lives inside the demo so the language and site tabs remain
// available. Only the covered controls become inert.
export function createSheet(host, content, onClose) {
  const shade = document.createElement('div')
  shade.hidden = true
  shade.className = 'shop-shade'
  shade.innerHTML =
    '<aside class="shop-sheet" role="dialog" tabindex="-1"><header><h2></h2><button class="sheet-close">' +
    icon('close') +
    '</button></header><div class="sheet-body"></div><footer></footer></aside>'
  host.append(shade)
  const drawer = shade.firstElementChild
  const closeButton = drawer.querySelector('.sheet-close')
  const body = drawer.querySelector('.sheet-body')
  const footer = drawer.querySelector('footer')
  let previous
  function close() {
    if (shade.hidden) return
    shade.hidden = true
    content.inert = false
    if (previous?.isConnected) previous.focus({ preventScroll: true })
    onClose?.()
  }
  shade.addEventListener('click', (e) => {
    if (e.target === shade || e.target.closest('.sheet-close')) close()
  })
  shade.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') close()
  })
  return {
    get open() {
      return !shade.hidden
    },
    close,
    show(title, html, buttons = '', preserveScroll = false) {
      const top = preserveScroll ? body.scrollTop : 0
      const start = shade.hidden
      if (start) previous = document.activeElement
      const active = drawer.contains(document.activeElement) ? document.activeElement : null
      const focusId = active?.dataset.shop
      shade.hidden = false
      content.inert = true
      closeButton.setAttribute('aria-label', host.lang === 'zh' ? '关闭' : 'Close')
      drawer.setAttribute('aria-label', title)
      drawer.querySelector('h2').textContent = title
      drawer.querySelector('.demo-toggle')?.remove()
      closeButton.insertAdjacentHTML('beforebegin', demoButton(host.lang))
      body.innerHTML = html
      footer.innerHTML = buttons
      footer.hidden = !buttons
      if (start || active) {
        const target = focusId
          ? [...drawer.querySelectorAll('[data-shop]')].find((el) => el.dataset.shop === focusId)
          : null
        ;(target || closeButton).focus({ preventScroll: true })
      }
      body.scrollTop = top
    },
  }
}
export const safeText = (text) =>
  String(text).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  )
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
