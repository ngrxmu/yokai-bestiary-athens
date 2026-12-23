import test from 'node:test'
import assert from 'node:assert/strict'
import { catalog, range, heroes, cards, hex, shuffle } from '../engine/catalog.mjs'
import { seatPlayer, createGame, action, tick, view } from '../engine/game.mjs'
import { canOwn, privateMarket } from '../engine/market.mjs'
import { botChoice, makeMatch, replay, submit, battleView, battleFinished } from '../engine/battle.mjs'

// Reproduce a simulation with ATHENS_SEED=<number> node --test.
test.beforeEach((t) => {
  let seed = Number(process.env.ATHENS_SEED || 20261216)
  t.mock.method(Math, 'random', () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
})

function table(n = 6) {
  const g = createGame('123456')
  for (let i = 0; i < n; i++) {
    const p = seatPlayer(g, '玩家' + i, i)
    if (i) action(g, p.id, { type: 'ready' })
  }
  action(g, 0, { type: 'start', compact: n < 6 })
  return g
}
function openPack(g, p) {
  const go = (type, v = {}) => action(g, p.id, { type, ...v })
  const index = p.options.find((i) => i !== 12)
  go('draft', { i: index })
  if (p.reward?.length) go('reward', { n: p.reward[0] })
  assert.deepEqual(view(g, p.id).me.pack, Array(6).fill(null))
  assert.throws(() => go('pack', { i: 0 }))
  for (const i of range(6)) go('unseal', { i })
  assert.deepEqual(
    p.pack.map((n) => cards[n].rarity),
    ['N', 'N', 'N', 'R', 'R', 'R'],
  )
  assert.throws(() => go('pack', { i: 1, r: 2 }))
  const kept = [p.pack[0], p.pack[2], p.pack[3], p.pack[5]]
  go('pack', { i: 1, r: 4 })
  assert.deepEqual(p.deck.slice(-4), kept)
  assert.equal(p.stage, 'starter')
  go('reward', { n: p.reward[0] })
  assert.equal(p.stage, 'market')
}
test('设计数据完整，所有专属神器能追溯到契约者', () => {
  assert.equal(cards.length, 127)
  assert.equal(
    cards.slice(0, 100).reduce((sum, c) => sum + c.publicCopies, 0),
    553,
  )
  assert.equal(hex.length, 78)
  for (const h of heroes) assert.equal(cards[h.relic].name, h.exclusiveArtifact.name)
  for (const c of cards.slice(100)) assert.ok(c.spirit.returnSkill && c.skill)
})
function quickMatch(hero, rival) {
  const g = createGame('765432', 'quick')
  seatPlayer(g, '试炼者', hero)
  action(g, 0, { type: 'start', fill: true, rival })
  return g
}
function verifyField(f) {
  if (!f) return
  const total = (rows, stat, base) => rows.reduce((value, row) => value + row[stat], base)
  assert.equal(total(f.buffs, 'atk', f.base.atk), f.atk)
  assert.equal(total(f.buffs, 'def', f.base.def), f.max)
  assert.equal(total(f.defChanges, 'def', f.max), Math.max(0, f.def))
  for (const row of [...f.buffs, ...f.defChanges]) {
    assert.match(row.source, /.+ · .+/)
    assert.doesNotMatch(row.source, /undefined/)
    assert.ok(row.count > 0 && (row.atk || row.def))
  }
}
test('每套预组的连招组件齐全，同名角色按实际张数入库并遵守持有上限', () => {
  // The preview introduces the three packages. Check their main combinations
  // and the artifact zones independently of the expanded list.
  const plans = [
    {
      preview: [23, 15, 22],
      core: { 13: 2, 14: 4, 15: 4, 16: 4, 19: 3, 21: 3, 22: 2, 23: 2 },
      hand: [111],
      spirits: [100, 103, 112],
    },
    {
      preview: [33, 35, 32],
      core: { 5: 3, 25: 3, 28: 3, 30: 2, 32: 2, 33: 2, 34: 2, 35: 2 },
      hand: [],
      spirits: [123, 113, 114, 104],
    },
    {
      preview: [89, 57, 90],
      core: { 47: 3, 48: 2, 55: 2, 57: 2, 81: 4, 82: 3, 89: 2, 90: 2 },
      hand: [122],
      spirits: [106, 110],
    },
    {
      preview: [68, 63, 8],
      core: { 0: 1, 4: 1, 8: 1, 58: 2, 60: 1, 61: 2, 63: 2, 66: 2, 68: 2 },
      hand: [119],
      spirits: [107],
    },
    {
      preview: [95, 74, 80],
      core: { 69: 3, 71: 4, 72: 4, 74: 3, 78: 2, 79: 2, 80: 2, 95: 1, 99: 1 },
      hand: [],
      spirits: [125, 109, 121, 118],
    },
    {
      preview: [44, 77, 45],
      core: { 11: 2, 37: 2, 39: 3, 41: 3, 44: 2, 45: 2, 77: 2 },
      hand: [115, 120],
      spirits: [126, 116, 105],
    },
  ]
  const featured = new Set()
  assert.equal(catalog.quickDecks.length, plans.length)
  for (const [i, build] of catalog.quickDecks.entries()) {
    const { deck, groups, preview, spirits, hand, hex } = build
    const entries = groups.flatMap((g) => g.cards)
    assert.equal(new Set(entries.map(([n]) => n)).size, entries.length)
    assert.deepEqual(preview, plans[i].preview)
    assert.deepEqual(hand, plans[i].hand)
    assert.deepEqual(spirits, plans[i].spirits)
    assert.ok(preview.every((n) => deck.includes(n)))
    assert.deepEqual(hex, [])
    for (const [id, count] of Object.entries(plans[i].core))
      assert.equal(deck.filter((n) => n === Number(id)).length, count, cards[id].name)

    const player = { deck: [], hex }
    for (const [n, count] of entries) {
      assert.equal(cards[n].cardType, '角色')
      assert.ok(Number.isInteger(count) && count > 0)
      for (let j = 0; j < count; j++) {
        assert.ok(canOwn(player, n), build.name + ' · ' + cards[n].name)
        player.deck.push(n)
      }
    }
    assert.deepEqual(player.deck, deck)
    const gear = [...hand, ...spirits]
    assert.equal(new Set(gear).size, gear.length)
    assert.ok(gear.every((n) => cards[n].spirit && (cards[n].grade !== '专属' || n === heroes[i].relic)))
    assert.ok(
      gear.filter((n) => cards[n].grade !== '专属').length <=
        privateMarket({ ...player, shop: [] }).gearLimit,
    )
    assert.ok(!deck.includes(94))
    for (const n of new Set([...deck, ...gear, heroes[i].relic])) {
      assert.ok(!featured.has(n), build.name + ' 与另一套预组共用 ' + cards[n].name)
      featured.add(n)
    }
  }
})
test('快速对决的六套流派与图鉴一致，人机和玩家共享构筑，独立持牌', () => {
  const builds = catalog.quickDecks
  assert.equal(new Set(builds.map((b) => b.name)).size, heroes.length)
  for (const i of range(heroes.length)) {
    const g = quickMatch(i)
    assert.equal(g.phase, 'battle')
    assert.equal(g.players.length, 2)
    assert.notEqual(g.players[1].hero, i)
    assert.equal(g.players[1].bot, true)
    for (const p of g.players) {
      const build = builds[p.hero]
      const loadout = g.matches[0].input.find((s) => s.id === p.id)
      assert.deepEqual(loadout.deck.slice().sort(), [...build.deck, ...build.spirits].sort())
      assert.equal(loadout.deck.length, [30, 25, 29, 23, 26, 22][p.hero])
      const physical = g.matches[0].state.sides.find((s) => s.id === p.id).deck
      assert.equal(new Set(physical.map((x) => x.uid)).size, loadout.deck.length)
      assert.deepEqual(physical.map((x) => x.n).sort(), loadout.deck.slice().sort())
      assert.deepEqual(
        loadout.hand,
        [heroes[p.hero].relic, ...build.hand].filter((n) => !build.spirits.includes(n)),
      )
      assert.deepEqual(loadout.hex, [])
      assert.equal(loadout.contract, false)
      assert.equal(loadout.capacity, 9)
      assert.deepEqual(loadout.hex, build.hex)
      assert.equal(loadout.gold, build.gold)
      assert.notEqual(p.deck, build.deck)
      assert.notEqual(p.hex, build.hex)
    }
    const opponent = view(g, 0).battle.sides.find((s) => s.id === 1)
    assert.equal(typeof opponent.deck, 'number')
    assert.equal(typeof opponent.hand, 'number')
  }
  assert.throws(() => quickMatch(2, 2), /对手/)
  assert.throws(() => quickMatch(0, 6), /对手/)
})
test('快速对决所有 30 种玩家与人机组合均可结束，游戏等待真人逐次确认翻牌', () => {
  for (const hero of range(heroes.length)) {
    for (const rival of range(heroes.length)) {
      if (hero === rival) continue
      const g = quickMatch(hero, rival)
      assert.equal(g.players[1].hero, rival)
      const m = g.matches[0]
      let flips = 0
      while (g.phase === 'battle') {
        const b = m.state
        for (const s of b.sides) verifyField(s.field)
        assert.ok(m.moves.length < 500)
        if (b.prompt.actor === 1) {
          assert.ok(tick(g))
          continue
        }
        if (b.prompt.kind === 'flip') {
          flips++
          assert.equal(tick(g), false)
          assert.equal(m.state, b)
        }
        action(g, 0, { type: 'move', step: m.moves.length, value: botChoice(b.prompt, b) })
      }
      assert.ok(flips > 0)
      assert.equal(g.phase, 'end')
      assert.equal(g.players[0].played, 1)
      assert.equal(replay(structuredClone(m)).winner, m.state.winner)
    }
  }
})
test('六席互斥、同阶神谕、个人选项和牌库不可从他人视角读取', () => {
  const g = createGame('345123')
  for (let i = 0; i < 6; i++) seatPlayer(g, '座位' + i, i)
  assert.throws(() => seatPlayer(g, '第七人'))
  assert.throws(() => action(g, 0, { type: 'hero', i: 1 }))
  assert.throws(() => action(g, 1, { type: 'start' }))
  assert.throws(() => action(g, 0, { type: 'start' }))
  for (let i = 1; i < 6; i++) action(g, i, { type: 'ready' })
  action(g, 0, { type: 'start' })
  const seen = view(g, 1)
  for (const p of g.players) {
    assert.equal(p.options.length, 3)
    assert.ok(p.options.every((i) => hex[i].tier === g.tier))
  }
  assert.ok(seen.players.every((p) => !p.options && !p.pack && !p.shop && !p.deck))
  assert.ok(!seen.pattern && !seen.stock)
})
test('开包逐张揭示，归还两张后自选一件免费地级神器，五个商品槽均不锁定', () => {
  const g = table()
  const p = g.players[0]
  openPack(g, p)
  assert.ok(p.gear.some((x) => cards[x.n].rarity === '地'))
  assert.equal(p.shop.length, 5)
  assert.throws(() => action(g, p.id, { type: 'lock', i: 0 }))
  assert.equal(view(g, 1).players[0].shop, undefined)
})
function duel() {
  return makeMatch(
    range(2).map((id) => ({ id, hero: 5, hex: [], deck: [4, 4, 4], gear: [], capacity: 8, gold: 0 })),
  )
}
function act(m, v = 0) {
  submit(m, m.state.prompt.actor, m.moves.length, v)
}
function dice(m, guard = 0) {
  while (m.state.prompt.kind === 'roll') act(m)
  assert.equal(m.state.prompt.kind, 'first')
  act(m, m.state.prompt.actor === guard ? 0 : 1)
}
test('正式翻牌必须由本方明确操作，重放和对方操作不能偷翻', () => {
  const m = duel()
  dice(m)
  assert.equal(m.state.prompt.kind, 'flip')
  assert.equal(m.state.sides[0].field, null)
  const seen = battleView(m, 1)
  assert.equal(seen.prompt.kind, 'wait')
  assert.equal(seen.sides[0].deck, 3)
  assert.ok(!seen.input && !seen.seed && !seen.moves)
  const again = JSON.parse(JSON.stringify(m))
  replay(again)
  assert.deepEqual(battleView(again, 1), seen)
  assert.throws(() => submit(m, 1, m.moves.length, 0))
  assert.throws(() => submit(m, 0, m.moves.length - 1, 0))
  act(m)
  assert.equal(m.state.sides[0].deck.length, 2)
  act(m)
  act(m)
  act(m)
  assert.equal(m.state.sides[0].field.def, 2)
  assert.equal(m.state.prompt.kind, 'flip')
  assert.equal(m.state.prompt.actor, 1)
  assert.ok(m.state.events.some((e) => e.fx === 'block'))
})
test('装备、技能和神谕分项显示，受伤和回复只改变剩余防御，双方与重放可核对同一明细', () => {
  const m = duel()
  Object.assign(m.input[0], { deck: [9, 9], hand: [107], hex: [16] })
  replay(m)
  dice(m)
  step(m, 'flip')
  for (const kind of ['equip', 'stand', 'flip', 'attack']) {
    assert.equal(m.state.prompt.kind, kind)
    act(m)
  }
  const f = battleView(m, 0).sides[0].field
  assert.deepEqual(f.base, { atk: 3, def: 5 })
  assert.deepEqual(
    f.buffs.map((r) => [r.source, r.atk, r.def]),
    [
      ['神谕 · 卫城重甲壁垒', 0, 1],
      ['装备 · 泰坦岩心', 1, 2],
    ],
  )
  assert.deepEqual(
    f.defChanges.map((r) => [r.source, r.def]),
    [['受伤 · 斯巴达重装兵', -3]],
  )
  verifyField(f)
  assert.deepEqual([f.atk, f.def, f.max], [4, 5, 8])
  assert.deepEqual(battleView(m, 1).sides[0].field, f)
  const old = structuredClone(m)
  delete old.state.sides[0].field.buffs
  assert.deepEqual(battleView(old, 1).sides[0].field, f)
  assert.deepEqual(old.moves, m.moves)
})
// Invert the deterministic shuffle so timing tests can describe the exact
// sequence seen on the table without adding a debug path to the engine.
function scenario(left, right) {
  const m = duel()
  let seed = (m.seed = 1234)
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  for (const [id, p] of [left, right].entries()) {
    const sequence = shuffle(range(p.deck.length), rand)
    Object.assign(m.input[id], p, { deck: sequence.map((_, i) => p.deck[sequence.indexOf(i)]) })
  }
  replay(m)
  dice(m)
  return m
}
function step(m, kind, v = 0) {
  assert.equal(m.state.prompt?.kind, kind, m.state.prompt?.label)
  act(m, v)
}
function startTurn(m) {
  for (const kind of ['flip', 'stand', 'flip']) step(m, kind)
}
test('双方最后一张仍能交战，待本人确认无牌可翻后才计分并说明胜负原因', () => {
  const g = quickMatch(5, 3)
  const m = scenario({ deck: [0] }, { deck: [4] })
  g.matches = [m]
  startTurn(m)
  assert.ok(m.state.sides.every((p) => !p.deck.length))
  assert.equal(m.state.prompt.kind, 'attack')
  assert.equal(tick(g), true)
  const { prompt } = m.state
  assert.equal(prompt.actor, 0)
  assert.equal(prompt.kind, 'flip')
  assert.deepEqual(prompt.options, ['确认无牌可翻'])
  assert.equal(tick(g), false)
  assert.equal(g.phase, 'battle')
  assert.equal(m.state.winner, null)
  assert.equal(g.players[0].history.length, 0)
  assert.deepEqual(replay(structuredClone(m)).prompt, prompt)
  const move = { type: 'move', step: m.moves.length, value: 0 }
  action(g, 0, move)
  assert.equal(g.phase, 'end')
  assert.equal(m.state.winner, 1)
  assert.equal(battleFinished(m.state), true)
  assert.equal(battleFinished({ ...m.state, prompt }), false)
  assert.equal(battleFinished({ ...m.state, reason: '结界爆库' }), false)
  assert.match(view(g, 0).battle.reasonDetail, /攻擂.*无可用卡牌/)
  assert.throws(() => action(g, 0, move))
  assert.equal(g.players[0].history.length, 1)
})
test('最后一击先处理雷荷与穿透补翻，再判定空库', () => {
  const m = scenario({ deck: [0] }, { deck: [4], hand: [111] })
  startTurn(m)
  step(m, 'equip')
  step(m, 'attack')
  assert.equal(m.state.winner, null)
  assert.equal(m.state.sides[1].lightning, 2)
  assert.equal(m.state.winner, null)
  assert.ok(m.state.overflow > 0)
  assert.equal(m.state.prompt.actor, 0)
  step(m, 'flip')
  assert.equal(m.state.winner, 1)
  assert.match(m.state.reasonDetail, /抵御穿透/)
})
test('莫比乌斯极简环可在牌库空时先回收退场牌，继续翻牌', () => {
  const m = scenario({ deck: [4] }, { deck: [4], hex: [9, 27], minimum: 1 })
  startTurn(m)
  step(m, 'attack')
  step(m, 'choose', 1)
  assert.equal(m.state.sides[1].deck.length, 1)
  assert.deepEqual(m.state.prompt.options, ['翻开卡牌'])
  step(m, 'flip')
  const { field } = m.state.sides[1]
  assert.equal(field.n, 4)
  const buff = field.buffs.find((b) => b.source.includes('极简环'))
  assert.deepEqual([buff.atk, buff.def], [1, 1])
  assert.equal(m.state.winner, null)
})
test('点金之触使角色沉默并归零攻击，防御和攻防来源仍可核对', () => {
  const m = scenario({ deck: [19] }, { deck: [95] })
  startTurn(m)
  const [q, p] = m.state.sides
  assert.equal(q.field.atk, 0)
  assert.ok(q.field.silent && q.field.golden)
  verifyField(q.field)
  assert.equal(p.gold, 0)
  step(m, 'attack')
  assert.equal(m.state.sides[1].gold, 0)
  assert.equal(m.state.sides[0].bar[0].stone, true)
})
test('织命三女神之剪的明牌仅本人能看，深渊颠倒海从牌底翻牌', () => {
  const m = scenario({ deck: [14, 15, 67], hex: [72, 54] }, { deck: [4] })
  assert.equal(battleView(m, 0).sides[0].top, 14)
  assert.equal(battleView(m, 1).sides[0].top, undefined)
  step(m, 'peek')
  step(m, 'flip')
  assert.equal(m.state.sides[0].field.n, 67)
})
test('木马战败后转入对方结界，第十匹木马独占新席并触发爆库', () => {
  const m = scenario(
    { deck: [68, 68, 68, 68], capacity: 9, hex: [16, 62, 66, 71], gold: 25 },
    { deck: Array(10).fill(62) },
  )
  step(m, 'flip')
  step(m, 'stand')
  for (let i = 1; i <= 10; i++) {
    step(m, 'flip')
    step(m, 'attack')
    assert.equal(m.state.sides[0].slots, i)
  }
  assert.equal(m.state.reason, '结界爆库')
  assert.match(m.state.reasonDetail, /10 席.*上限 9 席/)
  assert.ok(battleFinished(m.state))
  assert.equal(m.state.winner, 1)
})
test('埃癸斯神盾重塑基础攻防，装备加成单独保留', () => {
  const m = scenario({ deck: [67] }, { deck: [4, 14], hand: [121] })
  startTurn(m)
  step(m, 'equip', 1)
  step(m, 'attack')
  step(m, 'flip')
  step(m, 'equip')
  step(m, 'target')
  const f = m.state.sides[1].field
  assert.equal(f.n, 4)
  assert.deepEqual(f.base, { atk: 3, def: 5 })
  assert.deepEqual([f.atk, f.def], [7, 10])
  verifyField(f)
})
test('同一张不熄炎灵再次登场只保留永久攻击，不重复携带已失灵的装备', () => {
  const m = scenario({ deck: [38], hand: [103], hero: 3 }, { deck: [19, 19] })
  for (const kind of ['flip', 'equip', 'stand', 'flip', 'attack', 'flip']) step(m, kind)
  const f = m.state.sides[0].field
  assert.deepEqual(f.buffs, [{ source: '技能 · 不熄炎灵', atk: 2, def: 0, count: 1 }])
  assert.deepEqual(f.defChanges, [])
  assert.equal(f.gear.length, 0)
  assert.equal(m.state.sides[0].spent[0].n, 103)
  verifyField(f)
})
test('天雷在交战前击破后守方手动补翻，攻击仍待确认', () => {
  const m = scenario({ deck: [14, 4, 4] }, { deck: [23], gold: 2, hex: [0] })
  startTurn(m)
  step(m, 'choose', 1)
  assert.equal(m.state.prompt.actor, 0)
  assert.equal(m.state.sides[0].deck.length, 2)
  step(m, 'flip')
  step(m, 'stand')
  assert.equal(m.state.prompt.kind, 'attack')
  assert.equal(m.state.sides[0].field.def, 4)
  assert.equal(m.state.sides[1].gold, 2)
  assert.equal(m.state.sides[1].lightning, 1)
})
test('重装只增加交战伤害，单次锁伤最多扣五防', () => {
  const m = scenario({ deck: [4], hand: [114] }, { deck: [63] })
  for (const kind of ['flip', 'equip', 'stand', 'flip']) step(m, kind)
  const f = m.state.sides[1].field
  assert.deepEqual([f.atk, f.heavy], [3, 3])
  step(m, 'attack')
  assert.equal(m.state.sides[0].field.def, 5)
})
test('命运纺锤可以将退场区的角色潜航，保留原牌顶', () => {
  const m = scenario({ deck: [4, 14, 12, 81], hand: [123], hex: [7] }, { deck: [4] })
  for (const kind of ['flip', 'equip', 'target']) step(m, kind)
  const p = m.state.sides[0]
  assert.deepEqual(
    p.deck.map((x) => x.n),
    [14, 12, 81],
  )
  assert.deepEqual(p.exit, [])
})
test('同名与军官共席，单张剥离后保留原席与剩余驻场', () => {
  const m = scenario({ deck: [98], hex: [16, 62, 66], gold: 25, hand: [114] }, { deck: [0, 0, 4, 51, 15] })
  step(m, 'flip')
  step(m, 'equip')
  step(m, 'stand')
  for (let i = 0; i < 3; i++) {
    step(m, 'flip')
    if (i === 2) {
      step(m, 'target', 2)
      const f = m.state.sides[1].field
      assert.deepEqual([f.atk, f.def], [3, 7])
    }
    step(m, 'attack')
  }
  assert.equal(m.state.sides[1].slots, 1)
  assert.equal(m.state.sides[1].bar.length, 3)
  step(m, 'flip')
  step(m, 'target', 1)
  step(m, 'target', 2)
  assert.equal(m.state.sides[1].slots, 1)
  assert.deepEqual(
    m.state.sides[1].bar.map((x) => x.n),
    [0, 4],
  )
  assert.equal(m.state.sides[1].exit.length, 1)
})
test('器灵归手后再装备，失灵后可铸灵置底并保留实体编号', () => {
  const m = scenario({ deck: [98], hex: [16, 62, 66], gold: 25 }, { deck: [103, 14, 41, 14], hero: 4 })
  startTurn(m)
  step(m, 'attack')
  const uid = m.state.sides[1].hand[0].uid
  step(m, 'flip')
  step(m, 'equip')
  step(m, 'attack')
  assert.equal(m.state.sides[1].spent[0].uid, uid)
  step(m, 'flip')
  step(m, 'target')
  assert.equal(m.state.prompt.kind, 'attack')
  assert.equal(m.state.sides[1].deck.at(-1).uid, uid)
  assert.equal(m.state.sides[1].spent.length, 0)
})
test('穿透击杀后暂停，溢出伤害等待被攻击方手动翻牌', () => {
  const m = duel()
  m.input[1].hand = [111]
  replay(m)
  dice(m)
  act(m)
  act(m)
  act(m)
  assert.equal(m.state.prompt.kind, 'equip')
  act(m)
  act(m)
  assert.equal(m.state.sides[1].lightning, 2)
  assert.equal(m.state.prompt.actor, 0)
  assert.equal(m.state.prompt.kind, 'flip')
  assert.equal(m.state.overflow, 1)
  assert.equal(m.state.sides[0].deck.length, 2)
  assert.ok(m.state.events.some((e) => e.fx === 'kill'))
  act(m)
  act(m)
  assert.equal(m.state.sides[0].field.max, 5)
  assert.equal(m.state.sides[0].field.def, 4)
})
test('随机角色、器灵、神谕组合均能独立结算', () => {
  for (let k = 0; k < 100; k++) {
    const m = makeMatch(
      range(2).map((id) => ({
        id,
        hero: k % 6,
        hex: shuffle(range(78)).slice(0, 3),
        gold: 18,
        capacity: 8,
        deck: shuffle(range(100)).slice(0, 18),
        gear: shuffle(range(27))
          .slice(0, 6)
          .map((x, i) => ({ n: 100 + x, spirit: i % 2 })),
      })),
      true,
    )
    assert.ok([0, 1].includes(m.state.winner))
  }
})

test('27 件器灵离场均归手，分别按卡面结算接力、直伤、雷荷、摆渡与牌序', () => {
  const relays = {
    101: ['穿透'],
    107: ['+0/+3'],
    109: ['+2/+2'],
    111: ['穿透'],
    112: ['+3/+1'],
    121: ['双倍登场'],
    125: ['+2/+2'],
  }
  for (let n = 100; n < 127; n++) {
    const m = scenario(
      { deck: [98, 4, 4, 4], hex: [16, 62, 66], gold: 25 },
      { deck: [n, 4, 15, 14], hero: 4 },
    )
    startTurn(m)
    step(m, 'attack')
    while (m.state.prompt.kind !== 'flip') {
      const pr = m.state.prompt
      if (pr.kind === 'order') act(m, { order: range(pr.cards.length), sink: -1 })
      else step(m, 'target', pr.options.length - 1)
    }
    const [q, p] = m.state.sides,
      label = cards[n].name
    assert.deepEqual(
      p.hand.map((x) => x.n),
      [n],
      label,
    )
    assert.equal(p.slots, 0, label)
    assert.equal(p.metrics[1], 1, label)
    assert.equal(p.gold, 0, label)
    assert.equal(p.lightning, n === 103 ? 2 : 0, label)
    assert.equal(p.tide, 0, label)
    assert.equal(q.deck.length, n === 105 ? 2 : 3, label)
    assert.deepEqual(
      p.marks.map((x) => x.label),
      relays[n] || [],
      label,
    )
    assert.equal(!!q.field.stone, n === 119, label)
    assert.equal(!!p.freeSwap, n === 124, label)
    if (n === 104)
      assert.deepEqual(
        p.deck.map((x) => x.n),
        [14, 4, 15],
        label,
      )
    if (n === 110)
      assert.deepEqual(
        p.deck.map((x) => x.n),
        [4, 15],
        label,
      )
  }
})
test('器灵面板增强和双倍归手按各自神谕独立生效', () => {
  for (const hex of [[], [21], [42], [69], [21, 69], [42, 69]]) {
    const m = scenario({ deck: [98], hex: [16, 62, 66], gold: 25 }, { deck: [103, 14], hex })
    startTurn(m)
    const bonus = 2 * hex.filter((n) => n === 21).length
    const f = m.state.sides[1].field
    assert.equal(f.atk, cards[103].spirit.attack + bonus)
    assert.equal(f.def, cards[103].spirit.defense + bonus)
    step(m, 'attack')
    const p = m.state.sides[1]
    assert.equal(p.lightning, hex.includes(42) || hex.includes(69) ? 4 : 2)
    assert.equal(p.hand.length, 1)
  }
})
test('冥河手术刀在翻牌前可摆渡结界牌，用过一次后不再询问', () => {
  const m = scenario({ deck: [98], hex: [16, 62, 66], gold: 25 }, { deck: [14, 15, 0], hero: 2 })
  startTurn(m)
  step(m, 'attack')
  step(m, 'target')
  const zones = () => [m.state.sides[1].bar.map((x) => x.n), m.state.sides[1].exit.map((x) => x.n)]
  assert.deepEqual(zones(), [[], [14]])
  step(m, 'flip')
  step(m, 'attack')
  assert.equal(m.state.prompt.kind, 'flip')
  assert.deepEqual(zones(), [[15], [14]])
  step(m, 'flip')
  step(m, 'attack')
  assert.equal(m.state.prompt.kind, 'flip')
  assert.deepEqual(zones(), [[15, 0], [14]])
})
test('莱昂换防替代出战，代战者从满防开始', () => {
  const m = scenario({ deck: [98] }, { deck: [14, 0], hero: 3 })
  startTurn(m)
  step(m, 'attack')
  step(m, 'flip')
  step(m, 'target')
  const { field, bar } = m.state.sides[1]
  assert.deepEqual(
    bar.map((x) => x.n),
    [0],
  )
  assert.deepEqual([field.n, field.atk, field.def], [14, 2, 2])
})
test('神匠回炉术在翻牌前将失灵神器铸灵置底', () => {
  const m = scenario({ deck: [98], hex: [16, 62, 66], gold: 25 }, { deck: [14, 0], hand: [107], hero: 5 })
  startTurn(m)
  step(m, 'equip')
  step(m, 'attack')
  step(m, 'target')
  assert.equal(m.state.prompt.kind, 'flip')
  assert.deepEqual(
    m.state.sides[1].deck.map((x) => x.n),
    [0, 107],
  )
  step(m, 'flip')
  step(m, 'attack')
  step(m, 'flip')
  step(m, 'attack')
  assert.deepEqual(
    m.state.sides[1].marks.map((mark) => mark.label),
    ['+0/+3'],
  )
})
test('海皇鳞铠限制承伤但击破后的穿透仍按原伤害计算', () => {
  const m = scenario({ deck: [14, 4], hand: [114], hero: 4 }, { deck: [1, 18] })
  for (const kind of ['flip', 'equip', 'stand', 'flip', 'attack']) step(m, kind)
  assert.equal(m.state.sides[0].field.def, 4)
  step(m, 'flip')
  step(m, 'attack')
  assert.equal(m.state.overflow, 1)
  assert.equal(m.state.prompt.kind, 'flip')
  assert.equal(m.state.prompt.actor, 0)
  step(m, 'flip')
  step(m, 'stand')
  step(m, 'target', 1)
  assert.equal(m.state.sides[0].field.def, 4)
})
test('三张同名低稀有角色获得固定强化，并可叠加雅典民主制', () => {
  const m = scenario({ deck: [98], hex: [16] }, { deck: [4, 4, 4], hex: [39, 64] })
  startTurn(m)
  const f = m.state.sides[1].field
  assert.deepEqual(f.base, { atk: 3, def: 5 })
  assert.deepEqual([f.atk, f.def], [8, 10])
})
function handbookAttack(player) {
  const m = scenario({ deck: [98, 0, 4], hand: [118], hex: [16, 62, 66], gold: 25, hero: 4 }, player)
  for (const kind of ['flip', 'equip', 'stand']) step(m, kind)
  return m
}
// Only fix the opening order. Use the preset's real hand, spirits, gold and
// remaining copies, including the original contract setting.
function presetAttack(hero, top) {
  const loadout = quickMatch(hero).matches[0].input[0]
  const rest = loadout.deck.slice()
  for (const n of top) {
    const i = rest.indexOf(n)
    assert.ok(i >= 0, cards[n].name)
    rest.splice(i, 1)
  }
  return handbookAttack({ ...loadout, id: 1, deck: top.concat(rest) })
}
test('神王雷霆起手给侍女装备雷霆矛，宙斯耗三层后仍有一层雷荷', () => {
  const m = presetAttack(0, [15, 23])
  for (const kind of ['flip', 'equip', 'attack', 'flip']) step(m, kind)
  assert.equal(m.state.sides[1].lightning, 4)
  step(m, 'choose', 3)
  const p = m.state.sides[1]
  assert.deepEqual([p.lightning, p.discharged], [1, 3])
})
test('深海逆流可指定克拉肯潜航挤占敌方结界，或让斯库拉逆流准备穿透', () => {
  for (const n of [33, 32]) {
    const m = presetAttack(1, [35])
    step(m, 'flip')
    step(m, 'choose', n === 33 ? 1 : 0)
    step(m, 'target', m.state.prompt.cards.indexOf(n))
    const [q, p] = m.state.sides
    if (n === 33) {
      assert.equal(p.deck.at(-1).n, 33)
      assert.equal(q.slots, 1)
    } else {
      assert.equal(p.deck[0].n, 32)
      assert.ok(p.deck[0].nextEntryPierce)
    }
  }
})
test('冥界四季的宁芙摆渡骸骨兵造成直伤，接着取回同一张牌', () => {
  const m = presetAttack(2, [81, 48])
  step(m, 'flip')
  const uid = m.state.sides[1].field.card.uid
  step(m, 'equip', 2)
  for (const kind of ['attack', 'flip', 'target', 'target']) step(m, kind)
  const p = m.state.sides[1]
  assert.deepEqual([p.deck[0].uid, p.returns, p.slots], [uid, 1, 0])
  assert.ok(m.state.events.some((e) => e.source === cards[81].name && e.hit === 4 && !e.combat))
})
test('戈耳工石阵合席后保留两名驻场角色，盖亚享受矮人加防与重装', () => {
  const m = presetAttack(3, [58, 61, 66])
  for (let i = 0; i < 2; i++) {
    step(m, 'flip')
    step(m, 'equip', 2)
    step(m, 'attack')
  }
  step(m, 'flip')
  step(m, 'choose', 1)
  step(m, 'target')
  step(m, 'equip', 2)
  const p = m.state.sides[1]
  assert.deepEqual(p.bar.map((x) => x.n), [58, 61])
  assert.equal(p.slots, 1)
  assert.deepEqual([p.field.def, p.field.heavy], [9, 4])
})
test('点金王庭用一金让潘多拉指定点数，彩虹女神接力迈达斯点金', () => {
  const m = presetAttack(4, [99, 71, 71, 74, 95, 80])
  step(m, 'flip')
  step(m, 'choose', 1)
  step(m, 'choose', 0)
  for (const kind of ['attack', 'flip', 'peek', 'attack', 'flip']) step(m, kind)
  const [q, p] = m.state.sides
  assert.deepEqual([p.gold, p.field.n, p.field.twice], [7, 95, true])
  assert.deepEqual([q.field.golden, q.field.silent, q.field.atk], [true, true, 0])
})
test('日月锻炉让月神效仿独眼巨人，连续铸灵两件起手神器并触发阿波罗', () => {
  const m = presetAttack(5, [45, 41, 77])
  step(m, 'flip')
  step(m, 'equip', 2)
  for (const kind of ['attack', 'flip', 'target']) step(m, kind)
  step(m, 'equip', 1)
  step(m, 'attack')
  step(m, 'flip')
  step(m, 'target', m.state.prompt.cards.indexOf(41))
  step(m, 'target')
  const p = m.state.sides[1]
  assert.deepEqual(p.deck.slice(-2).map((x) => x.n), [115, 120])
  assert.deepEqual([p.field.n, p.hand.length], [77, 0])
  // The defender's Golden Fleece heals after each hit.
  const hits = m.state.events.filter((e) => e.source === cards[45].name && !e.combat)
  assert.deepEqual(hits.map((e) => e.hit), [1, 1])
})
test('赫利俄斯满足岩土矮人大地光环条件，登场加成翻倍', () => {
  const m = handbookAttack({ deck: [58, 78, 14] })
  for (const kind of ['flip', 'attack', 'flip']) step(m, kind)
  const { field } = m.state.sides[1]
  assert.deepEqual([field.n, field.atk, field.def], [78, 3, 7])
})
test('实战示例 ① 歌姬下潜克拉肯塞入敌方牌顶，水手逆流后以 6/9 出战', () => {
  const m = handbookAttack({ deck: [28, 33, 5, 0] })
  step(m, 'flip')
  step(m, 'target', m.state.prompt.cards.indexOf(33))
  assert.deepEqual(
    m.state.sides[0].bar.map((x) => x.n),
    [0],
  )
  for (const kind of ['attack', 'flip', 'attack', 'flip']) step(m, kind)
  const f = m.state.sides[1].field
  assert.deepEqual([f.n, f.atk, f.def], [33, 6, 9])
})
test('实战示例 ② 信徒召回雷刃、接力独眼巨人、雷刃再次铸灵', () => {
  const m = handbookAttack({ deck: [39, 112, 41], hero: 4 })
  const panel = () => {
    const f = m.state.sides[1].field
    return [f.n, f.atk, f.def]
  }
  step(m, 'flip')
  step(m, 'peek')
  assert.deepEqual(panel(), [39, 2, 2])
  step(m, 'equip')
  assert.deepEqual(panel(), [39, 7, 3])
  step(m, 'attack')
  assert.equal(m.state.sides[1].spent[0].n, 112)
  step(m, 'flip')
  step(m, 'target')
  assert.deepEqual(panel(), [41, 6, 5])
  step(m, 'attack')
  step(m, 'flip')
  assert.deepEqual(panel(), [112, 7, 4])
})
test('菲尼克斯归冥后在焚毁时永久成长并回顶', () => {
  const m = handbookAttack({ deck: [43, 88, 14, 0], hex: [7] })
  for (const kind of ['flip', 'attack', 'flip', 'target']) step(m, kind)
  step(m, 'target', 1)
  assert.equal(m.state.sides[1].deck[0].n, 43)
})
test('实战示例 ③ 林地精灵先入墓，宁芙后回收，猎手先于新兵登场', () => {
  const m = handbookAttack({ deck: [0, 54, 47, 47, 47, 50, 48, 14], hex: [9] })
  for (let i = 0; i < 6; i++) {
    step(m, 'flip')
    step(m, 'attack')
    if (i < 2) step(m, 'choose', 1)
  }
  step(m, 'flip')
  step(m, 'target', 3)
  step(m, 'target', 0)
  step(m, 'target', 0)
  assert.deepEqual(
    m.state.sides[1].deck.map((x) => x.n),
    [54, 0, 14],
  )
  for (const expected of [
    [54, 10, 8],
    [0, 5, 5],
  ]) {
    step(m, 'attack')
    step(m, 'flip')
    const f = m.state.sides[1].field
    assert.deepEqual([f.n, f.atk, f.def], expected)
  }
})
test('实战示例 ⑤ 亡魂变为骸骨兵，遗言先摆渡两张，再分别造成 4 点直伤', () => {
  const m = scenario({ deck: [90, 34], hand: [114], hero: 4 }, { deck: [81, 81, 82, 14, 87, 0] })
  for (const kind of ['flip', 'equip', 'stand', 'flip', 'attack', 'flip', 'attack', 'flip']) step(m, kind)
  const soul = m.state.sides[1].field.card.uid
  step(m, 'target', 3)
  step(m, 'attack')
  assert.deepEqual(
    m.state.sides[1].bar.map((x) => x.n),
    [81, 81],
  )
  step(m, 'choose', 1)
  assert.equal(m.state.prompt.actor, 0)
  assert.equal(m.state.prompt.kind, 'flip')
  assert.deepEqual(
    m.state.sides[1].exit.map((x) => x.n),
    [81, 81],
  )
  assert.equal(m.state.sides[1].bar.length, 0)
  step(m, 'flip')
  step(m, 'stand')
  const [q, p] = m.state.sides
  assert.deepEqual([q.field.n, q.field.def], [34, 4])
  assert.deepEqual(
    q.bar.map((x) => x.n),
    [90],
  )
  assert.deepEqual(
    p.bar.map((x) => [x.n, x.uid]),
    [[81, soul]],
  )
  assert.equal(p.removed.length, 0)
  assert.deepEqual(
    m.state.events.filter((e) => e.source === '冥界骸骨兵' && !e.combat).map((e) => [e.n, e.hit]),
    [
      [90, 4],
      [34, 4],
    ],
  )
  assert.deepEqual(replay(structuredClone(m)), m.state)
})
test('双倍登场的宙斯可以分别耗雷荷，天雷不扣金币', () => {
  const m = scenario({ deck: [98] }, { deck: [23], hex: [0, 70], gold: 2 })
  startTurn(m)
  step(m, 'choose', 1)
  step(m, 'choose', 1)
  assert.equal(m.state.prompt.kind, 'attack')
  const [q, p] = m.state.sides
  assert.deepEqual([p.lightning, p.discharged, p.gold, q.field.def], [0, 2, 2, 3])
})
test('海螺精灵同席分别提供潮汐，逆流使斯库拉永久强化且下次穿透', () => {
  const m = handbookAttack({ deck: [25, 25, 5, 14, 32] })
  for (let i = 0; i < 2; i++) {
    step(m, 'flip')
    step(m, 'attack')
  }
  step(m, 'flip')
  let f = m.state.sides[1].field
  assert.deepEqual([f.n, f.atk, f.def], [5, cards[5].attack + 1, cards[5].defense + 1])
  assert.equal(m.state.sides[1].tide, 0)
  step(m, 'attack')
  step(m, 'flip')
  f = m.state.sides[1].field
  assert.deepEqual([f.n, f.atk, f.def, f.pierce], [32, 8, 6, true])
  step(m, 'attack')
  assert.equal(m.state.sides[0].field.defChanges.find((x) => x.source.includes('斯库拉')).def, -8)
})
test('疾闪时收回装备，先翻替守者再逆流，替守者可以立刻装备', () => {
  const m = scenario({ deck: [4, 4] }, { deck: [22, 14, 0], hand: [107] })
  startTurn(m)
  step(m, 'equip')
  step(m, 'attack')
  step(m, 'choose', 1)
  assert.equal(m.state.sides[1].hand[0].n, 107)
  step(m, 'flip')
  const p = m.state.sides[1]
  assert.deepEqual([p.field.n, p.deck[0].n, p.lightning], [14, 22, 1])
  step(m, 'equip')
  assert.deepEqual(m.state.sides[1].field.gear, [107])
})
test('代达罗斯的神器越过器灵传给下一名角色，按同一件神器计次', () => {
  const m = handbookAttack({ deck: [9, 103, 14, 4], hand: [107], hero: 4 })
  step(m, 'flip')
  step(m, 'equip')
  const uid = m.state.sides[1].field.items[0].card.uid
  step(m, 'attack')
  step(m, 'flip')
  assert.equal(m.state.sides[1].field.gear.length, 0)
  step(m, 'attack')
  step(m, 'flip')
  assert.equal(m.state.sides[1].field.items[0].card.uid, uid)
  step(m, 'attack')
  assert.equal(m.state.sides[1].spent[0].uid, uid)
})
test('技能击破不触发归冥，守擂者仍需手动补翻', () => {
  const m = scenario({ deck: [84, 4] }, { deck: [23], hex: [0] })
  startTurn(m)
  step(m, 'choose', 1)
  assert.equal(m.state.prompt.actor, 0)
  assert.deepEqual(
    m.state.sides[0].bar.map((x) => x.n),
    [84],
  )
  assert.equal(m.state.sides[0].exit.length, 0)
  step(m, 'flip')
  step(m, 'stand')
  assert.equal(m.state.prompt.kind, 'attack')
})
test('退场超过十张不触发爆库，卡戎没有结界目标时正常归冥', () => {
  const m = handbookAttack({ deck: [...Array(11).fill(84), 0] })
  for (let i = 0; i < 11; i++) {
    step(m, 'flip')
    step(m, 'attack')
  }
  assert.equal(m.state.sides[1].exit.length, 11)
  assert.equal(m.state.winner, null)
  step(m, 'flip')
})
