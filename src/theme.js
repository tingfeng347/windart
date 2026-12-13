import { icon } from './icons.js'
import { storage } from './session.js'
import './theme.css'

const readChoice = () => {
  const value = storage.get('theme')
  return value === 'light' || value === 'dark' ? value : 'system'
}

export const isDark = () => document.documentElement.dataset.theme === 'dark'
const readPalette = () => (storage.get('arcade.palette') === 'blueprint' ? 'blueprint' : 'print')

// Keep a device's preference separate from its resolved appearance and from
// the lighting / colours saved inside a postcard, print or running game.
export function createTheme(t, onChange, redrawArcade) {
  const media = matchMedia('(prefers-color-scheme: dark)')
  const root = document.documentElement
  const tint = document.querySelector('meta[name="theme-color"]')
  const arcade = document.querySelector('#arcade')
  const swatches = arcade.querySelectorAll('[data-palette-choice]')
  const swap = document.querySelector('#actions [data-palette-choice]')
  arcade.dataset.palette = readPalette()
  let mode = readChoice()

  function refresh() {
    const dark = isDark()
    const print = arcade.dataset.palette === 'print'
    if (arcade.hidden) tint.content = getComputedStyle(root).getPropertyValue('--gallery-bg').trim()
    else if (print) tint.content = dark ? '#100604' : '#fff0d4'
    else tint.content = dark ? '#001a5b' : '#ecf5ff'
    const printName = t(dark ? 'gilt' : 'vermilion')
    swap.dataset.paletteChoice = print ? 'blueprint' : 'print'
    swap.title = swap.ariaLabel = t('swapPalette') + ' · ' + (print ? t('blueprint') : printName)
    for (const button of swatches) {
      const palette = button.dataset.paletteChoice
      const name = palette === 'print' ? printName : t('blueprint')
      button.querySelector('span').textContent = name
      button.title = button.ariaLabel = t('arcadePalette') + ' · ' + name
      button.setAttribute('aria-pressed', String(arcade.dataset.palette === palette))
    }
    for (const button of document.querySelectorAll('[data-action="toggleTheme"]')) {
      button.title = button.ariaLabel = t(dark ? 'useLight' : 'useDark')
      button.innerHTML = icon(dark ? 'sun' : 'moon')
    }
    for (const button of document.querySelectorAll('[data-theme-choice]'))
      button.setAttribute('aria-pressed', String(button.dataset.themeChoice === mode))
  }

  function apply() {
    const dark = mode === 'system' ? media.matches : mode === 'dark'
    const changed = root.dataset.theme != null && isDark() !== dark
    root.dataset.theme = dark ? 'dark' : 'light'
    root.dataset.themeMode = mode
    refresh()
    if (changed) onChange(dark)
  }

  function choose(value) {
    mode = value
    storage.set('theme', value)
    apply()
  }

  function setPalette(value) {
    if (arcade.dataset.palette === value) return
    arcade.dataset.palette = value
    refresh()
    redrawArcade()
  }
  function choosePalette(value) {
    storage.set('arcade.palette', value)
    setPalette(value)
  }

  media.addEventListener('change', () => {
    if (mode === 'system') apply()
  })
  window.addEventListener('storage', ({ key }) => {
    if (key === 'pocket.arcade.palette' || key == null) setPalette(readPalette())
    if (key === 'pocket.theme' || key == null) {
      mode = readChoice()
      apply()
    }
  })
  apply()
  return { refresh, choose, choosePalette, toggle: () => choose(isDark() ? 'light' : 'dark') }
}
