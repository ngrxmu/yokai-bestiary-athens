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
  play(m, 'flip', ...(left.hand?.length ? ['equip'] : []), 'stand', 'flip')
  return m
}
const skip = ['equip', 1]
test('锁伤、连续穿透及逐次结算 · 9 攻横穿 4、2、3 防，神矛积累2层雷荷', () => {
  const m = duel(
    { hero: 4, deck: [66, 0, 88], hand: [114] },
    { deck: [81, 81, 47, 23], hand: [111], hex: [13] },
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
    [5, 0],
    [3, 0],
  ]) {
    assert.equal(m.state.overflow, overflow)
    assert.equal(m.state.sides[1].gold, gold)
    play(m, 'flip', 'stand')
  }
  const [q, p] = m.state.sides
  assert.deepEqual([p.field.role, p.field.kills, p.lightning, p.gold], ['守', 3, 2, 1])
  assert.deepEqual(ns(q.exit), [88])
  assert.deepEqual(ns(q.bar), [66, 0])
  assert.deepEqual(ns(p.bar), [81, 81, 47])
  assert.equal(m.state.burns, 0)
  assert.deepEqual(replay(structuredClone(m)), m.state)
})

test('太阳信徒未发现器灵仍需确认检视，短库和空库不跳过，也不向对方展示', () => {
  for (const top of [[], [0], [14, 0], [14, 0, 8], [14, 0, 8, 116]]) {
    const m = ready({ deck: [39, ...top] })
    const pr = battleView(m, 1).prompt
    assert.equal(pr.kind, 'peek')
    assert.deepEqual(pr.cards, top.slice(0, 3))
    assert.deepEqual(pr.options, ['确认检视'])
    assert.deepEqual(battleView(m, 0).prompt, { actor: 1, kind: 'wait' })
    assert.deepEqual(replay(structuredClone(m)).prompt, m.state.prompt)
    const [, p] = play(m, 'peek')
    assert.deepEqual(ns(p.deck), top)
    assert.equal(m.state.prompt.kind, 'attack')
  }
})
test('太阳信徒只召回选中的1件器灵，余牌按原序放回，召回战车可接着摆渡', () => {
  const m = ready({ deck: [39, 0, 116, 109, 8] })
  assert.deepEqual(m.state.prompt.cards, [0, 116, 109])
  assert.equal(m.state.prompt.options.length, 3)
  const [, skipped] = play(structuredClone(m), ['peek', 2])
  assert.deepEqual(ns(skipped.deck), [0, 116, 109, 8])
  play(m, 'peek')
  assert.deepEqual(m.state.prompt.cards, [0, 109, 8])
  const [, p] = play(m, 'target')
  assert.deepEqual(ns(p.hand), [116])
  assert.deepEqual(ns(p.exit), [0])
  assert.deepEqual(ns(p.deck), [109, 8])
})
test('塔罗斯首次入墓自动回到牌库第2张，装备回手，再次战败留在退场区，双方金币不变', () => {
  const m = ready(
    { deck: [94, 0, 14], hex: [48], hand: [100], gold: 9 },
    { deck: [98], hex: [16, 62, 66, 71], gold: 20, hand: [114] },
  )
  const uid = m.state.sides[1].field.card.uid
  const [, p] = play(m, 'equip', 'attack')
  assert.deepEqual(ns(p.hand), [100])
  assert.deepEqual(ns(p.deck), [0, 94, 14])
  assert.equal(p.deck[1].uid, uid)
  const [q, a] = play(m, 'flip', skip, 'attack', 'flip', skip, 'attack')
  assert.deepEqual(ns(a.exit), [94])
  assert.deepEqual([q.gold, a.gold], [20, 9])
})
test('迈达斯仅在攻擂时点化敌方角色，保留原防御且不涉及金币', () => {
  const m = ready({ deck: [95], gold: 10 }, { deck: [4, 4], gold: 8 })
  const f = m.state.sides[0].field
  assert.deepEqual([f.atk, f.def, !!f.silent], [0, 5, true])
  const [q, p] = play(m, 'attack')
  assert.deepEqual([q.gold, p.gold], [8, 10])
  assert.equal(q.bar[0].goldStatue, true)
  const defending = ready({ deck: [4] }, { deck: [95] })
  assert.equal(defending.state.sides[1].field.atk, 3)
})
test('雷霆狮鹫可放弃付费，消耗雷荷时获得穿透和3点攻击', () => {
  const m = ready({ deck: [17, 4], hex: [0] })
  const [, p] = play(m, ['choose', 1])
  assert.deepEqual([p.lightning, p.field.atk, p.field.pierce], [1, cards[17].attack + 3, true])
  const [, a] = play(ready({ deck: [17], hex: [0] }), 'choose')
  assert.equal(a.lightning, 2)
})
test('游荡亡魂私下检视牌顶三张，摆渡第三张后保持其余顺序，遗言原地变身', () => {
  const m = ready({ deck: [82, 0, 4, 81, 14] })
  const soul = m.state.sides[1].field.card.uid
  assert.deepEqual(battleView(m, 1).prompt.cards, [0, 4, 81])
  assert.deepEqual(m.state.prompt.tags, ['牌顶第 1 张', '牌顶第 2 张', '牌顶第 3 张'])
  assert.deepEqual(battleView(m, 0).prompt, { actor: 1, kind: 'wait' })
  const [q, p] = play(m, ['target', 2], 'attack')
  assert.equal(q.field.def, 2)
  assert.deepEqual(ns(p.exit), [81])
  assert.deepEqual(ns(p.deck), [0, 4, 14])
  assert.deepEqual(
    p.bar.map((x) => [x.n, x.uid]),
    [[81, soul]],
  )
  assert.equal(p.control, 1)
})
test('冥后被摆渡后立即加攻防，被三头犬焚毁后撤销，哈迪斯不再触发旧光环与潜航', () => {
  for (const n of [89, 90]) {
    const m = ready({ deck: [88, 4, n], hand: [110], hex: [7] })
    const [q, p] = play(m, 'equip')
    const bonus = Number(n === 89)
    assert.deepEqual([p.field.atk, p.field.def, p.field.max], [9 + bonus, 4 + bonus, 4 + bonus])
    assert.deepEqual(ns(p.exit), [n])
    assert.equal(q.field.n, 98)
    const [, after] = play(m, 'target')
    assert.deepEqual([after.field.atk, after.field.def, after.field.max], [12, 4, 4])
    assert.deepEqual(ns(after.removed), [n])
    assert.deepEqual(ns(after.deck), [4])
  }
})
test('赫利俄斯放大己方光环，沉默时不享受自身翻倍', () => {
  const m = ready({ deck: [0, 14, 58, 78] }, { deck: [98], hex: [16, 66, 62], gold: 25 })
  const [, p] = play(m, 'attack', 'flip', 'attack', 'flip', 'attack', 'flip')
  assert.ok(!p.field.pierce)
  assert.deepEqual([p.field.atk, p.field.def], [3, 9])
  const silenced = ready({ deck: [78], hex: [15] }, { deck: [98], hex: [76] })
  assert.equal(silenced.state.sides[1].field.atk, 4)
})
test('双子星航线属于海克斯，不被复仇三女神的角色沉默取消', () => {
  const m = ready({ deck: [26, 4, 27], hex: [32] }, { deck: [98], hex: [76] })
  const p = m.state.sides[1]
  assert.equal(p.field.silent, undefined)
  assert.deepEqual(ns(p.deck), [27, 4])
  const sr = ready({ deck: [18, 4], hex: [32] }, { deck: [98], hex: [76] })
  assert.equal(sr.state.sides[1].field.silent, true)
})
test('换防先驻场再逆流，新驻场的海螺精灵立即积累潮汐', () => {
  const m = ready({ hero: 3, deck: [26, 25] })
  const [, p] = play(m, 'attack', 'flip', 'target')
  assert.equal(p.tide, 1)
  assert.equal(p.field.n, 26)
  assert.deepEqual(ns(p.bar), [25])
})
for (const c of cards.slice(100))
  test('装备实测 · ' + c.name, () => {
    const m = ready({ deck: [0], hand: [c.n], gold: 5 }, { deck: [4] })
    const [q, p] = play(m, 'equip')
    const f = p.field
    const [a, d] = { 120: [1, 2], 124: [0, 1] }[c.n] || [0, 0]
    assert.equal(m.state.prompt.kind, 'attack')
    assert.deepEqual(f.gear, [c.n])
    assert.equal(p.hand.length, 0)
    assert.deepEqual([f.atk, f.def], [2 + c.equip.attack + a, 2 + c.equip.defense + d])
    assert.equal(f.permanentDefense, 2 + d)
    assert.equal(f.heavy, [107, 124].includes(c.n) ? Math.floor((2 + d) / 2) : 0)
    assert.equal(!!f.pierce, [101, 111].includes(c.n))
    assert.equal(!!f.immune, [104, 120].includes(c.n))
    assert.equal(!!f.lock, c.n === 114)
    assert.equal(!!q.field.stone, c.n === 119)
    assert.equal(q.field.def, { 103: 3, 125: 2 }[c.n] ?? 5)
    assert.equal(p.lightning, { 111: 2 }[c.n] || 0)
    assert.equal(p.tide, 0)
  })
// Exercise every printed character in a real battle, with all skills free to
// resolve. This also guards replays against leaking an internal card or UID.
test('97 种在用角色及形态逐张在攻守两侧出场并重放，检验实体唯一性、归属和攻防账目', () => {
  for (const c of cards.slice(0, 100).filter((c) => !c.retired)) {
    for (const side of [0, 1]) {
      const player = { deck: [c.n, 0, 26, 14, 47, 81, 50, 58, 33], gold: 8, hand: [108], hex: [0, 42, 66] }
      const rival = { deck: [4, 61, 19, 0, 49, 94, 88, 25], hero: 4 }
      const m = duel(...(side ? [rival, player] : [player, rival]))
      if (side) play(m, 'flip', 'stand')
      step(m, 'flip')
      const own = m.state.sides[side].field
      assert.equal(own?.origin, c.n, c.name)
      assert.deepEqual(own.base, { atk: c.attack, def: c.defense }, c.name)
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
    [15, 4, 4, 5],
    [37, 58, 1, 5],
    [39, 4, 5, 7],
    [44, 23, 7, 8],
    [46, 98, 4, 9],
    [48, 94, 7, 8],
    [62, 4, 5, 7],
    [63, 4, 4, 6],
    [64, 4, 6, 8],
    [65, 4, 3, 5],
    [66, 4, 3, 5],
    [71, 23, 8, 8],
    [74, 98, 6, 11],
  ]) {
    const [m, p] = at(i, [n, n, n], { gold: 40, forged: 4 })
    const f = p.field
    assert.deepEqual([f.atk, f.def], [atk, def], '神谕 ' + i)
    if (i === 65) assert.equal(f.pierce, true)
    if (i === 37) assert.equal(f.heavy, 2)
    if (i === 74) assert.equal(f.permanentDefense, 11)
  }
  for (const [i, n, to] of [
    [1, 26, 'deck'],
    [3, 47, 'exit'],
    [9, 4, 'exit'],
    [17, 4, 'bar'],
  ]) {
    const [m] = at(i, [n, 4])
    step(m, 'attack')
    if (i === 9) step(m, 'choose', 1)
    const p = m.state.sides[1]
    assert.ok(ns(p[to]).includes(n), '神谕 ' + i)
    if (i === 17) assert.equal(p.marks[0].a, 2)
  }
  assert.equal(at(0)[1].lightning, 2)
  assert.equal(at(53)[1].lightning, 0)
  assert.equal(at(57, [58])[1].field.heavy, 3)
  assert.equal(at(8, [5, 26])[1].tide, 0)
  assert.equal(at(7)[1].exit[0].n, 81)
  assert.equal(at(54)[1].field.n, 81)
  assert.equal(at(70, [23])[1].field.atk, 8)
  const wind = ready({ deck: [4, 26, 81], hex: [77] }, { deck: [98, 0, 4, 14, 15] })
  assert.deepEqual(ns(wind.state.sides[0].removed), [98, 15])
})

test('78种海克斯逐一进入完整对战，结算和重放保持一致', () => {
  for (let i = 0; i < 78; i++) {
    const input = [
      {
        id: 0,
        hero: 0,
        contract: false,
        hex: [i],
        hand: [107],
        gold: 10,
        deck: [0, 15, 23, 39, 109, 14, 58, 84, 94],
      },
      { id: 1, hero: 3, contract: false, hex: [], hand: [], gold: 8, deck: [4, 14, 68, 5, 33, 82, 81] },
    ]
    const m = { input, seed: i + 1, moves: [] }
    const ended = replay(m, true)
    assert.ok([0, 1].includes(ended.winner), String(i))
    assert.deepEqual(replay(structuredClone(m)), ended)
  }
})
const wall = { deck: [98], hex: [16, 66, 62, 74, 63], gold: 25, forged: 1 }
const rounds = (n) => Array.from({ length: n }, () => ['attack', 'flip']).flat()
test('骸骨兵遗言可以跳过，发动时从已入结界的骸骨兵中选足两张，各结算一次直伤', () => {
  const m = ready({ deck: [81, 81, 81, 81, 0] }, { ...wall, hand: [118] })
  play(m, ...rounds(2), 'attack', 'choose', 'flip')
  const bones = m.state.sides[1].bar.map((x) => x.uid)
  assert.equal(bones.length, 3)
  play(m, 'attack', ['choose', 1], ['target', 2])
  assert.deepEqual(m.state.prompt.options, ['冥界骸骨兵', '冥界骸骨兵'])
  const [, p] = play(m, 'target')
  assert.deepEqual(
    p.exit.map((x) => x.uid),
    [bones[2], bones[0]],
  )
  assert.deepEqual(ns(p.bar), [81, 81])
  assert.deepEqual(
    m.state.events.filter((e) => e.hit && !e.combat).map((e) => e.hit),
    [4, 4],
  )
  assert.equal(m.state.prompt.kind, 'flip')
})
test('卡戎可跳过或摆渡一张结界牌，勒忒逆流能触发猎手的逆流技', () => {
  const m = ready({ deck: [86, 84, 14, 54], hex: [7] }, wall)
  play(m, 'attack', 'flip')
  assert.deepEqual(m.state.prompt.cards, [86])
  const [, skip] = play(structuredClone(m), ['target', 1])
  assert.deepEqual(ns(skip.bar), [86])
  assert.deepEqual(ns(skip.exit), [54])
  play(m, 'target')
  assert.deepEqual(m.state.prompt.cards, [54, 86])
  const [, p] = play(m, 'target', 'attack', 'flip')
  assert.deepEqual(ns(p.exit), [86, 84])
  assert.deepEqual([p.field.n, p.field.atk, p.field.def, p.field.pierce], [54, 7, 5, true])
  assert.deepEqual(battleView(m, 0).sides[1].exit[0].usage, [{ label: '摆渡技', used: 1, max: 1 }])
})
test('塔纳托斯装备后才检查当前攻防，等于退场数不触发，攻击降低后摆渡并等待补翻', () => {
  const m = ready({ deck: [84, 85, 14, 0], hand: [119], hex: [7] }, { deck: [33, 4] })
  play(m, skip, 'attack', 'flip')
  const [q, p] = play(structuredClone(m), skip)
  assert.deepEqual([q.field.atk, q.field.def, p.exit.length], [3, 2, 2])
  assert.deepEqual(ns(p.deck), [14])
  play(m, 'equip')
  assert.deepEqual(ns(m.state.sides[0].exit), [33])
  assert.equal(m.state.prompt.actor, 0)
  assert.equal(m.state.prompt.kind, 'flip')
  const [guard, attacker] = play(m, 'flip', 'stand')
  assert.deepEqual([guard.field.n, attacker.field.role, attacker.field.kills], [4, '攻', 0])
  assert.equal(m.state.prompt.kind, 'attack')
  assert.deepEqual(battleView(m, 1).sides[1].field.usage, [{ label: '攻擂摆渡', used: 1, max: 2 }])
})
test('守擂防御低于退场数时死神触发摆渡，勒忒可逆流自身，同一实体再次被摆渡时次数不重置', () => {
  const m = ready({ deck: [85, 85, 85, 14, 0], hex: [7] }, { deck: [86, 34], hex: [62], gold: 20 })
  play(m, 'attack', 'flip')
  assert.deepEqual(m.state.prompt.cards, [86])
  assert.equal(m.state.prompt.actor, 0)
  const uid = m.state.sides[0].exit[0].uid
  const branch = structuredClone(m)
  play(branch, ['target', 1])
  assert.equal(battleView(branch, 0).sides[0].exit[0].usage[0].used, 0)
  play(m, 'target', 'flip', 'stand')
  assert.equal(m.state.sides[0].field.card.uid, uid)
  assert.equal(battleView(m, 0).sides[0].field.usage[0].used, 1)
  play(m, 'attack', 'flip')
  assert.equal(m.state.prompt.kind, 'flip')
  assert.equal(m.state.sides[0].exit[0].uid, uid)
  assert.deepEqual(ns(m.state.sides[1].deck), [14])
})
test('死神摆渡守擂骸骨兵后遭4点反击，守方补翻，死神继续攻擂', () => {
  const m = ready({ deck: [85, 0, 14, 47], hand: [117], hex: [7], hero: 4 }, { deck: [81, 34] })
  play(m, 'equip', 'target', ['target', 1])
  assert.equal(m.state.prompt.actor, 0)
  const [q, p] = play(m, 'flip', 'stand')
  assert.deepEqual(ns(q.exit), [81])
  assert.deepEqual([p.field.n, p.field.def], [85, 1])
  assert.equal(q.field.n, 34)
  assert.equal(m.state.prompt.actor, 1)
  assert.equal(m.state.prompt.kind, 'attack')
})
test('米诺斯可摆渡敌方结界一张，骸骨兵由原所属方结算直伤，技能击破的亡魂不变身', () => {
  const m = duel({ deck: [70, 81] }, { deck: [82, 87, 14] })
  play(m, 'flip', 'target', 'stand', 'flip', 'target')
  assert.equal(m.state.prompt.actor, 1)
  assert.deepEqual(m.state.prompt.cards, [81])
  assert.match(m.state.prompt.tags[0], /敌方结界/)
  const branch = structuredClone(m)
  play(branch, ['target', 1])
  assert.equal(battleView(branch, 1).sides[1].exit[0].usage[0].used, 0)
  const [q, p] = play(m, 'target')
  assert.deepEqual(ns(q.exit), [81])
  assert.deepEqual(ns(p.bar), [82])
  assert.deepEqual(ns(p.exit), [87])
  assert.deepEqual(battleView(m, 1).sides[1].exit[0].usage, [{ label: '摆渡技', used: 1, max: 1 }])
  assert.deepEqual(replay(structuredClone(m)), m.state)
})
test('三头犬攻擂混选两区至多三张，焚毁不触发摆渡，16 攻穿透后按归冥离场', () => {
  const m = ready(
    { deck: [84, 81, 14, 0, 88, 4], hex: [7] },
    { ...wall, deck: [98, 34], hand: [119], contract: false },
  )
  play(m, ...rounds(4))
  assert.deepEqual(m.state.prompt.cards, [81, 14, 0, 4, 84])
  const [, skipped] = play(structuredClone(m), ['target', 5])
  assert.equal(skipped.field.atk, 7)
  const [q, p] = play(m, 'target', ['target', 2], 'target')
  assert.equal(m.state.prompt.kind, 'attack')
  assert.deepEqual([p.field.atk, p.field.def, p.field.pierce, m.state.burns], [16, 3, true, 3])
  assert.deepEqual(ns(p.removed), [81, 4, 14])
  assert.deepEqual(ns(p.bar), [0])
  assert.deepEqual(ns(p.exit), [84])
  assert.equal(q.field.def, 9)
  step(m, 'attack')
  assert.equal(m.state.overflow, 7)
  const [, after] = play(m, 'flip', 'stand')
  assert.deepEqual(ns(after.exit), [84, 88])
  assert.equal(m.state.prompt.kind, 'flip')
})
test('冥后遗言可摆渡牌顶三张之一、自己或跳过，空库时仍可摆渡自身', () => {
  const m = ready({ deck: [89, 14, 81, 86, 0] }, wall)
  step(m, 'attack')
  assert.deepEqual(m.state.prompt.cards, [14, 81, 86, 89])
  assert.equal(m.state.prompt.tags.at(-1), '本卡')
  const [, skipped] = play(structuredClone(m), ['target', 4])
  assert.deepEqual(ns(skipped.bar), [89])
  assert.deepEqual(ns(skipped.deck), [14, 81, 86, 0])
  const [, p] = play(m, ['target', 1])
  assert.deepEqual(ns(p.bar), [89])
  assert.deepEqual(ns(p.exit), [81])
  assert.deepEqual(ns(p.deck), [14, 86, 0])
  const last = ready({ deck: [89] }, wall)
  const [, empty] = play(last, 'attack', 'target')
  assert.deepEqual(ns(empty.exit), [89])
  assert.deepEqual(ns(empty.bar), [])
})
test('冥后冥响按张叠加，离开退场区实时减层，不强化神明', () => {
  const m = ready({ deck: [89, 89, 90, 0] }, wall)
  play(m, 'attack', ['target', 3], 'flip', 'attack', ['target', 2], 'flip')
  const before = m.state.sides[1].field
  assert.deepEqual([before.atk, before.def, before.permanentDefense], [9, 10, 8])
  const [, p] = play(m, 'target', ['target', 1])
  assert.deepEqual(ns(p.exit), [89])
  assert.deepEqual([p.field.atk, p.field.def, p.field.max], [8, 9, 9])
  const god = ready({ deck: [78, 89], hex: [7] }).state.sides[1].field
  assert.deepEqual([god.atk, god.def], [3, 5])
})
test('守擂亡魂只剩 1 防时失去一层冥后加成，防御归零后补翻，不触发遗言', () => {
  const m = duel({ deck: [82, 89, 4, 89], hex: [7] }, { deck: [26, 5, 14, 34] })
  const [p] = play(m, 'flip', 'target', 'stand', 'flip', 'attack', 'flip')
  assert.deepEqual([p.field.def, p.field.max], [1, 4])
  const [after] = play(m, 'target')
  assert.deepEqual(ns(after.exit), [89])
  assert.deepEqual(ns(after.bar), [82])
  assert.deepEqual([m.state.prompt.kind, m.state.prompt.actor], ['flip', 0])
})
test('哈迪斯只洗己方最多五张，双倍登场仍限一次，跳过不消耗次数也不洗切', () => {
  const m = ready(
    { deck: [84, 84, 84, 84, 85, 90, 14, 47], hex: [7, 70] },
    { ...wall, deck: [98, 0, 4, 14, 36], hex: [...wall.hex, 7], hand: [118] },
  )
  play(m, ...rounds(5))
  assert.deepEqual(m.state.prompt.cards, [47, 84, 84, 84, 84, 85])
  const branch = structuredClone(m)
  play(branch, ['target', 6], ['target', 6])
  assert.equal(battleView(branch, 1).sides[1].field.usage[0].used, 0)
  assert.ok(!branch.state.events.some((e) => e.text === '洗切牌库'))
  const [q, p] = play(m, ...Array(5).fill('target'))
  assert.deepEqual(ns(q.deck), [0, 4, 14])
  assert.deepEqual(ns(q.exit), [36])
  assert.deepEqual(ns(p.exit), [85])
  assert.deepEqual(
    ns(p.deck).sort((a, b) => a - b),
    [14, 47, 84, 84, 84, 84],
  )
  assert.deepEqual(
    m.state.events.filter((e) => e.text === '洗切牌库').map((e) => e.actor),
    [1],
  )
  assert.deepEqual(battleView(m, 1).sides[1].field.usage, [{ label: '登场洗回', used: 1, max: 1 }])
  assert.equal(m.state.prompt.kind, 'attack')
  assert.deepEqual(replay(structuredClone(m)), m.state)
})

test('壁垒守擂固定加1防，不受其他装备影响', () => {
  for (const [item, expected] of [
    [104, 1],
    [107, 1],
  ]) {
    const m = duel({ deck: [4], hand: [item], hex: [16] }, { deck: [0] })
    const [p] = play(m, 'flip', 'equip')
    assert.equal(p.field.buffs.find((x) => x.source.includes('壁垒')).def, expected)
  }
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
  const [, p] = play(m, 'equip', 'attack', 'flip', 'target')
  assert.deepEqual(ns(p.deck), [50, 0, 107])
  assert.deepEqual(ns(p.spent), [])
  assert.equal(p.returns, 1)
})
test('两张金鹿共席，一张已用一张跳过，回顶时按实体选择且重放保持原次序', () => {
  const m = duel(
    { deck: [68, 68, 68, 68], hex: [4, 71, 16, 66, 62], gold: 20 },
    { deck: [83, 52, 52, 16, 0], hex: [0] },
  )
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
  const m = duel({ deck: [57, 57, 42, 1, 1, 4], hand: [123, 112] }, { deck: [0] })
  const p = m.state.sides[0]
  p.bar = p.deck.splice(0, 6)
  const [a, b] = p.bar
  p.used['entry57#' + a.uid] = 1
  p.used['harvest#' + b.uid] = 1
  p.used['lastWord#' + p.bar[2].uid] = 1
  p.used.pirate1 = 1
  p.used.switch = 2
  p.hero = 2
  p.hex = [13]
  p.used.doctor = 1
  p.used.purse = 1
  p.used['fateReturn#' + p.hand[0].uid] = 1
  p.spent.push(p.hand.pop())
  p.used['flash#' + p.spent[0].uid] = 1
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
  assert.deepEqual(mine.bar[1].usage, [{ label: '遗言', used: 1, max: 1 }])
  assert.deepEqual(mine.bar[2].usage, mine.bar[3].usage)
  assert.deepEqual(mine.bar[2].usage, [{ label: '同名偷金', used: 1, max: 2 }])
  assert.deepEqual(mine.bar[4].usage, [{ label: '全队换防', used: 2, max: 2 }])
  assert.deepEqual(
    mine.handUsage[0].map((x) => x.used),
    [0, 1],
  )
  assert.equal(mine.spentUsage[0][0].used, 1)
  assert.deepEqual(mine.powers.contract, [{ label: '冥河手术刀', used: 1, max: 1 }])
  assert.deepEqual(
    mine.powers.augments[13].map((x) => x.used),
    [1],
  )
  assert.equal(battleView(m, 1).sides[0].handUsage, undefined)
})

test('刺客将新兵送进结界，已受伤的凡人守擂者立刻获得驻场防御', () => {
  const m = ready({ deck: [7, 14] }, { deck: [4, 0, 14] })
  const [defender] = play(m, 'attack')
  assert.deepEqual(ns(defender.bar), [0])
  assert.deepEqual([defender.field.max, defender.field.def], [6, 2])
  assert.deepEqual(replay(structuredClone(m)), m.state)
})

test('冥王隐身盔只在守擂战败时摆渡，攻擂失败的装备者照常进入结界', () => {
  const guard = ready({ deck: [4] }, { deck: [0, 14], hand: [102] })
  const [defender] = play(guard, 'attack')
  assert.deepEqual(ns(defender.exit), [0])
  assert.deepEqual(ns(defender.bar), [])
  const attack = ready({ deck: [0, 14], hand: [102] }, { deck: [4] })
  const [, attacker] = play(attack, 'equip', 'attack')
  assert.deepEqual(ns(attacker.exit), [])
  assert.deepEqual(ns(attacker.bar), [0])
})
test('回归：己方焚毁敌方牌正确触发己方不死鸟，不会误触发敌方不死鸟', () => {
  const m = ready({ deck: [40, 0, 43], hex: [7] }, { deck: [98, 4, 43], hex: [7] })
  const [enemy, burner] = m.state.sides
  assert.deepEqual(ns(burner.deck), [43, 0])
  assert.deepEqual(ns(burner.exit), [])
  assert.deepEqual(ns(enemy.exit), [43])
  assert.deepEqual(ns(enemy.removed), [4])
})
test('回归：赫利俄斯驻场光环增减不浪费 +6/+6 增幅上限', () => {
  const m = duel({ deck: [98, 4], hex: [16, 66, 62], gold: 25 }, { deck: [0, 78, 14], hand: [110] })
  play(m, 'flip', 'stand', 'flip', skip, 'attack', 'flip')
  let f = m.state.sides[1].field
  assert.deepEqual([f.atk, f.def, f.sunD], [3, 7, 1])
  play(m, 'equip', 'target')
  f = m.state.sides[1].field
  assert.deepEqual([f.atk, f.def, f.sunA, f.sunD], [7, 7, 2, 1])
})
test('回归：黄金天平对高攻低防与高防低攻守擂者均有效降防', () => {
  const highAtk = ready({ deck: [0], hand: [125] }, { deck: [88] })
  play(highAtk, 'equip')
  assert.equal(highAtk.state.sides[0].field.def, 1)
  const highDef = ready({ deck: [0], hand: [125] }, { deck: [68] })
  play(highDef, 'equip')
  assert.equal(highDef.state.sides[0].field.def, 4)
})
test('回归：谜语斯芬克斯面对空库触发双倍登场的神力溢流，卡珊德拉可在翻牌前换顶底', () => {
  const m = duel({ deck: [98] }, { deck: [64, 0], hex: [70] })
  play(m, 'flip', 'stand', 'flip')
  assert.equal(m.state.sides[1].field.atk, 4)
  const c = duel({ deck: [98] }, { hero: 1, deck: [0, 32] })
  play(c, 'flip', 'stand', ['choose', 1], 'flip')
  assert.deepEqual([c.state.sides[1].field.n, c.state.sides[1].field.atk, c.state.sides[1].field.def], [32, 7, 5])
})

test('极简环开战检查含第 16 张，17 张耗尽时不会再回收', () => {
  for (const size of [16, 17]) {
    const m = duel({ deck: Array(25).fill(4) }, { deck: Array(size).fill(4), hex: [27, 7] })
    const b = replay(m, true)
    assert.equal(b.reason, '牌库耗尽')
    assert.equal(b.sides[1].used.loop ?? 0, size === 16 ? 1 : 0)
  }
})

test('神炉不灭薪在两次真实失灵后仅焚毁一张牌', () => {
  const m = ready(
    { hero: 4, deck: [0, 0, 0], hand: [107, 103], hex: [49] },
    { deck: [98, 0, 4], hex: [16, 66, 62], gold: 20 },
  )
  const [q, p] = play(m, 'equip', 'attack', 'flip', 'equip', 'attack')
  assert.deepEqual(ns(p.spent), [107, 103])
  assert.deepEqual(ns(q.removed), [0])
})
