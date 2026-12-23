import assert from 'node:assert/strict'
import test from 'node:test'
import { battleView, botChoice, replay } from '../engine/battle.mjs'
import { catalog } from '../engine/catalog.mjs'
import { buildPlan } from '../engine/bot-plan.mjs'
import { duelWithDecks } from '../scripts/duel.mjs'
import {
  automaticChoice,
  leagueComparison,
  oracleNote,
  rosterOrder,
  seatWarning,
  shopNote,
  stackPairs,
} from '../public/strategy.js'

test('自动推进只处理单选确认，换防单独授权且不跳过其他目标', () => {
  const flip = { kind: 'flip', options: ['翻开卡牌'] }
  assert.equal(automaticChoice(flip, false, false), undefined)
  assert.equal(automaticChoice(flip, true, false), 0)
  assert.equal(automaticChoice({ ...flip, options: ['确认无牌可翻'] }, true, true), undefined)
  assert.equal(automaticChoice({ ...flip, kind: 'equip' }, true, true), undefined)
  const swap = { kind: 'target', label: '方阵换防', cards: [0, 1], options: ['甲', '乙', '跳过'] }
  assert.equal(automaticChoice(swap, true, false), undefined)
  assert.equal(automaticChoice(swap, false, true), 2)
  assert.equal(automaticChoice({ ...swap, label: '选择摆渡' }, true, true), undefined)
})

test('商店、结界预警和神域分组保留实体序号', () => {
  const p = { deck: [15, 0, 15], gear: [], hex: [] }
  assert.equal(shopNote(catalog, p, 15), '已有 2 张')
  assert.equal(shopNote(catalog, p, 4), '可共席')
  assert.deepEqual(stackPairs(catalog, { deck: [0, 0, 4, 60, 61], hex: [30] }), [[0, 4], [60, 61]])
  assert.equal(shopNote(catalog, p, 51), '可腾席')
  const sorted = rosterOrder(catalog, p, true)
  assert.deepEqual(sorted.filter((x) => x.n === 15).map((x) => x.i), [0, 2])
  assert.deepEqual(p.deck, [15, 0, 15])
  assert.deepEqual([7, 8, 9, 10].map((slots) => seatWarning({ slots, limit: 9 })), [
    '', '余 1 席', '新开一席即败', '已超限',
  ])
})

test('神谕提示与试炼对照计入器灵、塔罗斯、火神及同阶神谕', () => {
  const p = { deck: Array(16).fill(15), gear: [{ n: 103, spirit: true }], hex: [] }
  assert.match(oracleNote(catalog, p, 27), /还需精简 1 张/)
  p.gear[0].spirit = false
  assert.match(oracleNote(catalog, p, 27), /符合/)
  p.deck = [94]
  assert.match(oracleNote(catalog, p, 64), /不可出售/)
  p.deck = [44]
  p.gearLimit = 4
  p.gear.push(...[111, 112, 113, 114].map((n) => ({ n })))
  assert.match(oracleNote(catalog, p, 64), /天级神器已占满/)
  const trial = { deck: Array(30).fill(15), spirits: [103], hex: [0, 1] }
  assert.match(leagueComparison(catalog, trial), /超出联赛上限 1 张.*不可同阶/)
})

test('卡珊德拉盲换不读取牌序，剪牌保留最后一张', () => {
  const deck = new Proxy([{ n: 0 }, { n: 23 }], {
    get(items, key) {
      assert.equal(key, 'length')
      return items.length
    },
  })
  const p = { id: 0, side: 0, bar: [], deck, hex: [] }
  const b = { sides: [p, { id: 1 }] }
  const swap = { actor: 0, kind: 'choose', label: '星轨织命 · 翻牌前', options: ['保留', '交换'] }
  assert.equal(botChoice(swap, b), 0)
  const cut = { actor: 0, kind: 'peek', label: '剪断命线', cards: [0] }
  assert.equal(botChoice(cut, b), 1)
  p.deck = [{ n: 0 }]
  assert.equal(botChoice(cut, b), 0)
})

test('诸神血脉仅加成前四次登场，重放保留个人摘要且旁观者不可见', () => {
  const m = duelWithDecks({ deck: Array(10).fill(4) }, { deck: Array(7).fill(23), hex: [71] })
  assert.equal(battleView(m, 1).recap, undefined)
  const b = replay(m, true)
  assert.ok(b.sides[1].draws > 4)
  assert.equal(b.sides[1].used.blood, 4)
  assert.equal(battleView(m, 6).recap, undefined)
  const mine = battleView(m, 1).recap
  assert.equal(mine.roles, 7)
  assert.equal(mine.unplayed, 0)
  assert.equal(battleView(m, 1).sides[0].appeared, undefined)
  replay(m)
  assert.deepEqual(battleView(m, 1).recap, mine)
})


test('精简人机到终极商店才补足后备，极简环优先保留生效条件', () => {
  const g = { seats: [2, 0, 3, 4, 5, 1] }
  const p = { id: 0, deck: [], hex: [] }
  assert.equal(buildPlan(g, p).limit, 16)
  g.playoff = 'shop'
  assert.equal(buildPlan(g, p).limit, 20)
  p.hex = [27]
  assert.equal(buildPlan(g, p).limit, catalog.oracleLimits.loopSize)
})
