import test from 'node:test'
import assert from 'node:assert/strict'
import { catalog, cards, range } from '../engine/catalog.mjs'
import { createGame, seatPlayer, action, view, ranking, tick } from '../engine/game.mjs'
import { botPrepare } from '../engine/market.mjs'
import { replay } from '../engine/battle.mjs'
import { stage } from '../public/play.js'
import { setReferences } from '../public/keywords.js'

setReferences(catalog)
function league(t, n) {
  let seed = Number(process.env.ATHENS_SEED || 16503) + n
  t.mock.method(Math, 'random', () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32)
  const g = createGame('654321')
  for (const i of range(n)) {
    seatPlayer(g, '席位' + i, i)
    if (i) action(g, i, { type: 'ready' })
  }
  action(g, 0, { type: 'start', compact: true })
  return g
}
// Auto-play the prefix, then submit the final decision through the room API.
// One side of a five-player table can be a bot, so stop at the last human action.
function finish(g) {
  for (const m of [...g.matches]) {
    while (!m.scored) {
      const b = m.state
      if (b.prompt.actor === 6) {
        tick(g)
        continue
      }
      const old = m.moves.length
      replay(m, true)
      let value
      do {
        value = m.moves.pop()
        replay(m)
      } while (m.state.prompt.actor === 6 && m.moves.length > old)
      action(g, m.state.prompt.actor, { type: 'move', step: m.moves.length, value })
    }
  }
}
function prepare(g) {
  while (g.phase === 'prep') {
    const p = g.players[g.priority[0]] ?? g.players.find((x) => !x.ready)
    assert.ok(p)
    botPrepare(g, p)
    p.ready = false
    action(g, p.id, { type: p.loans.length ? 'borrow' : 'ready' })
    if (g.phase === 'prep' && g.playoff) assert.throws(() => action(g, p.id, { type: 'ready' }), /锁定/)
  }
}
function next(g) {
  for (const p of g.players.filter((p) => !p.ready)) action(g, p.id, { type: 'next', spoils: 'ticket' })
}
function checkScreens(g) {
  for (const p of g.players) {
    const state = view(g, p.id)
    assert.doesNotMatch(stage(state, catalog, ''), /undefined|NaN/, g.phase + ' ' + p.id)
    if (state.me.stage === 'spectator' && state.battle) {
      assert.ok(state.battle.sides.every((s) => typeof s.hand === 'number'))
      assert.equal(state.battle.prompt.kind, 'wait')
      assert.equal(state.battle.recap, undefined)
    }
  }
}
function supply(g, rarity) {
  const queue = ranking(g).reverse()
  assert.equal(g.supply.rarity, rarity)
  assert.deepEqual(g.supply.queue, queue)
  if (rarity !== '地') {
    assert.equal(g.supply.offers.length, 6)
    assert.ok(g.supply.offers.every((o) => cards[o.n].rarity === rarity))
    assert.deepEqual(view(g, queue[1]).supply.choices, [])
    assert.throws(() => action(g, queue[1], { type: 'claim', n: 0 }), /顺位/)
  } else {
    assert.ok(queue.every((id) => view(g, id).supply.choices.length > 0))
    queue.reverse()
  }
  checkScreens(g)
  for (const id of queue) {
    const p = g.players[id],
      s = view(g, id).supply
    if (rarity !== '地') assert.equal(s.queue[0], id)
    const n = s.choices[0]
    action(g, id, { type: 'claim', n })
    if (rarity === '地') {
      assert.equal(p.gear.at(-1).n, n)
      if (g.phase === 'supply') {
        assert.deepEqual(view(g, id).supply.choices, [])
        assert.throws(() => action(g, id, { type: 'claim', n }), /已领取/)
      }
    } else assert.equal(p.deck.at(-1), n)
  }
}
for (const n of [4, 5, 6])
  test(n + ' 人完整联赛 · 暗序循环、选秀补给、四强锁牌与决赛', (t) => {
    const g = league(t, n)
    const participants = n === 5 ? [0, 1, 2, 3, 4, 6] : range(n)
    const length = participants.length - 1
    assert.equal(g.stock[0], n + 2)
    assert.equal(g.stock[91], 0)
    assert.equal(g.stock[103], n)
    assert.equal(g.stock[111], n === 4 ? 2 : 3)
    for (let k = 0; k < 12; k++) {
      assert.equal(g.phase, 'prep')
      assert.deepEqual([g.round, g.sub], [1 + (k >> 1), 1 + (k % 2)])
      for (const id of range(n)) {
        const v = view(g, id)
        if (n === 4 || k < 10) {
          assert.deepEqual(v.pairs, [])
          assert.ok(!v.mirror)
          const opponent = g.pairs.find((pair) => pair.includes(id)).find((other) => other !== id)
          assert.ok(v.candidates.includes(opponent))
          assert.equal(v.candidates.length, length - (k % length || Number(k > 0)))
        } else assert.deepEqual(v.pairs, g.pairs)
      }
      checkScreens(g)
      prepare(g)
      assert.equal(g.phase, 'battle')
      checkScreens(g)
      assert.equal(g.schedule.length, k + 1)
      assert.deepEqual(g.pairs.flat().sort(), participants)
      for (const pair of g.pairs) {
        assert.ok(!g.schedule[k - 1]?.some((prev) => pair.every((i) => prev.includes(i))))
      }
      if (n === 5) {
        const mirror = g.matches.flatMap((m) => m.input).find((s) => s.id === 6)
        const original = g.matches.flatMap((m) => m.input).find((s) => s.id === g.mirror.src)
        for (const key of ['deck', 'hand', 'gold', 'hero', 'hex'])
          assert.deepEqual(mirror[key], original[key])
      }
      finish(g)
      assert.equal(g.phase, 'result')
      checkScreens(g)
      for (const p of g.players) {
        assert.equal(p.played, k + 1)
        assert.equal(p.history.length, k + 1)
        const state = view(g, p.id)
        const last = p.history.at(-1)
        assert.equal(last.recap.roles, p.deck.length)
        assert.ok(last.recap.unplayed >= last.recap.missed.length)
        assert.deepEqual(last.recap, state.battle.recap)
        assert.ok(state.players.every((q) => !q.history && !q.recap))
        if (last.id === 6) assert.equal(last.mirrorOf, g.mirror.src)
        assert.equal(
          p.score,
          p.history.reduce((acc, h, i) => acc + (h.won ? 6 + 3 * (i >> 1) : 0), 0),
        )
      }
      const cash = g.players.map((p) => p.gold)
      next(g)
      if (k === 3) supply(g, 'SR')
      if (k === 7) supply(g, 'SSR')
      if (k % 2 && k < 11) supply(g, '地')
      if (k === 11) {
        if (g.playoff === 'tiebreak') {
          finish(g)
          next(g)
        }
        for (const p of g.players) {
          const qualified = g.seeds.indexOf(p.id) < 4
          assert.equal(p.gold, cash[p.id] + (qualified ? 30 : 0))
          assert.equal(p.stage, qualified ? 'market' : 'spectator')
          if (!qualified) assert.throws(() => action(g, p.id, { type: 'refresh' }))
        }
      }
    }
    for (const p of g.players) {
      for (const id of participants.filter((id) => id !== p.id)) {
        assert.equal(p.history.slice(0, n === 4 ? 12 : 10).filter((h) => h.id === id).length, n === 4 ? 4 : 2)
      }
    }
    const sum = g.players.reduce((a, p) => a + p.score, 0)
    if (n !== 5) assert.equal(sum, n * 81)
    assert.equal(g.playoff, 'shop')
    const [a, b, c, d] = g.seeds
    assert.deepEqual(g.pairs, [
      [a, d],
      [b, c],
    ])
    checkScreens(g)
    prepare(g)
    const locked = g.matches.flatMap((m) => m.input)
    for (const phase of ['semi', 'final']) {
      assert.equal(g.playoff, phase)
      checkScreens(g)
      for (const m of g.matches) {
        assert.equal(m.state.prompt.kind, 'first')
        assert.equal(
          m.state.prompt.actor,
          m.input.find((p) => p.seedRank === Math.min(...m.input.map((x) => x.seedRank))).id,
        )
        for (const s of m.input) {
          const p = g.players[s.id]
          assert.equal(p.lockGold, s.gold)
          assert.equal(p.temp + p.tickets, 0)
          assert.deepEqual(
            s,
            locked.find((v) => s.id === v.id),
          )
        }
      }
      finish(g)
      if (phase === 'semi') {
        checkScreens(g)
        next(g)
      }
    }
    assert.equal(g.phase, 'end')
    checkScreens(g)
    assert.equal(g.champion, g.matches[0].state.winner)
    assert.deepEqual(g.placements.slice(0, 2).sort(), g.finalists.slice().sort())
    assert.deepEqual(
      g.placements.slice(2),
      g.seeds.filter((id) => !g.finalists.includes(id)),
    )
    assert.equal(
      g.players.reduce((a, p) => a + p.score, 0),
      sum,
    )
  })
test('四五名附加赛沿用现有构筑，胜者拿到四号种子，不再结算常规赛积分', (t) => {
  const g = league(t, 5)
  prepare(g)
  finish(g)
  Object.assign(g, { round: 6, sub: 2, needTiebreak: true, seeds: [0, 1, 2, 3, 4] })
  const stats = g.players.map((p) => [p.played, p.score, p.gold])
  next(g)
  assert.equal(g.playoff, 'tiebreak')
  assert.deepEqual(g.pairs, [[3, 4]])
  assert.equal(g.matches[0].state.prompt.kind, 'roll')
  finish(g)
  const winner = g.matches[0].state.winner
  assert.equal(g.seeds[3], winner)
  assert.deepEqual(
    g.players.map((p) => [p.played, p.score, p.gold]),
    stats,
  )
  next(g)
  assert.equal(g.playoff, 'shop')
  assert.deepEqual(g.pairs[0], [0, winner])
})
