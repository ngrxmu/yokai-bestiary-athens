// The first card of each group is featured in the fan. Each copy gets its
// own battle identity when makeMatch shuffles the expanded list.
const group = (name, tip, ...cards) => ({ name, tip, cards })

export const quickDecks = [
  {
    name: '神王雷霆',
    tip: '先把雷鸟雏鹰叠进同一席。攒够三层雷荷再让宙斯降下天雷，余伤会顺延到下一位守擂者。',
    groups: [
      group('天雷破阵', '宙斯每消耗一层雷荷，万雷天牢引就再补一点天雷伤害。', [23, 2], [24, 2], [21, 1]),
      group(
        '叠席蓄雷',
        '金羊守卫受击未败可攒两层雷荷。每次消耗雷荷，驻场的雏鹰都能加攻。',
        [14, 3],
        [20, 2],
        [16, 2],
      ),
      group(
        '疾闪追击',
        '让雷鹰携矛疾闪。累计消耗三层雷荷后，鹰身女妖也能打出穿透。',
        [22, 2],
        [19, 2],
        [94, 1],
      ),
    ],
    hex: [],
    hand: [112, 111],
    spirits: [113],
    gold: 10,
  },
  {
    name: '深海逆流',
    tip: '用波塞冬让克拉肯潜航，挤占对手的结界。再从牌底逆流斯库拉，让她下次获得 +2/+2 和穿透。',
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
    tip: '先把三张冥界骸骨兵留在退场区，攻擂翻牌前移除它们，打出六点穿透。骨炮开火后再用哈迪斯洗回其余角色。',
    groups: [
      group(
        '归冥骨炮',
        '其他非同名牌进入退场区时，最早退场的游荡亡魂会变成骸骨兵并逆流。',
        [81, 4],
        [82, 2],
        [87, 1],
      ),
      group(
        '四季轮转',
        '用医生的契约能力摆渡结界牌，让冥木四季渡口把退场的自然角色送回牌顶。',
        [57, 2],
        [89, 1],
        [84, 1],
        [48, 1],
      ),
      group(
        '冥王续战',
        '先利用退场区的牌数触发斩杀。牌库见底时，用哈迪斯一次洗回至多五张。',
        [90, 2],
        [88, 2],
        [85, 1],
      ),
    ],
    hex: [],
    hand: [122, 110],
    spirits: [106],
    gold: 8,
  },
  {
    name: '戈耳工石阵',
    tip: '让戈耳工三姐妹共席，石化敌人迫使其战败时独占一席。对手的结界越挤，美杜莎下次登场就越强。',
    groups: [
      group(
        '三姐妹共席',
        '攻擂时用丝西娜或美杜莎石化对手。石像馆还能为己方场上角色永久加防。',
        [68, 2],
        [60, 1],
        [61, 2],
      ),
      group(
        '重装反击',
        '叠放岩土矮人提高大地角色的永久防御。攻擂时，城塞把永久防御全额加到攻击上。',
        [63, 1],
        [58, 3],
        [94, 1],
        [10, 1],
      ),
      group(
        '方阵换防',
        '斯巴达新兵和重装兵共席后，换上列奥尼达打穿透。也可用莱昂换回美杜莎。',
        [8, 1],
        [0, 2],
        [4, 2],
        [9, 1],
      ),
    ],
    hex: [],
    hand: [119, 107],
    spirits: [120],
    gold: 8,
  },
  {
    name: '点金王庭',
    tip: '每存五枚金币，雅典国库就让登场角色多得 +1/+1，最多 +5/+5。用普路托斯攒钱，让迈达斯花一枚金币点出零攻雕像。',
    groups: [
      group(
        '点金积财',
        '迈达斯首次登场先获得两枚金币。借助奇点魔盒，每次点化只花一枚。',
        [95, 1],
        [75, 3],
        [72, 3],
      ),
      group(
        '神明借力',
        '用月神效仿普路托斯赚取金币，太阳泰坦能放大国库提供的攻防加成。',
        [78, 2],
        [77, 2],
        [79, 1],
      ),
      group(
        '神兵接力',
        '代达罗斯可把装备传给下一位角色。神器失灵后，用阿喀琉斯充能回手。',
        [13, 2],
        [9, 2],
        [11, 1],
      ),
    ],
    hex: [],
    hand: [109, 118],
    spirits: [111],
    gold: 17,
  },
  {
    name: '日月锻炉',
    tip: '熔岩猎犬驻场后，每次充能或铸灵都能从牌底逆流一张牌。阿波罗驻场还能让这两种操作和装备神器各打出 2 点直伤。',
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
    // Move the forge hammer into the spirit pool and use Hephaestus's forge
    // as the extra starting artifact shown with the two requested artifacts.
    hand: [115, 116, 120],
    spirits: [126, 119],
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
