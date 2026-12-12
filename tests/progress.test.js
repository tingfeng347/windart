import assert from 'node:assert/strict'
import test from 'node:test'
import { createGame, games } from '../src/games.js'
import { recorder, validSave } from '../src/replay.js'
import { rooms } from '../src/pixel/maze.js'
import { temple } from '../src/pixel/worlds.js'

function lcd() {
  const gradient = { addColorStop() {} }
  return {
    getContext: () => ({
      createLinearGradient: () => gradient,
      createRadialGradient: () => gradient,
      fillRect() {},
      fillText() {},
    }),
  }
}
test('Mossbound can finish all three stages and restart with ordinary player inputs', () => {
  // A real sequence of key presses, independent of the preview controller.
  const jumps = [
    32, 56, 82, 167, 235, 291, 326, 392, 422, 482, 541, 584, 728, 765, 831, 900, 958, 984, 1080, 1119, 1145,
    1197, 1232, 1258, 1329, 1484, 1503, 1529, 1602, 1628, 1674, 1700, 1758, 1815, 1846, 1872, 1918, 1944,
    1981, 2007, 2084, 2110, 2181,
  ]
  const game = createGame(lcd(), 1)
  const tape = recorder(game, 1)
  const keys = new Set(['right'])
  for (let i = 0; i <= 2260; i++) {
    if (jumps.includes(i + 1)) keys.add('a')
    if (jumps.includes(i - 9)) keys.delete('a')
    tape.advance(keys, true)
  }
  assert.equal(game.over, false)
  assert.equal(game.score, 2840)
  const save = tape.snapshot()
  assert(validSave(save, games.length))
  const resumed = createGame(lcd(), 1)
  const onPhone = recorder(resumed, 1)
  onPhone.restore(JSON.parse(JSON.stringify(save)))
  assert.equal(resumed.score, game.score)
  onPhone.advance(new Set(), true)
  onPhone.advance(new Set(['a']), true)
  assert.equal(resumed.score, 0)
  assert.equal(resumed.over, false)
})
test('releasing and pressing A after a loss starts a fresh recording', () => {
  const game = createGame(lcd(), 8)
  const tape = recorder(game, 8)
  const held = new Set(['a'])
  for (let i = 0; i < 600 && !game.over; i++) tape.advance(held, true)
  assert(game.over)
  const frozen = tape.snapshot()
  for (let i = 0; i < 30; i++) tape.advance(held, true)
  assert.deepEqual(tape.snapshot(), frozen)
  tape.advance(new Set(), true)
  tape.advance(held, true)
  assert.equal(game.over, false)
  assert.deepEqual(tape.snapshot(), { v: 1, index: 8, frames: 1, changes: [16] })
})
test('untrusted progress must be bounded, versioned and strictly ordered', () => {
  const base = { v: 1, index: 4, frames: 90, changes: [0, 64, 79 * 64 + 63] }
  assert(validSave(base, games.length))
  for (const patch of [
    { v: 0 },
    { index: -1 },
    { index: 12 },
    { frames: 0 },
    { frames: 108001 },
    { frames: 1.5 },
    { changes: [0, 63] },
    { changes: [77, 64] },
    { changes: [2.1] },
    { changes: [-4] },
    { changes: [90 * 64] },
    { changes: '65' },
    { frames: 108000, changes: Array.from({ length: 12501 }, (_, i) => i * 64) },
  ])
    assert.equal(validSave({ ...base, ...patch }, games.length), false)
})
test('the three Neon Maze routes and all Sand Vault treasure cells are accessible', () => {
  assert.equal(rooms.length, 3)
  for (const level of [...rooms, temple]) {
    const data = level.join('')
    const width = level[0].length
    const start = data.includes('@') ? data.indexOf('@') : width + 1
    const reached = new Set([start])
    for (const position of reached) {
      for (const d of [-width, -1, 1, width]) {
        const p = position + d
        if (data[p] && data[p] !== '#') reached.add(p)
      }
    }
    assert.equal(reached.size, data.replaceAll('#', '').length)
  }
})
