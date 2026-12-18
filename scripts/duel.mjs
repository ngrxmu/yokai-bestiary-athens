// Ordered replays for the rule examples and trailer. Only the inputs are
// constructed here. Every decision still goes through the normal engine.
import assert from 'node:assert/strict'
import { range, shuffle } from '../engine/catalog.mjs'
import { submit, replay } from '../engine/battle.mjs'

export function duelWithDecks(left, right, seed = 1234) {
  const m = { seed, moves: [], input: [] }
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  for (const [id, p] of [left, right].entries()) {
    const sequence = shuffle(range(p.deck.length), rand)
    m.input.push({
      id,
      hero: 5,
      gold: 0,
      hand: [],
      hex: [],
      capacity: 8,
      minimum: 8,
      ...p,
      deck: sequence.map((_, i) => p.deck[sequence.indexOf(i)]),
    })
  }
  replay(m)
  while (m.state.prompt.kind === 'roll') decide(m, 'roll')
  decide(m, 'first', m.state.prompt.actor === 0 ? 0 : 1)
  return m
}
export function decide(m, kind, v = 0) {
  const prompt = m.state.prompt
  assert.equal(prompt?.kind, kind, JSON.stringify(prompt))
  submit(m, prompt.actor, m.moves.length, v)
  return m.state
}
