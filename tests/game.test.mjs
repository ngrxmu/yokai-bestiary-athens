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
    555,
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
  // Required copies and augments for the combinations taught in the trial.
  const plans = [
    { copies: { 14: 3, 22: 2, 23: 2, 24: 2 }, augments: [31, 53] },
    { copies: { 5: 2, 28: 2, 32: 2, 33: 2, 35: 2 }, augments: [8, 28] },
    { copies: { 57: 2, 81: 4, 82: 2, 89: 1, 90: 2 }, augments: [25, 56] },
    { copies: { 0: 2, 4: 2, 8: 1, 58: 3, 60: 1, 61: 2, 68: 2 }, augments: [30, 57] },
    { copies: { 72: 3, 75: 3, 77: 2, 78: 2, 95: 1 }, augments: [47, 62] },
    { copies: { 36: 3, 39: 3, 41: 1, 44: 1, 45: 1, 55: 1, 56: 1 }, augments: [26, 69] },
  ]
  assert.equal(catalog.quickDecks.length, plans.length)
  for (const [i, build] of catalog.quickDecks.entries()) {
    const { deck, groups, preview, spirits, hand, hex } = build
    const entries = groups.flatMap((g) => g.cards)
    assert.equal(new Set(entries.map(([n]) => n)).size, entries.length)
    assert.equal(new Set(preview).size, 3)
    assert.ok(preview.every((n) => deck.includes(n)))
    assert.ok(plans[i].augments.every((n) => hex.includes(n)))
    for (const [id, count] of Object.entries(plans[i].copies))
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
    assert.equal(spirits.length, i === 5 ? 2 : 1)
    assert.equal(hand.length, 2)
    assert.equal(new Set(gear).size, gear.length)
    assert.ok(gear.every((n) => cards[n].spirit && cards[n].grade !== '专属'))
    assert.ok(gear.length <= privateMarket({ ...player, shop: [] }).gearLimit)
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
      assert.deepEqual(loadout.deck, [...build.deck, ...build.spirits])
      assert.equal(loadout.deck.length, 18)
      const physical = g.matches[0].state.sides.find((s) => s.id === p.id).deck
      assert.equal(new Set(physical.map((x) => x.uid)).size, 18)
      assert.deepEqual(physical.map((x) => x.n).sort(), loadout.deck.slice().sort())
      assert.deepEqual(loadout.hand, [heroes[p.hero].relic, ...build.hand])
      assert.deepEqual(
        loadout.hex.map((n) => hex[n].tier),
        ['白银', '黄金', '棱彩'],
      )
      assert.deepEqual(loadout.hex, build.hex)
      assert.equal(loadout.capacity, build.barrierSlots)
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
      ['神谕 · 卫城重甲壁垒', 0, 3],
      ['装备 · 泰坦岩心', 1, 4],
      ['技能 · 代达罗斯', 1, 3],
    ],
  )
  assert.deepEqual(
    f.defChanges.map((r) => [r.source, r.def]),
    [['受伤 · 斯巴达重装兵', -3]],
  )
  verifyField(f)
  assert.deepEqual([f.atk, f.def, f.max], [5, 12, 15])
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
test('最后一击先处理神器奖励与穿透补翻，再判定空库', () => {
  const m = scenario({ deck: [0] }, { deck: [4], hand: [111] })
  startTurn(m)
  step(m, 'equip')
  step(m, 'attack')
  assert.equal(m.state.winner, null)
  assert.equal(m.state.sides[1].gold, 1)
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
  assert.equal(m.state.sides[1].field.n, 4)
  assert.equal(m.state.winner, null)
})
test('点金之触使角色沉默并归零攻击，防御和攻防来源仍可核对', () => {
  const m = scenario({ deck: [19] }, { deck: [95] })
  startTurn(m)
  step(m, 'choose', 1)
  const [q, p] = m.state.sides
  assert.equal(q.field.atk, 0)
  assert.ok(q.field.silent && q.field.golden)
  verifyField(q.field)
  assert.equal(p.gold, 0)
  step(m, 'attack')
  assert.equal(m.state.sides[1].gold, 2)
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
test('木马战败后转入对方结界，三匹木马分别独占三席并触发爆库', () => {
  const m = scenario({ deck: [4], capacity: 2, hex: [16, 62, 66], gold: 25 }, { deck: [62, 62, 62] })
  step(m, 'flip')
  step(m, 'stand')
  for (let i = 1; i <= 3; i++) {
    step(m, 'flip')
    step(m, 'attack')
    assert.equal(m.state.sides[0].slots, i)
  }
  assert.equal(m.state.reason, '结界爆库')
  assert.match(m.state.reasonDetail, /3 席.*上限 2 席/)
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
test('重装只增加交战伤害，单次锁伤最多扣四防', () => {
  const m = scenario({ deck: [4], hand: [114] }, { deck: [63] })
  for (const kind of ['flip', 'equip', 'stand', 'flip']) step(m, kind)
  const f = m.state.sides[1].field
  assert.deepEqual([f.atk, f.heavy], [4, 4])
  step(m, 'attack')
  assert.equal(m.state.sides[0].field.def, 6)
})
test('命运纺锤的三线分织可提前驻场、潜航器灵并保留牌顶', () => {
  const m = scenario({ deck: [4, 14, 107, 12], hand: [123] }, { deck: [4] })
  step(m, 'flip')
  step(m, 'equip')
  step(m, 'target')
  step(m, 'target')
  const p = m.state.sides[0]
  assert.deepEqual(
    p.bar.map((x) => x.n),
    [14],
  )
  assert.deepEqual(
    p.deck.map((x) => x.n),
    [12, 107],
  )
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
test('器灵归手后再装备，失灵后可铸灵置顶并保留实体编号', () => {
  const m = scenario({ deck: [98], hex: [16, 62, 66], gold: 25 }, { deck: [103, 14, 41, 14], hero: 4 })
  startTurn(m)
  step(m, 'attack')
  const uid = m.state.sides[1].hand[0].uid
  step(m, 'flip')
  step(m, 'equip')
  step(m, 'attack')
  assert.equal(m.state.sides[1].spent[0].uid, uid)
  step(m, 'flip')
  assert.equal(m.state.prompt.kind, 'attack')
  assert.equal(m.state.sides[1].deck[0].uid, uid)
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
  assert.equal(m.state.sides[1].gold, 1)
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

test('27 件器灵离场均归手，分别按卡面结算接力、获金、雷荷、潮汐与牌序', () => {
  const relays = {
    101: ['穿透', '+1/+1'],
    107: ['+0/+3'],
    109: ['+1/+1'],
    111: ['穿透'],
    112: ['+3/+0'],
    120: ['+2/+2'],
    121: ['双倍登场'],
    122: ['+2/+1'],
    124: ['+0/+3'],
    125: ['+1/+1'],
    126: ['+2/+1'],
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
    assert.equal(p.gold, n === 118 ? 2 : Number([103, 108, 125].includes(n)), label)
    assert.equal(p.lightning, Number([100, 103, 111, 112].includes(n)), label)
    assert.equal(p.tide, n === 123 ? 2 : 0, label)
    assert.equal(q.deck.length, n === 105 ? 2 : 3, label)
    assert.deepEqual(
      p.marks.map((x) => x.label),
      relays[n] || [],
      label,
    )
    assert.equal(!!q.field.stone, n === 119, label)
    assert.equal(!!p.freeSwap, n === 124, label)
    if ([104, 113, 123].includes(n))
      assert.deepEqual(
        p.deck.map((x) => x.n),
        [14, 4, 15],
        label,
      )
    if (n === 114)
      assert.deepEqual(
        p.deck.map((x) => x.n),
        [15, 14, 4],
        label,
      )
  }
})
test('器灵面板增强和双倍归手按各自神谕独立生效', () => {
  for (const hex of [[], [21], [42], [69], [21, 69], [42, 69]]) {
    const m = scenario({ deck: [98], hex: [16, 62, 66], gold: 25 }, { deck: [103, 14], hex })
    startTurn(m)
    const bonus = 2 * hex.filter((n) => n === 21 || n === 69).length
    const f = m.state.sides[1].field
    assert.equal(f.atk, cards[103].spirit.attack + bonus)
    assert.equal(f.def, cards[103].spirit.defense + bonus)
    step(m, 'attack')
    const p = m.state.sides[1]
    assert.equal(p.gold, hex.includes(42) || hex.includes(69) ? 2 : 1)
    assert.equal(p.hand.length, 1)
  }
})
test('冥河手术刀在翻牌前可先入墓再互换，用满两次后不再询问', () => {
  const m = scenario({ deck: [98], hex: [16, 62, 66], gold: 25 }, { deck: [14, 15, 16, 0], hero: 2 })
  startTurn(m)
  step(m, 'attack')
  step(m, 'target')
  const zones = () => [m.state.sides[1].bar.map((x) => x.n), m.state.sides[1].exit.map((x) => x.n)]
  assert.deepEqual(zones(), [[], [14]])
  step(m, 'flip')
  step(m, 'attack')
  step(m, 'target')
  step(m, 'target')
  assert.deepEqual(zones(), [[14], [15]])
  step(m, 'flip')
  step(m, 'target', 1)
  step(m, 'attack')
  assert.equal(m.state.prompt.kind, 'flip')
  assert.deepEqual(zones(), [[14, 16], [15]])
})
test('莱昂换防永久加 1/2，代战者从满防开始', () => {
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
  assert.deepEqual([field.n, field.atk, field.def], [14, 3, 4])
})
test('神匠回炉术只在翻牌前提供一次免费铸灵置顶', () => {
  const m = scenario({ deck: [98], hex: [16, 62, 66], gold: 25 }, { deck: [14, 0], hand: [107], hero: 5 })
  startTurn(m)
  step(m, 'equip')
  step(m, 'attack')
  step(m, 'target')
  step(m, 'choose')
  assert.equal(m.state.prompt.kind, 'flip')
  assert.deepEqual(
    m.state.sides[1].deck.map((x) => x.n),
    [107, 0],
  )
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
test('手册中的赫利俄斯满足岩土矮人大地光环条件，登场加成翻倍', () => {
  const m = handbookAttack({ deck: [58, 78, 14] })
  for (const kind of ['flip', 'attack', 'flip']) step(m, kind)
  const { field } = m.state.sides[1]
  assert.deepEqual([field.n, field.atk, field.def], [78, 3, 7])
})
test('手册 2.3 ① 歌姬下潜克拉肯塞入敌方牌顶，水手逆流后以 7/9 出战', () => {
  const m = handbookAttack({ deck: [28, 33, 5, 0] })
  step(m, 'flip')
  step(m, 'target')
  assert.deepEqual(
    m.state.sides[0].bar.map((x) => x.n),
    [0],
  )
  for (const kind of ['attack', 'flip', 'attack', 'flip']) step(m, kind)
  const f = m.state.sides[1].field
  assert.deepEqual([f.n, f.atk, f.def], [33, 7, 9])
})
test('手册 2.3 ② 信徒召回雷刃、接力独眼巨人、雷刃再次铸灵', () => {
  const m = handbookAttack({ deck: [39, 112, 41], hero: 4 })
  const panel = () => {
    const f = m.state.sides[1].field
    return [f.n, f.atk, f.def]
  }
  step(m, 'flip')
  assert.deepEqual(panel(), [39, 2, 2])
  step(m, 'equip')
  assert.deepEqual(panel(), [39, 7, 2])
  step(m, 'attack')
  assert.equal(m.state.sides[1].spent[0].n, 112)
  step(m, 'flip')
  assert.deepEqual(panel(), [41, 7, 5])
  step(m, 'attack')
  step(m, 'flip')
  assert.deepEqual(panel(), [112, 9, 6])
})
test('手册 2.3 ② 菲尼克斯留在退场区直到器灵归手，铸灵时不回顶', () => {
  const m = handbookAttack({ deck: [43, 41, 14], hero: 4, hand: [103] })
  step(m, 'flip')
  step(m, 'equip', 1)
  for (const kind of ['attack', 'flip']) step(m, kind)
  assert.equal(m.state.sides[1].exit[0].n, 43)
  assert.equal(m.state.sides[1].deck[0].n, 103)
  for (const kind of ['attack', 'flip', 'attack']) step(m, kind)
  assert.equal(m.state.sides[1].hand[0].n, 103)
  assert.equal(m.state.sides[1].deck[0].n, 43)
  step(m, 'flip')
  const { field } = m.state.sides[1]
  assert.deepEqual([field.n, field.atk, field.def], [43, 5, 5])
})
test('手册 2.3 ③ 林地精灵先入墓，宁芙后回收，猎手先于新兵登场', () => {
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
test('手册 2.3 ④ 莱昂换防后美杜莎的永久防御只计换防与石像馆，席位加成不计入重装', () => {
  const m = scenario(
    { deck: [98, 14, 25, 36, 47, 58, 69, 1, 1, 4], hand: [118], hex: [16, 62, 66], gold: 25, hero: 4 },
    { deck: [7, 7, 7, 7, 7, 7, 7, 68, 14, 4], hero: 3, hex: [30] },
  )
  for (const kind of ['flip', 'equip', 'stand']) step(m, kind)
  for (let i = 0; i < 7; i++) {
    step(m, 'flip')
    if (i) step(m, 'target', i)
    step(m, 'attack')
  }
  assert.equal(m.state.sides[0].slots, 7)
  step(m, 'flip')
  step(m, 'target')
  step(m, 'attack')
  step(m, 'flip')
  step(
    m,
    'target',
    m.state.sides[1].bar.findIndex((x) => x.n === 68),
  )
  const [q, p] = m.state.sides,
    f = p.field
  assert.equal(q.field.stone, true)
  assert.deepEqual([f.n, f.atk, f.def, f.permanentDefense, f.heavy], [68, 10, 19, 14, 7])
})
test('手册 2.3 ⑤ 冥响转化早于米诺斯摆渡技，三骸骨兵本战移除后发射骨炮', () => {
  const m = handbookAttack({ deck: [81, 81, 82, 82, 82, 87, 14] })
  for (let i = 0; i < 3; i++) {
    step(m, 'flip')
    step(m, 'attack')
  }
  step(m, 'flip')
  step(
    m,
    'target',
    m.state.sides[1].exit.findIndex((x) => x.n === 87),
  )
  assert.deepEqual(
    m.state.sides[1].deck.slice(0, 2).map((x) => x.n),
    [87, 81],
  )
  step(m, 'attack')
  step(m, 'flip')
  step(m, 'choose')
  step(m, 'attack')
  step(m, 'flip')
  step(m, 'attack')
  step(m, 'choose', 1)
  const [q, p] = m.state.sides
  assert.equal(q.field.defChanges.find((x) => x.source.includes('骨炮')).def, -6)
  assert.deepEqual(
    p.removed.map((x) => x.n),
    [81, 81, 81],
  )
})
test('战前电弧被塔罗斯反伤击破，跳过无效攻击并等待本人确认空库', () => {
  const m = scenario({ deck: [93] }, { deck: [14, 0], hand: [103], hero: 4 })
  startTurn(m)
  step(m, 'equip')
  assert.equal(m.state.winner, null)
  assert.deepEqual(m.state.prompt.options, ['确认无牌可翻'])
  assert.equal(m.state.prompt.actor, 1)
  assert.equal(m.state.sides[0].field.def, 6)
  assert.equal(m.state.sides[1].removed[0].n, 0)
  assert.ok(!m.state.events.some((e) => e.fx === 'attack'))
  step(m, 'flip')
  assert.equal(m.state.winner, 0)
})
test('千手百兵王反复充能三叉戟时，双方反复回库能识别循环', () => {
  const side = { hero: 4, hex: [67], hand: [113] }
  const m = scenario({ ...side, deck: [34] }, { ...side, deck: [1] })
  // Bound the number of decisions, so a regression fails instead of hanging.
  function reachChoice() {
    for (let i = 0; i < 140; i++) {
      const pr = m.state.prompt
      assert.ok(pr)
      if (pr.options.includes('主动认输')) return pr
      act(m, botChoice(pr, m.state))
    }
    assert.fail('三叉戟循环未提供选择')
  }
  const pr = reachChoice()
  assert.match(pr.label, /循环/)
  assert.equal(m.state.winner, null)
  step(m, 'choose', 0)
  assert.equal(m.state.prompt.kind, 'flip')
  assert.equal(m.state.winner, null)
  const next = reachChoice()
  step(m, 'choose', botChoice(next, m.state))
  assert.equal(m.state.reason, '主动认输')
  assert.notEqual(m.state.winner, next.actor)
  assert.ok(battleFinished(m.state))
})

test('器灵保留接力且不占角色顺位，神权禁令只封指定登场技', () => {
  const m = scenario(
    { deck: [98], gold: 25, hex: [51, 16, 62, 66] },
    { deck: [111, 103, 47, 23, 15], hex: [33], hero: 4 },
  )
  step(m, 'choose')
  startTurn(m)
  step(m, 'attack')
  step(m, 'flip')
  assert.equal(m.state.sides[1].marks[0].label, '穿透')
  assert.ok(!m.state.sides[1].field.pierce)
  step(m, 'attack')
  for (const n of [47, 23, 15]) {
    step(m, 'flip')
    step(m, 'equip', 2)
    const p = m.state.sides[1]
    assert.equal(p.field.n, n)
    assert.equal(!!p.field.twice, n === 15)
    assert.equal(p.marks.length, 0)
    if (n === 47) assert.ok(p.field.pierce)
    if (n === 23) {
      assert.equal(m.state.prompt.kind, 'attack')
      assert.equal(p.lightning, 2)
      assert.equal(p.field.pierce, true)
      assert.equal(p.field.atk, 4)
    }
    if (n !== 15) step(m, 'attack')
  }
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
test('波塞冬先掀台，选择牌底两张逆流时倒数第二张先出战', () => {
  const m = scenario({ deck: [4, 98] }, { deck: [35, 0, 26, 32] })
  startTurn(m)
  step(m, 'flip')
  step(m, 'stand')
  step(m, 'choose', 2)
  assert.deepEqual(
    m.state.sides[0].deck.map((x) => x.n),
    [4],
  )
  assert.deepEqual(
    m.state.sides[1].deck.map((x) => x.n),
    [26, 32, 0],
  )
  step(m, 'attack')
  step(m, 'flip')
  const f = m.state.sides[1].field
  assert.deepEqual([f.n, f.atk, f.def], [26, cards[26].attack + 1, cards[26].defense + 1])
})
test('海螺精灵同席分别提供潮汐，逆流使斯库拉永久双连击', () => {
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
  assert.deepEqual([f.n, f.atk, f.def, f.combo], [32, 6, 7, true])
  step(m, 'attack')
  assert.equal(m.state.sides[0].field.defChanges.find((x) => x.source.includes('斯库拉')).def, -12)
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
test('普罗透斯潮汐态两次拟态登场，第二次缺少神器时永久获得溢流补偿', () => {
  const m = handbookAttack({ deck: [41, 97, 0], hand: [103], hero: 4 })
  for (const k of ['flip', 'attack', 'flip', 'attack', 'flip']) step(m, k)
  const { field, deck } = m.state.sides[1]
  assert.deepEqual([field.origin, field.n, field.atk, field.def, field.permanentDefense], [97, 41, 8, 8, 8])
  assert.equal(deck[0].n, 103)
})
test('技能击破不触发归冥，守擂者仍需手动补翻', () => {
  const m = scenario({ deck: [81, 4] }, { deck: [15] })
  startTurn(m)
  assert.equal(m.state.prompt.actor, 0)
  assert.deepEqual(
    m.state.sides[0].bar.map((x) => x.n),
    [81],
  )
  assert.equal(m.state.sides[0].exit.length, 0)
  step(m, 'flip')
  step(m, 'stand')
  assert.equal(m.state.prompt.kind, 'attack')
})
test('退场超过十张不触发爆库，骨炮可以放弃', () => {
  const m = handbookAttack({ deck: [...Array(11).fill(81), 0] })
  for (let i = 0; i < 11; i++) {
    step(m, 'flip')
    step(m, 'attack')
    if (i >= 2) step(m, 'choose')
  }
  assert.equal(m.state.sides[1].exit.length, 11)
  assert.equal(m.state.winner, null)
  step(m, 'flip')
})
test('多张实体各自获得金币，战中净收入不超过 6 金', () => {
  const m = handbookAttack({ deck: [95, 95, 95, 95, 0], gold: 3 })
  for (let i = 0; i < 4; i++) {
    step(m, 'flip')
    step(m, 'choose')
    step(m, 'attack')
  }
  assert.equal(m.state.sides[1].gold, 9)
})
