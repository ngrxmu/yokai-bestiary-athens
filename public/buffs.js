import { data, esc, icon } from './ui.js'
import { keyword } from './keywords.js'

const signed = (n) => (n > 0 ? '+' + n : n < 0 ? '−' + -n : '±0')
const tone = (n) => (n > 0 ? 'gain' : n < 0 ? 'loss' : '')
const amount = (n) => `<td class="${tone(n)}">${n ? signed(n) : '—'}</td>`

export function buffBadge(f, side) {
  if (!f?.base) return ''
  const rows = [...f.buffs, ...f.defChanges]
  if (!rows.length) return ''
  const atk = f.atk - f.base.atk
  const def = Math.max(0, f.def) - f.base.def
  const group = rows.every((r) => r.atk >= 0 && r.def >= 0) ? '增益' : '变动'
  let label = `${group} ${rows.length} 项`
  if (rows.length === 1) {
    const [type, name] = rows[0].source.split(' · ')
    label = f.defChanges.length ? type : name
  }
  const stat = (key, value) => `<b class="${tone(value)}">${key} ${signed(value)}</b>`
  return `<button class="buff-badge" ${data('detail', f.n)} data-card="${f.n}" data-field="${side}"
    aria-label="查看属性变化，共 ${rows.length} 项，攻击 ${signed(atk)}，防御 ${signed(def)}">
    ${icon('star', 14)}<span>${esc(label)}</span>
    ${rows.some((r) => r.atk) ? stat('攻', atk) : ''}
    ${rows.some((r) => r.def) ? stat('防', def) : ''}${icon('next', 12)}</button>`
}

// Only the pinned detail panel contains links. A hover preview stays read-only.
function sourceName(name, f, hex) {
  const label = esc(name)
  if (!hex) return label
  const index = hex.findIndex((h) => h.name === name)
  const ref = keyword(name)
  let link
  if (index >= 0) link = data('hexInfo', index)
  else if (ref?.card != null && ref.card !== f.n) link = data('detail', ref.card)
  else if (ref?.text) link = data('keyword', name)
  return link ? `<button class="keyword" ${link}>${label}</button>` : label
}

export function buffTable(f, { cards, hex }) {
  if (!f?.base || (!f.buffs.length && !f.defChanges.length && f.origin === f.n)) return ''
  const row = ({ source, atk, def, count }) => {
    const [type, ...rest] = source.split(' · ')
    return `<tr><th scope="row"><span>${esc(type)}</span>${sourceName(rest.join(' · '), f, hex)}${count > 1 ? ' ×' + count : ''}</th>
      ${amount(atk)}${amount(def)}</tr>`
  }
  const original = f.origin !== f.n ? ' · ' + sourceName(cards[f.origin].name, f, hex) : ''
  return `<table class="buff-table" aria-label="攻防变化明细">
    <thead><tr><th scope="col">属性来源</th><th scope="col">攻击</th><th scope="col">防御</th></tr></thead>
    ${hex || original ? `<tbody class="buff-base"><tr><th scope="row">基础${original}</th><td>${f.base.atk}</td><td>${f.base.def}</td></tr></tbody>` : ''}
    <tbody class="buff-list">${f.buffs.map(row).join('')}</tbody>
    ${f.defChanges.length ? `<tbody class="def-changes">${f.defChanges.map(row).join('')}</tbody>` : ''}
    ${hex ? `<tfoot><tr><th scope="row">当前攻防</th><td>${f.atk}</td><td>${Math.max(0, f.def)}</td></tr></tfoot>` : ''}
  </table>`
}
