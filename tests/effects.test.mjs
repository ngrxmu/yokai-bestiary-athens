import test from 'node:test'
import assert from 'node:assert/strict'
import { cards } from '../engine/catalog.mjs'
import { replay, battleView } from '../engine/battle.mjs'
import { duelWithDecks as duel, decide as step } from '../scripts/duel.mjs'
const ns = (zone) => zone.map((x) => x.n)
function play(m, ...actions) {
  for (const a of actions) Array.isArray(a) ? step(m, ...a) : step(m, a)
  return m.state.sides
}
function ready(right, left = { deck: [98, 0, 4] }) {
  const m = duel(left, right)
  play(m, 'flip', 'stand', 'flip')
  return m
}
const skip = ['equip', 1]
test('锁伤、连续穿透及逐人奖励 · 9 攻横穿 4、2、3 防，神矛仅给 2 金', () => {
  const m = duel(
    { hero: 4, deck: [63, 0, 88], hand: [114] },
    { deck: [19, 19, 47, 23], hand: [111], hex: [13] },
  )
  play(m, 'flip', 'equip', 'stand')
  for (const def of [9, 5, 4]) {
    play(m, 'flip', skip, 'attack')
    assert.equal(m.state.sides[0].field.def, def)
  }
  play(m, 'flip', 'equip')
  assert.equal(m.state.sides[1].field.atk, 9)
  step(m, 'attack')
  for (const [overflow, gold] of [
    [5, 1],
    [3, 2],
  ]) {
    assert.equal(m.state.overflow, overflow)
    assert.equal(m.state.sides[1].gold, gold)
    play(m, 'flip', 'stand')
  }
  const [q, p] = m.state.sides
  assert.deepEqual([p.field.role, p.field.kills, p.lightning, p.gold], ['守', 3, 5, 3])
  assert.deepEqual(ns(q.exit), [88])
  assert.deepEqual(ns(q.bar), [63, 0])
  assert.deepEqual(replay(structuredClone(m)), m.state)
})
test('许德拉攻擂失败后潜航击破，原守方不补翻，己方补翻守擂', () => {
  const m = ready({ deck: [34, 4], hex: [13] }, { deck: [4] })
  const [q, p] = play(m, 'attack', ['choose', 1])
  assert.deepEqual([m.state.prompt.actor, m.state.prompt.kind, m.state.guard, p.gold], [1, 'flip', 1, 1])
  assert.deepEqual(ns(q.bar), [4])
  assert.deepEqual(ns(p.deck), [4, 34])
  assert.equal(step(m, 'flip').sides[1].field.role, '守')
})
test('鱼雷舱立即打断克洛诺斯的第二次逆流和双倍标记，原守将潜航', () => {
  const m = duel({ deck: [80, 0, 26], hex: [28] }, { deck: [4] })
  play(m, 'flip', ['choose', 1])
  assert.deepEqual(ns(m.state.sides[0].deck), [26, 0, 80])
  const [p] = play(m, 'flip')
  assert.deepEqual([p.field.n, p.field.atk, p.field.def, p.marks.length], [26, 6, 6, 0])
  assert.deepEqual(ns(p.deck), [0, 80])
  assert.equal(m.state.prompt.kind, 'stand')
})
test('贪金狮鹫电弧遭反击陨落，不能在离场后领取雷荷', () => {
  const m = ready({ deck: [17, 4] }, { deck: [61] })
  const [q, p] = m.state.sides
  assert.deepEqual([q.field.def, p.field, p.lightning], [4, null, 0])
  assert.deepEqual(ns(p.bar), [17])
  assert.equal(m.state.prompt.kind, 'flip')
})
test('塔罗斯受击焚库引爆日珥，嵌套直伤击破不会误杀补翻者或继续反伤', () => {
  const m = ready({ deck: [23, 0], hex: [55] }, { deck: [93, 4] })
  play(m, 'attack', 'flip', 'stand')
  const [q, p] = m.state.sides
  assert.equal(q.field.n, 4)
  assert.equal(q.field.def, 5)
  assert.deepEqual(ns(q.exit), [93])
  assert.equal(m.state.events.filter((e) => e.reflected).length, 0)
  assert.equal(p.field, null)
})
test('先全移牌再逐次冥响，后到的亡魂不能响应前一张，先到的亡魂可以', () => {
  for (const first of [true, false]) {
    const m = ready({ deck: [87, ...(first ? [0, 82] : [82, 0])] })
    const [, p] = play(m, ['choose', 2])
    assert.deepEqual(ns(p.exit), first ? [0] : [0, 82])
    assert.deepEqual(ns(p.deck), first ? [81] : [])
  }
})
test('冥府退场光环在场上角色摆渡哈迪斯时开启，哈迪斯潜航后撤销', () => {
  const m = ready({ deck: [23, 90, 4], hand: [110], hex: [45] }, { deck: [0, 4] })
  play(m, 'equip', 'target')
  const p = m.state.sides[1]
  assert.deepEqual([p.field.atk, p.field.def], [16, 9])
  assert.equal(m.state.prompt.actor, 0)
  play(m, 'flip', 'stand')
  const f = m.state.sides[1].field
  assert.deepEqual([f.atk, f.def, f.max], [8, 7, 7])
  assert.deepEqual(ns(m.state.sides[1].deck), [4, 90])
})
test('赫利俄斯按 3 个不同属性获得穿透，沉默时不享受自身翻倍', () => {
  const m = ready({ deck: [0, 14, 58, 78] }, { deck: [98], hex: [16, 66, 62], gold: 25 })
  const [, p] = play(m, 'attack', 'flip', 'attack', 'flip', 'attack', 'flip')
  assert.equal(p.field.pierce, true)
  assert.deepEqual([p.field.atk, p.field.def], [3, 9])
  const silenced = ready({ deck: [78], hex: [15] }, { deck: [98], hex: [76] })
  assert.equal(silenced.state.sides[1].field.atk, 5)
})
test('双子星航线属于海克斯，不被复仇三女神的角色沉默取消', () => {
  const m = ready({ deck: [26, 4, 27], hex: [32] }, { deck: [98], hex: [76] })
  const p = m.state.sides[1]
  assert.equal(p.field.silent, true)
  assert.deepEqual(ns(p.deck), [27, 4])
})
test('换防先驻场再逆流，新驻场的海螺精灵立即积累潮汐', () => {
  const m = ready({ hero: 3, deck: [26, 25] })
  const [, p] = play(m, 'attack', 'flip', 'target')
  assert.equal(p.tide, 1)
  assert.equal(p.field.n, 26)
  assert.deepEqual(ns(p.bar), [25])
})
test('器灵获准装备神盾时重塑面板，离场仍以器灵本体归手', () => {
  const m = ready({ deck: [0, 103], hand: [121], hex: [69] }, { deck: [98], hex: [16, 66, 62], gold: 25 })
  play(m, skip, 'attack', 'flip', 'equip')
  assert.equal(m.state.sides[1].field.n, 0)
  const [, p] = play(m, 'attack')
  assert.deepEqual(ns(p.hand), [103])
  assert.deepEqual(ns(p.spent), [121])
  assert.deepEqual([p.gold, p.lightning], [2, 2])
})
test('魔盒固定骰点，纯金雕像强制独席，圣域保护结界', () => {
  for (const ward of [true, false]) {
    const m = ready({ deck: [95], hex: [47] }, { deck: [0, 4], hex: ward ? [52] : [] })
    const [q, p] = play(m, ['choose', 1], 'attack')
    assert.equal(!!q.bar[0].stone, !ward)
    assert.equal(p.gold, 3)
  }
  const m = ready({ deck: [99, 0], hex: [47] })
  const [q, p] = play(m, ['choose', 1], ['choose', 2])
  assert.deepEqual([q.field.atk, q.field.def, p.field.atk, p.field.def], [4, 4, 4, 9])
})
test('爆发直伤与受击回馈分别记录实际伤害、来源和免疫', () => {
  const m = duel({ deck: [4], hand: [104] }, { deck: [23], hex: [0, 53] })
  play(m, 'flip', 'equip', 'stand', 'flip', ['choose', 1])
  const hits = battleView(m, 0).events.filter((e) => e.hit != null)
  assert.deepEqual(
    hits.map((e) => [e.source, e.hit]),
    [
      ['万雷天牢引', 0],
      ['天雷', 3],
    ],
  )
  assert.equal(m.state.sides[1].field.atk, 7)
})
// Use the same empty bench and the same defender so every equipment bonus
// (including a missing-target reshape) is checked separately from the printed stats.
for (const c of cards.slice(100))
  test('装备实测 · ' + c.name, () => {
    const m = ready({ deck: [0], hand: [c.n], gold: 5 }, { deck: [4] })
    const [q, p] = play(m, 'equip')
    const f = p.field
    const [a, d] = { 100: [2, 1], 107: [0, 1], 120: [1, 2], 121: [2, 2], 124: [0, 2], 126: [2, 1] }[c.n] || [
      0, 0,
    ]
    assert.equal(m.state.prompt.kind, 'attack')
    assert.deepEqual(f.gear, [c.n])
    assert.equal(p.hand.length, 0)
    assert.deepEqual([f.atk, f.def], [2 + c.equip.attack + a, 2 + c.equip.defense + d])
    assert.equal(f.permanentDefense, 2 + (c.n === 100 ? 0 : d))
    assert.equal(f.heavy, [107, 120, 124].includes(c.n) ? Math.floor((2 + d) / 2) : 0)
    assert.equal(!!f.pierce, [101, 108, 111, 125].includes(c.n))
    assert.equal(!!f.immune, [104, 120].includes(c.n))
    assert.equal(!!f.lock, c.n === 114)
    assert.equal(!!q.field.stone, c.n === 119)
    assert.equal(q.field.def, [103, 125].includes(c.n) ? 3 : 5)
    assert.equal(p.lightning, { 103: 1, 111: 2, 112: 1 }[c.n] || 0)
    assert.equal(p.tide, Number(c.n === 104))
  })
// Exercise every printed character in a real battle, with all skills free to
// resolve. This also guards replays against leaking an internal card or UID.
test('100 种角色逐张在攻守两侧出场并重放，检验实体唯一性、归属和攻防账目', () => {
  for (const c of cards.slice(0, 100)) {
    for (const side of [0, 1]) {
      const player = { deck: [c.n, 0, 26, 14, 47, 81, 50, 58, 33], gold: 8, hand: [108], hex: [0, 42, 66] }
      const rival = { deck: [4, 61, 19, 0, 49, 94, 88, 25], hero: 4 }
      const m = duel(...(side ? [rival, player] : [player, rival]))
      if (side) play(m, 'flip', 'stand')
      step(m, 'flip')
      const own = m.state.sides[side].field
      assert.equal(own?.origin, c.n, c.name)
      assert.deepEqual(own.base, { atk: c.attack + 2, def: c.defense + 2 }, c.name)
      assert.equal(
        own.buffs.reduce((n, r) => n + r.atk, own.base.atk),
        own.atk,
        c.name,
      )
      assert.equal(
        own.buffs.reduce((n, r) => n + r.def, own.base.def),
        own.max,
        c.name,
      )
      const b = replay(m, true)
      assert.ok(b.winner !== null, c.name)
      assert.deepEqual(replay(structuredClone(m)), b, c.name)
      const visible = battleView(m, side)
      assert.ok(!JSON.stringify(visible).includes('"uid"'), c.name)
      const seen = b.sides
        .flatMap((s) => [
          ...s.bar,
          ...s.exit,
          ...s.deck,
          ...s.hand,
          ...s.spent,
          ...s.removed,
          ...s.legacy,
          s.field?.card,
          ...(s.field?.items || []).map((i) => i.card),
        ])
        .filter(Boolean)
      assert.equal(new Set(seen.map((x) => x.uid)).size, seen.length, c.name)
    }
  }
})
test('海克斯逐项带入对战，消耗、逆流、驻场、攻守、胜负及强制替代效果', () => {
  const at = (hex, deck = [4, 26, 81], extra = {}) => {
    const m = ready({ deck, hex: [hex], ...extra })
    return [m, m.state.sides[1]]
  }
  for (const [i, n, atk, def] of [
    [4, 58, 1, 6],
    [15, 4, 5, 5],
    [37, 58, 1, 5],
    [39, 4, 5, 7],
    [44, 23, 7, 8],
    [46, 98, 5, 11],
    [48, 91, 4, 5],
    [62, 4, 8, 10],
    [63, 4, 6, 8],
    [64, 4, 6, 8],
    [65, 4, 5, 5],
    [66, 4, 5, 7],
    [71, 23, 12, 12],
    [74, 98, 6, 12],
  ]) {
    const [m, p] = at(i, [n, n, n], { gold: 40, forged: 4 })
    const f = p.field
    assert.deepEqual([f.atk, f.def], [atk, def], '神谕 ' + i)
    if (i === 65) assert.equal(f.pierce, true)
    if (i === 37) assert.equal(f.heavy, 2)
    if (i === 74) assert.equal(f.permanentDefense, 12)
  }
  for (const [i, n, to] of [
    [1, 26, 'deck'],
    [3, 47, 'exit'],
    [9, 4, 'exit'],
    [17, 4, 'bar'],
    [73, 98, 'deck'],
    [74, 98, 'exit'],
  ]) {
    const [m] = at(i, [n, 4])
    step(m, 'attack')
    if (i === 9) step(m, 'choose', 1)
    const p = m.state.sides[1]
    assert.ok(ns(p[to]).includes(n), '神谕 ' + i)
    if (i === 17) assert.equal(p.marks[0].a, 2)
  }
  for (const i of [0, 53]) assert.equal(at(i)[1].lightning, 2)
  assert.equal(at(57, [58])[1].field.heavy, 3)
  assert.equal(at(8, [5, 26])[1].tide, 1)
  assert.equal(at(7)[1].exit[0].n, 81)
  assert.equal(at(54)[1].field.n, 81)
  assert.equal(at(70, [23])[1].field.atk, 8)
  assert.deepEqual(ns(at(77)[0].state.sides[0].removed), [4, 0])
})
test('厄喀德那先召回全部器灵，冥河渡币只能摆渡余牌，每件只算一次加成', () => {
  const m = ready({ deck: [42, 110, 0, 105] })
  const [before, owner] = m.state.sides
  assert.deepEqual(ns(owner.hand), [110, 105])
  assert.deepEqual(ns(owner.exit), [0])
  assert.deepEqual(ns(before.deck), [0, 4])
  const [q, p] = play(m, ['target', 1])
  assert.deepEqual(ns(q.removed), [0])
  assert.deepEqual([p.field.atk, p.field.def], [8, 8])
  assert.deepEqual(
    m.state.events.filter((e) => e.text.startsWith('器灵归手')).map((e) => e.text),
    ['器灵归手 · 冥河渡币', '器灵归手 · 圣火余烬'],
  )
  const twice = ready({ deck: [42, 110, 112], hex: [69] }).state.sides[1]
  assert.deepEqual([twice.field.atk, twice.field.def, twice.lightning], [8, 8, 2])
})

const wall = { deck: [98], hex: [16, 66, 62], gold: 25 }
const rounds = (n) => Array.from({ length: n }, () => ['attack', 'flip']).flat()

test('潘多拉低点数锁定两边各两张，圣火余烬归手只能焚毁第 3 张', () => {
  const m = ready({ deck: [99, 105, 4], hex: [47] }, { deck: [4, 0, 14, 36] })
  const [q, p] = play(m, ['choose', 1], 'choose')
  assert.deepEqual(ns(p.hand), [105])
  assert.deepEqual(ns(p.bar), [4])
  assert.deepEqual(ns(q.bar), [0, 14])
  assert.deepEqual(ns(q.removed), [36])
  assert.equal(p.marks[0].label, '双倍登场')
})
test('初态普罗透斯拟态木马，战败仍按本体回库，镜像加成与秘库逆流不产生重复牌', () => {
  for (const hex of [[], [75], [73]]) {
    const m = ready({ deck: [96, 62], hex }, wall)
    const f = m.state.sides[1].field
    assert.deepEqual([f.origin, f.n, f.atk], [96, 62, hex.includes(75) ? 8 : 6])
    const [q, p] = play(m, 'attack')
    assert.deepEqual(ns(q.bar), [])
    assert.deepEqual(ns(p.deck), hex.includes(73) ? [96, 62] : [62, 96])
    assert.deepEqual(replay(structuredClone(m)), m.state)
  }
})
test('壁垒按永久防御实时分档，神器白值与临时防御不能跨档', () => {
  for (const [item, expected] of [
    [104, 2],
    [107, 3],
  ]) {
    const m = duel({ deck: [4], hand: [item], hex: [16] }, { deck: [0] })
    const [p] = play(m, 'flip', 'equip')
    assert.equal(p.field.buffs.find((x) => x.source.includes('壁垒')).def, expected)
  }
})
test('日珥焚世炉守方留场时，对面翻掉第 6 张牌才翻倍，多次翻牌不反复乘 2', () => {
  const m = duel({ deck: [44], hex: [55] }, { deck: [0, 0, 0, 0, 0, 0] })
  const [p] = play(m, 'flip')
  assert.equal(p.field.atk, 5)
  assert.equal(play(m, 'stand', 'flip')[0].field.atk, 10)
  assert.equal(play(m, 'attack', 'flip')[0].field.atk, 10)
})
test('贸易按不同属性计，同泽和投矛按整席计，无尽神殿只计席数', () => {
  const m = ready({ deck: [0, 0, 0, 0], hex: [18, 38] }, wall)
  const [q, p] = play(m, ...rounds(3))
  assert.deepEqual([p.slots, p.field.atk, p.field.def], [1, 5, 6])
  assert.ok(m.state.events.some((e) => e.source === '方阵投矛' && e.hit === 2))
  assert.equal(q.field.def, 15)
  const n = ready({ deck: [0, 0, 0], hex: [61] }, wall)
  const [, r] = play(n, ...rounds(2))
  assert.deepEqual([r.slots, r.field.atk, r.field.def], [1, 3, 5])
  const v = ready({ deck: [0, 14, 58, 36], hex: [10] }, wall)
  assert.equal(play(v, ...rounds(3))[1].gold, 1)
})
test('三界盟约接续逆流，智慧圣坛付费召回结界，黄金雇佣军削防最低 1 点', () => {
  const m = ready({ deck: [5, 4, 81], hex: [7, 24] }, wall)
  const [, p] = play(m, 'target')
  assert.deepEqual(ns(p.deck), [4, 81])
  assert.equal(p.returns, 1)
  const n = ready({ deck: [0, 14], hex: [29], gold: 1 }, wall)
  const [, r] = play(n, 'attack', 'target', 'flip')
  assert.deepEqual([r.field.n, r.field.atk, r.field.def, r.gold], [0, 3, 3, 0])
  const z = ready({ deck: [4], hex: [40], gold: 1 }, { deck: [0] })
  const [a, b] = play(z, ['choose', 2])
  assert.deepEqual([a.field.def, b.gold], [1, 0])
})
test('失灵、拦截失灵与失灵后充能的不同顺序，神炉仅响应真正发生的失灵', () => {
  for (const [hex, n] of [
    [[43, 49], 107],
    [[2, 49], 107],
    [[68, 49], 111],
    [[49], 107],
  ]) {
    const m = ready({ deck: [0, 4], hero: 4, hand: [n], hex }, { ...wall, deck: [98, 0, 4] })
    const [q, p] = play(m, 'equip', 'attack')
    assert.deepEqual(ns(q.removed), hex.includes(43) ? [] : [0])
    assert.deepEqual(ns(p.deck), hex.includes(2) || hex.includes(43) ? [4, 107] : [4])
    assert.deepEqual(ns(p.hand), hex.includes(68) ? [111] : [])
    assert.deepEqual(ns(p.spent), hex.length === 1 ? [107] : [])
  }
})
test('四季渡口与日月锻炉连续触发，回库后将失灵神器铸成器灵潜航', () => {
  const m = ready({ deck: [0, 82, 50, 0], hex: [25, 26], hand: [107], hero: 4 }, wall)
  const [, p] = play(m, 'equip', 'attack', 'flip')
  assert.deepEqual(ns(p.deck), [50, 0, 107])
  assert.deepEqual(ns(p.spent), [])
  assert.equal(p.returns, 1)
})
test('世界树第三张回库时触发，摆渡引起的第四张回库不重复挂载', () => {
  const m = ready({ deck: [82, 50, 82, 50, 82, 50, 0], hex: [25, 56] }, wall)
  play(m, ...rounds(2))
  assert.match(m.state.prompt.label, /世界树/)
  const [, p] = play(m, 'target')
  assert.deepEqual([p.returns, p.slots, p.marks.length, p.marks[0].label], [4, 0, 1, '双倍登场'])
  assert.deepEqual(ns(p.deck).slice(0, 3), [50, 50, 81])
})
test('黄泉倒灌在第 6 张归冥时潜航最早一张，传送带摆渡整席再从退场区取两张', () => {
  const m = ready({ deck: [85, 14, 85, 47, 85, 36, 0], hex: [58] }, wall)
  const [, p] = play(m, ...rounds(2), 'attack')
  assert.deepEqual(ns(p.exit), [85, 47, 85, 36, 85])
  assert.deepEqual(ns(p.deck), [0, 14])
  const n = ready({ deck: [0, 0, 0, 14, 58, 36, 47, 0], hex: [60] }, wall)
  const [, r] = play(n, ...rounds(6), 'attack')
  assert.deepEqual([r.slots, r.limit], [4, 5])
  assert.deepEqual(ns(r.bar), [14, 58, 36, 47])
  assert.deepEqual(ns(r.exit), [0])
  assert.deepEqual(ns(r.deck), [0, 0, 0])
})
test('神权禁令忽略器灵顺位，保留归手接力，织命之剪不向对方泄漏牌顶', () => {
  const m = duel({ deck: [98], hex: [51, 16] }, { deck: [0, 112, 17] })
  const [q, p] = play(m, 'choose', 'flip', 'stand', 'flip', ...rounds(2))
  assert.deepEqual([p.field.atk, p.draws, p.lightning, q.field.def], [4, 2, 1, 3])
  const n = duel({ deck: [98] }, { deck: [0, 23, 4], hex: [72] })
  play(n, 'flip', 'stand')
  assert.equal(battleView(n, 1).sides[1].top, 0)
  assert.equal(battleView(n, 0).sides[1].top, undefined)
  const [, s] = play(n, ['peek', 1], 'flip')
  assert.deepEqual([s.field.n, s.field.atk, s.field.def, s.field.twice], [23, 10, 10, true])
  assert.deepEqual(ns(s.exit), [0])
})
test('双生回响第三名角色、石像馆重装、折返跑穿透后一次结算与器灵化形首件翻倍', () => {
  const m = ready({ deck: [0, 0, 14], hex: [33] }, wall)
  assert.equal(play(m, ...rounds(2))[1].field.twice, true)
  const n = ready({ deck: [68], hex: [30] }, { deck: [93] })
  const [q, p] = n.state.sides
  assert.deepEqual([q.field.atk, p.field.permanentDefense, p.field.heavy], [3, 12, 6])
  const z = ready({ deck: [23], hex: [31] }, { deck: [0, 4] })
  assert.equal(play(z, 'attack')[1].lightning, 0)
  assert.equal(play(z, 'flip', 'stand')[1].lightning, 1)
  const t = ready({ deck: [42, 112, 0, 111], hex: [42] }, wall)
  assert.equal(t.state.sides[1].lightning, 3)
})
test('灭世风眼封住首次装备的面板加成，结算 3 点直伤后保留未中断的装备技', () => {
  const m = ready({ deck: [4, 0, 14], hand: [111] }, { deck: [98], hex: [77] })
  const [, p] = play(m, 'equip')
  assert.deepEqual(ns(p.removed), [14, 0])
  assert.deepEqual([p.field.atk, p.field.def, p.field.pierce, p.lightning], [3, 2, true, 2])
})
test('命运纺锤先确定两条去向，驻场器灵的归手技看到已完成的潜航移牌', () => {
  const m = ready({ deck: [4, 110, 14, 33, 0], hand: [123] })
  play(m, 'equip', 'target')
  assert.deepEqual(m.state.prompt.cards, [14, 33])
  assert.equal(m.state.sides[1].hand.length, 0)
  play(m, ['target', 1])
  assert.match(m.state.prompt.label, /冥河渡币/)
  const [q, p] = play(m, ['target', 1])
  assert.deepEqual(ns(p.hand), [110])
  assert.deepEqual(ns(p.deck), [14, 0])
  assert.deepEqual(ns(p.exit), [33])
  // The already queued dive still executes after the nested ferry.
  assert.deepEqual(ns(q.bar), [0])
  assert.deepEqual(replay(structuredClone(m)), m.state)
})

test('两张金鹿共席，一张已用一张跳过，回顶时按实体选择且重放保持原次序', () => {
  const m = duel({ deck: [68, 68, 68, 68], hex: [71, 16] }, { deck: [81, 52, 52, 16, 0], hex: [0] })
  play(
    m,
    'flip',
    'stand',
    'flip',
    'attack',
    'flip',
    ['target', 0],
    'attack',
    'flip',
    'attack',
    'flip',
    ['target', 1],
    'attack',
    'flip',
  )
  const shown = battleView(m, 1)
  assert.deepEqual(shown.prompt.cards, [52, 52])
  assert.equal(shown.prompt.tags[0], shown.prompt.tags[1])
  assert.deepEqual(shown.prompt.usage, [
    [{ label: '登场逆流', used: 1, max: 1 }],
    [{ label: '登场逆流', used: 0, max: 1 }],
  ])
  assert.deepEqual(
    shown.sides[1].bar.map((x) => x.usage),
    shown.prompt.usage,
  )
  assert.deepEqual(battleView(m, 0).prompt, { actor: 1, kind: 'wait' })
  assert.equal(battleView(m, 0).sides[1].rosterUsage, undefined)
  assert.deepEqual(
    shown.sides[1].rosterUsage
      .filter((r) => r[0]?.label === '登场逆流')
      .map((r) => r[0].used)
      .sort(),
    [0, 1],
  )
  assert.ok(!JSON.stringify(shown).includes('"uid"'))
  const old = structuredClone(m)
  delete old.state.prompt.usage
  assert.deepEqual(battleView(old, 1).prompt, shown.prompt)
  for (const index of [0, 1]) {
    const branch = structuredClone(m)
    const chosen = branch.state.sides[1].bar[index].uid
    play(branch, ['target', index], 'attack', 'flip')
    assert.equal(branch.state.sides[1].field.card.uid, chosen)
    assert.equal(branch.state.prompt.kind, index ? 'target' : 'attack')
    if (index) step(branch, 'target', 0)
    assert.equal(battleView(branch, 1).sides[1].field.usage[0].used, 1)
    const copy = structuredClone(branch)
    replay(copy)
    assert.deepEqual(battleView(copy, 1), battleView(branch, 1))
  }
})
test('每张牌的多段限次、同名共享、跨区与神器使用次数分别显示，未暴露隐藏手牌', () => {
  const m = duel({ deck: [57, 57, 43, 1, 1, 4], hand: [118, 111] }, { deck: [0] })
  const p = m.state.sides[0]
  p.bar = p.deck.splice(0, 6)
  const [a, b] = p.bar
  p.used['entry57#' + a.uid] = 1
  p.used['harvest#' + b.uid] = 1
  p.used['phoenix#' + p.bar[2].uid] = 1
  p.used.pirate1 = 1
  p.used.switch = 2
  p.hero = 2
  p.hex = [13]
  p.used.doctor = 1
  p.used.purseD = 1
  p.used['fleece#' + p.hand[0].uid] = 1
  p.spent.push(p.hand.pop())
  p.used['spear#' + p.spent[0].uid] = 2
  p.exit.push(p.bar.shift())
  const mine = battleView(m, 0).sides[0]
  assert.deepEqual(
    mine.exit[0].usage.map((x) => x.used),
    [1, 0],
  )
  assert.deepEqual(
    mine.bar[0].usage.map((x) => x.used),
    [0, 1],
  )
  assert.deepEqual(mine.bar[1].usage, [{ label: '冥响', used: 1, max: 2 }])
  assert.deepEqual(mine.bar[2].usage, mine.bar[3].usage)
  assert.deepEqual(mine.bar[2].usage, [{ label: '同名偷金', used: 1, max: 2 }])
  assert.deepEqual(mine.bar[4].usage, [{ label: '全队换防', used: 2, max: 2 }])
  assert.deepEqual(
    mine.handUsage[0].map((x) => x.used),
    [0, 1],
  )
  assert.equal(mine.spentUsage[0][0].used, 2)
  assert.deepEqual(mine.powers.contract, [{ label: '冥河手术刀', used: 1, max: 2 }])
  assert.deepEqual(
    mine.powers.augments[13].map((x) => x.used),
    [0, 1],
  )
  assert.equal(battleView(m, 1).sides[0].handUsage, undefined)
})
