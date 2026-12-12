import { icon } from './icons.js'
import { storage } from './session.js'
import './theme.css'

const readChoice = () => {
  const value = storage.get('theme')
  return value === 'light' || value === 'dark' ? value : 'system'
}

export const isDark = () => document.documentElement.dataset.theme === 'dark'

// Keep a device's preference separate from its resolved appearance and from
// the lighting / colours saved inside a postcard, print or running game.
export function createTheme(t, onChange) {
  const media = matchMedia('(prefers-color-scheme: dark)')
  const root = document.documentElement
  const tint = document.querySelector('meta[name="theme-color"]')
  const arcade = document.querySelector('#arcade')
  let mode = readChoice()

  function refresh() {
    const dark = isDark()
    const arcadeTint = dark ? '#001a5b' : '#ecf5ff'
    tint.content = arcade.hidden ? getComputedStyle(root).getPropertyValue('--gallery-bg').trim() : arcadeTint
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

  media.addEventListener('change', () => {
    if (mode === 'system') apply()
  })
  window.addEventListener('storage', ({ key }) => {
    if (key === 'pocket.theme' || key == null) {
      mode = readChoice()
      apply()
    }
  })
  apply()
  return { refresh, choose, toggle: () => choose(isDark() ? 'light' : 'dark') }
}
