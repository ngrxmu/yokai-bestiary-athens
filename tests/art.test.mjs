import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { cards, heroes, catalog } from '../engine/catalog.mjs'
import { art, back, card } from '../public/ui.js'
import { previewContent } from '../public/preview.js'
import { buffBadge, buffTable } from '../public/buffs.js'
import { setReferences } from '../public/keywords.js'

test('每张角色牌、神器牌和契约者都有独立的 WebP 插画', () => {
  const seen = new Map()
  const previews = new Set()
  for (const item of [...cards, ...heroes]) {
    const n = item.art
    const path = `art/card-${n}.webp`
    const small = `art/web-1/card-${n}.webp`
    assert.ok(art(n).includes(`src="${small}"`), item.name)
    assert.ok(art(n, true).includes(`src="${path}"`), item.name)
    const file = readFileSync(new URL(`../public/${path}`, import.meta.url))
    const thumbnail = readFileSync(new URL(`../public/${small}`, import.meta.url))
    assert.equal(thumbnail.toString('ascii', 8, 12), 'WEBP', small)
    assert.ok(thumbnail.length < file.length, item.name)
    previews.add(createHash('sha256').update(thumbnail).digest('hex'))
    assert.equal(file.toString('ascii', 8, 12), 'WEBP', path)
    const hash = createHash('sha256').update(file).digest('hex')
    assert.ok(!seen.has(hash), `${path} 与 ${seen.get(hash)} 重复`)
    seen.set(hash, path)
  }
  assert.equal(previews.size, seen.size)
})

test('稀有度对应各自的卡框，翻牌前牌背不显示等级', () => {
  const css = readFileSync(new URL('../public/cards.css', import.meta.url), 'utf8')
  const rims = new Set()
  for (const tier of new Set(cards.map((c) => c.rarity))) {
    const example = cards.find((c) => c.rarity === tier)
    assert.ok(card(example).includes(`data-rarity="${tier}"`))
    const rule = css.split(`.card[data-rarity="${tier}"] {`)[1]?.split('}')[0]
    const src = rule?.match(/--trim:\s*url\((art\/web-1\/frame-[\w-]+\.webp)\)/)?.[1]
    assert.ok(src, tier)
    const file = readFileSync(new URL(`../public/${src}`, import.meta.url))
    assert.equal(file.toString('ascii', 8, 12), 'WEBP', src)
    assert.ok(file.includes(Buffer.from('ALPH')), src)
    const hash = createHash('sha256').update(file).digest('hex')
    assert.ok(!rims.has(hash), src)
    rims.add(hash)
  }
  assert.doesNotMatch(back('unseal', 0), /data-card|data-rarity|filigree|illustration/)
  assert.doesNotMatch(back('reveal', 1), /data-card/)
})

test('手机背景和牌背采用小文件，放大卡牌后使用原图', () => {
  const c = cards[0]
  assert.ok(card(c).includes(art(c.art)))
  assert.ok(card(c, 'zoom').includes(art(c.art, true)))
  const image = (name) => readFileSync(new URL(`../public/art/web-1/${name}.webp`, import.meta.url))
  for (const name of ['athena', 'olympus']) {
    const mobile = image(name + '-mobile')
    assert.equal(mobile.toString('ascii', 8, 12), 'WEBP')
    assert.ok(mobile.length < image(name).length)
  }
  assert.ok(image('back').length < 160 * 1024)
})

test('悬停使用卡号而非操作序号，角色与神器效果完整且预览本身不会触发点击', () => {
  for (const c of cards) {
    const markup = card(c, 'manage', 2)
    assert.ok(markup.includes(`data-card="${c.n}"`))
    assert.ok(markup.includes('data-do="manage" data-arg="2"'))
    const html = previewContent(cards, c.n, null, 'detail')
    const text = html.replace(/<[^>]+>/g, '')
    assert.ok(text.includes(c.name) && text.includes(c.skill), c.name)
    if (c.spirit) assert.ok(text.includes(c.spirit.returnSkill.replace('归手技：', '')), c.name)
    assert.doesNotMatch(html, /<button|data-do=/)
  }
})

test('场上预览包含剩余防御、复制的技能和装备，其他场合只显示卡面信息', () => {
  const live = { n: 77, role: '守', atk: 16, def: 3, max: 12, gear: [111], pierce: true, skill: 23 }
  const html = previewContent(cards, 77, live, 'detail')
  assert.match(html, /场上/)
  assert.match(html, /<b>16<\/b>/)
  assert.match(html, /3\/12/)
  assert.match(html, /守擂 · 穿透/)
  assert.match(html, /宙斯雷霆矛/)
  assert.match(html, /复制技能 · 天穹之王·宙斯/)
  assert.doesNotMatch(previewContent(cards, 77, null, 'manage'), /场上|3\/12|点击卡面/)
  assert.doesNotMatch(previewContent(cards, 78, live, 'detail'), /3\/12|已装备/)
})

test('属性标记和悬停仅展示对应的场上牌，点击详情可追溯神谕、装备和伤害来源', () => {
  setReferences(catalog)
  const f = {
    n: 4,
    origin: 4,
    skill: 4,
    role: '守',
    gear: [111],
    base: { atk: 2, def: 5 },
    atk: 6,
    max: 7,
    def: 3,
    buffs: [
      { source: '神谕 · 雅典娜的隐忍', atk: 0, def: 2, count: 1 },
      { source: '装备 · 宙斯雷霆矛', atk: 4, def: 0, count: 1 },
    ],
    defChanges: [{ source: '受伤 · 斯巴达新兵', atk: 0, def: -4, count: 2 }],
  }
  const badge = buffBadge(f, 0)
  assert.match(badge, /data-field="0"/)
  assert.match(badge, /攻 \+4/)
  assert.match(badge, /防 −2/)
  assert.equal(buffBadge(null, 0), '')
  assert.equal(buffBadge({ ...f, buffs: [], defChanges: [] }, 0), '')
  const hover = previewContent(cards, 4, f, 'detail')
  assert.match(hover, /雅典娜的隐忍/)
  assert.match(hover, /斯巴达新兵 ×2/)
  assert.match(hover, /−4/)
  assert.match(hover, /3\/7/)
  assert.doesNotMatch(hover, /<button|data-do=/)
  assert.doesNotMatch(previewContent(cards, 5, f, 'detail'), /属性来源/)
  const detail = buffTable(f, catalog)
  assert.match(detail, /data-do="hexInfo" data-arg="12"/)
  assert.match(detail, /data-do="detail" data-arg="111"/)
  assert.match(detail, /data-do="detail" data-arg="0"/)
  assert.match(detail, /当前攻防<\/th><td>6<\/td><td>3<\/td>/)
})
