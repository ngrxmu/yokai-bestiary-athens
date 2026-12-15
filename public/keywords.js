import { data, esc, icon, simple } from './ui.js'

// The first spelling is the title. Short battle badges and alternate card text
// resolve to the same rule without rewriting the text printed on the card.
const rules = new Map()
function group(category, symbol, entries) {
  for (const [names, text, note] of entries) {
    const labels = names.split('|')
    const rule = { category, symbol, title: labels[0], text, note }
    for (const label of labels) rules.set(label, rule)
  }
}

group('攻防机制', 'sword', [
  ['穿透', '击破守擂牌后，溢出伤害会打向对方手动翻开的下一张守擂牌，直到伤害用尽或对方守擂成功。', '攻擂成功技只触发一次。每张被击破的守擂牌仍会结算离场效果。'],
  ['先手抉择权', '双方掷骰，点数较高的一方选择先攻或先守。点数相同则重掷。守方先翻牌，攻方随后翻牌。'],
  ['溢出|溢出攻击力|溢出伤害', '实际伤害超过守擂牌剩余防御力的部分。伤害恰好等于剩余防御时能击破，但没有溢出。', '只有获得穿透或其他明确效果时，溢出才会影响下一张牌。'],
  ['攻擂成功|成功攻擂', '本次伤害达到或超过对方剩余防御力，击破守擂牌。攻擂成功技在首张守擂牌被击破时结算。'],
  ['守擂成功|成功守擂', '承受本次伤害后仍有防御力，角色留在场上继续守擂。已扣除的防御力不会自动恢复。'],
  ['攻擂失败', '未能击破守擂牌，攻方结算失败效果后离场，下一回合由同一方翻新牌继续攻擂。'],
  ['守擂失败', '守擂牌的剩余防御力降至零或以下，结算失败和离场效果。若有穿透伤害，守方需要继续翻牌。'],
  ['基础攻防|基础攻击力|基础防御力|基础防御', '卡牌自身的攻击力和防御力，不包括装备、接力、光环等额外加成。数值写作「攻击 / 防御」。'],
  ['承受伤害|实际承受1次伤害', '只有实际扣除至少 1 点防御力才算受伤。免疫或减免使伤害归零时，不会触发受伤效果。'],
  ['自由属性|可自由分配属性|可分配属性', '把给出的点数自行分配给当前角色的攻击力和防御力。两项分配之和等于可用点数。'],
])
group('战斗状态', 'shield', [
  ['免疫首次伤害|首次免疫伤害|首次免疫|免疫所受到的第一次伤害|免疫', '将本次登场后第一次受到的伤害降为 0，随后消耗免疫。实际伤害为 0 时，不触发受伤效果。', '攻方的登场技和攻擂失败技仍可正常结算。神谕「诸神黄昏」会使免疫和减伤失效。'],
  ['伤害减免|受伤减免|减伤', '扣除防御力前，先按效果减少本次伤害。减免比例、取整方式和最低伤害以具体卡牌为准。', '神谕「诸神黄昏」会使双方的伤害减免和首次免疫失效。'],
  ['沉默|技能失效', '封锁目标角色自身的技能。神器装备、结界光环、契约之力、神谕和接力印记仍然生效。', '若效果只指明某种技能或时机，则按卡面指定的范围结算。'],
  ['双倍登场', '同一张角色牌的登场技能连续结算两次。只翻一张牌，不会多消耗一次接力印记。', '沉默会封锁角色的登场技能。有次数限制的效果仍受限制。'],
  ['神谕接力|接力印记|攻防接力|下一棒|接力', '把增益留给己方下一张登场的角色。角色登场时自动消耗印记，获得对应攻防加成、穿透、免疫或双倍登场。', '相同印记不重复叠加，不同印记可以同时生效。'],
  ['抉择', '在技能指定的时机，从两种效果中选一种结算。除非另有说明，未选的效果不会触发。'],
  ['登场技|登场技能', '角色翻开进入擂台时结算的自身技能。先检查沉默、接力与其他加成，再结算登场技，之后可以装备神器。'],
  ['光环|属性光环', '满足条件时，为指定角色或神器提供加成。常见来源是结界区的角色。器灵默认不享受结界属性光环。'],
])
group('牌库与区域', 'cards', [
  ['逆流', '将己方牌库最底下的一张牌移到牌库顶。它会带着已有的蓄力加成，在下一次从牌顶翻牌时登场。', '若技能另有数量或加成说明，按该技能执行。逆流本身不会自动翻牌。'],
  ['沉底蓄力|沉底', '把牌放到牌库底，并按效果给这张牌附加攻防。加成随牌保留，到它下次登场时生效。', '可以用逆流提前把这张牌送回牌库顶。'],
  ['检视|控顶', '查看效果指定的牌库顶卡牌，再按说明排序、置顶、置底或移动。检视不会让角色登场。'],
  ['置顶', '把指定卡牌移到牌库顶部。若牌序不再改变，它将是下一张翻开的牌。'],
  ['置底', '把指定卡牌移到牌库最底部。只有明确写有蓄力或加成时，置底才会提供额外攻防。'],
  ['结界区', '战败角色默认进入这里，可提供光环或满足羁绊条件。同名牌或明确允许共席的牌可以共享席位。', '默认有 8 席。占用刚好达到上限仍可继续，超过当前上限才会落败。'],
  ['退场区', '存放因效果退场的牌，不占结界席位。部分技能可以将这些牌放回牌库。', '这里的冥府牌默认最多 10 张，每有 2 张还会触发冥河压境。'],
  ['本战移除', '这张牌暂时离开本场对战，不进入结界区或退场区。下场对战会回归。'],
  ['永久销毁', '从你的个人牌池中永久移除这张牌。本局后续场次也无法再使用这一张牌。'],
  ['渡河|双渡河', '己方结界区凑齐两张冥府牌时，两张牌立即一起转入退场区，并结算渡河效果。'],
  ['冥河压境', '退场区每有 2 张冥府牌，当前结界席位上限减少 1 席，最低保留 2 席。移走冥府牌可恢复相应席位。'],
  ['冥府爆库', '退场区的冥府牌数量超过当前上限时，本场直接落败。默认上限为 10 张，正好 10 张仍安全。'],
  ['结界爆库|结界区满席', '结界区占用席位超过当前上限时，本场直接落败。刚好满席仍安全。'],
  ['牌库耗尽', '需要从牌库翻牌登场时已经无牌可翻，本场落败。翻出最后一张牌时仍能继续战斗。'],
])
group('神器机制', 'forge', [
  ['器灵归手技|器灵归手|归手技', '神器以器灵形态参战，战败或因效果离场回到手牌时，立即结算一次归手技。回手后可在下次装备时使用。', '作为装备回手时，只有效果明确说明才会触发归手技。'],
  ['器灵|器灵形态', '备战时把神器洗入牌库，翻到时按器灵攻防上场。器灵离场回手时会触发归手技。'],
  ['装备技|装备技能|装备神器', '己方角色登场时，可从手牌中为其装备神器，获得装备攻防并按卡面结算技能。默认每名角色只能装备一件。'],
  ['失去灵力', '角色离场后，已装备的神器通常失去灵力，本战无法再使用。充能等效果可以让它重新可用。'],
  ['回手', '把神器放回手牌，之后可以再次装备。若是器灵离场回手，还会触发归手技。'],
  ['充能', '让已失去灵力的神器在本战重新可用。回到手牌还是直接装备，以及是否触发归手技，按具体效果执行。'],
  ['重铸', '将手牌中的一件神器换成同品级的另一件随机神器。可重铸的范围和次数由效果决定。'],
])
group('备战资源', 'gem', [
  ['神恩', '可用于神域聚焦、扩建结界和从秘库请神。战斗和结算奖励都能提供神恩，未使用的神恩可以留到下一轮。'],
  ['神域聚焦', '刷新商店时，指定前两个未锁定槽位的神域。通常消耗 2 点神恩和 1 金币，也可以只花 3 点神恩。'],
])
group('变化与羁绊', 'star', [
  ['效仿', '只复制目标的技能。自身名称、属性和基础攻防都保留。'],
  ['拟态', '复制目标的名称、属性和技能，保留自身基础攻防。可用复制的身份满足羁绊条件。'],
  ['重塑', '完全变为选中的角色，包括名称、属性、技能和基础攻防。变化持续到本战结束。'],
  ['神话共席|神王共席|共享结界席位|共享同一结界席位|共享席位|共席', '符合卡面或羁绊条件的多张牌，在结界区合计只占一个席位。各张牌仍分别保留自身效果。'],
  ['跨神域羁绊|羁绊', '不同神域的指定角色满足条件时，获得额外效果。有些羁绊还允许指定成员共享结界席位。'],
  ['寄生', '阿佛洛狄忒进入其他角色的席位，为对应属性提供加成。该席位只剩她自己时，她会转入退场区。'],
  ['进化', '备战时可把 N 级凡人替换为对应的 R 级角色。通常消耗 1 金币，部分神谕可以免除费用。'],
  ['战意', '莱昂每完成一场对战获得 1 层战意，获胜再加 1 层，最多 4 层。姿态说明中的 N 为当前层数。'],
  ['反噬', '提丰登场时，若己方结界有非烈焰 SSR，将这些牌全部移入退场区。每移出一张，提丰的攻击和防御各降低 2 点。'],
  ['灭世魔焰', '提丰登场时，己方结界没有非烈焰 SSR 且至少有两张烈焰牌，便获得 3 点攻击和穿透，并将对方牌库顶一张牌移入退场区。'],
  ['青铜羽翼', '备战阶段花费 8 金币，使 R 级塔罗斯晋升为 SR。'],
  ['赫菲斯托斯熔核', '累计赢得 3 场对战后，可在备战阶段使 SR 级塔罗斯晋升为 SSR。'],
  ['神血装甲', '拓展 2 个结界席位后，可在备战阶段使 SSR 级塔罗斯晋升为 SP。仍需有可用的 SP 名额。'],
  ['黄金神卵', '每战进度加 1，获胜再加 1。进度达到 3 时孵化，获得自选天级神器、随机 SSR 和 6 金币，之后 SSR 与 SP 获得 +2/2 和穿透。'],
])

// Resolve whole bracketed references before matching shorter words inside them.
const tokens = /【[^】]+】|\+\d+\/\+?\d+(?:接力|沉底蓄力)/.source
const pattern = new RegExp([tokens, ...[...rules.keys()].sort((a, b) => b.length - a.length)].join('|'), 'gu')
const references = new Map()
export function setReferences({ rules, cards, domains }) {
  references.clear()
  for (const { name, summary } of rules.crossDomainBonds)
    references.set(name, { title: name, symbol: 'people', category: '史诗羁绊', text: summary })
  for (const { name, identity } of domains) {
    const special = rules.specialAttributes.find((a) => a.term.startsWith(name + '属性'))
    const text = special ? special.description.replace(/[【】]/g, '') : identity
    references.set(name, { title: name, symbol: 'temple', category: '神域', text })
  }
  for (const { name, n } of cards) references.set(name, { card: n })
}

export function keyword(label) {
  const amount = /^\+(\d+)\/\+?(\d+)(接力|沉底蓄力)$/.exec(label)
  if (amount) {
    const [, atk, def, effect] = amount
    const target = effect === '接力' ? '己方下一张登场的角色' : '被置底的这张牌下次登场时'
    const bonus = [Number(atk) && atk + ' 点攻击力', Number(def) && def + ' 点防御力'].filter(Boolean)
    return { ...rules.get(effect), title: label, text: target + '获得 ' + bonus.join('和 ') + '。' }
  }
  if (label === '金羊毛护佑：免疫首次伤害') return rules.get('免疫首次伤害')
  return rules.get(label) ?? references.get(label)
}

export function fmt(text, currentTitle) {
  return esc(text).replace(pattern, (word) => {
    const bracketed = word.startsWith('【')
    const label = bracketed ? word.slice(1, -1) : word
    const entry = keyword(label)
    if (!entry) return `<em>${word}</em>`
    if (currentTitle && entry.title === currentTitle) return word
    const link = entry.card != null ? data('detail', entry.card) : data('keyword', label)
    return `<button type="button" class="keyword${bracketed ? ' marked' : ''}" ${link} aria-haspopup="dialog">${word}</button>`
  })
}

// Related terms share a single dialog. Following a link back to a previous
// definition shortens the path, so two cross-references cannot form a loop.
const trail = []
export function showKeyword(dialog, label) {
  const entry = keyword(label)
  if (!entry?.text) return
  if (!dialog.open) trail.length = 0
  const seen = trail.findIndex((item) => item.title === entry.title)
  if (seen >= 0) trail.length = seen
  const parent = trail.at(-1)
  trail.push({ label, title: entry.title })
  dialog.innerHTML = `<article>
    <header><span class="term-symbol">${icon(entry.symbol, 25)}</span>
      <div><small>${esc(entry.category)}</small><h2 id="term-title">${esc(entry.title)}</h2></div>
      ${simple('dismissKeyword', 'close', '关闭词条说明')}
    </header>
    <p id="term-text">${fmt(entry.text, entry.title)}</p>
    ${entry.title === '穿透' ? '<div class="term-example"><span><b>8</b>实际伤害</span>−<span><b>5</b>剩余防御</span>=<span><b>3</b>穿透伤害</span></div>' : ''}
    ${entry.note ? '<p class="term-note">' + fmt(entry.note, entry.title) + '</p>' : ''}
    ${parent ? `<button class="term-back" ${data('keyword', parent.label)}>${icon('back', 16)} 返回「${esc(parent.title)}」</button>` : ''}
  </article>`
  dialog.scrollTop = 0
  if (dialog.open) dialog.querySelector('.circle').focus({ preventScroll: true })
  else dialog.showModal()
}
