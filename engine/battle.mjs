import { cards as C, hex, heroes, high, elite, has, shuffle, check, range, heaven } from './catalog.mjs'

// A duel is a deterministic generator. Only its initial loadouts, private seed
// and validated decisions need to be replayed to resume any nested reaction.
const raw = (n) => ({ n })
const stats = (n) => [+C[n].attack || (n === 97 ? 6 : 0), +C[n].defense || (n === 97 ? 6 : 0)]
const name = (n) => C[n].name
const skill = (n) => '技能 · ' + name(n)
const equipment = (n) => '装备 · ' + name(n)
const aura = (n) => '结界 · ' + name(n)
const oracle = (i) => '神谕 · ' + hex[i].name
const bonds = [
  '奥林匹斯三巨头',
  '日月双生子',
  '冥界四季',
  '斩妖诞马',
  '锻炉爱侣',
  '特洛伊智将',
  '阿尔戈英雄团',
]
const synergy = (i) => '羁绊 · ' + bonds[i]
const type = (x) => C[x.n].category
const matches = (x, t) => type(x) === t || (type(x) === '神明' && t !== '冥府')
const low = (x) => ['N', 'R'].includes(C[x.n].rarity)
const count = (arr, n) => arr.filter((x) => x.n === n).length
const grave = (p) => p.exit.filter((x) => type(x) === '冥府').length
const all = (p) => p.bar.concat(p.exit)
const on = (p, ...ns) => p.bar.some((x) => ns.includes(x.n))
const active = (p, ...ns) => has(p, 56) || all(p).some((x) => ns.includes(x.n))
const types = (p) => new Set(p.bar.map(type)).size
const domains = ['雷霆', '海洋', '烈焰', '自然', '大地']
const present = (p, t) =>
  p.bar.some((x) => matches(x, t)) || (domains.includes(t) && has(p, 11 + domains.indexOf(t)))
function use(p, key, max = 1) {
  if ((p.used[key] || 0) >= max) return false
  p.used[key] = (p.used[key] || 0) + 1
  return true
}
function seat(p, x) {
  const n = x.host ?? x.n
  if (n === 41 && !on(p, 44, 56)) return '巨人' + x.uid
  const pairs = [
    [23, 35],
    [45, 55],
    [10, 18],
    [12, 13],
    [60, 61],
    [75, 95],
  ]
  if (has(p, 38)) pairs.push([4, 8])
  return pairs.find((pair) => pair.includes(n))?.[0] ?? n
}
function measure(p) {
  const groups = new Set(p.bar.map((x) => seat(p, x)))
  p.slots = groups.size + [...groups].filter((k) => String(k).startsWith('巨人')).length
  p.dark = grave(p)
  p.limit = Math.max(2, p.capacity + Number(on(p, 73)) - Math.floor(p.dark / 2))
  p.darkLimit = (has(p, 55) ? 13 : has(p, 36) ? 12 : 10) + (p.hades ? 2 : 0)
}
// Aggregate repeated triggers, keeping buffs and debuffs distinct. Only actual
// changes count, e.g. a -2 penalty on a character with 1 attack removes 1.
function record(rows, source, atk, def) {
  if (!atk && !def) return
  const row = rows.find((r) => r.source === source && r.atk * atk >= 0 && r.def * def >= 0)
  if (row) {
    row.atk += atk
    row.def += def
    row.count++
  } else rows.push({ source, atk, def, count: 1 })
}
function buff(p, source, a, d = a) {
  const f = p.field
  if (!f) return
  const { atk, max, def } = f
  f.atk = Math.max(0, atk + a)
  f.def = Math.max(0, f.def + d)
  f.max = Math.max(0, max + d)
  record(f.buffs, source, f.atk - atk, f.max - max)
  // A leave effect can add defense after a lethal hit. The part absorbed by
  // overkill raises the cap without raising visible remaining defense.
  const difference = f.def - Math.max(0, def) - (f.max - max)
  if (difference) record(f.defChanges, difference < 0 ? '受伤 · 溢出伤害' : '修正 · 防御下限', 0, difference)
}
// Damage and healing only affect remaining defense. Do not include overkill
// in the visible loss, but preserve negative defense for pierce resolution.
function changeDefense(f, source, amount) {
  const before = Math.max(0, f.def)
  f.def = Math.min(f.max, f.def + amount)
  record(f.defChanges, source, 0, Math.max(0, f.def) - before)
}
const end = Symbol('end')
function* fight(b, input, seed) {
  // Deck charges stay private until this physical card is revealed. Rebuilding
  // from the input and decisions also rebuilds the charges after reconnecting.
  const charges = new WeakMap()
  function enhance(x, source, atk, def = atk, lasting = false) {
    if (!x || (!atk && !def)) return
    if (!charges.has(x)) charges.set(x, [])
    charges.get(x).push({ source, atk, def, lasting })
  }
  function rand() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const die = () => 1 + Math.floor(rand() * 6)
  const foe = (p) => b.sides[1 - p.side]
  const log = (p, text, fx = 'skill', n = p.field?.n) => {
    b.events.push({ id: ++b.seq, actor: p.id, text, fx, n })
    if (b.events.length > 60) b.events.shift()
  }
  function lose(p, reason) {
    b.reason = reason
    b.winner = foe(p).id
    log(p, reason, 'end')
    throw end
  }
  function* ask(p, kind, label, options = [], extra = {}) {
    return yield { actor: p.id, kind, label, options, ...extra }
  }
  function* choose(p, label, ...options) {
    p.metrics[0]++
    if (has(p, 34) && p.field && use(p, 'epic')) {
      buff(p, oracle(34), 1)
      relay(p, hex[34].name, 1, 1)
    }
    const i = yield* ask(p, 'choose', label, options)
    log(p, label + ' · ' + options[i])
    return i
  }
  function* target(p, label, arr, optional = false) {
    if (!arr.length) return null
    const i = yield* ask(p, 'target', label, arr.map((x) => name(x.n)).concat(optional ? ['跳过'] : []), {
      cards: arr.map((x) => x.n),
    })
    return arr[i] ?? null
  }
  function* allocate(p, points, label) {
    if (!points) return
    const atk = yield* ask(p, 'allocate', label, [], { points })
    buff(p, '分配 · ' + label, atk, points - atk)
    log(p, label + ' · 攻击 +' + atk + ' / 防御 +' + (points - atk))
  }
  function* roll(p) {
    let n = die()
    if (has(p, 65)) {
      const other = die()
      n = [n, other][yield* choose(p, '终极潘多拉魔盒', n + ' 点', other + ' 点')]
    }
    if (has(p, 21) && !(p.used.reroll >= 2) && (yield* choose(p, '堤喀眷顾 · ' + n + ' 点', '保留', '重投取高'))) {
      use(p, 'reroll', 2)
      n = Math.max(n, die())
      relay(p, hex[21].name, n >= 5 ? 2 : 1, n >= 5 ? 2 : 1)
    }
    if (has(p, 48) && !(p.used.adjust >= 2)) {
      const opts = [n, n + 1, n - 1].filter((x) => x >= 1 && x <= 6)
      const i = yield* choose(p, '双面神骰', ...opts.map((x) => x + ' 点'))
      if (i) {
        use(p, 'adjust', 2)
        n = opts[i]
      }
    }
    log(p, '掷出 ' + n + ' 点', 'dice')
    if (n >= 4 && has(p, 48)) {
      buff(p, oracle(48), 2, 1)
      relay(p, hex[48].name, 2, 1)
    }
    if (n >= 4 && has(p, 65)) {
      relay(p, hex[65].name, 2, 2)
      reverse(p)
    }
    return n
  }
  function relay(p, source, a = 0, d = 0, mark = '') {
    const label = mark || '+' + a + '/+' + d
    if (p.marks.some((m) => m.label === label)) return
    p.marks.push({ a, d, label, source })
    p.chain++
    log(p, '神谕接力 · ' + label, 'relay')
  }
  function money(p, g = 0, grace = 0) {
    if (!g && !grace) return
    if (g > 0 && on(p, 16) && die() >= 5) g++
    p.gold += g
    p.grace += grace
    p.earned += Math.max(grace, 0)
    if (g > 0 && has(p, 27) && use(p, 'gold')) relay(p, hex[27].name, 1, 0)
    if (g && has(p, 63) && use(p, 'bank', 3)) relay(p, hex[63].name, 1, 1)
    log(
      p,
      [g && '金币 ' + (g > 0 ? '+' : '') + g, grace && '神恩 ' + (grace > 0 ? '+' : '') + grace]
        .filter(Boolean)
        .join(' · '),
    )
  }
  function reverse(p, a = 0, source = null) {
    if (!p.deck.length) return
    const x = p.deck.pop()
    if (a) enhance(x, '逆流 · ' + (source || name(p.field.skill)), a)
    if (x.tide) {
      enhance(x, equipment(107), 2)
      delete x.tide
    }
    if (has(p, 30) && use(p, 'deep', 2)) enhance(x, oracle(30), 1)
    p.deck.unshift(x)
    p.chain++
    log(p, '逆流 · 牌库底移至牌库顶' + (a ? ' +' + a + '/+' + a : ''), 'relay')
  }
  function bottom(p, x, a = 0, source = null) {
    if (!x) return
    if (a) enhance(x, '沉底 · ' + (source || name(p.field.skill)), a)
    p.deck.push(x)
    if (has(p, 12) && matches(x, '海洋') && use(p, 'sea', 2)) enhance(x, oracle(12), 1)
    if (has(p, 30) && use(p, 'engine', 3)) enhance(x, oracle(30), 2)
    const pending = charges.get(x) || []
    const attack = pending.reduce((sum, c) => sum + c.atk, 0)
    const defense = pending.reduce((sum, c) => sum + c.def, 0)
    log(p, '沉底蓄力 · ' + attack + '/' + defense)
  }
  function* inspect(p, num, label, charge = 0) {
    const arr = p.deck.slice(0, num)
    if (!arr.length) return
    p.metrics[0]++
    const { order, sink } = yield* ask(p, 'order', label, [], { cards: arr.map((x) => x.n), charge })
    const sorted = order.map((i) => arr[i])
    p.deck.splice(0, arr.length, ...sorted.filter((x) => x !== arr[sink]))
    if (sink >= 0) bottom(p, arr[sink], charge, label)
    log(p, label + ' · 已整理牌顶')
    if (has(p, 3) && use(p, 'whisper', 2)) relay(p, hex[3].name, 1, 1)
    if (p.hero === 1 && !p.used.star && (yield* choose(p, '德尔斐星语者', '保留契约', '逆流 +1/+1'))) {
      p.used.star = 1
      reverse(p, 1, '德尔斐星语者')
    }
  }
  function* watch(p, num, label) {
    const arr = p.deck.slice(0, num)
    if (!arr.length) return
    p.metrics[0]++
    yield* ask(p, 'peek', label, ['确认检视'], { cards: arr.map((x) => x.n) })
    log(p, label + ' · 已检视牌顶')
    if (has(p, 3) && use(p, 'whisper', 2)) relay(p, hex[3].name, 1, 1)
    if (p.hero === 1 && !p.used.star && (yield* choose(p, '德尔斐星语者', '保留契约', '逆流 +1/+1'))) {
      p.used.star = 1
      reverse(p, 1, '德尔斐星语者')
    }
  }
  function revive(p, x, a = 0, d = a, source = null) {
    if (!x) return
    take(p.exit, x)
    if (a || d) enhance(x, '复苏 · ' + (source || name(p.field.skill)), a, d)
    if (has(p, 14) && use(p, 'sap', 2)) enhance(x, oracle(14), 1)
    if (has(p, 32) && use(p, 'life', 4)) {
      enhance(x, oracle(32), 2)
      relay(p, hex[32].name, 1, 0)
    }
    p.deck.unshift(x)
    log(p, '复苏 · ' + name(x.n) + ' 返回牌顶', 'relay', x.n)
  }
  function take(arr, x) {
    const i = arr.indexOf(x)
    if (i >= 0) arr.splice(i, 1)
    return x
  }
  function* recover(p, a = 0, d = a, filter = () => true, optional = false, source = null) {
    const x = yield* target(p, '选择退场区角色回到牌顶', p.exit.filter(filter), optional)
    revive(p, x, a, d, source)
    return x
  }
  function* exit(p, x, remove = false) {
    if (!x) return
    if (x.n >= 100) {
      yield* spirit(p, x)
      return
    }
    if (has(p, 31) && use(p, 'ember', 3)) {
      relay(p, hex[31].name, 2, 1)
      p.ember = true
    }
    if (!remove && x.n === 76 && (x.hebe || 0) < 3) {
      x.hebe = (x.hebe || 0) + 1
      enhance(x, skill(76), 1)
      p.deck.unshift(x)
      log(p, '青春女神 · 返回牌顶')
      return
    }
    if (remove) {
      log(p, name(x.n) + ' · 本战移除', 'leave', x.n)
      return
    }
    p.exit.push(x)
    log(p, name(x.n) + ' · 进入退场区', 'leave', x.n)
    if (has(p, 36) && matches(x, '自然') && use(p, 'seasons', 2)) relay(p, hex[36].name, 1, 1)
    measure(p)
    if (p.dark > p.darkLimit) lose(p, '冥府爆库')
    if (has(p, 70) && use(p, 'cycle', 4)) {
      const targets = p.exit.filter((y) => matches(y, '自然') || type(y) === '冥府')
      if (targets.length && (yield* choose(p, '自然无限轮回', '生成橡木树精', '复活 +3/+2'))) {
        yield* recover(p, 3, 2, (y) => targets.includes(y), false, hex[70].name)
      } else yield* barrier(p, raw(47))
    }
  }
  function* clear(p, x, remove = false) {
    if (!x) return
    take(p.bar, x)
    delete x.host
    yield* exit(p, x, remove)
    yield* refresh(p)
  }
  function* purge(p, optional = false) {
    const x = yield* target(p, '选择结界区角色退场', p.bar, optional)
    yield* clear(p, x)
    return x
  }
  function* refresh(p, empty = false) {
    for (const x of p.bar.slice()) {
      if (x.n === 56 && !p.bar.some((y) => y.n === x.host)) yield* exit(p, take(p.bar, x))
    }
    measure(p)
    if ((empty || p.slots > p.limit) && has(p, 57) && use(p, 'hourglass')) {
      log(p, '克洛诺斯沙漏 · 逆转命运', 'bond')
      p.sand = 3
      const seats = [...new Set(p.bar.map((x) => seat(p, x)))].slice(0, 2)
      for (const x of p.bar.slice()) if (seats.includes(seat(p, x))) yield* exit(p, take(p.bar, x))
      if (!p.deck.length) p.deck = shuffle(p.exit.splice(0), rand)
      reverse(p)
      measure(p)
    }
    if (p.dark > p.darkLimit) lose(p, '冥府爆库')
    if (p.slots > p.limit) lose(p, '结界爆库')
    if (empty && !p.deck.length) lose(p, '牌库耗尽')
    if (has(p, 8) && p.slots >= 7 && use(p, 'pass')) relay(p, hex[8].name, 0, 0, '免疫')
    if (has(p, 9) && types(p) >= 3 && use(p, 'union')) reverse(p)
    if (has(p, 71) && types(p) >= 4 && use(p, 'chorus')) relay(p, hex[71].name, 0, 0, '双倍登场')
  }
  function* barrier(p, x, forced = false) {
    if (!x) return
    if (x.n >= 100) {
      yield* spirit(p, x)
      return
    }
    if (forced && has(p, 45)) {
      yield* exit(p, x)
      return
    }
    if (forced && has(foe(p), 37) && use(foe(p), 'trick', 3)) {
      money(foe(p), 1)
      relay(foe(p), hex[37].name, 2, 1)
    }
    if ([92, 93, 94, 96, 97].includes(x.n)) {
      yield* exit(p, x)
      return
    }
    if (x.n === 56) {
      const host = yield* target(
        p,
        '爱神 · 选择寄生席位',
        p.bar.filter((y) => y.n !== 56),
      )
      if (!host) {
        yield* exit(p, x)
        return
      }
      x.host = host.n
      relay(p, name(x.n), 1, 1)
    }
    p.bar.push(x)
    log(p, name(x.n) + ' · 进入结界', 'leave', x.n)
    if (x.n === 0) relay(p, name(x.n), 0, 1)
    if (x.n === 41) relay(p, name(x.n), 2, 0)
    if (x.n === 68) relay(p, name(x.n), 1, 0)
    if ((x.n === 60 || x.n === 61) && on(p, 121 - x.n)) relay(p, name(x.n), 1, 1)
    if (on(p, 26) && on(p, 27)) {
      for (const n of [26, 27])
        yield* exit(
          p,
          take(
            p.bar,
            p.bar.find((y) => y.n === n),
          ),
        )
      if (active(p, 11, 54, 5)) {
        bond(p, 6)
        relay(p, bonds[6], 0, 0, '免疫')
      }
      if (has(p, 40)) {
        money(p, 1, 1)
        relay(p, hex[40].name, 2, 1)
        relay(p, hex[40].name, 0, 0, '免疫')
      }
    }
    const dark = p.bar.filter((y) => type(y) === '冥府')
    if (dark.length >= 2) {
      log(p, '冥府渡河 · 双双退场', 'bond')
      for (const y of dark.slice(0, 2)) {
        if (y.n === 81) {
          relay(p, name(x.n), 1, 0)
          p.bones = true
        }
        yield* exit(p, take(p.bar, y))
      }
      if (has(p, 55)) relay(p, hex[55].name, 2, 1)
    }
    yield* refresh(p)
  }
  function* burn(p, toBar = false) {
    const x = p.deck.shift()
    if (x) {
      if (toBar) yield* barrier(p, x, true)
      else yield* exit(p, x)
    }
  }
  function bond(p, i) {
    log(p, '史诗羁绊 · ' + bonds[i], 'bond')
    p.metrics[2]++
    return true
  }
  function* spirit(p, x, charge = false) {
    p.hand.push(x.n)
    p.metrics[1]++
    const n = x.n,
      smith = p.hero === 5 && !charge && use(p, 'smith')
    if (smith) money(p, 1)
    const times = smith || has(p, 60) || (has(p, 42) && use(p, 'soul')) ? 2 : 1
    if (has(p, 18) && !charge && use(p, 'resonance', 2)) {
      money(p, 0, 1)
      relay(p, hex[18].name, 1, 1)
    }
    for (let i = 0; i < times; i++) {
      log(p, name(n) + ' · 器灵归手' + (times > 1 ? ' ×' + (i + 1) : ''), 'bond', n)
      p.chain++
      if ((has(p, 17) && C[n].grade === '地') || (has(p, 59) && C[n].grade === '天')) relay(p, hex[C[n].grade === '地' ? 17 : 59].name, 1, 1)
      switch (n) {
        case 100:
        case 101:
        case 118:
          yield* inspect(p, n === 101 ? 3 : 2, name(n))
          if (n === 101) relay(p, name(n), 0, 0, '穿透')
          relay(p, name(n), n === 118 ? 1 : 2, n === 118 ? 1 : 0)
          break
        case 102:
        case 111:
          yield* purge(p)
          break
        case 103:
          relay(p, name(n), 1, 0)
          break
        case 104:
          relay(p, name(n), 0, 0, '穿透')
          break
        case 105:
          relay(p, name(n), 2, 0)
          break
        case 106:
        case 107:
          reverse(p, n === 107 ? 2 : 0, name(n))
          break
        case 108:
        case 115:
          relay(p, name(n), 0, 2)
          break
        case 109:
          yield* burn(foe(p))
          break
        case 110:
          money(p, 1)
          p.nextEquip = ['器灵 · ' + name(n), 2, 1]
          break
        case 112:
          yield* recover(p, 0, 0, low)
          break
        case 113:
          yield* recover(p)
          break
        case 114:
          if ((yield* roll(p)) >= 4) money(p, 1, 1)
          break
        case 116:
          foe(p).silence = true
          break
        case 117:
          relay(p, name(n), 0, 0, '免疫')
          break
        case 119:
          relay(p, name(n), 0, 3)
          break
        case 120:
          money(p, 1)
          relay(p, name(n), 1, 1)
          break
        case 121:
          relay(p, name(n), 2, 0)
          p.nextEquip = ['器灵 · ' + name(n), 1, 1]
          break
      }
    }
  }
  function* copy(p, mode) {
    const f = p.field
    const pool =
      mode === '拟态'
        ? all(p)
            .concat(p.deck.slice(0, 3))
            .filter((x) => x.n < 94)
        : all(p)
    const x = yield* target(
      p,
      mode + ' · 选择要复制的角色',
      pool.filter((x) => x.n < 100 && ![77, 96, 97].includes(x.n)),
      mode === '黄金拟态',
    )
    if (!x) return
    f.skill = x.n
    if (mode === '拟态') {
      f.n = x.n
      if (f.origin === 96 && elite(x.n)) buff(p, mode + ' · ' + name(f.origin), 2)
    } else if (mode === '黄金拟态') {
      p.used.imitate = 1
      buff(p, '契约 · 黄金拟态', 2)
      if ([5, 10, 11, 12, 13, 18, 23, 26, 27, 35, 41, 44, 45, 54, 55, 56, 57, 62, 68, 89, 90].includes(x.n))
        relay(p, '黄金拟态', 1, 1)
    } else buff(p, mode + ' · ' + name(f.origin), 1)
    log(p, mode + ' · ' + name(x.n), 'bond', x.n)
  }
  function* entry(p) {
    const q = foe(p),
      f = p.field,
      n = f.skill,
      bar = p.bar
    const myth = has(p, 35) && all(p).some((x) => type(x) !== type(f) && C[x.n].rarity === 'SSR')
    const sisters = has(p, 39) && on(p, 60) && on(p, 61)
    const twins = has(p, 51) && present(p, '烈焰') && present(p, '自然')
    let x, y, t
    switch (n) {
      case 1:
        if (f.role === '攻' && q.gold > p.gold) buff(p, skill(n), 2, 0)
        break
      case 2:
        yield* inspect(p, 3, '德尔斐学徒', 1)
        break
      case 3:
        if (!(yield* choose(p, name(n), '死战 +3/+3', '保留'))) {
          buff(p, skill(n), 3)
          f.remove = true
        }
        break
      case 6:
        t = has(p, 64) ? 2 : yield* choose(p, name(n), '预言 · 整理 4 张', '净化 · 整理 2 张并退场')
        if (t !== 1) yield* inspect(p, 4, '预言')
        if (t) {
          yield* inspect(p, 2, '净化')
          yield* purge(p)
        }
        break
      case 10:
        if (on(p, 68) || sisters || has(p, 56)) {
          bond(p, 3)
          f.mute = true
        }
        break
      case 11:
        if (active(p, 26, 27) && bond(p, 6)) buff(p, synergy(6), 2)
        if (p.hand.length < 2 && p.spent.length && !p.used.lift) {
          x = yield* target(p, '重新举起 · 仅基础属性', p.spent.map(raw), true)
          if (x) {
            p.used.lift = 1
            take(p.spent, x.n)
            f.gear.push(x.n)
            buff(p, equipment(x.n), C[x.n].equip.attack, C[x.n].equip.defense)
            buff(p, skill(n), 2)
          }
        }
        break
      case 12:
      case 13:
        if (n === 12) {
          yield* purge(p, true)
          buff(p, skill(n), bar.filter((x) => matches(x, '凡人')).length)
        } else {
          x = yield* target(p, '充能回手', p.spent.filter((k) => !p.used['charge' + k]).map(raw), true)
          if (x) {
            p.used['charge' + x.n] = 1
            p.hand.push(take(p.spent, x.n))
            p.metrics[1]++
          }
        }
        if (has(p, 56) || on(q, 62) || (has(p, 37) && (active(p, 62) || active(q, 62)))) {
          bond(p, 5)
          buff(p, synergy(5), 3, 2)
          if (n === 12) relay(p, bonds[5], 2, 0)
          else f.pierce = true
        }
        break
      case 14:
      case 25:
      case 36:
      case 47:
      case 50:
      case 58:
        if (on(p, n)) {
          if (n === 36) yield* burn(q)
          else if (n === 47) yield* recover(p, 0, 0, low)
          else if (n === 25 || n === 58) relay(p, name(n), 0, n === 25 ? 1 : 2)
          else relay(p, name(n), 1, 0)
        }
        break
      case 16:
        yield* inspect(p, 2, name(n))
        relay(p, name(n), 1, 0)
        break
      case 17:
        if (p.gold >= q.gold)
          buff(p, skill(n), ...((yield* choose(p, name(n), '猎金 +5/+1', '守财 +1/+5')) ? [1, 5] : [5, 1]))
        else {
          money(p, 1)
          relay(p, name(n), 2, 1)
        }
        break
      case 18:
        if ((active(p, 68) || sisters) && bond(p, 3)) {
          f.pierce = true
          buff(p, synergy(3), 2)
        }
        break
      case 20:
        if (p.gold) {
          t = yield* choose(p, '金羊守卫 · 消耗 1 金', '破阵 +7/+2', '铁壁 +2/+7', '跳过')
          if (t !== 2) {
            money(p, -1)
            buff(p, skill(n), ...(t ? [2, 7] : [7, 2]))
          }
        }
        break
      case 21:
        buff(p, skill(n), Math.floor(p.grace / 5))
        if (p.grace >= 10) relay(p, name(n), 0, 0, '穿透')
        break
      case 23:
        buff(p, skill(n), bar.length, 0)
        t = myth && !active(p, 35, 90) ? yield* choose(p, '奥林匹斯契约', '海洋神权', '冥府神权') : -1
        if ((active(p, 35) || t === 0) && bond(p, 0)) {
          buff(p, synergy(0), 2)
          if (p.deck.length && (yield* choose(p, '海洋神权', '保留牌序', '逆流'))) reverse(p)
        }
        if ((active(p, 90) || t === 1) && bond(p, 0)) {
          buff(p, synergy(0), 4, 0)
          f.pierce = true
        }
        break
      case 24:
        x = yield* purge(p)
        if (x) {
          buff(p, '吸收 · ' + name(x.n), ...stats(x.n))
          if (type(x) === '神明' || high(x.n)) money(p, 1)
        }
        break
      case 26:
      case 27:
        if (on(p, 53 - n)) buff(p, skill(n), 2)
        break
      case 28:
        if (yield* choose(p, name(n), '换潮 · 交换牌顶', '逆流 +2/+2')) reverse(p, 2)
        else {
          x = yield* target(p, '换潮 · 选择结界角色', bar)
          if (x) take(bar, x)
          yield* barrier(p, p.deck.shift())
          if (x) p.deck.unshift(x)
        }
        break
      case 30:
        x = yield* target(p, '选择整席退场', bar)
        if (x) {
          const group = bar.filter((y) => seat(p, x) === seat(p, y))
          for (const y of group) if (bar.includes(y)) yield* clear(p, y)
          if (group.length >= 2) reverse(p, 2)
        }
        break
      case 33: {
        const a = yield* roll(p),
          d = yield* roll(p)
        if (a === d) reverse(p)
        yield* allocate(p, a + d + (a === d ? 16 : 8), '深海巨兽 · ' + a + ' 与 ' + d + ' 点')
        break
      }
      case 35:
        buff(p, skill(n), Math.min(7, p.exit.length - (active(p, 90) ? 0 : Math.ceil(grave(p) / 2))))
        if ((active(p, 23) || myth) && bond(p, 0)) f.pierce = true
        break
      case 37:
      case 59:
        yield* purge(p)
        relay(p, name(n), n === 37 ? 1 : 0, n === 37 ? 0 : 1)
        break
      case 41:
        if ((on(p, 44, 56) || has(p, 56)) && bond(p, 4)) buff(p, synergy(4), 1)
        break
      case 42: {
        const arr = p.deck.slice(0, 3)
        if (arr.length) {
          const { order } = yield* ask(p, 'order', '依次选牌 · 置顶、沉底、退场', [], {
            cards: arr.map((x) => x.n),
          })
          p.deck.splice(0, arr.length)
          const [a, d, e] = order.map((i) => arr[i])
          enhance(a, '置顶 · ' + name(n), 1, 0)
          p.deck.unshift(a)
          bottom(p, d, 2)
          if (e) {
            yield* exit(p, e)
            relay(p, name(n), 1, 0)
          }
        }
        break
      }
      case 43:
        if (bar.length) {
          x = yield* target(p, '菲尼克斯 · 选择牌顶角色', p.deck.slice(0, 3))
          if (x) {
            y = yield* target(p, '选择结界角色回顶', bar)
            take(p.deck, x)
            take(bar, y)
            enhance(y, '本战 · ' + name(n), 1, 1, true)
            p.deck.unshift(y)
            if (p.slots >= 5) yield* exit(p, x)
            else yield* barrier(p, x)
          }
        }
        yield* inspect(p, 3, name(n))
        break
      case 46: {
        const backlash = bar.filter((x) => !matches(x, '烈焰') && C[x.n].rarity === 'SSR')
        for (const x of backlash) {
          yield* clear(p, x)
          buff(p, '反噬 · ' + name(n), -2)
        }
        if (!backlash.length && bar.filter((x) => matches(x, '烈焰')).length >= 2) {
          buff(p, skill(n), 3, 0)
          f.pierce = true
          yield* burn(q)
        }
        break
      }
      case 48:
        if (yield* choose(p, name(n), '萌发 · 复活与接力', '落叶 · 清结界')) yield* purge(p)
        else {
          yield* recover(p)
          relay(p, name(n), 1, 1)
        }
        break
      case 52:
        if (yield* choose(p, name(n), '回溯 · 结界回顶', '奔腾 · 退场回顶')) yield* recover(p, 1)
        else {
          x = yield* target(p, '回溯', bar)
          if (x) {
            enhance(x, '回溯 · ' + name(n), 1)
            p.deck.unshift(take(bar, x))
          }
        }
        break
      case 55:
        buff(p, skill(n), bar.filter(low).length)
        if ((active(p, 45) || twins) && bond(p, 1)) {
          buff(p, synergy(1), 2, 1)
          f.pierce = true
        }
        break
      case 57:
        x = yield* recover(p, 1, 1, () => true, true)
        if (x) {
          yield* recover(p, 1, 1, (y) => type(y) === type(x), true)
          if (type(x) === '冥府' || active(p, 89) || (has(p, 36) && p.exit.some((y) => matches(y, '自然')))) {
            bond(p, 2)
            money(p, 0, 1)
            relay(p, bonds[2], 1, 1)
          }
        }
        break
      case 60:
      case 61:
        t = count(bar, 121 - n)
        buff(p, skill(n), t)
        if (has(p, 39)) buff(p, oracle(39), t, 0)
        break
      case 64:
        yield* inspect(p, 5, name(n))
        if (p.slots >= 5) yield* purge(p, true)
        break
      case 66: {
        const arr = p.deck.slice(0, 6)
        if (arr.length) {
          const { order, keep } = yield* ask(p, 'order', '盖亚 · 至多 3 张置顶，其余沉底 +1/+1', [], {
            cards: arr.map((x) => x.n),
            maxKeep: Math.min(3, arr.length),
          })
          p.deck.splice(0, arr.length, ...order.slice(0, keep).map((i) => arr[i]))
          for (const i of order.slice(keep)) bottom(p, arr[i], 1)
        }
        relay(p, name(n), 0, 2)
        break
      }
      case 68:
        if (on(p, 60, 61)) buff(p, skill(n), 0, 5)
        f.mute = true
        break
      case 69:
        if (yield* choose(p, name(n), '观火 · 检视牌顶', '守灶 · 接力 +1/+2')) relay(p, name(n), 1, 2)
        else {
          yield* watch(p, 4, '观火')
          if (yield* choose(p, '观火', '保留', '重洗')) p.deck = shuffle(p.deck, rand)
        }
        break
      case 70:
      case 71:
        x = yield* target(p, n === 70 ? '置顶 +1/+1' : '沉底 +2/+2', p.deck.slice(0, 5))
        if (x) {
          if (n === 70) {
            const arr = p.deck.splice(0, 5)
            take(arr, x)
            enhance(x, '置顶 · ' + name(n), 1)
            p.deck.unshift(x)
            p.deck.push(...arr)
          } else bottom(p, take(p.deck, x), 2)
        }
        if (n === 71 && p.slots >= 4) yield* purge(p)
        break
      case 73:
        buff(p, skill(n), types(p))
        break
      case 74:
        buff(p, skill(n), p.limit - p.slots)
        if (types(p) >= 3 && use(p, 'iris')) relay(p, name(n), 0, 0, '双倍登场')
        break
      case 75:
        if (yield* choose(p, name(n), '聚宝 · 2 金与接力', '挥金 · 分配属性'))
          yield* allocate(p, Math.min(12, Math.floor(p.gold / 5) * 2), name(n))
        else {
          money(p, 2)
          relay(p, name(n), 1, 1)
        }
        break
      case 79:
        buff(p, skill(n), 0, bar.length)
        break
      case 80:
        if (yield* choose(p, name(n), '回溯 · 结界回流', '逆流加速 ×2')) {
          reverse(p, 2)
          reverse(p, 2)
        } else {
          x = yield* target(p, '置顶', bar, true)
          if (x) p.deck.unshift(take(bar, x))
          y = yield* target(p, '沉底 +2/+2', bar, true)
          if (y) bottom(p, take(bar, y), 2)
        }
        break
      case 83:
        if (count(p.exit, 88) || count(p.exit, 90)) buff(p, skill(n), 2)
        break
      case 86:
        if (yield* choose(p, name(n), '忘川渡 · 换牌', '忘却 · 沉底 +2/+2')) {
          x = yield* target(p, '忘却', bar)
          if (x) bottom(p, take(bar, x), 2)
        } else {
          yield* exit(p, p.deck.shift())
          yield* recover(p, 1)
        }
        break
      case 87:
        if (grave(p) >= 4) buff(p, skill(n), 3)
        if (grave(p) >= 7 && use(p, 'minos')) {
          x = yield* target(
            p,
            '米诺斯 · 置底',
            p.exit.filter((x) => type(x) === '冥府'),
            true,
          )
          if (x) bottom(p, take(p.exit, x))
        }
        break
      case 89:
        x = yield* target(
          p,
          '冥后 · 移除冥府卡获 2 神恩与 +3/+3',
          p.exit.filter((x) => type(x) === '冥府'),
          true,
        )
        if (x) {
          take(p.exit, x)
          buff(p, skill(n), 3)
          money(p, 0, 2)
          if (active(p, 57) || (has(p, 36) && p.exit.some((x) => type(x) === '自然'))) {
            bond(p, 2)
            yield* recover(p, 1, 1, (x) => type(x) === '冥府' || matches(x, '自然'))
          }
        }
        break
      case 90:
        if ((active(p, 23, 35) || myth) && bond(p, 0)) p.hades = true
        break
      case 95:
        money(p, 2)
        yield* allocate(p, Math.min(18, Math.floor(p.gold / 5) * 3), name(n))
        break
      case 99:
        t = yield* roll(p)
        if (t < 3) {
          for (let j = 0; j < 2; j++) yield* barrier(p, p.deck.shift())
          relay(p, name(n), 0, 0, '双倍登场')
        } else if (t < 5) {
          reverse(p)
          yield* recover(p)
          yield* recover(q)
        } else {
          money(p, 2, 2)
          buff(p, skill(n), 6)
        }
        break
    }
    yield* refresh(p)
  }
  function* bonuses(p, attack) {
    const f = p.field,
      h = (i) => has(p, i),
      is = (t) => matches(f, t)
    const n = f.n,
      turn = p.draws,
      atk = p.attacks
    if (f.origin >= 100) {
      if (h(18)) buff(p, oracle(18), 2)
      if (h(60)) buff(p, oracle(60), 3)
      if (!h(42)) return
      buff(p, oracle(42), 1)
    }
    let twice = false
    if (p.marks.length) {
      for (const m of p.marks) {
        const k = h(62) && use(p, 'twice', 3) ? 2 : 1
        if (m.a || m.d) {
          buff(p, '接力 · ' + m.source, m.a, m.d)
          if (k === 2) buff(p, oracle(62), m.a, m.d)
          if (h(41)) buff(p, oracle(41), 1)
        }
        if (m.label === '穿透') f.pierce = true
        if (m.label === '免疫') f.immune = true
        if (m.label === '双倍登场') twice = true
      }
      if (h(41) && p.marks.length >= 2 && use(p, 'concert')) twice = true
      if (p.ember && is('烈焰')) buff(p, oracle(31), 1, 0)
      else if (p.bones && is('冥府')) buff(p, skill(81), 1, 0)
      if (h(62)) buff(p, oracle(62), 1)
      if (on(p, 8) && is('凡人')) buff(p, aura(8), 1, 0)
      log(p, '接力生效 · ' + p.marks.map((x) => x.label).join('、'), 'relay')
      p.ember = p.bones = false
      p.marks = []
    }
    if (p.sand > 0) {
      p.sand--
      buff(p, oracle(57), 3)
    }
    if (p.hero === 0 && attack && stats(n).reduce((a, d) => a + d) <= 6 && use(p, 'owl', 2)) {
      buff(p, '契约 · ' + heroes[0].contractPower.name, 1, 0)
      relay(p, heroes[0].contractPower.name, 1, 0)
      log(p, '猫头鹰之瞳 · 攻击 +1')
    }
    if (p.hero === 3 && [1, 4].includes(turn)) {
      const w = p.will
      if (yield* choose(p, '战意 ' + w, '矛阵态', '盾阵态')) {
        buff(p, '战意 · 盾阵态', w - 1, w + 1)
        if (w >= 2) relay(p, '战意盾阵', 0, 2)
      } else {
        buff(p, '战意 · 矛阵态', w + 1, w - 1)
        if (w >= 3) f.pierce = true
      }
    }
    const prev = [f.atk, f.def]
    for (const x of p.bar) {
      if (
        [14, 25, 36, 47, 58].includes(x.n) &&
        (is(type(x)) ||
          (h(56) && domains.includes(type(f))) ||
          (h(51) && [36, 47].includes(x.n) && (is('烈焰') || is('自然'))))
      )
        buff(p, aura(x.n), 1)
      if (
        (x.n === 44 && low(f)) ||
        (x.n === 50 && elite(n)) ||
        (x.n === 54 && stats(n)[1] >= 5) ||
        (x.n === 56 && is(C[x.host].category))
      )
        buff(p, aura(x.n), 1)
      if (x.n === 8 && n === 4) buff(p, aura(x.n), 2)
    }
    if (is('冥府')) buff(p, '领域 · ' + name(90), count(all(p), 90))
    if (p.nextPierce && attack) {
      f.pierce = true
      p.nextPierce = false
    }
    if (attack && h(0) && p.gold >= 10 && use(p, 'interest', 2)) relay(p, hex[0].name, 1, 1)
    if (attack && h(2) && atk <= 2) buff(p, oracle(2), 1, 0)
    if (h(4) && is('凡人') && C[n].rarity === 'R' && use(p, 'troops', 3)) relay(p, hex[4].name, 1, 0)
    if (h(6) && low(f)) buff(p, oracle(6), 1)
    if (h(7) && [1, 3, 5].includes(turn)) {
      const t = h(64) && is('凡人') ? 2 : yield* choose(p, '战矛接力', '锋矢 · 攻击 +1', '方阵 · 防御 +2')
      if (t !== 1) {
        buff(p, oracle(7), 1, 0)
        relay(p, hex[7].name, 1, 0)
      }
      if (t) {
        buff(p, oracle(7), 0, 2)
        relay(p, hex[7].name, 0, 1)
      }
    }
    if (h(8) && p.slots >= 6) buff(p, oracle(8), 1, 0)
    if (h(9) && types(p) >= 3) buff(p, oracle(9), 1)
    if (h(13) && is('烈焰') && use(p, 'flame', 2)) buff(p, oracle(13), 1, 0)
    if (h(16) && type(f) === '神明') buff(p, oracle(16), 1)
    if (h(22) && elite(n) && use(p, 'change', 2)) {
      if (yield* choose(p, '变化神谕', '攻防 +1/+1', '逆流')) reverse(p)
      else buff(p, oracle(22), 1)
    }
    if (h(24) && elite(n) && use(p, 'fleet', 2)) buff(p, oracle(24), 1)
    if (h(25) && p.size <= 14 && turn <= 4) {
      buff(p, oracle(25), 1)
      if (turn === 3) relay(p, hex[25].name, 2, 1)
    }
    if (h(26) && turn <= 4) buff(p, oracle(26), 1)
    if (h(27)) buff(p, oracle(27), Math.min(2, Math.floor(p.gold / 12)), 0)
    if (h(28) && p.grace >= 8 && turn <= 3) buff(p, oracle(28), 2, 0)
    if (h(31) && attack && is('烈焰')) buff(p, oracle(31), 1, 0)
    if (h(34) && C[n].rarity === 'R' && is('凡人')) buff(p, oracle(34), 1)
    if (h(35) && types(p) >= 3 && ['雷霆', '海洋', '冥府', '神明'].includes(type(f)) && use(p, 'pact', 3))
      buff(p, oracle(35), 1)
    if (h(39) && on(p, 60, 61) && is('大地')) buff(p, oracle(39), 0, 2)
    if (h(40) && [26, 27].includes(n)) buff(p, oracle(40), 1)
    if (h(50) && p.grace >= 2 && !(p.used.blood >= 3)) {
      const t = yield* choose(p, '血色契约 · 消耗 2 神恩', '保留', '爆发 +3/+2', '穿透接力 +1/+1')
      if (t) {
        money(p, 0, -2)
        use(p, 'blood', 3)
        if (t === 1) buff(p, oracle(50), 3, 2)
        else {
          relay(p, hex[50].name, 0, 0, '穿透')
          relay(p, hex[50].name, 1, 1)
        }
      }
    }
    if (h(52) && high(n)) {
      buff(p, oracle(52), 1, 2)
      if (use(p, 'throne')) twice = true
    }
    if (h(53) && p.slots >= 6) buff(p, oracle(53), 1)
    if (h(55) && is('冥府')) buff(p, oracle(55), 1)
    if (h(56)) buff(p, oracle(56), 1, 0)
    if (h(58)) {
      buff(p, oracle(58), 3, 0)
      if (attack && atk <= 3) f.pierce = true
    }
    if (h(61) && high(n)) {
      buff(p, oracle(61), p.hatched ? 2 : 1)
      if (p.hatched) f.pierce = true
    }
    if (h(62)) {
      if (turn <= 2) relay(p, hex[62].name, 2, 2)
      if (elite(n) && use(p, 'double', 2)) twice = true
    }
    if (h(63)) buff(p, oracle(63), Math.min(3, Math.floor(p.gold / 8)))
    if ((h(64) && is('凡人')) || h(65)) buff(p, oracle(h(64) && is('凡人') ? 64 : 65), 1)
    if (h(66) && is('雷霆')) {
      buff(p, oracle(66), 1, 0)
      if (attack) f.pierce = true
    }
    if (h(68) && is('烈焰')) buff(p, oracle(68), 2, 0)
    if (h(69) && is('大地')) buff(p, oracle(69), 0, 4)
    if (h(70) && is('自然')) buff(p, oracle(70), 1)
    if (h(71) && types(p) >= 2) buff(p, oracle(71), types(p) >= 3 ? 3 : 2, types(p) >= 3 ? 2 : 1)
    if (f.atk !== prev[0] || f.def !== prev[1])
      log(p, '结界与神谕 · 攻击 +' + (f.atk - prev[0]) + ' / 防御 +' + (f.def - prev[1]))
    f.twice = twice
  }
  function* equip(p, i) {
    const q = foe(p),
      f = p.field
    let n = p.hand.splice(i, 1)[0]
    if (f.skill === 10 && C[n].grade === '地') {
      const opts = heaven.filter((k) => C[k].domain === C[n].domain)
      const k = p.used.ascend ? 0 : yield* choose(p, '珀尔修斯', '永续回手', ...opts.map(name))
      if (k) {
        p.used.ascend = 1
        n = opts[k - 1]
      } else f.keep = n
    }
    f.gear.push(n)
    let { attack: a, defense: d } = C[n].equip
    if (n === 111) d = Math.max(0, d - p.chariot)
    if (f.skill === 11) buff(p, skill(11), 2)
    if (has(p, 54)) buff(p, oracle(54), 2, 1)
    if (has(p, 5)) buff(p, oracle(5), 1)
    if (has(p, 43)) buff(p, oracle(43), 2, 1)
    if (has(p, 49) && use(p, 'anvil', 2)) relay(p, hex[49].name, 1, 0)
    if (has(p, 59) && C[n].grade === '天') buff(p, oracle(59), 2)
    if (has(p, 60)) buff(p, oracle(60), 2)
    if (p.nextEquip) {
      buff(p, ...p.nextEquip)
      p.nextEquip = null
    }
    buff(p, equipment(n), a, d)
    if (f.skill === 9) {
      buff(p, skill(9), a, d)
      a *= 2
      d *= 2
    }
    if (on(p, 44)) buff(p, aura(44), 1)
    if (p.bar.some((x) => x.n === 56 && C[x.host]?.category === '烈焰') && bond(p, 4)) buff(p, synergy(4), 1)
    log(p, '装备 · ' + name(n) + ' +' + a + '/+' + d, 'equip', n)
    let x
    switch (n) {
      case 100:
      case 101:
        yield* allocate(p, n === 100 ? 4 : 7, name(n))
        break
      case 103:
        buff(p, '神器技 · ' + name(n), Math.ceil(stats(f.n)[1] / 2), 0)
        break
      case 104:
        f.pierce = true
        break
      case 106:
        f.immune = true
        break
      case 110:
        x = yield* target(p, '锻炉 · 移除并吸收基础攻防', p.bar)
        if (x) {
          buff(p, '锻炉吸收 · ' + name(x.n), ...stats(x.n))
          money(p, 2)
          yield* clear(p, x, true)
        }
        break
      case 112:
        buff(p, '神器技 · ' + name(n), 0, Math.ceil(stats(f.n)[0] / 2))
        break
      case 113: {
        let points = 0,
          spent = false
        const pool = p.deck.slice(0, 3)
        while (pool.length) {
          x = yield* target(p, '丰饶之角 · 每移走一张获得 4 点属性', pool, true)
          if (!x) break
          take(pool, x)
          take(p.deck, x)
          points += 4
          if (x.n < 100 && !spent && (yield* choose(p, name(x.n), '放入结界', '直接退场'))) {
            spent = true
            yield* exit(p, x)
          } else yield* barrier(p, x)
        }
        yield* allocate(p, points, name(n))
        break
      }
      case 116:
        f.mute = true
        break
      case 117:
        x = yield* target(p, '埃癸斯神盾 · 重塑', p.bar)
        if (x) {
          buff(p, '重塑 · ' + name(n), stats(x.n)[0] - stats(f.n)[0], stats(x.n)[1] - stats(f.n)[1])
          f.n = x.n
          f.card.n = x.n
          f.skill = x.n
          yield* entry(p)
        }
        break
      case 118: {
        const k = yield* choose(p, name(n), '织顶 · 放入结界', '织底 · 沉底 +2/+2')
        const arr = p.deck.slice(0, 3)
        x = yield* target(p, '命运纺锤 · 选择卡牌', arr)
        if (x) {
          take(p.deck, x)
          if (k) bottom(p, x, 2, name(n))
          else yield* barrier(p, x)
          yield* inspect(p, arr.length - 1, '命运纺锤')
        }
        break
      }
      case 120:
        if (p.gold >= q.gold)
          buff(p, '神器技 · ' + name(n), ...((yield* choose(p, name(n), '黄金强攻 +3/+1', '黄金铁壁 +1/+3')) ? [1, 3] : [3, 1]))
        break
      case 121:
        if (['烈焰', '自然', '凡人'].some((t) => matches(f, t))) buff(p, '神器技 · ' + name(n), 2, 1)
        break
    }
  }
  function defend(p) {
    const f = p.field
    f.role = '守'
    p.guards++
    if (f.skill === 0) {
      buff(p, '守擂 · ' + name(0), 0, 2)
      log(p, '斯巴达新兵 · 守擂防御 +2')
    }
    if (has(p, 1) && [1, 3].includes(p.guards)) {
      buff(p, oracle(1), 0, 2)
      f.patient = true
    }
    if (has(p, 15) && matches(f, '大地') && use(p, 'rock', 2)) buff(p, oracle(15), 0, 2)
    if (has(p, 30) && matches(f, '海洋')) buff(p, oracle(30), 0, 2)
    if (has(p, 33) && matches(f, '大地')) {
      buff(p, oracle(33), 1, 3)
      if (use(p, 'stone')) f.immune = true
    }
    if (has(p, 71) && types(p) >= 3 && p.guards <= 2) f.immune = true
  }
  function* reveal(p, attack, overflow = 0) {
    const q = foe(p)
    if (has(p, 20) && p.draws === 3) reverse(p)
    if (has(p, 67) && [2, 5].includes(p.seas) && use(p, 'tide' + p.seas)) reverse(p)
    if (!p.deck.length) yield* refresh(p, true)
    if (p.hero === 2 && !(p.used.doctor >= 2) && p.bar.length && p.exit.length) {
      const swap = yield* target(p, '移植 · 选择结界角色与退场区互换', p.bar, true)
      if (swap) {
        const other = yield* target(p, '移植 · 选择退场角色', p.exit)
        use(p, 'doctor', 2)
        take(p.bar, swap)
        take(p.exit, other)
        yield* exit(p, swap)
        yield* barrier(p, other)
      }
    }
    yield* ask(p, 'flip', overflow ? '穿透来袭 · 翻牌防守' : attack ? '翻牌攻擂' : '翻牌守擂', ['翻开卡牌'])
    const x = p.deck.shift(),
      n = x.n
    const [a, d] = stats(n)
    const f = (p.field = {
      n,
      origin: n,
      card: x,
      skill: n,
      base: { atk: a, def: d },
      buffs: [],
      defChanges: [],
      atk: a,
      def: d,
      max: d,
      gear: [],
      wins: 0,
      hits: 0,
      role: attack ? '攻' : '守',
    })
    // Apply queued penalties last, so the zero floor is applied to the total.
    const pending = charges.get(x) || []
    for (const c of pending.sort((a, b) => (a.def < 0) - (b.def < 0))) buff(p, c.source, c.atk, c.def)
    charges.set(x, pending.filter((c) => c.lasting))
    p.draws++
    if (attack) p.attacks++
    if (matches(x, '海洋')) p.seas++
    log(p, name(n) + ' · ' + (attack ? '攻擂' : '守擂') + '登场', 'enter', n)
    if (p.silence || (attack && q.field?.mute)) {
      f.silent = true
      p.silence = false
    }
    if (
      has(q, 46) &&
      elite(n) &&
      !(q.used.fate >= 2) &&
      (yield* choose(q, '命运干预 · ' + name(n), '保留', '沉默并削弱'))
    ) {
      f.silent = true
      use(q, 'fate', 2)
      buff(p, '敌方 · ' + hex[46].name, -2)
      if (high(n)) relay(q, hex[46].name, 1, 1)
    }
    if (f.silent) {
      f.skill = -1
      log(p, '沉默 · 角色技能失效', 'mute')
    }
    yield* bonuses(p, attack)
    if (!f.silent && n < 100) {
      if (n === 77 || n === 96 || n === 97) yield* copy(p, n === 77 ? '效仿' : '拟态')
      else if (p.hero === 4 && !p.used.imitate && all(p).length) yield* copy(p, '黄金拟态')
      const times = n === 97 || f.twice ? 2 : 1
      if (times === 2) {
        log(p, '双倍登场', 'bond')
        p.chain++
      }
      const before = b.seq
      for (let j = 0; j < times; j++) yield* entry(p)
      if (f.skill === 78) buff(p, skill(78), Math.max(0, f.atk - a), Math.max(0, f.def - d))
      if (before !== b.seq || f.atk !== a || f.def !== d) log(p, name(f.n) + ' · 攻 ' + f.atk + ' / 防 ' + f.def)
    }
    if (!attack) defend(p)
    const cap = (f.skill === 11 ? 2 : 1) + Number(has(p, 54) && elite(n))
    while (p.hand.length && f.gear.length < cap) {
      const i = yield* ask(p, 'equip', '选择神器装备', p.hand.map(name).concat('暂不装备'), { cards: [...p.hand] })
      if (i === p.hand.length) break
      yield* equip(p, i)
    }
    if (f.skill === 11 && !f.gear.length) {
      buff(p, skill(11), 3, 2)
      reverse(p)
    }
    p.metrics[5] = Math.max(p.metrics[5], f.atk + f.def)
    p.metrics[3] = Math.max(p.metrics[3], p.chain)
  }
  function* victory(p, attack, over = 0) {
    const q = foe(p),
      f = p.field,
      n = f.skill,
      gear = f.gear,
      h = (i) => has(p, i)
    f.wins++
    if (n === 91) money(p, 1)
    if (n === 79) {
      yield* purge(p, true)
      yield* inspect(p, 2, '智慧女神')
    }
    if (attack) {
      p.kills++
      f.killed = true
      if (h(2) && p.attacks <= 2) relay(p, hex[2].name, 1, 0)
      if (h(6) && low(f) && elite(q.field.n) && use(p, 'horse')) relay(p, hex[6].name, 1, 0)
      if (matches(f, '雷霆')) {
        if (h(11) && over >= 3 && use(p, 'storm')) relay(p, hex[11].name, 0, 0, '穿透')
        if (h(29) && over >= 4) {
          q.shock = 2
          if (use(p, 'bolt', 3)) money(p, 1)
          relay(p, hex[29].name, 1, 0)
        }
        if (h(66) && over >= 4) {
          if (use(p, 'wave', 3)) money(p, 0, 1)
          relay(p, hex[66].name, 2, 0)
        }
      }
      if (matches(f, '烈焰')) {
        if (h(13) && use(p, 'blaze', 2)) relay(p, hex[13].name, 2, 0)
        if (h(68) && use(p, 'burn', 2)) {
          yield* burn(q)
          p.nextEquip = [oracle(68), 2, 1]
        }
      }
      if (gear.includes(105) && over >= 6) money(p, 1)
      if (gear.includes(109)) relay(p, name(109), 2, 0)
      if (gear.includes(120)) money(p, 1)
      switch (n) {
        case 1:
        case 5:
          if ((yield* roll(p)) >= 4) {
            if (q.gold || n === 5) money(p, 1)
            if (q.gold) money(q, -1)
            if (n === 5) reverse(p)
          }
          break
        case 15:
          money(p, 1)
          relay(p, name(n), 1, 0)
          break
        case 18:
          if (over >= 4) {
            money(p, 1)
            yield* purge(p)
          }
          break
        case 19:
          relay(p, name(n), 2, 0)
          break
        case 22:
        case 53: {
          const targets = []
          for (let i = 0; i < 2; i++) {
            const x = n === 22 ? yield* purge(p, true) : yield* recover(p, 0, 0, () => true, true)
            if (!x) break
            if (n === 22) buff(p, '吸收 · ' + name(x.n), 0, stats(x.n)[1])
            targets.push(x)
          }
          if (targets.length === 2) {
            if (n === 22) relay(p, name(n), 2, 2)
            else if (type(targets[0]) !== type(targets[1])) relay(p, name(n), 2, 1)
          }
          break
        }
        case 23:
          money(p, Math.floor(over / 8))
          break
        case 40:
          if (present(p, '烈焰')) yield* burn(q, true)
          else relay(p, name(n), 2, 0)
          break
        case 45: {
          const bonus = active(p, 55) || (h(51) && present(p, '烈焰') && present(p, '自然'))
          if (bonus) bond(p, 1)
          for (let i = 0; i < (bonus ? 2 : 1); i++) {
            yield* burn(q)
            yield* recover(p)
          }
          break
        }
        case 54:
          reverse(p, 1)
          break
        case 72: {
          const a = yield* roll(p),
            d = yield* roll(q)
          if (a > d) {
            money(p, 1, 1)
            relay(p, name(n), 2, 2)
          } else if (a === d) money(q, 1, 1)
          else if (yield* choose(p, name(n), '金币', '神恩')) money(p, 0, 1)
          else money(p, 1)
          break
        }
        case 83:
          if (q.deck.length) bottom(q, q.deck.shift())
          break
        case 84: {
          const x = yield* recover(p)
          if (x && type(x) === '冥府') enhance(x, '复苏 · ' + name(n), 1)
          break
        }
        case 85: {
          const x = yield* purge(p)
          relay(p, name(n), 2, 0)
          if (x && type(x) === '冥府') buff(p, skill(n), 1)
          break
        }
      }
    } else {
      if (n === 4 && f.wins === 1) relay(p, h(38) ? hex[38].name : name(n), h(38) ? 2 : 1, h(38) ? 0 : 1)
      if (n === 29) {
        yield* purge(p, true)
        relay(p, name(n), 0, 2)
      }
      if (n === 32) buff(p, '守擂 · ' + name(n), 1)
      if (n === 63) {
        buff(p, '守擂 · ' + name(n), 2, 0)
        if (f.wins === 2) {
          reverse(p)
          relay(p, name(n), 1, 1)
        }
      }
      if (n === 67 && present(p, '大地')) changeDefense(f, '回复 · ' + name(n), 1)
      if (n === 92) relay(p, name(n), 1, 1)
      if (h(10) && use(p, 'nectar', 2)) {
        buff(p, oracle(10), 0, 2)
        relay(p, hex[10].name, 0, 1)
      }
      if (matches(f, '大地')) {
        if (h(15) && use(p, 'earth')) relay(p, hex[15].name, 0, 2)
        if (h(33) && use(p, 'stonewall', 2)) {
          yield* burn(q)
          relay(p, hex[33].name, 2, 1)
        }
        if (h(69) && use(p, 'wall', 3)) {
          const x = yield* target(p, '盖亚之壁 · 回顶 +2/+2', p.exit.concat(p.deck.slice(-1)), true)
          if (x) {
            if (p.exit.includes(x)) revive(p, x, 2, 2, hex[69].name)
            else reverse(p, 2, hex[69].name)
          }
        }
      }
      if (matches(f, '海洋')) {
        if (h(12) && use(p, 'sea', 2)) enhance(p.deck.at(-1), oracle(12), 1)
        if (h(30) && use(p, 'engine', 3)) enhance(p.deck.at(-1), oracle(30), 2)
      }
      if (gear.includes(108) && f.def >= 5) yield* inspect(p, 2, '海皇鳞铠')
      if (gear.includes(111) && p.chariot < 3) {
        p.chariot++
        p.hand.push(take(gear, 111))
        p.metrics[1]++
        log(p, '日神战车 · 充能回手')
      }
      if (gear.includes(115)) {
        changeDefense(f, '回复 · ' + name(115), 1)
        relay(p, name(115), 0, 1)
      }
      if (gear.includes(119)) buff(p, '守擂 · ' + name(119), 1, 0)
    }
  }
  function* leave(p, attack) {
    const q = foe(p),
      f = p.field,
      x = f.card,
      n = f.skill,
      gear = f.gear
    let dest = 'bar'
    if (f.remove) {
      dest = 'remove'
      relay(p, name(3), 1, 1)
    }
    if (f.patient) relay(p, hex[1].name, 1, 0)
    if (n === 9 && gear.length) relay(p, name(n), 2, 0)
    if (attack) {
      if (n === 7) {
        yield* burn(q, true)
        if (on(q, 62)) relay(p, name(n), 2, 0)
      }
      if (n === 39) yield* burn(q, on(p, 45))
      if (n === 49) {
        const revived = yield* recover(p)
        enhance(revived, '本战 · ' + name(n), 1, 1, true)
      }
      if (n === 51 && (yield* purge(p, true)) && (yield* purge(p, true))) relay(p, name(n), 2, 1)
    } else {
      if (n === 31 && present(p, '海洋')) {
        yield* burn(q, true)
        if (!x.saved && (yield* choose(p, name(n), '进入结界', '沉底'))) {
          x.saved = true
          dest = 'bottom'
        }
      }
      if (n === 32 && f.wins) relay(p, name(n), 2, 2)
      if (n === 34 && f.hits >= 3) reverse(p, 2)
      if (n === 38 && (x.rebirth || 0) < 2) {
        dest = 'top'
        x.rebirth = (x.rebirth || 0) + 1
        enhance(x, skill(n), 1, 0)
      }
      if (n === 62) {
        dest = has(q, 45) ? 'exit' : 'enemy'
        relay(p, name(n), 2, 0)
      }
      if (
        n === 88 &&
        !p.used.dog &&
        all(p).some((y) => type(y) === '冥府') &&
        (yield* choose(p, name(n), '进入结界', '召回冥府'))
      ) {
        p.used.dog = true
        dest = 'remove'
        relay(p, name(n), 2, 2)
        const arr = all(p).filter((y) => type(y) === '冥府')
        for (const y of arr) {
          take(p.bar, y)
          take(p.exit, y)
        }
        p.deck.unshift(...arr)
        yield* inspect(p, arr.length, '刻耳柏洛斯')
      }
      if (n === 93 || n === 94) {
        yield* burn(q)
        relay(p, name(n), n === 93 ? 1 : 2, n === 93 ? 1 : 0)
        if (n === 94) relay(p, name(n), 0, 0, '穿透')
      }
      if (n === 95) yield* burn(q, true)
      if (gear.includes(102)) {
        dest = 'exit'
        relay(p, name(102), 1, 1)
      }
      if (gear.includes(107)) {
        dest = 'bottom'
        x.tide = true
      }
      if (gear.includes(119) && f.wins) relay(p, name(119), 1, 1)
      if (gear.includes(114)) {
        let won = 0
        for (let i = 0; i < f.hits; i++) if ((yield* roll(p)) >= 5) won++
        money(p, Math.min(4, won))
        if (won >= 2) relay(p, name(114), 2, 2)
      }
      if (has(p, 67) && matches(f, '海洋') && use(p, 'tideback', 2)) {
        dest = 'bottom'
        enhance(x, oracle(67), 3)
      }
    }
    if (n === 98) {
      dest = 'remove'
      relay(p, name(n), 0, 2)
    }
    if (n === 82 && grave(p) >= 4 && (yield* choose(p, name(n), '留守结界', '直接退场'))) {
      dest = 'exit'
      relay(p, name(n), 1, 1)
    }
    if (gear.length && has(p, 5) && use(p, 'beacon', 2)) relay(p, hex[5].name, 1, 1)
    for (const k of gear) {
      if (
        k === f.keep ||
        (has(p, 54) && gear.length >= 2 && use(p, 'arms')) ||
        (has(p, 60) && C[k].grade === '天' && use(p, 'temple'))
      ) {
        p.hand.push(k)
        p.metrics[1]++
        log(p, name(k) + ' · 充能回手')
      } else if (has(p, 43) && f.killed && use(p, 'recharge')) yield* spirit(p, raw(k), true)
      else p.spent.push(k)
    }
    if (x.n >= 100) {
      yield* spirit(p, x)
      dest = 'hand'
    }
    if (dest === 'bar' && has(p, 45) && use(p, 'prison')) {
      dest = 'exit'
      relay(p, hex[45].name, 1, 1)
    }
    if (dest === 'bar' && has(p, 64) && matches(f, '凡人') && use(p, 'mortal')) {
      dest = 'bottom'
      enhance(x, oracle(64), 3)
    }
    if (dest === 'bar' && has(p, 14) && matches(f, '自然') && use(p, 'nature')) dest = 'exit'
    if (dest === 'bar' && has(p, 19) && !p.used.charon && (yield* choose(p, '卡戎摆渡令', '保留', '直接退场'))) {
      p.used.charon = true
      dest = 'exit'
      relay(p, hex[19].name, 1, 1)
    }
    if (
      dest === 'bar' &&
      p.hero === 2 &&
      !(p.used.doctor >= 2) &&
      (yield* choose(p, '冥河摆渡医', '进入结界', '切离'))
    ) {
      use(p, 'doctor', 2)
      dest = type(x) === '冥府' && grave(p) >= 8 ? 'remove' : 'exit'
    }
    p.field = null
    if (dest === 'bar' || dest === 'enemy') yield* barrier(dest === 'bar' ? p : q, x, dest === 'enemy')
    if (dest === 'top') p.deck.unshift(x)
    if (dest === 'bottom') bottom(p, x)
    if (dest === 'exit' || dest === 'remove') yield* exit(p, x, dest === 'remove')
    yield* refresh(p)
  }
  function* damage(p, value) {
    const f = p.field,
      q = foe(p),
      n = f.skill
    let hit = value
    if (!has(p, 58) && !has(q, 58) && value > 0) {
      if (n === 67) hit = Math.ceil(hit / 2)
      if (n === 98) hit = Math.floor(hit / 2)
      if (n === 65) hit = Math.max(0, hit - 1)
      if (hit > 0 && f.gear.includes(119)) hit = Math.max(1, hit - 1)
      if (hit > 0 && has(p, 67) && matches(f, '海洋')) hit = Math.max(1, hit - 1)
      if (f.immune) {
        f.immune = false
        hit = 0
        log(p, '免疫首次伤害', 'block')
      }
      if (value !== hit) log(p, '伤害减免 · ' + (value - hit))
      if (n === 65 && !hit) yield* burn(q)
    }
    if (hit > 0) {
      f.hits++
      if (n === 34 && f.hits <= 4) money(p, 0, 1)
    }
    changeDefense(f, (b.overflow ? '穿透 · ' : '受伤 · ') + name(q.field.n), -hit)
    log(p, hit ? '受到 ' + hit + ' 点伤害' : '抵挡全部伤害', 'hit')
    return -f.def
  }
  b.sides = input.map((s, side) => {
    const deck = shuffle(s.deck, rand).map((n, uid) => ({ ...raw(n), uid }))
    const p = {
      ...s,
      hand: [...s.hand],
      side,
      deck,
      size: deck.length,
      bar: [],
      exit: [],
      spent: [],
      field: null,
      marks: [],
      draws: 0,
      attacks: 0,
      guards: 0,
      kills: 0,
      seas: 0,
      used: {},
      chain: 0,
      earned: 0,
      chariot: 0,
      metrics: [0, 0, 0, 0, 0, 0],
    }
    measure(p)
    return p
  })
  for (const p of b.sides) {
    if (p.hero === 0) yield* inspect(p, 2, '猫头鹰之瞳')
    if (has(p, 3)) yield* inspect(p, 2, '德尔斐低语')
    if (has(p, 16)) yield* inspect(p, 3, '神明微光', 1)
    if (has(p, 20)) yield* inspect(p, 3, '潮汐蓄水', 2)
    if (p.bet) relay(p, hex[23].name, p.bet, p.bet === 2 ? 1 : 0)
  }
  do {
    for (const p of b.sides) {
      yield* ask(p, 'roll', '掷骰决定先手', ['投掷骰子'])
      p.dice = yield* roll(p)
    }
  } while (b.sides[0].dice === b.sides[1].dice)
  const first = b.sides[Number(b.sides[1].dice > b.sides[0].dice)]
  let guard = (yield* ask(first, 'first', '你赢得先手抉择权', ['先手守擂', '先手攻擂'])) ? foe(first) : first
  b.guard = guard.id
  yield* reveal(guard, false)
  yield* ask(guard, 'stand', '守擂角色就位', ['确认守擂'])
  while (true) {
    b.turn++
    const p = foe(guard),
      q = guard
    p.chain = 0
    yield* reveal(p, true)
    const f = p.field
    yield* ask(p, 'attack', '确认本回合攻防', ['发动攻击'])
    log(p, name(f.n) + ' · 发动攻击', 'attack')
    let over = yield* damage(q, f.atk)
    if (over < 0) {
      log(q, name(q.field.n) + ' · 守擂成功', 'block')
      yield* victory(q, false)
      yield* leave(p, true)
    } else {
      let kills = 0
      do {
        log(p, '击破 · ' + name(q.field.n), 'kill', q.field.n)
        if (!kills) yield* victory(p, true, over)
        kills++
        if (f.gear.includes(104) && kills <= 4) money(p, 0, 1)
        yield* leave(q, false)
        if (!f.pierce || over <= 0) break
        p.metrics[4] = Math.max(p.metrics[4], kills)
        p.chain++
        b.overflow = over
        log(p, '穿透 · 溢出 ' + over + ' 点', 'pierce')
        yield* reveal(q, false, over)
        yield* ask(q, 'stand', '抵御穿透伤害', ['确认守擂'])
        over = yield* damage(q, over)
        b.overflow = 0
        if (over < 0) {
          log(q, '抵御穿透 · 守擂成功', 'block')
          yield* victory(q, false)
        }
      } while (over >= 0)
      if (over >= 0) {
        defend(p)
        guard = p
        b.guard = p.id
      } else yield* leave(p, true)
    }
    if (q.shock) {
      enhance(q.deck[0], '敌方 · ' + hex[29].name, 0, -q.shock)
      q.shock = 0
    }
    for (const s of b.sides) {
      yield* refresh(s)
      s.metrics[3] = Math.max(s.metrics[3], s.chain)
    }
  }
}

function valid(prompt, v) {
  if (prompt.kind === 'order') {
    const len = prompt.cards.length
    const legalKeep =
      prompt.maxKeep == null || (Number.isInteger(v?.keep) && v.keep >= 0 && v.keep <= prompt.maxKeep)
    return (
      legalKeep &&
      Array.isArray(v?.order) &&
      v.order.length === len &&
      range(len).every((i) => v.order.includes(i)) &&
      Number.isInteger(v.sink) &&
      (v.sink === -1 || (prompt.charge > 0 && v.sink >= 0 && v.sink < len))
    )
  }
  return (
    Number.isInteger(v) && v >= 0 && (prompt.kind === 'allocate' ? v <= prompt.points : v < prompt.options.length)
  )
}
// Quick duels start with a complete build. Use the visible choices and board
// to set up its combos, without peeking at either deck or the opponent's hand.
function quickChoice(prompt, p, enemy) {
  const { kind, label, options, cards, points } = prompt
  const f = p.field,
    attacking = f?.role === '攻'
  if (kind === 'first' && has(p, 66)) return 1
  if (kind === 'choose') {
    const second = options[1] || ''
    if (second === '召回冥府') return 1
    if (/^挥金/.test(second) && p.gold >= 10) return 1
    if (/^织底|^逆流/.test(second)) return 1
    if (/守财|黄金铁壁/.test(second) && !attacking) return 1
    if (label === '卡戎摆渡令' && !p.exit.length) return 1
  }
  if (kind === 'target') {
    if (label.startsWith('移植 · 选择结界')) return cards.length
    if (label.startsWith('丰饶之角')) {
      const spirit = cards.findIndex((n) => n >= 100)
      return spirit >= 0 ? spirit : cards.length
    }
    if (label.includes('回到牌顶') || label.includes('复制的角色')) {
      const value = (n) => n === 33 ? 16 : stats(n)[0] + stats(n)[1]
      return cards.reduce((best, n, i) => value(n) > value(cards[best]) ? i : best, 0)
    }
  }
  if (kind === 'allocate' && attacking && f.pierce) return points
  if (kind === 'equip') {
    const need = (enemy.field?.def || 0) - f.atk
    if (attacking && need <= 0 && !f.pierce && p.deck.length > 2) return cards.length
    const score = (n) => {
      if (n === 100) return 4
      if (n === 110 && p.bar.length) return 8
      if (n === 116 && !attacking) return 6
      return attacking ? C[n].equip.attack : C[n].equip.defense
    }
    const best = cards.reduce((top, n, i) => score(n) > score(cards[top]) ? i : top, 0)
    if (p.deck.length > 2 && (score(cards[best]) === 0 || (attacking && score(cards[best]) < need)))
      return cards.length
    return best
  }
}
export function botChoice(prompt, b) {
  const { kind, cards, points, options } = prompt
  const p = b.sides.find((s) => s.id === prompt.actor),
    enemy = b.sides[1 - p.side]
  if (p.quick) {
    const choice = quickChoice(prompt, p, enemy)
    if (choice != null) return choice
  }
  if (kind === 'order') {
    const order = range(cards.length).sort((i, j) => stats(cards[j])[1] - stats(cards[i])[1])
    return {
      order,
      sink: p.quick && prompt.charge && cards.length > 1 ? order[0] : -1,
      keep: prompt.maxKeep,
    }
  }
  if (kind === 'allocate')
    return p.field.role === '攻' ? Math.min(points, Math.max(0, (enemy.field?.def || 0) - p.field.atk)) : 0
  if (kind === 'equip' && p.field.role === '攻' && p.field.atk >= (enemy.field?.def ?? 0) && p.deck.length > 2)
    return cards.length
  if (kind === 'choose' && options.length > 1 && /铁壁|逆流|方阵|盾阵/.test(options[1]) && p.field?.role !== '攻')
    return 1
  return 0
}
export function replay(match, autoplay = false) {
  const b = { seq: 0, turn: 0, events: [], winner: null }
  const gen = fight(b, match.input, match.seed)
  try {
    let step = gen.next(),
      i = 0
    while (!step.done) {
      const prompt = step.value
      if (i === match.moves.length) {
        if (!autoplay) {
          b.prompt = prompt
          break
        }
        match.moves.push(botChoice(prompt, b))
      }
      const v = match.moves[i++]
      check(valid(prompt, v), '无效的战斗决策')
      if (i > 3000) throw Error('对局超出决策上限')
      step = gen.next(v)
    }
  } catch (e) {
    if (e !== end) throw e
  }
  match.state = b
  return b
}
export function makeMatch(players, auto = false) {
  const input = players.map((p) => ({
    id: p.id,
    hero: p.hero,
    quick: p.quick,
    capacity: p.capacity,
    hex: p.hex.slice(),
    gold: p.gold,
    grace: p.grace,
    bet: p.bet,
    hatched: p.hatched,
    will: p.will ?? Math.min(4, (p.played || 0) + (p.wins || 0)),
    nextPierce: p.nextPierce,
    deck: p.deck.concat(p.gear.filter((g) => g.spirit).map((g) => g.n)),
    hand: p.gear.filter((g) => !g.spirit).map((g) => g.n),
  }))
  const match = { input, seed: Math.floor(Math.random() * 4294967296), moves: [] }
  replay(match, auto)
  return match
}
export function submit(match, id, step, v) {
  check(match.state.prompt?.actor === id && step === match.moves.length, '当前不是你的行动时机，请同步对局')
  check(valid(match.state.prompt, v), '请选择有效操作')
  match.moves.push(v)
  replay(match)
}
export function battleView(m, id) {
  // Saved rooms from before source tracking can be inspected before the next move.
  const b = m.state.sides.some((s) => s.field && !s.field.buffs) ? replay({ ...m }) : m.state
  return {
    ...b,
    step: m.moves.length,
    prompt: b.prompt?.actor === id ? b.prompt : b.prompt ? { actor: b.prompt.actor, kind: 'wait' } : null,
    sides: b.sides.map((p) => ({
      id: p.id,
      field: p.field,
      deck: p.deck.length,
      hand: p.id === id ? p.hand : p.hand.length,
      spent: p.spent,
      bar: p.bar,
      exit: p.exit,
      gold: p.gold,
      grace: p.grace,
      marks: p.marks,
      limit: p.limit,
      slots: p.slots,
      dark: p.dark,
      darkLimit: p.darkLimit,
      dice: p.dice,
    })),
  }
}
