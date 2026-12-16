import test from 'node:test'
import assert from 'node:assert/strict'
import { cards, range, shop } from '../engine/catalog.mjs'
import { createGame, seatPlayer, action, view } from '../engine/game.mjs'
import { prepare, market, refreshShop } from '../engine/market.mjs'

function prep(hero = 0) {
  const g = createGame('123456')
  const p = seatPlayer(g, '玩家', hero)
  Object.assign(g, { round: 2, sub: 1, phase: 'prep' })
  Object.assign(p, { gold: 30, grace: 20, capacity: 8 })
  prepare(g, p, 0)
  const play = (type, extra = {}) => market(g, p, { type, ...extra })
  return { g, p, play }
}
test('四至六人的金字塔库存与独立晋升叠', () => {
  for (const size of [4, 5, 6]) {
    const g = createGame('123456')
    for (const i of range(size)) {
      seatPlayer(g, '玩家' + i, i)
      if (i) action(g, i, { type: 'ready' })
    }
    action(g, 0, { type: 'start', compact: size < 6 })
    const stock = (n) => g.stock[n]
    assert.deepEqual(
      [0, 4, 16, 83, 91, 73, 42, 23, 104].map(stock),
      {
        4: [4, 3, 4, 4, 1, 2, 3, 2, 2],
        5: [5, 3, 4, 5, 2, 3, 3, 2, 3],
        6: [6, 4, 5, 6, 2, 3, 4, 2, 3],
      }[size],
    )
    assert.equal(g.reserve[4], size === 6 ? 4 : 3)
    assert.equal(g.reserve[96], 2)
    if (size === 6)
      for (const [r, count] of Object.entries(shop.poolSummary.publicByRarity)) {
        assert.equal(
          cards.filter((c) => c.rarity === r).reduce((sum, c) => sum + stock(c.n), 0),
          count,
        )
      }
  }
})
test('中场和主备战各免费开店一次，保留锁牌并补齐售空槽位，重连不会再刷新', () => {
  const { g, p, play } = prep()
  const inventory = () =>
    g.stock.reduce((a, b) => a + b, 0) + p.deck.length + p.shop.filter((s) => s?.n != null).length
  const total = inventory()
  Object.assign(p, { tickets: 3, temp: 1, focus: 1 })
  for (const [round, sub] of [
    [2, 2],
    [4, 1],
  ]) {
    play('lock', { i: 0 })
    play('lock', { i: 3 })
    assert.throws(() => play('lock', { i: 4 }), /最多/)
    play('buy', { i: 2, n: p.shop[2].n })
    const previous = p.shop.slice()
    const balance = () => [p.gold, p.grace, p.temp, p.tickets, p.focus]
    const before = balance()
    Object.assign(g, { round, sub })
    prepare(g, p, 0)
    if (sub === 2) assert.deepEqual(balance(), before)
    for (const i of [0, 3]) {
      assert.equal(p.shop[i], previous[i])
      assert.equal(p.shop[i].lock, false)
    }
    for (const i of [1, 2, 4]) {
      assert.ok(p.shop[i])
      assert.ok(!previous.includes(p.shop[i]))
    }
    const opened = structuredClone(view(g, p.id).me.shop)
    assert.deepEqual(view(g, p.id).me.shop, opened)
    assert.equal(inventory(), total)
  }
})
test('中场普通刷新不限次，先用限时券和永恒券，再每次扣两金，始终保留锁牌', () => {
  const { g, p, play } = prep()
  g.sub = 2
  prepare(g, p, 0)
  Object.assign(p, { temp: 1, tickets: 1, gold: 6 })
  play('lock', { i: 1 })
  const held = p.shop[1]
  for (const expected of [
    [0, 1, 6],
    [0, 0, 6],
    [0, 0, 4],
    [0, 0, 2],
    [0, 0, 0],
  ]) {
    const old = p.shop[0]
    play('refresh')
    assert.deepEqual([p.temp, p.tickets, p.gold], expected)
    assert.equal(p.shop[1], held)
    assert.equal(held.lock, true)
    assert.notEqual(p.shop[0], old)
  }
  const before = structuredClone(p.shop)
  assert.throws(() => play('refresh'), /金币不足/)
  assert.deepEqual(p.shop, before)
  p.gold = 2
  play('refresh')
  assert.equal(p.gold, 0)
})
test('商店展示与实际扣费一致，聚焦和隐忍的特殊限制独立于普通刷新', () => {
  const { g, p, play } = prep()
  Object.assign(p, { gold: 1, grace: 20, bloodPay: true })
  const cost = () => view(g, p.id).me.refreshCost
  assert.deepEqual(cost(), { gold: 0, grace: 4 })
  play('refresh')
  assert.deepEqual(cost(), { gold: 1, grace: 2 })
  play('refresh')
  assert.deepEqual([p.gold, p.grace], [0, 14])
  assert.deepEqual(cost(), { gold: 2, grace: 0 })
  const focus = () => play('refresh', { domain: '雷霆', pure: true })
  focus()
  focus()
  assert.throws(focus, /聚焦次数/)
  p.gold = 4
  play('refresh')
  p.patience = true
  assert.throws(() => play('refresh'), /隐忍/)
})
test('连续三次刷新未见高阶才触发下一次第五格保底，售空时全部退款', (t) => {
  t.mock.method(Math, 'random', () => 0)
  const { g, p, play } = prep()
  g.round = 3
  for (let i = 1; i <= 3; i++) {
    refreshShop(g, p)
    assert.equal(p.miss, i)
    assert.equal(cards[p.shop[4].n].rarity, 'N')
  }
  refreshShop(g, p)
  assert.equal(cards[p.shop[4].n].rarity, 'SSR')
  assert.equal(p.miss, 0)
  g.stock.fill(0)
  const { gold, grace, shop } = structuredClone(p)
  play('refresh', { domain: '雷霆' })
  assert.deepEqual([p.gold, p.grace, p.shop, p.focus], [gold, grace, shop, 0])
  assert.match(p.notice, /退还/)
})
test('泥偶复制体不会增加公共库存，军官售出回到原晋升叠', () => {
  const { g, p, play } = prep()
  p.deck = [0, 4]
  p.clones = 2
  const publicN = g.stock[0],
    publicR = g.stock[4],
    reserve = g.reserve[4]
  play('clone', { i: 0, n: 0 })
  play('clone', { i: 1, n: 4 })
  assert.throws(() => play('clone', { i: 1, n: 4 }))
  play('upgrade', { i: 2, n: 0 })
  assert.equal(g.reserve[4], reserve - 1)
  play('sell', { i: 1, n: 4 })
  assert.equal(g.stock[4], publicR + 1)
  play('sell', { i: 1, n: 4 })
  play('sell', { i: 1, n: 4 })
  assert.deepEqual([g.stock[0], g.stock[4], g.reserve[4]], [publicN, publicR + 1, reserve])
  g.reserve[4] = 0
  assert.throws(() => play('upgrade', { i: 0, n: 0 }), /库存已空/)
})
test('第五格天命保底优先取剩余同名实体，不能降级为普通槽', (t) => {
  t.mock.method(Math, 'random', () => 0)
  const { g, p } = prep()
  g.round = 3
  p.miss = 3
  p.shop = [{ n: 23 }]
  for (const c of cards) if (c.rarity === 'SSR') g.stock[c.n] = Number(c.n === 23)
  refreshShop(g, p)
  assert.equal(p.shop[4].n, 23)
  assert.equal(g.stock[23], 1)
})
test('战后赐礼先于下一轮选秀领取，多次自选天级不得重名', () => {
  const { p, play } = prep()
  Object.assign(p, { stage: 'draft', options: [59], reward: [104], pendingEgg: true })
  assert.throws(() => play('draft', { i: 59 }), /领取奖励/)
  play('reward', { n: 104 })
  assert.ok(!p.reward.includes(104))
  play('reward', { n: 105 })
  play('draft', { i: 59 })
  assert.equal(p.reward.length, 3)
  assert.ok(!p.reward.includes(104) && !p.reward.includes(105))
})
test('塔罗斯两条觉醒路线与百工造物主半价', () => {
  for (const half of [false, true]) {
    const { p, play } = prep()
    if (half) p.hex = [67]
    p.deck = [91]
    const gold = p.gold,
      grace = p.grace
    play('upgrade', { i: 0, n: 91 })
    assert.equal(p.gold, gold - (half ? 3 : 6))
    p.wins = 2
    assert.throws(() => play('upgrade', { i: 0, n: 92 }))
    p.wins++
    play('upgrade', { i: 0, n: 92 })
    assert.throws(() => play('upgrade', { i: 0, n: 93 }))
    if (half) p.gear = [{ n: 104 }, { n: 110 }]
    else play('expand')
    play('upgrade', { i: 0, n: 93 })
    assert.equal(p.grace, grace - (half ? 2 : 9))
    assert.equal(p.deck[0], 94)
  }
})
test('伊莲娜无额外利息，求购与商队原价回池每大轮仅一次', () => {
  const { g, p, play } = prep(4)
  assert.equal(p.gold, 36)
  p.hex = [24]
  p.deck = [8, 23]
  const stock = g.stock[8]
  play('request', { i: 0, n: 8 })
  assert.equal(g.stock[8], stock - 1)
  assert.equal(p.gold, 31)
  play('sell', { i: 2, n: 8 })
  assert.equal(p.gold, 35)
  assert.equal(g.stock[8], stock)
  g.sub = 2
  prepare(g, p, 0)
  assert.throws(() => play('request', { i: 0, n: 8 }))
  play('sell', { i: 1, n: 23 })
  assert.equal(p.gold, 40)
})
test('神匠保留锻造折扣，取消拆解，潘多拉锻造台可重铸同级手牌', () => {
  const { p, g, play } = prep(5)
  p.hex = [49]
  const before = g.stock.slice()
  play('forge', { n: 103 })
  assert.equal(p.gold, 34)
  play('forge', { n: 104, materials: [0] })
  assert.equal(p.gold, 30)
  assert.throws(() => play('dismantle', { n: 104, i: 0, parts: [109, 109] }))
  assert.equal(g.stock[104], before[104] - 1)
  play('forge', { n: 109 })
  assert.equal(g.stock[109], before[109] - 1)
  play('reforge', { i: 1, n: 109, to: 106 })
  assert.deepEqual(
    p.gear.map((x) => x.n),
    [104, 106],
  )
  assert.throws(() => play('reforge', { i: 1, n: 106, to: 103 }))
  play('forge', { n: 107, materials: [1] })
  assert.throws(() => play('dismantle', { n: 107, i: 1, parts: [109, 109] }))
})
test('第三轮只开放初态普罗透斯，按轮限购且四轮后开放全部秘库', () => {
  const { p, g, play } = prep()
  assert.throws(() => play('vault'))
  g.round = 3
  play('vault')
  assert.deepEqual(p.vault, [96])
  play('summon', { n: 96 })
  assert.equal(p.grace, 16)
  assert.throws(() => play('vault'))
  g.round = 4
  prepare(g, p, 0)
  play('vault')
  assert.equal(p.vault.length, 3)
  assert.ok(!p.vault.includes(96))
  play('summon', { n: p.vault[0], pure: true })
  assert.equal(p.grace, 9)
})
test('神谕发放正确的牌、神器、刷新券、泥偶和神恩', () => {
  for (const i of range(72)) {
    const { p, g, play } = prep()
    Object.assign(p, { stage: 'draft', options: [i], hex: [], deck: [], gear: [], gold: 0, grace: 0 })
    play('draft', { i })
    const income = shop.gameFlowAndEconomy.roundIncomeSchedule[g.round - 1]
    assert.equal(p.gold, income.baseGold + ({ 0: 6, 1: 7, 44: 2, 63: 10 }[i] || 0), '金币 ' + i)
    assert.equal(p.grace, income.baseGrace + ({ 28: 3, 50: 6 }[i] || 0), '神恩 ' + i)
    assert.equal(p.tickets, i === 3 ? 5 : 0)
    assert.equal(p.temp, [24, 63].includes(i) ? 2 : 0)
    assert.equal(p.gear.length, i === 60 ? 2 : [42, 54].includes(i) ? 1 : 0)
    if (i === 54) assert.equal(cards[p.gear[0].n].grade, '天')
    if (i === 4) assert.ok(p.deck.length === 2 && p.deck.every((n) => n < 4))
    if (i >= 11 && i <= 16) assert.deepEqual(p.deck, [[14], [28], [36], [50], [58], [81]][i - 11])
    if ([22, 64].includes(i)) assert.equal(p.clones, 2)
    if (i === 38) assert.deepEqual(p.deck, [8])
    if (i === 55) assert.ok(p.deck[0] >= 88 && p.deck[0] <= 90)
    if (i === 59) assert.equal(p.reward.length, 3)
    if (i === 60) assert.equal(new Set(p.gear.map((o) => cards[o.n].domain)).size, 2)
    if (i === 65) {
      assert.deepEqual(p.deck, [99])
    }
    if (i === 67) assert.deepEqual(p.deck, [91])
    if (i === 71) {
      assert.deepEqual(p.reward, [77, 96])
      play('reward', { n: 77 })
      assert.deepEqual(p.deck, [77])
    }
    assert.ok(g.stock.every((n) => n >= 0) && g.reserve.every((n) => n >= 0))
  }
})

test('神谕指定的神域和稀有度不因库存不足而降级，赠牌售出不增库存', () => {
  for (const [i, rarity, domain, count] of [
    [4, 'N', '凡人', 2],
    [52, 'SSR', null, 1],
    [55, 'SSR', '冥府', 1],
    [56, 'SSR', '神明', 1],
  ]) {
    const { g, p, play } = prep()
    Object.assign(p, { stage: 'draft', options: [i], deck: [], shop: [] })
    for (const c of cards) if (c.rarity === rarity && (!domain || c.category === domain)) g.stock[c.n] = 0
    play('draft', { i })
    assert.equal(p.deck.length, count)
    for (const n of [...p.deck]) {
      assert.equal(cards[n].rarity, rarity)
      if (domain) assert.equal(cards[n].category, domain)
      assert.equal(p.sources[0], 'gift')
      play('sell', { i: 0, n })
      assert.equal(g.stock[n], 0)
    }
  }
})
test('达到个人上限后不能继续买入锁住的同名 SSR', () => {
  const { g, p, play } = prep()
  p.deck = [23, 23]
  p.shop = [{ n: 23, lock: true }]
  const gold = p.gold
  assert.equal(view(g, p.id).me.shop[0].capped, true)
  assert.throws(() => play('buy', { i: 0, n: 23 }), /上限/)
  assert.equal(p.gold, gold)
  play('sell', { i: 0, n: 23 })
  play('buy', { i: 0, n: 23 })
  assert.deepEqual(p.deck, [23, 23])
})
test('传送带锁席和耗尽聚焦次数时，不会为无效服务扣费', () => {
  const { g, p, play } = prep()
  g.round = 6
  p.hex = [57]
  p.focus = 2
  const { gold, grace } = p
  assert.throws(() => play('expand'), /锁定/)
  assert.throws(() => play('donate', { focus: true }), /聚焦次数/)
  assert.deepEqual([p.gold, p.grace], [gold, grace])
  play('donate')
  assert.deepEqual([p.gold, p.grace], [gold - 6, grace + 2])
})

test('别人取走最后一张 SP 后，秘库和奇遇位都能看见售罄，仍可重新揭示秘库', () => {
  const { g, p, play } = prep()
  g.round = 4
  p.vault = [95, 96, 97]
  p.shop = [null, null, null, null, { sp: [95, 96] }]
  for (const n of [95, 96, 97]) g.reserve[n] = 0
  const before = view(g, p.id).me
  assert.deepEqual(before.vault, [])
  assert.deepEqual(before.shop[4].sp, [])
  assert.throws(() => play('summon', { i: 4, n: 95 }), /已被取走/)
  play('vault')
  assert.deepEqual(view(g, p.id).me.vault.slice().sort(), [98, 99])
  play('summon', { n: 98 })
  assert.ok(p.deck.includes(98))
})
