import assert from 'node:assert/strict'
import { start } from './scout.mjs'
import { shuffle, range } from '../../engine/catalog.mjs'
import { replay, submit } from '../../engine/battle.mjs'

// Reproduce handbook §2.3 ① using a prearranged draw order, like the regression
// test. No state changes after the shuffle. The client sends all attack choices.
export function tide() {
  const game = start(1, 4, 1234)
  const m = game.matches[0]
  let seed = m.seed
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  m.input.reverse()
  const decks = [
    [98, 0, 4, 24, 15, 72, 11, 9],
    [28, 33, 5, 14, 32, 30, 25, 31],
  ]
  for (const [i, player] of m.input.entries()) {
    const order = shuffle(range(decks[i].length), random)
    const deck = order.map((_, j) => decks[i][order.indexOf(j)])
    const hex = i === 0 ? [10] : []
    Object.assign(player, { deck, hex, hand: [], quick: false, capacity: 8, gold: 0, grace: 0 })
    Object.assign(game.players[player.id], { deck, hex, gear: [], capacity: 8, gold: 0, grace: 0 })
  }
  replay(m)
  const step = (value) => submit(m, m.state.prompt.actor, m.moves.length, value)
  while (m.state.prompt.kind === 'roll') step(0)
  assert.equal(m.state.prompt.kind, 'first')
  step(m.state.prompt.actor === 1 ? 0 : 1)
  for (const kind of ['flip', 'stand']) {
    assert.equal(m.state.prompt.kind, kind)
    step(0)
  }
  return game
}
