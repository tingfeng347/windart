import { clamp } from './materials.js'

// Project real model coordinates. Lines live in SVG, with keyboard-operable
// HTML buttons for the detail views so a mouse is not required for inspection.
export function clearNotes(ui) {
  ui.noteCanvas.replaceChildren()
  ui.spots.replaceChildren()
}

export function drawNotes(ui, data, pivot, camera, width, height, area, translate, tr) {
  const svg = ui.noteCanvas
  if (svg.children.length !== data.length) {
    svg.innerHTML = data.map(() => '<g><path/><circle class="halo" r="5"/><circle r="2.2"/></g>').join('')
    ui.spots.innerHTML = data.map((_, i) => `<button data-spot="${i}"></button>`).join('')
  }
  const portrait = area.width < 540
  const margin = portrait ? 9 : area.width * 0.019
  const minMargin = area.x + margin
  const topInset = area.y + 22
  const yLimit = Math.max(topInset, area.y + area.height - 22)
  const endX = area.x + area.width - margin
  const labels = data
    .map(({ at, side, label, rise }, i) => {
      const p = at.clone().applyMatrix4(pivot.matrixWorld).project(camera)
      const x = ((p.x + 1) * width) / 2,
        y = ((1 - p.y) * height) / 2
      const button = ui.spots.children[i]
      label = translate(label)
      if (label !== button.textContent) {
        button.textContent = label
        button.title = tr('查看细节', 'Inspect') + ' · ' + label
      }
      const w = button.offsetWidth
      let sign = side ?? (x < endX * 0.5 ? -1 : 1)
      if (x < w + minMargin + 15) sign = 1
      if (x > endX - w - 15) sign = -1
      const yy = clamp(y + (rise ?? -0.045) * area.height, topInset, yLimit)
      return { i, x, y, sign, yy, w, button }
    })
    .sort((a, b) => a.yy - b.yy)

  const placed = []
  for (const { i, x, y, sign, yy, w, button } of labels) {
    const group = svg.children[i]
    const hide = x < 0 || x > width || y < 0 || y > height
    group.style.display = hide ? 'none' : ''
    button.style.visibility = hide ? 'hidden' : ''
    if (hide) continue
    const [line, ring, dot] = group.children
    const left = sign < 0
    const len = portrait ? 24 : area.width * 0.06
    const px = clamp(x + sign * len, minMargin + (left ? w : 0), endX - (left ? 0 : w))
    const bx = left ? px - w : px
    const separation = button.offsetHeight + 7
    // The nearest open spot is either the desired Y or just beyond a label
    // that occupies this horizontal span. Avoid snapping back to the top edge.
    const neighbours = placed.filter((b) => bx < b.right && bx + w > b.left)
    const candidates = [yy, ...neighbours.flatMap((b) => [b.y - separation, b.y + separation])]
    const by =
      candidates
        .filter(
          (v) =>
            v >= topInset && v <= yLimit && neighbours.every((b) => Math.abs(v - b.y) >= separation - 0.01),
        )
        .sort((a, b) => Math.abs(a - yy) - Math.abs(b - yy))[0] ?? yy
    placed.push({ y: by, left: bx - 4, right: bx + w + 4 })
    button.style.transform = `translate(${bx}px, ${by - button.offsetHeight * 0.5}px)`
    line.setAttribute('d', `M${x} ${y} L${px - sign * len * 0.32} ${by} H${px}`)
    for (const node of [ring, dot]) {
      node.setAttribute('cx', x)
      node.setAttribute('cy', y)
    }
  }
}
