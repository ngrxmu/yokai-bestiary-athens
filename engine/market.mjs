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
  minimum,
  has,
  high,
  earth,
  heaven,
  isTalos,
} from './catalog.mjs'
const ranks = ['N', 'R', 'SR', 'SSR']
const rerollCost = shop.dCardMechanics.standardRerollCostGold
export const deckSize = (p) => p.deck.length + p.gear.filter((x) => x.spirit).length
const spCount = (p) => p.deck.filter((n) => C[n].rarity === 'SP').length
const gear = (n) => ({ n, spirit: false })
const price = (p, n) => (p.freeBuy ? 0 : has(p, 52) && !p.half && C[n].rarity === 'SSR' ? 3 : C[n].buyCostGold)
const maxDeck = (p) => check(p.deck.length < 22, '角色牌库已满，请先出售卡牌')
function canOwn(p, n) {
  if (isTalos(n)) return !p.deck.some(isTalos)
  const cap = C[n].perPlayerMax
  return cap == null || p.deck.filter((card) => card === n).length < cap
}
const available = (g, p, n) => g.stock[n] > 0 && canOwn(p, n)
function bloodDiscount(p, gold, grace = 0) {
  return p.bloodPay ? Math.min(3 - p.blood, gold, Math.floor((p.grace - grace) / 2)) : 0
}
function pay(p, gold, grace = 0) {
  check(p.grace >= grace, '神恩不足')
  const sub = bloodDiscount(p, gold, grace)
  check(p.gold >= gold - sub, '金币不足')
  p.gold -= gold - sub
  p.grace -= grace + 2 * sub
  p.blood += sub
}
function draw(g, p, rank, domain = '', skip = []) {
  const target = ranks.indexOf(rank)
  const order = domain
    ? [target, target - 1, target + 1]
    : [...range(target + 1).reverse(), ...range(4).slice(target + 1)]
  for (const i of order) {
    // Prefer a fresh name without downgrading a slot that still has copies.
    for (const skipPrevious of [true, false]) {
      const pool = C.filter(
        (c) =>
          c.rarity === ranks[i] &&
          available(g, p, c.n) &&
          (!domain || c.category === domain) &&
          (!skipPrevious || !skip.includes(c.n)),
      )
      if (!pool.length) continue
      let r = Math.random() * pool.reduce((s, c) => s + g.stock[c.n], 0)
      const n = pool.find((c) => (r -= g.stock[c.n]) < 0).n
      g.stock[n]--
      return n
    }
  }
  if (domain) return draw(g, p, rank, '', skip)
  throw Error('公共牌池已空')
}
function spOptions(g, p) {
  return shuffle(
    (g.round === 3 ? [96] : [95, 96, 97, 98, 99]).filter((n) => g.reserve[n] && !p.deck.includes(n)),
  )
}
export function refreshShop(g, p, domain = '') {
  const old = p.shop
    .filter((x) => x && !x.lock)
    .map((s) => s.n)
    .filter((n) => n != null)
  const oddsMap = odds[g.round - 1].digitalRarityOddsPct
  const pity = p.miss >= 3 && g.round >= 3
  let focus = domain ? 2 : 0
  const free = range(5).filter((i) => !p.shop[i]?.lock)
  const snapshot = g.stock.slice()
  const slots = p.shop.slice()
  for (const i of free) {
    let roll = Math.random() * (i === 4 ? 100 : 100 - oddsMap['SP奇遇'])
    let rarity = ranks.find((r) => (roll -= oddsMap[r]) < 0)
    if (pity && i === free.at(-1)) rarity = 'SSR'
    if (!rarity && i === 4 && focus <= 0 && !p.summon && spCount(p) < 2) {
      const sp = spOptions(g, p).slice(0, 2)
      if (sp.length) {
        p.shop[i] = { sp }
        continue
      }
    }
    if (!rarity) rarity = 'SSR'
    try {
      p.shop[i] = { n: draw(g, p, rarity, focus > 0 ? domain : '', old) }
    } catch (error) {
      if (error.message !== '公共牌池已空') throw error
      g.stock = snapshot
      p.shop = slots
      p.notice = '公共牌池不足，保留原商店并退还刷新费用'
      return false
    }
    if (focus) focus--
  }
  for (const n of old) g.stock[n]++
  p.miss = g.round < 3 || free.some((i) => p.shop[i].sp || high(p.shop[i].n)) ? 0 : Math.min(3, p.miss + 1)
  return true
}
function offer(g, p) {
  const choices = hex
    .map((h, i) => i)
    .filter((i) => {
      const h = hex[i]
      return (
        h.tier === g.tier &&
        h.availableStages.includes((g.round + 1) / 2) &&
        !has(p, i) &&
        !p.hex.some((k) => hex[k].exclusiveWith.includes(h.id) || h.exclusiveWith.includes(hex[k].id))
      )
    })
  p.options = shuffle(choices.filter((i) => !p.seen.includes(i)))
    .concat(shuffle(choices.filter((i) => p.seen.includes(i) && !p.options.includes(i))))
    .slice(0, 3)
  p.seen.push(...p.options)
}
// Track where a physical copy came from so clones and promotion reserves
// cannot inflate the public pool on sale or promotion.
function give(g, p, n, bypass = false) {
  if (n >= 100) {
    const pool = bypass && g.reserve[n] ? 'reserve' : g.stock[n] ? 'stock' : 'gift'
    if (pool !== 'gift') g[pool][n]--
    p.gear.push({ ...gear(n), pool })
  } else {
    const pool = n >= 95 ? 'reserve' : 'stock'
    if (g[pool][n] && (pool === 'stock' || (!p.deck.includes(n) && spCount(p) < 2))) {
      g[pool][n]--
      if (pool === 'reserve') p.sources[p.deck.length] = pool
    } else {
      if (pool === 'reserve' && (p.deck.includes(n) || spCount(p) >= 2)) return
      p.sources[p.deck.length] = 'gift'
    }
    p.deck.push(n)
  }
}
// Shop draws may fall back to a different rarity. A promised reward must
// keep its rarity and domain, even when all matching copies are in use.
export function giveRandomCharacter(g, p, rarity, domain) {
  const matches = C.filter(
    (c) => c.rarity === rarity && c.publicCopies && (!domain || c.category === domain) && canOwn(p, c.n),
  )
  const choice = pick(matches.filter((c) => g.stock[c.n] > 0)) ?? pick(matches)
  if (choice) give(g, p, choice.n)
}
function returnCopy(g, p, i) {
  const pool = p.sources[i] || (p.deck[i] >= 95 ? 'reserve' : 'stock')
  if (pool === 'stock' || pool === 'reserve') g[pool][p.deck[i]]++
}
function returnGear(g, item) {
  if (item.pool !== 'gift') g[item.pool || 'stock'][item.n]++
}
function addRelic(g, p, pool) {
  const choices = pool.filter((n) => !heaven.includes(n) || !p.gear.some((x) => x.n === n))
  const n = pick(choices.filter((n) => g.stock[n] > 0)) ?? pick(choices)
  if (n != null) give(g, p, n)
}
export const heavenlyReward = (p) => heaven.filter((n) => !p.gear.some((x) => x.n === n))
function promoteTalos(g, p, index) {
  const n = p.deck[index]
  check(isTalos(n) && n < 94 && g.reserve[n + 1] > 0, '晋升库存已空')
  check(n !== 93 || spCount(p) < 2, '需留有 SP 名额')
  g.reserve[n + 1]--
  p.deck[index]++
  p.sources[index] = 'reserve'
}
function oracle(g, p, i) {
  check(p.options.includes(i))
  p.hex.push(i)
  p.options = []
  p.gold += { 0: 4, 1: 7, 44: 2, 63: 10 }[i] || 0
  p.grace += { 28: 3, 50: 6 }[i] || 0
  if (i === 1) p.patience = true
  if (i === 3) p.tickets += 5
  if (i === 4) for (let j = 0; j < 2; j++) giveRandomCharacter(g, p, 'N', '凡人')
  if (i === 17 || i === 59) {
    p.reward = shuffle(i === 17 ? earth : heavenlyReward(p)).slice(0, 3)
  }
  if (i === 22 || i === 64) p.clones += 2
  const gifts = {
    11: [14],
    12: [28],
    13: [36],
    14: [50],
    15: [58],
    16: [81],
    37: [62],
    38: [8],
    39: [60, 61],
    40: [26, 27],
    65: [99],
  }
  for (const n of gifts[i] || []) give(g, p, n)
  if (i === 42) addRelic(g, p, earth)
  if (i === 54) addRelic(g, p, heaven)
  if (i === 60) for (const n of shuffle(earth).slice(0, 2)) give(g, p, n)
  if (i === 44 || i === 53) p.capacity += i === 44 ? 1 : 2
  if ([52, 55, 56].includes(i)) giveRandomCharacter(g, p, 'SSR', i === 55 ? '冥府' : i === 56 ? '神明' : '')
  if (i === 67) {
    const index = p.deck.findIndex(isTalos)
    if (index < 0) give(g, p, 91)
    else if (p.deck[index] < 94 && (p.deck[index] !== 93 || spCount(p) < 2)) promoteTalos(g, p, index)
  }
  if (i === 71) p.reward = [77, 96].filter((n) => n === 77 || (!p.deck.includes(n) && spCount(p) < 2))
}
function income(g, p) {
  const r = shop.gameFlowAndEconomy.roundIncomeSchedule[g.round - 1]
  p.gold += r.baseGold
  p.grace += r.baseGrace
  if (has(p, 0) && p.gold >= 10) p.gold += 2
  p.temp += (has(p, 24) ? 2 : 0) + (has(p, 63) ? 2 : 0)
  if (g.round === 1) {
    p.stage = 'pack'
    p.revealed = []
    p.pack = []
    for (const i of range(6)) p.pack.push(draw(g, p, i < 3 ? 'N' : 'R', '', p.pack.includes(91) ? [91] : []))
  } else open(g, p)
}
function open(g, p) {
  p.stage = 'market'
  // One free opening per preparation phase. Locks survive paid rerolls
  // until this opening succeeds, then the player can lock them again.
  if (!refreshShop(g, p)) return
  for (const x of p.shop) if (x) x.lock = false
}
export function prepare(g, p, rank) {
  p.ready = false
  p.notice = ''
  if (p.hero === 0 && p.wins >= 2) {
    const owl = p.gear.find((x) => x.n === 100)
    if (owl) owl.n = 101
  }
  if (g.sub === 2) return open(g, p)
  Object.assign(p, {
    roundWins: 0,
    metric: 0,
    cheer: false,
    focus: 0,
    summon: false,
    half: false,
    temp: p.bonusTicket || 0,
    bonusTicket: 0,
    discount: p.nextDiscount || 0,
    nextDiscount: 0,
    sought: false,
    fullRefund: false,
    control: 0,
    reforged: false,
    blood: 0,
    bloodPay: false,
    freeBuy: p.patience || false,
    patience: false,
    seen: [],
    options: [],
  })
  if (g.round % 2 === 1) {
    p.stage = 'draft'
    p.reroll = heroes[p.hero].startingResources.hextechRerollsPerStage + Number(g.round > 1 && rank >= 4)
    offer(g, p)
  } else income(g, p)
}
export function market(g, p, a) {
  const { type, i, n } = a
  check(!p.ready || type === 'ready', '请先取消准备')
  p.notice = ''
  // Resolve post-battle gifts before a new draft can award another choice.
  if (p.reward?.length) {
    check(type === 'reward' && p.reward.includes(n), '请先领取奖励')
    give(g, p, n, heaven.includes(n) && !p.eggReward)
    p.eggReward = !!p.pendingEgg
    p.reward = p.pendingEgg ? heavenlyReward(p) : []
    p.pendingEgg = false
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
      type === 'pack' && Number.isInteger(i) && i >= 0 && i < 3 && Number.isInteger(a.r) && a.r >= 3 && a.r < 6,
      'N 与 R 各退回一张',
    )
    p.pack.forEach((n, j) => {
      if (j === i || j === a.r) g.stock[n]++
      else p.deck.push(n)
    })
    delete p.pack
    open(g, p)
    return
  }
  check(p.stage === 'market')
  const slot = p.shop[i],
    smith = Number(p.hero === 5)
  const validDeck = Number.isInteger(i) && i >= 0 && i < p.deck.length
  if (type === 'ready') {
    if (!p.ready)
      check(
        deckSize(p) >= minimum(g.round) && p.deck.length <= 22,
        '出战至少 ' + minimum(g.round) + ' 张，角色至多 22 张',
      )
    p.ready = !p.ready
    return
  }
  if (type === 'lock') {
    check(slot && !slot.sp)
    check(slot.lock || p.shop.filter((x) => x?.lock).length < 2, '最多封存 2 个槽位')
    slot.lock = !slot.lock
    return
  }
  if (type === 'refresh') {
    check(!p.patience, '雅典娜的隐忍 · 本轮不能刷新')
    const before = { ...p }
    if (a.domain) {
      check(
        p.focus < 2 && ['雷霆', '海洋', '烈焰', '自然', '大地', '凡人', '神明', '冥府'].includes(a.domain),
        '神域聚焦次数已用完',
      )
      if (p.freeFocus) p.freeFocus = false
      else if (a.pure) pay(p, 0, 3)
      else pay(p, 1, 2)
      p.focus++
    } else if (p.temp) p.temp--
    else if (p.tickets) p.tickets--
    else pay(p, rerollCost)
    if (!refreshShop(g, p, a.domain)) {
      Object.assign(p, before, { shop: p.shop, notice: p.notice })
      return
    }
    return
  }
  if (type === 'request' || type === 'clone') {
    check(validDeck && p.deck[i] === n && (type === 'clone' || !p.patience))
    check(!isTalos(n), '塔罗斯只能拥有一张')
    maxDeck(p)
    if (type === 'clone') {
      check(p.clones > 0 && ['N', 'R'].includes(C[n].rarity), '仅能复制 N 或 R')
      p.clones--
      p.sources[p.deck.length] = 'clone'
    } else {
      check(
        p.hero === 4 && !p.sought && ranks.slice(0, 3).includes(C[n].rarity) && available(g, p, n),
        '求购次数已用或库存不足',
      )
      pay(p, C[n].buyCostGold + 1)
      g.stock[n]--
      p.sought = true
    }
    p.deck.push(n)
    return
  }
  if (type === 'buy') {
    check(!p.patience, '雅典娜的隐忍 · 本轮不能买牌')
    check(slot && slot.n === n && Number.isInteger(n), '该商品已售出')
    maxDeck(p)
    check(canOwn(p, n), isTalos(n) ? '塔罗斯只能拥有一张' : '同名角色已达持有上限')
    pay(p, price(p, n))
    p.freeBuy = false
    if (C[n].rarity === 'SSR') p.half = true
    p.deck.push(n)
    p.shop[i] = null
    return
  }
  if (type === 'sell') {
    check(validDeck && p.deck[i] === n)
    const c = C[n]
    check(c.sellRefundGold !== null, '已晋升的塔罗斯不可售出')
    const full = has(p, 24) && !p.fullRefund && ['SR', 'SSR'].includes(c.rarity)
    p.gold += full ? c.buyCostGold : c.sellRefundGold
    if (full) p.fullRefund = true
    returnCopy(g, p, i)
    p.deck.splice(i, 1)
    p.sources.splice(i, 1)
    return
  }
  if (type === 'upgrade') {
    check(validDeck && n === p.deck[i])
    if (n < 4) {
      check(g.reserve[n + 4] > 0, '晋升库存已空')
      pay(p, has(p, 4) ? 0 : 1)
      g.reserve[n + 4]--
      returnCopy(g, p, i)
      p.deck[i] += 4
      p.sources[i] = 'reserve'
    } else {
      const half = has(p, 67)
      check(isTalos(n) && n < 94 && g.reserve[n + 1] > 0)
      if (n === 91) pay(p, half ? 3 : 6)
      if (n === 92) check(p.wins >= 3, '累计胜场不足')
      if (n === 93) {
        check(
          (p.capacity > heroes[p.hero].startingResources.barrierSlots ||
            p.gear.filter((x) => heaven.includes(x.n)).length >= 2) &&
            spCount(p) < 2,
          '需拓展一席或持有两件天级，并留有 SP 名额',
        )
        pay(p, 0, half ? 2 : 4)
      }
      promoteTalos(g, p, i)
    }
    return
  }
  if (type === 'spirit' || type === 'sellGear' || type === 'reforge') {
    const item = p.gear[i]
    check(item && item.n === n)
    if (type === 'spirit') {
      item.spirit = !item.spirit
      return
    }
    if (type === 'sellGear') {
      check(earth.includes(n))
      p.gold += 2
      returnGear(g, item)
      p.gear.splice(i, 1)
    } else {
      check(has(p, 49) && !p.reforged && C[n].grade !== '专属')
      check(!item.spirit, '请先改为手牌装备')
      const pool = (earth.includes(n) ? earth : heaven).filter(
        (k) => k !== n && g.stock[k] > 0 && (earth.includes(k) || !p.gear.some((o) => o.n === k)),
      )
      const k = earth.includes(n) ? a.to : pick(pool)
      check(pool.includes(k), '没有同级库存')
      returnGear(g, item)
      g.stock[k]--
      p.gear[i] = gear(k)
      p.reforged = true
    }
    return
  }
  if (type === 'forge') {
    check((earth.includes(n) || heaven.includes(n)) && g.stock[n] > 0, '库存已耗尽')
    if (earth.includes(n)) pay(p, Math.max(2, 4 - smith - Number(has(p, 49))) - p.discount)
    else {
      check(!p.gear.some((x) => x.n === n), '同名天级只能获得一件')
      const mats = a.materials
      check(
        Array.isArray(mats) &&
          [1, 2].includes(mats.length) &&
          new Set(mats).size === mats.length &&
          mats.every((i) => Number.isInteger(i) && earth.includes(p.gear[i]?.n)),
        '请选择地级材料',
      )
      if (mats.length === 1) check(C[p.gear[mats[0]].n].domain === C[n].domain, '单件精锻需要同神域材料')
      pay(p, (mats.length === 1 ? 5 : 3) - smith - p.discount)
      for (const i of mats.sort((a, b) => b - a)) returnGear(g, p.gear.splice(i, 1)[0])
    }
    g.stock[n]--
    p.discount = 0
    p.gear.push(gear(n))
    return
  }
  if (type === 'expand') {
    check(!has(p, 57), '衔尾蛇传送带将结界上限锁定为 5 席')
    check(p.expanded < 2, '已经扩建两席')
    pay(p, 0, 5)
    p.expanded++
    p.capacity++
    return
  }
  if (type === 'blood') {
    check(has(p, 50))
    p.bloodPay = !p.bloodPay
    return
  }
  if (type === 'donate') {
    check(g.round === 6 && !p.donated)
    if (a.focus) check(p.focus < 2, '神域聚焦次数已用完')
    pay(p, 6)
    p.donated = true
    if (a.focus) p.freeFocus = true
    else p.grace += 2
    return
  }
  if (type === 'vault' || type === 'summon') {
    check(
      odds[g.round - 1].spVaultUnlocked && !p.summon && spCount(p) < 2,
      '第 3 轮解锁初态普罗透斯，每轮限请 1 张，最多持有 2 张 SP',
    )
    if (type === 'vault') {
      if (!p.vault?.some((k) => g.reserve[k] > 0)) p.vault = spOptions(g, p).slice(0, 3)
      check(p.vault.length, '秘库已空')
      return
    }
    const discount = Number(!!slot?.sp)
    check((slot?.sp || p.vault)?.includes(n) && g.reserve[n] > 0 && !p.deck.includes(n), '该 SP 已被取走')
    maxDeck(p)
    if (a.pure) pay(p, 0, 8 - discount)
    else pay(p, 4, 5 - discount)
    p.summon = true
    g.reserve[n]--
    p.deck.push(n)
    p.vault = []
    if (discount) p.shop[i] = null
    return
  }
  // A player can spend their last coin before reaching the minimum. Loan
  // common cards for this round only. No sale, permanent gain or random rare.
  if (type === 'borrow') {
    const missing = minimum(g.round) - deckSize(p)
    check(missing > 0)
    p.loans = range(missing).map((j) => j % 4)
    p.ready = true
    return
  }
  throw Error('操作无效')
}

export function botPrepare(g, p) {
  while (p.reward?.length) market(g, p, { type: 'reward', n: pick(p.reward) })
  if (p.stage === 'draft') market(g, p, { type: 'draft', i: pick(p.options) })
  while (p.reward?.length) market(g, p, { type: 'reward', n: pick(p.reward) })
  if (p.stage === 'pack') {
    p.revealed = range(6)
    market(g, p, { type: 'pack', i: pick([0, 1, 2]), r: pick([3, 4, 5]) })
  }
  while (p.deck.length > 22) {
    const i = p.deck.findIndex((n) => C[n].sellRefundGold != null)
    if (i === -1) break
    market(g, p, { type: 'sell', i, n: p.deck[i] })
  }
  if (!p.patience) {
    for (let k = 0; k < 4; k++) {
      const options = range(5).filter((i) => {
        const n = p.shop[i]?.n
        return n != null && price(p, n) <= p.gold && canOwn(p, n)
      })
      const need = deckSize(p) < minimum(g.round)
      if (options.length && deckSize(p) < 20) {
        const i = options.sort((a, b) => (need ? 1 : -1) * (price(p, p.shop[a].n) - price(p, p.shop[b].n)))[0]
        market(g, p, { type: 'buy', i, n: p.shop[i].n })
      } else if (need && (p.temp || p.tickets || p.gold >= rerollCost + 1)) market(g, p, { type: 'refresh' })
      else break
    }
  }
  if (deckSize(p) < minimum(g.round) && p.gear.length) p.gear[0].spirit = true
  const item = pick(earth.filter((n) => g.stock[n] > 0))
  if (item && p.gold >= 4 && p.gear.length < 4) market(g, p, { type: 'forge', n: item })
  if (deckSize(p) < minimum(g.round)) market(g, p, { type: 'borrow' })
  p.ready = true
}
export function privateMarket(p, g) {
  // Revealing the vault doesn't reserve a copy. Another player can take
  // the last one while this dialog is open.
  const remaining = (list) => list.filter((n) => g.reserve[n] > 0 && !p.deck.includes(n))
  const data = {
    ...p,
    shop: p.shop.map((s) => {
      if (s?.sp) return { sp: remaining(s.sp) }
      return s?.n != null ? { ...s, price: price(p, s.n), capped: !canOwn(p, s.n) } : s
    }),
  }
  if (p.vault) data.vault = remaining(p.vault)
  if (p.stage === 'market') {
    const sub = bloodDiscount(p, rerollCost)
    data.refreshCost = { gold: rerollCost - sub, grace: 2 * sub }
  }
  delete data.seen
  if (p.pack) data.pack = p.pack.map((n, i) => (p.revealed.includes(i) ? n : null))
  return data
}
