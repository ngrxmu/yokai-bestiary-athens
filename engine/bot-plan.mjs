import { cards, has, high, maxLeagueDeckSize, oracleLimits } from './catalog.mjs'
import { canStack, clearance, chargeSources, chargeUsers } from '../public/formation.js'

// Seats are shuffled independently of the contract. A plan is a soft target,
// not a new rule. An oracle can change it halfway through a league.
const plans = [
  { style: 'stack', size: 23 },
  { style: 'compact', size: 16 },
  { style: 'spirit', size: 21 },
  { style: 'stack', size: 25 },
  { style: 'compact', size: 18 },
  { style: 'spirit', size: 20 },
]
export const startingPlan = (g, p) => plans[g.seats?.indexOf(p.id)] || plans[0]

export function buildPlan(g, p) {
  const { style, size } = startingPlan(g, p)
  const spirit = style === 'spirit' || p.hex.some((i) => [21, 42, 69].includes(i))
  const stack = style === 'stack' || p.hex.some((i) => [18, 39, 61, 64].includes(i))
  // Use the final stipend to add reserves against long playoff decks.
  // Keep the short-deck rescue available if the player took it.
  const target = g.playoff && style === 'compact' ? (size === 16 ? 20 : 21) : size
  const limit = Math.min(maxLeagueDeckSize, has(p, 27) ? oracleLimits.loopSize : target)
  return { spirit, stack, limit, democracy: has(p, 64) && !p.deck.some(high) }
}

const bonuses = [
  [[0, 31, 53], '雷霆'], [[1, 28, 32, 54], '海洋'], [[2, 49, 55], '烈焰'],
  [[3, 25, 56], '自然'], [[4, 30, 37, 57], '大地'], [[6, 59], '神明'],
  [[7, 58], '冥府'], [[5, 38], '凡人'],
]
const partners = [
  [chargeSources, chargeUsers],
  [[28, 30, 35, 69, 71], [27, 33, 34]],
  [[36, 37, 45], [41, 42, 44]],
  [[47, 89], [48, 52, 57, 90]],
  [[50, 81, 86, 87], [48, 51, 82, 84]],
  [[58], [63, 65, 66, 67, 68]],
]

// Score the added copy against the other cards. Removing one uses the same
// valuation, so a low-tier piece can survive a shop offering a shinier card.
export function cardValue(p, plan, n, held = false) {
  const c = cards[n]
  const owned = p.deck.filter((k) => k === n).length - Number(held)
  const basic = ['N', 'R'].includes(c.rarity)
  let value = c.attack + c.defense + (clearance.includes(n) ? 2 : 0)
  if (owned) value += plan.stack ? 4 : 2
  else if (p.deck.some((k) => k !== n && canStack(n, k, p.hex))) value += 2
  if (basic && plan.democracy) value += 7
  if (basic && owned >= 2 && has(p, 39)) value += 4
  if (c.rarity === 'SSR' && p.hex.some((i) => [44, 45, 70, 71].includes(i))) value += 3
  if (bonuses.some(([ids, domain]) => c.category === domain && ids.some((i) => has(p, i)))) value += 2
  if (plan.spirit && [36, 37, 39, 41, 44, 45].includes(n)) value += 2
  for (const [a, b] of partners) {
    const other = a.includes(n) ? b : b.includes(n) ? a : null
    if (other && p.deck.some((k) => other.includes(k))) value += 3
  }
  return value
}

export function preferredCard(p, plan, choices) {
  return choices.reduce((best, n) => cardValue(p, plan, n) > cardValue(p, plan, best) ? n : best)
}

export function oracleFit(p, plan, i) {
  if (i === 64 && p.deck.some((n) => high(n) && cards[n].sellRefundGold == null)) return -1
  if (i === 27 && plan.stack && p.deck.length > 16) return -1
  if (plan.spirit && [21, 42, 69].includes(i)) return 2
  if (plan.stack && [18, 19, 39, 61].includes(i)) return 2
  if (i === 27 && plan.limit <= 16) return 2
  if (i === 64 && p.deck.filter((n) => ['N', 'R'].includes(cards[n].rarity)).length >= 6) return 2
  const domain = bonuses.find(([ids]) => ids.includes(i))?.[1]
  if (domain && p.deck.filter((n) => cards[n].category === domain).length >= 3) return 2
  return 1
}
