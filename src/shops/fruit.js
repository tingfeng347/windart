import { storage } from '../session.js'
import { icon } from '../icons.js'
import { demoButton, createSheet, safeText, clamp } from './sheet.js'
import './fruit.css'

const product = './shops/fruit/'
const items = [
  {
    name: ['百香果', 'Passion Fruit'],
    bg: '#ffdf18',
    price: 350,
    copy: [
      '70% 黑巧克力薄壳裹着酸甜果冰，一口咬开，百香果籽和浓郁果浆一起涌出来。',
      'Golden passion fruit, crunchy seeds and a tangy centre inside a fine 70% dark chocolate shell.',
    ],
    ingredients: [
      '百香果泥、果浆和果籽、黑巧克力、蔗糖、柠檬汁',
      'Passion fruit purée and seeds, dark chocolate, cane sugar and lemon juice',
    ],
    contains: ['大豆', 'Soya'],
  },
  {
    name: ['野莓', 'Wild Berry'],
    bg: '#ff82a7',
    price: 375,
    copy: [
      '带着冻干果碎的粉色巧克力外壳，搭配草莓果冰和酸甜覆盆子夹心。',
      'A raspberry middle tucked into strawberry ice, with a crunchy pink chocolate coat.',
    ],
    ingredients: [
      '草莓、覆盆子、草莓巧克力、蔗糖和冻干草莓',
      'Strawberries, raspberries, strawberry chocolate, cane sugar and dried berries',
    ],
    contains: ['牛奶', 'Milk'],
  },
  {
    name: ['青柠薄荷', 'Lime Mint'],
    bg: '#a8f483',
    price: 350,
    copy: [
      '青柠的酸爽遇上清凉薄荷，白巧克力薄壳里还有细碎的青柠皮。',
      'Fresh mint leaves and bright lime ice with a ribbon of syrup under citrus white chocolate.',
    ],
    ingredients: [
      '青柠汁、白巧克力、苹果汁、薄荷和青柠皮',
      'Lime juice and zest, white chocolate, apple juice and mint',
    ],
    contains: ['牛奶、大豆', 'Milk and soya'],
  },
  {
    name: ['脆脆芒果', 'Mango Crunch'],
    bg: '#ff9953',
    price: 400,
    copy: [
      '醇厚的芒果果冰中藏着一层果酱，牛奶巧克力的外壳撒满烤杏仁碎。',
      'Soft mango ice with a jammy heart, wrapped in milk chocolate and roasted almonds.',
    ],
    ingredients: [
      '芒果泥、牛奶巧克力、烤杏仁、青柠汁和海盐',
      'Mango purée, milk chocolate, toasted almonds, lime juice and sea salt',
    ],
    contains: ['牛奶、大豆、杏仁', 'Milk, soya and almonds'],
  },
  {
    name: ['黑樱桃', 'Black Cherry'],
    bg: '#bea2ff',
    price: 375,
    copy: [
      '酸樱桃酱穿过深红色的黑樱桃果冰，外层是清脆的 72% 黑巧克力。',
      'Black cherry ice and a tart cherry swirl, sealed with crisp 72% dark chocolate.',
    ],
    ingredients: [
      '黑樱桃泥、酸樱桃、黑巧克力、蔗糖和果胶',
      'Black and sour cherries, dark chocolate, cane sugar and pectin',
    ],
    contains: ['大豆', 'Soya'],
    sold: true,
  },
]
const cost = (n) => '£' + (n / 100).toFixed(2)
const foil = (i) =>
  '<img alt="" draggable="false" width="300" height="720" src="' + product + 'foil' + i + '.webp">'
const sizes = [6, 12, 18]
const countAvailable = items.filter((item) => !item.sold).length
export function createFruit(host, language) {
  let lang = language
  const tr = (cn, en) => (lang === 'zh' ? cn : en)
  const text = (pair) => tr(...pair)
  const name = (i) => text(items[i].name)
  const quantity = items.map(() => 1)
  let current = 0,
    slot = -1,
    panel = '',
    pointer = null,
    delivery = 0,
    day = 1
  const raw = storage.get('fruit', {})
  let box = Array.isArray(raw.slots)
    ? raw.slots.filter((i) => Number.isInteger(i) && items[i] && !items[i].sold).slice(0, 18)
    : []
  let size = sizes.find((n) => n >= box.length && n >= Number(raw.size || 6)) || 18
  let note = typeof raw.note === 'string' ? raw.note.slice(0, 100) : ''
  const total = () => box.reduce((sum, i) => sum + items[i].price, 0)
  const persist = () => storage.set('fruit', { slots: box, size, note })
  const set = (i) => {
    current = (i + items.length) % items.length
    render(true)
  }
  const get = (s) => host.querySelector(s)
  const button = (action, html, css = '', label = '', disabled = false) =>
    '<button data-shop="' +
    action +
    '" class="' +
    css +
    '"' +
    (label ? ' aria-label="' + label + '"' : '') +
    (disabled ? ' disabled' : '') +
    '>' +
    html +
    '</button>'
  const plus = '<span aria-hidden="true">＋</span>'
  const closeText = () => tr('继续选购', 'Keep browsing')
  host.className = 'fruit'
  const page = document.createElement('div')
  page.className = 'shop-page'
  host.append(page)
  const drawer = createSheet(host, page, () => (panel = ''))
  const reduced = matchMedia('(prefers-reduced-motion:reduce)')
  function render(animate = false) {
    host.lang = lang
    const bar = items[current]
    const remaining = 18 - box.length
    const qty = (quantity[current] = clamp(quantity[current], 1, Math.max(1, remaining)))
    const order = bar.sold
      ? button('similar', tr('已售罄 · 试试野莓', 'Sold out · Try Wild Berry'), 'fruit-buy')
      : !remaining
        ? button('box', tr('盒子已满 · 查看盒子', 'Box full · View box'), 'fruit-buy')
        : '<div class="fruit-qty">' +
          button('minus', '−', '', tr('减少数量', 'Decrease quantity'), qty === 1) +
          '<strong>' +
          qty +
          '</strong>' +
          button('plus', '+', '', tr('增加数量', 'Increase quantity'), qty >= remaining) +
          '</div>' +
          button(
            'add',
            '<span>' + tr('加入盒子', 'Add to box') + '</span><b>' + cost(bar.price * qty) + '</b>',
            'fruit-buy',
          )
    const focused = page.contains(document.activeElement) ? document.activeElement.dataset.shop : null
    const base = product + 'name' + current + '.svg'
    const title =
      lang === 'zh'
        ? '<strong class="fruit-cn">' + name(current) + '</strong>'
        : '<img class="fruit-name" alt="' +
          name(current) +
          '" src="' +
          base +
          '"><img class="fruit-line" alt="' +
          name(current) +
          '" src="' +
          product +
          'line' +
          current +
          '.svg">'
    const seal = !current
      ? lang === 'zh'
        ? '<span class="fruit-stamp">人气<br>热卖</span>'
        : '<img class="fruit-stamp" src="' + product + 'seal.svg" alt="Best seller">'
      : ''
    host.style.setProperty('--fruit', bar.bg)
    page.innerHTML = `
      <header class="fruit-nav">
        <div class="fruit-brand"><button class="fruit-logo" aria-label="Fruup!" data-shop="home"><img src="${product}mark.svg" alt="Fruup!"></button>${demoButton(lang)}</div>
        <nav>
          ${button('flavours', tr('口味', 'Flavours'))}
          ${button('story', tr('我们的故事', 'Our story'))}
          ${button('delivery', tr('配送', 'Delivery'))}
        </nav>
        ${button('box', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="m12 2 10 5.5v10L12 23 2 17.5v-10ZM2 7.5 12 13l10-5.5M12 13v10M7 5l10 5v4"/></svg>' + tr('我的盒子', 'My box') + '<strong>' + box.length + '</strong>', 'fruit-box')}
        ${button('menu', '☰', 'fruit-menu', tr('目录', 'Menu'))}
      </header>
      <div class="fruit-stage">
        <div class="fruit-photo"><img draggable="false" alt="${name(current)}" src="${product}ice${current}.webp"></div>
        <div class="fruit-story">
          <div class="fruit-count"><b>✳</b>${tr('鲜果冰棒', 'FRUIT ICE')}<i></i>0${current + 1} / 05</div>
          <div class="fruit-print" aria-live="polite">${title}${seal}</div>
          <p>${text(bar.copy)}</p>
          ${button('ingredients', tr('配料与过敏原', 'Ingredients & allergens') + plus, 'fruit-info')}
          <div class="fruit-order">${order}</div>
        </div>
      </div>
      <div class="fruit-picker">
        ${button('prev', icon('back'), 'fruit-turn', tr('上一个口味', 'Previous flavour'))}
        ${items.map((item, i) => button('flavour-' + i, foil(i), 'fruit-foil' + (i === current ? ' active' : ''), name(i))).join('')}
        ${button('next', icon('back'), 'fruit-turn', tr('下一个口味', 'Next flavour'))}
      </div>`
    if (focused) page.querySelector('[data-shop="' + focused + '"]')?.focus({ preventScroll: true })
    if (animate && !reduced.matches) {
      get('.fruit-photo').animate(
        [
          { opacity: 0.12, transform: 'translate(6%,3%) rotate(10deg) scale(.88)' },
          { opacity: 1, transform: 'translate(0,0) rotate(-1deg) scale(1.015)', offset: 0.76 },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 460, easing: 'cubic-bezier(.2,.72,.24,1)' },
      )
      get('.fruit-print').animate(
        [
          { opacity: 0, transform: 'translateY(10%)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 300, easing: 'ease-out' },
      )
    }
  }
  function flavourList(pick = false) {
    return items
      .map((bar, i) =>
        button(
          (pick ? 'pick-' : 'flavour-') + i,
          foil(i) +
            '<span><b>' +
            name(i) +
            '</b><small>' +
            cost(bar.price) +
            '</small></span>' +
            (bar.sold ? tr('已售罄', 'Sold out') : icon(pick ? 'grid' : 'right')),
          'shop-option',
          '',
          pick && bar.sold,
        ),
      )
      .join('')
  }
  function dateString(plusDays) {
    const date = new Date()
    date.setDate(date.getDate() + plusDays)
    return date.toLocaleDateString(tr('zh-CN', 'en-GB'), { month: 'short', day: 'numeric', weekday: 'short' })
  }
  function deliveryOptions() {
    return (
      '<h3>' +
      tr('配送日期', 'Delivery date') +
      '</h3><div class="fruit-sizes">' +
      [1, 2, 3].map((d) => button('day-' + d, dateString(d), day === d ? 'active' : '')).join('') +
      '</div><h3>' +
      tr('配送时段', 'Time slot') +
      '</h3>' +
      [
        tr('冷藏车 · 10:00 – 13:00', 'Ice van · 10 am – 1 pm'),
        tr('晚间配送 · 17:00 – 20:00', 'Evening · 5 – 8 pm'),
      ]
        .map((title, i) =>
          button(
            'route-' + i,
            '<span>' + (i === delivery ? '● ' : '○ ') + title + '</span>' + cost(i ? 550 : 350),
            'shop-option',
          ),
        )
        .join('')
    )
  }
  function show(which, keep = false) {
    panel = which
    const solid = (action, label) => button(action, label, 'shop-solid')
    const display = (title, body, foot) => drawer.show(title, body, foot, keep)
    const back = solid('close', closeText())
    const noteLabel = tr('礼物留言', 'Gift note')
    const priceLabel =
      '<div class="shop-tally"><span>' + tr('小计', 'Subtotal') + '</span><b>' + cost(total()) + '</b></div>'
    switch (panel) {
      case 'menu':
        return display(
          tr('目录', 'Menu'),
          button('flavours', tr('口味', 'Flavours'), 'shop-option') +
            button('story', tr('我们的故事', 'Our story'), 'shop-option') +
            button('delivery', tr('配送', 'Delivery'), 'shop-option'),
          back,
        )
      case 'flavours':
        return display(tr('所有口味', 'Flavours'), flavourList(), back)
      case 'story':
        return display(
          tr('我们的故事', 'Our story'),
          '<img class="fruit-inside" alt="Fruup!" src="' +
            product +
            'mark.svg"><p>' +
            tr(
              '整颗水果，一层薄巧克力。我们把果泥、脆壳与流心的比例做了五种搭配，每款都保留看得见的果肉或果籽。',
              'Bite through the shell and find a little fruit centre. Five small-batch combinations pair bright fruit, tart swirls and a thin chocolate snap.',
            ) +
            '</p><p>' +
            tr('随心搭一盒，给每位朋友都留一支喜欢的口味。', 'Build a box with something for everyone.') +
            '</p>',
          solid('flavours', tr('挑选口味', 'Explore flavours')),
        )
      case 'ingredients':
        return display(
          name(current),
          '<h3>' +
            tr('主要配料', 'Key ingredients') +
            '</h3><p>' +
            text(items[current].ingredients) +
            '</p><h3>' +
            tr('过敏原', 'Allergens') +
            '</h3><p>' +
            text(items[current].contains) +
            '</p><p class="small">' +
            tr(
              '本页展示虚构商品的配料示例，不能用作真实食品标签。',
              'This demo describes fictional products. Refer to the actual packaging for food information.',
            ) +
            '</p>',
          back,
        )
      case 'delivery':
        return display(
          tr('冷链配送', 'Delivery'),
          '<p>' +
            tr(
              '每盒可装 6、12 或 18 支，自选配送日期和时段。这里可以预览配送费。',
              'Select a delivery window for a six, twelve or eighteen bar box and preview the courier fee.',
            ) +
            '</p>' +
            deliveryOptions(),
          back,
        )
      case 'pick':
        return display(
          tr('选择口味', 'Choose a flavour'),
          flavourList(true),
          solid('box', tr('返回盒子', 'Back to my box')),
        )
      case 'box': {
        const choices = sizes
          .map((n) =>
            button('size-' + n, n + tr(' 支', ' bars'), n === size ? 'active' : '', '', n < box.length),
          )
          .join('')
        const rows = Array.from({ length: size }, (_, i) => {
          const item = box[i]
          return (
            '<div class="fruit-slot">' +
            button(
              'slot-' + i,
              item == null ? plus : foil(item),
              '',
              item == null ? tr('添加口味', 'Add flavour') : name(item),
            ) +
            (item != null
              ? button('remove-' + i, '×', 'remove-slot', tr('移除', 'Remove') + name(item))
              : '') +
            '</div>'
          )
        }).join('')
        const fill =
          box.length < size ? button('fill', tr('混合口味填满剩余位置', 'Fill with a mix'), 'shop-under') : ''
        return display(
          tr('我的盒子', 'My box') + ' · ' + box.length + ' / ' + size,
          '<div class="fruit-sizes">' +
            choices +
            '</div><div class="fruit-slots">' +
            rows +
            '</div>' +
            fill +
            '<div>' +
            button('close', closeText(), 'shop-under') +
            '</div>',
          priceLabel +
            solid(
              box.length < size ? 'fill' : 'checkout',
              box.length < size ? tr('填满盒子', 'Complete my box') : tr('选择配送', 'Choose delivery'),
            ),
        )
      }
      case 'checkout': {
        const amount = total() + (delivery ? 550 : 350)
        return display(
          tr('配送预览', 'Delivery preview'),
          deliveryOptions() +
            '<h3><label for="fruit-note">' +
            noteLabel +
            '</label></h3><textarea id="fruit-note" maxlength="100" placeholder="' +
            tr('选填，最多 100 字', 'Optional, up to 100 characters') +
            '">' +
            safeText(note) +
            '</textarea>' +
            button('box', tr('返回盒子', 'Back to my box'), 'shop-under') +
            '<p class="small">' +
            tr('本地演示，不收款，不配送。', 'Local preview only. No payment or delivery.') +
            '</p>',
          '<div class="shop-tally"><span>' +
            tr('含配送费', 'Including delivery') +
            '</span><b>' +
            cost(amount) +
            '</b></div>' +
            solid('done', tr('完成演示', 'Finish demo')),
        )
      }
      case 'done':
        return display(
          tr('礼盒已配好', 'Your box is ready'),
          '<div class="fruit-summary">' +
            box.map(foil).join('') +
            '</div><p>' +
            box.length +
            tr(' 支 · ', ' bars · ') +
            dateString(day) +
            '</p>' +
            (note ? '<blockquote>' + safeText(note) + '</blockquote>' : '') +
            '<p>' +
            tr('这是本地预览，没有创建真实订单。', 'Preview complete. No order has been placed.') +
            '</p>',
          solid('clear', tr('重新装一盒', 'Build another box')),
        )
    }
  }
  function updateBox() {
    persist()
    render()
    show('box', true)
  }
  host.addEventListener('input', (e) => {
    if (e.target.id === 'fruit-note') {
      note = e.target.value
      persist()
    }
  })
  host.addEventListener('click', (e) => {
    const action = e.target.closest('[data-shop]')?.dataset.shop
    if (!action) return
    const [type, arg] = action.split('-')
    const n = Number(arg)
    switch (type) {
      case 'next':
        return set(current + 1)
      case 'prev':
        return set(current - 1)
      case 'home':
        return set(0)
      case 'similar':
        return set(1)
      case 'flavour':
        drawer.close()
        return set(n)
      case 'close':
        return drawer.close()
      case 'minus':
      case 'plus':
        quantity[current] += type === 'plus' ? 1 : -1
        return render()
      case 'add':
        if (items[current].sold || box.length >= 18) return
        box.push(...Array(Math.min(18 - box.length, quantity[current])).fill(current))
        size = sizes.find((n) => n >= Math.max(size, box.length))
        quantity[current] = 1
        return updateBox()
      case 'clear':
        box = []
        note = ''
        size = 6
        persist()
        drawer.close()
        return render()
      case 'fill':
        while (box.length < size) box.push((current + box.length) % countAvailable)
        return updateBox()
      case 'size':
        size = n
        return updateBox()
      case 'slot':
        slot = Math.min(n, box.length)
        return show('pick')
      case 'pick':
        box[slot] = n
        return updateBox()
      case 'remove':
        box.splice(n, 1)
        return updateBox()
      case 'route':
        delivery = n
        return show(panel, true)
      case 'day':
        day = n
        return show(panel, true)
      default:
        show(type)
    }
  })
  host.addEventListener('keydown', (e) => {
    if (drawer.open || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return
    e.preventDefault()
    set(current + (e.key === 'ArrowRight' ? 1 : -1))
  })
  page.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button') || !e.isPrimary) return
    page.setPointerCapture(e.pointerId)
    pointer = [e.clientX, e.clientY]
  })
  page.addEventListener('pointerup', (e) => {
    if (!pointer) return
    const dx = e.clientX - pointer[0],
      dy = e.clientY - pointer[1]
    pointer = null
    if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy) * 1.5) set(current + (dx < 0 ? 1 : -1))
  })
  page.addEventListener('pointercancel', () => (pointer = null))
  render()
  return {
    setLanguage(value) {
      lang = value
      render()
      if (panel) show(panel, true)
    },
  }
}
