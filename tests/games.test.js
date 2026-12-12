import test from 'node:test'
import assert from 'node:assert/strict'
import { createGame, games } from '../src/games.js'

// A recording LCD makes the last rendered frame comparable without a GPU or
// system fonts. Replay frames before the last one must never touch the LCD.
function recordingLCD() {
  const commands = []
  const gradient = { addColorStop: (at, color) => commands.push('stop', at, color) }
  const ctx = {
    createLinearGradient: () => gradient,
    createRadialGradient: () => gradient,
    fillRect(...args) {
      commands.push('rect', this.fillStyle === gradient ? 'gradient' : this.fillStyle, ...args)
    },
    fillText(...args) {
      commands.push('text', this.fillStyle, ...args)
    },
  }
  return { getContext: () => ctx, commands }
}

test('the library has a bilingual name, genre and control hint for each game', () => {
  assert.equal(games.length, 12)
  assert.equal(new Set(games.map((game) => game.title)).size, games.length)
  assert.equal(new Set(games.map((game) => game.titleZh)).size, games.length)
  for (const game of games) {
    for (const field of ['title', 'genre', 'hint']) {
      assert.match(game[field], /[a-z]/i)
      assert.match(game[field + 'Zh'], /\p{Script=Han}/u)
    }
  }
})

for (const [index, game] of games.entries()) {
  test(game.title + ' reproduces the same score, end state and LCD from the same inputs', () => {
    const screen = recordingLCD()
    const replayScreen = recordingLCD()
    const sounds = []
    const live = createGame(screen, index)
    const restored = createGame(replayScreen, index, (...args) => sounds.push(args))
    const keys = ['left', 'right', 'up', 'down', 'a', 'b']
    const dt = 1 / 60

    // Seeing the animated preview first must not advance the player's random seed.
    for (let i = 0; i < 70; i++) restored.tick(dt, new Set(), true, true)
    assert.equal(restored.over, false)
    for (let frame = 0; frame < 480; frame++) {
      const held = new Set([keys[Math.floor(frame / 21) % keys.length]])
      if (frame % 66 < 21) held.add('a')
      screen.commands.length = 0
      live.tick(dt, held)
      const final = frame === 479 || live.over
      restored.tick(dt, held, false, !final)
      assert.equal(restored.score, live.score)
      assert.equal(restored.over, live.over)
      if (final) break
      assert.equal(replayScreen.commands.length, 0)
      assert.equal(sounds.length, 0)
    }
    assert.equal(replayScreen.width, 640)
    assert.equal(replayScreen.height, 576)
    assert.ok(screen.commands.length > 0)
    assert.deepEqual(replayScreen.commands, screen.commands)
  })
}

test('a finished game can switch languages and restart from A', () => {
  const lcd = recordingLCD()
  const game = createGame(
    lcd,
    games.findIndex((g) => g.title === 'Bento Beat'),
  )
  for (let i = 0; i < 600 && !game.over; i++) {
    lcd.commands.length = 0
    game.tick(1 / 60, new Set())
  }
  assert.equal(game.over, true)
  game.setLanguage('zh')
  assert.ok(lcd.commands.includes('游戏结束'))
  game.tick(1 / 60, new Set(['a']))
  assert.equal(game.over, false)
  assert.equal(game.score, 0)
})
