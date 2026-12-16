import assert from 'node:assert/strict'
import { start } from './scout.mjs'
import { range, shuffle } from '../../engine/catalog.mjs'
import { replay, submit } from '../../engine/battle.mjs'

// The five scenarios in handbook §2.3 use a fixed draw order, the same as
// tests/game.test.mjs. The hands, discard piles and live stats are earned in
// combat. No state injection after the initial shuffle.
const examples = {
  tide: [1, [28, 33, 5, 14, 32, 30, 25, 31]],
  forge: [5, [39, 105, 41, 0, 14, 5, 17, 43]],
  forest: [5, [0, 54, 47, 47, 47, 50, 48, 14], [19]],
  swap: [3, [0, 4, 8, 60, 61, 68, 14, 10]],
  crypt: [5, [82, 81, 81, 81, 82, 82, 82, 82, 81, 82, 87, 0]],
}
export function example(label) {
  const [hero, cards, oracles = []] = examples[label]
  const game = start(hero, 4, 1234)
  const m = game.matches[0]
  let seed = m.seed
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  m.input.reverse()
  const decks = [[label === 'swap' ? 24 : 98, 0, 4, label === 'swap' ? 78 : 24, 15, 72, 11, 9], cards]
  for (const [i, player] of m.input.entries()) {
    const order = shuffle(range(decks[i].length), random)
    const deck = order.map((_, j) => decks[i][order.indexOf(j)])
    const fortified = !i && label !== 'tide'
    const hex = i ? oracles : fortified ? [10, 63] : [10]
    const hand = fortified ? [114] : []
    const init = { deck, hex, capacity: 8, gold: fortified ? (label === 'swap' ? 18 : 24) : 0, grace: 0 }
    Object.assign(player, { ...init, hand, quick: false })
    Object.assign(game.players[player.id], { ...init, gear: hand.map((n) => ({ n, spirit: false })) })
  }
  replay(m)
  const step = (kind, value = 0) => {
    assert.equal(m.state.prompt.kind, kind)
    submit(m, m.state.prompt.actor, m.moves.length, value)
  }
  while (m.state.prompt.kind === 'roll') step('roll')
  step('first', m.state.prompt.actor === 1 ? 0 : 1)
  step('flip')
  if (label !== 'tide') step('equip')
  step('stand')
  if (label === 'forest' || label === 'swap') {
    for (let i = 0; i < 6; i++) {
      step('flip')
      if (label === 'swap' && i) step('target', i)
      step('attack')
      if (label === 'forest' && i < 2) step('choose', 1)
    }
  }
  if (label === 'crypt') {
    for (let i = 0; i < 9; i++) {
      if (m.state.prompt.kind === 'choose') step('choose', 0)
      step('flip')
      if (m.state.prompt.kind === 'peek') {
        step('peek')
        if (m.state.prompt.kind === 'target') step('target', i === 0 ? 0 : m.state.prompt.cards.length)
      }
      step('attack')
    }
  }
  return game
}
