import { oracleLimits } from './catalog.mjs'
// These keys are the engine's actual counters. One card can spend, for
// example, its entry effect without spending its resident or victory effect.
export const physical = (x, key) => key + '#' + x.uid

const limits = {
  1: [['pirate1', '偷金', 2, '同名']],
  4: [['switch', '换防', 2, '全队']],
  16: [['entry16', '逆流']],
  18: [['pegasus', '逆流']],
  22: [['eagleRetreat', '疾闪', 2]],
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
  33: [['krakenPull', '拖牌入结界', 2]],
  34: [['hydraReverse', '逆流技']],
  35: [
    ['poseidonBounce', '攻擂掀台', 2],
    ['entry35', '登场'],
    ['reverse35', '逆流技'],
  ],
  40: [['attack40', '攻擂时']],
  41: [['entry41', '登场']],
  44: [['entry44', '登场']],
  48: [['entry48', '登场逆流']],
  49: [['centaur', '遗言']],
  50: [['wood', '摆渡技']],
  52: [['entry52', '登场逆流']],
  56: [['love', '驻场逆流']],
  57: [
    ['entry57', '登场'],
    ['harvest', '空库救场'],
  ],
  63: [['entry63', '登场加防']],
  67: [['antaeus', '回满防御', 2]],
  72: [['entry72', '猜中获益']],
  74: [['entry74', '双倍登场']],
  75: [['wealth', '获金', 2]],
  76: [['hebe', '退场逆流', 2]],
  77: [['entry77', '效仿']],
  80: [['entry80', '登场']],
  85: [['thanatos', '攻擂摆渡', 2]],
  86: [['lethe', '摆渡技']],
  87: [['minos', '摆渡技']],
  90: [['entry90', '登场洗回']],
  94: [['restart', '重启']],
  96: [['water', '化水']],
  99: [['entry99', '获金']],
  102: [
    ['helmGuard', '守擂摆渡'],
    ['helmReturn', '归手摆渡'],
  ],
  112: [['flash', '疾闪']],
  121: [['aegis', '双倍登场']],
  122: [['ruby', '退场回库']],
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
  if (x.passed) rows.push({ label: '传递', used: 1, max: 1 })
  return rows
}

const contracts = [
  null,
  ['star', '顶底互换', 2],
  ['doctor', '冥河手术刀'],
  ['phalanx', '契约换防', 2],
  null,
  ['smith', '铸灵'],
]
const augments = {
  1: [['sea', '战败潜航']],
  2: [['fireTotem', '失灵铸灵']],
  3: [['forest', '战败摆渡']],
  4: [['earthFirst', '登场加防']],
  8: [['monsoon', '逆流加成', 3]],
  9: [['boat', '摆渡', 2]],
  10: [['trade', '贸易奖励']],
  13: [['purse', '获金', 2]],
  15: [['ares', '攻擂加攻', 6]],
  16: [['wall', '守擂加防', 6]],
  23: [['trap', '独占席位']],
  24: [['triad', '潜航', 2]],
  25: [['seasons', '逆流', 3]],
  26: [['sunForge', '铸灵', 2]],
  27: [['loop', '空库回收']],
  28: [['jump', '跃出', 2]],
  29: [['altar', '逆流', 2]],
  31: [['lightningRun', '溢出追击', 2]],
  37: [['maze', '大地加防', 3]],
  40: [['bribe', '佣兵', 2]],
  42: [['firstSpirit', '双倍归手']],
  43: [['recast', '铸灵', 2]],
  49: [['ember', '焚毁', oracleLimits.embers]],
  56: [['tree', '轮回', 2]],
  58: [['flood', '退场潜航', 4]],
  59: [['pantheon', '双倍登场', 3]],
  60: [['conveyor', '摆渡整席', 2]],
  62: [['treasury', '国库强化', 6]],
  63: [['fleece', '丰收强化', 8]],
  64: [['demoFerry', '战败摆渡', 2]],
  68: [['armory', '神兵库充能']],
  70: [['throne', '双倍登场', 2]],
  71: [['blood', '血脉强化', oracleLimits.bloodline]],
  72: [['cut', '剪断命线', 2]],
  76: [['furies', '沉默敌方', 2]],
}
export function sideUsage(p) {
  const status = ([key, label, max = 1]) => ({ label, used: p.used[key] || 0, max })
  return {
    contract: p.contract === false || !contracts[p.hero] ? [] : [status(contracts[p.hero])],
    augments: Object.fromEntries(p.hex.filter((n) => augments[n]).map((n) => [n, augments[n].map(status)])),
  }
}
