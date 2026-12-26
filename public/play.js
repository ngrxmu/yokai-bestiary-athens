import { deckSize as size, seatWarning, shopNote, oracleNote, rosterSummary, rosterOrder, stackPairs } from './strategy.js'
import {
  esc,
  data,
  card,
  back,
  icon,
  button as btn,
  simple,
  crest,
  star,
  avatar,
  portrait,
  heading,
  money,
  usageData,
  usageMarks,
} from './ui.js'
import { fmt } from './keywords.js'
import { buffBadge } from './buffs.js'
export const ui = { tab: 'shop', skip: null, returnR: null, order: [], sink: -1, flip: -1, grouped: false, skipSwap: false }
const list = (n) => Array.from({ length: n }, (_, i) => i)
const player = (g, id) => (id === 6 ? g.mirror : g.players.find((p) => p.id === id))
const user = (g, id) => esc(player(g, id)?.name)
const opponent = (g) => g.pairs?.find((arr) => arr.includes(g.me.id))?.find((id) => id !== g.me.id)
const big = (act, label, disabled = false) => btn(act, label, '', 'big gold', disabled)
const choiceLabel = (pr, i, title) => {
  const ids = pr.cards
  const copy =
    ids.indexOf(ids[i]) === ids.lastIndexOf(ids[i])
      ? ''
      : ' · ' + ids.slice(0, i + 1).filter((n) => n === ids[i]).length
  return `<span>${title}${copy}</span>${usageMarks(pr.usage?.[i])}`
}
const entry = (pr, i, c, action) => {
  const n = pr.cards[i]
  return `<button ${data(action, action === 'option' ? i : n)} ${usageData(pr.usage?.[i])} data-card="${n}" class="mini">${portrait(c.cards[n].art)}${choiceLabel(pr, i, c.cards[n].name)}</button>`
}
const zoneCard = (c, n, usage) =>
  `<div class="zone-card" ${usageData(usage)}>${card(c.cards[n])}${usageMarks(usage)}</div>`
export function heroData(h, build) {
  const start = build || h.startingResources
  return `<h3>${h.codename} · ${h.name}</h3><small>${h.playstyle}</small><h4>契约之力 · ${fmt(h.contractPower.name)}${build?.groups ? '（预组关闭）' : ''}</h4><p>${fmt(h.contractPower.description)}</p>
  <div class="row">${money(start.gold)}<small>结界 ${start.barrierSlots} 席</small>${btn('detail', h.exclusiveArtifact.name, h.relic, 'tiny')}</div>`
}
function lobby(g, c, live) {
  const p = g.me,
    host = p.id === g.host
  const ready = g.players.every((x) => x.id === g.host || x.ready)
  return `<main class="lobby centerstage">
  ${heading('选择契约者', '六人联赛　·　十二战积分赛　·　四强争冠')}
  <div class="roster">${c.heroes
    .map((h, i) => {
      const x = g.players.find((o) => o.hero === i)
      const statsAttr =
        x && !x.bot && x.opyUsername
          ? ` <span class="opy-ps-clickable" data-opy-username="${esc(x.opyUsername)}" data-opy-name="${esc(x.name)}" title="点击查看 ${esc(x.name)} 的各游戏胜率" style="margin-left:4px;font-size:12px">📊</span>`
          : ''
      return `<div class="hero ${i === p.hero ? 'mine' : x ? 'taken' : ''}">
      <button class="heroimg" ${data('hero', i)}>${portrait(h.art)}<b>${h.codename}</b><small>${h.name}</small>${i === p.hero ? '<em>我的契约</em>' : ''}</button>
      <button class="owner" ${data('heroInfo', i)}>${x ? (g.host === x.id ? icon('crown', 17) : x.ready ? icon('check', 17) : '') + (live.split(',').includes(String(x.id)) ? '' : '离线 · ') + esc(x.name) : '查看契约 ' + icon('next', 13)}</button>${statsAttr}</div>`
    })
    .join('')}</div>
  <div class="herodesc paper">${heroData(c.heroes[p.hero])}</div>
  <div class="row center">${btn('copy', icon('copy', 17) + ' 邀请好友 · ' + g.players.length + '/6')}
    ${host ? big('start', ready ? '开始游戏' : '等待准备', !ready) : big('ready', p.ready ? '取消准备' : '确认准备')}</div></main>`
}
const tincture = { 白银: '#cce4fa', 黄金: '#f4cb7a', 棱彩: '#ebb2ff' }
// Icons describe the actual school, independent of catalog order.
const hicon = (i) =>
  [
    'bolt',
    'wave',
    'flame',
    'leaf',
    'shield',
    'sword',
    'star',
    'moon',
    'wave',
    'leaf',
    'coin',
    'coin',
    'shield',
    'coin',
    'refresh',
    'sword',
    'shield',
    'flame',
    'fight',
    'cards',
    'forge',
    'gem',
    'eye',
    'shield',
    'crown',
    'leaf',
    'flame',
    'refresh',
    'wave',
    'temple',
    'eye',
    'bolt',
    'wave',
    'star',
    'coin',
    'coin',
    'coin',
    'shield',
    'sword',
    'fight',
    'coin',
    'forge',
    'gem',
    'forge',
    'crown',
    'temple',
    'gem',
    'dice',
    'forge',
    'flame',
    'sword',
    'eye',
    'shield',
    'bolt',
    'wave',
    'flame',
    'leaf',
    'shield',
    'moon',
    'star',
    'refresh',
    'temple',
    'coin',
    'forge',
    'people',
    'sword',
    'crown',
    'fight',
    'temple',
    'gem',
    'crown',
    'star',
    'eye',
    'crown',
    'shield',
    'moon',
    'eye',
    'flame',
  ][i]
function draft(g, c) {
  const p = g.me
  return `<main class="centerstage oracle" style="--accent:${tincture[g.tier]}">${heading('奥林匹斯神谕', g.tier + '阶　·　选择一项强化，持续至本局结束')}
    <div class="oracles">${p.options
      .map((i) => {
        const h = c.hex[i]
        const note = oracleNote(c, p, i)
        return `<article class="oracle-card" style="--slot:${p.options.indexOf(i)}"><small>${h.category}</small>
      <i>${icon(hicon(i), 43)}</i><h3>${h.name}</h3><p>${fmt(h.effect)}</p>
      ${note ? '<div class="oracle-note">' + esc(note) + '</div>' : ''}
      <button class="oracle-accept"  ${data('draft', i)} aria-label="接受神谕 · ${esc(h.name)}">${star} 接受神谕 ${star}</button></article>`
      })
      .join('')}</div>
    ${btn('redraft', icon('refresh', 18) + ' 刷新神谕　' + p.reroll + ' 次', '', '', !p.reroll)}</main>`
}
function pack(g, c) {
  const p = g.me
  const can = p.revealed.length === 6
  const complete = can && ui.skip !== null && ui.returnR !== null
  return `<main class="centerstage pack">${heading('启程之礼', can ? 'N 与 R 各选一张退回，留下四张启程' : '逐张点击牌背，翻开你的启程包　' + p.revealed.length + ' / 6')}
    <div class="packcards">${p.pack
      .map((n, i) => {
        const skipped = ui.skip === i || ui.returnR === i
        return `<div class="packitem ${skipped ? 'skip' : ''}">
        ${n == null ? back('unseal', i) : card(c.cards[n], 'skip', i, ui.flip === i ? 'flipped' : '')}
        ${n == null ? '<small>' + (i < 3 ? 'N' : 'R') + ' ・ 点击翻开</small>' : `<div class="row center">${btn('detail', icon('eye', 17) + ' 详情', n, 'tiny')}${btn('skip', skipped ? '退回' : '保留', i, 'tiny')}</div>`}</div>`
      })
      .join('')}</div>
    <small>退回公共池　N ${Number(ui.skip !== null)} / 1　　 R ${Number(ui.returnR !== null)} / 1</small>
    ${big('take', '确认收下 2 N + 2 R', !complete)}</main>`
}
export function perks(p, c) {
  return p.hex
    .map(
      (i) =>
        `<button class="perk" ${data('hexInfo', i)} style="color:${tincture[c.hex[i].tier]}">${icon(hicon(i), 15)} ${c.hex[i].name}</button>`,
    )
    .join('')
}
function shop(g, c) {
  const p = g.me
  const free = p.temp + p.tickets
  const { gold } = p.refreshCost
  const limit = p.patience || (!free && p.gold < gold)
  return `<div class="shopbody">
  <div class="shelf" data-scroll="shelf">${p.shop
    .map((s, i) => {
      if (!s) return `<div class="sold">${star}已购入</div>`
      const note = shopNote(c, p, s.n)
      return `<div class="slot">${card(c.cards[s.n])}<span class="slot-note">${esc(note)}</span>
      <div class="buy">${btn('buy', s.capped ? '持有已满' : '购买 ' + money(s.price), i, 'gold', p.patience || s.capped || p.gold < s.price)}</div>
    </div>`
    })
    .join('')}</div>
  <aside class="shoptools">
    <span class="rarity-meter">${Object.entries(c.odds[g.round - 1].digitalRarityOddsPct)
      .filter(([, v]) => v)
      .map(([k, v]) => '<b class="rate-' + k + '">' + k + ' ' + v + '%<i style="width:' + v + '%"></i></b>')
      .join('')}</span>
    ${btn('refresh', icon('refresh', 18) + ' 刷新 ' + (free ? '免费 ×' + free : money(gold)), '', '', limit)}
    <small>限时券 ${p.temp} · 永恒券 ${p.tickets}</small>
    ${g.round >= 4 ? '<small>天命保底 ' + p.miss + '/3' + (p.miss === 3 ? ' · 下次必出 SSR' : '') + '</small>' : ''}
    ${p.patience ? '<em>隐忍生效中</em>' : ''}
  </aside></div>`
}
function arsenal(g, c) {
  const p = g.me
  return `<div class="arsenal" data-scroll="arsenal">${p.gear
    .map(
      ({ n, spirit }, i) => `<div class="gearitem">
    ${card(c.cards[n])}<div><em>${c.cards[n].name}</em>
      <p>${spirit ? '洗入牌库 · 器灵' : '留在手牌 · 装备'}</p>
      ${btn('spirit', spirit ? '改为装备' : '改为器灵', i, 'tiny gold')}${c.cards[n].grade === '地' ? btn('sellGear', '卖出 +2', i, 'tiny') : ''}
      </div>
  </div>`,
    )
    .join('')}</div>`
}
function marketScreen(g, c) {
  const p = g.me,
    next = opponent(g),
    at = g.priority[0]
  if (p.reward?.length)
    return selection(
      c,
      p.stage === 'starter' ? '启程神器' : '神谕赐礼',
      p.stage === 'starter'
        ? '免费挑选一把地级神器。本局每种限领或购买一次。'
        : '还可免费领取 ' + p.rewardCount + ' 项',
      p.reward,
      'reward',
    )
  const candidates = g.candidates?.map((id) => (id === 6 ? '幻影镜像' : user(g, id)))
  const matchup =
    candidates?.length > 1
      ? '候选对手 · ' + candidates.join('、')
      : '下一战　VS　' + (candidates?.[0] ?? user(g, next))
  const excess = p.gear.length - 1 > p.gearLimit
  const summary = rosterSummary(p)
  const overDeck = c.maxLeagueDeckSize != null && size(p) > c.maxLeagueDeckSize
  const roster = g.players.filter((x) => x.stage !== 'spectator')
  const count = roster.filter((x) => x.ready).length + ' / ' + roster.length
  return `<main class="market">
    <div class="markethead"><div class="row"><button ${data('heroInfo', p.hero)}>${avatar(122 + p.hero)}</button><div>
    <h2>${g.playoff ? '四强终极备战 · +' + c.playoffGold + ' 金' : g.sub === 2 ? '中场整备' : c.odds[g.round - 1].phaseName.split('（')[0]}</h2><small class="matchup">${matchup}</small></div></div>
    <div class="passives">${perks(p, c)}</div>
    <div class="wallet">${money(p.gold)} <span>${icon('shield', 17)} ${p.capacity} 席</span></div></div>
    ${at != null ? `<div class="priority">限量购权　${user(g, at)} 优先铸造天级神器 ${g.priority.includes(p.id) ? btn('pass', '放弃优先', '', 'tiny') : ''}</div>` : ''}
    <div class="marketbox">
    <div class="marketnav">
     <button ${data('mtab', 'shop')} class="tab ${ui.tab === 'shop' ? 'selected' : ''}">${icon('temple', 19)} 神谕商店</button>
     <button ${data('mtab', 'gear')} class="tab ${ui.tab === 'gear' ? 'selected' : ''}">${icon('gem', 19)} 我的神器 · ${p.gear.length - 1}/${p.gearLimit} + 专属</button>
     <button ${data('forge')} class="tab">${icon('forge', 19)} 锻造工坊</button>
    </div>
    ${ui.tab === 'shop' ? shop(g, c) : arsenal(g, c)}
    </div>
    <div class="deckhead"><h3>出战 <em>${size(p)} 张</em></h3><small>上限 ${c.maxLeagueDeckSize} · ${summary.names} 种角色 · ${summary.clearing} 张可腾席 · ${size(p) - p.deck.length} 件器灵${p.clones ? ' · 泥偶 ×' + p.clones : ''}${p.hero === 4 && !p.sought ? ' · 点牌求购' : ''}</small>
    <div class="deckactions">${btn('roster', '构筑分析', '', 'tiny')}${btn('groupDeck', ui.grouped ? '原顺序' : '按神域', '', 'tiny')}${btn('mtab', ui.tab === 'shop' ? '调整器灵' : '返回商店', ui.tab === 'shop' ? 'gear' : 'shop', 'tiny')}</div></div>
    <div class="deckline" data-scroll="deck">${rosterOrder(c, p, ui.grouped).map(({ n, i }) => card(c.cards[n], 'manage', i)).join('')}${p.gear.map((o, i) => (o.spirit ? card(c.cards[o.n], 'mtab', 'gear') : '')).join('')}</div>
    <div class="marketfoot">
      <span>${count} 人已准备</span>
      ${excess ? '<em>暂存位有神器，请先铸造或回收</em>' : p.overflow != null ? '<em>请出售超限的' + c.cards[p.overflow].name + '</em>' : overDeck ? '<em>出战牌库超出 ' + c.maxLeagueDeckSize + ' 张上限，请出售多余角色或将器灵移回手牌</em>' : !size(p) ? '<em>出战牌库为空，无牌可翻时将判负</em>' : g.playoff ? '<span class="locknote">锁定后无法更改，淘汰赛每场以 ' + p.gold + ' 金开战</span>' : '<small>全员就绪后揭晓对手</small>'}
      ${big('ready', g.playoff ? '锁定牌组' : p.ready ? '取消准备' : '准备迎战', excess || p.overflow != null || overDeck || (p.ready && g.playoff))}
    </div>
    ${p.ready ? `<div class="waitready"><h2>等待其他契约者</h2><p>${count} 已就绪</p>${g.playoff ? '牌组已锁定 · 开战 ' + p.lockGold + ' 金' : btn('ready', '取消准备')}</div>` : ''}
  </main>`
}
function playerBar(g, c, s) {
  const p = player(g, s.id)
  const title = g.me.quick ? (g.trialDecks?.[p.id] ?? c.quickDecks[p.hero]).name : c.heroes[p.hero].codename
  const warning = seatWarning(s)
  return `<div class="playerbar ${g.battle.prompt?.actor === s.id ? 'acting' : ''}"><button class="identity" data-player="${p.id}" ${data('heroInfo', p.hero)}>${avatar(122 + p.hero)}<span><b>${esc(p.name)}</b><small>${esc(title)}</small></span></button>${money(s.gold)}
  <div class="energies"><span>${icon('bolt', 15)}${fmt('雷荷')} ${s.lightning}</span><span>${icon('wave', 15)}${fmt('潮汐')} ${s.tide}</span></div>
  <div class="passives" data-seat="${p.id}">${perks(p, c)}</div>
  <button ${data('zone', s.id + ':bar')}>${icon('shield', 18)} 结界 <em class="${warning ? 'danger' : ''}">${s.slots}/${s.limit}</em>${warning ? '<span class="seat-warning">' + warning + '</span>' : ''}</button>
  <button ${data('zone', s.id + ':exit')}>${icon('moon', 18)} 退场 <em>${s.exit.length}</em></button>
  <button ${data('zone', s.id + ':hand')}>${icon('gem', 18)} 神器 ${Array.isArray(s.hand) ? s.hand.length : s.hand}</button></div>`
}
function fighter(g, c, s) {
  const b = g.battle,
    f = s.field,
    watching = !b.sides.some((x) => x.id === g.me.id),
    own = s.id === g.me.id,
    can = own && b.prompt?.kind === 'flip' && s.deck > 0
  const role = b.guard == null ? '' : (f?.role ?? (b.guard === s.id ? '守' : '攻'))
  const pile = !s.deck
    ? `<button class="slotempty empty-deck" ${data('deckInfo', s.id)}>牌库已空</button>`
    : s.top != null
      ? card(c.cards[s.top], can ? 'reveal' : 'deckInfo', s.id)
      : back(can ? 'reveal' : 'deckInfo', s.id)
  const hp = f ? Math.round((100 * Math.max(0, f.def)) / Math.max(1, f.max)) : 0
  const effect = f?.golden
    ? 'golden'
    : f?.stone
      ? 'petrified'
      : f?.immune
        ? 'protected'
        : f?.silent
          ? 'silenced'
          : ''
  return `<div class="fighter ${own || (watching && b.sides[0] === s) ? 'own' : 'other'}">
    <div class="fightertitle">${role ? icon(role === '守' ? 'shield' : 'sword', 19) + ' ' + role + '擂方' : s.dice ? icon('dice', 19) + ' ' + s.dice + ' 点' : ['semi', 'final'].includes(g.playoff) ? '常规赛 #' + (g.seeds.indexOf(s.id) + 1) : icon('dice', 19) + ' 等待掷骰'} · ${watching ? user(g, s.id) : own ? '我方' : '对方'}</div>
    <div class="battlecards">
      <div class="pile ${can ? 'active' : ''}">${pile}<span>${s.inverted ? '底翻' : '牌库'} · ${s.deck}${usageMarks(s.topUsage)}</span></div>
      <div class="inplay ${effect}" data-field="${s.id}" data-domain="${f ? c.cards[f.n].category : ''}">${f ? card(c.cards[f.n], 'detail', f.n, 'foil', f) : `<div class="slotempty" ${can ? data('reveal') : ''}>${crest}<small>${can ? '点击翻牌' : '登场区'}</small></div>`}${f ? `<div class="health ${hp < 32 ? 'critical' : ''}" role="meter" aria-label="剩余防御" aria-valuenow="${Math.max(0, f.def)}" aria-valuemin="0" aria-valuemax="${f.max}" style="--def:${hp}%;--ticks:${Math.min(24, f.max)}"></div>` : ''}</div>
    </div>
    <div class="badges">${buffBadge(f, s.id)}${usageMarks(f?.usage)}${
      f
        ? [
            f.pierce ? '穿透' : '',
            f.immune ? '免疫' : '',
            f.silent ? '沉默' : '',
            f.twice ? '双倍登场' : '',
            f.stone ? '石化' : '',
            f.golden ? '纯金雕像' : '',
            f.lock ? '深海锁伤' : '',
            f.mud ? '泥沼' : '',
            f.role === '攻' && f.heavy ? '重装 +' + f.heavy : '',
          ]
            .filter(Boolean)
            .map((x) => '<em>' + fmt(x) + '</em>')
            .join('') +
          f.gear
            .map(
              (n, i) =>
                `<span ${usageData(f.gearUsage?.[i])}>${btn('detail', c.cards[n].name, n, 'tiny')}</span>`,
            )
            .join('')
        : ''
    }
    ${s.marks.length ? '<small>' + fmt('接力 ' + s.marks.map((m) => m.label).join(' · ')) + '</small>' : ''}</div>
  </div>`
}
function outcome(g) {
  const b = g.battle
  const side = !b.sides.some((s) => s.id === g.me.id)
    ? user(g, b.sides.find((s) => s.id !== b.winner).id) + ' · '
    : b.winner === g.me.id
      ? '对方'
      : '我方'
  return `<p class="outcome">${side}${esc(b.reasonDetail || b.reason)}。</p>`
}
function targetNote(pr, i, source) {
  if (pr.label.endsWith('选择技能来源')) {
    const text = source.skill.includes('【登场】') ? '登场技按条件发动' : '无登场技 · 溢流 +2/+2'
    return `<span class="move-note">${text}</span>`
  }
  const seat = pr.seats?.[i]
  if (!seat) return ''
  const effect = seat.frees
    ? pr.incoming == null ? '腾 1 席' : '原席可腾空，换入牌另计'
    : '同席余 ' + seat.left + ' 张'
  return `<span class="move-note${seat.frees ? ' frees' : ''}">${effect}</span>`
}

function promptArea(g, c) {
  const pr = g.battle.prompt,
    b = g.battle
  if (!pr) {
    if (b.winner == null || !b.reason)
      return '<div class="command waiting"><h3>正在处理战斗效果<span></span></h3></div>'
    return `<div class="command verdict" role="status"><h3>${!b.sides.some((s) => s.id === g.me.id) ? user(g, b.winner) + ' 获胜' : b.winner === g.me.id ? '胜利' : '落败'} · ${esc(b.reason)}</h3>
      ${outcome(g)}
      ${g.phase === 'battle' ? btn('rank', '等待其他擂台 · 查看进度', '', 'tiny') : ''}</div>`
  }
  const { actor, kind, options, cards } = pr
  const field = b.sides.find((s) => s.id === actor)?.field
  const label = fmt(pr.label)
  if (kind === 'wait')
    return `<div class="command waiting"><h3>等待 ${user(g, actor)} 行动<span></span></h3><small>可点击场上卡牌查看技能</small></div>`
  if (kind === 'peek')
    return `<div class="command extended"><h3>${label}</h3><div class="optioncards">${cards.map((n, i) => entry(pr, i, c, 'detail')).join('')}</div><div class="row center">${options.map((v, i) => btn('option', esc(v), i, i ? '' : 'gold')).join('')}</div></div>`
  if (kind === 'order') {
    const order = ui.order
      .concat(list(cards.length).filter((i) => !ui.order.includes(i)))
      .filter((i) => i !== ui.sink)
    return `<div class="command extended"><div class="cmdtitle"><h3>${label}</h3><small>依次点击排序，左侧数字为顺序</small></div><div class="optioncards" data-scroll="order">
    ${cards
      .map(
        (
          n,
          i,
        ) => `<div ${usageData(pr.usage?.[i])}><button class="choicepic ${ui.order.includes(i) ? 'picked' : ''}" data-card="${n}" ${data('order', i)}>${portrait(c.cards[n].art)}<b>${ui.sink === i ? '底' : order.indexOf(i) + 1}</b>${choiceLabel(pr, i, c.cards[n].name.split('·').at(-1))}</button>
      ${pr.canSink ? btn('sink', ui.sink === i ? '取消' : '潜航', i, 'tiny') : ''}${btn('detail', icon('eye', 15), n, 'tiny plain')}</div>`,
      )
      .join('')}</div>
      <div class="row">${btn('reset', '重排')}${btn('sorted', '确认顺序', '', 'gold')}</div></div>`
  }
  if (kind === 'target' || kind === 'equip')
    return `<div class="command extended"><div class="target-title"><h3>${label}</h3>
    ${pr.incoming != null ? '<small>刚翻开 ' + esc(c.cards[pr.incoming].name) + '，换防时先入结界</small>' : ''}
    ${pr.label.startsWith('方阵换防') ? btn('pauseSwap', '本战跳过换防', '', 'tiny') : ''}
    ${pr.label.startsWith('拟态') ? (field?.origin === 97
      ? '<small>保留 6/6，登场技结算两次，通常离场进退场区</small>'
      : '<small>保留 4/4，通常首次战败潜航，再次战败进退场区</small>') : ''}
    ${pr.label.startsWith('效仿') ? '<small>保留本体，只结算目标的登场技</small>' : ''}
    ${pr.label.startsWith('重塑') ? '<small>改用目标的基础攻防与技能，保留已有加成</small>' : ''}</div>
    <div class="optioncards" data-scroll="targets">${cards.map((n, i) => `<div ${usageData(pr.usage?.[i])}>${pr.tags?.[i] ? '<small class="origin-tag">' + esc(pr.tags[i]) + '</small>' : ''}${entry(pr, i, c, 'option')}${targetNote(pr, i, c.cards[n])}${btn('detail', '查看详情', n, 'tiny plain')}</div>`).join('')}</div>
    ${options.length > cards.length ? btn('option', options.at(-1), cards.length, 'gold') : ''}</div>`
  const sign =
    kind === 'roll'
      ? 'dice'
      : kind === 'flip'
        ? 'cards'
        : kind === 'stand'
          ? 'shield'
          : kind === 'attack'
            ? 'fight'
            : 'star'
  return `<div class="command"><h3>${label}</h3><div class="row center">${options.map((t, i) => btn('option', icon(sign, 20) + esc(t), i, 'big ' + (!i ? 'gold' : ''))).join('')}</div></div>`
}
function log(g, short = false) {
  const events = g.battle.events.slice(short ? -4 : 0).reverse()
  return (
    events
      .map(
        (e) =>
          `<div class="event ${e.fx}"><small>${g.playoff ? user(g, e.actor) : e.actor === g.me.id ? '我方' : '对方'}</small> ${short ? esc(e.text) : fmt(e.text)} ${e.n != null && !short ? btn('detail', icon('eye', 14), e.n, 'tiny plain') : ''}</div>`,
      )
      .join('') || '<small>战报将在这里显示</small>'
  )
}
function battle(g, c) {
  const b = g.battle,
    p = b.sides.find((x) => x.id === g.me.id) ?? b.sides[0],
    q = b.sides.find((x) => x !== p)
  const offense = [p, q].find((s) => s.field?.role === '攻')?.field
  const defense = [p, q].find((s) => s.field?.role === '守')?.field
  const duel =
    offense && defense && !b.overflow
      ? `<span class="clash" aria-label="当前攻击与剩余防御">${icon('sword', 15)} ${offense.atk + (offense.heavy || 0)}<b></b>${icon('shield', 15)} ${Math.max(0, defense.def)}</span>`
      : star
  return `<main class="battle${g.me.quick ? ' quick-duel' : ''}">
    ${playerBar(g, c, q)}
    <section class="arena">
      ${fighter(g, c, p)}<div class="versus"><small>${b.turn ? '回合 ' + b.turn : '战前准备'}</small><strong>VS</strong>${b.overflow ? '<em>' + fmt('穿透') + ' ' + b.overflow + '</em>' : duel}</div>${fighter(g, c, q)}
    </section>
    ${playerBar(g, c, p)}
    <div class="dashboard">${promptArea(g, c)}<button class="log" ${data('log')}><h4>擂台战报 ${icon('next', 15)}</h4>${log(g, true)}</button></div>
  </main>`
}
function selection(c, title, hint, items, act, allowed = items) {
  return `<main class="centerstage selection">${heading(title, hint)}
    <div class="reward">${items.map((n) => `<div>${card(c.cards[n])}${btn(act, '领取', n, 'gold', !allowed.includes(n))}</div>`).join('')}</div></main>`
}
function supply(g, c) {
  const { queue, rarity, offers, choices } = g.supply
  const mine = choices.length > 0
  const title = rarity === '地' ? '地级神器补给' : rarity + ' 逆序选秀'
  const hint = mine
    ? rarity === '地'
      ? '所有人同时选择 · 免费领取一件未获得过的神器'
      : '轮到你免费选取一张'
    : rarity === '地' ? '等待其余玩家领取' : '等待 ' + user(g, queue[0]) + ' 选择'
  const items = rarity === '地' ? choices : offers
  if (!items.length) return `<main class="centerstage">${heading(title, hint)}${rankList(g, c)}</main>`
  return selection(c, title, hint + '　·　剩余 ' + queue.length + ' 人', items, 'claim', choices)
}
export function recapMarkup(r, c) {
  if (!r) return ''
  const names = (ns) => ns.map((n) => esc(c.cards[n].name)).join('、')
  const note = (e, label) => e ? `<span>第 ${e.turn} 回合 · ${label} ${esc(c.cards[e.n].name)}</span>` : ''
  return `<div class="battle-recap">
    <strong>余牌 ${r.remaining} 张　结界 ${r.slots}/${c.barrierSlots} 席　角色登场 ${r.roles - r.unplayed}/${r.roles}</strong>
    ${note(r.lastClear, '最近腾席')}${note(r.lastSeat, r.lastSeat?.forced ? '被迫新开席' : '最近新开席')}
    ${r.missed.length ? '<span>未登场的 SSR / SP　' + names(r.missed) + '</span>' : ''}
    ${r.inHand.length ? '<span>结束时仍在手中　' + names(r.inHand) + '</span>' : ''}
  </div>`
}

function results(g, c) {
  const b = g.battle,
    p = g.me,
    won = p.id === b.winner,
    end = g.phase === 'end',
    rank = g.ranking.indexOf(p.id)
  const h = !g.playoff && g.mode !== 'quick' ? p.history.at(-1) : null
  const next =
    g.playoff === 'semi'
      ? '进入总决赛'
      : g.playoff || (g.round === 6 && g.sub === 2)
        ? '晋级结算'
        : g.sub === 1
          ? '中场整备'
          : [2, 4].includes(g.round)
            ? '逆序选秀'
            : '领取神器'
  const title = end && g.mode !== 'quick' ? c.titles[rank].title : won ? '擂台胜利' : '擂台落败'
  const participating = b.sides.some((s) => s.id === p.id)
  return `<main class="centerstage results">${crest}
    ${heading(!participating && !end ? '擂台战果' : title, user(g, b.winner) + ' 获胜　·　' + esc(b.reason) + '　·　' + b.turn + ' 回合')}
    <div class="resultstats paper">
    ${h ? `<h3>${won ? '胜利' : '落败'}　<em>+${h.delta[0]} VP</em></h3>` : g.playoff ? `<h3>常规赛 #${g.seeds.indexOf(p.id) + 1}　·　${end ? '最终第 ' + (rank + 1) + ' 名' : g.tables.map((t) => user(g, t.winner) + ' 晋级').join('　')}</h3>` : ''}
    ${outcome(g)}
    ${recapMarkup(b.recap, c)}
    ${h ? `<div class="row center">${money((h.delta[1] >= 0 ? '+' : '') + h.delta[1])} ${h.bonus.map((t) => '<em>' + t + '</em>').join('')}</div>` : ''}</div>
    ${g.mode !== 'quick' ? rankList(g, c) : ''}
    ${h && p.played === 1 ? '<small>可在顶部开启「自动推进」，装备和技能仍由你选择。</small>' : ''}
    <div class="row center">${btn('log', '擂台战报')}${g.mode === 'quick' ? btn('newTrial', '再选流派') : ''}${end ? big('home', '返回主界面') : p.spoils ? '<small>完胜战利品</small>' + btn('next', '永恒刷新券 ×1', 'ticket', 'gold') + btn('next', '下轮神器减 2 金', 'discount') : big('next', p.ready ? '等待其他玩家' : next, p.ready)}</div></main>`
}
function rankList(g, c) {
  const fourth = player(g, g.ranking[3])
  const remaining = c.winVP.flatMap((n) => [n, n]).slice(g.me.played).reduce((a, b) => a + b, 0)
  const progress = !g.playoff && fourth && g.phase !== 'end' ?
    `<p class="race">${g.players.length === 4 ? '全员晋级 · 争夺高种子' : '当前第四名 ' + fourth.score + ' VP'}　·　你还可争取 ${remaining} VP</p>` : ''
  return `${progress}<div class="ranking">${g.ranking
    .map((id, i) => {
      const p = player(g, id)
      const statsPill =
        !p.bot && p.opyUsername
          ? ` <span class="opy-ps-clickable" data-opy-username="${esc(p.opyUsername)}" data-opy-name="${esc(p.name)}" title="点击查看 ${esc(p.name)} 的 OpenPlayYard 各游戏胜率">📊</span>`
          : ''
      return `<div class="rankline ${g.me.id === id ? 'mine' : ''}"><em>${i + 1}</em>${avatar(122 + p.hero)}<span>${esc(p.name)}${p.bot ? '<small> 人机</small>' : ''}${statsPill}</span>${g.phase === 'end' ? '<small>' + c.titles[i].title + '</small>' : `<div class="passives">${perks(p, c)}</div>`}
      <small>${p.wins} 胜 ${p.played - p.wins} 负 ${!g.playoff && p.streak >= 4 ? '· 悬赏' : ''}</small><b>${p.score} VP</b></div>`
    })
    .join('')}</div>`
}
export function stage(g, c, live, finishing = false) {
  switch (g.me.stage) {
    case 'lobby':
      return lobby(g, c, live)
    case 'draft':
      return g.me.reward?.length ? marketScreen(g, c) : draft(g, c)
    case 'pack':
      return g.me.reward?.length ? marketScreen(g, c) : pack(g, c)
    case 'supply':
      return supply(g, c)
    case 'spectator':
      return g.battle
        ? battle(g, c)
        : `<main class="centerstage">${heading('常规赛结束', '四强正在进行终极备战，锁牌后可观战。')}${rankList(g, c)}</main>`
    case 'starter':
    case 'market':
      return marketScreen(g, c)
    case 'battle':
      return battle(g, c)
    case 'result':
    case 'end':
      if (!finishing && !g.battle.prompt && g.battle.winner != null && g.battle.reason) return results(g, c)
      return battle(g, c)
  }
}
export function playPanel(g, c, m, modal) {
  const p = g.me,
    i = Number(m.arg),
    n = p.deck[i]
  switch (m.type) {
    case 'start':
      return modal(
        '补齐空位',
        `<p>当前有 ${g.players.length} 名真人玩家。空余的 ${6 - g.players.length} 个席位可由人机补齐。</p>${g.players.length === 4 ? '<p>四人紧凑局全员晋级，常规赛争夺选攻守与整理牌顶的种子特权。</p>' : g.players.length === 5 ? '<p>五人镜像局每战一人挑战相邻排名的幻影。前四名晋级。</p>' : ''}${btn('fill', '补齐并开始', '', 'gold widebtn')}${[4, 5].includes(g.players.length) ? btn('compact', g.players.length === 4 ? '四人紧凑局' : '五人镜像局', '', 'widebtn') : ''}${btn('close', '等待好友', '', 'widebtn')}`,
      )
    case 'rank':
      return modal(
        '联赛排行',
        rankList(g, c) +
          (g.round && !g.playoff && !p.quick ? '<p>本轮每胜 +' + c.winVP[g.round - 1] + ' VP · 桂冠「' + c.highlights[g.round - 1].award + '」当前成绩 ' + p.metric + '</p><p>' + fmt(c.highlights[g.round - 1].condition) + '获得永恒刷新券 ×1。</p>' : '') +
          (p.history.some((h) => h.mirrorOf != null) ? '<p>幻影对战　' + p.history.filter((h) => h.mirrorOf != null).map((h) => h.turn + ' · ' + user(g, h.mirrorOf) + '的幻影 ' + (h.won ? '胜' : '负')).join('　') + '</p>' : '') +
          (g.candidates
            ? '<p>候选对手 · ' +
              g.candidates.map((id) => (id === 6 ? '幻影镜像' : user(g, id))).join('、') +
              '</p>'
            : '') +
          `<div class="row center">${(g.pairs || []).map(([a, b], i) => `<small>${user(g, a)} VS ${user(g, b)}　${g.tables[i]?.winner != null ? '已结束' : g.phase === 'battle' ? '对战中' : ''}</small>`).join('')}</div>`,
        'medium',
      )
    case 'log':
      return modal('擂台战报', recapMarkup(g.battle.recap, c) + (g.battle.seq > 60 ? '<small>显示最近 60 条记录</small>' : '') + log(g), 'medium')
    case 'zone': {
      const [id, z] = m.arg.split(':'),
        s = g.battle.sides.find((x) => x.id === Number(id))
      if (!s) return modal('擂台已切换', '请重新打开区域')
      if (z === 'bar') {
        const seats = new Map()
        for (const x of s.bar) {
          if (!seats.has(x.seat)) seats.set(x.seat, [])
          seats.get(x.seat).push(x)
        }
        return modal(
          user(g, s.id) + ' · 结界 ' + s.slots + '/' + s.limit + ' 席',
          [...seats.values()]
            .map((group, j) => {
              const state = group.some((x) => x.intruder)
                ? '敌阵独占'
                : group.some((x) => x.stone)
                  ? '独占席位'
                  : group.length > 1
                    ? '叠席'
                    : '单卡'
              return `<section class="seat-group"><h3>第 ${j + 1} 席　<small>${state} · ${group.length} 张</small></h3><div class="gridcards">${group.map((x) => zoneCard(c, x.n, x.usage)).join('')}</div></section>`
            })
            .join('') || '<small>结界尚无驻场角色</small>',
          'medium',
        )
      }
      const spent = s.spent.length
        ? '<h3>失去灵力</h3><div class="gridcards">' +
          s.spent.map((n, j) => zoneCard(c, n, s.spentUsage?.[j])).join('') +
          '</div>'
        : ''
      if (z === 'hand' && s.id !== p.id)
        return modal('对方神器', '手牌中还有 ' + s.hand + ' 件神器' + spent, 'medium')
      const arr = z === 'hand' ? s.hand : s[z].map((x) => x.n)
      return modal(
        user(g, s.id) + ' · ' + { bar: '结界区', exit: '退场区', hand: '手牌神器' }[z],
        `<div class="gridcards">${arr.map((n, j) => zoneCard(c, n, z === 'hand' ? s.handUsage?.[j] : s[z][j].usage)).join('') || '<small>暂无卡牌</small>'}</div>
      ${z === 'hand' ? spent : s.removed.length ? '<h3>本战移除</h3><div class="gridcards">' + s.removed.map((n) => card(c.cards[n])).join('') + '</div>' : ''}`,
        'medium',
      )
    }
    case 'deckInfo': {
      const rows = g.battle.sides.find((s) => s.id === p.id)?.rosterUsage
      return modal(
        '我的出战牌库',
        `<small>初始牌组 · 按构筑顺序显示本战限次，隐藏实际牌序</small><div class="gridcards">${p.deck
          .concat(p.gear.filter((k) => k.spirit).map((k) => k.n))
          .map((n, j) => zoneCard(c, n, rows?.[j]))
          .join('')}</div>`,
        'medium',
      )
    }
    case 'roster': {
      const r = rosterSummary(p)
      const stacks = stackPairs(c, p).map((pair) => pair.map((k) => esc(c.cards[k].name)).join(' ＋ '))
      const copies = [...new Set(p.deck)].map((k) => [k, p.deck.filter((x) => x === k).length])
      const active = p.hex.map((k) => oracleNote(c, p, k)).filter(Boolean)
      return modal('构筑分析', `<div class="roster-review">
        <h3>${size(p)} 张出战 · 上限 ${c.maxLeagueDeckSize} 张</h3>
        <p>${p.deck.length} 张角色，${r.names} 种名字，${r.duplicates} 张重复。${size(p) - p.deck.length} 件器灵入库，离场通常归手。</p>
        <p>结界有 ${p.capacity} 席。同名和官兵可共席，石化与敌方入侵会打破叠席。牌库越厚，关键角色越可能来不及上场。</p>
        ${stacks.length ? '<p>可共席的不同角色　' + stacks.join('、') + '</p>' : ''}
        <p>${r.clearing} 张角色能主动移出结界牌或合席，发动仍需满足技能条件。${r.producing + r.using ? '产雷荷 ' + r.producing + ' 张，耗雷荷 ' + r.using + ' 张。' : ''}</p>
        ${active.map((x) => '<p>' + esc(x) + '</p>').join('')}
        <h3>同名统计</h3><div class="row">${copies.map(([k, count]) => btn('detail', c.cards[k].name + ' ×' + count, k, 'tiny')).join('')}</div>
      </div>`, 'medium')
    }
    case 'manage': {
      if (n == null) return modal('牌库已更新', '请重新选择')
      const o = c.cards[n],
        upgrade = '凡人晋升 · ' + (p.hex.includes(5) ? 0 : 1) + ' 金',
        refund = o.sellRefundGold,
        canUpgrade = n < 4
      return modal(
        '管理卡牌',
        `<div class="detail">${card(o)}<article><h2>${o.name}</h2><small>持有 ${p.deck.filter((k) => k === n).length} 张${g.availability && o.publicCopies ? ' · 公共池剩余 ' + g.availability[n] + ' 张' : ''}${p.sources[i] === 'clone' ? ' · 泥偶复制' : ''}${n === 96 ? ' · 拟态 ' + p.mimics + '/3' : ''}</small><p>${fmt(o.skill)}</p>
        ${canUpgrade ? '<h4>晋升后替换原技能 · ' + c.cards[n + 4].name + '</h4><p>' + fmt(c.cards[n + 4].skill) + '</p>' : ''}
        <div class="row">${canUpgrade ? btn('upgrade', upgrade, i, 'gold') : ''}
        ${refund != null ? btn('sell', '卖出 ' + money(refund), i) : ''}
        ${p.clones > 0 && ['N', 'R'].includes(o.rarity) ? btn('clone', '泥偶复制 · 余 ' + p.clones, i) : ''}
        ${p.hero === 4 && !p.sought && !p.patience && n < 91 && ['N', 'R', 'SR'].includes(o.rarity) ? btn('request', '暗盘求购 ' + money(Math.max(1, o.buyCostGold - 1)), i) : ''}
        ${btn('detail', '图鉴详情', n)}</div></article></div>`,
        'medium',
      )
    }
    case 'forge': {
      const items = c.cards.filter((k) => k.grade === m.grade),
        mats = m.mats || []
      return modal(
        '锻造工坊',
        `<div class="bookhead"><div class="row">${money(p.gold)}${btn('grade', '地级购买', '地', m.grade === '地' ? 'gold' : '')}${btn('grade', '天级合成', '天', m.grade === '天' ? 'gold' : '')}</div><small>当前费用 ${money(p.relicCost)} · 地级每战限购一把${p.discount ? ' · 已含桂冠折扣' : ''}</small></div>
      ${m.grade === '天' ? `<p>选择任意两件地级神器作为材料</p><div class="row">${p.gear.map((o, j) => (c.cards[o.n].grade === '地' ? btn('material', c.cards[o.n].name, j, mats.includes(j) ? 'tiny gold' : 'tiny') : '')).join('') || '<small>暂无地级神器</small>'}</div>` : ''}
      <div class="gridcards forgegrid">${items
        .map((o) => {
          const left = g.supplies[o.n - 100]
          const blocked = p.acquired.includes(o.n)
            ? p.gear.some((x) => x.n === o.n) ? '已持有' : '本局已取过'
            : !left
              ? '已售罄'
              : m.grade === '地'
                ? p.boughtEarth
                  ? '本战已购'
                  : ''
                : mats.length !== 2
                  ? '需两件材料'
                  : g.priority.length && g.priority[0] !== p.id
                    ? '等待顺位'
                    : ''
          const label = blocked || (m.grade === '地' ? '购入 ' : '合成 ') + money(p.relicCost)
          return `<div>${card(o)}<small>${o.domain} · 余 ${left} 件</small>${btn('craft', label, o.n, 'gold', !!blocked || p.gold < p.relicCost)}</div>`
        })
        .join('')}</div>`,
        'wide',
      )
    }
  }
}
export async function playAction(
  act,
  arg,
  { game: g, catalog: c, p: m, move, nav, render, toast, close, drawLayer },
) {
  const p = g.me,
    i = Number(arg),
    b = g.battle,
    pr = b?.prompt
  const decide = (value) => move('move', { step: b.step, value })
  switch (act) {
    case 'groupDeck':
      ui.grouped = !ui.grouped
      return render()
    case 'roster':
    case 'manage':
    case 'log':
    case 'zone':
      return nav(act, arg)
    case 'deckInfo':
      if (i === p.id) nav(act, i)
      else toast('对手的牌库尚未公开')
      return
    case 'hero':
      if (g.players.some((x) => x.hero === i)) nav('heroInfo', i)
      else await move('hero', { i })
      return
    case 'start':
      return g.players.length === 6 ? move('start') : nav('start')
    case 'compact':
      return move('start', { compact: true }, true)
    case 'fill':
      return move('start', { fill: true }, true)
    case 'next':
      return move('next', { spoils: arg })
    case 'ready':
    case 'pass':
    case 'refresh':
    case 'redraft':
      return move(act)
    case 'draft':
      return move(act, { i })
    case 'unseal':
      ui.flip = i
      return move(act, { i })
    case 'skip':
      if (i < 3) ui.skip = ui.skip === i ? null : i
      else ui.returnR = ui.returnR === i ? null : i
      ui.flip = -1
      render()
      return
    case 'take':
      return move('pack', { i: ui.skip, r: ui.returnR })
    case 'mtab':
      ui.tab = arg
      render()
      return
    case 'buy':
      return move(act, { i, n: p.shop[i].n })
    case 'sell':
    case 'upgrade':
    case 'clone':
    case 'request':
      return move(act, { i, n: p.deck[i] }, true)
    case 'spirit':
    case 'sellGear':
      return move(act, { i, n: p.gear[i].n })
    case 'forge':
      return nav(act, '', { grade: '地', mats: [] })
    case 'grade':
      m.grade = arg
      m.mats = []
      drawLayer()
      return
    case 'material':
      m.mats = m.mats.includes(i) ? m.mats.filter((k) => k !== i) : m.mats.concat(i).slice(-2)
      drawLayer(true)
      return
    case 'craft':
      return move('forge', { materials: m.mats, n: i }, true)
    case 'claim':
    case 'reward':
      return move(act, { n: i })
    case 'reveal':
      return decide(0)
    case 'option':
      return decide(i)
    case 'order':
      ui.order = ui.order.includes(i) ? ui.order.filter((x) => x !== i) : ui.order.concat(i)
      render()
      return
    case 'reset':
      ui.order = []
      ui.sink = -1
      render()
      return
    case 'sorted':
      return decide({
        order: ui.order.concat(list(pr.cards.length).filter((i) => !ui.order.includes(i))),
        sink: ui.sink,
      })
    case 'sink':
      ui.sink = ui.sink === i ? -1 : i
      render()
      return
  }
}
