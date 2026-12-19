const icons = {
  book: '<path d="M2 4q6-2 10 1 5-3 10-1v15q-5-2-10 1-5-3-10-1zM12 5v15M5 8l4 .4M15 8.4 19 8M5 11l4 .4M15 11.4 19 11"/>',
  scroll:
    '<path d="M6 2h13a3 3 0 0 1 3 3v2h-5M5 17V5c0-4 12-4 12 0v14c0 4-12 4-12 0M3 17h10v2c0 4 4 3 4 0M3 17c-2 0-1 5 3 5h8M8 8h6m-6 4h5"/>',
  cards: '<path d="M6 18 1 6l6-2M8 18 6 3l9-1 .4 2M9 19l3-14 11 2-3 15zM15.8 10l1.6 4-3 2.5-1-3.5z"/>',
  temple:
    '<path d="M2 8 12 2l10 6H2Zm1 11h18M1 22h22M5 11v5m4.5-5v5m5-5v5m4.5-5v5" stroke-width="1.8"/><circle cx="12" cy="5.5" r=".7"/>',
  join: '<path d="M15 21h5V3h-9v4M3 12h12m-5-5 5 5-5 5m1 0v4h4" stroke-width="2"/>',
  sword: '<path d="m3 21 5-5m-4-3 7 7m-5-6L17 3l5-1-1 5-11 11M5 19l-1-1-2 2 2 2 2-2Z"/>',
  fight:
    '<path d="m4 20 5-5m-4-3 7 7m-4-5 11-11 3-1-1 4-11 10m7-2 4 5-2 2-5-5m-1 3 6-7M8 11 3 6 2 2l4 1 5 5M3 18l3 3-3 1-1-1z"/>',
  shield: '<path d="M12 2q-4 3-9 3v5q1 8 9 12 8-4 9-12V5q-5 0-9-3ZM12 6v11"/>',
  crown: '<path d="M2 6l5 5 5-8 5 8 5-5-3 12H5zM5 21h14M12 11v3"/>',
  film: '<path d="M4 3h16v18H4zM7 3v18M17 3v18M4 7h3m10 0h3M4 12h3m10 0h3M4 17h3m10 0h3"/>',
  history: '<path d="M3 12a9 9 0 1 0 2-6L2 9M2 4v5h5m5-2v6l4 2"/>',
  edit: '<path d="m4 15 13-13 5 5L9 20l-6 1zM14 5l5 5M3 21l5-5m5 5h9"/>',
  settings:
    '<path d="m9 4 1-2h4l1 2 2 1 3-.2 2 3.6-2 2v3l2 2-2 3.6-3-.4-2 1-1 2.4h-4l-1-2.4-2-1-3 .4-2-3.6 2-2v-3l-2-2 2-3.6L7 5Z"/><circle cx="12" cy="12" r="3.5"/>',
  volume: '<path d="M3 9h4l5-5v16l-5-5H3zm13-2q5 5 0 10m3-13q8 8 0 16"/>',
  mute: '<path d="M3 9h4l5-5v16l-5-5H3zm13 0 6 6m0-6-6 6"/>',
  full: '<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>',
  exit: '<path d="M11 3H4v18h7m-1-9h12l-5-5m0 10 5-5"/>',
  back: '<path d="m14 5-7 7 7 7M7 12h14"/>',
  watch: '<circle cx="12" cy="12" r="9.25"/><path d="m10 8 6 4-6 4Z" fill="currentColor" stroke="none"/>',
  next: '<path d="m9 4 8 8-8 8"/>',
  down: '<path d="m4 9 8 8 8-8"/>',
  lock: '<rect x="4" y="10" width="16" height="12" rx="2"/><path d="M7 10V7a5 5 0 0 1 10 0v3m-5 5v2"/>',
  unlock: '<rect x="4" y="10" width="16" height="12" rx="2"/><path d="M7 10V7a5 5 0 0 1 10 0m-5 8v2"/>',
  search: '<circle cx="10" cy="10" r="7"/><path d="m15 15 7 7"/>',
  close: '<path d="M5 5l14 14M5 19 19 5"/>',
  people: '<circle cx="9" cy="7" r="4"/><path d="M2 21v-3q0-5 7-5t7 5v3M16 3q7 4 0 8m2 3q5 0 4 6"/>',
  plus: '<path d="M4 12h16M12 4v16"/>',
  check: '<path d="m3 12 6 6L21 5"/>',
  copy: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M15 5V2H3v13h2"/>',
  chat: '<path d="M4 4h16q2 0 2 2v10q0 2-2 2H9l-6 4 1-4q-2 0-2-2V6q0-2 2-2ZM7 11h.1m5 0h.1m5 0h.1"/>',
  coin: '<circle fill="#b77728" cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="7"/><path fill="currentColor" d="m12 8 2.5 4-2.5 4-2.5-4z"/>',
  gem: '<path fill="#577acb" d="m12 1 8 10-8 12-8-12z"/><path d="m12 1-3 10 3 12 3-12zM4 11h16"/>',
  refresh: '<path d="M3 10a9 9 0 0 1 16-4l2 3V3m0 6h-6m6 5a9 9 0 0 1-16 4l-2-3v6m0-6h6"/>',
  dice: '<rect x="3" y="3" width="18" height="18" rx="3"/><path stroke-width="3" d="M8 8h.1M16 8h.1M8 16h.1m8 0h.1M12 12h.1"/>',
  forge: '<path d="m3 7 5-5 10 10-5 5zm7 8-7 7-2-2 7-7m9-1 3 1 2 4-4 4-4-2-1-3"/>',
  star: '<path d="m12 1 2 8 8 3-8 2-2 9-2-9-8-2 8-3z"/>',
  eye: '<path d="M1 12q11-16 22 0-11 16-22 0Z"/><circle cx="12" cy="12" r="3"/>',
  leaf: '<path d="M5 18Q1 6 21 3q1 18-16 15Zm-3 4L16 8m-5 5V8m-3 8 7-1"/>',
  bolt: '<path d="m14 1-12 13h8L9 23 22 9h-9z"/>',
  moon: '<path d="M21 16A10 10 0 0 1 9 3a10 10 0 1 0 12 13Z"/>',
  flame: '<path d="M12 1c7 7-2 11 6 7 11 20-22 18-13 0q3 8 7-7Zm0 12q6 8 0 9-5-2 0-9Z"/>',
  wave: '<path d="M2 7q2-4 5 0t5 0 5 0 5 0M2 12q2-4 5 0t5 0 5 0 5 0M2 17q2-4 5 0t5 0 5 0 5 0"/>',
}
export const icon = (k, size = 20) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" class="ic ${k}" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[k] || icons.star}</svg>`
export const esc = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  )
export const data = (act, arg = '') => `data-do="${act}" data-arg="${esc(arg)}"`
export const button = (act, label, arg = '', cls = '', disabled = false) =>
  `<button ${data(act, arg)} class="btn ${cls}" ${disabled ? 'disabled' : ''}>${label}</button>`
export const simple = (act, k, label, arg = '') =>
  `<button aria-label="${label}" title="${label}" ${data(act, arg)} class="circle">${icon(k)}</button>`
export const art = (n, full = false) =>
  `<img class="illustration" src="art/${full ? '' : 'web-1/'}card-${n}.webp" alt="" loading="lazy" decoding="async" draggable="false">`
export const avatar = (n) => `<span class="avatar">${art(n)}</span>`
export const star = `<svg class="starburst" viewBox="0 0 60 60" fill="currentColor"><path d="m30 0 3 23 14-10-10 14 23 3-23 3 10 14-14-10-3 23-3-23-14 10 10-14L0 30l23-3-10-14 14 10Z"/></svg>`
const branch = `<g fill="currentColor"><path d="M78 48Q44 46 23 15Q39 43 78 49Z"/><path d="M25 18Q19 16 14 2Q25 6 25 18M30 24Q20 24 14 16Q23 15 30 24M35 29Q25 27 19 30Q28 36 35 29M44 36Q35 33 26 39Q38 41 44 36M53 41Q44 39 36 46Q49 47 53 41M66 46Q56 45 48 52Q60 53 66 46M30 23Q24 16 30 7Q34 15 30 23M36 30Q31 20 37 13Q41 21 36 30M44 36Q38 28 44 21Q50 32 44 36M53 41Q48 35 53 28Q58 36 53 41M65 46Q57 40 61 34Q68 41 65 46"/></g>`
export const crest = `<svg class="crest" viewBox="0 0 160 60">${branch}<g transform="translate(160 0) scale(-1 1)">${branch}</g><g fill="none" stroke="currentColor"><circle cx="80" cy="26" r="16"/><circle cx="80" cy="26" r="19" stroke-dasharray="1 3"/></g><path fill="currentColor" d="m80 0 3 20 9-6-6 9 21 3-21 3 6 9-9-6-3 24-3-24-9 6 6-9-21-3 21-3-6-9 9 6z"/></svg>`
export const heading = (title, sub = '') =>
  `<div class="heading"><h2><b></b>${title}<b></b></h2>${sub ? `<p>${sub}</p>` : ''}</div>`
const sign = {
  雷霆: 'bolt',
  凡人: 'sword',
  海洋: 'wave',
  自然: 'leaf',
  烈焰: 'flame',
  大地: 'shield',
  冥府: 'moon',
  神明: 'star',
  特殊: 'eye',
  专属: 'crown',
}
export const symbol = (t) => icon(sign[t], 16)
export const portrait = (n, cls = '') => `<span class="portrait ${cls}">${art(n, cls === 'zoom' || cls === 'full')}</span>`
export const stats = (atk, def) =>
  `<span class="stats"><span>${icon('sword', 16)}${atk}</span><span>${icon('shield', 16)}${def}</span></span>`
export const fieldTags = (f) =>
  [
    f.role + '擂',
    f.pierce && '穿透',
    f.immune && '首次免疫',
    f.silent && '沉默',
    f.twice && '双倍登场',
    f.stone && '石化',
    f.mud && '泥沼',
    f.golden && '纯金雕像',
    f.combo && '双连击',
    f.lock && '深海锁伤',
    f.heavy && f.role === '攻' && '重装 +' + f.heavy,
  ]
    .filter(Boolean)
    .join(' · ')
export const cardTitle = (c) =>
  c.name
    .replace(/（.+）/, '')
    .split('·')
    .at(-1)
export function card(c, act = 'detail', arg = c.n, cls = '', live = null) {
  return `<button class="card ${cls}" ${data(act, arg)} data-card="${c.n}" aria-label="${c.name} ${c.rarity} ${c.category}" data-rarity="${c.rarity}">
    <span class="card-surface">${art(c.art, act === 'zoom')}<i class="shade"></i><i class="glint"></i></span>
    <i class="filigree"></i><span class="rarity">${c.rarity}</span>
    <span class="element">${symbol(c.category)}</span>
    <span class="cardname">${cardTitle(c)}</span>${stats(live?.atk ?? c.attack, live ? Math.max(0, live.def) : c.defense)}</button>`
}
export const money = (g) => `<span class="money">${icon('coin', 18)} ${g}</span>`
export const usageData = (rows) => `data-usage="${esc(JSON.stringify(rows ?? []))}"`
export function usageMarks(rows) {
  if (!rows?.length) return ''
  return `<span class="usage-marks">${rows
    .map(({ label, used, max }) => {
      const text = used === max ? '已用' : max === 1 ? '未用' : '余 ' + (max - used) + '/' + max
      return `<span class="${used === max ? 'spent' : 'available'}" title="本战已发动 ${used} / ${max} 次">${esc(label)} · ${text}</span>`
    })
    .join('')}</span>`
}
export const back = (act, arg, cls = '') =>
  `<button class="card back ${cls}" aria-label="翻开卡牌" ${data(act, arg)}></button>`
