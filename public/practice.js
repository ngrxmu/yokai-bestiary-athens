import { card, button as btn } from './ui.js'

// Standalone decisions. The cards open the same reference pages as a live match.
// No room, deck edits or match history are created by answering a question.
export const lessons = [
  {
    title: '破防换边', cards: [1, 4],
    question: '海盗以 3 攻挑战只剩 3 防的重装兵。双方没有其他加成，交战后谁守擂？',
    options: ['重装兵继续守擂', '海盗转为守方'], correct: 1,
    why: '攻击达到剩余防御就能击破。若重装兵还剩 4 防，它就会以 1 防继续守擂。',
  },
  {
    title: '满席自救', cards: [84, 14, 15],
    question: '结界已占 9 席。卡戎可以摆渡一张牌。雏鹰独占一席，两张侍女共用另一席。怎样给下一张异名牌留位？',
    options: ['摆渡雏鹰', '摆渡一张侍女'], correct: 0,
    why: '雏鹰离开后占用降到 8 席。只带走一张侍女，另一张仍占原席，再开一席就会爆库。',
  },
  {
    title: '器灵归手', cards: [120, 98],
    question: '神铠作为器灵以 6 攻挑战满防的阿特拉斯。交战后神铠战败，没有其他技能干预，它会去哪里？',
    options: ['进入结界', '进入失灵区', '回手并触发归手技'], correct: 2,
    why: '神铠以器灵身份离场时回手，并对敌方场上角色造成 2 点伤害。作为装备随角色战败时，通常才会失灵。',
  },
  {
    title: '塔罗斯重启', cards: [94, 111],
    question: '塔罗斯带着雷霆矛，本战第一次战败。己方牌库还有 3 张牌。接下来会发生什么？',
    options: ['塔罗斯回到第 2 张，矛回手', '塔罗斯留在退场区，矛失灵'], correct: 0,
    why: '塔罗斯离场时让装备回手。每战首次进退场区会自动回库，第二次就留在退场区。',
  },
  {
    title: '迈达斯点金', cards: [95, 4],
    question: '迈达斯攻擂，成功点化重装兵。敌方已有 9 席，其中一席还有另一张重装兵。雕像战败进入结界时会怎样？',
    options: ['和同名牌共席', '独占第 10 席，敌方落败'], correct: 1,
    why: '点金将守擂者的攻击降为 0 并沉默。纯金雕像即使遇到同名角色，也必须独占一席。',
  },
  {
    title: '普罗透斯拟态', cards: [96, 15],
    question: '初态普罗透斯拟态为金苹果侍女。没有其他加成，结算后基础攻防与获得的雷荷是多少？',
    options: ['2/2，2 层', '4/4，2 层', '6/6，4 层'], correct: 1,
    why: '初态保留自身 4/4，结算一次侍女登场。累计拟态 3 次后的备战阶段才觉醒为 6/6 的潮汐态。',
  },
  {
    title: '阿特拉斯腾席', cards: [98, 14, 15],
    question: '阿特拉斯离场可带走两张牌。雏鹰和侍女各自单独占一席，另有两张海盗共席。哪种选法能腾出两席？',
    options: ['两张海盗', '一张海盗和雏鹰', '雏鹰和侍女'], correct: 2,
    why: '两张单独占席的角色潜航到牌底，分别空出一席。阿特拉斯随后本战移除，不占用结界。',
  },
  {
    title: '潘多拉控骰', cards: [99, 111],
    question: '你有 1 金，退场区有一名可逆流角色，雷霆矛已失灵。想同时救回角色并让神器回手，该指定几点？',
    options: ['6 点', '3 点', '1 点'], correct: 0,
    why: '5 或 6 点会逆流一张非同名退场牌，并给失灵神器充能。本战首次还能获得 2 金，指定点数花费 1 金。',
  },
]

export function practice(catalog, panel, modal) {
  const index = panel.index ?? 0
  const { title, cards, question, options, correct, why } = lessons[index]
  const solved = panel.answer === correct
  const end = index === lessons.length - 1
  const feedback = solved
    ? '答对了。' + why
    : panel.answer == null ? '点击卡牌可查阅技能。' : '再试一次。可以先查看卡牌的技能。'
  return modal('战术练习 · ' + (index + 1) + ' / ' + lessons.length, `
    <article class="practice">
      <div class="row center">${cards.map((n) => card(catalog.cards[n])).join('')}</div>
      <h3>${title}</h3><p>${question}</p>
      <div class="practice-choices">${options.map((text, i) =>
        btn('answerLesson', text, i, panel.answer === i ? (solved ? 'gold' : 'attempt') : '', solved)).join('')}</div>
      <p role="status">${feedback}</p>
      <div class="row center">${btn('goLesson', '上一题', index - 1, 'tiny', !index)}
        ${end ? btn('close', '返回试炼', '', 'tiny') : btn('goLesson', solved ? '下一题' : '跳过', index + 1, 'tiny')}
      </div>
    </article>`, 'medium')
}
