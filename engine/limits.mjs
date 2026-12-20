// These keys are the engine's actual counters. One card can spend, for
// example, its entry effect without spending its resident or victory effect.
export const physical = (x, key) => key + '#' + x.uid

const limits = {
  1: [['pirate1', '偷金', 2, '同名']],
  4: [['switch', '换防', 2, '全队']],
  5: [['pirate5', '偷金', 1, '同名']],
  6: [['entry6', '登场']],
  8: [['lastStand', '驻场']],
  13: [['heel', '疾闪']],
  16: [['entry16', '逆流']],
  18: [['pegasus', '逆流']],
  22: [
    ['entry22', '登场逆流'],
    ['eagleRetreat', '疾闪', 2],
  ],
  26: [['lastWord', '遗言']],
  27: [['lastWord', '遗言']],
  28: [['entry28', '登场']],
  29: [['entry29', '登场逆流']],
  30: [
    ['entry30', '登场'],
    ['whirlpool', '潜航技'],
  ],
  31: [['entry31', '登场']],
  42: [['lastWord', '遗言']],
  34: [['hydraReverse', '逆流技']],
  35: [
    ['entry35', '登场'],
    ['reverse35', '逆流技'],
  ],
  40: [['attack40', '攻擂时']],
  41: [['entry41', '登场']],
  44: [
    ['entry44', '登场'],
  ],
  48: [['entry48', '登场逆流']],
  49: [['centaur', '遗言']],
  50: [['wood', '摆渡技']],
  52: [['entry52', '登场逆流']],
  53: [['entry53', '摆渡逆流']],
  56: [['love', '驻场逆流']],
  57: [
    ['entry57', '登场'],
    ['harvest', '空库救场'],
  ],
  63: [['entry63', '登场加防']],
  66: [['entry66', '泥土重塑']],
  67: [['antaeus', '回满防御', 2]],
  72: [['entry72', '猜中获益']],
  74: [['rainbow', '双倍登场']],
  75: [
    ['wealth', '获金', 2],
    ['entry75', '黄金赎魂'],
  ],
  76: [['hebe', '退场逆流', 2]],
  77: [['entry77', '效仿']],
  79: [['entry79', '军略回响']],
  80: [['entry80', '登场']],
  84: [['entry84', '洗回']],
  85: [['entry85', '斩杀']],
  87: [['minos', '摆渡技']],
  89: [['entry89', '登场检索']],
  90: [
    ['entry90', '登场洗回'],
    ['underworld', '摆渡技'],
  ],
  91: [['talosCoin', '获金', 2]],
  92: [['bounce', '装备回手']],
  93: [['bounce', '装备回手']],
  94: [['restart', '重启']],
  95: [
    ['entry95', '登场获金'],
    ['golden', '雕像获金', 2],
  ],
  96: [['water', '化水']],
  99: [['entry99', '获金']],
  101: [['flash', '疾闪']],
  103: [['coin', '归手获金', 2]],
  108: [['coin', '归手获金', 2]],
  111: [['spear', '击破获金', 2]],
  112: [['flash', '疾闪']],
  118: [
    ['coin', '归手获金'],
    ['fleece', '逆流', 2],
  ],
  121: [['aegis', '双倍登场']],
  122: [['ruby', '退场回库']],
  125: [['coin', '归手获金', 2]],
  126: [['hammer', '充能']],
  113: [['return113', '逆流']],
  114: [['return114', '潜航']],
  123: [
    ['fateEquip', '潜航'],
    ['fateReturn', '摆渡'],
  ],
}

// Read the original owner's counters even for cards planted in enemy seats.
// Only expose labels and counts, never the internal IDs or hidden deck order.
export function cardUsage(b, x, n = x.n) {
  const p = b.sides[Math.floor(x.uid / 1000)]
  const rows = []
  function add([key, label, max = 1, shared]) {
    const used = p.used[shared ? key : physical(x, key)] || 0
    rows.push({ label: shared ? shared + label : label, used, max })
  }
  for (const rule of limits[n] ?? []) add(rule)
  if (n >= 111 && n <= 122 && p.hex.includes(68)) add(['armory', '神兵库充能'])
  if (n === 98 && p.hex.includes(74)) add(['atlas', '免除移除'])
  if (x.passed) rows.push({ label: '传递', used: 1, max: 1 })
  return rows
}

const contracts = [
  ['scout', '斥候接力'],
  ['star', '顶底互换', 2],
  ['doctor', '冥河手术刀', 2],
  ['phalanx', '契约换防', 2],
  ['auction', '金币增幅'],
  ['smith', '免费铸灵'],
]
const augments = {
  1: [['sea', '战败潜航']],
  2: [['fireTotem', '失灵铸灵']],
  3: [['forest', '战败摆渡']],
  4: [['earthFirst', '登场加防']],
  8: [['monsoon', '逆流加成', 3]],
  9: [
    ['boat', '摆渡', 2],
    ['springRemove', '移除加成'],
  ],
  10: [['trade', '贸易奖励']],
  13: [
    ['purseA', '攻擂获金'],
    ['purseD', '守擂获金'],
  ],
  21: [['spiritImmune', '器灵免疫']],
  23: [['trap', '独占席位']],
  24: [['triad', '潜航', 3]],
  25: [['seasons', '逆流', 3]],
  26: [['sunForge', '铸灵', 2]],
  27: [['loop', '空库回收']],
  28: [['jump', '跃出', 2]],
  29: [['altar', '逆流', 2]],
  30: [['gallery', '石化加防', 3]],
  31: [['lightningRun', '溢出追击', 2]],
  37: [['earthTrap', '独占席位']],
  40: [['bribe', '佣兵', 2]],
  42: [['firstSpirit', '双倍归手']],
  43: [['recast', '铸灵', 2]],
  49: [['ember', '焚毁', 3]],
  56: [['tree', '轮回', 2]],
  58: [['flood', '退场潜航', 6]],
  60: [['conveyor', '摆渡回库', 5]],
  70: [['throne', '双倍登场', 2]],
  72: [['cut', '剪断命线', 2]],
  73: [['summoned', '首次离场回库']],
  77: [['vortex', '装备惩罚']],
}
export function sideUsage(p) {
  const status = ([key, label, max = 1]) => ({ label, used: p.used[key] || 0, max })
  return {
  contract: p.contract === false || !contracts[p.hero] ? [] : [status(contracts[p.hero])],
    augments: Object.fromEntries(p.hex.filter((n) => augments[n]).map((n) => [n, augments[n].map(status)])),
  }
}
