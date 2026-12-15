// One finished build per contractor, indexed like catalog.heroes. The first
// three cards are the artwork for the preview. The duel shuffles the full deck.
export const quickDecks = [
  {
    name: '神王雷霆',
    tip: '让雷霆角色带着穿透攻擂。哈迪斯或波塞冬离场后，宙斯登场能借用兄弟的神权。',
    deck: [23, 35, 90, 94, 22, 24, 21, 20, 18, 74, 17, 14],
    hex: [5, 35, 66],
    hand: [105, 104],
    spirits: [108],
    gold: 10,
    grace: 10,
  },
  {
    name: '深海逆流',
    tip: '开场把强牌沉底蓄力，再用逆流拉回。普罗透斯拟态克洛诺斯，可以连续发动两次登场技。',
    deck: [97, 80, 33, 35, 42, 66, 32, 31, 30, 29, 28, 25],
    hex: [20, 30, 52],
    hand: [113, 106],
    spirits: [107],
    gold: 8,
    grace: 6,
  },
  {
    name: '冥界四季',
    tip: '让冥府角色结伴渡河，给下一棒挂接力。用得墨忒耳和珀耳塞福涅复活退场角色，反复攻擂。',
    deck: [90, 89, 57, 99, 88, 87, 86, 85, 84, 83, 82, 81],
    hex: [19, 32, 55],
    hand: [104, 110],
    spirits: [114],
    gold: 8,
    grace: 8,
  },
  {
    name: '戈耳工石阵',
    tip: '满层战意开局，矛阵穿透，盾阵接力。让美杜莎沉默攻方，等她离场后用天马打出穿透。',
    deck: [68, 18, 10, 98, 74, 66, 63, 65, 64, 60, 61, 58],
    hex: [7, 39, 62],
    hand: [116, 108],
    spirits: [105],
    gold: 8,
    grace: 6,
    will: 4,
  },
  {
    name: '点金王庭',
    tip: '保留金币，让迈达斯和普路托斯把财富变成攻防。等强力角色离场，再用契约效仿它的技能。',
    deck: [95, 75, 78, 77, 79, 24, 20, 17, 15, 72, 11, 9],
    hex: [0, 27, 63],
    hand: [104, 114],
    spirits: [105],
    gold: 16,
    grace: 6,
  },
  {
    name: '日月锻炉',
    tip: '用烈焰和自然角色点亮日月双生子。让器灵归手后再装备，阿波罗攻擂成功还能烧掉对方牌顶。',
    deck: [45, 55, 44, 96, 56, 41, 43, 42, 40, 36, 47],
    hex: [18, 51, 60],
    hand: [110, 106],
    spirits: [111, 109],
    gold: 8,
    grace: 6,
  },
]

export const quickExpansion = 2

export function equipQuickDeck(p) {
  const build = quickDecks[p.hero]
  p.quick = true
  p.deck = build.deck.slice()
  p.hex = build.hex.slice()
  p.gold = build.gold
  p.grace = build.grace
  p.expanded = quickExpansion
  p.capacity += p.expanded
  p.will = build.will
  // Keep the contractor's personal relic in hand.
  for (const n of build.hand) p.gear.push({ n, spirit: false })
  for (const n of build.spirits) p.gear.push({ n, spirit: true })
}
