import './library.css'

// Each row represents one scanline. The first colour is the game's accent.
const icons = {
  'Astra Adventures': [
    '...aa..........',
    '...waa.........',
    '...aaaa...a....',
    '...adddaaaa....',
    '.aaawdccwwwaa..',
    'ccwadcddaawwwaa',
    '.aaawaaaaa.....',
    '...aawaa.......',
    '...aa..........',
  ],
  Mossbound: [
    '.aaa.....aaa.',
    'aawaa...aawaa',
    'aaaaaa.aaaaaa',
    '..aahaaahaa..',
    '...aaaaaaa...',
    '..awdaaadwa..',
    '..awdaaadwa..',
    '..aaaaaaaha..',
    '...hhaahhh...',
    '..aa.....aa..',
  ],
  'Neon Maze': [
    'ccccccccccccc',
    'c....c......c',
    'c.ca.c.cccc.c',
    'c.aa...c....c',
    'c.cccccc.cccc',
    'c....c...ar.c',
    'cccc.c.ccaa.c',
    'c....c......c',
    'ccccccccccccc',
  ],
  'Sunset Skip': [
    '.....aaa.....',
    '...aaaaaaa...',
    '..awwawaaaa..',
    '..aaaaaaara..',
    '...rrrrrrr...',
    '.cc..www..cc.',
    'cwwcccccwwwcc',
    '..cchhhccc...',
    '.hhh...hhh...',
  ],
  'Glow Grove': [
    '.aa.......aa.',
    'awaa.....aawa',
    'aaaa..a..aaaa',
    '.aaa.dad.aaa.',
    '..aawwwwwaa..',
    '..cc.awa.cc..',
    '.ccc.waw.ccc.',
    '..c...w...c..',
  ],
  'Neon Drive': [
    '...aaaaaaa...',
    '..awhhhhhaa..',
    '.awhhhhhhdda.',
    '.aaaaaaaaaaa.',
    'awwwaaaaawwwa',
    'aaaddddddaaaa',
    'daacccccccaad',
    'dd.........dd',
  ],
  'Polar Post': [
    '...ddddd...',
    '..dccchdd..',
    '.dcwwwwwdd.',
    '.dwdwwwdwd.',
    '.dwwwrrwwd.',
    'ccwwrrrwwcc',
    'chwwwwwwwhc',
    '.dawwwwwad.',
    '..ddddddd..',
    '.rrr...rrr.',
  ],
  'Lunar Guard': [
    '....aaaa.....',
    '..aawwaaaa...',
    '.awaaaaahha..',
    '.awaaraaaaacc',
    'aaaaaaacccch.',
    'aaacccchhha..',
    'ccchhhhhha...',
    '.hhhaaaa.....',
  ],
  'Bento Beat': [
    '....rrrrr....',
    '..rraaaaarr..',
    '.rwwwwwwwwar.',
    'awwwwwwwwwwwa',
    'awwwddddwwwwa',
    'awwwddddwwwwa',
    '.awwddddwwwa.',
    '..hhhhhhhhh..',
  ],
  'Cloud Chaser': [
    '.....wwww....',
    '....wwwwww...',
    '..wwwwwwwww..',
    '.wwwwwwwwwwa.',
    'wwwwdwwwdwwwa',
    'awwwwwdwwwwaa',
    '.aaaaaaaaaaa.',
    '...c..c..c...',
  ],
  'Sand Vault': [
    '...aaaaaaa...',
    '..awwaaaara..',
    '.awwaaaarrrr.',
    'aaaawwwwaaaaa',
    '.raawaawaaar.',
    '..raawaawar..',
    '...raaawar...',
    '....raaar....',
    '.....rar.....',
    '......r......',
  ],
  'Bubble Reef': [
    '.....aaa.....',
    '...aawwwaa..w',
    '..awwwaaaha.w',
    'waawwaaaaah..',
    'wwaawdwaaah..',
    'waaawdwaraah.',
    '..haaaaaahhh.',
    '...hhhhhhh...',
  ],
}

function icon({ title, color }) {
  const rows = icons[title] ?? icons['Astra Adventures']
  const palette = { a: color, w: '#fffdf0', d: '#071739', c: '#41e5ff', r: '#f15e24', h: '#467fcc' }
  const pixels = rows
    .map((row, y) =>
      Array.from(row, (key, x) =>
        key === '.' ? '' : `<rect x="${x}" y="${y}" width="1" height="1" fill="${palette[key]}"/>`,
      ).join(''),
    )
    .join('')
  return `<svg viewBox="0 0 ${rows[0].length} ${rows.length}" aria-hidden="true" shape-rendering="crispEdges">${pixels}</svg>`
}

const repeat = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join('')

// Draw in the cartridge's local coordinates. The two shells, PCB and LCD
// occupy separate depth planes so they move relative to one another on drag.
function cartridge() {
  const outline = 'M5 0H207Q210 0 210 3V13H225Q228 13 228 16V283Q228 287 224 287H5Q0 287 0 282V5Q0 0 5 0Z'
  const shell = `
    <path d="${outline}" fill="var(--lib-side, #092361)"/>
    <path d="${outline}" fill="url(#lib-hatch)"/>
    ${repeat(3, (i) => `<path d="${outline}" transform="translate(${i * 2 + 2} 1)" stroke-opacity=".45"/>`)}
    <path d="${outline}" transform="translate(7 2) scale(.968 .995)" fill="url(#lib-enamel)"/>
    <path d="M11 282V7H202M205 8V18H222V282H11" stroke-opacity=".8"/>`
  return `<div class="lib-model">
    <svg aria-hidden="true" class="lib-back" viewBox="0 0 430 410">
      <defs>
        <pattern id="lib-hatch" patternUnits="userSpaceOnUse" width="4" height="4">
          <path d="M-1 1L1 -1 M0 4L4 0 M3 5L5 3" stroke="var(--lib-hatch, #a6caff)" stroke-width=".55"/>
        </pattern>
        <linearGradient id="lib-enamel" x2="1" y2="1">
          <stop stop-color="var(--lib-high, #113c91)"/><stop offset=".33" stop-color="var(--lib-mid, #0a2d7b)"/><stop offset="1" stop-color="var(--lib-low, #061f5d)"/>
        </linearGradient>
        <linearGradient id="lib-metal">
          <stop stop-color="var(--lib-contact, #f0f6ff)"/><stop offset=".28" stop-color="var(--lib-shadow, #7295d6)"/><stop offset="1" stop-color="var(--lib-shine, #ccdcff)"/>
        </linearGradient>
      </defs>
      <g transform="matrix(1 -.093 0 1 21 58)" stroke-width=".78">
        ${shell}
        <path d="M13 62H220V243H13ZM88 16V62M20 22H77V28H20ZM82 22H140V28H82ZM144 22H200V28H144Z"/>
        ${[17, 198].map((x) => `<ellipse cx="${x}" cy="35" rx="5.2" ry="6"/><circle cx="${x}" cy="35" r="2"/>`).join('')}
        <path d="M20 22H77V28H20ZM82 22H140V28H82ZM144 22H200V28H144Z" fill="url(#lib-hatch)" opacity=".7"/>
      </g>
      <path d="M25 54V27M244 14V4M26 34L99 27M169 21L242 14"/>
      <path d="M25 34l7 -3v4ZM242 14l-7 -1v4Z" fill="currentColor"/>
      <text x="134" y="26" transform="rotate(-5 134 26)">57.00 mm</text>
      <path d="M33 65L172 103M229 46L377 84M30 344L172 386" stroke-dasharray="1 3"/>
    </svg>
    <svg aria-hidden="true" class="lib-pcb" viewBox="0 0 430 410">
      <g transform="matrix(1 -.093 0 1 105 137)">
        <path d="M0 0H164V222H0Z" fill="var(--lib-board, #12317e)"/><path d="M3 3H161V220H3Z"/>
        <path d="M7 34H157V184H7Z" fill="var(--lib-trace, #0c2a72)"/>
        <path d="M18 40H65V108H18Z" fill="var(--lib-chip, #031848)"/>
        <path d="M36 71H55M36 74H54M36 77H50"/>
        ${repeat(16, (i) => `<path d="M14 ${42 + 4 * i}h3v2h-3Z M4 ${17 + 11 * i}h2v2H4Z"/>`)}
        ${repeat(9, (i) => `<path d="M${9 + i * 9} 12h5v4h-5Z m2 4v13 M${9 + i * 9} 12v-3"/>`)}
        ${repeat(4, (i) => `<path d="M15 ${131 + 11 * i}h6v3h-6Z M${22 + i * 10} 126h6v4h-6Z"/>`)}
        ${repeat(
          26,
          (i) => `<path d="M${5 + 6 * i} 183h4v37h-4Z" fill="url(#lib-metal)"/>
          <path d="M${7 + 6 * i} 183v-14l-3 -4v-6"/>`,
        )}
      </g>
    </svg>
    <div class="lib-front">
      <svg aria-hidden="true" viewBox="0 0 430 410">
        <g transform="matrix(1 -.093 0 1 165 100)" stroke-width="1.1">
          ${shell}
          <path d="M13 9H203V19H221V282H13Z" fill="url(#lib-hatch)" stroke="none" opacity=".16"/>
          ${repeat(3, (i) => `<path transform="translate(0 ${i * 24})" d="M9 20L21 33V49L9 36Z" fill="url(#lib-hatch)"/>`)}
          <path d="M9 120H6V286M221 286V121H227"/>
          <path d="M32 25L41 20H196L203 28V43Q203 69 176 69H40L32 62Z" fill="var(--lib-slot, #071c54)"/>
          <path d="M32 25L41 20H196L203 28V43Q203 69 176 69H40L32 62Z
            M42 31H193V43Q193 58 177 58H42Z" fill="url(#lib-hatch)" fill-rule="evenodd"/>
          <path d="M32 25L42 31L41 20M32 62L42 58L40 69M196 20L193 31L203 28M193 43L203 43M188 54L196 62"/>
          <text class="lib-logo" x="118" y="53" textLength="139" lengthAdjust="spacingAndGlyphs">MODRETRO</text>
          <rect x="30" y="80" width="175" height="173" rx="9" fill="var(--lib-bezel, #041945)" stroke-width="1.6"/>
          <rect x="34" y="82" width="168" height="169" rx="7"/>
          <rect x="38" y="84" width="160" height="165" rx="3"/>
          <path d="M103 258H132Q137 258 132 263L119 280Q117 282 115 280L102 263Q98 258 103 258Z
            M104 261H130L117 277Z" fill="url(#lib-hatch)" fill-rule="evenodd"/>
        </g>
        <path d="M381 82L418 78M398 366L418 364M411 79V190M411 237V364"/>
        <path d="M411 79l2 8h-4ZM411 364l2 -8h-4Z" fill="currentColor"/>
        <text x="414" y="214" transform="rotate(-90 414 214)">65.03 mm</text>
      </svg>
      <div class="lib-lcd"><canvas width="640" height="576"></canvas></div>
    </div>
  </div>`
}

function setupTilt(area) {
  const model = area.querySelector('.lib-model')
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)')
  let start
  function reset() {
    start = null
    model.style.transform = ''
    area.classList.remove('is-held')
  }
  area.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0) return
    area.setPointerCapture(e.pointerId)
    start = { x: e.clientX, y: e.clientY }
    area.classList.add('is-held')
  })
  area.addEventListener('pointermove', (e) => {
    if (!e.isPrimary || (!start && (e.pointerType !== 'mouse' || reduceMotion.matches))) return
    const rect = area.getBoundingClientRect()
    const origin = start || { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }
    const range = start ? 160 : 16
    const x = Math.max(-38, Math.min(38, ((origin.y - e.clientY) * range) / rect.height))
    const y = Math.max(-62, Math.min(62, ((e.clientX - origin.x) * range) / rect.width))
    model.style.transform = `rotateX(${x}deg) rotateY(${y}deg)`
  })
  area.addEventListener('pointerleave', () => {
    if (!start) reset()
  })
  area.addEventListener('lostpointercapture', reset)
}

const labels = {
  en: {
    heading: 'Games',
    number: 'No.',
    title: 'Game',
    genre: 'Type',
    play: 'Play',
    resume: 'Resume',
    back: 'Back',
    sound: 'Mute sound',
    unmute: 'Turn on sound',
    cartridge: 'Cartridge preview. Drag to rotate.',
  },
  zh: {
    heading: '游戏库',
    number: '编号',
    title: '游戏',
    genre: '类型',
    play: '开始',
    resume: '继续',
    back: '返回',
    sound: '静音',
    unmute: '开启声音',
    cartridge: '卡带预览，可拖动旋转。',
  },
}

const number = (i) => String(i + 1).padStart(2, '0')

export function createLibrary(element, { games, canResume, onSelect, onPlay, onBack, onSound }) {
  element.innerHTML = `
    <div class="lib-bar">
      <button class="lib-back-button"><svg viewBox="0 0 24 24"><path d="M21 12H3M11 4L3 12L11 20"/></svg></button>
      <span class="lib-heading"></span>
      <span class="lib-brand">Pocket Arcade</span>
      <button class="lib-sound"><svg viewBox="0 0 24 24">
        <path d="M1 8.5H6L13 3V21L6 15.5H1Z"/>
        <path class="lib-waves" d="M16 8Q20 12 16 16M19 4Q28 12 19 20"/>
        <path class="lib-cross" d="M17 9L23 15M17 15L23 9"/>
      </svg></button>
    </div>
    <div class="lib-body">
      <div class="lib-table">
        <div class="lib-columns" aria-hidden="true"><span></span><span></span><span></span></div>
        ${games
          .map(
            (g, i) => `<button class="lib-row">
          <span>${number(i)}</span>${icon(g)}<span class="lib-name"></span><span class="lib-type"></span>
        </button>`,
          )
          .join('')}
      </div>
      <div class="lib-preview" role="img">${cartridge()}</div>
      <svg aria-hidden="true" class="lib-guides">
        <path fill="none" stroke="var(--accent)" stroke-width="1.1"/>
        <circle r="2.5" fill="currentColor"/>
      </svg>
      <div class="lib-status">
        <span class="lib-count"></span><span class="lib-title" aria-live="polite"></span>
        <button class="lib-play"><svg viewBox="0 0 12 14"><path d="M1 1L11 7L1 13Z"/></svg><span></span></button>
      </div>
    </div>`
  const get = (selector) => element.querySelector(selector)
  element.style.setProperty('--lib-rows', games.length)
  element.style.setProperty('--lib-half', Math.ceil(games.length / 2))
  const rows = Array.from(element.querySelectorAll('.lib-row'))
  const sound = get('.lib-sound')
  let lang = 'en',
    current = 0,
    muted = false
  const title = (i) => (lang === 'zh' && games[i].titleZh) || games[i].title

  // Measure in local CSS pixels, independent of the device pixel ratio or tilt.
  const preview = get('.lib-preview'),
    model = get('.lib-model')
  const wire = get('.lib-guides path'),
    pin = get('.lib-guides circle')
  function connect() {
    if (!preview.clientWidth || !wire.getClientRects().length) return
    const row = rows[current]
    const startY = row.offsetTop + row.offsetHeight / 2
    const x = preview.offsetLeft + model.offsetLeft + (model.offsetWidth * 107) / 430
    const y = model.offsetTop + (model.offsetHeight * 246) / 410
    const elbow =
      startY < preview.offsetHeight - 6
        ? x - (model.offsetWidth * 95) / 430
        : (get('.lib-table').offsetWidth + preview.offsetLeft) / 2
    const bend = Math.min(26, Math.abs(y - startY)) * Math.sign(y - startY)
    wire.setAttribute(
      'd',
      `M${get('.lib-table').offsetWidth} ${startY}H${elbow}V${y - bend}L${elbow + Math.abs(bend)} ${y}H${x}`,
    )
    pin.setAttribute('cx', x)
    pin.setAttribute('cy', y)
  }
  new ResizeObserver(connect).observe(preview)

  function select(i) {
    current = i
    rows.forEach((row, n) => {
      row.setAttribute('aria-pressed', n === current)
      row.classList.toggle('has-save', canResume(n))
      row.title = canResume(n) ? labels[lang].resume + ' · ' + title(n) : title(n)
    })
    if (rows.includes(document.activeElement)) rows[i].focus({ preventScroll: true })
    get('.lib-play span').textContent = labels[lang][canResume(i) ? 'resume' : 'play']
    get('.lib-count').textContent = `${number(i)} / ${games.length}`
    get('.lib-title').textContent = title(i)
    connect()
  }

  function setMuted(value) {
    muted = value
    sound.setAttribute('aria-label', muted ? labels[lang].unmute : labels[lang].sound)
    sound.classList.toggle('is-muted', muted)
  }

  function setLanguage(language) {
    lang = language
    const ui = labels[lang]
    element.lang = lang
    get('.lib-back-button').setAttribute('aria-label', ui.back)
    get('.lib-preview').setAttribute('aria-label', ui.cartridge)
    get('.lib-heading').textContent = ui.heading
    get('.lib-play span').textContent = ui.play
    const columns = get('.lib-columns').children
    columns[0].textContent = ui.number
    columns[1].textContent = ui.title
    columns[2].textContent = ui.genre
    rows.forEach((row, i) => {
      row.querySelector('.lib-name').textContent = title(i)
      row.querySelector('.lib-type').textContent = (lang === 'zh' && games[i].genreZh) || games[i].genre
    })
    select(current)
    setMuted(muted)
  }

  rows.forEach((row, i) => row.addEventListener('click', () => (i === current ? onPlay() : onSelect(i))))
  get('.lib-back-button').addEventListener('click', () => onBack())
  get('.lib-play').addEventListener('click', () => onPlay())
  sound.addEventListener('click', () => onSound())
  setupTilt(preview)
  setLanguage(lang)
  return { select, setMuted, setLanguage, canvas: get('canvas') }
}
