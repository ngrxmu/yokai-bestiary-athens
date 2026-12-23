import { buildPlan, cardValue, oracleFit, preferredCard } from './bot-plan.mjs'
import { trialGearLimit } from '../public/trial-rules.js'
import {
  cards as C,
  shop,
  odds,
  heroes,
  hex,
  range,
  pick,
  shuffle,
  check,
  has,
  earth,
  heaven,
  high,
  isTalos,
  maxLeagueDeckSize,
  tournament,
} from './catalog.mjs'

const ranks = ['N', 'R', 'SR', 'SSR']
const publicPool = C.filter((c) => c.publicCopies && !c.spirit)
const rerollCost = (p) => (has(p, 36) && p.refreshes < 3 ? 1 : shop.dCardMechanics.standardRerollCostGold)
export const deckSize = (p) => p.deck.length + p.gear.filter((x) => x.spirit).length
const count = (p, n) => p.deck.filter((k) => k === n).length
const spCount = (p) => p.deck.filter((n) => C[n].rarity === 'SP').length
const spLimit = (p) => (has(p, 73) ? 3 : 2)
const price = (p, n) => C[n].buyCostGold
const relicCost = (p) => Math.max(1, 8 - 3 * Number(has(p, 41)) - (p.discount || 0))
const gearLimit = (p) => trialGearLimit(p.hex, p.deck)
const held = (p) => p.gear.filter((x) => C[x.n].grade !== '专属').length
export function canOwn(p, n) {
  if (C[n].retired || (isTalos(n) && !has(p, 48))) return false
  if ([96, 97].includes(n) && p.deck.some((k) => k === 96 || k === 97)) return false
  if (C[n].rarity === 'SP' && spCount(p) >= spLimit(p)) return false
  return count(p, n) < C[n].perPlayerMax
}
function pay(p, gold) {
  check(p.gold >= gold, '金币不足')
  p.gold -= gold
}
// Each slot samples the unchanged stock weight. Prior rolls in this display
// only exclude names once stock or the player's remaining allowance is met.
function draw(g, p, rarity, shown = [], exact = false) {
  const i = ranks.indexOf(rarity)
  const order = exact
    ? [rarity]
    : ranks
        .slice(0, i + 1)
        .reverse()
        .concat(ranks.slice(i + 1))
  for (const r of order) {
    const pool = publicPool.filter(({ n, rarity, perPlayerMax }) => {
      if (rarity !== r) return false
      return shown.filter((k) => k === n).length < Math.min(g.stock[n], perPlayerMax - count(p, n))
    })
    let roll = Math.random() * pool.reduce((a, c) => a + g.stock[c.n], 0)
    for (const c of pool) if ((roll -= g.stock[c.n]) < 0) return c.n
  }
}
export function refreshShop(g, p) {
  const weights = odds[g.round - 1].digitalRarityOddsPct
  const pity = g.round >= 4 && p.miss >= 3
  const slots = []
  for (let i = 0; i < 5; i++) {
    let roll = Math.random() * 100
    const rarity = pity && i === 4 ? 'SSR' : ranks.find((r) => (roll -= weights[r]) < 0)
    const n = draw(g, p, rarity, slots)
    if (n == null) {
      if (!slots.length) {
        p.notice = '公共牌池不足，保留原商店并退还刷新费用'
        return false
      }
      break
    }
    slots.push(n)
  }
  p.shop = range(5).map((i) => (i < slots.length ? { n: slots[i] } : null))
  p.miss = g.round < 4 || slots.some((n) => C[n].rarity === 'SSR') ? 0 : Math.min(3, p.miss + 1)
  return true
}
// Concurrent buyers never reserve a display. Replace just invalidated slots;
// the submitted card ID still has to match, so a stale click cannot buy a substitute.
export function syncShops(g) {
  for (const p of g.players) {
    // Rewards are choices, not reservations. A simultaneous forge can
    // exhaust one of the three offered heavenly relics before confirmation.
    if (p.reward?.some((n) => heaven.includes(n) && !g.stock[n])) {
      p.reward = p.reward.filter((n) => g.stock[n])
      const pool = relics(g, p, heaven).filter((n) => !p.reward.includes(n))
      p.reward.push(...shuffle(pool).slice(0, 3 - p.reward.length))
    }
    if (p.stage !== 'market') continue
    const shown = [],
      missing = []
    for (const s of p.shop) {
      if (!s) continue
      const n = s.n
      if (
        !canOwn(p, n) ||
        shown.filter((k) => k === n).length >= Math.min(g.stock[n], C[n].perPlayerMax - count(p, n))
      )
        missing.push(s)
      else shown.push(n)
    }
    if (missing.length && !p.bot && !p.ready)
      p.notice = '库存或持有量有变，已更新 ' + missing.length + ' 个商品位'
    for (const s of missing) {
      const n = draw(g, p, C[s.n].rarity, shown)
      if (n == null) p.shop[p.shop.indexOf(s)] = null
      else {
        s.n = n
        shown.push(n)
      }
    }
  }
}
function offer(g, p) {
  const choices = hex
    .map((_, i) => i)
    .filter((i) => {
      const h = hex[i]
      return (
        h.tier === g.tier &&
        (i !== 74 || canOwn(p, 98)) &&
        h.availableStages.includes((g.round + 1) / 2) &&
        !has(p, i) &&
        !p.seen.includes(i) &&
        !p.hex.some((k) => hex[k].exclusiveWith.includes(h.id) || h.exclusiveWith.includes(hex[k].id))
      )
    })
  p.options = shuffle(choices).slice(0, 3)
  p.seen.push(...p.options)
}
export function relics(g, p, pool = earth) {
  return pool.filter((n) => g.stock[n] > 0 && !p.acquired.includes(n) && !p.gear.some((x) => x.n === n))
}
export function grantRelic(g, p, n) {
  check(relics(g, p, [n]).length && C[n].spirit, '已获得过该神器或库存不足')
  g.stock[n]--
  p.acquired.push(n)
  p.gear.push({ n, spirit: false })
}
export function addCard(p, n, source = 'stock') {
  p.sources[p.deck.length] = source
  p.deck.push(n)
}
function gift(g, p, n) {
  if (n >= 100) return grantRelic(g, p, n)
  const pool = C[n].rarity === 'SP' ? 'reserve' : 'stock'
  if (pool === 'reserve' && !canOwn(p, n)) return
  if (g[pool][n]) {
    g[pool][n]--
    addCard(p, n, pool)
  } else addCard(p, n, 'gift')
}
function randomGift(g, p, rarity, domain) {
  const choices = publicPool.filter((c) => c.rarity === rarity && (!domain || c.category === domain))
  const c = pick(choices.filter((c) => g.stock[c.n])) ?? pick(choices)
  gift(g, p, c.n)
}
function returnCopy(g, p, i) {
  const pool = p.sources[i] || 'stock'
  if (pool === 'stock' || pool === 'reserve') g[pool][p.deck[i]]++
}
function awaken(g, p) {
  if (p.hero === 0 && (p.wins >= 2 || g.round >= 3)) {
    const owl = p.gear.find((x) => x.n === 100)
    if (owl) owl.n = 101
  }
  if (p.mimics >= 3 && p.deck.includes(96)) {
    const i = p.deck.indexOf(96)
    returnCopy(g, p, i)
    p.deck[i] = 97
    p.sources[i] = g.reserve[97] ? 'reserve' : 'gift'
    if (g.reserve[97]) g.reserve[97]--
    p.mimics = 0
  }
}
function oracle(g, p, i) {
  check(p.options.includes(i))
  p.hex.push(i)
  p.options = []
  p.gold += { 11: 4, 12: 8, 35: 8, 62: 8, 63: 6, 64: 6 }[i] || 0
  if (i === 14) p.tickets += 5
  if (i === 12) p.patience = true
  if (i === 19 || i === 64) p.clones += i === 19 ? 2 : 3
  if (i === 67) {
    const pool = relics(g, p, earth)
    if (pool.length) grantRelic(g, p, pick(pool))
  }
  const gifts = {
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
  for (const n of gifts[i] || []) gift(g, p, n)
  if (i === 5) for (let k = 0; k < 2; k++) randomGift(g, p, 'N', '凡人')
  if (i === 44 || i === 71 || (i >= 54 && i <= 59))
    randomGift(g, p, 'SSR', ['海洋', '烈焰', '自然', '大地', '冥府', '神明'][i - 54])
  if (i === 20 || i === 68) p.reward = shuffle(relics(g, p, i === 20 ? earth : heaven)).slice(0, 3)
  if (i === 70) {
    const pool = shuffle(publicPool.filter((c) => c.rarity === 'SSR').map((c) => c.n))
    p.reward = pool.sort((a, b) => Number(!!g.stock[b]) - Number(!!g.stock[a])).slice(0, 3)
  }
  const sp = { 46: [95, 96, 98, 99], 47: [99, 95], 73: [95, 97, 98, 99], 75: [97, 77] }[i]
  if (sp) {
    const choices = sp.filter((n) => n === 77 || canOwn(p, n))
    const available = choices.filter((n) => n === 77 || g.reserve[n])
    const offered = shuffle(available).concat(shuffle(choices.filter((n) => !available.includes(n))))
    p.reward = offered.slice(0, i === 46 ? 3 : choices.length)
    if (i === 73) p.rewardCount = Math.min(2, p.reward.length, spLimit(p) - spCount(p))
  }
}
function income(g, p) {
  p.gold += g.playoff
    ? tournament.matchmakingSystem.sixPlayerSchedule.phaseD_Top4Playoffs.finalBuildStipendGold
    : shop.gameFlowAndEconomy.roundIncomeSchedule[g.round - 1].baseGold
  // 4 now, then at most 5 interest payments in the remaining regular rounds.
  if (has(p, 11) && g.round > 1 && !g.playoff && p.gold >= 10) p.gold += 2
  if (has(p, 34)) p.temp += 2
  if (g.round === 1) {
    p.stage = 'pack'
    p.revealed = []
    p.pack = []
    for (let i = 0; i < 6; i++) {
      const n = draw(g, p, i < 3 ? 'N' : 'R', [], true)
      check(n != null, '启程包库存不足')
      p.pack.push(n)
      g.stock[n]--
    }
  } else open(g, p)
}
function open(g, p) {
  p.stage = 'market'
  refreshShop(g, p)
}
export function prepare(g, p, rank) {
  p.ready = false
  p.notice = ''
  p.shop = []
  p.boughtEarth = false
  p.temp = p.bonusTicket || 0
  p.bonusTicket = 0
  awaken(g, p)
  if (g.sub === 2 && !g.playoff) return open(g, p)
  Object.assign(p, {
    roundWins: 0,
    metric: 0,
    cheer: false,
    discount: p.nextDiscount || 0,
    nextDiscount: 0,
    sought: false,
    control: 0,
    refreshes: 0,
    patience: false,
    seen: [],
    options: [],
    reward: [],
    rewardCount: 1,
  })
  if (g.round % 2 === 1 && !g.playoff) {
    p.stage = 'draft'
    p.reroll =
      heroes[p.hero].startingResources.hextechRerolls['R' + g.round] + Number(g.round > 1 && rank >= 4)
    offer(g, p)
  } else income(g, p)
}
function validBuild(p) {
  check(held(p) <= gearLimit(p), '神器超出上限，请先铸造或回收多余地级神器')
  check(p.overflow == null, '请先出售逆序选秀超限的同名牌')
  check(deckSize(p) <= maxLeagueDeckSize, '出战牌库最多 ' + maxLeagueDeckSize + ' 张，请先出售多余角色或将器灵移回手牌')
}
export function market(g, p, a) {
  const { type, i, n } = a
  check(!p.ready || (type === 'ready' && !g.playoff), '已锁定出战配置')
  p.notice = ''
  if (p.reward?.length) {
    check(type === 'reward' && p.reward.includes(n), '请先领取奖励')
    gift(g, p, n)
    p.reward = --p.rewardCount > 0 ? p.reward.filter((k) => k !== n) : []
    if (p.stage === 'starter') open(g, p)
    return
  }
  if (p.stage === 'draft') {
    if (type === 'redraft') {
      check(p.reroll > 0)
      p.reroll--
      offer(g, p)
      return
    }
    check(type === 'draft')
    oracle(g, p, i)
    income(g, p)
    return
  }
  if (p.stage === 'pack') {
    if (type === 'unseal') {
      check(Number.isInteger(i) && i >= 0 && i < 6 && !p.revealed.includes(i))
      p.revealed.push(i)
      return
    }
    check(p.revealed.length === 6, '请先逐张翻开启程包')
    check(
      type === 'pack' &&
        Number.isInteger(i) &&
        i >= 0 &&
        i < 3 &&
        Number.isInteger(a.r) &&
        a.r >= 3 &&
        a.r < 6,
      'N 与 R 各退回一张',
    )
    p.pack.forEach((n, j) => {
      if (j === i || j === a.r) g.stock[n]++
      else addCard(p, n)
    })
    delete p.pack
    p.stage = 'starter'
    p.reward = relics(g, p)
    p.rewardCount = 1
    return
  }
  check(p.stage === 'market')
  const slot = p.shop[i]
  const validDeck = Number.isInteger(i) && i >= 0 && i < p.deck.length && p.deck[i] === n
  if (type === 'ready') {
    if (!p.ready) validBuild(p)
    p.ready = !p.ready
    if (g.playoff) {
      p.tickets = p.temp = 0
      p.lockGold = p.gold
      p.shop = []
    }
    return
  }
  if (type === 'refresh') {
    check(!a.domain && !a.pure, '商店不支持聚焦')
    check(!p.patience, '雅典娜的隐忍 · 本轮不能刷新')
    const cost = p.temp || p.tickets ? 0 : rerollCost(p)
    check(p.gold >= cost, '金币不足')
    if (!refreshShop(g, p)) return
    if (p.temp) p.temp--
    else if (p.tickets) p.tickets--
    else pay(p, cost)
    p.refreshes++
    return
  }
  if (type === 'request' || type === 'clone') {
    check(validDeck && (type === 'clone' || !p.patience))
    check(!isTalos(n), '塔罗斯只能拥有一张')
    if (type === 'clone') {
      check(p.clones > 0 && ['N', 'R'].includes(C[n].rarity), '仅能复制 N 或 R')
      p.clones--
      addCard(p, n, 'clone')
    } else {
      check(
        p.hero === 4 && !p.sought && ranks.slice(0, 3).includes(C[n].rarity) && g.stock[n] && canOwn(p, n),
        '求购次数已用或库存不足',
      )
      pay(p, Math.max(1, C[n].buyCostGold - 1))
      g.stock[n]--
      p.sought = true
      addCard(p, n)
    }
    return
  }
  if (type === 'buy') {
    check(!p.patience, '雅典娜的隐忍 · 本轮不能买牌')
    check(slot && slot.n === n && Number.isInteger(n) && g.stock[n] > 0, '商品已变动，请重新选择')
    check(canOwn(p, n), '同名角色已达持有上限')
    pay(p, price(p, n))
    g.stock[n]--
    addCard(p, n)
    p.shop[i] = null
    return
  }
  if (type === 'sell') {
    check(validDeck)
    const c = C[n]
    check(c.sellRefundGold != null, '该角色不可出售')
    check(canSell(p, n), '请先保留火神以维持当前天级神器上限')
    p.gold += c.sellRefundGold
    returnCopy(g, p, i)
    p.deck.splice(i, 1)
    p.sources.splice(i, 1)
    if (n === p.overflow) delete p.overflow
    if (n === 96) p.mimics = 0
    return
  }
  if (type === 'upgrade') {
    check(validDeck && n < 4, '只有凡人新兵可晋升')
    check(g.stock[n + 4] > 0 && canOwn(p, n + 4), '公共 R 池库存不足或已达重名上限')
    pay(p, has(p, 5) ? 0 : 1)
    g.stock[n + 4]--
    returnCopy(g, p, i)
    p.deck[i] += 4
    p.sources[i] = 'stock'
    return
  }
  if (['spirit', 'sellGear'].includes(type)) {
    const item = p.gear[i]
    check(item && item.n === n)
    if (type === 'spirit') {
      item.spirit = !item.spirit
      return
    }
    check(earth.includes(n))
    p.gold += C[n].sellRefundGold
    g.stock[n]++
    p.gear.splice(i, 1)
    return
  }
  if (type === 'forge') {
    check((earth.includes(n) || heaven.includes(n)) && relics(g, p, [n]).length, '已获得过该神器或库存不足')
    if (earth.includes(n)) {
      check(!p.boughtEarth, '每小轮限购一把地级神器')
      check(held(p) <= gearLimit(p), '请先清空锻造暂存位')
      pay(p, relicCost(p))
      p.boughtEarth = true
    } else {
      const mats = a.materials
      check(
        Array.isArray(mats) &&
          mats.length === 2 &&
          new Set(mats).size === 2 &&
          mats.every((j) => Number.isInteger(j) && earth.includes(p.gear[j]?.n)),
        '请选择两件不同的地级材料',
      )
      pay(p, relicCost(p))
      for (const j of [...mats].sort((a, b) => b - a)) g.stock[p.gear.splice(j, 1)[0].n]++
      p.forged++
    }
    p.discount = 0
    grantRelic(g, p, n)
    return
  }
  throw Error('操作无效')
}
// All bot actions pass through the same inventory, price and lock checks as player actions.
function canSell(p, n, allCopies = false) {
  if (C[n].sellRefundGold == null) return false
  if (n !== 44 || (!allCopies && count(p, n) > 1)) return true
  // The forge can hold an extra earth relic even with a full set of heavenly
  // relics. Selling that material cannot free a permanent slot for the latter.
  return p.gear.filter((x) => heaven.includes(x.n)).length < gearLimit(p)
}

function weakest(p, plan, preserveStacks = false) {
  let value = Infinity, i = -1
  for (const [j, n] of p.deck.entries()) {
    if (!canSell(p, n) || (preserveStacks && count(p, n) > 1)) continue
    if (n === 44 && count(p, n) === 1 && held(p) >= gearLimit(p)) continue
    const score = cardValue(p, plan, n, true)
    if (score < value) {
      value = score
      i = j
    }
  }
  return { i, value }
}

function improveRoster(g, p, plan) {
  if (g.round < 3 || p.patience) return
  const reserve = has(p, 62) ? 20 : g.playoff ? 2 : 5
  const budget = () => p.gold - reserve
  // Bound the number of rerolls, and never break a stack for a small gain.
  for (let k = 0; k < (g.playoff ? 14 : 5) && budget() >= 2; k++) {
    const { i, value } = weakest(p, plan, true)
    if (i < 0) break
    const available = p.shop.filter((s) => s && g.stock[s.n] && canOwn(p, s.n) &&
      price(p, s.n) <= budget() && (!plan.democracy || !high(s.n)))
    const n = available.length && preferredCard(p, plan, available.map((s) => s.n))
    if (available.length && cardValue(p, plan, n) >= value + 2) {
      market(g, p, { type: 'sell', i, n: p.deck[i] })
      market(g, p, { type: 'buy', i: p.shop.findIndex((s) => s?.n === n), n })
    } else {
      if (!p.temp && !p.tickets && budget() < 4 + rerollCost(p)) break
      market(g, p, { type: 'refresh' })
    }
  }
}
function draftPlan(g, p) {
  const plan = buildPlan(g, p)
  const rating = (i) => oracleFit(p, plan, i)
  // Retry a poor fit without fishing indefinitely for one particular oracle.
  if (p.reroll && p.options.every((i) => rating(i) <= 1) && p.options.some((i) => rating(i) < 0))
    market(g, p, { type: 'redraft' })
  const best = Math.max(...p.options.map(rating))
  market(g, p, { type: 'draft', i: pick(p.options.filter((i) => rating(i) === best)) })
}

export function botPrepare(g, p) {
  const chooseRewards = () => {
    while (p.reward?.length) {
      const n = p.reward[0] >= 100 ? pick(p.reward) : preferredCard(p, buildPlan(g, p), p.reward)
      market(g, p, { type: 'reward', n })
    }
  }
  chooseRewards()
  if (p.stage === 'draft') draftPlan(g, p)
  chooseRewards()
  if (p.stage === 'pack') {
    p.revealed = range(6)
    market(g, p, { type: 'pack', i: pick([0, 1, 2]), r: pick([3, 4, 5]) })
    chooseRewards()
  }
  const sell = (i) => market(g, p, { type: 'sell', i, n: p.deck[i] })
  if (p.overflow != null) sell(p.deck.indexOf(p.overflow))
  const materials = () => range(p.gear.length).filter((i) => earth.includes(p.gear[i].n))
  // Use surplus gold to complete a pair of materials or fill an unused
  // gear slot. Keep enough for the forge and the treasury bonus.
  const reserve = has(p, 62) ? 20 : 5
  const openSlot = held(p) < gearLimit(p)
  const finishPair = materials().length === 1 && relics(g, p, heaven).length &&
    (!g.priority.length || g.priority[0] === p.id)
  if (g.round >= 5 && !p.boughtEarth && held(p) <= gearLimit(p) && (openSlot || finishPair) &&
      p.gold >= reserve + relicCost(p) + (finishPair ? 8 : 0)) {
    const options = relics(g, p)
    if (options.length) market(g, p, { type: 'forge', n: pick(options) })
  }
  const canForge = () => materials().length >= 2 && p.gold >= relicCost(p) && relics(g, p, heaven).length
  while (canForge() && (!g.priority.length || g.priority[0] === p.id)) {
    market(g, p, { type: 'forge', n: pick(relics(g, p, heaven)), materials: materials().slice(0, 2) })
    if (g.priority.length) break
  }
  // Do not dismantle a team if an unsellable SP would still block the effect.
  if (has(p, 64) && p.deck.every((n) => !high(n) || canSell(p, n, true)))
    for (let i = p.deck.length - 1; i >= 0; i--) if (high(p.deck[i])) sell(i)

  // Selling Hephaestus during a pivot can lower the gear limit by one.
  while (held(p) > gearLimit(p)) {
    const i = materials()[0]
    market(g, p, { type: 'sellGear', i, n: p.gear[i].n })
  }

  const plan = buildPlan(g, p)
  const room = () => deckSize(p) < plan.limit
  const toggle = (i) => market(g, p, { type: 'spirit', i, n: p.gear[i].n })
  // Open with spirits for reach. Later keep one defensive tool in hand
  // unless the build rewards returning spirits.
  for (const [i, item] of p.gear.entries()) {
    const spirit = g.round === 1 || plan.spirit || i !== 0
    if (item.spirit !== spirit) toggle(i)
  }
  while (deckSize(p) > plan.limit) {
    const { i } = weakest(p, plan)
    const spirit = p.gear.findIndex((x) => x.spirit)
    if (i < 0 || (spirit >= 0 && p.deck.length <= 8)) {
      if (spirit < 0) break
      toggle(spirit)
    } else sell(i)
  }
  const basic = (n) => ['N', 'R'].includes(C[n].rarity)
  while (p.clones && (room() || plan.democracy)) {
    const copy = p.deck.filter(basic)
    if (!copy.length) break
    const n = preferredCard(p, plan, copy)
    if (!room()) {
      const { i, value } = weakest(p, plan)
      if (i < 0 || cardValue(p, plan, n) <= value || p.deck[i] === n) break
      sell(i)
    }
    market(g, p, { type: 'clone', i: p.deck.indexOf(n), n })
  }
  if (p.hero === 4 && !p.sought && !p.patience && room()) {
    const targets = p.deck.filter((n) => (basic(n) || C[n].rarity === 'SR') &&
      g.stock[n] && canOwn(p, n) && Math.max(1, price(p, n) - 1) <= p.gold)
    if (targets.length) {
      const n = preferredCard(p, plan, targets)
      market(g, p, { type: 'request', i: p.deck.indexOf(n), n })
    }
  }
  if (!p.patience) {
    for (let k = 0; k < (g.playoff ? 8 : 4) && room(); k++) {
      const options = p.shop.filter((s) => s && g.stock[s.n] && price(p, s.n) <= p.gold &&
        canOwn(p, s.n) && (!plan.democracy || !high(s.n)))
      if (!options.length) break
      const utility = (n) => cardValue(p, plan, n) - (g.round <= 2 ? price(p, n) * 2 : 0)
      const best = options.sort((a, b) => utility(b.n) - utility(a.n))[0]
      market(g, p, { type: 'buy', i: p.shop.indexOf(best), n: best.n })
    }
  }
  if (has(p, 5)) {
    for (const [i, n] of p.deck.entries())
      if (n < 4 && g.stock[n + 4] && canOwn(p, n + 4)) market(g, p, { type: 'upgrade', i, n })
  }
  improveRoster(g, p, plan)
  market(g, p, { type: 'ready' })
}
export function privateMarket(p) {
  const data = {
    ...p,
    gearLimit: gearLimit(p),
    relicCost: relicCost(p),
    shop: p.shop.map((s) => (s ? { ...s, price: price(p, s.n), capped: !canOwn(p, s.n) } : null)),
  }
  if (p.stage === 'market') data.refreshCost = { gold: rerollCost(p) }
  delete data.seen
  if (p.pack) data.pack = p.pack.map((n, i) => (p.revealed.includes(i) ? n : null))
  return data
}
