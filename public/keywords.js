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
  [
    '穿透',
    '击破守擂牌后，溢出伤害会打向对方手动翻开的下一张守擂牌，直到伤害用尽或对方守擂成功。',
    '攻擂成功技只触发一次。每张被击破的守擂牌仍会结算离场效果。',
  ],
  ['先手抉择权', '双方掷骰，点数较高的一方选择先攻或先守。点数相同则重掷。守方先翻牌，攻方随后翻牌。'],
  [
    '溢出|溢出攻击力|溢出伤害',
    '实际伤害超过守擂牌剩余防御力的部分。伤害恰好等于剩余防御时能击破，但没有溢出。',
    '只有获得穿透或其他明确效果时，溢出才会影响下一张牌。',
  ],
  ['攻擂成功|成功攻擂', '本次伤害达到或超过对方剩余防御力，击破守擂牌。攻擂成功技在首张守擂牌被击破时结算。'],
  ['守擂成功|成功守擂', '承受本次伤害后仍有防御力，角色留在场上继续守擂。已扣除的防御力不会自动恢复。'],
  ['攻擂失败', '未能击破守擂牌，攻方结算失败效果后离场，下一回合由同一方翻新牌继续攻擂。'],
  ['守擂失败', '守擂牌的剩余防御力降至零或以下，结算失败和离场效果。若有穿透伤害，守方需要继续翻牌。'],
  [
    '基础攻防|基础攻击力|基础防御力|基础防御',
    '卡牌自身的攻击力和防御力，不包括装备、接力、光环等额外加成。数值写作「攻击 / 防御」。',
  ],
  [
    '承受伤害|实际承受1次伤害',
    '只有实际扣除至少 1 点防御力才算受伤。免疫或减免使伤害归零时，不会触发受伤效果。',
  ],
])
group('战斗状态', 'shield', [
  [
    '免疫首次伤害|首次免疫伤害|首次免疫|免疫所受到的第一次伤害|免疫',
    '将本次登场后第一次受到的伤害降为 0，随后消耗免疫。实际伤害为 0 时，不触发受伤效果。',
    '攻方的登场技和攻擂失败技仍可正常结算。神谕「诸神黄昏·破界」会使免疫和减伤失效。',
  ],
  [
    '伤害减免|受伤减免|减伤',
    '扣除防御力前，先按效果减少本次伤害。减免比例、取整方式和最低伤害以具体卡牌为准。',
    '神谕「诸神黄昏·破界」会使双方的伤害减免和首次免疫失效。',
  ],
  [
    '沉默|技能失效',
    '封锁目标角色自身的技能。神器装备、结界光环、契约之力、神谕和接力印记仍然生效。',
    '若效果只指明某种技能或时机，则按卡面指定的范围结算。',
  ],
  [
    '双倍登场',
    '同一张角色牌的登场技能连续结算两次。只翻一张牌，不会多消耗一次接力印记。',
    '沉默会封锁角色的登场技能。有次数限制的效果仍受限制。',
  ],
  [
    '神谕接力|接力印记|攻防接力|下一棒|接力',
    '把增益留给己方下一张登场的角色。角色登场时自动消耗印记，获得对应攻防加成、穿透、免疫或双倍登场。',
    '中途翻出器灵会保留印记。同种状态印记只消耗一次，数值加成可以相加。',
  ],
  ['抉择', '在技能指定的时机，从两种效果中选一种结算。除非另有说明，未选的效果不会触发。'],
  [
    '登场技|登场技能',
    '角色翻开进入擂台时结算的自身技能。先检查沉默、接力与其他加成，再结算登场技，之后可以装备神器。',
  ],
  [
    '光环|属性光环',
    '满足条件时，为指定角色或神器提供加成。常见来源是结界区的角色。器灵默认不享受结界属性光环。',
  ],
])
group('牌库与区域', 'cards', [
  [
    '逆流',
    '将己方牌库最底下的一张牌移到牌库顶。它会带着已有的蓄力加成，在下一次从牌顶翻牌时登场。',
    '若技能另有数量或加成说明，按该技能执行。逆流本身不会自动翻牌。',
  ],
  [
    '沉底蓄力|沉底',
    '把牌放到牌库底，并按效果给这张牌附加攻防。加成随牌保留，到它下次登场时生效。',
    '可以用逆流提前把这张牌送回牌库顶。',
  ],
  ['检视|控顶', '查看效果指定的牌库顶卡牌，再按说明排序、置顶、置底或移动。检视不会让角色登场。'],
  ['置顶', '把指定卡牌移到牌库顶部。若牌序不再改变，它将是下一张翻开的牌。'],
  ['置底', '把指定卡牌移到牌库最底部。只有明确写有蓄力或加成时，置底才会提供额外攻防。'],
  [
    '结界区',
    '战败角色默认进入这里，可提供光环或满足羁绊条件。同名牌或明确允许共席的牌可以共享席位。',
    '默认有 8 席。占用刚好达到上限仍可继续，超过当前上限才会落败。',
  ],
  [
    '退场区',
    '存放因效果退场的牌，不占结界席位。部分技能可以将这些牌放回牌库。',
    '这里的冥府牌默认最多 10 张，每有 2 张还会触发冥河压境。',
  ],
  ['本战移除', '这张牌暂时离开本场对战，不进入结界区或退场区。下场对战会回归。'],
  ['渡河|冥河双渡|双渡|双渡河', '己方结界区凑齐两张冥府牌时，两张立即一起进入退场区。双渡本身不造成伤害，哈迪斯等在渡河时生效的技能另行结算。'],
  ['冥河压境', '退场区每有 2 张冥府牌，当前结界席位上限减少 1 席，最低保留 2 席。移走冥府牌可恢复相应席位。'],
  ['冥府爆库', '退场区的冥府牌数量超过当前上限时，本场直接落败。默认上限为 10 张，正好 10 张仍安全。'],
  ['结界爆库|结界区满席', '结界区占用席位超过当前上限时，本场直接落败。刚好满席仍安全。'],
  ['牌库耗尽', '需要从牌库翻牌登场时已经无牌可翻，本场落败。翻出最后一张牌时仍能继续战斗。'],
])
group('神器机制', 'forge', [
  [
    '器灵归手技|器灵归手|归手技',
    '神器以器灵形态参战，战败或因效果离场回到手牌时，立即结算一次归手技。回手后可在下次装备时使用。',
    '作为装备回手时，只有效果明确说明才会触发归手技。',
  ],
  ['器灵|器灵形态', '备战时把神器洗入牌库，翻到时按器灵攻防上场。器灵离场回手时会触发归手技。'],
  [
    '装备技|装备技能|装备神器',
    '己方角色登场时，可从手牌中为其装备神器，获得装备攻防并按卡面结算技能。默认每名角色只能装备一件。',
  ],
  ['失去灵力', '角色离场后，已装备的神器通常进入失灵区。可以用充能把它收回手牌，也可以铸灵入库。'],
  ['回手', '把神器放回手牌，之后可以再次装备。若是器灵离场回手，还会触发归手技。'],
  ['充能', '将本战已失灵的神器收回手牌。充能本身不触发器灵归手技。锻造神锤会把充能的神器当场装备。'],
  ['重铸', '将一件手牌神器换成另一件同级库存神器。地级可自选，天级随机。'],
])
group('备战资源', 'gem', [
  ['神恩', '可用于神域聚焦、扩建结界和从秘库请神。战斗和结算奖励都能提供神恩，未使用的神恩可以留到下一轮。'],
  ['普通刷新', '主备战和中场整备各免费开店一次。手动刷新优先用限时券、永恒券，之后每次 2 金。'],
  ['神域聚焦', '刷新商店时，指定前两个未锁定槽位的神域。通常消耗 2 点神恩和 1 金币，也可以只花 3 点神恩。'],
])
group('变化与羁绊', 'star', [
  ['效仿', '只复制目标的技能。自身名称、属性和基础攻防都保留。'],
  ['拟态', '复制目标的名称、属性和技能，保留自身基础攻防。可用复制的身份满足羁绊条件。'],
  ['重塑', '完全变为选中的角色，包括名称、属性、技能和基础攻防。变化持续到本战结束。'],
  [
    '神话共席|神王共席|共享结界席位|共享同一结界席位|共享席位|共席',
    '符合卡面或羁绊条件的多张牌，在结界区合计只占一个席位。各张牌仍分别保留自身效果。',
  ],
  ['跨神域羁绊|羁绊', '不同神域的指定角色满足条件时，获得额外效果。有些羁绊还允许指定成员共享结界席位。'],
  ['寄生', '阿佛洛狄忒进入其他角色的席位，为对应属性提供加成。该席位只剩她自己时，她会转入退场区。'],
  ['晋升', '备战时可把 N 级凡人替换为对应的 R 级角色。通常消耗 1 金币，持有斯巴达征兵令时免费。'],
  [
    '青铜羽翼',
    '备战花费 6 金币使塔罗斯晋升为 SR。累计 3 胜后免费晋升 SSR，拓展一席或持有两件天级神器后再花 4 神恩觉醒为 SP。',
  ],
  [
    '黄金神卵',
    '每战进度加 1，获胜再加 1。达到 3 时获得自选天级神器、两张随机 SSR 和 6 金币。',
  ],
])
group('区域轮转', 'cards', [
  [
    '潜航|潜航技|潜航（置入牌库底）',
    '将牌置入牌库底部，立即触发该牌的潜航技。先潜航的牌先被逆流抽回。',
    '同时潜航多张牌时，按希望它们被逆流抽取的顺序选择。',
  ],
  ['驻场', '角色留在结界时提供光环或响应效果。同名可叠加的技能按席位内的实体张数结算。'],
  ['叠席', '同名角色可以共享一席。移出一张后，其他卡牌仍留在原席位。'],
  ['离席', '卡牌从结界区移到退场区、牌库或本战移除区时触发。'],
  ['入墓', '进入退场区的瞬间结算。被焚毁的牌不会触发入墓。'],
  ['冥响', '卡牌留在退场区期间持续生效，或满足条件后从墓中触发。'],
  ['驻场/冥响', '在结界区或退场区均可生效，移出后效果终止。'],
  ['入墓/离席', '从指定位置转入退场区时发动。每张卡的次数单独记录。'],
  ['回春', '将退场区中的牌放回牌库。效果允许指定次序时，先选的牌先登场。'],
  ['焚毁', '直接将牌本战移除。该牌不进入退场区，也不会触发入墓或渡河。'],
  ['铸灵', '将手牌或失灵神器锻入牌库。翻开后以器灵参战，离场回手再触发归手技。'],
  ['疾闪', '胜出后将当前角色退回牌顶，由原来的下一棒接替守擂。部分神器可一起回手。'],
  [
    '换防|方阵换防',
    '翻开后、登场效果前，把新角色换入结界，由结界中的角色代为出战。莱昂的方阵换防每战可用两次，换上场的角色获得 +1/1。',
  ],
  ['猫头鹰斥候', '洗牌后，亚历克斯可窥视对手牌顶第一张，并为自己牌顶三张排序。'],
])
group('战斗状态', 'shield', [
  ['重装', '仅在攻擂交战时按技能折算防御或追加攻击力。转守后按正常攻击力留场。'],
  ['石化', '使对手角色技能失效。仅当技能注明禁止叠席时，战败角色还会强制独占一席。'],
  ['石像|石化（禁止叠席）', '战败进结界后强制新开一席，其他同名牌也不能叠入。移出结界或盖亚合席可以解除。'],
  ['泥沼', '该角色每次受伤时多受 2 点伤害，离场后解除。'],
  ['魅惑', '守擂角色的攻击和剩余防御减半，向下取整，最低为 1。'],
  ['双连击', '首次正面攻击未击破对手时，立即以当前攻击力再攻击一次。'],
  [
    '锁伤上限|深海锁伤|深海锁伤甲|锁伤',
    '海皇鳞铠令每次独立伤害最多扣 4 防。多段伤害分别计算，死神斩决和诸神黄昏·破界无视锁伤。',
    '穿透击破时按原攻击力计算溢出。比如用 7 攻击破剩 4 防的守擂者，下一张牌仍会受到 3 点穿透伤害。',
  ],
  ['克隆泥偶|普罗米修斯泥偶', '消耗一枚泥偶，复制牌库中一张 N 或 R 角色。复制体不占公共库存。'],
  ['耗金', '在对战中即时支付金币发动技能。实际获得或花费金币时会触发相应效果。'],
  ['永恒刷新券', '免费刷新商店一次，可以跨大轮保留。'],
  ['限时免费刷新券|限时刷新券', '本大轮可免费刷新商店一次。本轮结束时清零。'],
])

// Resolve whole bracketed references before matching shorter words inside them.
const tokens = /【[^】]+】|\+\d+\/\+?\d+(?:接力|沉底蓄力)/.source
const pattern = new RegExp([tokens, ...[...rules.keys()].sort((a, b) => b.length - a.length)].join('|'), 'gu')
// Restrict short labels, quantities and card-specific actions to marked text.
group('卡牌与区域', 'cards', [
  ['N', '基础角色，买卖均为 1 金。四种凡人士兵可晋升为对应的 R 级军官。'],
  ['R', '购买 2 金，卖出返还 1 金。凡人军官与对应的新兵可以共席。'],
  [
    '牌库顶|牌库顶部|牌库顶第1张|牌库顶2张|牌库顶至多2张卡',
    '默认从牌库顶按顺序翻开出战。多张牌的顺序从最顶端开始计算。',
  ],
  [
    '牌库底|牌库底部|牌库底1张|牌库底2张|牌库底第1张',
    '从最底端开始计算。潜航把卡牌送到底部，逆流从这里抽牌置顶。',
  ],
  ['牌库顶第2张', '放在牌库顶的第一张牌之后。如果牌库已空，则成为唯一的一张。'],
  ['牌库顶部与手牌', '角色回到牌库顶部，指定神器收回手牌，下一次登场可再装备。'],
  ['对手的结界区', '占据对方的结界席位。超过对手当前席位上限会使其立即落败。'],
  ['结界区1张卡牌', '从结界区选择单张，原席位剩余卡牌保留驻场。'],
  ['退场区1张卡牌', '从已入墓的己方卡牌中选择一张。本战移除的牌无法选择。'],
  ['结界区1个席位内的全部卡牌', '选择一个席位，连同其中所有的同名牌与共席牌一起移动。'],
  ['至少2张卡牌', '叠放两张或更多实体牌的席位。同名与共席均计入张数。'],
  ['不同属性|2种不同属性', '按印刷神域统计类别。所有神明合计为一种，神明的光环亲和不会增加种类。'],
  ['相同属性', '检视的卡牌属于同一神域。'],
  ['同名卡牌|≥3张同名卡', '名称相同的实体牌，可以叠在同一席位，石化独占时除外。'],
  ['己方结界区、己方退场区或对手结界区', '可从列出的三个区域选择非 SP 角色，不能选择对手的退场区。'],
  ['大地共席', '盖亚可把两个异名的己方席位整叠合并，包括石像席位。入侵的木马不能合席。'],
  ['奇数', '六面骰上的 1、3、5 点。'],
  ['偶数', '六面骰上的 2、4、6 点。'],
  ['检视牌库顶', '查看指定数量的牌顶卡，按效果选择是否重新排序或移动。对手无法看到检视内容。'],
  ['守擂方', '留在台上承受进攻的一方。只要剩余防御高于零即可继续守擂。'],
  ['攻擂方', '翻牌挑战守擂者的一方。击破对手后通常转为守擂。'],
  ['地级器灵', '地级神器入库后的形态。翻开时使用器灵攻防，离场触发归手技。'],
  ['装备|第二神器|2件神器', '角色登场后可从手牌装备神器。通常只能装备一件，双持效果会增加装备位。'],
  ['承受伤害时', '实际失去防御力后才会触发。免疫的零伤害不会触发此类效果。'],
  ['不失去灵力', '神器离开角色后直接退回手牌，可以再次装备。'],
  ['最低门槛（8/10/12张）', '首轮 8 张，第二轮 10 张，第三轮起 12 张。入库器灵计入门槛，角色最多 22 张。'],
  ['卡牌原价+1金币', '伊莲娜每大轮可按原价加 1 金求购一张已持有的 N、R 或 SR，需要公共库存。'],
  ['神明属性', '满足冥府以外的神域条件，可以同时享受多系光环。统计不同属性时只算一种。'],
])
const references = new Map()
export function setReferences({ rules, cards, domains, hex = [] }) {
  references.clear()
  for (const { name, summary } of rules.crossDomainBonds)
    references.set(name, { title: name, symbol: 'people', category: '史诗羁绊', text: summary })
  for (const { name, identity } of domains) {
    const special = rules.specialAttributes.find((a) => a.term.startsWith(name + '属性'))
    const text = special ? special.description.replace(/[【】]/g, '') : identity
    references.set(name, { title: name, symbol: 'temple', category: '神域', text })
  }
  // Named actions use the source effect as their authoritative explanation.
  function terms(title, text, symbol) {
    for (const [, key] of text.matchAll(/【([^】]+)】/g)) {
      if (!references.has(key))
        references.set(key, {
          title: key,
          symbol,
          category: title,
          text: text.replaceAll('【' + key + '】', key),
        })
    }
  }
  for (const c of cards) {
    terms(c.name, c.skill, 'sword')
    if (c.spirit) terms(c.name + ' · 器灵', c.spirit.returnSkill, 'forge')
  }
  for (const h of hex) terms(h.name, h.effect, 'star')
  for (const { name, n, skill } of cards) {
    references.set(name, { card: n })
    const short = name.split('·').at(-1)
    if (short !== name) references.set(short, { title: name, symbol: 'cards', category: '角色', text: skill })
  }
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
