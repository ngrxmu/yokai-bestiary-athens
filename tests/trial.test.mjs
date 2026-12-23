import test from 'node:test'
import assert from 'node:assert/strict'
import { catalog } from '../engine/catalog.mjs'
import { action, createGame, seatPlayer, view } from '../engine/game.mjs'
import { battleFinished, replay } from '../engine/battle.mjs'
import { trialBuild, trialError } from '../public/trial-rules.js'
import {
  openWorkshop,
  workshopAction,
  changeHero,
  saveDeck,
  savedDecks,
  deleteDeck,
} from '../public/workshop.js'

test.beforeEach(() => {
  const items = new Map()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k) => items.get(k),
      setItem: (k, v) => items.set(k, v),
    },
  })
})

function start(playerDeck, rivalDeck, hero = playerDeck?.hero ?? 0) {
  const g = createGame('123456', 'quick')
  seatPlayer(g, '试炼者', hero)
  action(g, 0, { type: 'start', fill: true, playerDeck, rivalDeck })
  return g
}
const hand = [100, 111]
const deck = { hero: 0, name: '雷霆试验', hand, spirits: [112], deck: [14, 14, 14, 23, 23], hex: [53, 31] }

test('多牌组另存、改名、删除均只影响选中的牌组', () => {
  const a = saveDeck(catalog, deck, false)
  const b = saveDeck(catalog, a, true)
  assert.notEqual(a.id, b.id)
  assert.equal(savedDecks(catalog).length, 2)
  b.name = '单卡演练'
  b.deck = [14]
  saveDeck(catalog, b, false)
  assert.deepEqual(savedDecks(catalog), [a, b])
  deleteDeck(catalog, a.id)
  assert.deepEqual(savedDecks(catalog), [b])
})

test('改编任一预组保留初始牌数和神器区域，编辑不会修改预组', () => {
  for (const [i, base] of catalog.quickDecks.entries()) {
    const original = structuredClone(base)
    const p = openWorkshop(catalog, i, null, false)
    const saved = saveDeck(catalog, p.draft, false)
    assert.deepEqual(savedDecks(catalog).at(-1), saved)
    const g = start(p.draft, p.draft)
    const [a, b] = g.matches[0].input
    assert.deepEqual(a.deck, [...base.deck, ...base.spirits])
    const relic = catalog.heroes[i].relic
    assert.deepEqual(a.hand, base.spirits.includes(relic) ? base.hand : [relic, ...base.hand])
    assert.equal([...a.hand, ...a.deck].filter((n) => n === relic).length, 1)
    assert.deepEqual(a.hex, base.hex)
    assert.deepEqual(a.deck, b.deck)
    assert.notEqual(a.deck, b.deck)
    assert.equal(a.gold, base.gold)
    assert.equal(a.capacity, base.barrierSlots)
    assert.equal(g.players[1].hero, i)
    assert.equal(g.players[1].bot, true)
    workshopAction(catalog, p, 'wsMinus', base.deck[0])
    assert.deepEqual(base, original)
    assert.equal(view(g, 0).trialDecks[0].deck.length, base.deck.length)
    assert.ok(battleFinished(replay(structuredClone(g.matches[0]), true)))
  }
})
test('从零组牌，换契约者和专属神器时保留入库选择，双方构筑独立', () => {
  const p = openWorkshop(catalog, 0, null, true)
  assert.deepEqual(p.draft.deck, [])
  assert.deepEqual(p.draft.hand, [100])
  assert.equal(trialError(catalog, p.draft), '')
  assert.deepEqual(start(p.draft).matches[0].input[0].deck, [])
  const act = (a, n) => workshopAction(catalog, p, a, n)
  act('wsPlus', 81)
  act('wsPlus', 81)
  act('wsSpirit', 101)
  assert.deepEqual(p.draft.hand, [])
  changeHero(catalog, p, 2)
  assert.deepEqual(p.draft.spirits, [102])
  act('wsHand', 122)
  act('wsSpirit', 122)
  act('wsHand', 110)
  act('wsHex', 27)
  act('wsHex', 25)
  assert.match(act('wsHex', 58), /互斥/)
  act('wsHex', 56)
  assert.equal(trialError(catalog, p.draft), '')
  const g = start(deck, p.draft)
  const [a, b] = g.matches[0].input
  assert.deepEqual(a.deck, deck.deck.concat(112))
  assert.deepEqual(b.deck, [81, 81, 102, 122])
  assert.deepEqual(b.hand, [110])
  assert.deepEqual(b.hex, [27, 25, 56])
  assert.equal(b.capacity, catalog.barrierSlots)
  assert.equal(b.hero, 2)
  assert.equal(view(g, 0).battle.sides[1].hand, 1)
  assert.equal(view(g, 0).battle.sides[1].handUsage, undefined)
  assert.ok(battleFinished(replay(structuredClone(g.matches[0]), true)))
})
test('试炼允许独立指定人机牌组，结界上限和天级锻造数来自战斗配置', () => {
  const g = start(null, { ...deck, hex: [52, 61, 63], gold: 9999, barrierSlots: 90, forged: 10, bot: false })
  const [a, b] = g.matches[0].input
  assert.equal(a.deck.length, catalog.quickDecks[0].deck.length + catalog.quickDecks[0].spirits.length)
  assert.deepEqual(b.deck, deck.deck.concat(112))
  assert.equal(b.capacity, 9)
  assert.equal(b.forged, 2)
  assert.equal(b.gold, catalog.quickDecks[0].gold)
  assert.equal(g.players[1].bot, true)
  assert.equal(trialBuild(catalog, { ...deck, hex: [60] }).barrierSlots, 9)
  assert.ok(!('bot' in view(g, 0).trialDecks[1]))
})
test('非法自定义输入在投骰前拒绝，联赛不能导入试炼构筑', () => {
  for (const invalid of [
    { deck: [-1] },
    { deck: ['0'] },
    { deck: [112] },
    { deck: Array(5).fill(0) },
    { deck: Array(23).fill(0) },
    { deck: [23, 23, 23] },
    { deck: [91, 94] },
    { deck: [96, 97] },
    { deck: [95, 96, 98] },
    { hero: 99 },
    { hex: [99] },
    { hex: [25, 58] },
    { hex: [61, 60] },
    { hex: [2, 2] },
    { hex: [0, 1, 2, 3] },
    { name: ' ' },
    { name: '名'.repeat(25) },
    { hand: [101, 100] },
    { hand: [102] },
    { hand: [100, 112] },
    { spirits: [100] },
    { hand: [0, 100] },
    { hand: [100, 103, 104, 105] },
    { hex: null },
  ])
    assert.throws(() => start(deck, { ...deck, ...invalid }), Error, JSON.stringify(invalid))
  assert.throws(() => start(deck, null, 1), /契约者/)
  assert.equal(trialError(catalog, { ...deck, deck: [95, 96, 98], hex: [73] }), '')
  assert.equal(trialError(catalog, { ...deck, hand: [100, 103, 104, 105], hex: [69] }), '')
  const g = createGame('999999')
  seatPlayer(g, '房主', 0)
  assert.throws(() => action(g, 0, { type: 'start', fill: true, playerDeck: deck }), /快速对决/)
})

test('试炼随百工造物主添加和撤回塔罗斯，服务端拒绝单独携带和旧形态', () => {
  const p = openWorkshop(catalog, 0, null, true)
  assert.match(workshopAction(catalog, p, 'wsPlus', 94), /百工造物主/)
  assert.equal(workshopAction(catalog, p, 'wsHex', 48), undefined)
  assert.deepEqual(p.draft.deck, [94])
  assert.equal(trialError(catalog, p.draft), '')
  assert.match(trialError(catalog, { ...p.draft, deck: [] }), /百工造物主/)
  assert.equal(workshopAction(catalog, p, 'wsHex', 48), undefined)
  assert.deepEqual(p.draft.deck, [])
  for (const n of [91, 92, 93, 94]) assert.throws(() => start({ ...p.draft, deck: [n] }), /百工造物主/)
})
