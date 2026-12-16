import test from 'node:test'
import assert from 'node:assert/strict'
import { catalog } from '../engine/catalog.mjs'
import { fmt, keyword, setReferences } from '../public/keywords.js'

setReferences(catalog)

test('角色、神器、神谕、契约和羁绊中的括号词条都有释义或卡牌详情', () => {
  const effects = [
    ...catalog.cards.flatMap((c) => [c.skill, c.spirit?.returnSkill]),
    ...catalog.hex.map((h) => h.effect),
    ...catalog.heroes.map((h) => h.contractPower.description),
    ...catalog.rules.crossDomainBonds.map((b) => b.summary),
  ]
  for (const effect of effects.filter(Boolean)) {
    const html = fmt(effect)
    for (const [word, label] of effect.matchAll(/【([^】]+)】/g)) {
      const entry = keyword(label)
      assert.ok(entry, label)
      if (entry.card != null) assert.equal(catalog.cards[entry.card].name, label)
      else assert.ok(entry.text && entry.title, label)
      assert.ok(html.includes('>' + word + '</button>'), word)
    }
  }
})

test('卡面与擂台的词条使用同一解释，完整词条优先于短词', () => {
  const html = fmt('【穿透】与穿透、神谕接力、免疫首次伤害、器灵归手技')
  assert.deepEqual(
    [...html.matchAll(/data-arg="([^"]+)"/g)].map((m) => m[1]),
    ['穿透', '穿透', '神谕接力', '免疫首次伤害', '器灵归手技'],
  )
  assert.match(keyword('穿透').text, /溢出/)
  assert.match(keyword('穿透').note, /只触发一次/)
  assert.match(keyword('冥河双渡').text, /不造成伤害/)
  for (const label of ['免疫', '首次免疫', '首次免疫伤害', '金羊毛护佑：免疫首次伤害'])
    assert.equal(keyword(label), keyword('免疫首次伤害'))
  assert.equal(keyword('技能失效'), keyword('沉默'))
  assert.equal(keyword('下一棒'), keyword('神谕接力'))
})

test('数值词条分别说明攻防加成和生效对象', () => {
  assert.match(keyword('+2/0接力').text, /下一张.*2 点攻击力。/)
  assert.match(keyword('+0/3接力').text, /下一张.*3 点防御力。/)
  assert.match(keyword('+1/+2沉底蓄力').text, /这张牌下次登场.*1 点攻击力和 2 点防御力/)
  assert.match(fmt('获得+1/1接力'), /data-arg="\+1\/1接力"/)
})

test('卡名直接链接图鉴，未知标签保留原文，动态文本不能注入 HTML', () => {
  const card = catalog.cards.find((c) => c.name === '天穹之王·宙斯')
  assert.ok(fmt('【' + card.name + '】').includes('data-do="detail" data-arg="' + card.n + '"'))
  assert.equal(fmt('【未收录】'), '<em>【未收录】</em>')
  const html = fmt('<img src="X">【穿透】&【<script>】')
  assert.doesNotMatch(html, /<img|<script>/)
  assert.match(html, /&lt;img src=&quot;X&quot;&gt;/)
  assert.match(html, /&amp;<em>【&lt;script&gt;】/)
})
