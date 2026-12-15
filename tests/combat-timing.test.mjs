import assert from 'node:assert/strict'
import test from 'node:test'
import { battleNotice, battleSpeed } from '../public/combat-timing.js'

const event = (fx, text, actor = 0) => ({ fx, text, actor })

test('战斗提示按内容长度延长，快速、标准、慢速同时调节文字与动画', () => {
  const short = [event('skill', '猫头鹰之瞳 · 攻击 +1')]
  const long = [
    event('enter', '天穹之王·宙斯 · 攻擂登场'),
    event('bond', '史诗羁绊 · 奥林匹斯三巨头'),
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
  assert.deepEqual([chain.headline, ...chain.details].map((row) => row.text), long.map((e) => e.text))
})

test('相同的技能按双方分别计次，掷骰和战报原始事件保持独立', () => {
  const events = [
    event('skill', '神恩 +1'),
    event('skill', '神恩 +1'),
    event('skill', '神恩 +1', 1),
    event('dice', '掷出 5 点'),
    event('dice', '掷出 5 点'),
  ]
  const original = structuredClone(events)
  const notice = battleNotice(events, battleSpeed('normal'))
  assert.deepEqual([notice.headline, ...notice.details].map((e) => [e.fx, e.actor, e.count]), [
    ['dice', 0, 1],
    ['skill', 0, 2],
    ['skill', 1, 1],
    ['dice', 0, 1],
  ])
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
  assert.deepEqual(details.map((e) => e.fx), ['hit', 'relay', 'pierce'])
  assert.equal(details[0].actor, 1)
})
