import test from 'node:test'
import assert from 'node:assert/strict'
import { catalog, range, heroes, cards, hex, shuffle } from '../engine/catalog.mjs'
import { seatPlayer, createGame, action, tick, view } from '../engine/game.mjs'
import { botPrepare, market, refreshShop } from '../engine/market.mjs'
import { botChoice, makeMatch, replay, submit, battleView } from '../engine/battle.mjs'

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
  const index = p.options.find((i) => i !== 1)
  go('draft', { i: index })
  if (p.reward?.length) go('reward', { n: p.reward[0] })
  assert.deepEqual(view(g, p.id).me.pack, [null, null, null, null, null])
  assert.throws(() => go('pack', { i: 0 }))
  for (const i of range(5)) go('unseal', { i })
  go('pack', { i: 1 })
}
test('设计数据完整，所有专属神器能追溯到契约者', () => {
  assert.equal(cards.length, 122)
  assert.equal(
    cards.slice(0, 100).reduce((sum, c) => sum + c.publicCopies, 0),
    304,
  )
  assert.equal(hex.length, 72)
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
test('快速对决的六套流派与图鉴一致，人机和玩家共享构筑，独立持牌', () => {
  const builds = catalog.quickDecks
  // Check each combo's actual members. Rarity alone doesn't enable a bond.
  const cores = [
    [23, 35, 90],         // 奥林匹斯三巨头
    [97, 80, 33, 107, 113], // 潮汐拟态与丰饶三叉戟
    [90, 89, 57, 88],     // 冥界四季与三头犬召回
    [68, 60, 61, 10, 18], // 戈耳工姐妹与斩妖诞马
    [95, 75, 120],        // 点金王、财富之神与黄金天平
    [45, 55, 44, 56, 41], // 日月双生子与锻炉爱侣
  ]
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
      assert.equal(loadout.deck.length, 13)
      assert.equal(build.deck.filter((n) => cards[n].rarity === 'SP').length, 1)
      assert.ok(cores[p.hero].every((n) => loadout.deck.includes(n) || loadout.hand.includes(n)))
      assert.ok(build.spirits.every((n) => cards[n].spirit))
      assert.deepEqual(loadout.hand, [heroes[p.hero].relic, ...build.hand])
      assert.deepEqual(loadout.hex.map((n) => hex[n].tier), ['白银', '黄金', '棱彩'])
      assert.deepEqual(loadout.hex, build.hex)
      assert.equal(loadout.capacity, build.barrierSlots)
      assert.equal(loadout.will, p.hero === 3 ? 4 : 0)
      assert.equal(loadout.gold, build.gold)
      assert.equal(loadout.grace, build.grace)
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
test('手动启程、锁槽、刷新与牌池守恒', () => {
  const g = table(),
    p = g.players[0]
  openPack(g, p)
  const total = () =>
    g.stock.slice(0, 100).reduce((s, v) => s + v, 0) + p.deck.length + p.shop.filter(Boolean).length
  const initial = total()
  const kept = p.shop[0].n
  market(g, p, { type: 'lock', i: 0 })
  market(g, p, { type: 'lock', i: 1 })
  assert.throws(() => market(g, p, { type: 'lock', i: 2 }))
  market(g, p, { type: 'refresh' })
  assert.equal(p.shop[0].n, kept)
  assert.equal(total(), initial)
  p.gold = 50
  market(g, p, { type: 'buy', n: kept, i: 0 })
  assert.equal(total(), initial)
  market(g, p, { type: 'sell', n: kept, i: p.deck.length - 1 })
  assert.equal(total(), initial)
  g.round = 3
  p.miss = 2
  refreshShop(g, p)
  assert.ok(p.shop.some((x) => x?.n != null && cards[x.n].rarity === 'SSR'))
})
test('神器同域精锻、器灵配置与神殿扩建上限', () => {
  const g = table(),
    p = g.players[5]
  openPack(g, p)
  p.gold = 20
  p.grace = 20
  const initial = p.capacity
  p.gear = p.gear.filter((o) => cards[o.n].grade === '专属')
  market(g, p, { type: 'forge', n: 103 })
  const i = p.gear.length - 1
  assert.equal(p.gold, 17)
  assert.throws(() => market(g, p, { type: 'forge', n: 107, materials: [i] }))
  market(g, p, { type: 'forge', n: 104, materials: [i] })
  assert.equal(p.gold, 13)
  market(g, p, { type: 'spirit', i, n: 104 })
  assert.ok(p.gear[i].spirit)
  for (let j = 0; j < 2; j++) market(g, p, { type: 'expand' })
  assert.equal(p.capacity, initial + 2)
  assert.throws(() => market(g, p, { type: 'expand' }))
})
function duel() {
  return makeMatch(
    range(2).map((id) => ({ id, hero: 5, hex: [], deck: [4, 4, 4], gear: [], capacity: 8, gold: 0, grace: 0 })),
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
  assert.equal(m.state.sides[0].field.def, 3)
  assert.equal(m.state.prompt.kind, 'flip')
  assert.equal(m.state.prompt.actor, 1)
  assert.ok(m.state.events.some((e) => e.fx === 'block'))
})
test('装备、技能和神谕分项显示，受伤和回复只改变剩余防御，双方与旧存档可核对同一明细', () => {
  const m = duel()
  Object.assign(m.input[0], { deck: [9, 9], hand: [115], hex: [1, 10, 5] })
  replay(m)
  dice(m)
  for (const kind of ['flip', 'equip', 'stand', 'flip', 'attack']) {
    assert.equal(m.state.prompt.kind, kind)
    act(m)
  }
  const f = battleView(m, 0).sides[0].field
  assert.deepEqual(f.base, { atk: 3, def: 5 })
  assert.deepEqual(f.buffs.map((r) => [r.source, r.atk, r.def]), [
    ['神谕 · 雅典娜的隐忍', 0, 2],
    ['神谕 · 神谕信标', 1, 1],
    ['装备 · 泰坦岩心', 1, 4],
    ['技能 · 代达罗斯', 1, 4],
    ['神谕 · 宁芙甘露', 0, 2],
  ])
  assert.deepEqual(f.defChanges.map((r) => [r.source, r.def]), [
    ['受伤 · 斯巴达重装兵', -2],
    ['回复 · 泰坦岩心', 1],
  ])
  verifyField(f)
  assert.deepEqual([f.atk, f.def, f.max], [6, 17, 18])
  assert.deepEqual(battleView(m, 1).sides[0].field, f)
  const old = structuredClone(m)
  delete old.state.sides[0].field.buffs
  assert.deepEqual(battleView(old, 1).sides[0].field, f)
  assert.deepEqual(old.moves, m.moves)
})
test('负面效果只记录实际扣除的属性，防御不会显示为负数', () => {
  const m = duel()
  m.input[0].deck = [19]
  m.input[1].hex = [46]
  replay(m)
  dice(m)
  act(m)
  assert.match(m.state.prompt.label, /命运干预/)
  act(m, 1)
  const f = m.state.sides[0].field
  assert.ok(f.silent)
  assert.deepEqual(f.buffs, [{ source: '敌方 · 命运干预', atk: -2, def: -1, count: 1 }])
  verifyField(f)
})
test('沉底与接力在手动翻牌时归入本次登场，来源可叠加且不会泄露牌顶', () => {
  const m = duel()
  Object.assign(m.input[0], { deck: [4], hex: [20, 41, 62], bet: 2 })
  replay(m)
  assert.equal(m.state.prompt.kind, 'order')
  act(m, { order: [0], sink: 0 })
  dice(m)
  const hidden = battleView(m, 1).sides[0]
  assert.equal(hidden.field, null)
  assert.equal(hidden.deck, 1)
  assert.doesNotMatch(JSON.stringify(hidden), /斯巴达重装兵|沉底 · 潮汐蓄水/)
  act(m)
  const f = m.state.sides[0].field
  assert.deepEqual(f.buffs.map((r) => [r.source, r.atk, r.def, r.count]), [
    ['沉底 · 潮汐蓄水', 2, 2, 1],
    ['接力 · 海盗赌约', 2, 1, 1],
    ['神谕 · 双倍神谕', 3, 2, 2],
    ['神谕 · 接力交响', 1, 1, 1],
  ])
  verifyField(f)
})
test('同一张牌复活时仅保留本次适用的加成', () => {
  const m = duel()
  Object.assign(m.input[0], { deck: [38], hex: [20] })
  m.input[1].deck = [19, 19]
  replay(m)
  act(m, { order: [0], sink: 0 })
  dice(m)
  act(m)
  assert.equal(m.state.sides[0].field.buffs[0].source, '沉底 · 潮汐蓄水')
  for (const kind of ['stand', 'flip', 'attack', 'flip']) {
    assert.equal(m.state.prompt.kind, kind)
    act(m)
  }
  const f = m.state.sides[0].field
  assert.deepEqual(f.buffs, [{ source: '技能 · 不熄炎灵', atk: 1, def: 0, count: 1 }])
  assert.deepEqual(f.defChanges, [])
  verifyField(f)
})
test('击破后的离场效果提高防御上限，溢出伤害仍计入剩余防御', () => {
  const m = duel()
  m.seed = 2 // 金羊毛在受到致命伤害后掷出高点，触发双面神骰。
  Object.assign(m.input[0], { deck: [58, 58], hex: [48, 19], hand: [114] })
  m.input[1].deck = [19, 19]
  replay(m)
  while (m.state.prompt.label !== '卡戎摆渡令') {
    const pr = m.state.prompt
    assert.ok(m.moves.length < 20)
    act(m, pr.kind === 'first' ? pr.actor : botChoice(pr, m.state))
  }
  const f = m.state.sides[0].field
  assert.deepEqual([f.def, f.max], [0, 8])
  assert.equal(f.defChanges.at(-1).source, '受伤 · 溢出伤害')
  verifyField(f)
})
test('穿透击杀后暂停，溢出伤害等待被攻击方手动翻牌', () => {
  const m = duel()
  m.input[1].hand = [104]
  replay(m)
  dice(m)
  act(m)
  act(m)
  act(m)
  assert.equal(m.state.prompt.kind, 'equip')
  act(m)
  act(m)
  assert.equal(m.state.prompt.actor, 0)
  assert.equal(m.state.prompt.kind, 'flip')
  assert.equal(m.state.overflow, 1)
  assert.equal(m.state.sides[0].deck.length, 2)
  assert.ok(m.state.events.some((e) => e.fx === 'kill'))
  act(m)
  act(m)
  assert.equal(m.state.sides[0].field.def, 4)
})
test('免疫的零伤害不触发许德拉的受伤神恩', () => {
  const m = duel()
  m.input[0].deck = [34, 34, 34]
  m.input[0].hand = [106]
  replay(m)
  dice(m)
  act(m)
  act(m)
  act(m)
  act(m)
  act(m)
  assert.equal(m.state.sides[0].grace, 0)
  assert.equal(m.state.sides[0].field.hits, 0)
})
test('冥府渡河合并退场并下调结界上限', () => {
  const m = duel()
  m.input[0].deck = [67]
  m.input[1].deck = [81, 81, 81]
  replay(m)
  dice(m)
  act(m)
  act(m)
  act(m)
  act(m)
  act(m)
  act(m)
  assert.equal(m.state.sides[1].exit.length, 2)
  assert.equal(m.state.sides[1].bar.length, 0)
  assert.equal(m.state.sides[1].limit, 7)
})
function tournament(n) {
  const g = table(n)
  for (let r = 0; r < 12; r++) {
    assert.equal(g.phase, 'prep')
    for (const p of g.players) {
      botPrepare(g, p)
      p.ready = false
      action(g, p.id, { type: p.loans?.length ? 'borrow' : 'ready' })
    }
    assert.equal(g.phase, 'battle')
    assert.equal(g.matches.length, Math.ceil(n / 2))
    for (const m of g.matches) {
      let count = 0
      while (m.state.prompt) {
        assert.ok(count++ < 1500)
        const { state: b } = m
        actionOrTick(g, m, b)
      }
    }
    assert.ok(g.players.every((p) => p.played === r + 1))
    if (r !== 11) for (const p of g.players) action(g, p.id, { type: 'next' })
  }
  return g
}
function actionOrTick(g, m, b) {
  if (b.prompt.actor === 6) assert.ok(tick(g))
  else action(g, b.prompt.actor, { type: 'move', step: m.moves.length, value: botChoice(b.prompt, b) })
}
for (const n of [6, 5, 4])
  test(n + ' 人联赛完成全部 12 场与计分', () => {
    const g = tournament(n)
    assert.equal(g.phase, 'end')
    assert.ok(g.players.every((p) => Number.isFinite(p.score) && p.hex.length === 3 && p.history.length === 12))
    if (n === 5) {
      const mirrors = g.players.map((p) => p.history.filter((h) => h.id === 6).length)
      assert.ok(Math.max(...mirrors) - Math.min(...mirrors) <= 1)
    } else
      for (const p of g.players) {
        assert.equal(new Set(p.history.slice(0, n - 1).map((h) => h.id)).size, n - 1)
        for (let i = n - 1; i < 10; i++) assert.notEqual(p.history[i].id, p.history[i - 1].id)
        if (n === 6)
          for (const opp of g.players) assert.ok(p.history.slice(5, 10).filter((h) => h.id === opp.id).length <= 2)
      }
  })
test('随机角色、器灵、神谕组合均能独立结算', () => {
  for (let k = 0; k < 100; k++) {
    const m = makeMatch(
      range(2).map((id) => ({
        id,
        hero: k % 6,
        hex: shuffle(range(72)).slice(0, 3),
        gold: 18,
        grace: 10,
        capacity: 8,
        deck: shuffle(range(100)).slice(0, 18),
        gear: shuffle(range(22))
          .slice(0, 6)
          .map((x, i) => ({ n: 100 + x, spirit: i % 2 })),
      })),
      true,
    )
    assert.ok([0, 1].includes(m.state.winner))
  }
})
