import test from 'node:test'
import assert from 'node:assert/strict'
import { cards, range, shop, heroes, earth, heaven, hex } from '../engine/catalog.mjs'
import { createGame, seatPlayer, action, view } from '../engine/game.mjs'
import {
  prepare,
  botPrepare,
  market,
  refreshShop,
  addCard,
  grantRelic,
  syncShops,
  privateMarket,
} from '../engine/market.mjs'

function prep(hero = 0, round = 2) {
  const g = createGame('123456')
  const p = seatPlayer(g, '玩家', hero)
  Object.assign(g, { round, sub: 1, phase: 'prep', tier: g.pattern[(round - 1) >> 1] })
  Object.assign(p, { gold: 30, capacity: heroes[hero].startingResources.barrierSlots })
  prepare(g, p, 0)
  const play = (type, extra = {}) => market(g, p, { type, ...extra })
  const own = (n) => {
    g.stock[n]--
    addCard(p, n)
  }
  return { g, p, play, own }
}
test('四至六人卡池按牌种缩放，晋升直接取公共军官', () => {
  for (const size of [4, 5, 6]) {
    const g = createGame('123456')
    for (const i of range(size)) {
      seatPlayer(g, '玩家' + i, i)
      if (i) action(g, i, { type: 'ready' })
    }
    action(g, 0, { type: 'start', compact: size < 6 })
    const counts = {
      N: size + 2,
      R: size + 2,
      SR: size,
      SSR: size === 4 ? 2 : 3,
      地: size,
      天: size === 4 ? 2 : 3,
    }
    for (const c of cards.filter((c) => c.publicCopies)) {
      assert.equal(g.stock[c.n], counts[c.rarity], c.name)
    }
    assert.equal(g.reserve[4], 0)
    assert.equal(g.reserve[96], 2)
    if (size === 6)
      assert.equal(
        g.stock.slice(0, 100).reduce((a, b) => a + b),
        553,
      )
  }
})
test('刷新有放回，每槽按余量抽取，同屏不突破库存或个人上限', (t) => {
  const { g, p, play } = prep()
  g.stock.fill(0)
  g.stock[0] = 2
  g.stock[1] = 8
  g.stock[2] = 8
  p.deck = [1, 1, 1]
  t.mock.method(Math, 'random', () => 0)
  const before = g.stock.slice()
  for (let j = 0; j < 2; j++) {
    play('refresh')
    assert.deepEqual(
      p.shop.map((x) => x.n),
      [0, 0, 1, 2, 2],
    )
    assert.deepEqual(g.stock, before)
  }
  play('buy', { i: 0, n: 0 })
  assert.equal(g.stock[0], 1)
  assert.equal(p.shop[0], null)
  play('sell', { i: 3, n: 0 })
  assert.equal(g.stock[0], 2)
  assert.equal(p.gold, 38 - 4 - 2 + 1)
})
test('共享展示位不占牌，最后一份成交后拒绝旧请求并补齐其他商店', () => {
  const { g, p, play } = prep()
  const q = seatPlayer({ ...g, phase: 'lobby' }, '另一人', 1)
  q.gold = 20
  q.stage = 'market'
  g.stock[23] = 1
  q.shop = [{ n: 23 }]
  p.shop = [{ n: 23 }]
  const buy = { type: 'buy', n: 23, i: 0 }
  play('buy', buy)
  assert.throws(() => market(g, q, buy))
  syncShops(g)
  assert.notEqual(q.shop[0].n, 23)
  assert.match(q.notice, /已更新 1 个商品位/)
  assert.throws(() => market(g, q, buy))
  assert.equal(q.gold, 20)
  assert.equal(g.stock[23], 0)
})
test('自动开店、手动刷新、限时与永恒券、自由港前 3 次和全空退款', () => {
  const { g, p, play } = prep()
  p.hex = [36]
  p.temp = 1
  p.tickets = 1
  const start = p.gold
  for (const [i, price] of [0, 0, 1, 2].entries()) {
    const gold = p.gold
    play('refresh')
    assert.equal(p.gold, gold - price)
    if (i === 0) assert.deepEqual([p.temp, p.tickets], [0, 1])
  }
  assert.equal(p.gold, start - 3)
  p.temp = 1
  p.tickets = 2
  g.sub = 2
  prepare(g, p, 0)
  assert.equal(p.temp, 0)
  assert.equal(privateMarket(p).refreshCost.gold, 2)
  const last = structuredClone(p.shop)
  g.stock.fill(0)
  play('refresh')
  assert.equal(p.tickets, 2)
  assert.deepEqual(p.shop, last)
  assert.match(p.notice, /退还/)
  for (const type of ['vault', 'summon', 'lock', 'donate', 'blood']) assert.throws(() => play(type, { i: 0 }))
  assert.throws(() => play('refresh', { domain: '自然' }))
})
test('R3 不积累保底，R4 起含自动开店连续三次未出 SSR 则第四次第五格保底', (t) => {
  const { g, p, play } = prep()
  t.mock.method(Math, 'random', () => 0)
  g.round = 3
  for (let i = 0; i < 5; i++) refreshShop(g, p)
  assert.equal(p.miss, 0)
  g.round = 4
  prepare(g, p, 0)
  assert.equal(p.miss, 1)
  play('refresh')
  play('refresh')
  assert.equal(p.miss, 3)
  play('refresh')
  assert.equal(cards[p.shop[4].n].rarity, 'SSR')
  assert.equal(p.miss, 0)
  for (const round of range(6)) {
    g.round = round + 1
    for (let i = 0; i < 10; i++) {
      refreshShop(g, p)
      for (const slot of p.shop)
        assert.ok(cards[slot.n].publicCopies && ['N', 'R', 'SR', 'SSR'].includes(cards[slot.n].rarity))
    }
  }
})
test('个人上限约束商店、求购与军制晋升，克隆与赠牌出售不增库存', () => {
  const { g, p, play, own } = prep(4)
  p.hex = [5, 19]
  p.clones = 2
  own(0)
  const n = g.stock[0],
    r = g.stock[4],
    gold = p.gold
  play('clone', { i: 0, n: 0 })
  play('upgrade', { i: 1, n: 0 })
  assert.equal(p.gold, gold)
  assert.deepEqual([g.stock[0], g.stock[4]], [n, r - 1])
  play('request', { i: 1, n: 4 })
  assert.equal(p.gold, gold - 2)
  assert.throws(() => play('request', { i: 1, n: 4 }))
  own(4)
  own(4)
  assert.throws(() => play('upgrade', { i: 0, n: 0 }))
  p.shop = [{ n: 4 }]
  assert.throws(() => play('buy', { i: 0, n: 4 }))
  play('clone', { i: 1, n: 4 })
  const stock = g.stock[4]
  play('sell', { i: 5, n: 4 })
  assert.equal(g.stock[4], stock)
  play('sell', { i: 1, n: 4 })
  assert.equal(g.stock[4], stock + 1)
  g.stock[4] = 0
  assert.throws(() => play('upgrade', { i: 0, n: 0 }))
})
test('刷新券与双倍登场神谕不再改动角色买卖价', () => {
  const { p, play } = prep()
  p.hex = [34, 70]
  p.shop = [{ n: 23 }, { n: 24 }]
  const gold = p.gold
  play('buy', { i: 0, n: 23 })
  play('buy', { i: 1, n: 24 })
  assert.equal(p.gold, gold - 12)
  play('sell', { i: 0, n: 23 })
  assert.equal(p.gold, gold - 9)
  play('sell', { i: 0, n: 24 })
  assert.equal(p.gold, gold - 6)
})
test('跨域铸造必须两件，材料回池且整局不可重复获得，商店每战只售一件地级', () => {
  const { g, p, play } = prep()
  const [a, b, c] = earth,
    t = heaven[0]
  grantRelic(g, p, a)
  play('forge', { n: b })
  assert.equal(p.gold, 30)
  assert.throws(() => play('forge', { n: c }))
  for (const materials of [[0], [0, 0], [-1, 1]]) assert.throws(() => play('forge', { n: t, materials }))
  play('forge', { n: t, materials: [0, 1] })
  assert.equal(p.gold, 22)
  assert.deepEqual([p.forged, g.stock[a], g.stock[b], g.stock[t]], [1, 6, 6, 2])
  play('spirit', { i: 0, n: t })
  assert.ok(p.gear[0].spirit)
  assert.throws(() => play('sellGear', { i: 0, n: t }))
  g.sub = 2
  prepare(g, p, 0)
  assert.throws(() => play('forge', { n: a }))
  play('forge', { n: c })
  play('sellGear', { i: 1, n: c })
  assert.equal(p.gold, 16)
  assert.equal(g.stock[c], 6)
})
test('满槽可以暂存地级，准备前需要处理暂存的神器', () => {
  const { g, p, play } = prep()
  for (const n of [111, 112, 103]) grantRelic(g, p, n)
  play('forge', { n: 104 })
  assert.throws(() => play('ready'), /上限/)
  play('forge', { n: 113, materials: [2, 3] })
  play('ready')
  assert.equal(p.gear.length, 3)
  assert.ok(p.ready)
})
test('锻造台与桂冠折扣生效，结界席位固定', () => {
  const { p, play } = prep(5)
  p.hex = [41]
  p.discount = 2
  assert.equal(privateMarket(p).relicCost, 3)
  const gold = p.gold
  play('forge', { n: 103 })
  assert.equal(gold - p.gold, 3)
  assert.equal(privateMarket(p).relicCost, 5)
  assert.throws(() => play('expand'))
  assert.equal(p.capacity, 9)
})
test('塔罗斯仅由百工造物主直接发放，不占公共库存，不能求购、克隆或晋升', () => {
  const { g, p, play } = prep(4, 3)
  assert.deepEqual(g.stock.slice(91, 95), [0, 0, 0, 0])
  p.options = [48]
  play('draft', { i: 48 })
  assert.deepEqual(p.deck, [94])
  for (const type of ['upgrade', 'request', 'clone']) assert.throws(() => play(type, { i: 0, n: 94 }))
  assert.deepEqual(p.deck, [94])
})
test('开选阶级、追赶刷新和互斥项，刷新后三选不重样', () => {
  for (const round of [1, 3, 5]) {
    const { g, p, play } = prep(1, round)
    p.hex = round === 5 ? [25, 52] : []
    prepare(g, p, 5)
    assert.equal(p.reroll, { 1: 1, 3: 2, 5: 3 }[round])
    const seen = new Set()
    while (true) {
      for (const i of p.options) {
        assert.equal(hex[i].tier, g.tier)
        assert.ok(!seen.has(i))
        assert.ok(!p.hex.some((k) => hex[k].exclusiveWith.includes(hex[i].id)))
        seen.add(i)
      }
      if (!p.reroll) break
      play('redraft')
    }
  }
})
test('78 枚神谕逐项领取，校验即时货币、指定卡、随机神域、神器、泥偶和券', () => {
  const gold = { 11: 4, 12: 8, 35: 8, 62: 8, 63: 6, 64: 6 }
  const cardsGiven = {
    0: [14],
    1: [28],
    2: [36],
    3: [50],
    4: [58],
    6: [69],
    7: [81],
    30: [60, 61],
    32: [26, 27],
    38: [8],
    48: [94],
    50: [62],
    53: [23],
    74: [98],
  }
  for (const [i, h] of hex.entries()) {
    const round = h.availableStages[0] * 2 - 1
    const { g, p, play } = prep(0, round)
    p.options = [i]
    play('draft', { i })
    assert.equal(
      p.gold,
      30 + shop.gameFlowAndEconomy.roundIncomeSchedule[round - 1].baseGold + (gold[i] || 0),
      h.name,
    )
    assert.equal(p.tickets, { 14: 5 }[i] || 0, h.name)
    assert.equal(p.temp, i === 34 ? 2 : 0)
    assert.equal(p.clones, { 19: 2, 64: 3 }[i] || 0)
    assert.equal(p.capacity, 9)
    assert.equal(p.reward.length, { 20: 3, 46: 3, 47: 2, 68: 3, 70: 3, 73: 4, 75: 2 }[i] || 0, h.name)
    while (p.reward.length) play('reward', { n: p.reward[0] })
    assert.equal(p.gear.length, { 20: 1, 67: 1, 68: 1 }[i] || 0, h.name)
    if (cardsGiven[i]) assert.deepEqual(p.deck, cardsGiven[i], h.name)
    else if (i === 5)
      assert.ok(
        p.deck.length === 2 && p.deck.every((n) => cards[n].category === '凡人' && cards[n].rarity === 'N'),
      )
    else if ([44, 54, 55, 56, 57, 58, 59, 70, 71].includes(i)) {
      assert.equal(cards[p.deck[0]].rarity, 'SSR')
      if (i >= 54 && i <= 59)
        assert.equal(cards[p.deck[0]].category, ['海洋', '烈焰', '自然', '大地', '冥府', '神明'][i - 54])
    } else if ([46, 47, 73, 75].includes(i)) {
      assert.equal(p.deck.length, i === 73 ? 2 : 1)
      assert.ok(p.deck.every((n) => n >= 95 || (i === 75 && n === 77)))
    } else assert.equal(p.deck.length, 0, h.name)
    assert.ok(g.stock.every((v) => v >= 0))
  }
})
test('神谕取空后补发赠牌，出售不凭空增加库存', () => {
  const { g, p, play } = prep(0, 5)
  g.stock.fill(0, 0, 91)
  p.options = [53]
  play('draft', { i: 53 })
  assert.equal(p.sources[0], 'gift')
  play('sell', { i: 0, n: 23 })
  assert.equal(g.stock[23], 0)
})
test('秘库仅神谕可取，普罗透斯累计三次拟态后自动进化，出售退回储备', () => {
  const { g, p, play } = prep(0, 3)
  g.reserve[98] = 0
  p.options = [46]
  play('draft', { i: 46 })
  assert.ok(p.reward.includes(96))
  play('reward', { n: 96 })
  assert.equal(g.reserve[96], 1)
  p.mimics = 3
  g.sub = 2
  prepare(g, p, 0)
  assert.equal(p.deck[0], 97)
  assert.deepEqual(g.reserve.slice(96, 98), [2, 1])
  play('sell', { i: 0, n: 97 })
  assert.deepEqual(g.reserve.slice(96, 98), [2, 2])
})

test('终极商店人机可购入主神，保留已叠席的同名角色', (t) => {
  t.mock.method(Math, 'random', () => 0.25)
  const { g, p, own } = prep(1, 6)
  g.playoff = 'shop'
  p.wins = 3
  prepare(g, p, 0)
  for (const n of [0, 14, 14, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 15, 16, 17, 18, 19]) own(n)
  p.shop = [{ n: 23 }, null, null, null, null]
  const gold = p.gold
  botPrepare(g, p)
  assert.ok(p.ready && p.lockGold < gold)
  assert.equal(p.deck.length, 23)
  assert.ok(!p.deck.includes(94) && p.deck.includes(23))
  assert.equal(p.deck.filter((n) => n === 14).length, 2)
})
test('两席同时获得天级三选一，一席拿走最后一件时另一席可继续领奖', () => {
  const { g, p, play } = prep(0, 5)
  p.options = [68]
  play('draft', { i: 68 })
  const sold = p.reward[0]
  g.stock[sold] = 0
  syncShops(g)
  assert.equal(p.reward.length, 3)
  assert.ok(!p.reward.includes(sold))
  assert.throws(() => play('reward', { n: sold }))
  play('reward', { n: p.reward[0] })
  assert.equal(p.gear.length, 1)
})
test('复利在领取后仅 R2 至 R6 生效，中场与四强不重复计息', () => {
  const { g, p, play } = prep(0, 1)
  p.options = [11]
  play('draft', { i: 11 })
  let extra = p.gold - 30 - shop.gameFlowAndEconomy.roundIncomeSchedule[0].baseGold
  for (g.round = 2; g.round <= 6; g.round++) {
    const before = p.gold
    prepare(g, p, 0)
    if (p.stage === 'draft') {
      p.options = [g.round === 3 ? 33 : 65]
      play('draft', { i: p.options[0] })
    }
    extra += p.gold - before - shop.gameFlowAndEconomy.roundIncomeSchedule[g.round - 1].baseGold
    const after = p.gold
    g.sub = 2
    prepare(g, p, 0)
    assert.equal(p.gold, after)
    g.sub = 1
  }
  assert.equal(extra, 14)
  g.round = 6
  g.playoff = true
  const before = p.gold
  prepare(g, p, 0)
  assert.equal(p.gold - before, 30)
})
test('联赛出战牌库上限 30 张，百工造物主与民主制互斥，亚历克斯第 3 轮自动觉醒', () => {
  const { g, p, play, own } = prep(0, 3)
  assert.equal(p.gear.length, 0)
  p.gear = [{ n: 100, spirit: false }]
  p.wins = 0
  prepare(g, p, 0)
  assert.equal(p.gear[0].n, 101)
  p.hex = [48]
  g.round = 5
  g.tier = '棱彩'
  prepare(g, p, 0)
  while (true) {
    assert.ok(!p.options.includes(64))
    if (!p.reroll) break
    play('redraft')
  }
  p.stage = 'market'
  p.options = []
  for (let k = 0; k < 31; k++) p.deck.push(k % 20)
  assert.throws(() => play('ready'), /最多 30 张/)
  p.deck.pop()
  play('ready')
  assert.ok(p.ready)
})
test('塔罗斯秘库空时按赠牌发放，无法出售换金', () => {
  const { g, p, play } = prep(0, 3)
  g.reserve[94] = 0
  p.options = [48]
  p.wins = 1
  play('draft', { i: 48 })
  assert.deepEqual(p.deck, [94])
  assert.throws(() => play('sell', { i: 0, n: 94 }), /不可出售/)
  assert.equal(g.reserve[94], 0)
})
test('奇点魔盒的指定二选一保留缺货选项，补发赠牌不增加秘库', () => {
  const { g, p, play } = prep(0, 3)
  g.reserve[95] = 0
  p.options = [47]
  play('draft', { i: 47 })
  assert.deepEqual(
    p.reward.sort((a, b) => a - b),
    [95, 99],
  )
  play('reward', { n: 95 })
  play('sell', { i: 0, n: 95 })
  assert.equal(g.reserve[95], 0)
})

test('转向民主制时回收多出的神器，极简环将入库器灵计入张数', () => {
  const { g, p, own } = prep(0, 6)
  p.hex = [27, 64]
  p.gold = 0
  p.patience = true
  for (const n of [...range(8), ...range(8), 44, 23]) own(n)
  for (const n of [111, 112, 113, 103]) grantRelic(g, p, n)
  const stock = g.stock[103]
  botPrepare(g, p)
  assert.ok(p.ready)
  assert.equal(p.deck.length + p.gear.filter((x) => x.spirit).length, 16)
  assert.ok(!p.deck.includes(44) && !p.deck.includes(23))
  assert.equal(g.stock[103], stock + 1)
})

test('暂存地级无法替代火神提供的天级位置，人机也不拆掉无法转型的阵容', () => {
  const { g, p, own, play } = prep(0, 6)
  p.hex = [64]
  p.gold = 0
  p.patience = true
  for (const n of [44, 23]) own(n)
  for (const n of [111, 112, 113, 114, 103]) grantRelic(g, p, n)
  assert.throws(() => play('sell', { i: 0, n: 44 }), /神器上限/)
  own(44)
  botPrepare(g, p)
  assert.ok(p.ready)
  assert.deepEqual(p.deck, [44, 23, 44])
  assert.equal(p.gear.filter((x) => earth.includes(x.n)).length, 0)
})
