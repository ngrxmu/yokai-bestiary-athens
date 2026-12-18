import assert from 'node:assert/strict'
import test from 'node:test'
import { battleNotice, battleSpeed } from '../public/combat-timing.js'
import { impactPlan, school } from '../public/impact.js'

const event = (fx, text, actor = 0) => ({ fx, text, actor })

test('战斗提示按内容长度延长，快速、标准、慢速同时调节文字与动画', () => {
  const short = [event('skill', '猫头鹰之瞳 · 攻击 +1')]
  const long = [
    event('enter', '天穹之王·宙斯 · 攻擂登场'),
    event('bond', '黄金神谕 · 三界神权盟约'),
    event('relay', '接力生效 · +1/+1、+2/+2'),
    event('skill', '结界与神谕 · 攻击 +1 / 防御 +0'),
    event('skill', '天穹之王·宙斯 · 攻 6 / 防 6'),
  ]
  const [fast, normal, slow] = ['fast', 'normal', 'slow'].map(battleSpeed)
  assert.equal(battleSpeed(undefined), normal)
  assert.equal(battleSpeed('unknown'), normal)
  assert.ok(fast.motion < normal.motion && normal.motion < slow.motion)
  const single = battleNotice(short, normal)
  const chain = battleNotice(long, normal)
  assert.ok(single.duration >= 3000 && single.duration < chain.duration)
  assert.ok(chain.duration <= 5000)
  assert.ok(battleNotice(long, fast).duration < chain.duration)
  assert.ok(battleNotice(long, slow).duration > chain.duration)
  assert.deepEqual(
    [chain.headline, ...chain.details].map((row) => row.text),
    long.map((e) => e.text),
  )
})

test('相同的技能按双方分别计次，掷骰和战报原始事件保持独立', () => {
  const events = [
    event('skill', '雷荷 +1'),
    event('skill', '雷荷 +1'),
    event('skill', '雷荷 +1', 1),
    event('dice', '掷出 5 点'),
    event('dice', '掷出 5 点'),
  ]
  const original = structuredClone(events)
  const notice = battleNotice(events, battleSpeed('normal'))
  assert.deepEqual(
    [notice.headline, ...notice.details].map((e) => [e.fx, e.actor, e.count]),
    [
      ['dice', 0, 1],
      ['skill', 0, 2],
      ['skill', 1, 1],
      ['dice', 0, 1],
    ],
  )
  assert.deepEqual(events, original)
})

test('连续击破时突出攻防结果，同时保留伤害、穿透和接力说明', () => {
  const events = [
    event('attack', '天穹之王·宙斯 · 发动攻击'),
    event('hit', '受到 18 点伤害', 1),
    event('kill', '击破 · 海马战车'),
    event('leave', '海马战车 · 进入结界', 1),
    event('relay', '神谕接力 · +1/+0'),
    event('pierce', '穿透 · 溢出 2 点'),
  ]
  const { headline, details } = battleNotice(events, battleSpeed('normal'))
  assert.equal(headline.fx, 'kill')
  assert.deepEqual(
    details.map((e) => e.fx),
    ['hit', 'relay', 'pierce'],
  )
  assert.equal(details[0].actor, 1)
})

test('受击与反伤分别跟随实际目标，治疗、焚毁、抵挡和穿透不串位', () => {
  const cues = impactPlan(
    [
      { actor: 3, fx: 'hit', source: '天雷', hit: 3 },
      { actor: 5, fx: 'hit', source: '反伤', hit: 2 },
      { actor: 3, fx: 'kill', text: '击破 · 攻擂方' },
      { actor: 5, fx: 'hit', hit: 0 },
      { actor: 3, fx: 'heal', healed: 2 },
      { actor: 5, fx: 'burn' },
      { actor: 3, fx: 'pierce' },
    ],
    [3, 5],
  )
  assert.deepEqual(
    cues.map((c) => [c.target, c.kind, c.label, c.index]),
    [
      [3, 'bolt', '−3', 0],
      [5, 'wound', '−2', 0],
      [5, 'guard', '抵挡', 1],
      [3, 'bloom', '+2', 1],
      [3, 'fire', '', 2],
      [5, 'steel', '', 2],
    ],
  )
  assert.deepEqual(
    cues.slice(0, 4).map((c) => c.delay),
    [0, 102, 204, 306],
  )
  assert.equal(impactPlan([event('kill', '防御归零', 3)], [3, 5])[0].target, 3)
  assert.equal(impactPlan([event('kill', '斩杀', 3)], [3, 5])[0].target, 5)
})
test('长连锁保留伤害数字，合并同席同类接力并限制视觉负载', () => {
  const relays = Array(20).fill(event('relay', '逆流'))
  assert.equal(impactPlan(relays, [0, 1]).length, 1)
  assert.equal(school(relays[0]), 'tide')
  const cues = impactPlan([...relays, ...Array(18).fill({ actor: 1, hit: 1 })], [0, 1])
  assert.equal(cues.length, 10)
  assert.ok(cues.every((c) => c.target === 1 && c.label === '−1' && c.delay <= 680))
})
