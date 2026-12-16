// One finished build per contractor, indexed like catalog.heroes. The first
// three cards are the artwork for the preview. The duel shuffles the full deck.
export const quickDecks = [
  {
    name: '神王雷霆',
    tip: '叠放雷鸟雏鹰，用金币变动强化场上角色。宙斯的天雷可以连续击破守擂者。',
    deck: [23, 35, 90, 94, 22, 24, 21, 20, 18, 14, 17, 14],
    hex: [11, 35, 52],
    hand: [105, 104],
    spirits: [108],
    gold: 10,
    grace: 10,
  },
  {
    name: '深海逆流',
    tip: '潜航克拉肯，把敌方牌顶拖入结界。用逆流控制下一棒，普罗透斯拟态克洛诺斯可连续发动两次登场技。',
    deck: [97, 80, 33, 35, 42, 66, 32, 31, 30, 29, 28, 25],
    hex: [20, 30, 52],
    hand: [113, 106],
    spirits: [107],
    gold: 8,
    grace: 6,
  },
  {
    name: '冥界四季',
    tip: '用双渡把骸骨兵送入退场区，集齐三张合体为骨魔。让冥后和丰收女神在冥府爆库前回收墓牌。',
    deck: [90, 89, 57, 99, 88, 87, 85, 84, 83, 81, 81, 81],
    hex: [19, 32, 55],
    hand: [104, 110],
    spirits: [114],
    gold: 8,
    grace: 8,
  },
  {
    name: '戈耳工石阵',
    tip: '让戈耳工姐妹与美杜莎共席。通过方阵换防拉出重装角色，石化敌人，迫使对手独占新席。',
    deck: [68, 18, 10, 98, 8, 4, 63, 0, 0, 60, 61, 58],
    hex: [6, 39, 69],
    hand: [116, 108],
    spirits: [105],
    gold: 8,
    grace: 6,
  },
  {
    name: '点金王庭',
    tip: '用迈达斯点出零攻雕像，或让普路托斯赎回关键角色。让月神效仿结界或退场区的技能。',
    deck: [95, 75, 78, 77, 79, 24, 20, 17, 15, 72, 11, 9],
    hex: [2, 27, 63],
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
  // Keep the contractor's personal relic in hand.
  for (const n of build.hand) p.gear.push({ n, spirit: false })
  for (const n of build.spirits) p.gear.push({ n, spirit: true })
}
