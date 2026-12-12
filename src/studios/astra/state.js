export const parts = [
  {
    id: 'bracket',
    asset: 'technical-drawing',
    name: ['工程制图', 'Bracket'],
    views: ['', 'section', 'drawing'],
  },
  { id: 'pcb', asset: 'pcb-routing', name: ['PCB 布线', 'PCB layout'], views: ['', 'layers', 'signals'] },
  {
    id: 'flex',
    asset: 'flexible-circuit',
    name: ['柔性电路', 'Flex circuit'],
    views: ['', 'bend', 'pattern'],
  },
]

export function readView(hash) {
  const params = new URLSearchParams(hash.slice(1))
  const part = parts.find(({ id }) => id === params.get('model')) || parts[0]
  const view = Math.max(0, part.views.indexOf(params.get('view')))
  const progress = Number(params.get('progress'))
  const mix =
    view === 1 && params.has('progress') && progress >= 0 && progress <= 100 ? progress / 100 : undefined
  const n = Number(params.get('layer'))
  const layer = part.id === 'pcb' && view === 1 && Number.isInteger(n) && n >= 1 && n <= 8 ? n - 1 : -1
  const time = Number(params.get('t'))
  return {
    part,
    view,
    mix,
    layer,
    video: params.get('mode') === 'video',
    time: Number.isFinite(time) && time > 0 ? time : 0,
  }
}

export function viewHash({ part, view, mix, layer, video, time = 0 }, clipTime = time) {
  if (part === parts[0] && !view && !video) return ''
  const params = new URLSearchParams({ model: part.id })
  if (video) {
    params.set('mode', 'video')
    if (clipTime > 0) params.set('t', clipTime.toFixed(3))
  } else {
    if (view) params.set('view', part.views[view])
    if (mix != null) params.set('progress', Math.round(mix * 1000) / 10)
    if (layer >= 0) params.set('layer', layer + 1)
  }
  return '#' + params
}
