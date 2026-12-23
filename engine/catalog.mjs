import { readFileSync } from 'node:fs'
import { quickDecks } from './quick.mjs'
const load = (name) =>
  JSON.parse(readFileSync(new URL('../design/athens_' + name + '.json', import.meta.url), 'utf8'))
export const shop = load('shop_pool'),
  tournament = load('tournament_rules')
const base = load('cards'),
  oracle = load('hextech')
export const heroes = load('players').players,
  hex = oracle.augments,
  tiers = oracle.rules.recommendedTierCombinations
// The shop inventory also lists four contract relics described only on player sheets.
// Card numbers follow the current inventory. Artwork IDs stay stable across editions.
const relicArt = {
  雅典娜的猫头鹰: 100,
  '神佑·胜利女神矛': 101,
  冥王隐身盔: 102,
  雷霆碎片: 103,
  宙斯雷霆矛: 104,
  星穹雷刃: 105,
  海神螺号: 106,
  波塞冬三叉戟: 107,
  海皇鳞铠: 108,
  圣火余烬: 109,
  赫菲斯托斯锻炉: 110,
  日神战车: 111,
  丰饶之枝: 112,
  丰饶之角: 113,
  金羊毛: 114,
  泰坦岩心: 115,
  美杜莎之首: 116,
  埃癸斯神盾: 117,
  命运纺锤: 118,
  斯巴达血盾: 119,
  黄金天平: 120,
  锻造神锤: 121,
  阿尔戈战桨: 128,
  奥林匹斯神酒: 129,
  冥河渡币: 130,
  阿喀琉斯神铠: 131,
  冥界红石榴: 132,
}
export const cards = base.characters.map((c, i) => {
  const item = shop.characterPoolInventory[i]
  if (c.id !== item.cardId) throw Error('角色表顺序发生变化 ' + c.id)
  return { ...item, ...c, n: i, art: i }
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
    art: relicArt[item.name],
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
export const barrierSlots = shop.gameFlowAndEconomy.barrierSlots
export const maxLeagueDeckSize = shop.gameFlowAndEconomy.maxLeagueDeckSize
export const oracleLimits = { loopSize: 16, embers: 1, bloodline: 4, bloodBonus: 2 }
export const catalog = {
  oracleLimits,
  version: base.meta.version,
  build: base.meta.version,
  barrierSlots,
  maxLeagueDeckSize,
  winVP: tournament.subRoundRewards.victoryPointsBySubRound.map((r) => r.winVP),
  playoffGold: tournament.matchmakingSystem.sixPlayerSchedule.phaseD_Top4Playoffs.finalBuildStipendGold,
  highlights: tournament.grandRoundRewards.grandRoundHighlightAward.rotationPool,
  customTrial: true,
  cards,
  heroes,
  quickDecks: quickDecks.map((build) => ({ ...build, barrierSlots })),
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
export const has = (p, n) => p.hex.includes(n)
export const earth = cards.filter((c) => c.grade === '地').map((c) => c.n),
  heaven = cards.filter((c) => c.grade === '天').map((c) => c.n)
export const isTalos = (n) => n === 94
export const high = (n) => ['SSR', 'SP'].includes(cards[n].rarity)
