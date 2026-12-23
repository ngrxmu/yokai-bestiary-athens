import { canStack, clearance, chargeSources, chargeUsers } from './formation.js'

export const deckSize = (p) => p.deck.length + p.gear.filter((x) => x.spirit).length

export function seatWarning({ slots, limit }) {
  if (slots > limit) return '已超限'
  if (slots === limit) return '新开一席即败'
  return slots === limit - 1 ? '余 1 席' : ''
}

function compatible(c, p, n, k) {
  if (canStack(k, n, p.hex)) return true
  const low = (i) => ['N', 'R'].includes(c.cards[i].rarity)
  return p.hex.includes(61) && low(n) && low(k) && c.cards[k].category === c.cards[n].category
}

export function stackPairs(c, p) {
  const names = [...new Set(p.deck)]
  return names.flatMap((n, i) =>
    names.slice(i + 1).filter((k) => compatible(c, p, n, k)).map((k) => [n, k]),
  )
}

export function shopNote(c, p, n) {
  const copies = p.deck.filter((k) => k === n).length
  if (copies) return '已有 ' + copies + ' 张'
  if (p.deck.some((k) => compatible(c, p, n, k))) return '可共席'
  if (clearance.includes(n)) return '可腾席'
  if (chargeSources.includes(n)) return '积雷荷'
  if (chargeUsers.includes(n)) return '耗雷荷'
  return ''
}

export function oracleNote(c, p, i) {
  const roles = p.deck.map((n) => c.cards[n])
  const size = deckSize(p)
  if (i === 64) {
    const high = roles.filter((k) => ['SSR', 'SP'].includes(k.rarity))
    if (!high.length) return '当前满足条件，继续保留低阶阵容'
    if (high.some((k) => k.sellRefundGold == null)) return '塔罗斯不可出售，本局无法激活低阶加成'
    const refund = high.reduce((sum, k) => sum + k.sellRefundGold, 0)
    const gear = high.some((k) => k.n === 44) &&
      p.gear.filter((x) => c.cards[x.n].grade !== '专属').length >= p.gearLimit
    if (gear && p.gear.filter((x) => c.cards[x.n].grade === '天').length >= p.gearLimit)
      return '天级神器已占满上限，卖出火神会超限，暂时无法激活低阶加成'
    return high.length + ' 张 SSR / SP 阻止生效，回收共 ' + refund + ' 金' +
      (gear ? '。卖出火神会降低神器上限' : '')
  }
  if (i === 27) {
    const extra = size - c.oracleLimits.loopSize
    const hand = Math.min(size - roles.length, extra)
    const advice = hand > 0 ? '，可先把 ' + hand + ' 件器灵转为手牌' : ''
    return '当前出战 ' + size + ' 张，' + (extra > 0 ? '还需精简 ' + extra + ' 张' + advice : '符合空库救场条件')
  }
  if (i === 39) return '已有 ' + new Set(p.deck.filter((n) => ['N', 'R'].includes(c.cards[n].rarity) &&
    p.deck.filter((k) => k === n).length >= 3)).size + ' 种低阶角色达标'
  if (i === 71 || i === 70) return '当前持有 ' + roles.filter((k) => k.rarity === 'SSR').length + ' 张 SSR'
  if (i === 63) return '本局已铸造 ' + p.forged + ' 件天级神器'
  if ([42, 69].includes(i)) return '当前有 ' + (size - roles.length) + ' 件器灵，可在「我的神器」切换'
  if (i === 62) return '保留 20 金即可获得最高加成'
  return ''
}

export function rosterSummary(p) {
  const count = (ids) => p.deck.filter((n) => ids.includes(n)).length
  const names = new Set(p.deck).size
  return {
    names, duplicates: p.deck.length - names,
    clearing: count(clearance), producing: count(chargeSources), using: count(chargeUsers),
  }
}

// Keep original indices even when grouped. A management action must operate on
// the clicked physical copy (including a cloned or gifted card).
export function rosterOrder(c, p, grouped) {
  const rows = p.deck.map((n, i) => ({ n, i }))
  if (!grouped) return rows
  return rows.sort((a, b) => c.cards[a.n].category.localeCompare(c.cards[b.n].category, 'zh') || a.n - b.n)
}

export function leagueComparison(c, build) {
  const extra = build.deck.length + build.spirits.length - c.maxLeagueDeckSize
  const tiers = new Set(build.hex.map((i) => c.hex[i].tier))
  return [
    extra > 0 ? '超出联赛上限 ' + extra + ' 张' : '符合联赛张数上限',
    tiers.size < build.hex.length ? '联赛神谕不可同阶' : '联赛每阶一枚',
    '试炼牌组不能导入联赛',
  ].join(' · ')
}

export function automaticChoice(pr, auto, skipSwap) {
  if (!pr?.options) return
  if (skipSwap && pr.kind === 'target' && pr.label.startsWith('方阵换防') &&
    pr.options.length === pr.cards.length + 1 && pr.options.at(-1) === '跳过') return pr.cards.length
  if (auto && ['flip', 'stand', 'attack', 'roll'].includes(pr.kind) &&
      pr.options.length === 1 && pr.options[0] !== '确认无牌可翻') return 0
}
