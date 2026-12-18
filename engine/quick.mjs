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
    hex: [15, 31, 53],
    hand: [112, 111],
    spirits: [113],
    gold: 10,
  },
  {
    name: '深海逆流',
    tip: '用塞壬歌姬让克拉肯潜航，挤占对手的结界。再用卡珊德拉的顶底互换把巨兽拉回牌顶，接棒攻擂。',
    groups: [
      group(
        '巨兽潜航',
        '克拉肯每次潜航永久获得 +2/+2，前三次还能把敌方牌顶拖入结界。',
        [33, 2],
        [28, 2],
        [34, 2],
      ),
      group(
        '潮汐调度',
        '海螺精灵驻场后，用波塞冬检索巨兽潜航，或把牌底两张牌逆流。',
        [35, 2],
        [25, 2],
        [29, 1],
      ),
      group(
        '逆流连击',
        '用阿尔戈水手或海马战车拉回牌底的斯库拉，让她带着双连击登场。',
        [32, 2],
        [5, 2],
        [31, 2],
      ),
    ],
    hex: [8, 28, 66],
    hand: [113, 104],
    spirits: [114],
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
    hex: [7, 25, 56],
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
    hex: [4, 30, 57],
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
    hex: [13, 47, 62],
    hand: [109, 118],
    spirits: [111],
    gold: 17,
  },
  {
    name: '日月锻炉',
    tip: '用花神宁芙把退场牌送回牌库，触发日月锻炉盟约，把失灵神器铸成器灵。器灵归手时，归手技会结算两次。',
    groups: [
      group(
        '日月共席',
        '阿波罗登场焚毁敌方牌顶。退场牌回库越多，阿尔忒弥斯射出的月影箭越多。',
        [45, 1],
        [55, 1],
        [47, 2],
        [48, 1],
      ),
      group(
        '失灵重铸',
        '用火神或锻炉独眼巨人把神器铸灵置顶。薪火精灵驻场时，器灵也能加攻。',
        [44, 1],
        [41, 1],
        [36, 3],
        [56, 1],
      ),
      group('器灵归手', '用火焰妖姬召回牌顶三张中的器灵，唤回退场区的不死鸟。', [42, 1], [39, 3], [43, 1]),
    ],
    hex: [2, 26, 69],
    hand: [105, 107],
    spirits: [108, 116],
    gold: 8,
  },
].map((build) => ({
  ...build,
  preview: build.groups.map(({ cards }) => cards[0][0]),
  deck: build.groups.flatMap(({ cards }) => cards.flatMap(([n, count]) => Array(count).fill(n))),
}))

export const quickExpansion = 2

export function equipQuickDeck(p, custom) {
  const build = custom ?? quickDecks[p.hero]
  p.quick = true
  p.deck = build.deck.slice()
  p.hex = build.hex.slice()
  p.gold = build.gold
  p.expanded = quickExpansion
  p.capacity = custom?.barrierSlots ?? p.capacity + p.expanded
  // Presets inherit the initial relic. Edited decks explicitly place it.
  if (custom) p.gear = []
  for (const n of build.hand) p.gear.push({ n, spirit: false })
  for (const n of build.spirits) p.gear.push({ n, spirit: true })
}
