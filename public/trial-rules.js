// Shared by the editor and server. In a custom list the contract relic is
// explicit so it, too, can start in the deck instead of the hand.
export const trialGearLimit = (hex) =>
  3 + Number(hex.includes(42)) + Number(hex.includes(67) || hex.includes(68)) + 2 * Number(hex.includes(69))

export function trialError(c, d) {
  if (!d || !Number.isInteger(d.hero) || !c.heroes[d.hero]) return '请选择契约者'
  if (typeof d.name !== 'string' || !d.name.trim() || d.name.length > 24) return '请输入 1 至 24 个字的牌组名'
  const { deck, hand, spirits, hex } = d
  if (![deck, hand, spirits, hex].every((a) => Array.isArray(a) && a.every(Number.isInteger)))
    return '牌组格式有误'
  if (!deck.length || deck.length > 22) return '请加入 1 至 22 张角色牌'
  if (hex.length > 3 || new Set(hex).size !== hex.length || hex.some((n) => !c.hex[n]))
    return '最多选择 3 枚不同的海克斯'
  for (const n of hex) {
    const conflict = hex.find((i) => c.hex[n].exclusiveWith.includes(c.hex[i].id))
    if (conflict != null) return c.hex[n].name + ' 与 ' + c.hex[conflict].name + ' 互斥'
  }
  for (const n of new Set(deck)) {
    const card = c.cards[n]
    if (card?.cardType !== '角色') return '角色牌库中含有无效卡牌'
    if (deck.filter((i) => i === n).length > card.perPlayerMax)
      return card.name + ' 最多 ' + card.perPlayerMax + ' 张'
  }
  if (deck.filter((n) => n >= 91 && n <= 94).length > 1) return '塔罗斯的不同形态合计限 1 张'
  if (deck.includes(96) && deck.includes(97)) return '普罗透斯的不同形态合计限 1 张'
  const sp = hex.includes(73) ? 3 : 2
  if (deck.filter((n) => c.cards[n].rarity === 'SP').length > sp) return 'SP 角色最多 ' + sp + ' 张'
  const gear = hand.concat(spirits)
  if (gear.some((n) => !c.cards[n]?.spirit) || new Set(gear).size !== gear.length) return '神器无效或重复'
  const own = gear.filter((n) => c.cards[n].grade === '专属')
  if (own.length !== 1 || (own[0] !== c.heroes[d.hero].relic && !(d.hero === 0 && own[0] === 101)))
    return '请携带本契约者的专属神器'
  const limit = trialGearLimit(hex)
  if (gear.length > limit + 1) return '非专属神器最多 ' + limit + ' 件，手牌和器灵合计'
  return ''
}

export function trialBuild(c, d) {
  const { hero, deck, hex } = d
  const base = c.quickDecks[hero]
  // This is a finished battle loadout. Draft bonuses are not awarded again.
  return {
    name: d.name.trim(),
    hero,
    deck: deck.slice(),
    hex: hex.slice(),
    hand: d.hand.slice(),
    spirits: d.spirits.slice(),
    gold: base.gold,
    barrierSlots: hex.includes(60)
      ? 5
      : base.barrierSlots + Number(hex.includes(52)) + 2 * Number(hex.includes(61)),
  }
}
