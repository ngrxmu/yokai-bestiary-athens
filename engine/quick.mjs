// The first card of each group is featured in the fan. Each copy gets its
// own battle identity when makeMatch shuffles the expanded list.
const group = (name, tip, ...cards) => ({ name, tip, cards })

export const quickDecks = [
  {
    name: '神王雷霆',
    tip: '侍女和拉冬积累雷荷。雷鹰攻擂成功后疾闪，留出下一次进攻机会。宙斯可一次消耗3层雷荷。',
    groups: [
      group(
        '天雷破阵',
        '用卡戎摆渡结界牌腾出席位，把雷荷留给宙斯。每层天雷造成3点直伤，余伤顺延。',
        [23, 2],
        [19, 3],
      ),
      group(
        '叠席蓄雷',
        '侍女登场获得2层雷荷。雏鹰驻场时，每次消耗雷荷都加攻。拉冬按叠席数蓄雷。',
        [14, 3],
        [15, 4],
        [24, 2],
      ),
      group(
        '疾闪追击',
        '雷鹰疾闪回顶，天马打出溢出伤害后可逆流结界牌。哈迪斯洗回退场牌，三头犬焚毁多余的牌补攻。',
        [22, 2],
        [18, 3],
        [16, 4],
        [84, 4],
        [88, 2],
        [90, 2],
      ),
    ],
    hex: [],
    hand: [111],
    spirits: [100, 120, 112],
    gold: 8,
  },
  {
    name: '深海逆流',
    tip: '用波塞冬让克拉肯潜航，挤占对手的结界。让斯库拉逆流，她会永久获得 +2/+2，下次登场带穿透。',
    groups: [
      group(
        '巨兽潜航',
        '克拉肯潜航时永久成长并拖走敌方牌顶。许德拉潜航成长，塞壬歌姬登场时从随机三张牌中选择一张潜航。',
        [33, 2],
        [28, 4],
        [34, 2],
      ),
      group(
        '潮汐调度',
        '海螺精灵驻场后，每次潜航或逆流都能积攒潮汐。安菲特里忒还能为海洋角色加攻防。',
        [35, 2],
        [25, 4],
        [29, 3],
      ),
      group(
        '逆流穿透',
        '海马战车登场时从随机三张牌中选择一张逆流。卡律布狄斯登场潜航结界牌，潜航后再摆渡一张结界牌。',
        [32, 3],
        [31, 4],
        [30, 3],
      ),
    ],
    hex: [],
    // The sea preset keeps every artifact in the deck as a spirit, including
    // Cassandra's exclusive relic. There are no starting artifacts in hand.
    hand: [],
    spirits: [114, 113, 120, 123],
    gold: 8,
  },
  {
    name: '冥界四季',
    tip: '让亡魂摆渡骸骨兵打出4点直伤。把冥后留在退场区强化冥府，再让哈迪斯和丰收女神把主力送回牌库。',
    groups: [
      group(
        '骸骨遗言',
        '结界留2张骸骨兵。下一张骸骨兵或亡魂战败时，可同时摆渡它们。',
        [81, 4],
        [82, 4],
        [84, 4],
      ),
      group(
        '四季轮转',
        '花神摆渡结界牌，金鹿和丰收女神逆流退场牌。冥后自己被摆渡后会强化冥府角色。',
        [57, 2],
        [48, 3],
        [52, 3],
        [89, 2],
      ),
      group(
        '冥王续战',
        '退场牌多时，死神能直接摆渡守擂者。三头犬可焚毁多余牌，哈迪斯负责回收主力。',
        [90, 2],
        [88, 2],
        [85, 3],
      ),
    ],
    hex: [],
    hand: [122],
    spirits: [110, 106],
    gold: 8,
  },
  {
    name: '戈耳工石阵',
    tip: '用岩土矮人提高永久防御，让重装角色打出更高伤害。木马和石像分别占席，迫使对手提前清理结界。',
    groups: [
      group(
        '凝视成石',
        '丝西娜攻擂时石化对手。美杜莎按敌方占席数加攻防，木马能提前挤占这些席位，刺客则会把对手牌顶送进结界。',
        [68, 2],
        [60, 4],
        [62, 2],
        [59, 2],
        [3, 2],
        [7, 1],
      ),
      group(
        '重装反击',
        '矮人每张都能加防。百臂巨人可借结界角色的基础防御，牛头人专门压低高防对手的防御。',
        [63, 2],
        [58, 4],
        [65, 3],
      ),
      group(
        '城墙坚守',
        '尤瑞艾莉受击反伤，安泰俄斯在大地角色驻场时可回满防御。盖亚合席给新角色腾地方。',
        [61, 3],
        [67, 1],
        [66, 1],
        [4, 2],
        [0, 2],
        [8, 1],
      ),
    ],
    hex: [],
    hand: [119],
    spirits: [124, 107, 120],
    gold: 8,
  },
  {
    name: '点金王庭',
    tip: '用彩虹女神安排下一张双倍登场的角色。迈达斯能把守擂者点化成雕像，太阳泰坦则能放大神器和接力加成。',
    groups: [
      group(
        '点金排阵',
        '先用黑夜女神潜航强化主力，再用灶神侍女把它换回牌顶。迈达斯攻擂时可封住守擂者的技能。',
        [95, 1],
        [69, 4],
        [71, 4],
        [84, 4],
      ),
      group(
        '星轨回响',
        '彩虹女神选1张角色置顶并赋予双倍登场。月神还能效仿敌方结界角色的登场技。',
        [74, 3],
        [72, 4],
        [77, 2],
        [79, 2],
      ),
      group(
        '神兵接力',
        '把神酒和天平的接力交给太阳泰坦。阿特拉斯和克洛诺斯可以把结界牌潜航，三头犬焚毁多余牌打出穿透。',
        [78, 2],
        [80, 2],
        [98, 1],
        [88, 2],
      ),
    ],
    hex: [],
    hand: [],
    spirits: [125, 109, 114, 120],
    gold: 8,
  },
  {
    name: '日月锻炉',
    tip: '熔岩猎犬驻场后，每次充能或铸灵都能从牌底逆流一张牌。阿波罗驻场还能让这两种操作和装备神器各打出 1 点直伤。',
    groups: [
      group(
        '失灵重铸',
        '熔岩猎犬驻场可从牌底三张中逆流一张。厄喀德那战败可充能一件失灵神器，锻炉独眼巨人能将神器铸成器灵。',
        [36, 4],
        [37, 4],
        [41, 4],
      ),
      group(
        '器灵轮转',
        '太阳信徒能从牌顶三张中召回一件器灵。不熄炎灵装备过神器后战败，永久加攻并潜航。',
        [38, 4],
        [39, 4],
        [42, 3],
      ),
      group(
        '神兵齐射',
        '火神登场可处理两件失灵神器。阿波罗驻场时，赫拉克勒斯双持能连续触发两次直伤。',
        [44, 2],
        [45, 2],
        [11, 2],
      ),
    ],
    hex: [],
    hand: [115, 120],
    spirits: [126, 119, 116],
    gold: 8,
  },
].map((build) => ({
  ...build,
  preview: build.groups.map(({ cards }) => cards[0][0]),
  deck: build.groups.flatMap(({ cards }) => cards.flatMap(([n, count]) => Array(count).fill(n))),
}))

export function equipQuickDeck(p, custom) {
  const build = custom ?? quickDecks[p.hero]
  p.quick = true
  p.contract = Boolean(custom)
  p.deck = build.deck.slice()
  p.hex = build.hex.slice()
  p.gold = build.gold
  // Presets inherit the initial relic. Edited decks explicitly place it.
  if (custom) p.gear = []
  for (const n of build.hand) p.gear.push({ n, spirit: false })
  for (const n of build.spirits) {
    const held = p.gear.find((g) => g.n === n)
    if (held) held.spirit = true
    else p.gear.push({ n, spirit: true })
  }
}
