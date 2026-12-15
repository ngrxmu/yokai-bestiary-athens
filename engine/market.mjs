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
export const deckSize = (p) => p.deck.length + p.gear.filter((x) => x.spirit).length
const spCount = (p) => p.deck.filter((n) => C[n].rarity === 'SP').length
const gear = (n) => ({ n, spirit: false })
const price = (p, n) => (p.freeBuy ? 0 : has(p, 52) && !p.half && C[n].rarity === 'SSR' ? 3 : C[n].buyCostGold)
const maxDeck = (p) => check(p.deck.length < 22, '角色牌库已满，请先出售卡牌')
const available = (g, p, n) => g.stock[n] > 0 && (!isTalos(n) || !p.deck.some(isTalos))
function pay(p, gold, grace = 0) {
  const sub = p.bloodPay ? Math.min(3 - p.blood, gold, Math.floor((p.grace - grace) / 2)) : 0
  check(p.grace >= grace, '神恩不足')
  check(p.gold >= gold - sub, '金币不足')
  p.gold -= gold - sub
  p.grace -= grace + 2 * sub
  p.blood += sub
}
function draw(g, p, rank, domain = '', skip = []) {
  const target = ranks.indexOf(rank)
  const order = [...ranks.keys()].sort((a, b) => Math.abs(a - target) - Math.abs(b - target))
  for (const f of [true, false]) {
    for (const i of order) {
      const pool = C.filter(
        (c) =>
          c.rarity === ranks[i] &&
          available(g, p, c.n) &&
          (!domain || c.category === domain) &&
          (!f || !skip.includes(c.n)),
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
  return shuffle([95, 96, 97, 98, 99].filter((n) => g.reserve[n] && !p.deck.includes(n)))
}
export function refreshShop(g, p, domain = '') {
  const old = p.shop
    .filter((x) => x && !x.lock)
    .map((s) => s.n)
    .filter((n) => n != null)
  const oddsMap = odds[g.round - 1].digitalRarityOddsPct
  const pity = p.miss >= 2 && g.round >= 3
  let focus = domain ? 2 : 0
  const free = range(5).filter((i) => !p.shop[i]?.lock)
  for (const i of free) {
    let roll = Math.random() * 100
    let rarity = ranks.find((r) => (roll -= oddsMap[r]) < 0)
    if (!rarity && i === 4 && !focus && !p.summon && spCount(p) < 2) {
      const sp = spOptions(g, p).slice(0, 2)
      if (sp.length) {
        p.shop[i] = { sp }
        continue
      }
    }
    if (!rarity || (pity && i === free.at(-1))) rarity = 'SSR'
    const n = draw(g, p, rarity, focus > 0 ? domain : '', old)
    p.shop[i] = { n }
    focus--
  }
  for (const n of old) g.stock[n]++
  p.miss = g.round < 3 || p.shop.some((s) => s.sp || high(s.n)) ? 0 : p.miss + 1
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
function addRelic(g, p, pool) {
  const n = pick(pool.filter((n) => g.stock[n] > 0)) ?? pick(pool)
  if (g.stock[n] > 0) g.stock[n]--
  p.gear.push(gear(n))
}
function oracle(g, p, i) {
  check(p.options.includes(i))
  p.hex.push(i)
  p.options = []
  const grant = {
    0: 4,
    1: 6,
    2: 3,
    3: 2,
    4: 2,
    21: 1,
    24: 6,
    27: 3,
    34: 2,
    35: 2,
    48: 2,
    52: 4,
    59: 3,
    62: 6,
    63: 10,
    64: 3,
    65: 3,
  }
  p.gold += grant[i] ?? (i >= 11 && i <= 16 ? 2 : 0)
  p.grace += i === 28 ? 3 : i === 50 ? 6 : 0
  if (i === 1) p.patience = true
  if (i === 3) p.tickets += 5
  if (i === 17 || i === 59) p.reward = shuffle(i === 17 ? earth : heaven).slice(0, 3)
  if (i === 23) {
    const d = 1 + Math.floor(Math.random() * 6)
    p.gold += d <= 2 ? 2 : d <= 4 ? 3 : 5
    p.grace += Number(d <= 4)
    p.bet = d <= 2 ? 0 : d <= 4 ? 1 : 2
    p.notice = '海盗赌约掷出 ' + d + ' 点'
  }
  if (i === 25) p.destroy = 2
  for (const n of { 37: [62], 38: [8], 39: [60, 61], 40: [26, 27], 65: [99] }[i] || []) {
    if (g.stock[n]) g.stock[n]--
    else if (g.reserve[n]) g.reserve[n]--
    else if (n === 99) {
      p.gold += 5
      continue
    } else {
      p.deck.push(draw(g, p, C[n].rarity))
      continue
    }
    p.deck.push(n)
  }
  if ([42, 49, 54, 59].includes(i)) addRelic(g, p, earth)
  if ([54, 65].includes(i)) addRelic(g, p, heaven)
  if (i === 44 || i === 53) p.capacity += i === 44 ? 1 : 2
  if ([52, 62, 55, 56].includes(i))
    p.deck.push(draw(g, p, i === 55 ? 'SR' : 'SSR', i === 55 ? '冥府' : i === 56 ? '神明' : ''))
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
    for (const i of range(5)) p.pack.push(draw(g, p, i === 4 ? 'N' : 'R', '', p.pack.includes(91) ? [91] : []))
  } else open(g, p)
}
function open(g, p) {
  p.stage = 'market'
  refreshShop(g, p)
  p.shop.forEach((x) => (x.lock = false))
}
export function prepare(g, p, rank) {
  p.ready = false
  p.notice = ''
  p.mid = false
  if (p.hero === 0 && p.wins >= 2) {
    const owl = p.gear.find((x) => x.n === 100)
    if (owl) owl.n = 101
  }
  if (g.sub === 2) {
    p.stage = 'market'
    return
  }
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
    changed: false,
    reforged: false,
    blood: 0,
    bloodPay: false,
    freeBuy: p.patience || false,
    patience: false,
    seen: [],
    options: [],
    destroy: 0,
    harpy: false,
    swapFree: false,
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
  if (p.reward?.length) {
    check(type === 'reward' && p.reward.includes(n), '请先领取神器')
    if (g.stock[n]) g.stock[n]--
    p.gear.push(gear(n))
    p.reward = []
    return
  }
  if (p.stage === 'pack') {
    if (type === 'unseal') {
      check(Number.isInteger(i) && i >= 0 && i <= 4 && !p.revealed.includes(i))
      p.revealed.push(i)
      return
    }
    check(
      type === 'pack' && Number.isInteger(i) && i >= 0 && i < 4 && p.revealed.length === 5,
      '请先逐张翻开启程包',
    )
    g.stock[p.pack[i]]++
    p.deck.push(...p.pack.slice(0, 4).filter((_, j) => j !== i))
    if (a.refund) {
      g.stock[p.pack[4]]++
      p.gold++
    } else p.deck.push(p.pack[4])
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
      check(deckSize(p) >= minimum(g.round) && deckSize(p) <= 22, '当前牌库需有 ' + minimum(g.round) + '~22 张牌')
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
    check(!p.mid, '中场只能刷新一次')
    const before = p.gold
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
    else pay(p, 2)
    if (has(p, 62) && before > p.gold && Math.random() < 0.5) {
      p.gold = before
      p.notice = '双倍神谕 · 已返还刷新金币'
    }
    refreshShop(g, p, a.domain)
    if (g.sub === 2) p.mid = true
    return
  }
  if (type === 'buy') {
    check(!p.patience, '雅典娜的隐忍 · 本轮不能买牌')
    check(slot && slot.n === n && Number.isInteger(n), '该商品已售出')
    maxDeck(p)
    check(!isTalos(n) || !p.deck.some(isTalos), '塔罗斯只能拥有一张')
    pay(p, price(p, n))
    p.freeBuy = false
    if (C[n].rarity === 'SSR') p.half = true
    if (n === 19) p.harpy = true
    p.deck.push(n)
    p.shop[i] = null
    return
  }
  if (type === 'sell' || type === 'destroy') {
    check(validDeck && p.deck[i] === n)
    if (type === 'destroy') {
      if (p.harpy && n !== 19) {
        p.harpy = false
        p.gold++
      } else {
        check(p.destroy > 0)
        p.destroy--
        p.gold += 2
      }
    } else {
      check(C[n].sellRefundGold !== null, '已晋升的塔罗斯不可售出')
      p.gold += C[n].sellRefundGold
      if (n >= 95 || (n >= 4 && n < 8 && g.reserve[n] < (g.players.length < 6 ? 3 : C[n].reserveCopies)))
        g.reserve[n]++
      else g.stock[n]++
    }
    p.deck.splice(i, 1)
    return
  }
  if (type === 'change') {
    check(validDeck && has(p, 22) && !p.changed && ['R', 'SR'].includes(C[p.deck[i]].rarity))
    const old = p.deck[i],
      rarity = ranks[ranks.indexOf(C[old].rarity) + Number(Math.random() < 0.35)]
    p.deck[i] = draw(g, p, rarity, '', [old])
    g.stock[old]++
    p.changed = true
    p.gold++
    return
  }
  if (type === 'upgrade') {
    check(validDeck && n === p.deck[i])
    if (n < 4) {
      pay(p, [4, 34, 64].some((i) => has(p, i)) ? 0 : 1)
      if (g.reserve[n + 4]) g.reserve[n + 4]--
      else {
        check(g.stock[n + 4] > 0, '进化库存已空')
        g.stock[n + 4]--
      }
      p.deck[i] += 4
      g.stock[n]++
    } else {
      check(isTalos(n) && n < 94 && g.reserve[n + 1] > 0)
      if (n === 91) pay(p, 8)
      if (n === 92) check(p.wins >= 3, '需要累计 3 胜')
      if (n === 93)
        check(
          p.capacity - heroes[p.hero].startingResources.barrierSlots >= 2 && spCount(p) < 2,
          '需拓展两席并留有 SP 名额',
        )
      g.reserve[n + 1]--
      p.deck[i]++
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
      g.stock[n]++
      p.gear.splice(i, 1)
    } else {
      check(has(p, 49) && !p.reforged && C[n].grade !== '专属')
      const k = pick(
        (earth.includes(n) ? earth : heaven).filter(
          (x) => x !== n && g.stock[x] > 0 && !p.gear.some((o) => o.n === x),
        ),
      )
      check(k, '没有同级库存')
      g.stock[n]++
      g.stock[k]--
      item.n = k
      p.reforged = true
    }
    return
  }
  if (type === 'forge') {
    check((earth.includes(n) || heaven.includes(n)) && g.stock[n] > 0, '库存已耗尽')
    if (earth.includes(n)) pay(p, 4 - smith - p.discount)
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
      for (const i of mats.sort((a, b) => b - a)) g.stock[p.gear.splice(i, 1)[0].n]++
    }
    g.stock[n]--
    p.discount = 0
    p.gear.push(gear(n))
    return
  }
  if (type === 'expand') {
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
    pay(p, 6)
    p.donated = true
    if (a.focus) p.freeFocus = true
    else p.grace += 2
    return
  }
  if (type === 'vault' || type === 'summon') {
    check(g.round >= 4 && !p.summon && spCount(p) < 2, '第 4 轮解锁，每轮限请 1 张，最多持有 2 张 SP')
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
  if (p.stage === 'draft') market(g, p, { type: 'draft', i: pick(p.options) })
  if (p.reward?.length) market(g, p, { type: 'reward', n: pick(p.reward) })
  if (p.stage === 'pack') {
    p.revealed = range(5)
    market(g, p, { type: 'pack', i: Math.floor(Math.random() * 4) })
  }
  while (deckSize(p) > 22) {
    const item = p.gear.find((x) => x.spirit)
    if (item) item.spirit = false
    else {
      const i = p.deck.findIndex((n) => C[n].sellRefundGold != null)
      if (i === -1) break
      market(g, p, { type: 'sell', i, n: p.deck[i] })
    }
  }
  if (!p.patience) {
    for (let k = 0; k < 4; k++) {
      const options = range(5).filter((i) => {
        const n = p.shop[i]?.n
        return n != null && price(p, n) <= p.gold && (!isTalos(n) || !p.deck.some(isTalos))
      })
      const need = deckSize(p) < minimum(g.round)
      if (options.length && deckSize(p) < 20) {
        const i = options.sort((a, b) => (need ? 1 : -1) * (price(p, p.shop[a].n) - price(p, p.shop[b].n)))[0]
        market(g, p, { type: 'buy', i, n: p.shop[i].n })
      } else if (need && !p.mid && p.gold >= 4) market(g, p, { type: 'refresh' })
      else break
    }
  }
  if (deckSize(p) < minimum(g.round) && p.gear.length) p.gear[0].spirit = true
  const item = pick(earth.filter((n) => g.stock[n] > 0))
  if (item && p.gold >= 4 && p.gear.length < 4) market(g, p, { type: 'forge', n: item })
  if (deckSize(p) < minimum(g.round)) market(g, p, { type: 'borrow' })
  p.ready = true
}
export function privateMarket(p) {
  const data = { ...p, shop: p.shop.map((s) => (s?.n != null ? { ...s, price: price(p, s.n) } : s)) }
  delete data.seen
  if (p.pack) data.pack = p.pack.map((n, i) => (p.revealed.includes(i) ? n : null))
  return data
}
