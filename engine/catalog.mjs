import { readFileSync } from 'node:fs'
import { quickDecks, quickExpansion } from './quick.mjs'
const load = (name) =>
  JSON.parse(readFileSync(new URL('../design/athens_' + name + '.json', import.meta.url), 'utf8'))
export const shop = load('shop_pool'),
  tournament = load('tournament_rules')
const base = load('cards'),
  oracle = load('hextech')
export const heroes = load('players').players,
  hex = oracle.augments,
  tiers = oracle.rules.recommendedTierCombinations
// The v2.2.0 shop inventory also lists four contract relics described only on player sheets.
// The index into this catalog is the sprite number as well as the compact wire ID.
export const cards = base.characters.map((c, i) => {
  const item = shop.characterPoolInventory[i]
  if (c.id !== item.cardId) throw Error('角色表顺序发生变化 ' + c.id)
  return { ...item, ...c, n: i }
})
for (const item of shop.artifactPoolInventory) {
  const relic =
    base.artifacts.find((c) => c.id === item.artifactId) ??
    heroes.find((p) => p.exclusiveArtifact.name === item.name)?.exclusiveArtifact
  if (!relic) throw Error('缺少神器 ' + item.name)
  cards.push({
    ...item,
    ...relic,
    n: cards.length,
    id: item.artifactId,
    attack: relic.spirit.attack,
    defense: relic.spirit.defense,
    category: item.domain,
    rarity: item.grade,
  })
}
heroes.forEach((h, i) => {
  h.art = 122 + i
  h.relic = cards.find((c) => c.name === h.exclusiveArtifact.name).n
})
export const odds = shop.dCardMechanics.roundShopOdds
export const catalog = {
  cards,
  heroes,
  quickDecks: quickDecks.map((build, i) => ({
    ...build,
    barrierSlots: heroes[i].startingResources.barrierSlots + quickExpansion,
  })),
  hex,
  odds,
  domains: base.domains,
  rules: base.rules,
  titles: tournament.rankingSystem.finalTitles,
}
export const range = (n) => Array.from({ length: n }, (_, i) => i)
export const pick = (a) => a[Math.floor(Math.random() * a.length)]
export function shuffle(values, random = Math.random) {
  const a = values.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
export function check(ok, msg = '当前无法执行此操作') {
  if (!ok) throw new Error(msg)
}
export const minimum = (r) => shop.gameFlowAndEconomy.deckSizeLimitsByRound[r - 1].minDeckCards
export const has = (p, n) => p.hex.includes(n)
export const earth = cards.filter((c) => c.grade === '地').map((c) => c.n),
  heaven = cards.filter((c) => c.grade === '天').map((c) => c.n)
export const isTalos = (n) => n >= 91 && n <= 94
export const high = (n) => ['SSR', 'SP'].includes(cards[n].rarity)
export const elite = (n) => high(n) || cards[n].rarity === 'SR'
