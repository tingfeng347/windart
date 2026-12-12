import assert from 'node:assert/strict'
import test from 'node:test'
import { makeWorld } from '../src/studios/palmline/city.js'
import { Game } from '../src/studios/palmline/game.js'
import { missions, Trip, navigation } from '../src/studios/palmline/missions.js'
import { translateGame } from '../src/studios/palmline/language.js'

const game = () => new Game(makeWorld(), { play() {}, update() {} })

test('Palmline route planning connects every stop, with all four missions playable in English', () => {
  const translate = translateGame('en')
  for (const [index, task] of missions.entries()) {
    const trip = new Trip(index)
    assert.doesNotMatch(translate(task.name) + translate(task.description), /\p{Script=Han}/u)
    const g = game()
    const starting = g.cash
    const events = []
    g.inCar = !task.foot
    g.lang = 'en'
    g.t = translate
    g.moved = true
    while (trip.target) {
      const goal = trip.target
      assert.doesNotMatch(translate(goal.name), /\p{Script=Han}/u)
      const route = navigation(g.player, goal)
      assert.deepEqual(route[0], [g.player.x, g.player.z])
      assert.deepEqual(route.at(-1), [goal.x, goal.z])
      Object.assign(g.player, { x: goal.x, z: goal.z })
      const stop = trip.step
      trip.update(g, 4)
      events.push(g.message.text)
      assert(trip.step > stop || !trip.target)
    }
    assert.equal(g.cash, starting + task.reward + (task.bonusTime ? 1000 : 0))
    assert(g.records[index] > 0)
    assert.doesNotMatch(events.join(''), /\p{Script=Han}/u)
  }
})

test('Palmline keeps game time still on pause, permits walking, and respects manual lighting', () => {
  const g = game()
  g.controls.add('KeyW')
  g.tick(0.12)
  assert(g.car.speed > 0)
  g.paused = true
  const before = [g.time, g.player.x, g.player.z]
  g.tick(0.1)
  assert.deepEqual([g.time, g.player.x, g.player.z], before)
  g.paused = false
  g.controls.clear()
  g.reset()
  g.interact()
  assert(!g.inCar)
  g.action('Space')
  g.tick(0.04)
  assert(g.actor.air)
  assert(g.actor.vertical > 0)
  g.setWeather(1, false)
  assert(!g.lightingChosen)
  g.action('KeyT')
  assert.equal(g.weather, 2)
  assert(g.lightingChosen)
})
