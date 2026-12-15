import {
  esc,
  data,
  card,
  stats,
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
  symbol,
} from './ui.js'
import { fmt } from './keywords.js'
import { buffBadge } from './buffs.js'
export const ui = { tab: 'shop', skip: null, refund: false, order: [], sink: -1, flip: -1 }
const list = (n) => Array.from({ length: n }, (_, i) => i)
const player = (g, id) => (id === 6 ? g.mirror : g.players.find((p) => p.id === id))
const user = (g, id) => esc(player(g, id)?.name)
const opponent = (g) => g.pairs?.find((arr) => arr.includes(g.me.id))?.find((id) => id !== g.me.id)
const size = (p) => p.deck.length + p.gear.filter((x) => x.spirit).length
const big = (act, label, disabled = false) => btn(act, label, '', 'big gold', disabled)
const entry = (n, c, t = 'detail', arg = n) =>
  `<button ${data(t, arg)} data-card="${n}" class="mini">${portrait(n)}<span>${c.cards[n].name}</span></button>`
export function heroData(h, build) {
  const start = build || h.startingResources
  return `<h3>${h.codename} · ${h.name}</h3><small>${h.playstyle}</small><h4>契约之力 · ${h.contractPower.name}</h4><p>${fmt(h.contractPower.description)}</p>
  <div class="row">${money(start.gold, start.grace)}<small>结界 ${start.barrierSlots} 席</small>${btn('detail', h.exclusiveArtifact.name, h.relic, 'tiny')}</div>`
}
function lobby(g, c, live) {
  const p = g.me,
    host = p.id === g.host
  const ready = g.players.every((x) => x.id === g.host || x.ready)
  return `<main class="lobby centerstage">
  ${heading('选择契约者', '六人联赛　·　六轮备战　·　十二场擂台对决')}
  <div class="roster">${c.heroes
    .map((h, i) => {
      const x = g.players.find((o) => o.hero === i)
      return `<div class="hero ${i === p.hero ? 'mine' : x ? 'taken' : ''}">
      <button class="heroimg" ${data('hero', i)}>${portrait(h.art)}<b>${h.codename}</b><small>${h.name}</small>${i === p.hero ? '<em>我的契约</em>' : ''}</button>
      <button class="owner" ${data('heroInfo', i)}>${x ? (g.host === x.id ? icon('crown', 17) : x.ready ? icon('check', 17) : '') + (live.split(',').includes(String(x.id)) ? '' : '离线 · ') + esc(x.name) : '查看契约 ' + icon('next', 13)}</button></div>`
    })
    .join('')}</div>
  <div class="herodesc paper">${heroData(c.heroes[p.hero])}</div>
  <div class="row center">${btn('copy', icon('copy', 17) + ' 邀请好友 · ' + g.players.length + '/6')}
    ${host ? big('start', ready ? '开始游戏' : '等待准备', !ready) : big('ready', p.ready ? '取消准备' : '确认准备')}</div></main>`
}
const tincture = { 白银: '#cce4fa', 黄金: '#f4cb7a', 棱彩: '#ebb2ff' }
const hicon = (i) =>
  [
    'coin',
    'shield',
    'sword',
    'eye',
    'crown',
    'star',
    'fight',
    'bolt',
    'temple',
    'moon',
    'leaf',
    'wave',
    'flame',
    'gem',
    'dice',
    'forge',
  ][i % 16]
function draft(g, c) {
  const p = g.me
  return `<main class="centerstage oracle" style="--accent:${tincture[g.tier]}">${heading('奥林匹斯神谕', g.tier + '阶　·　选择一项强化，持续至本局结束')}
    <div class="oracles">${p.options
      .map((i) => {
        const h = c.hex[i]
        return `<article class="oracle-card"><small>${h.category}</small>
      <i>${icon(hicon(i), 43)}</i><h3>${h.name}</h3><p>${fmt(h.effect)}</p>
      <button class="oracle-accept" ${data('draft', i)} aria-label="接受神谕 · ${esc(h.name)}">${star} 接受神谕 ${star}</button></article>`
      })
      .join('')}</div>
    ${btn('redraft', icon('refresh', 18) + ' 刷新神谕　' + p.reroll + ' 次', '', '', !p.reroll)}</main>`
}
function pack(g, c) {
  const p = g.me
  const can = p.revealed.length === 5
  return `<main class="centerstage pack">${heading('启程之礼', can ? '点击一张 R 卡退回公共池，保留其余三张' : '逐张点击牌背，翻开你的启程包　' + p.revealed.length + ' / 5')}
    <div class="packcards">${p.pack
      .map(
        (n, i) => `<div class="packitem ${ui.skip === i || (i === 4 && ui.refund) ? 'skip' : ''}">
      ${n == null ? back('unseal', i) : card(c.cards[n], i === 4 ? 'refund' : 'skip', i, ui.flip === i ? 'flipped' : '')}
      ${n == null ? '<small>' + (i === 4 ? 'N' : 'R') + ' ・ 点击翻开</small>' : `<div class="row center">${btn('detail', icon('eye', 17) + ' 详情', n, 'tiny')}${i === 4 ? btn('refund', ui.refund ? '退回 +1 金' : '保留', '', 'tiny') : btn('skip', ui.skip === i ? '退回' : '保留', i, 'tiny')}</div>`}</div>`,
      )
      .join('')}</div>
      <small>第 5 张 N 卡可选择退回换取 1 金币</small>${big('take', '确认收下', !can || ui.skip === null)}</main>`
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
  const p = g.me,
    limit = p.mid || p.patience
  const cost = p.temp + p.tickets
  return `<div class="shopbody">
  <div class="shelf" data-scroll="shelf">${p.shop
    .map((s, i) => {
      if (!s) return `<div class="sold">${star}已购入</div>`
      if (s.sp)
        return `<div class="slot">${card(c.cards[s.sp[0]], 'vault', i, 'foil')}${btn('vault', 'SP 奇遇', i, 'gold')}</div>`
      return `<div class="slot">${card(c.cards[s.n])}
      <div class="buy">${btn('buy', '购买 ' + money(s.price), i, 'gold', p.patience)}<button ${data('lock', i)} class="btn ${s.lock ? 'at' : ''}" aria-label="${s.lock ? '解锁' : '锁定'}" title="锁定至下轮，最多两张">${icon(s.lock ? 'lock' : 'unlock', 16)}</button></div>
    </div>`
    })
    .join('')}</div>
  <aside class="shoptools">
    <span>${Object.entries(c.odds[g.round - 1].digitalRarityOddsPct)
      .filter(([, v]) => v)
      .map(([k, v]) => k + ' ' + v + '%')
      .join('　')}</span>
    ${btn('refresh', icon('refresh', 18) + ' 刷新 ' + (cost ? '免费 ×' + cost : money(2)), '', '', limit)}
    ${btn('focus', icon('eye', 18) + ' 神域聚焦 ' + (2 - p.focus) + '/2', '', '', limit || p.focus >= 2)}
    ${btn('vault', 'SP 秘库', -1, '', g.round < 4 || p.summon)}
    ${p.patience ? '<em>隐忍生效中</em>' : p.mid ? '<small>中场刷新已用</small>' : ''}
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
      ${p.hex.includes(49) && !p.reforged && c.cards[n].grade !== '专属' ? btn('reforge', '重铸', i, 'tiny') : ''}</div>
  </div>`,
    )
    .join('')}</div>`
}
function marketScreen(g, c) {
  const p = g.me,
    missing = g.minimum - size(p),
    next = opponent(g),
    at = g.priority[0]
  if (p.reward?.length)
    return `<main class="centerstage">${heading('选择神器', '从神谕赐予的神器中选择一件')}
    <div class="reward">${p.reward.map((n) => `<div>${card(c.cards[n])}${btn('reward', '领取', n, 'gold')}</div>`).join('')}</div></main>`
  return `<main class="market">
    <div class="markethead"><div class="row"><button ${data('heroInfo', p.hero)}>${avatar(122 + p.hero)}</button><div>
    <h2>${g.sub === 2 ? '中场整备' : c.odds[g.round - 1].phaseName.split('（')[0]}</h2><small>下一战　VS　${user(g, next)}</small></div></div>
    <div class="passives">${perks(p, c)}</div>
    <div class="wallet">${money(p.gold, p.grace)} <span>${icon('shield', 17)} ${p.capacity} 席</span>${btn('services', '神殿服务', '', 'tiny')}</div></div>
    ${at != null ? `<div class="priority">限量购权　${user(g, at)} 优先锻造天级或请神 ${g.priority.includes(p.id) ? btn('pass', '放弃优先', '', 'tiny') : ''}</div>` : ''}
    <div class="marketbox">
    <div class="marketnav">
     <button ${data('mtab', 'shop')} class="tab ${ui.tab === 'shop' ? 'selected' : ''}">${icon('temple', 19)} 神谕商店</button>
     <button ${data('mtab', 'gear')} class="tab ${ui.tab === 'gear' ? 'selected' : ''}">${icon('gem', 19)} 我的神器 · ${p.gear.length}</button>
     <button ${data('forge')} class="tab">${icon('forge', 19)} 锻造工坊</button>
    </div>
    ${ui.tab === 'shop' ? shop(g, c) : arsenal(g, c)}
    </div>
    <div class="deckhead"><h3>我的牌库 <em>${size(p)} / 22</em></h3><small>点击牌面管理　·　本轮至少 ${g.minimum} 张</small>
    <div class="deckactions">${btn('mtab', ui.tab === 'shop' ? '调整器灵' : '返回商店', ui.tab === 'shop' ? 'gear' : 'shop', 'tiny')}</div></div>
    <div class="deckline" data-scroll="deck">${p.deck.map((n, i) => card(c.cards[n], 'manage', i)).join('')}${p.gear.map((o, i) => (o.spirit ? card(c.cards[o.n], 'mtab', 'gear') : '')).join('')}${list(
      Math.max(0, missing),
    )
      .map(() => '<i>+</i>')
      .join('')}</div>
    <div class="marketfoot">
      <span>${g.players.filter((x) => x.ready).length} / ${g.players.length} 人已准备</span>
      ${missing > 0 ? `<span>还需 ${missing} 张 ${btn('loanInfo', '临时借牌', '', 'tiny plain')}</span>` : size(p) > 22 ? '<em>请调整为 22 张以内</em>' : '<small>准备后将锁定本战配置</small>'}
      ${big('ready', p.ready ? '取消准备' : '准备迎战', !p.ready && (missing > 0 || size(p) > 22))}
    </div>
    ${p.ready ? `<div class="waitready"><h2>等待其他契约者</h2><p>${g.players.filter((x) => x.ready).length} / ${g.players.length} 已就绪</p>${btn('ready', '取消准备')}</div>` : ''}
  </main>`
}
function playerBar(g, c, s) {
  const p = player(g, s.id)
  const title = g.me.quick ? c.quickDecks[p.hero].name : c.heroes[p.hero].codename
  return `<div class="playerbar"><button class="identity" ${data('heroInfo', p.hero)}>${avatar(122 + p.hero)}<span><b>${esc(p.name)}</b><small>${title}</small></span></button>${money(s.gold, s.grace)}
  <div class="passives">${perks(p, c)}</div>
  <button ${data('zone', s.id + ':bar')}>${icon('shield', 18)} 结界 <em>${s.slots}/${s.limit}</em></button>
  <button ${data('zone', s.id + ':exit')}>${icon('moon', 18)} 退场 <em>${s.exit.length}</em> <small>冥府 ${s.dark}/${s.darkLimit}</small></button>
  <button ${data('zone', s.id + ':hand')}>${icon('gem', 18)} 神器 ${Array.isArray(s.hand) ? s.hand.length : s.hand}</button></div>`
}
function fighter(g, c, s) {
  const b = g.battle,
    f = s.field,
    own = s.id === g.me.id,
    can = own && b.prompt?.kind === 'flip'
  const role = b.guard == null ? '' : (f?.role ?? (b.guard === s.id ? '守' : '攻'))
  return `<div class="fighter ${own ? 'own' : 'other'}">
    <div class="fightertitle">${role ? icon(role === '守' ? 'shield' : 'sword', 19) + ' ' + role + '擂方' : s.dice ? icon('dice', 19) + ' ' + s.dice + ' 点' : icon('dice', 19) + ' 等待掷骰'} · ${own ? '我方' : '对方'}</div>
    <div class="battlecards">
      <div class="pile ${can ? 'active' : ''}">${back(can ? 'reveal' : 'deckInfo', s.id)}<span>牌库 · ${s.deck}</span></div>
      <div class="inplay" data-field="${s.id}">${f ? card(c.cards[f.n], 'detail', f.n, 'foil', f) : `<div class="slotempty" ${can ? data('reveal') : ''}>${crest}<small>${can ? '点击翻牌' : '登场区'}</small></div>`}</div>
    </div>
    <div class="badges">${buffBadge(f, s.id)}${
      f
        ? [f.pierce ? '穿透' : '', f.immune ? '免疫' : '', f.silent ? '沉默' : '', f.twice ? '双倍登场' : '']
            .filter(Boolean)
            .map((x) => '<em>' + fmt(x) + '</em>')
            .join('') + f.gear.map((n) => btn('detail', c.cards[n].name, n, 'tiny')).join('')
        : ''
    }
    ${s.marks.length ? '<small>' + fmt('接力 ' + s.marks.map((m) => m.label).join(' · ')) + '</small>' : ''}</div>
  </div>`
}
function promptArea(g, c) {
  const pr = g.battle.prompt,
    b = g.battle
  if (!pr)
    return `<div class="command"><h3>${b.winner === g.me.id ? '胜利' : '落败'} · ${b.reason}</h3><small>等待其余擂台结算</small>${btn('rank', '查看其他擂台')}</div>`
  const { actor, kind, options, cards, points, charge } = pr
  const label = fmt(pr.label)
  if (kind === 'wait')
    return `<div class="command waiting"><h3>等待 ${user(g, actor)} 行动<span></span></h3><small>可点击场上卡牌查看技能</small></div>`
  if (kind === 'peek')
    return `<div class="command extended"><h3>${label}</h3><div class="optioncards">${cards.map((n) => entry(n, c)).join('')}</div>${btn('option', '确认检视', 0, 'gold')}</div>`
  if (kind === 'order') {
    const order = ui.order.concat(list(cards.length).filter((i) => !ui.order.includes(i)))
    return `<div class="command extended"><div class="cmdtitle"><h3>${label}</h3><small>依次点击排序，左侧数字为顺序</small></div><div class="optioncards" data-scroll="order">
    ${cards
      .map(
        (
          n,
          i,
        ) => `<div><button class="choicepic ${ui.order.includes(i) ? 'picked' : ''}" data-card="${n}" ${data('order', i)}>${portrait(n)}<b>${ui.sink === i ? '底' : order.indexOf(i) + 1}</b><span>${c.cards[n].name.split('·').at(-1)}</span></button>
      ${charge ? btn('sink', ui.sink === i ? '取消' : '沉底 +' + charge, i, 'tiny') : ''}${btn('detail', icon('eye', 15), n, 'tiny plain')}</div>`,
      )
      .join('')}</div>
      <div class="row">${pr.maxKeep != null ? btn('keep', '置顶 ' + ui.keep + ' 张', 0, 'tiny') : ''}${btn('reset', '重排')}${btn('sorted', '确认顺序', '', 'gold')}</div></div>`
  }
  if (kind === 'allocate')
    return `<div class="command"><h3>${label} · 分配 ${points} 点</h3><div class="allocate"><span id="points">${stats(ui.points, points - ui.points)}</span><label>防御<input type="range" id="alloc" value="${ui.points}" max="${points}" min="0">攻击</label></div>${big('allocate', '确认分配')}</div>`
  if (kind === 'target' || kind === 'equip')
    return `<div class="command extended"><h3>${label}</h3>
    <div class="optioncards" data-scroll="targets">${cards.map((n, i) => `<div>${entry(n, c, 'option', i)}${btn('detail', '查看详情', n, 'tiny plain')}</div>`).join('')}</div>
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
          `<div class="event ${e.fx}"><small>${e.actor === g.me.id ? '我方' : '对方'}</small> ${short ? esc(e.text) : fmt(e.text)} ${e.n != null && !short ? btn('detail', icon('eye', 14), e.n, 'tiny plain') : ''}</div>`,
      )
      .join('') || '<small>战报将在这里显示</small>'
  )
}
function battle(g, c) {
  const b = g.battle,
    p = b.sides.find((x) => x.id === g.me.id),
    q = b.sides.find((x) => x !== p)
  return `<main class="battle${g.me.quick ? ' quick-duel' : ''}">
    ${playerBar(g, c, q)}
    <section class="arena">
      ${fighter(g, c, p)}<div class="versus"><small>${b.turn ? '回合 ' + b.turn : '战前准备'}</small><strong>VS</strong>${b.overflow ? '<em>' + fmt('穿透') + ' ' + b.overflow + '</em>' : star}</div>${fighter(g, c, q)}
    </section>
    ${playerBar(g, c, p)}
    <div class="dashboard">${promptArea(g, c)}<button class="log" ${data('log')}><h4>擂台战报 ${icon('next', 15)}</h4>${log(g, true)}</button></div>
  </main>`
}
function results(g, c) {
  const b = g.battle,
    p = g.me,
    won = p.id === b.winner,
    h = p.history.at(-1),
    end = g.phase === 'end',
    rank = g.ranking.indexOf(p.id),
    [vp, gold, grace] = h.delta
  return `<main class="centerstage results">${crest}
    ${heading(end && g.mode !== 'quick' ? c.titles[rank].title : won ? '擂台胜利' : '擂台落败', user(g, b.winner) + ' 获胜　·　' + h.reason + '　·　' + b.turn + ' 回合')}
    <div class="resultstats paper"><h3>${won ? '胜利' : '落败'}　<em>+${vp} VP</em></h3><div class="row center">${money((gold >= 0 ? '+' : '') + gold, (grace >= 0 ? '+' : '') + grace)} ${h.bonus.map((t) => '<em>' + t + '</em>').join('')}</div></div>
    ${g.mode !== 'quick' ? rankList(g, c) : ''}
    <div class="row center">${btn('log', '擂台战报')}${g.mode === 'quick' ? btn('newTrial', '再选流派') : ''}${end ? big('home', '返回主界面') : big('next', p.ready ? '等待其他玩家' : g.sub === 1 ? '中场整备' : '进入下一轮', p.ready)}</div></main>`
}
function rankList(g, c) {
  return `<div class="ranking">${g.ranking
    .map((id, i) => {
      const p = player(g, id)
      return `<div class="rankline ${g.me.id === id ? 'mine' : ''}"><em>${i + 1}</em>${avatar(122 + p.hero)}<span>${esc(p.name)}${p.bot ? '<small> 人机</small>' : ''}</span>${g.phase === 'end' ? '<small>' + c.titles[i].title + '</small>' : `<div class="passives">${perks(p, c)}</div>`}
      <small>${p.wins} 胜 ${p.played - p.wins} 负 ${p.streak >= 4 ? '· 悬赏' : ''}</small><b>${p.score} VP</b></div>`
    })
    .join('')}</div>`
}
export function stage(g, c, live) {
  switch (g.me.stage) {
    case 'lobby':
      return lobby(g, c, live)
    case 'draft':
      return draft(g, c)
    case 'pack':
      return g.me.reward?.length ? marketScreen(g, c) : pack(g, c)
    case 'market':
      return marketScreen(g, c)
    case 'battle':
      return battle(g, c)
    default:
      return results(g, c)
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
        `<p>当前有 ${g.players.length} 名真人玩家。空余的 ${6 - g.players.length} 个席位将由人机参与本次联赛。</p>${btn('fill', '补齐并开始', '', 'gold widebtn')}${[4, 5].includes(g.players.length) ? btn('compact', g.players.length === 4 ? '四人紧凑局' : '五人镜像局', '', 'widebtn') : ''}${btn('close', '等待好友', '', 'widebtn')}`,
      )
    case 'rank':
      return modal(
        '联赛排行',
        rankList(g, c) +
          `<div class="row center">${(g.pairs || []).map(([a, b], i) => `<small>${user(g, a)} VS ${user(g, b)}　${g.tables[i]?.winner != null ? '已结束' : g.phase === 'battle' ? '对战中' : ''}</small>`).join('')}</div>`,
        'medium',
      )
    case 'log':
      return modal('擂台战报', log(g), 'medium')
    case 'zone': {
      const [id, z] = m.arg.split(':'),
        s = g.battle.sides.find((x) => x.id === Number(id))
      if (z === 'hand' && s.id !== p.id) return modal('对方神器', '手牌中还有 ' + s.hand + ' 件神器')
      const arr = z === 'hand' ? s.hand : s[z].map((x) => x.n)
      return modal(
        user(g, s.id) + ' · ' + { bar: '结界区', exit: '退场区', hand: '手牌神器' }[z],
        `<div class="gridcards">${arr.map((n) => card(c.cards[n])).join('') || '<small>暂无卡牌</small>'}</div>
      ${z === 'hand' && s.spent.length ? '<h3>失去灵力</h3><div class="gridcards">' + s.spent.map((n) => card(c.cards[n])).join('') + '</div>' : ''}`,
        'medium',
      )
    }
    case 'deckInfo':
      return modal(
        '我的出战牌库',
        `<small>按构筑顺序展示，隐藏实际牌序</small><div class="gridcards">${p.deck
          .concat(
            p.loans || [],
            p.gear.filter((k) => k.spirit).map((k) => k.n),
          )
          .map((n) => card(c.cards[n]))
          .join('')}</div>`,
        'medium',
      )
    case 'loanInfo':
      return modal(
        '临时借牌',
        `<p>本场借用 ${g.minimum - size(p)} 张 N 卡补齐最低张数并进入准备状态。不能出售或进化，战后归还。</p>${btn('borrow', '借牌并准备', '', 'gold widebtn')}`,
      )
    case 'focus':
      return modal(
        '神域聚焦',
        `<p>指定神域刷新前两个未锁定的槽位。</p>
      <div class="domains">${c.domains
        .slice(0, 8)
        .map((d) => btn('domain', symbol(d.name) + d.name, d.name, m.domain === d.name ? 'gold' : ''))
        .join('')}</div>
      <div class="row center">${p.freeFocus ? btn('focused', '免费聚焦', 0, 'gold') : btn('focused', money(1, 2), 0, 'gold') + btn('focused', money(null, 3), 1)}</div>`,
      )
    case 'services':
      return modal(
        '神殿服务',
        `<div class="row">${money(p.gold, p.grace)}<small>已拓展 ${p.expanded} / 2 席</small></div>${btn('expand', '永久扩建一席　' + money(null, 5), '', 'widebtn gold', p.expanded >= 2)}
      ${btn('donate', '献金 6 金 · 获得 2 神恩', 0, 'widebtn', g.round < 6 || p.donated)}${btn('donate', '献金 6 金 · 免费聚焦一次', 1, 'widebtn', g.round < 6 || p.donated)}
      ${p.hex.includes(50) ? btn('blood', (p.bloodPay ? '关闭' : '开启') + '血色契约 · 2 神恩抵 1 金', '', 'widebtn') : ''}<p class="muted">第 6 轮可向神殿献金一次。</p>`,
      )
    case 'manage': {
      if (n == null) return modal('牌库已更新', '请重新选择')
      const o = c.cards[n],
        canUpgrade = n < 4 || (n >= 91 && n <= 93)
      return modal(
        '管理卡牌',
        `<div class="detail">${card(o)}<article><h2>${o.name}</h2><p>${fmt(o.skill)}</p>
        <div class="row">${canUpgrade ? btn('upgrade', n < 4 ? '凡人进化 · ' + (p.hex.some((k) => [4, 34, 64].includes(k)) ? 0 : 1) + ' 金' : n === 91 ? '锻造 · 8 金' : '晋升', i, 'gold') : ''}
        ${o.sellRefundGold != null ? btn('sell', '卖出 ' + money(o.sellRefundGold), i) : ''}
        ${p.hex.includes(22) && !p.changed && ['R', 'SR'].includes(o.rarity) ? btn('change', '变化神谕', i) : ''}
        ${(p.harpy && n !== 19) || p.destroy ? btn('destroy', '永久销毁', i) : ''}${btn('detail', '图鉴详情', n)}</div></article></div>`,
        'medium',
      )
    }
    case 'forge': {
      const items = c.cards.filter((k) => k.grade === m.grade),
        mats = m.mats || []
      return modal(
        '锻造工坊',
        `<div class="bookhead"><div class="row">${money(p.gold, p.grace)}${btn('grade', '地级购买', '地', m.grade === '地' ? 'gold' : '')}${btn('grade', '天级合成', '天', m.grade === '天' ? 'gold' : '')}</div><small>${p.hero === 5 ? '黑市锻造匠 · 减免 1 金 ' : ''}${p.discount ? '桂冠折扣 · 减免 1 金' : ''}</small></div>
      ${m.grade === '天' ? `<p>选择一件同域或两件任意地级神器作为材料</p><div class="row">${p.gear.map((o, j) => (c.cards[o.n].grade === '地' ? btn('material', c.cards[o.n].name, j, mats.includes(j) ? 'tiny gold' : 'tiny') : '')).join('') || '<small>暂无地级神器</small>'}</div>` : ''}
      <div class="gridcards forgegrid">${items
        .map((o) => {
          const left = g.supplies[o.n - 100]
          const cost = (m.grade === '地' ? 4 : mats.length === 2 ? 3 : 5) - Number(p.hero === 5) - p.discount
          return `<div>${card(o)}<small>${o.domain} · 余 ${left} 件</small>${btn('craft', m.grade === '地' ? '购入 ' + money(cost) : '合成 ' + money(cost), o.n, 'gold', !left || (m.grade === '天' && !mats.length))}</div>`
        })
        .join('')}</div>`,
        'wide',
      )
    }
    case 'vault': {
      const pool = i === -1 ? p.vault : p.shop[i]?.sp
      if (!pool?.length)
        return modal(
          '奥林匹斯秘库',
          `<p>请出三位 SP 角色，任选其一购买。每轮限请 1 张，全局最多同时持有 2 张。</p>${btn('openVault', '揭示秘库', '', 'gold widebtn')}`,
        )
      return modal(
        '奥林匹斯秘库',
        `<div class="row center">${money(p.gold, p.grace)}</div><div class="reward">${pool.map((n) => `<div>${card(c.cards[n])}${btn('summon', money(4, i === -1 ? 5 : 4), n, 'gold')}${btn('pure', money(null, i === -1 ? 8 : 7), n)}</div>`).join('')}</div>`,
        'medium',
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
    case 'manage':
    case 'services':
    case 'loanInfo':
    case 'log':
    case 'zone':
    case 'vault':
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
    case 'ready':
    case 'next':
    case 'pass':
    case 'refresh':
    case 'redraft':
      return move(act)
    case 'borrow':
    case 'expand':
    case 'blood':
      return move(act, {}, true)
    case 'draft':
    case 'lock':
      return move(act, { i })
    case 'unseal':
      ui.flip = i
      return move(act, { i })
    case 'refund':
      ui.refund = !ui.refund
      ui.flip = -1
      render()
      return
    case 'skip':
      ui.skip = ui.skip === i ? null : i
      ui.flip = -1
      render()
      return
    case 'take':
      return move('pack', { i: ui.skip, refund: ui.refund })
    case 'mtab':
      ui.tab = arg
      render()
      return
    case 'focus':
      return nav(act, '', { domain: '雷霆' })
    case 'domain':
      m.domain = arg
      drawLayer()
      return
    case 'focused':
      return move('refresh', { domain: m.domain, pure: !!i }, true)
    case 'buy':
      return move(act, { i, n: p.shop[i].n })
    case 'sell':
    case 'upgrade':
    case 'change':
    case 'destroy':
      return move(act, { i, n: p.deck[i] }, true)
    case 'reforge':
    case 'spirit':
    case 'sellGear':
      return move(act, { i, n: p.gear[i].n })
    case 'donate':
      return move(act, { focus: !!i }, true)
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
    case 'reward':
      return move(act, { n: i })
    case 'openVault':
      return move('vault')
    case 'summon':
    case 'pure':
      return move('summon', { i: Number(m.arg), n: i, pure: act === 'pure' }, true)
    case 'reveal':
      return decide(0)
    case 'option':
      return decide(i)
    case 'allocate':
      return decide(ui.points)
    case 'order':
      ui.order = ui.order.includes(i) ? ui.order.filter((x) => x !== i) : ui.order.concat(i)
      render()
      return
    case 'reset':
      ui.order = []
      ui.sink = -1
      render()
      return
    case 'keep':
      ui.keep = (ui.keep + 1) % (pr.maxKeep + 1)
      render()
      return
    case 'sorted':
      return decide({
        keep: ui.keep,
        order: ui.order.concat(list(pr.cards.length).filter((i) => !ui.order.includes(i))),
        sink: ui.sink,
      })
    case 'sink':
      ui.sink = ui.sink === i ? -1 : i
      render()
      return
  }
}
