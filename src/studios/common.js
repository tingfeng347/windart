import { icon } from '../icons.js'
import { demoButton } from '../shops/sheet.js'
import './common.css'
export { icon, demoButton }
export const choice = (lang) => (zh, en) => (lang === 'zh' ? zh : en)
export const button = (key, glyph, label, text = '') =>
  `<button type="button" data-control="${key}" title="${label}" aria-label="${label}">${glyph ? icon(glyph) : ''}${text ? '<span>' + text + '</span>' : ''}</button>`
export const label = (el, value) => {
  el.title = value
  el.setAttribute('aria-label', value)
}
export function download(blob, name) {
  if (!blob) throw new Error('Empty export')
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = name
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}
export function exportImage(canvas, name) {
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('Image export failed'))
        return
      }
      download(blob, name + '.png')
      resolve()
    }, 'image/png'),
  )
}
export function makeCanvas(w, h = w) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  return canvas
}
export function addNotice(host) {
  const status = document.createElement('output')
  status.className = 'studio-notice'
  status.hidden = true
  host.append(status)
  let timer
  return (message) => {
    status.textContent = message
    status.hidden = false
    clearTimeout(timer)
    timer = setTimeout(() => (status.hidden = true), 2200)
  }
}
export function within(host) {
  return (s) => host.querySelector(s)
}
export function onCommand(host, run) {
  host.addEventListener('click', (e) => {
    const control = e.target.closest('button[data-control]')
    if (control && !control.disabled) run(control.dataset.control, control, e)
  })
}
export function closeOnBackdrop(dialog) {
  dialog.addEventListener('click', (e) => {
    if (e.target !== dialog) return
    const rect = dialog.getBoundingClientRect()
    if (e.clientX < rect.left || e.clientY < rect.top || e.clientX > rect.right || e.clientY > rect.bottom)
      dialog.close()
  })
}
