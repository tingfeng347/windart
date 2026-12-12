import { badge, coverArt } from './menu-art.js'
import './menu.css'

// The cover is the selected work's button, moved out of the grid. This keeps
// a single tab stop per work and the keyboard order matches the visible one.
export function createMenu(menu, demos, t) {
  const cover = menu.querySelector('.menu-cover')
  const grid = menu.querySelector('.tabs')
  const language = menu.querySelector('#language')
  const source = document.createElement('a')
  source.id = 'original'
  source.rel = 'noopener noreferrer'
  source.target = '_blank'
  const name = (slug) => (slug === 'arcade' ? 'Pocket Arcade' : t(slug === 'fruup' ? 'iceMenu' : slug))
  let current
  const works = demos.map(({ slug }, i) => {
    const button = document.createElement('button')
    button.dataset.tab = i
    button.innerHTML = `<span class="menu-symbol">${badge(slug)}</span><span class="menu-name"></span>`
    return button
  })
  const art = document.createElement('span')
  art.className = 'menu-print'
  art.innerHTML = coverArt
  const status = document.createElement('span')
  status.className = 'menu-status'
  status.setAttribute('aria-hidden', 'true')

  function translate() {
    menu.querySelector('nav').ariaLabel = t('demos')
    status.textContent = t('currentWork')
    for (const [i, button] of works.entries()) {
      button.querySelector('.menu-name').textContent = name(demos[i].slug)
    }
    source.textContent = t('originalSite') + ' ↗'
  }
  function select(index) {
    works[current]?.removeAttribute('aria-current')
    current = index
    const button = works[index]
    button.setAttribute('aria-current', 'page')
    button.prepend(status, art)
    cover.dataset.work = demos[index].slug
    cover.prepend(button)
    grid.replaceChildren(...works.filter((work) => work !== button))
    const link = demos[index].source
    if (link) {
      source.href = link
      language.before(source)
    } else source.remove()
  }
  menu.addEventListener('keydown', (event) => {
    if (
      !event.target.matches('[data-tab]') ||
      !['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)
    )
      return
    const items = [...menu.querySelectorAll('[data-tab]')]
    const pos = items.indexOf(event.target)
    const last = items.length - 1
    const columns = getComputedStyle(grid).gridTemplateColumns.split(' ').length
    const next = {
      ArrowUp: pos ? Math.max(0, pos - columns) : last,
      ArrowDown: pos ? (pos + columns > last ? 0 : pos + columns) : 1,
      ArrowLeft: pos === 0 ? last : pos - 1,
      ArrowRight: pos === last ? 0 : pos + 1,
      Home: 0,
      End: last,
    }[event.key]
    if (next == null) return
    event.preventDefault()
    items[next].focus()
  })
  select(0)
  return {
    select,
    translate,
    title: () => (demos[current].slug === 'fruup' ? t('ice') : name(demos[current].slug)),
  }
}
