import { icon } from './icons.js'
import { translate } from './i18n.js'
import { phoneLink } from './phone-link.js'
import { isDark } from './theme.js'
import './gallery.css'

// Screenshots are captured from clean sessions. No live rendering or access to
// the user's saved designs is needed to show the entire collection.
const collection = [
  ['astra', '切开金属支架，逐层拆看电路板', 'Slice a metal bracket and peel back eight PCB layers'],
  ['palmline', '沿海岸兜风，停下车去沙滩寻宝', 'Cruise the coast and hunt for treasure on foot'],
  ['shadow', '转动雕塑，让碎影拼成一只燕子', 'Turn a sculpture until its shadow takes flight'],
  ['grain', '把照片变成可以拨动的微粒', 'Turn a photo into particles that dance at your touch'],
  ['garden', '在花窗前插一枝花，寄出江南四季', 'Arrange flowers by a moon window and send the view'],
  ['pollen', '让两种花粉长出一朵新花', 'Cross two flowers and keep the seed'],
  ['groove', '把鼓点写在黑胶唱片上', 'Draw a beat on a vinyl record'],
  ['post', '画一条山脊，寄一张有声音的明信片', 'Sketch a skyline and send a musical postcard'],
  ['gravity', '拖动星核，倒转十秒星光', 'Bend starlight and wind back ten seconds'],
  ['kiln', '拉坯、上釉，带走一个三维模型', 'Shape and glaze a vessel, then export its mesh'],
  ['metro', '铺轨开车，让小岛九站互通', 'Link nine stations across a harbour town'],
  ['press', '从一张折纸里读出两句话', 'Hide two messages in one folded print'],
  ['arcade', '组装掌机，挑一款游戏开玩', 'Build a handheld and play twelve games'],
  ['bay', '定制货架的尺寸、饰面和陈列', 'Design a shelving system down to the finish'],
  ['fruup', '挑选口味，装一盒冰棒', 'Mix flavours and pack a box of ice pops'],
]
const categories = [
  ['all', '全部', 'All', collection.map(([id]) => id)],
  ['new', '新作', 'New', ['astra', 'palmline', 'shadow', 'grain', 'garden']],
  [
    'create',
    '创作',
    'Create',
    ['astra', 'shadow', 'grain', 'garden', 'pollen', 'groove', 'post', 'kiln', 'press'],
  ],
  ['play', '游玩', 'Play', ['palmline', 'gravity', 'metro', 'arcade']],
  ['shop', '商店', 'Shops', ['bay', 'fruup']],
]
export function createGallery(dialog, openDemo, toggleLanguage) {
  const requested = new URLSearchParams(location.search).get('gallery')
  let filter = categories.some(([id]) => id === requested) ? requested : 'all'
  let language
  const preview = (id) => './previews/' + id + '.' + language + (isDark() ? '.dark.webp' : '.webp')
  const project = () => categories.find((c) => c[0] === filter)[3]
  // Native lazy loading reaches the bottom of this short grid on desktop.
  // Request the first row immediately, then stay about one photo ahead.
  const upcoming = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting || !dialog.open || !dialog.contains(target)) continue
        const card = target.closest('[data-project]')
        if (card.hidden) continue
        target.src = preview(card.dataset.project)
        upcoming.unobserve(target)
      }
    },
    { root: dialog, rootMargin: '240px 0px' },
  )
  dialog.addEventListener('close', () => {
    if (!dialog.open) upcoming.disconnect()
  })
  function loadCovers() {
    upcoming.disconnect()
    const ids = project()
    for (const card of dialog.querySelectorAll('[data-project]')) {
      const id = card.dataset.project
      const img = card.querySelector('img')
      const index = ids.indexOf(id)
      card.hidden = index < 0
      if (img.getAttribute('src') === preview(id)) continue
      if (card.hidden) {
        img.removeAttribute('src')
        continue
      }
      if (index < 3) img.src = preview(id)
      else upcoming.observe(img)
    }
  }
  const render = (lang) => {
    language = lang
    const t = (zh, en) => (lang === 'zh' ? zh : en)
    const tr = (key) => translate(lang, key)
    const idx = lang === 'zh' ? 1 : 2
    const mode = dialog.querySelector(':focus')?.dataset.show
    const label = t('随机打开', 'Surprise me')
    const github = t(
      '在 GitHub 上为 WindArt 点 Star（新标签页）',
      'Star WindArt on GitHub (opens in a new tab)',
    )
    dialog.innerHTML = `
     <div class="showcase">
      <header>
        <div class="showcase-title">
         ${icon('windart')}
         <h1 id="gallery-title" tabindex="-1">${t('互动作品集', 'Playground')}</h1>
        </div>
        <div class="showcase-tools">
         <button data-show="random" aria-label="${label}" title="${label}">${icon('random')}<span>${label}</span></button>
         <button data-show="qr" aria-label="${t('手机扫码', 'Scan on phone')}" title="${t('手机扫码', 'Scan on phone')}">${icon('qr')}</button>
         <button data-action="toggleTheme"></button>
         <button data-show="language" aria-label="${tr('language')}">${icon('globe')}${t('EN', '中文')}</button>
         <a href="https://github.com/tingfeng347/windart" target="_blank" rel="noopener noreferrer" aria-label="${github}" title="${github}">${icon('github')}</a>
         <button data-show="close" aria-label="${tr('close')}">${icon('close')}</button>
        </div>
      </header>
      <nav aria-label="${t('筛选作品', 'Filter projects')}">${categories.map((c) => `<button data-mode="${c[0]}" aria-pressed="${c[0] === filter}">${c[idx]}<small>${c[3].length}</small></button>`).join('')}</nav>
      <div class="showcase-grid" data-filter="${filter}">
       ${collection
         .map((entry, i) => {
           const id = entry[0]
           const name = id === 'arcade' ? 'Pocket Arcade' : tr(id === 'fruup' ? 'ice' : id)
           return `<a href="?demo=${id}&amp;lang=${language}" data-project="${id}">
          <div class="showcase-photo"><img alt="" width="1100" height="690" decoding="async"></div>
          <div class="showcase-label"><span>${String(i + 1).padStart(2, '0')}</span><h2>${name}</h2>${icon('arrow')}</div>
          <p>${entry[idx]}</p></a>`
         })
         .join('')}
      </div>
     </div>`
    loadCovers()
    if (mode) dialog.querySelector('[data-show="' + mode + '"]')?.focus({ preventScroll: true })
  }
  function select(slug) {
    dialog.close()
    openDemo(slug)
  }
  dialog.addEventListener('click', (e) => {
    const item = e.target.closest('[data-mode],[data-show],[data-project]')
    if (!item || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
    const { show, mode, project: id } = item.dataset
    if (id) {
      e.preventDefault()
      select(id)
    } else if (mode) {
      filter = mode
      dialog.querySelector('.showcase-grid').dataset.filter = mode
      for (const el of dialog.querySelectorAll('[data-mode]'))
        el.setAttribute('aria-pressed', String(el === item))
      loadCovers()
      dialog.scrollTop = 0
    } else if (show === 'qr') {
      const url = new URL(location.href)
      url.hash = ''
      url.search = ''
      url.searchParams.set('gallery', filter)
      url.searchParams.set('lang', language)
      phoneLink(language, url)
    } else if (show === 'random') {
      const choices = project()
      select(choices[Math.floor(Math.random() * choices.length)])
    } else if (show === 'close') dialog.close()
    else if (show === 'language') toggleLanguage()
  })
  return {
    show(lang) {
      if (lang !== language) render(lang)
      else loadCovers()
      dialog.showModal()
      dialog.querySelector('h1').focus({ preventScroll: true })
      dialog.scrollTop = 0
    },
    setLanguage(lang) {
      if (dialog.open) render(lang)
    },
    setTheme() {
      if (dialog.open) loadCovers()
    },
  }
}
