import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { cards, catalog, heroes, hex, odds } from '../engine/catalog.mjs'

const book = readFileSync(new URL('../雅典篇规则手册.md', import.meta.url), 'utf8')
function appendix(letter) {
  return book
    .split('## 附录 ' + letter + '：')[1]
    .split('\n## ')[0]
    .split('\n')
    .filter((line) => line.startsWith('|') && line.includes('**'))
    .map((line) =>
      line
        .split('|')
        .slice(1, -1)
        .map((cell) => cell.replace(/[*\x60]/g, '').trim()),
    )
}

test('手册版本、六位契约者与各轮商店概率和设计表一致', () => {
  assert.ok(book.includes('v' + catalog.version))
  for (const h of heroes) {
    const section = book.split('### ' + h.name + ' ·')[1].split('\n#')[0]
    const { gold, barrierSlots, hextechRerolls } = h.startingResources
    assert.ok(section.includes(h.contractPower.name) && section.includes(h.contractPower.description), h.name)
    assert.ok(section.includes(h.exclusiveArtifact.skill), h.name)
    assert.ok(section.includes(h.exclusiveArtifact.spirit.returnSkill), h.name)
    assert.deepEqual(section.split('初始配置')[1].split('\n')[0].match(/\d+/g).map(Number), [
      gold,
      barrierSlots,
      1,
      hextechRerolls.R1,
      3,
      hextechRerolls.R3,
      5,
      hextechRerolls.R5,
    ])
  }
  for (const { round, digitalRarityOddsPct: percent } of odds) {
    const probabilities = ['N', 'R', 'SR', 'SSR'].map((r) => percent[r] + '%').join(' / ')
    assert.ok(book.includes('| **R' + round + '** | \x60' + probabilities + '\x60'))
  }
})
test('附录 A 的装备与器灵属性、技能、份数逐件匹配', () => {
  const rows = appendix('A')
  const relics = cards.filter((c) => c.spirit)
  assert.equal(rows.length, relics.length)
  for (const c of relics)
    assert.deepEqual(
      rows.find((r) => r[0] === c.name),
      [
        c.name,
        c.domain,
        c.grade,
        c.publicCopies + '公 / ' + c.reserveCopies + '备',
        '+' + c.equip.attack + '/+' + c.equip.defense,
        c.spirit.attack + '/' + c.spirit.defense,
        c.skill,
        c.spirit.returnSkill,
      ],
      c.name,
    )
})
test('附录 B 的所有启用角色及形态分别匹配卡表', () => {
  const rows = appendix('B')
  const characters = cards.filter((c) => !c.spirit && !c.retired)
  assert.equal(rows.length, characters.length)
  for (const c of characters) {
    const pool =
      c.poolZone +
      '×' +
      (c.publicCopies || c.reserveCopies) +
      (c.publicCopies && c.reserveCopies ? ' + 晋升叠×' + c.reserveCopies : '')
    assert.deepEqual(
      rows.find((r) => r[0] === c.rarity && r[1] === c.name),
      [c.rarity, c.name, c.attack + '/' + c.defense, pool, c.skill],
      c.id,
    )
  }
})
test('附录 C 的神谕效果、选秀轮次与互斥关系逐条匹配', () => {
  const rows = appendix('C')
  assert.equal(rows.length, hex.length)
  for (const h of hex) {
    const exclusions =
      h.exclusiveWith.map((id) => hex.find((other) => other.id === id).name).join('、') || '—'
    assert.deepEqual(
      rows.find((r) => r[0] === h.name),
      [h.name, h.category, h.availableStages.map((s) => 'R' + (s * 2 - 1)).join('/'), exclusions, h.effect],
      h.name,
    )
  }
})
