import test from 'node:test'
import assert from 'node:assert/strict'
import { catalog, range, heroes, cards, hex, shuffle } from '../engine/catalog.mjs'
import { seatPlayer, createGame, action, tick, view } from '../engine/game.mjs'
import { botPrepare, market, refreshShop } from '../engine/market.mjs'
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
  const index = p.options.find((i) => i !== 1)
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
}
test('设计数据完整，所有专属神器能追溯到契约者', () => {
  assert.equal(cards.length, 122)
  assert.equal(
    cards.slice(0, 100).reduce((sum, c) => sum + c.publicCopies, 0),
    368,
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
    [23, 35, 90], // 奥林匹斯三巨头
    [97, 80, 33, 107, 113], // 潮汐拟态与丰饶三叉戟
    [90, 89, 57, 88], // 冥界四季与三头犬召回
    [68, 60, 61, 10, 18], // 戈耳工姐妹与斩妖诞马
    [95, 75, 120], // 点金王、财富之神与黄金天平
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
      assert.deepEqual(
        loadout.hex.map((n) => hex[n].tier),
        ['白银', '黄金', '棱彩'],
      )
      assert.deepEqual(loadout.hex, build.hex)
      assert.equal(loadout.capacity, build.barrierSlots)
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
  p.miss = 3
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
  assert.equal(m.state.sides[0].field.def, 2)
  assert.equal(m.state.prompt.kind, 'flip')
  assert.equal(m.state.prompt.actor, 1)
  assert.ok(m.state.events.some((e) => e.fx === 'block'))
})
test('装备、技能和神谕分项显示，受伤和回复只改变剩余防御，双方与重放可核对同一明细', () => {
  const m = duel()
  Object.assign(m.input[0], { deck: [9, 9], hand: [115], hex: [1, 10, 5] })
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
      ['神谕 · 重甲壁垒', 0, 2],
      ['装备 · 泰坦岩心', 1, 3],
      ['技能 · 代达罗斯', 1, 3],
    ],
  )
  assert.deepEqual(
    f.defChanges.map((r) => [r.source, r.def]),
    [['受伤 · 斯巴达重装兵', -3]],
  )
  verifyField(f)
  assert.deepEqual([f.atk, f.def, f.max], [5, 10, 13])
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
  const m = scenario({ deck: [0] }, { deck: [4], hand: [104] })
  startTurn(m)
  step(m, 'equip')
  step(m, 'attack')
  assert.equal(m.state.winner, null)
  assert.equal(m.state.sides[1].grace, 1)
  assert.equal(m.state.winner, null)
  assert.ok(m.state.overflow > 0)
  assert.equal(m.state.prompt.actor, 0)
  step(m, 'flip')
  assert.equal(m.state.winner, 1)
  assert.match(m.state.reasonDetail, /抵御穿透/)
})
test('莫比乌斯极简环可在牌库空时先回收退场牌，继续翻牌', () => {
  const m = scenario({ deck: [4] }, { deck: [4], hex: [19, 25], minimum: 1 })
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
  assert.ok(q.field.silent && q.field.stone)
  verifyField(q.field)
  assert.equal(p.gold, 0)
  step(m, 'attack')
  assert.equal(m.state.sides[1].gold, 2)
  assert.equal(m.state.sides[0].bar[0].stone, true)
})
test('大地图腾留下的石像独占席位，不为重装兵提供共席加成', () => {
  const m = scenario({ deck: [67], hex: [15] }, { deck: [4, 4, 4] })
  startTurn(m)
  step(m, 'attack')
  step(m, 'flip')
  step(m, 'target', 1) // 可以换出低攻凡人，此处保留石像
  const p = m.state.sides[1]
  assert.ok(p.bar[0].stone)
  assert.equal(p.field.atk, 3)
  assert.equal(p.field.def, 5)
  step(m, 'attack')
  assert.equal(m.state.sides[1].slots, 2)
})
test('贪金狮鹫只支付一金即获得 +3 攻与穿透，击破后按溢出伤害补翻', () => {
  const m = scenario({ deck: [4, 4] }, { deck: [17], gold: 3 })
  startTurn(m)
  step(m, 'choose', 1)
  const p = m.state.sides[1]
  assert.deepEqual([p.field.atk, p.gold, p.field.pierce], [6, 2, true])
  step(m, 'attack')
  assert.equal(m.state.overflow, 1)
  step(m, 'flip')
  step(m, 'stand')
  assert.equal(m.state.sides[0].field.def, 4)
  verifyField(m.state.sides[0].field)
})
test('潮汐潜望镜仅在战前潜航，焚毁降至五张不触发旧逆流', () => {
  const m = scenario({ deck: [67, 14, 15, 16, 17, 18, 19], hex: [20] }, { deck: [45] })
  step(m, 'target', 1)
  step(m, 'target', 2)
  startTurn(m)
  const p = m.state.sides[0]
  assert.equal(p.removed[0].n, 15)
  assert.equal(p.deck.length, 5)
  assert.equal(p.metrics[2], 1)
  assert.deepEqual(
    p.deck.map((x) => x.n),
    [16, 17, 18, 19, 14],
  )
})
test('织命三女神之剪的明牌仅本人能看，深渊颠倒海从牌底翻牌', () => {
  const m = scenario({ deck: [14, 15, 67], hex: [62, 66] }, { deck: [4] })
  assert.equal(battleView(m, 0).sides[0].top, 14)
  assert.equal(battleView(m, 1).sides[0].top, undefined)
  step(m, 'peek')
  step(m, 'flip')
  assert.equal(m.state.sides[0].field.n, 67)
})
test('木马战败后转入对方结界，三匹木马分别独占三席并触发爆库', () => {
  const m = scenario({ deck: [67], capacity: 2, hex: [10] }, { deck: [62, 62, 62] })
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
test('第十一张冥府卡入墓立即判负，冥后可抢先移除两张救场', () => {
  for (const rescue of [false, true]) {
    const deck = Array(12).fill(81)
    if (rescue) deck[0] = 89
    const m = scenario({ deck: [67, 58, 15, 14], hand: [118] }, { deck })
    for (const kind of ['flip', 'equip', 'target', 'target', 'stand']) step(m, kind)
    while (m.state.prompt) {
      assert.ok(m.moves.length < 70)
      act(m) // 保留墓牌，跳过骸骨合体
    }
    const p = m.state.sides[1]
    assert.equal(m.state.reason, rescue ? '牌库耗尽' : '冥府爆库')
    if (!rescue) assert.match(m.state.reasonDetail, /11 张.*上限 10 张/)
    assert.ok(battleFinished(m.state))
    assert.equal(p.dark, rescue ? 10 : 11)
    assert.equal(p.removed.length, rescue ? 2 : 0)
  }
})
test('埃癸斯神盾重塑基础攻防，装备加成单独保留', () => {
  const m = scenario({ deck: [67] }, { deck: [4, 14], hand: [117] })
  startTurn(m)
  step(m, 'equip', 1)
  step(m, 'attack')
  step(m, 'flip')
  step(m, 'equip')
  const f = m.state.sides[1].field
  assert.equal(f.n, 4)
  assert.deepEqual(f.base, { atk: 3, def: 5 })
  assert.deepEqual([f.atk, f.def], [4, 7])
  verifyField(f)
})
test('双生海卫对阵回满防御的安泰俄斯，人机能走出重复局面', () => {
  const m = scenario({ deck: [67, 58, 15, 14], hand: [118] }, { deck: [26, 27], hex: [40] })
  step(m, 'flip')
  step(m, 'equip')
  step(m, 'target')
  step(m, 'target')
  const b = replay(m, true)
  assert.equal(b.winner, 0)
  assert.equal(b.reason, '主动认输')
  assert.ok(b.turn > 20 && b.turn < 50)
})
test('潜航立即触发克拉肯，逆流按先进先出取牌，私有检视只发给自己', () => {
  const m = scenario({ deck: [5, 33, 31, 47], hex: [20] }, { deck: [14, 15, 16] })
  assert.equal(m.state.prompt.kind, 'target')
  assert.equal(battleView(m, 1).prompt.kind, 'wait')
  assert.doesNotMatch(JSON.stringify(battleView(m, 1)), /克拉肯/)
  act(m, 1)
  act(m, 1)
  assert.equal(m.state.sides[1].bar[0].n, 14)
  assert.deepEqual(
    m.state.sides[0].deck.map((x) => x.n),
    [5, 47, 31, 33],
  )
  step(m, 'flip')
  // 水手只逆流一次，先潜航的克拉肯先回顶。
  assert.deepEqual(
    m.state.sides[0].deck.map((x) => x.n),
    [33, 47, 31],
  )
  assert.equal(m.state.sides[0].metrics[2], 3)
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
  const m = scenario({ deck: [14, 4, 4] }, { deck: [23], gold: 2 })
  startTurn(m)
  step(m, 'choose', 1)
  assert.equal(m.state.prompt.actor, 0)
  assert.equal(m.state.sides[0].deck.length, 2)
  step(m, 'flip')
  step(m, 'stand')
  assert.equal(m.state.prompt.kind, 'attack')
  assert.equal(m.state.sides[0].field.def, 5)
  assert.equal(m.state.sides[1].gold, 1)
})
test('重装只增加交战伤害，单次锁伤最多扣四防', () => {
  const m = scenario({ deck: [4], hand: [108] }, { deck: [63] })
  for (const kind of ['flip', 'equip', 'stand', 'flip']) step(m, kind)
  const f = m.state.sides[1].field
  assert.deepEqual([f.atk, f.heavy], [4, 5])
  step(m, 'attack')
  assert.equal(m.state.sides[0].field.def, 6)
})
test('命运纺锤的三线分织可提前驻场、潜航器灵并保留牌顶', () => {
  const m = scenario({ deck: [4, 14, 107, 12], hand: [118] }, { deck: [4] })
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
  assert.equal(p.deck.at(-1).dived, true)
})
test('石像不参与后续同名叠席，免疫石化的圣域净土仍可合席', () => {
  for (const immune of [false, true]) {
    const m = scenario({ deck: [68] }, { deck: [14, 14, 14], hex: immune ? [45] : [] })
    startTurn(m)
    step(m, 'attack')
    step(m, 'flip')
    step(m, 'attack')
    assert.equal(m.state.sides[1].slots, immune ? 1 : 2)
    assert.equal(m.state.sides[1].bar.length, 2)
  }
})
test('同名与军官共席，单张剥离后保留原席与剩余驻场', () => {
  const m = scenario({ deck: [98], hex: [10], hand: [108] }, { deck: [0, 0, 4, 51, 15] })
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
  const m = scenario({ deck: [98], hex: [10] }, { deck: [103, 14, 41, 14], hero: 4 })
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
  m.input[1].hand = [104]
  replay(m)
  dice(m)
  act(m)
  act(m)
  act(m)
  assert.equal(m.state.prompt.kind, 'equip')
  act(m)
  act(m)
  assert.equal(m.state.sides[1].grace, 1)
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
test('免疫的零伤害不触发许德拉的攻击成长', () => {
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
  assert.equal(m.state.sides[0].field.atk, 4)
  assert.equal(m.state.sides[0].field.hits, 0)
})
test('冥府渡河合并退场并下调结界上限', () => {
  const m = duel()
  m.input[0].deck = [98]
  m.input[0].hex = [10]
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
  assert.equal(m.state.sides[0].field.def, 4, '双渡本身不造成伤害')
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
    if (r !== 11)
      for (const p of g.players) {
        if (p.spoils) assert.throws(() => action(g, p.id, { type: 'next' }), /战利品/)
        action(g, p.id, { type: 'next', spoils: p.id % 2 ? 'discount' : 'ticket' })
      }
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
    for (const p of g.players) {
      const converted = Math.min(3, Math.floor(p.grace / 4))
      const lastRound = p.history.slice(-2).reduce((sum, h) => sum + h.delta[0], 0)
      assert.equal(p.finalScore, lastRound - converted, '第六轮破平分不含终局神恩折分')
    }
    if (n === 5) {
      const mirrors = g.players.map((p) => p.history.filter((h) => h.id === 6).length)
      assert.ok(Math.max(...mirrors) - Math.min(...mirrors) <= 1)
    } else
      for (const p of g.players) {
        assert.equal(new Set(p.history.slice(0, n - 1).map((h) => h.id)).size, n - 1)
        for (let i = n - 1; i < 10; i++) assert.notEqual(p.history[i].id, p.history[i - 1].id)
        if (n === 6)
          for (const opp of g.players)
            assert.ok(p.history.slice(5, 10).filter((h) => h.id === opp.id).length <= 2)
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

test('v3.1 全部 22 件器灵离场时只触发对应归手技，不进结界', () => {
  const relays = { 101: '穿透', 104: '穿透', 105: '+3/+0', 115: '+0/+3', 117: '免疫首次伤害' }
  for (let n = 100; n < 122; n++) {
    const m = scenario({ deck: [98, 4, 4, 4], hex: [10] }, { deck: [n, 4, 15, 14] })
    startTurn(m)
    step(m, 'attack')
    if (n === 100 || n === 101) step(m, 'order', { order: [0, 1, 2], sink: -1 })
    const [q, p] = m.state.sides
    const label = cards[n].name
    assert.equal(m.state.prompt.kind, 'flip', label)
    assert.deepEqual(
      p.hand.map((c) => c.n),
      [n],
      label,
    )
    assert.equal(p.slots, 0, label)
    assert.equal(p.metrics[1], 1, label)
    assert.equal(p.gold, Number([103, 114, 120].includes(n)), label)
    assert.equal(p.grace, Number(n === 114), label)
    assert.equal(q.deck.length, n === 109 ? 2 : 3, label)
    assert.deepEqual(
      p.deck.map((c) => c.n),
      [106, 107, 118].includes(n) ? [14, 4, 15] : n === 108 ? [15, 14, 4] : [4, 15, 14],
      label,
    )
    assert.deepEqual(
      p.marks.map((mark) => mark.label),
      relays[n] ? [relays[n]] : [],
      label,
    )
    assert.equal(!!q.field.silent, n === 116, label)
    assert.equal(!!p.freeSwap, n === 119, label)
  }
})
test('器灵面板增强和双倍归手按各自神谕独立生效', () => {
  for (const hex of [[], [18], [42], [60], [18, 60], [42, 60]]) {
    const m = scenario({ deck: [98], hex: [10] }, { deck: [103, 14], hex })
    startTurn(m)
    const bonus = 2 * hex.filter((n) => n === 18 || n === 60).length
    const f = m.state.sides[1].field
    assert.equal(f.atk, cards[103].spirit.attack + bonus)
    assert.equal(f.def, cards[103].spirit.defense + bonus)
    step(m, 'attack')
    const p = m.state.sides[1]
    assert.equal(p.gold, hex.includes(42) || hex.includes(60) ? 2 : 1)
    assert.equal(p.hand.length, 1)
  }
})
test('冥河手术刀在翻牌前可先入墓再互换，用满两次后不再询问', () => {
  const m = scenario({ deck: [98], hex: [10] }, { deck: [14, 15, 16, 0], hero: 2 })
  startTurn(m)
  step(m, 'attack')
  step(m, 'target')
  const zones = () => [m.state.sides[1].bar.map((x) => x.n), m.state.sides[1].exit.map((x) => x.n)]
  assert.deepEqual(zones(), [[], [14]])
  step(m, 'flip')
  step(m, 'attack')
  step(m, 'target')
  assert.deepEqual(zones(), [[14], [15]])
  step(m, 'flip')
  step(m, 'attack')
  assert.equal(m.state.prompt.kind, 'flip')
  assert.deepEqual(zones(), [[14, 16], [15]])
})
test('莱昂换防仅加 1/1，代战者从满防开始', () => {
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
  assert.deepEqual([field.n, field.atk, field.def], [14, 3, 2])
})
test('神匠回炉术只在翻牌前提供一次免费铸灵置顶', () => {
  const m = scenario({ deck: [98], hex: [10] }, { deck: [14, 0], hand: [115], hero: 5 })
  startTurn(m)
  step(m, 'equip')
  step(m, 'attack')
  step(m, 'target')
  assert.equal(m.state.prompt.kind, 'flip')
  assert.deepEqual(
    m.state.sides[1].deck.map((x) => x.n),
    [115, 0],
  )
  step(m, 'flip')
  step(m, 'attack')
  assert.deepEqual(
    m.state.sides[1].marks.map((mark) => mark.label),
    ['+0/+3'],
  )
})
test('海皇鳞铠限制承伤但击破后的穿透仍按原伤害计算', () => {
  const m = scenario({ deck: [14, 4], hand: [108], hero: 4 }, { deck: [0, 18] })
  for (const kind of ['flip', 'equip', 'stand', 'flip', 'attack']) step(m, kind)
  assert.equal(m.state.sides[0].field.def, 4)
  step(m, 'flip')
  step(m, 'attack')
  step(m, 'target', 1) // 天马可放弃把上一张新兵送回牌顶。
  assert.equal(m.state.overflow, 1)
  assert.equal(m.state.prompt.kind, 'flip')
  assert.equal(m.state.prompt.actor, 0)
  step(m, 'flip')
  step(m, 'stand')
  assert.equal(m.state.sides[0].field.def, 4)
})
test('三张同名低稀有角色获得固定强化，并可叠加雅典民主制', () => {
  const m = scenario({ deck: [98], hex: [10] }, { deck: [4, 4, 4], hex: [34, 64] })
  startTurn(m)
  const f = m.state.sides[1].field
  assert.deepEqual(f.base, { atk: 5, def: 7 })
  assert.deepEqual([f.atk, f.def], [8, 10])
})
test('波塞冬的深渊齐射只为逆流的两张卡强化，攻防沿用新版 6/7', () => {
  const m = scenario({ deck: [98] }, { deck: [35, 14, 15, 16] })
  startTurn(m)
  step(m, 'choose', 1)
  const { field, deck } = m.state.sides[1]
  assert.deepEqual([field.atk, field.def], [6, 7])
  assert.deepEqual(
    deck.map((x) => x.n),
    [15, 16, 14],
  )
})

test('器灵不占角色顺位，神权禁令能封天雷但不封自带穿透', () => {
  const m = scenario({ deck: [98], hex: [10, 46] }, { deck: [103, 47, 23, 15], hex: [41], hero: 4 })
  step(m, 'choose', 0)
  startTurn(m)
  step(m, 'attack')
  for (const n of [47, 23, 15]) {
    step(m, 'flip')
    step(m, 'equip', 1)
    const p = m.state.sides[1]
    assert.equal(p.field.n, n)
    assert.equal(!!p.field.twice, n === 15)
    if (n === 23) {
      assert.equal(m.state.prompt.kind, 'attack')
      assert.equal(p.gold, 1)
      assert.equal(p.field.pierce, true)
    }
    if (n !== 15) step(m, 'attack')
  }
})
test('双倍登场的宙斯可分两次选择天雷，分别扣费', () => {
  const m = scenario({ deck: [98] }, { deck: [23], hex: [52], gold: 2 })
  startTurn(m)
  step(m, 'choose', 1)
  step(m, 'choose', 1)
  assert.equal(m.state.prompt.kind, 'attack')
  assert.equal(m.state.sides[1].gold, 0)
  assert.equal(m.state.sides[0].field.def, 3)
})
test('日月锻炉盟约只共享光环，自然技能从结界回牌也会铸灵', () => {
  const m = scenario({ deck: [98], hex: [10] }, { deck: [37, 52, 14], hero: 4, hex: [14, 51], hand: [115] })
  startTurn(m)
  step(m, 'equip')
  step(m, 'attack')
  assert.deepEqual(
    m.state.sides[1].bar.map((x) => x.n),
    [37],
  )
  step(m, 'flip')
  const p = m.state.sides[1]
  assert.equal(p.spent.length, 0)
  assert.deepEqual(
    p.deck.map((x) => x.n),
    [37, 14, 115],
  )
})
test('双方传送带持续回库时提供继续或认输，继续打不会直接结算', () => {
  const side = { deck: [20, 81, 73, 14, 25, 54, 36, 58], hero: 4, hex: [57] }
  const m = scenario(side, side)
  for (let i = 0; i < 400 && m.state.prompt && !m.state.prompt.options.includes('主动认输'); i++) {
    act(m, botChoice(m.state.prompt, m.state))
  }
  assert.equal(m.state.winner, null)
  assert.match(m.state.prompt.label, /衔尾蛇传送带/)
  step(m, 'choose', 0)
  assert.equal(m.state.winner, null)
  assert.equal(m.state.prompt.kind, 'flip')
  replay(m, true)
  assert.equal(m.state.reason, '主动认输')
  assert.ok(battleFinished(m.state))
})

test('下一棒印记会跳过器灵，留给之后翻开的角色', () => {
  const m = scenario({ deck: [98], hex: [10] }, { deck: [104, 103, 14], hero: 4 })
  startTurn(m)
  step(m, 'attack')
  step(m, 'flip')
  assert.equal(!!m.state.sides[1].field.pierce, false)
  assert.equal(m.state.sides[1].marks[0].label, '穿透')
  step(m, 'attack')
  step(m, 'flip')
  assert.equal(m.state.sides[1].field.pierce, true)
  assert.equal(m.state.sides[1].marks.length, 0)
})
test('波吕丢刻斯先对调顶底，双生神谕仍能让卡斯托尔接棒', () => {
  const m = scenario({ deck: [98] }, { deck: [27, 14, 26, 15], hex: [40] })
  startTurn(m)
  const p = m.state.sides[1]
  assert.deepEqual(
    p.deck.map((x) => x.n),
    [26, 15, 14],
  )
  assert.equal(p.metrics[2], 2)
})
test('卧薪尝胆仅在落败时追加 2 金 1 神恩', () => {
  const result = (bonus) => {
    const g = quickMatch(5, 3)
    const m = scenario({ deck: [0] }, { deck: [4] })
    for (const p of g.players) p.hex = bonus ? [26] : []
    g.matches = [m]
    startTurn(m)
    step(m, 'attack')
    action(g, 0, { type: 'move', step: m.moves.length, value: 0 })
    assert.equal(m.state.winner, 1)
    return g.players.map((p) => [p.gold, p.grace])
  }
  const [lost, won] = result(false)
  assert.deepEqual(result(true), [[lost[0] + 2, lost[1] + 1], won])
})

// A defender with the Golden Fleece survives the setup cards in §2.3.
function handbookAttack(player) {
  const m = scenario({ deck: [98, 0, 4], hand: [114], hex: [10, 63], gold: 24, hero: 4 }, player)
  for (const kind of ['flip', 'equip', 'stand']) step(m, kind)
  return m
}
test('手册中的赫利俄斯满足岩土矮人大地光环条件，登场加成翻倍', () => {
  const m = handbookAttack({ deck: [58, 78, 14] })
  for (const kind of ['flip', 'attack', 'flip']) step(m, kind)
  const { field } = m.state.sides[1]
  assert.deepEqual([field.n, field.atk, field.def], [78, 6, 8])
})
test('手册 2.3 ① 克拉肯叠加歌姬、潜航和水手加成，按 9 攻溢出 5 点', () => {
  const battle = scenario({ deck: [98, 0, 4], hex: [10] }, { deck: [28, 33, 5, 14] })
  startTurn(battle)
  assert.deepEqual(
    battle.state.sides[0].bar.map((x) => x.n),
    [0],
  )
  for (const kind of ['attack', 'flip', 'attack']) step(battle, kind)
  assert.equal(battle.state.sides[0].field.def, 7)
  step(battle, 'flip')
  const [q, p] = battle.state.sides
  assert.deepEqual([p.field.n, p.field.atk, p.field.def, q.field.def], [33, 9, 11, 4])
  step(battle, 'attack')
  step(battle, 'target', 1)
  assert.equal(battle.state.overflow, 5)
  assert.equal(battle.state.prompt.actor, 0)
})
test('手册 2.3 ② 信徒召回雷刃、接力独眼巨人、雷刃再次铸灵', () => {
  const m = handbookAttack({ deck: [39, 105, 41, 0], hero: 4 })
  const panel = () => {
    const f = m.state.sides[1].field
    return [f.n, f.atk, f.def]
  }
  step(m, 'flip')
  assert.deepEqual(panel(), [39, 2, 2])
  step(m, 'equip')
  assert.deepEqual(panel(), [39, 7, 2])
  step(m, 'attack')
  assert.equal(m.state.sides[1].spent[0].n, 105)
  step(m, 'flip')
  assert.deepEqual(panel(), [41, 7, 5])
  step(m, 'attack')
  step(m, 'flip')
  assert.deepEqual(panel(), [105, 9, 6])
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
  const m = handbookAttack({ deck: [0, 54, 47, 47, 47, 50, 48, 14], hex: [19] })
  for (let i = 0; i < 6; i++) {
    step(m, 'flip')
    step(m, 'attack')
    if (i < 2) step(m, 'choose', 1)
  }
  step(m, 'flip')
  step(m, 'target', 3)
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
test('手册 2.3 ④ 莱昂换出美杜莎，姐妹共席和换防加成均保留', () => {
  const m = handbookAttack({ deck: [0, 4, 8, 60, 61, 68, 14], hero: 3 })
  for (let i = 0; i < 6; i++) {
    step(m, 'flip')
    if (i) step(m, 'target', i)
    step(m, 'attack')
  }
  assert.equal(m.state.sides[1].slots, 2)
  step(m, 'flip')
  step(m, 'target', 5)
  const { field, slots } = m.state.sides[1]
  assert.deepEqual([field.n, field.atk, field.def, slots], [68, 7, 15, 3])
})
test('手册 2.3 ⑤ 九墓可先合体或保留到米诺斯登场，均减至六墓', () => {
  const m = handbookAttack({ deck: [82, 81, 81, 81, 82, 82, 82, 82, 81, 82, 87, 0] })
  for (let i = 0; i < 9; i++) {
    if (m.state.prompt.kind === 'choose') step(m, 'choose', 0)
    step(m, 'flip')
    if (m.state.prompt.kind === 'peek') {
      step(m, 'peek')
      if (m.state.prompt.kind === 'target') step(m, 'target', i === 0 ? 0 : m.state.prompt.cards.length)
    }
    step(m, 'attack')
  }
  assert.equal(m.state.sides[1].dark, 9)
  assert.equal(m.state.sides[1].limit, 4)
  for (const merge of [0, 1]) {
    const b = structuredClone(m)
    step(b, 'choose', merge)
    step(b, 'flip')
    if (!merge) for (let i = 0; i < 3; i++) step(b, 'target')
    const { field, dark, limit } = b.state.sides[1]
    assert.deepEqual([field.n, field.atk, field.def], merge ? [81, 7, 3] : [87, 8, 7])
    assert.deepEqual([field.pierce, dark, limit], [true, 6, 5])
  }
})

test('雅典娜远程发动天马的登场技不会取得自带穿透，月神效仿则可以', () => {
  const m = handbookAttack({ deck: [18, 79, 14] })
  step(m, 'flip')
  step(m, 'attack')
  step(m, 'flip')
  step(m, 'order', { order: [0], sink: -1 })
  step(m, 'choose')
  assert.equal(m.state.prompt.kind, 'attack')
  assert.equal(!!m.state.sides[1].field.pierce, false)
  const moon = handbookAttack({ deck: [18, 77, 14] })
  step(moon, 'flip')
  step(moon, 'attack')
  step(moon, 'flip')
  step(moon, 'choose')
  assert.equal(moon.state.sides[1].field.pierce, true)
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
test('盖亚不能把同名的石像席与普通席合并', () => {
  const m = scenario({ deck: [63], hex: [10] }, { deck: [0, 0, 66, 14] })
  startTurn(m)
  step(m, 'attack')
  step(m, 'flip')
  step(m, 'attack')
  step(m, 'flip')
  step(m, 'choose', 0)
  assert.equal(m.state.prompt.kind, 'attack')
  assert.equal(m.state.sides[1].slots, 2)
})

test('千手百兵王反复充能三叉戟时，许德拉持续成长也能识别循环', () => {
  const side = { hero: 4, hex: [54], hand: [107] }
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
  assert.match(pr.label, /波塞冬三叉戟/)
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
