// Keep the player-facing guide editable. Rebuild every stat block from the catalog.
import { readFileSync, writeFileSync } from 'node:fs'
import { cards, catalog, heroes, hex, odds, shop } from '../engine/catalog.mjs'

const file = new URL('../雅典篇规则手册.md', import.meta.url)
const introduction = readFileSync(file, 'utf8').split('### 商店概率与收入')[0].trimEnd()
const lines = [introduction, '', '### 商店概率与收入', '']
const row = (...cells) => lines.push('| ' + cells.join(' | ') + ' |')
function table(...titles) {
  row(...titles)
  row(...titles.map(() => '---'))
}
const strong = (text) => '**' + text + '**'
table('大轮', 'N / R / SR / SSR', '主备战收入', '每胜积分')
for (const { round, digitalRarityOddsPct: rates } of odds) {
  const income = shop.gameFlowAndEconomy.roundIncomeSchedule[round - 1]
  row(
    strong('R' + round),
    '`' + ['N', 'R', 'SR', 'SSR'].map((r) => rates[r] + '%').join(' / ') + '`',
    income.baseGold,
    income.winPointsPerSubRound,
  )
}
lines.push(
  '',
  '## 第六章：契约者与专属神器',
  '',
  '规则版本 v' + catalog.version + '。各轮神谕刷新次数为基础值。',
)
for (const h of heroes) {
  const { gold, barrierSlots, hextechRerolls: r } = h.startingResources
  const { contractPower: p, exclusiveArtifact: a } = h
  lines.push(
    '',
    '### ' + h.name + ' · ' + h.codename,
    '',
    '初始配置　' +
      gold +
      ' 金，结界 ' +
      barrierSlots +
      ' 席，神谕刷新 R1 ' +
      r.R1 +
      ' 次、R3 ' +
      r.R3 +
      ' 次、R5 ' +
      r.R5 +
      ' 次。',
    '',
    strong(p.name) + '　' + p.description,
    '',
    strong(a.name) + '　' + a.skill,
    '',
    a.spirit.returnSkill,
  )
  if (a.upgradeCondition) lines.push('', a.upgradeCondition + '。')
}
lines.push(
  '',
  '## 附录 A：神器',
  '',
  '攻防写作攻击 / 防御。专属神器随契约者获得，神佑·胜利女神矛是猫头鹰的觉醒形态。',
  '',
)
table('神器', '神域', '品级', '份数', '装备', '器灵', '装备技', '归手技')
for (const c of cards.filter((c) => c.spirit))
  row(
    strong(c.name),
    c.domain,
    c.grade,
    c.publicCopies + '公 / ' + c.reserveCopies + '备',
    '+' + c.equip.attack + '/+' + c.equip.defense,
    c.spirit.attack + '/' + c.spirit.defense,
    c.skill,
    c.spirit.returnSkill,
  )
lines.push('', '## 附录 B：角色', '', '表中为六人局库存。紧凑局按人数调整。')
let category
for (const c of cards.filter((c) => !c.spirit && !c.retired)) {
  if (category !== c.category) {
    category = c.category
    lines.push('', '### ' + category, '')
    table('稀有度', '角色', '攻防', '库存', '技能')
  }
  row(
    c.rarity,
    strong(c.name),
    c.attack + '/' + c.defense,
    c.poolZone + '×' + (c.publicCopies || c.reserveCopies),
    c.skill,
  )
}
lines.push('', '## 附录 C：神谕', '', '同一局不能同时选取互斥神谕。')
let tier
for (const h of hex) {
  if (tier !== h.tier) {
    tier = h.tier
    lines.push('', '### ' + tier, '')
    table('神谕', '类型', '大轮', '互斥', '效果')
  }
  row(
    strong(h.name),
    h.category,
    h.availableStages.map((n) => 'R' + (2 * n - 1)).join('/'),
    h.exclusiveWith.map((id) => hex.find((o) => o.id === id).name).join('、') || '—',
    h.effect,
  )
}
writeFileSync(file, lines.join('\n') + '\n')
