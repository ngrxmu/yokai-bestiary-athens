# 美术素材

插画由内置 imagegen 文生图生成。可查看[初版卡面](cards.jpg)和[新版五件神器](artifacts-v3.3.jpg)，或从下表逐张打开 [WebP 文件](../public/art/)。原有主场景、擂台、标题和牌背沿用初版。

## 稀有度卡框

![五档角色卡框和塔罗斯进阶效果](card-sample.jpg)

八种边饰用内置 imagegen 分别生成透明 PNG，再等比导出为 720 × 1080 的透明 WebP。[卡面样式](../public/cards.css) 根据稀有度叠加边饰，独立绘制角标、名称与实时攻防。插画和卡框可以分别替换。调整素材时，`--rim` 控制外框位置，`--window` 对齐插画边缘，`--badge` 决定两侧角标高度。

| 稀有度 | 主要特征 | 透明边饰 |
| --- | --- | --- |
| N | 铁铆钉和回纹 | [frame-n.webp](../public/art/frame-n.webp) |
| R | 银质护角与蓝晶 | [frame-r.webp](../public/art/frame-r.webp) |
| SR | 月牙星环与紫水晶 | [frame-sr.webp](../public/art/frame-sr.webp) |
| SSR | 胜利金翼、月桂与蓝宝石 | [frame-ssr.webp](../public/art/frame-ssr.webp) |
| SP | 黑金尖冠、红晶和火焰纹 | [frame-sp.webp](../public/art/frame-sp.webp) |
| 地 | 青铜回纹立柱 | [frame-earth.webp](../public/art/frame-earth.webp) |
| 天 | 大理石神殿与金色日轮 | [frame-heaven.webp](../public/art/frame-heaven.webp) |
| 专属 | 金链与祖母绿印记 | [frame-oath.webp](../public/art/frame-oath.webp) |

完整的[卡框提示词](#frame-prompts)见文末。

## 卡牌插画

每张卡牌和契约者各使用一个独立文件。文件名中的数字沿用游戏内的插画编号，从 0 开始。角色牌为 0–99，神器牌为 100–121 和 128–132，契约者为 122–127。图鉴展示的卡牌序号按本版库存顺序从 1 开始，与插画文件编号独立。

原有插画每批生成四列两行的八幅画，从左到右先读上排再读下排。导出时沿分界线分割，向内留出少量余量，按 4∶5 比例居中取图并编码为 WebP。末批重绘的 8 幅沿用原编号。

| 游戏资源 | 主体 | 提示词位置 |
| --- | --- | --- |
| [card-0.webp](../public/art/card-0.webp) | 斯巴达新兵 · N | [第 1 批](#batch-1) 第 1 格 |
| [card-1.webp](../public/art/card-1.webp) | 爱琴海盗 · N | [第 17 批](#batch-17) 第 1 格 |
| [card-2.webp](../public/art/card-2.webp) | 德尔斐学徒 · N | [第 17 批](#batch-17) 第 6 格 |
| [card-3.webp](../public/art/card-3.webp) | 特洛伊死士 · N | [第 4 批](#batch-4) 第 1 格 |
| [card-4.webp](../public/art/card-4.webp) | 斯巴达重装兵 · R | [第 5 批](#batch-5) 第 1 格 |
| [card-5.webp](../public/art/card-5.webp) | 阿尔戈水手 · R | [第 6 批](#batch-6) 第 1 格 |
| [card-6.webp](../public/art/card-6.webp) | 德尔斐先知 · R | [第 7 批](#batch-7) 第 1 格 |
| [card-7.webp](../public/art/card-7.webp) | 特洛伊刺客 · R | [第 8 批](#batch-8) 第 1 格 |
| [card-8.webp](../public/art/card-8.webp) | 列奥尼达 · SR | [第 9 批](#batch-9) 第 1 格 |
| [card-9.webp](../public/art/card-9.webp) | 代达罗斯 · SR | [第 10 批](#batch-10) 第 1 格 |
| [card-10.webp](../public/art/card-10.webp) | 珀尔修斯 · SR | [第 11 批](#batch-11) 第 1 格 |
| [card-11.webp](../public/art/card-11.webp) | 赫拉克勒斯 · SSR | [第 12 批](#batch-12) 第 1 格 |
| [card-12.webp](../public/art/card-12.webp) | 奥德修斯 · SSR | [第 13 批](#batch-13) 第 1 格 |
| [card-13.webp](../public/art/card-13.webp) | 阿喀琉斯 · SSR | [第 14 批](#batch-14) 第 1 格 |
| [card-14.webp](../public/art/card-14.webp) | 雷鸟雏鹰 · R | [第 15 批](#batch-15) 第 1 格 |
| [card-15.webp](../public/art/card-15.webp) | 金苹果侍女 · R | [第 16 批](#batch-16) 第 1 格 |
| [card-16.webp](../public/art/card-16.webp) | 风神信使 · R | [第 1 批](#batch-1) 第 2 格 |
| [card-17.webp](../public/art/card-17.webp) | 贪金狮鹫 · R | [第 2 批](#batch-2) 第 2 格 |
| [card-18.webp](../public/art/card-18.webp) | 天马·珀伽索斯 · SR | [第 3 批](#batch-3) 第 2 格 |
| [card-19.webp](../public/art/card-19.webp) | 鹰身女妖·哈耳庇厄 · SR | [第 4 批](#batch-4) 第 2 格 |
| [card-20.webp](../public/art/card-20.webp) | 金羊守卫 · SR | [第 5 批](#batch-5) 第 2 格 |
| [card-21.webp](../public/art/card-21.webp) | 雷鸣祭司 · SR | [第 6 批](#batch-6) 第 2 格 |
| [card-22.webp](../public/art/card-22.webp) | 雷鹰·阿埃托斯 · SSR | [第 7 批](#batch-7) 第 2 格 |
| [card-23.webp](../public/art/card-23.webp) | 天穹之王·宙斯 · SSR | [第 17 批](#batch-17) 第 8 格 |
| [card-24.webp](../public/art/card-24.webp) | 风暴巨龙·拉冬 · SSR | [第 9 批](#batch-9) 第 2 格 |
| [card-25.webp](../public/art/card-25.webp) | 海螺精灵 · R | [第 10 批](#batch-10) 第 2 格 |
| [card-26.webp](../public/art/card-26.webp) | 双生海卫·卡斯托尔 · R | [第 11 批](#batch-11) 第 2 格 |
| [card-27.webp](../public/art/card-27.webp) | 双生海卫·波吕丢刻斯 · R | [第 12 批](#batch-12) 第 2 格 |
| [card-28.webp](../public/art/card-28.webp) | 塞壬歌姬 · R | [第 13 批](#batch-13) 第 2 格 |
| [card-29.webp](../public/art/card-29.webp) | 海后·安菲特里忒 · SR | [第 14 批](#batch-14) 第 2 格 |
| [card-30.webp](../public/art/card-30.webp) | 漩涡巨怪·卡律布狄斯 · SR | [第 15 批](#batch-15) 第 2 格 |
| [card-31.webp](../public/art/card-31.webp) | 海马战车 · SR | [第 16 批](#batch-16) 第 2 格 |
| [card-32.webp](../public/art/card-32.webp) | 六首海妖·斯库拉 · SR | [第 1 批](#batch-1) 第 3 格 |
| [card-33.webp](../public/art/card-33.webp) | 深海巨兽·克拉肯 · SSR | [第 2 批](#batch-2) 第 3 格 |
| [card-34.webp](../public/art/card-34.webp) | 九头蛇·许德拉 · SSR | [第 3 批](#batch-3) 第 3 格 |
| [card-35.webp](../public/art/card-35.webp) | 海洋之王·波塞冬 · SSR | [第 4 批](#batch-4) 第 3 格 |
| [card-36.webp](../public/art/card-36.webp) | 薪火精灵 · R | [第 5 批](#batch-5) 第 3 格 |
| [card-37.webp](../public/art/card-37.webp) | 熔岩猎犬 · R | [第 6 批](#batch-6) 第 3 格 |
| [card-38.webp](../public/art/card-38.webp) | 不熄炎灵 · R | [第 7 批](#batch-7) 第 3 格 |
| [card-39.webp](../public/art/card-39.webp) | 太阳信徒 · R | [第 8 批](#batch-8) 第 3 格 |
| [card-40.webp](../public/art/card-40.webp) | 炼火狮蝎·奇美拉 · SR | [第 9 批](#batch-9) 第 3 格 |
| [card-41.webp](../public/art/card-41.webp) | 锻炉独眼巨人 · SR | [第 10 批](#batch-10) 第 3 格 |
| [card-42.webp](../public/art/card-42.webp) | 火焰妖姬·厄喀德那 · SR | [第 11 批](#batch-11) 第 3 格 |
| [card-43.webp](../public/art/card-43.webp) | 不死鸟·菲尼克斯 · SR | [第 12 批](#batch-12) 第 3 格 |
| [card-44.webp](../public/art/card-44.webp) | 火神·赫菲斯托斯 · SSR | [第 13 批](#batch-13) 第 3 格 |
| [card-45.webp](../public/art/card-45.webp) | 太阳神·阿波罗 · SSR | [第 14 批](#batch-14) 第 3 格 |
| [card-46.webp](../public/art/card-46.webp) | 焚天魔龙·提丰 · SSR | [第 15 批](#batch-15) 第 3 格 |
| [card-47.webp](../public/art/card-47.webp) | 橡木树精 · R | [第 16 批](#batch-16) 第 3 格 |
| [card-48.webp](../public/art/card-48.webp) | 花神宁芙 · R | [第 1 批](#batch-1) 第 4 格 |
| [card-49.webp](../public/art/card-49.webp) | 半人马斥候 · R | [第 2 批](#batch-2) 第 4 格 |
| [card-50.webp](../public/art/card-50.webp) | 林地精灵 · R | [第 3 批](#batch-3) 第 4 格 |
| [card-51.webp](../public/art/card-51.webp) | 萨提尔酒徒 · SR | [第 4 批](#batch-4) 第 4 格 |
| [card-52.webp](../public/art/card-52.webp) | 刻律涅亚金鹿 · SR | [第 5 批](#batch-5) 第 4 格 |
| [card-53.webp](../public/art/card-53.webp) | 酒神祭司·迈纳德 · SR | [第 6 批](#batch-6) 第 4 格 |
| [card-54.webp](../public/art/card-54.webp) | 猎手·阿塔兰忒 · SR | [第 7 批](#batch-7) 第 4 格 |
| [card-55.webp](../public/art/card-55.webp) | 狩猎女神·阿尔忒弥斯 · SSR | [第 8 批](#batch-8) 第 4 格 |
| [card-56.webp](../public/art/card-56.webp) | 爱神·阿佛洛狄忒 · SSR | [第 9 批](#batch-9) 第 4 格 |
| [card-57.webp](../public/art/card-57.webp) | 丰收女神·得墨忒耳 · SSR | [第 17 批](#batch-17) 第 4 格 |
| [card-58.webp](../public/art/card-58.webp) | 岩土矮人 · R | [第 11 批](#batch-11) 第 4 格 |
| [card-59.webp](../public/art/card-59.webp) | 圣甲虫卫士 · R | [第 12 批](#batch-12) 第 4 格 |
| [card-60.webp](../public/art/card-60.webp) | 戈耳工·丝西娜 · R | [第 13 批](#batch-13) 第 4 格 |
| [card-61.webp](../public/art/card-61.webp) | 戈耳工·尤瑞艾莉 · R | [第 14 批](#batch-14) 第 4 格 |
| [card-62.webp](../public/art/card-62.webp) | 特洛伊木马 · SR | [第 15 批](#batch-15) 第 4 格 |
| [card-63.webp](../public/art/card-63.webp) | 百臂巨人·布里阿瑞俄斯 · SR | [第 16 批](#batch-16) 第 4 格 |
| [card-64.webp](../public/art/card-64.webp) | 谜语斯芬克斯 · SR | [第 1 批](#batch-1) 第 5 格 |
| [card-65.webp](../public/art/card-65.webp) | 牛头人·弥诺陶洛斯 · SR | [第 2 批](#batch-2) 第 5 格 |
| [card-66.webp](../public/art/card-66.webp) | 大地母神·盖亚 · SSR | [第 3 批](#batch-3) 第 5 格 |
| [card-67.webp](../public/art/card-67.webp) | 巨灵·安泰俄斯 · SSR | [第 4 批](#batch-4) 第 5 格 |
| [card-68.webp](../public/art/card-68.webp) | 蛇发女妖·美杜莎 · SSR | [第 5 批](#batch-5) 第 5 格 |
| [card-69.webp](../public/art/card-69.webp) | 灶神侍女 · R | [第 6 批](#batch-6) 第 5 格 |
| [card-70.webp](../public/art/card-70.webp) | 白昼女神·赫墨拉 · R | [第 7 批](#batch-7) 第 5 格 |
| [card-71.webp](../public/art/card-71.webp) | 黑夜女神·倪克斯 · R | [第 8 批](#batch-8) 第 5 格 |
| [card-72.webp](../public/art/card-72.webp) | 幸运女神·堤喀 · R | [第 17 批](#batch-17) 第 5 格 |
| [card-73.webp](../public/art/card-73.webp) | 神使·赫尔墨斯 · SR | [第 10 批](#batch-10) 第 5 格 |
| [card-74.webp](../public/art/card-74.webp) | 彩虹女神·伊里斯 · SR | [第 17 批](#batch-17) 第 2 格 |
| [card-75.webp](../public/art/card-75.webp) | 财富之神·普路托斯 · SR | [第 17 批](#batch-17) 第 7 格 |
| [card-76.webp](../public/art/card-76.webp) | 青春女神·赫柏 · SR | [第 13 批](#batch-13) 第 5 格 |
| [card-77.webp](../public/art/card-77.webp) | 月神·塞勒涅 · SSR | [第 14 批](#batch-14) 第 5 格 |
| [card-78.webp](../public/art/card-78.webp) | 太阳泰坦·赫利俄斯 · SSR | [第 15 批](#batch-15) 第 5 格 |
| [card-79.webp](../public/art/card-79.webp) | 智慧女神·雅典娜 · SSR | [第 16 批](#batch-16) 第 5 格 |
| [card-80.webp](../public/art/card-80.webp) | 时间泰坦·克洛诺斯 · SSR | [第 1 批](#batch-1) 第 6 格 |
| [card-81.webp](../public/art/card-81.webp) | 冥界骸骨兵 · R | [第 2 批](#batch-2) 第 6 格 |
| [card-82.webp](../public/art/card-82.webp) | 游荡亡魂 · R | [第 17 批](#batch-17) 第 3 格 |
| [card-83.webp](../public/art/card-83.webp) | 冥府猎犬 · R | [第 4 批](#batch-4) 第 6 格 |
| [card-84.webp](../public/art/card-84.webp) | 摆渡人·卡戎 · SR | [第 5 批](#batch-5) 第 6 格 |
| [card-85.webp](../public/art/card-85.webp) | 死神·塔纳托斯 · SR | [第 6 批](#batch-6) 第 6 格 |
| [card-86.webp](../public/art/card-86.webp) | 忘川女神·勒忒 · SR | [第 7 批](#batch-7) 第 6 格 |
| [card-87.webp](../public/art/card-87.webp) | 冥府判官·米诺斯 · SR | [第 8 批](#batch-8) 第 6 格 |
| [card-88.webp](../public/art/card-88.webp) | 三头犬·刻耳柏洛斯 · SSR | [第 9 批](#batch-9) 第 6 格 |
| [card-89.webp](../public/art/card-89.webp) | 冥后·珀耳塞福涅 · SSR | [第 10 批](#batch-10) 第 6 格 |
| [card-90.webp](../public/art/card-90.webp) | 冥王·哈迪斯 · SSR | [第 11 批](#batch-11) 第 6 格 |
| [card-91.webp](../public/art/card-91.webp) | 青铜巨人·塔罗斯 · R | [第 12 批](#batch-12) 第 6 格 |
| [card-92.webp](../public/art/card-92.webp) | 青铜巨人·塔罗斯 · SR | [第 13 批](#batch-13) 第 6 格 |
| [card-93.webp](../public/art/card-93.webp) | 青铜巨人·塔罗斯 · SSR | [第 14 批](#batch-14) 第 6 格 |
| [card-94.webp](../public/art/card-94.webp) | 青铜巨人·塔罗斯 · SP | [第 15 批](#batch-15) 第 6 格 |
| [card-95.webp](../public/art/card-95.webp) | 点金王·迈达斯 · SP | [第 16 批](#batch-16) 第 6 格 |
| [card-96.webp](../public/art/card-96.webp) | 变形海神·普罗透斯（初态） · SP | [第 1 批](#batch-1) 第 7 格 |
| [card-97.webp](../public/art/card-97.webp) | 变形海神·普罗透斯（潮汐态） · SP | [第 2 批](#batch-2) 第 7 格 |
| [card-98.webp](../public/art/card-98.webp) | 擎天巨神·阿特拉斯 · SP | [第 3 批](#batch-3) 第 7 格 |
| [card-99.webp](../public/art/card-99.webp) | 潘多拉 · SP | [第 4 批](#batch-4) 第 7 格 |
| [card-100.webp](../public/art/card-100.webp) | 雅典娜的猫头鹰 · 专属 | [第 5 批](#batch-5) 第 7 格 |
| [card-101.webp](../public/art/card-101.webp) | 神佑·胜利女神矛 · 专属 | [第 6 批](#batch-6) 第 7 格 |
| [card-102.webp](../public/art/card-102.webp) | 冥王隐身盔 · 专属 | [第 7 批](#batch-7) 第 7 格 |
| [card-103.webp](../public/art/card-103.webp) | 雷霆碎片 · 地 | [第 8 批](#batch-8) 第 7 格 |
| [card-104.webp](../public/art/card-104.webp) | 宙斯雷霆矛 · 天 | [第 9 批](#batch-9) 第 7 格 |
| [card-105.webp](../public/art/card-105.webp) | 星穹雷刃 · 天 | [第 10 批](#batch-10) 第 7 格 |
| [card-106.webp](../public/art/card-106.webp) | 海神螺号 · 地 | [第 11 批](#batch-11) 第 7 格 |
| [card-107.webp](../public/art/card-107.webp) | 波塞冬三叉戟 · 天 | [第 12 批](#batch-12) 第 7 格 |
| [card-108.webp](../public/art/card-108.webp) | 海皇鳞铠 · 天 | [第 13 批](#batch-13) 第 7 格 |
| [card-109.webp](../public/art/card-109.webp) | 圣火余烬 · 地 | [第 14 批](#batch-14) 第 7 格 |
| [card-110.webp](../public/art/card-110.webp) | 赫菲斯托斯锻炉 · 天 | [第 15 批](#batch-15) 第 7 格 |
| [card-111.webp](../public/art/card-111.webp) | 日神战车 · 天 | [第 16 批](#batch-16) 第 7 格 |
| [card-112.webp](../public/art/card-112.webp) | 丰饶之枝 · 地 | [第 1 批](#batch-1) 第 8 格 |
| [card-113.webp](../public/art/card-113.webp) | 丰饶之角 · 天 | [第 2 批](#batch-2) 第 8 格 |
| [card-114.webp](../public/art/card-114.webp) | 金羊毛 · 天 | [第 3 批](#batch-3) 第 8 格 |
| [card-115.webp](../public/art/card-115.webp) | 泰坦岩心 · 地 | [第 4 批](#batch-4) 第 8 格 |
| [card-116.webp](../public/art/card-116.webp) | 美杜莎之首 · 天 | [第 5 批](#batch-5) 第 8 格 |
| [card-117.webp](../public/art/card-117.webp) | 埃癸斯神盾 · 天 | [第 6 批](#batch-6) 第 8 格 |
| [card-118.webp](../public/art/card-118.webp) | 命运纺锤 · 专属 | [第 7 批](#batch-7) 第 8 格 |
| [card-119.webp](../public/art/card-119.webp) | 斯巴达血盾 · 专属 | [第 8 批](#batch-8) 第 8 格 |
| [card-120.webp](../public/art/card-120.webp) | 黄金天平 · 专属 | [第 9 批](#batch-9) 第 8 格 |
| [card-121.webp](../public/art/card-121.webp) | 锻造神锤 · 专属 | [第 10 批](#batch-10) 第 8 格 |
| [card-122.webp](../public/art/card-122.webp) | 亚历克斯·尼科斯 · 契约者 | [第 11 批](#batch-11) 第 8 格 |
| [card-123.webp](../public/art/card-123.webp) | 卡珊德拉 · 契约者 | [第 12 批](#batch-12) 第 8 格 |
| [card-124.webp](../public/art/card-124.webp) | 尼古拉斯医生 · 契约者 | [第 13 批](#batch-13) 第 8 格 |
| [card-125.webp](../public/art/card-125.webp) | 莱昂 · 契约者 | [第 14 批](#batch-14) 第 8 格 |
| [card-126.webp](../public/art/card-126.webp) | 伊莲娜 · 契约者 | [第 15 批](#batch-15) 第 8 格 |
| [card-127.webp](../public/art/card-127.webp) | 狄奥多罗斯 · 契约者 | [第 16 批](#batch-16) 第 8 格 |

## 生成提示词

将对应的通用提示词与各批次的分镜按顺序拼接。

### 通用提示词 1

```text
Paint ONE precise game texture atlas, very wide landscape 2:1 or 8:5 aspect (prefer 8:5). EXACTLY EIGHT independent, fully finished vertical fantasy card illustrations in a perfectly regular grid of FOUR columns and TWO rows. Every scene occupies exactly 25% of canvas width, 50% of canvas height. Fill the whole canvas edge to edge. Hard cuts at x=25%, 50%, 75% and y=50%. Absolutely NO gaps, NO borders or frames, NO text, symbols of UI, letters, numerals or labels. No objects cross the cuts.

An art-directed premium Greek mythology trading card game. Stunning semi-realistic hand-painted cinematic fantasy splash art with elegant, expressive brushwork, deep cast shadows, exquisite material detail and saturated luminous light. Treat each as a separate painterly masterpiece with its own boldly different palette, mood, camera angle and silhouette, readable instantly at tiny size. Vary scale and poses intentionally. Do not reuse the same attractive face, gold costume or conventional bust portrait. Use Greek myth motifs and an evocative environment behind each subject. Strong contrast between subject and setting. Fill the panels with the subjects, focal points (faces, objects, eyes) near 38% height of each cell, keep bottom quarter expendable for later cropping. No typography anywhere. All people fully dressed.

Precise panel assignment in reading order. FIRST ROW, from far left to right:
```

### 通用提示词 2

```text
Paint ONE precise game texture atlas, landscape 8:5 aspect ratio. EXACTLY EIGHT independent, fully finished vertical fantasy card illustrations in a perfectly regular grid of FOUR columns and TWO rows. Every scene occupies exactly 25% of canvas width, 50% of canvas height. Fill the whole canvas edge to edge. Hard cuts at x=25%, 50%, 75% and y=50%. Absolutely NO gaps, NO borders or frames, NO text, symbols of UI, letters, numerals or labels. No objects cross the cuts.

An art-directed premium Greek mythology trading card game. Stunning semi-realistic hand-painted cinematic fantasy splash art with elegant, expressive brushwork, deep cast shadows, exquisite material detail and saturated luminous light. Treat each as a separate painterly masterpiece with its own boldly different palette, mood, camera angle and silhouette, readable instantly at tiny size. Vary scale and poses intentionally. Do not reuse the same attractive face, gold costume or conventional bust portrait. Use Greek myth motifs and an evocative environment behind each subject. Strong contrast between subject and setting. Fill the panels with the subjects, focal points (faces, objects, eyes) near 38% height of each cell, keep bottom quarter expendable for later cropping. No typography anywhere. All people fully dressed.

Precise panel assignment in reading order. FIRST ROW, from far left to right:
```

<a id="batch-1"></a>

### 第 1 批 · 通用提示词 1

```text
• Spartan recruit. A wide-eyed freckled young adult with unruly short dark curls, bare-headed and sweating in a dusty red tunic, nervously clutching an oversized bronze Corinthian helmet to his chest in a sunlit ochre training yard. Close frontal from slightly above.
• Messenger of the winds, lean silver-haired runner in turquoise draped robes and feathered sandals leaping headlong down towards us over clouds, long white wind ribbons sweeping behind like a giant calligraphic spiral. Joyous blue sky.
• Scylla, a writhing cluster of six long snapping sea wolf necks rising on one monstrous reef-encrusted body amid sea spray and a splintered trireme. Pale monstrous faces against pitch-black and viridian storm water.
• Flower nymph, beautiful adult auburn-haired dryad in pink petals curled sideways asleep within a giant open peony, viewed from above with a butterfly on her nose. Coral rose and pale spring green.

SECOND ROW, from far left to right:
• Riddle sphinx, imperious dark-skinned woman’s face with geometric braided headdress on a great tawny lion’s crouching body and black feather wings, confronting us from a sun-baked sandstone Greek arch, turquoise eyes.
• Kronos the titan of time. Ancient white-bearded colossus with a cracked obsidian face, an enormous bronze hourglass leaking a spiral of glowing sand held close to his one blazing eye, tilted low angle, deep amethyst star vortex.
• Proteus in his first disguise as a humble elderly fisherman on a rocky seashore at sunrise. Weathered, grey curly beard, blue wool cap, rust cloak. His hands release little fish of blue mist through a fishing net, thoughtful profile facing left.
• Still life of a single magnificent forked fruiting branch of glossy jade leaves, ripe crimson pomegranates, bursting figs and golden olives suspended diagonally in a sunbeam against a soft, dark green sacred grove. Sparkling dew.
```

<a id="batch-2"></a>

### 第 2 批 · 通用提示词 1

```text
• Aegean pirate, fearsome female captain with dark brown skin, wild braided hair swept sideways by the wind, deep scarlet bandanna, one eye patch, hoop earrings, crooked defiant grin, steering at sunset amidst sails. Copper rim light.
• Gold-hoarding griffin, hunching protectively over a sparkling mound of stolen Greek treasure, white hooked eagle head bent down at us and lion claws extended, amber eyes, cavern with rich indigo shadows.
• Kraken seen from deep beneath the ocean, colossal blue-black octopus with one glaring yellow eye and luminous dot patterns on tentacles encircling the silhouette of a tiny vessel at a bright ice blue surface, vertiginous view.
• Centaur scout galloping left across a windswept tawny grassland. Bareheaded chestnut curls, leather hunting tunic and olive pennant streaming above the unmistakable bay horse body. Side action view with distant mountains.

SECOND ROW, from far left to right:
• Minotaur charging face-first straight out of a maze wall. Massive obsidian black bull head, cream horns, crimson eyes and a brass ring in the nose, breathing vapor in a scarlet backlit corridor of broken blocks, foreshortened fists.
• An animated ivory skeleton soldier in corroded green Greek helmet with a broken plume, jauntily staggering behind a cracked round shield on a moonlit tomb stairway in violet ghost fire, crooked smile.
• Proteus in tide form: the huge bearded face of an ancient god formed entirely from a curling jade wave, wild crest of white foam, schools of silver fish flow from his open hand, green light through translucent water, no clothes or human skin visible.
• Ancient cornucopia, a massive spiraling ridged ivory goat horn banded with gold overflowing with purple grapes, golden pears and wheat towards us, spilling through the air above a deep burgundy cloth, sumptuous classical still life.
```

<a id="batch-3"></a>

### 第 3 批 · 通用提示词 1

```text
• Delphic apprentice. An adult, slight dark-haired woman with blunt short bangs in a simple lilac headscarf, holding a small silver incense bowl up to her face with both hands, luminous purple smoke reflected in wide curious eyes. Hushed intimate close-up, moonlit library.
• Pegasus, the white winged stallion with enormous swan wings, mane whipping, rearing in a radiant amber sunrise on a mountain peak, powerful front legs foreshortened, dramatic low perspective, white against warm apricot cloud.
• Lernaean Hydra. Nine venomous serpentine heads flaring out in a crown arrangement, the central head hissing straight forward, luminous acid-green venom dripping from jade scales in a toxic black bog, night fireflies.
• A mischievous coppery forest elf with large pointed ears, wild russet hair, acorn jewelry and fern clothes, peeking DOWN upside down from a mossy bough at a bright blue dragonfly, dappled chartreuse woodland.

SECOND ROW, from far left to right:
• Gaia, the reclining earth mother, a gigantic serene maternal face of dark mossy basalt with closed eyes and forests for hair blending into a vast mountain range, a waterfall pours over her immense shoulder, soft dawn pink sky, birds for scale.
• Wandering shade, a spectral empty hood above torn, trailing luminous cyan burial cloth drifting through crooked black cypress trees in a foggy necropolis, a single dim lantern suspended inside the shroud. Lonely and eerie.
• Atlas, enormous bearded muscular titan in a torn ochre robe on one knee beneath the unbearable weight of a colossal midnight blue celestial globe traced with golden constellations across his shoulders. Face lowered in effort, violet cosmic storm behind, clear circular silhouette.
• Legendary Golden Fleece. A glowing ram pelt of richly curled gilded wool with beautiful sweeping paired horns, hanging from a thick dark oak bough by crimson cords. Warm gold rays fill a shadowy teal grove, exquisite tangible golden curls.
```

<a id="batch-4"></a>

### 第 4 批 · 通用提示词 1

```text
• Trojan sworn martyr. Middle-aged bald warrior with a scarred brow and short salt-and-pepper beard, kneeling head bowed against his round battered shield, wrapped in smoke-stained off-white cloak as the red walls of Troy burn behind. Seen from high angle, shower of sparks.
• Harpy, shrieking predatory bird woman with angular features, long flying black hair, tattered raven feather mantle, bright orange talons thrust forward in a dramatic diving slash, tilted horizon of a lavender storm above white cliffs.
• Poseidon lord of seas, iconic imposing older god, long windswept sea-green hair and forked white beard, grand crown of pointed coral, patinated bronze scale mantle, seething turquoise gaze down at viewer, gripping a huge gold three-pronged trident beside his face. A magnificent white breaker crests around his head, dark sapphire shadows and brilliant aquamarine spray. Epic close-up.
• Satyr reveler with curled goat horns, pointed ears, thick ruddy curls and wine-stained beard, laughing with eyes closed and head thrown back, ivy, goat fur tunic, raising a brimming goblet at a bacchanal, rich claret and lantern light.

SECOND ROW, from far left to right:
• Antaeus, towering ochre clay giant with a mane of dark red hair, charging up from the ground on both stone fists, mountains splintering, green light rising through fissures in his earthen arms. Ground level view against searing lemon dust.
• One sleek jackal-like underworld hunting hound made of smoky midnight shadows with glowing violet eyes, narrow muzzle, snarling fangs and a trailing ghostly chain, crouching in profile atop a violet misty grave.
• Pandora, a Greek woman with black curls and wide astonished eyes in a saffron dress viewed over one shoulder. Lifting the lid of an intricate tiny coffer, ghostly blue and gold winged shadows erupt from it and illuminate her face against blackness.
• Titan rock core. A suspended, massive jagged chunk of dark basalt split apart around a perfectly spherical fiery red heart of glowing crystal. Floating rock shards echo the shape at the center of a deep rust-colored crater. Macro relic view.
```

<a id="batch-5"></a>

### 第 5 批 · 通用提示词 2

```text
• Spartan hoplite. An almost abstract graphic composition of a sunlit red horsehair crest sweeping across a stormy graphite sky, dark T-shaped face slit of a dented Corinthian helmet and an ENORMOUS scratched bronze shield filling the foreground. Extreme close side view in a tight formation.
• Guardian golden ram poised broadside on a sheer snowy pinnacle at blue hour, its gigantic spiraling polished gold horns shining with strands of lightning. Cream wool, ice-blue shadow, noble and regal, whole animal.
• Hearth sprite. A whimsical palm-sized living amber flame spirit with huge glistening ink eyes, tiny arms and a crown of sparks dancing on the tip of a charred log, little glowing embers dancing with it in a dark chocolate hearth. Detail like amber glass.
• The golden hind of Artemis leaping gracefully between slender white birches across a glade. Svelte red deer with extraordinarily tall delicate branching golden antlers glittering in diffuse misty mint sunlight, green ferns.

SECOND ROW, from far left to right:
• Medusa, an entrancing terrifying woman with olive skin, black and emerald living vipers for hair spreading out into a swirling halo, hypnotic neon green eyes making direct eye contact with us through the snakes, petrifying grey cracks around the eyes, obsidian background. Dramatic close face crop.
• Charon, faceless skeletal ferryman in a ragged gray hood and mantle, holding a long oar with both bony hands on the upturned prow of his dark skiff, bright amber lantern beside him reflected in the haunted blue River Styx. Misty wide shot.
• Athena’s white little owl in direct flight out toward the viewer. Wide wings tipped in gold, luminous huge amber eyes framed by bright patterned white down, dramatic moonlit cobalt Parthenon backdrop. Unmistakable face.
• A Medusa relic: monumental gray marble Gorgoneion mask with stone snake coils frozen in a howling expression, cracked edges touched by ivy, mounted crookedly on an ancient crumbling Doric temple wall. Haft of sunlight falling through dusty shadows, no living woman.
```

<a id="batch-6"></a>

### 第 6 批 · 通用提示词 2

```text
• A sailor of the Argo. Strong tanned Greek man with a bright red beard and a blue headband, gritting his teeth as he hauls a thick ship rope diagonally toward his shoulder, rolled ivory linen sleeves. Dynamic tilted seascape with brilliant blue skies and sails.
• Thunder priest, bald old figure in brilliant indigo clerical robes and crown of slender copper spires, back to us, both arms raised to call down forked white lightning onto a tall rocky altar. Deep blue thunderclouds and white hot light, sweeping cape.
• Magma hound. Broad powerful mastiff constructed of rugged black obsidian plates with a visible flowing golden magma core between the cracks, hurtling left spewing droplets of lava, ash-gray volcanic slope, foreshortened muzzle.
• Maenad in ecstatic spinning dance, grape-wreathed red curls flying in a spiral, upraised tambourine, billowing violet fabric and a sweeping arc of burgundy wine splashing around her laughing face. Rose dusk in a vineyard, strong motion.

SECOND ROW, from far left to right:
• Quiet handmaiden of Hestia. Kind round-faced middle-aged woman with dark skin and a soft white headwrap, smiling down as she shelters a small burning clay oil lamp in two hands in a cozy warm terracotta courtyard, orange blossoms.
• Thanatos, beautiful somber pale masculine god of death with straight white hair covering one eye, in flowing obsidian robes. Enormous raven-black wings enfold him as he looks down at a tiny white butterfly. Violet and silver underworld eclipse, solemn tall symmetry.
• Divine spear of Victory. A magnificent radiant ivory spear blade supported on two broad sculpted white feather wings, a green laurel wreath behind its head. Floats vertically above rose and apricot sunrise clouds. Close heroic still life, shimmering feathers.
• Aegis of Athena. Brilliant round bronze shield densely embossed with a proud owl eye motif and ornate feathered border, circular radial patterns of translucent blue light expanding in concentric rings around it at the moment of deflection. Head-on artifact against deep lapis blue.
```

<a id="batch-7"></a>

### 第 7 批 · 通用提示词 2

```text
• Pythia the Delphi oracle, an imposing elderly woman with dark wrinkled skin, long white dreads, rich plum ceremonial veil, a blindfold of gold coins across her eyes. Her raised index finger to her lips silences a crowd. Violet incense forms ghost faces behind her, close front composition.
• Aetos, great thunder eagle with jagged dark brown feathers and a brilliant lightning blue eye, sharp hooked beak open, swooping out of the right in extreme side close-up, feather tips exploding into electric blue branches against midnight clouds.
• Immortal flame spirit: imposing faceless elemental like a whirling red silk dancer of pure white fire around a floating red crystal core, hands spread, trails forming a tall infinity loop. Against black volcanic glass, scarlet and incandescent white.
• Atalanta racing at blinding speed through forest undergrowth, athletic woman with dark curly ponytail and green hunting tunic, low sprint stance, golden apples tumbling in a blurred arc behind her. Very close tracking angle, determined face, vivid leaf green and chartreuse.

SECOND ROW, from far left to right:
• Hemera the day, radiant statuesque woman with deep brown skin and cloud-white hair, eyes gently closed, stretching out to lift a gauzy blue star veil from a valley, vast white sunbeams. Low angle against translucent pale sky blue and lemon light.
• Lethe the goddess of oblivion. Pale adult woman with very long silvery hair floating horizontally on an inky black river amid opalescent water lilies, seen directly from above, eyes closed. One side of her face dissolves into concentric teal ripples. Dreamy melancholy.
• Hades’ helm of invisibility. A sharply sculpted black Greek war helmet with empty eye slit and a long smoky purple horsehair crest hovering in a dark tomb, the far half dematerializing into semi-transparent amethyst vapor. Hard side light on sharp edges.
• Spindle of Fate. A lone elegantly carved thin ivory drop spindle wrapped with brilliant red thread, suspended in the air at an angle. A complex web of taut red and white silk strings across a muted midnight background, an illuminated thread loops through foreground.
```

<a id="batch-8"></a>

### 第 8 批 · 通用提示词 2

```text
• Trojan assassin. Crouching in silhouette above rooftops, lean woman with a deep wine-red hood and scarf masking her face except for sharp amber eyes, one hand resting on the stone ledge, long cloak twisting in the wind, huge pale teal moon behind her. Low three-quarter view.
• Zeus, wrathful king of Olympian gods. Strong frontal composition, enormous muscular silver-bearded god seated on a towering marble throne, gigantic blazing bolt of white-gold lightning clutched in his outstretched fist toward viewer, crown of radiating electrical arcs. Storm-violet thunderheads, white hair and imperial purple toga.
• A young adult devotee of the sun with dark brown skin, shaved head and geometric white paint, plain saffron linen robe, fervently offering a polished round sun mirror up to the sunrise, golden ray reflecting onto closed eyes in tight side profile, honey haze.
• Artemis hunting goddess. Mature silver-haired archer in a moon-white hood and forest-green cloak. Tense gaze along an elegant crescent moon bow, drawn string crossing her face, arrow directed to the left. Midnight pine forest and starry blue rim light.

SECOND ROW, from far left to right:
• Nyx as a mysterious female silhouette of deep night sky with radiant white star eyes, long black nebula hair expanding into a vast glittering cloak above sleeping hills, tiny constellations flowing through her arms. Inky indigo, fuchsia cosmic light.
• Minos the underworld judge. A stern, severe elderly man with square black-and-gray beard, towering geometric crown, heavy dark red robes leaning over a massive stone table, smashing a bronze judicial seal onto a scroll, looking down at us. Blood-red shaft of light in a shadowy underground hall.
• Thunder fragment. One jagged prismatic electric-blue crystal shard, almost like a frozen lightning bolt, floating among small levitating splinters, violet plasma arcs and dazzling white flashes within. Macro view against swirling dark storm clouds, asymmetrical angle.
• Blood shield of Sparta. A battered circular red-painted wood and iron hoplite shield bearing a single raised bronze Spartan chevron, slashed diagonal gouges, sunk in cracked earth at a tilt with fluttering long scarlet fabric strips. Red sunset through a battlefield haze. No figures.
```

<a id="batch-9"></a>

### 第 9 批 · 通用提示词 2

```text
• Leonidas the Spartan king. Battle-worn, gray-flecked black beard, bronze circlet on his brow, furious war cry, massive shoulders in battered bronze cuirass, arm raised to rally his troops. A wall of crimson cloak billows behind against a smoky pale battlefield, confident heroic worm’s eye view.
• Ladon, the serpentine storm dragon. A long indigo dragon with branching antler-like lightning horns coils into an S shape around an ancient tree of glowing golden apples on a windswept pinnacle. Forked electric violet light cleaves dark thunderheads.
• Chimera, snarling great tawny lion with flaming mane and two ominous goat horns, a second goat head and arching scorpion tail reared above it, mid-pounce through clouds of dark cinders. Massive foreshortened claws and a burst of yellow flame.
• Aphrodite, lovely luminous adult goddess with long rose-gold hair and billowing ivory silk Greek dress, rising from the pink pearl nacre of a vast seashell. A pair of white doves flutter around her in peach seaside mist, gentle face looking back over a shoulder.

SECOND ROW, from far left to right:
• Tyche, cheerful goddess of fortune, lively dark curls, tiny crown shaped like castle walls, rich emerald mantle. Laughing and tossing a large spinning golden coin into the foreground, gleaming golden wheel behind her. Dramatic foreshortening, celebratory green confetti.
• Cerberus: THREE distinct huge heads of black Rottweilers on ONE monstrous body, angry glowing red eyes, wide open jaws and massive spiked bronze collar and chains, guarding the fiery gate of Hades. Symmetrical iconic frontal view, red mist.
• The lightning spear of Zeus: an extravagant single spearhead cast entirely of golden lightning with an intricate eagle-shaped hilt, slanting up to the RIGHT, soaring above cloud tops as a vast fork of yellow lightning splits the deep blue sky. Clear giant silhouette, bright gold over cobalt.
• Golden scales of judgment. An ornate two-pan beam balance hung from a tiny sculpted winged goddess in a midnight marble temple with a white shaft of divine light. Distinctive symmetrical golden silhouette, suspended sunlit dust.
```

<a id="batch-10"></a>

### 第 10 批 · 通用提示词 2

```text
• Daedalus the master artificer. Eccentric elderly scholar with a long hooked nose, wispy white hair, brass lens over one eye, working in his cluttered candlelit workshop on a giant articulated wing of feathers and bronze gears, a careful hand adjusting a pin, side view.
• Conch fairy: tiny joyful aquatic sprite with blue skin, long delicate fin ears and short lilac hair sitting inside a gigantic spiraling pink conch in a shallow crystalline tide pool. Sunlit seafoam, sprays of bubbles, tropical mint. Whimsical micro world.
• Cyclops of the forge. A single huge glowing orange eye in the middle of a bald brutish giant’s forehead, deep blackened skin and thick iron cuffs, leaning his massive face close to inspect a bright heated curved piece of metal with sparks in extreme close-up, furnace interior.
• Demeter, dignified older woman with sun-browned skin, strong nose, silver-streaked honey hair crowned in wheat sheaves and poppies, gathering a huge bundle of golden grain into her rust mantle. Tall summer crops move in the wind beneath a warm blue sky.

SECOND ROW, from far left to right:
• Hermes, sly messenger with fox-like smile, chestnut curls under a wide brimmed red winged traveler’s hat, caduceus staff over his shoulder, turning to wink at the viewer. Blurred city of ancient Athens and orange fluttering letters behind, afternoon sunshine.
• Persephone the underworld queen. Solemn young adult woman with porcelain skin and a short straight black bob under a translucent black lace veil, black thorn crown with crimson flowers, white fingers pressing an opened bright pomegranate to her lips. Blood-red against deep wine and charcoal, otherworldly stillness.
• Star lightning blade. Slender curved sword with a crescent guard formed from deep violet starlight, tilted diagonally from bottom RIGHT to upper LEFT. A trail like the sparkling Milky Way across the edge and a constellation of floating diamonds behind. Dark purple cosmic setting, exquisite iridescence.
• Blacksmith’s forge hammer, blunt square black iron head embossed with glowing geometric etchings and a worn leather-wrapped handle. It strikes a polished anvil in a fan of white-hot sparks, extreme close detail, dramatic amber against gunmetal blue.
```

<a id="batch-11"></a>

### 第 11 批 · 通用提示词 2

```text
• Perseus lifting a mirror-polished circular shield above his brow. Dark haired youthful Greek hero in silver winged helmet and blue cloak shown sideways looking intently into the shield rather than the viewer. A monstrous green eye and writhing snakes reflected in it. Silver and green cave light.
• Castor, the graceful twin sea guard. Slim adult Greek horseman with pale bronze skin, wavy dark hair and a WHITE star circlet. Riding a white sea horse with a coral mane, leaning into a turn through a wave. Sky blue scarf and white foam in bright daylight, dynamic side view.
• Echidna fire enchantress. Imperious female monster queen with a huge coiling serpent lower body of black ruby scales and a fully covered bodice of crimson scales. Billowing black hair like incense, flicking a narrow forked tongue. Molten orange river far below in a dark red grotto.
• Earth dwarf. A stout, comical older dwarf miner, thick ginger beard braided together with green stones, shaggy brow and a squat leather cap, one hand lovingly holding a large luminous amethyst geode up to his squinting eye. Chunky silhouette underground.

SECOND ROW, from far left to right:
• Iris, radiant rainbow goddess. Powerful dark-skinned woman in profile with brilliant white braids, a long train of prismatic translucent silk sails like aurora wings as she flies upward through a circular rainbow. Dazzling sun shower, deep cyan and confetti of color.
• Hades, charismatic and menacing king of the dead. Obsidian black spiked crown, long jet-black hair, sharp black beard, white spectral eyes, intricate dark silver armor and a vast raven feather mantle. Leans forward from his throne staring directly down at viewer, a hungry violet ghost flame blazing in his raised hand. Deep purple backlighting, iconic gothic close-up.
• Poseidon’s conch trumpet. A magnificent spiral opalescent white and blush seashell with a long coral mouthpiece, silver edging and fine pearls, hovering diagonally in a swirling underwater vortex. Spiral opening aimed at viewer, radiant turquoise sunlight and bubbles, pristine game relic.
• Modern Athens portrait: Alex, a charming male Greek art conservator about 28, short black wavy hair, warm hazel eyes, clean-shaven and smiling, open-collar white linen shirt, ochre canvas apron, brush poised near a miniature marble owl. Sunlit Parthenon behind. Close front portrait with face centered.
```

<a id="batch-12"></a>

### 第 12 批 · 通用提示词 2

```text
• Heracles, enormous barrel-chested muscular Greek hero with curly beard in a great tawny lion skin, the lion’s gaping head fits over his brow like a hood. Huge gnarled oak club resting across his shoulders, determined glare straight ahead. Dust and gold plains in bright sunlight.
• Pollux, the pugilist twin sea guard. Adult Greek muscular athletic man with pale bronze skin, short dark wavy hair, black star circlet and turquoise scale leather armor. Diving straight toward us with one bronze gauntlet thrust forward encircled by glowing blue water, undersea ruins behind. Powerful action in deep indigo.
• The immortal Phoenix in rebirth. A breathtaking flame bird soaring vertically from a mound of ashes, its white-hot center framed by majestic unfurling wings and an extremely long tail of individually painted fiery scarlet and orange feathers. Deep silhouette against an almost black smoky sky.
• Sacred scarab sentinel. Enormous metallic turquoise and emerald beetle opening two engraved carapace plates into wide golden wings on a carved clay wall. Perfectly symmetrical jewel-like insect anatomy. Egyptian lapis and warm terracotta, straight overhead view.

SECOND ROW, from far left to right:
• Plutus, plump blind god of prosperity with curls, broad cheeks and a beatific smile, wearing a gold brocade blindfold and a saffron robe. Pouring a cascade of sparkling ancient coins from both hands in a green velvet treasure vault, playful light.
• Talos in his original form. A colossal ancient Greek bronze automaton with plain smooth bronze muscle armor covered in green patina and a closed Corinthian mask, two thin amber eyes, NO wings. Standing guard astride the entrance to a harbor, a single fist raised. Tiny ships and sea spray at his feet, colossal scale against clear cyan sky.
• Trident of Poseidon. One enormous upright golden sea trident with three sharp symmetrical prongs, blue gems and barnacles, emerging at the crest of an exploding teal wave. Curling ribbons of water around it in a thunderstorm, strong readable three-prong outline. No figure.
• Modern Athens portrait: Cassandra, elegant female Greek folklorist and astrologer about 32 with very long black curls, thin round glasses, purple headscarf and tiny silver star earrings, thoughtful confident smile. A brass astrolabe beside her, midnight balcony flooded with violet starlight. Close-up face centered.
```

<a id="batch-13"></a>

### 第 13 批 · 通用提示词 2

```text
• Odysseus. Clever middle-aged dark-eyed navigator with a salt and pepper beard, a conical scarlet Greek sailor cap and a coarse weathered wool cloak. An intent frown as he bends over a large brass star chart by lantern light on a ship in a squall, cold spray and billowing sails, over-the-shoulder perspective.
• Siren singer. Exotic adult female mermaid with midnight blue skin, frilled coral fins for ears, hair like red seaweed and a pearlescent scale dress, singing in profile with eyes closed. Luminous sound ripples and floating pearl bubbles flow from her parted lips towards a ship on a distant cove. Dreamlike teal and red moonlight.
• Hephaestus, broad-shouldered blacksmith god with a strong asymmetrical face, black beard glowing with embers, bandana and massive steel shoulder brace. Standing in a bronze apron, raising a huge hammer with both hands over a white-hot anvil, dynamic view up his muscular arms. Orange sparks against soot gray smoke.
• Stheno, eldest gorgon sister. Fearsome, powerfully built green-scaled winged woman with a heavy bronze face mask with two protruding boar tusks, a crown of short striking cobras and enormous metallic bronze wings flaring. Radiant bronze backlight against olive crags, charging frontal low angle.

SECOND ROW, from far left to right:
• Hebe, goddess of youth. A joyous young adult woman with red-gold cropped curls, freckles and a white classical dress, offering a translucent crystal cup of glowing nectar toward us, liquid arcs around her relaxed happy expression. Soft aquamarine pastels, orange blossoms, cloud gardens.
• Talos with new wings. The gigantic bronze automaton, a sealed Greek Corinthian mask with two narrow amber eyes and aged patina. Both enormous segmented mechanical BRONZE FEATHER WINGS fully spread in a strong V shape, crashing in for a landing on one knee in the surf at sunset. Amber armor, pink sky and splashes of blue, dramatic silhouette.
• Scale mail of the sea emperor. An EMPTY ornate Greek breastplate of overlapping iridescent dark teal fish scales, high fin-shaped silver shoulder guards, bright pearl clasp and streams of bubbles. Suspended in a shaft of light penetrating a sunken royal palace, coral beneath, no head or person.
• Modern Athens portrait: Dr Nikolas. A thoughtful male forensic surgeon aged 48, neatly cropped salt-and-pepper hair with a single white streak, chiseled clean-shaven pale face, dark rectangular eyeglasses, crisp white medical coat over teal scrubs, blue latex glove adjusting glasses. Cool turquoise lights of a contemporary hospital. Focus centered on his face.
```

<a id="batch-14"></a>

### 第 14 批 · 通用提示词 2

```text
• Achilles, swift golden-haired young Greek champion, athletic, clean-shaven, long blond hair streaking behind him, engraved mirror-bright bronze breastplate, brilliant white cloak. Lunging LEFT like an Olympic sprinter, face close, low and determined. Dust, blue sky, shock wave of flying sand, powerful diagonal.
• Amphitrite the ocean queen, stately dark-skinned regal woman with towering red branching coral crown, long sea-green braids, luminous pearl jewelry and billowing royal blue classical gown, seated in a giant abalone shell throne among tropical fish, her hand caressing a small seahorse. Underwater tropical daylight.
• Apollo the sun god as a musician, handsome young adult man with short blond ringlets, laurel wreath and flowing ivory and gold robes with red sash looking down serenely at the glowing strings of a huge ornate golden lyre he plays. Midi profile with giant white sun disc and pale golden sky behind.
• Euryale the wailing gorgon. An anguished silver-skinned, white-haired monster woman, purple long serpent locks whipping BACK, screaming in sharp side profile, cupping both ears as amethyst concentric shock waves break stone statues to dust before her. Near-black violet shadows, icy white face.

SECOND ROW, from far left to right:
• Selene the moon, elegant adult woman with very long dark blue hair trailing over a gigantic glowing silver crescent moon on which she sits sideways in heavy shimmering blue and white classical robes, her cheek resting on her knee. Night-blue sky reflected on a peaceful lake, silvery magic dust.
• Talos with furnace core. A gigantic bronze automaton, closed Greek Corinthian mask, two glowing orange eye slits. Symmetrical close-up: both massive mechanical hands part the plates of his chest to reveal an intensely hot round white-orange spinning furnace embedded inside with engraved concentric bronze rings. Dark wings in the smoke. Furnace light shines up onto his mask. Volcanic ember storm.
• Sacred ember. A solitary delicate flame shaped like a small red-orange teardrop floating just above a tiny charred crackling coal, with a white glowing center, wisps of sparks and fine tendrils of smoke rising into rich midnight black. Reverent close macro, almost minimalist.
• Modern Athens portrait: Leon, a retired Greek heavyweight boxer with a shaved head, tan brown skin, thick square short beard, broken nose and battered brow, about 42. Red sleeveless gym hoodie, one fist in white hand wraps resting against his cheek as he smiles wryly at viewer. Punching bags behind under crimson side lighting. Face centered close.
```

<a id="batch-15"></a>

### 第 15 批 · 通用提示词 2

```text
• Baby thunder eagle. Adorable small fluffy golden-yellow eaglet with huge deep brown eyes and a tiny blue beak, head tilted curiously in a nest, comical little crest sticking up in bright blue static lightning. Morning light after a storm, blue hills beyond.
• Charybdis, vertiginous view straight down into a tremendous spiral sea vortex which is actually a giant circular maw lined with concentric spirals of fangs. One fragile ancient ship circles the rim. Churning brilliant white surf and deep black abyss, dramatic sea green whirlpool, no animal head.
• Typhon the sky-burning dragon, a mountain-sized colossal winged black dragon with massive backswept obsidian horns, fiery glowing cracks and a trail of volcanic fire pouring from its gaping mouth. Mighty silhouette to right against a colossal blood-red burning eclipse, black ash and tiny ruined towers.
• Trojan horse. An enormous wooden horse standing immobile inside the gates of ancient Troy by night. Heavy timber planking, ropes, carved neck and wooden wheels. A secret hatch spills a single beam of amber light onto a dangling rope ladder, blue moonlight, tiny torches for scale.

SECOND ROW, from far left to right:
• Helios the solar Titan. Majestic towering man made entirely of blinding polished gold with long flame hair, strong profile like an ancient Greek coin, eye of pure white light, vast crown of blade-like sun rays encircling his brow. A dawn breaking over cloud tops in the distance. Bright amber saturation.
• Talos final god-blood armor. The giant Greek automaton now wears extravagant dark garnet and gold armor veined with brilliant red divine blood, closed Corinthian visor with TWO razor white eyes, huge crimson feathered crest, winged shoulders and celestial rings. A huge raised gauntlet clenched beside the mask, majestic three-quarter close HIGHLIGHT in crimson and gold, supernova halo.
• Forge of Hephaestus. Industrial-scale colossal domed bronze smelting furnace like an ancient temple, circular open fire mouth centered high in image, glowing molten gold pours out in rivers through black iron conduits, huge chains disappearing into the smoky volcanic cavern. Wide environmental artifact shot, no people.
• Modern Athens portrait: Elena, sophisticated Greek antiquities auctioneer about forty, sleek copper-red asymmetrical bob, olive-green eyes, tiny luminous emerald drop earrings, tailored dark green blazer over black turtleneck. Inspecting a golden apple through a jewelry loupe in a warm chandelier-lit auction room, raised eyebrow, centered face.
```

<a id="batch-16"></a>

### 第 16 批 · 通用提示词 2

```text
• Handmaiden of the golden apples. A serene young adult Greek woman with warm brown skin, black hair in twin braids, cream headcloth and simple russet tunic, carrying a large wicker basket of luminous metallic apples on one shoulder. Her fingers reach up to pluck one from the blue-green leaves overhead, packed orchard in dappled sunshine.
• Hippocampus chariot. A pair of bounding turquoise sea stallions whose hind legs become curling blue fish tails, pulling one ornate white seashell chariot through a cresting wave. Raised fin manes, white foam and an azure sunny sky, sweeping three-quarter action shot.
• Ancient oak treant, a kind knotted wizened face emerging from a gigantic living tree trunk with a beard of roots, branch arms and emerald leafy crown. A squirrel sleeping on his nose, light filtering down in a lush green forest. Deep moss and warm amber.
• Briareus, hundred-handed giant. An immense rugged gray-skinned colossus emerging from mountains. Dozens of powerful arms spread in a gigantic radial fan of fists around his bearded central face, tiny flying rubble and dust, strong symmetrical silhouette against a stormy ochre sky.

SECOND ROW, from far left to right:
• Athena, extraordinarily beautiful and formidable adult Greek warrior goddess of wisdom. Raven black hair, elaborate engraved antique gold winged helmet with a tall royal blue crest, sculpted gold pauldron, navy cloak. Her piercing grey eyes turn down to a WHITE OWL perched very close beside her cheek. Bright golden magic halo against midnight blue, luminous heroic close portrait.
• Midas, elderly bearded king in plum royal velvet and elaborate tall crown, recoiling in despair as his outstretched fingers turn a fragile red rose and petals into shining molten gold. One horrified eye framed between his golden fingers. Palatial background, vivid amber glow.
• Chariot of the sun. An exquisite empty golden two-wheeled Greek chariot with a pair of giant sunburst wheels and fiery wing-shaped side rails soaring among rose and peach clouds at dawn, streaming trails of pure light. Side view, dazzling radiance. Only the vehicle, no horses, no people.
• Modern Athens portrait: Diodoros, older rugged burly black-market blacksmith aged 60, huge bushy grey moustache and beard, curly grey hair, welding goggles pushed up on his forehead, stained brown leather apron over plaid work shirt. Warm squint and sly grin in a cluttered flea market metal workshop, orange sparks. Face centered.
```

<a id="batch-17"></a>

### 第 17 批 · 通用提示词 2

```text
• Aegean pirate queen. Lightly scarred, sun-browned woman, wine-red bandanna, naturally curly black hair and a worn black eye patch. Conspiratorial crooked smirk, BITING A COIN, intense stare straight out at viewer. Head tilted slightly DOWN. Bright red parrot on her shoulder. Warm crimson, sea green, dark ship rigging. Dramatic tight frontal portrait.
• Iris goddess of rainbows. Athletic bronze-skinned adult woman with bright raspberry-pink short windswept hair and silver flying tunic, rainbow-striped multicolored wings and a ribbon of prismatic light. Diving headfirst straight down through a storm towards viewer with one hand reaching forward, joyful focused face, very dramatic diagonal moving from top right to bottom left. Saturated rainbow against storm gray clouds.
• The wandering soul of a lost Greek man. A translucent spectral pale-blue disembodied face with glowing eyes, mouth gasping in sorrow, melting away into wreaths of luminous ghost mist and a shoal of azure moths. Drifts leftwards past black cypresses. No hood, no lantern, no costume. Striking bright turquoise against black.
• Demeter the harvest mother. A formidable older matriarch with flowing braided silver hair, deep laugh lines and a crown of brilliant red poppies. She looks straight into the eyes of viewer with a protective kindness. Gathering rich golden wheat around her like a cloak, intricate embroidery, vermilion and amber. Warm summer sun behind.

SECOND ROW, from far left to right:
• Tyche goddess of fortune. A mischievous Greek woman with a black curly bob, a delicate city-wall tiara and bright emerald cloak. She holds one huge embossed shining gold coin over one eye like a monocle with precise fingers and winks playfully with the other eye. Tilted close-up with a green casino-like wheel of fortune behind, rich green bokeh and glitter.
• A young adult male apprentice at the Delphic oracle, very slender with short messy brown curls, olive skin and a simple lilac cloth around his neck. Hunched over an unrolled ancient papyrus at a table, writing with a large feather quill as violet magical incense flows off the scroll. His eyes look down, face lit from below, shown from above and to the side. Moonlight in a library, no letters legible.
• Plutus the blind god of wealth, older heavyset bald man with long curled ginger mustache, perfectly round cheeks, broad mischievous smile and a golden silk blindfold covering his eyes. Sitting at a table with towers of gold coins, lovingly counting coins by touch. Deep ruby velvet robes and warm bronze light, camera slightly above.
• King Zeus. Strict symmetrical frontal close view, powerful aged sovereign with strong brows, LONG billowing white beard, utterly piercing white lightning eyes staring straight out at us beneath a very bold golden laurel crown and a storm cloud halo. Bright forked golden lightning bursts out to both sides from the center of his forehead. Deep cobalt and violet storm, white hair, fiercely commanding colossal face.
```

## athena.webp

Create a masterwork full bleed cinematic title screen BACKGROUND ILLUSTRATION for a premium mythological card RPG, very wide landscape 16:9, no lettering no UI no borders. Hero character on RIGHT SIDE ONLY. Lavishly painted digital fantasy splash art with a sophisticated semi-realistic East Asian fantasy game illustration sensibility, rich chiaroscuro, fine expressive painterly brushwork and astonishingly intricate luminous detail. Dominant palette midnight ink navy, Prussian blue, dusty teal and antique gold. Close heroic waist-up portrait of an original Athena goddess on the right, gorgeous, adult, noble, solemn, ethereal, head in three-quarter left profile with poised downturned gaze toward the left, luminous warm ivory skin, mesmerizing eyes, fine dark flowing raven-black hair tossed in wind towards right, sculpted elegant high cheekbones, strong brows, wisps crossing her face, striking antique gold high crested Greek helmet tipped back with small raised sculpted wings on the sides, laurel ornaments, extravagant royal blue feather crest spilling to upper right. Her magnificent gleaming engraved gold armored shoulder with sculptural owl decoration, dark indigo velvet cloak and folded white silken Grecian robes fill bottom right. A circular intricate thin-line geometric glowing golden astrolabe halo with concentric rings, tiny zodiac markings and multi-pointed stars behind her head. Athena's face at x=74%, y=35%, beautifully lit in warm golden rim light from the left. A large majestic realistic white and tawny barn owl, iridescent gold-edged feathers, fierce golden eyes, wings partially spread, flies towards viewer to the LEFT of her shoulder in the middle foreground at x=56%, y=59%. Magic slender sweeping spun-gold filaments and scattering gold sparks weave through foreground. Far beneath them in the lower middle distance x=43% y=76% on a steep hill, the luminous golden Parthenon of ancient Athens overlooking a sea of tiny warm city lights, jagged mountainous silhouettes in mist, blue storm clouds parted with moonlight, few tiny distant birds. The entire LEFT 40% must remain clean, quiet very dark atmospheric blue negative space with subtle wispy cloudy sky, faint stars and distant moody landscape fading to black-blue along left and bottom for a game menu to be added later. Spectacular atmospheric scale. Strong focus and clarity on face and owl, glowing contrasts. Fine art throughout. No text, no logos, no watermark, no frame, no writing.

## olympus.webp

Full bleed 16:9 wide establishing illustration for the battlefield background of a high-end mythological collectible card game. An empty circular ancient Greek marble temple arena floats on the summit of Mount Olympus at blue hour. A monumental, perfectly symmetrical stage viewed from a slightly elevated three-quarter angle looking across polished midnight blue stone, weathered round floor of a huge terrace with subtle ornate concentric engraved golden astronomical lines, inlaid Greek key patterns, deep cracks, mist. Main playing field fills center and lower 70% dark and empty, ready to play cards over it. Majestic carved towering ancient Hellenic columns at extreme left and right edges with dark navy banners hanging down edged in gold, small braziers with warm orange glow either side, a magnificent vista opens out through the columns to storm clouds and rocky mountains supporting distant luminous golden ancient temples at top edge. A few tiny flying birds, god rays from a glowing moon high up breaking through the clouds. Atmospheric chiaroscuro, moody and dark, slate blue, indigo with vivid gold metallic highlights. Epic high-detail painterly fantasy RPG concept art, rich deep shadows, luminous. Just the background, no text, no people, no cards, no interface, no letters.

## title.webp

A bespoke logotype for a premium fantasy mythology video game. Wide horizontal canvas 3:1. On a solid pure flat black (#000000) background, ONLY the exact simplified Chinese characters "妖怪图鉴" displayed in ONE horizontal line from left to right, four Chinese characters, extremely large and cleanly legible. Breathtaking epic, masterful Chinese brush calligraphy, semi-running style, slightly slanted, dynamic, vigorous broad dry brush strokes contrasting thin sharp tapered fine strokes, stylish long flying flourishes on the first and last glyph, strong confident dramatic silhouette, subtle weathered textured foil. Burnished glimmering luminous pale warm champagne gold leaf, ivory gold at top to deeper gold at bottom, subtly dimensional chiseled edges, few tiny flecks of gold leaf splatter from brush. Perfectly isolated, high contrast. Fill the width with these four glyphs, almost to the edges but no clipping. Absolutely NO other letters, NO small text, no illustrations, no seals, no stamp, no borders, no crest, no subtitle, no graphics, no glow. Exactly 妖怪图鉴.

## back.webp

Flat full-bleed graphic design of the BACK of a collectible card for a high-end Greek mythology card game, portrait format 2:3 aspect, straight facing, perfectly fills image to its very edges, absolutely no exterior background, no margin, no mockup, no letters, no text. Rich midnight navy blue textured leather with very finely embossed gold foil art. A beautiful iconic symmetrical gold line art owl facing viewer with wings spread wide, luminous sapphire gem, olive branches and celestial compass with concentric gold circles and four pointed stars, delicate golden filigree of Greek olive branches and stars, Greek key meander motifs and a slim ornate gold double frame along the edges with elegant corner flourishes. Royal luxury gold, subtle distressed texture, strong value contrast, symmetric. No words.

<a id="frame-prompts"></a>

## 卡框提示词

每套卡框使用相同的开头，接上对应稀有度的描述，启用透明背景。

### 通用开头

Create ONE beautiful production-quality fantasy TCG card FRONT FRAME overlay as an isolated transparent PNG. Tall portrait ratio 2:3. This is just the hollow ornamental border, like luxury jewelry, meant to sit ON TOP OF a full bleed illustration. True transparent background both INSIDE and OUTSIDE the frame. No scene, no interior plate or backing, no paper. Absolutely no writing, numbers, labels, typography, lettermarks, UI tabs or text fields. No logo. Straight-on perfectly balanced mirror symmetry, orthographic front, no perspective. The silhouette is a tall rectangle with four distinct corners and long, perfectly straight, continuous narrow vertical rails enclosing a single very LARGE uninterrupted rectangular TRANSPARENT opening. The four sides of the frame must connect. The entire frame should fill nearly all the image, centered with 2-3% transparent padding around its widest points so no part gets clipped. Frame rails are very SLENDER, only 3% of width on each side; the middle 89% must be hollow and transparent with NO internal dividers, no platform across the inside, no boxes. Most of its intricacy and visual weight belongs on a unique decorative crest at the center of the top rim and at the outside corners. Concentrate ornament OUTWARDS. Leave the bottom edge thin with an unobtrusive small central inlay, so that the bottom interior 85% of width is completely free. No ornaments hanging into the picture.

Art: highest-end collectible card RPG client, gorgeous Greek mythology ceremonial metalwork, sculpted three dimensional polished beveled edges, tiny engraved detailing only secondary to massive CLEAR SHAPES, fiery realistic reflections, crisp rim highlights and deep black occlusion for contrast. Dramatic precious materials, beautifully art-directed, exquisite semi-realistic rendered game illustration. Readable at small sizes.

### N · frame-n.webp

COMMON RANK, very understated ancient Greek craftsmanship. Thin, strong, plain, brushed iron and dark blue-gray steel. A simple elegant two-tier raised metallic bevel running all the way around the rectangular border, no protrusions, four very slightly CHAMFERED corners. Four minimal dark gunmetal metal angle caps shaped like an L, each inset with a single small round silver rivet. Only the top and bottom narrow strips are finely engraved with a restrained ancient Greek meander pattern. Very SLIM and low-key, no crest anywhere, no gemstones, absolutely no central decorations, all four corners identical. Steel edge glints, subtle forged patina, dark and neutral to gently accent a card illustration. Extremely thin walls including corners. Full-length narrow silver vertical edges. An unassuming, humble COMMON rarity, no excess detailing.

### R · frame-r.webp

RARE RANK, polished luminous bright arctic SILVER armor with fine cerulean blue enamel inlay. A sober elegant design. Perfect geometric rectangle with its four corners reinforced by small angular triangular armor plates of bright icy cobalt BLUE glass held in folded, faceted, razor-crisp polished silver, strong diagonal bevels and tapered edges. At CENTER of the TOP rail one small inverted kite-shaped bright azure blue gemstone mounted in a small clean silver chevron, only 4% of image height. No large crest or decorative forms rising beyond the border. Simple straight thin double bright silver edges with a hairline of shimmering ice blue inlaid. Clean and restrained, geometric and angular, NOT baroque. NO wings, NO flowers, NO scrolls. Very small understated corners, keep fully rectangular silhouette. Keep all decoration highly compact.

### SR · frame-sr.webp

Epic Greek lunar moon-goddess design. Distinct AMETHYST and SILVER slender frame, graceful curves, pale platinum with bright luminous purple enamel. At the center of the top rim only, an elegant small upturned SILVER CRESCENT MOON cupping a glowing purple star crystal, in a delicate small round arch of concentric celestial arcs, occupying just the middle third of the width and the upper 7% of total height. Lovely small amethyst cabochons in the four corners with silver curling scrolls resembling rays and wisps of silver leaves. Two extremely slender polished pale-silver graceful curved strands twist around the delicate very straight violet sides like a double helix. Tiny pointed dark violet diamond drops at the midpoint on the left and right. A small glowing four-pointed violet star centered on the very bottom edge. Distinctly silver and purple. Delicate and restrained. Do NOT draw any wings or spikes. Keep all ornament very slender and controlled, not too extravagant. Leave the entire inside empty.

### SSR · frame-ssr.webp

Legendary OLYMPIAN VICTORY theme. Brilliant warm champagne gold and polished yellow gold all around, with glowing sapphire blue jewels and very subtle dark blue enamel inlay. At the CENTER of the TOP rim a striking raised golden circular sunburst crown with a single round radiant deep-blue faceted sapphire. A pair of majestic sculpted golden EAGLE WINGS with individually modeled bright golden feathers unfold from this jewel in a low sweeping V, following the top rim to the upper left and upper right, wing tips sweep gently above the corners. The winged crown occupies the upper 10% of total height only. Curling antique gold acanthus at the four corners, Greek key engraving, narrow laurel vines with dimensional sculpted golden leaves running down the sides. Tiny blue diamond settings at the lower corners. Small ornate winged sapphire on the bottom edge. Airy, refined, celestial wealth and glory. The material must read as gleaming 24 karat GOLD, NOT yellow paint. Keep the sides thin, no bulk. Absolutely empty opening.

### SP · frame-sp.webp

Ultimate mythical GOD-BLOOD PHOENIX theme. An aggressive, sharp, angular silhouette of outward-splaying polished black obsidian spears edged with glowing rose gold and brilliant scarlet RED crystal phoenix flames, the shape of a magnificent spiked diadem. A central HUGE faceted elongated BLOOD RED DIAMOND RUBY pointed up and down set in a dramatic three-pronged black and rose-gold crown rises ABOVE the top edge at the very center. Triangular sharp flame crests shoot upward from each top corner. Keep the central crown and side crests in the upper 12% only. Both sides are very thin black chrome with glowing red inlaid channels, sharply cut gold bevels, and only a few beautiful staggered thorn-shaped ruby crystals projecting OUTSIDE. At both lower corners sharp tongues of ruby-red crystal fire rising along the skinny black rails. A striking small upside-down RED crystal dagger diamond centered on the razor thin bottom rail. The metal catches super-bright white-hot edge highlights and soft reflected light from the scarlet glass. Lavish, formidable and radiant. Powerful scarlet accents not pink, razor-sharp carved details. No skulls, no faces, NO feathers. Keep all magic light on the object only. Absolutely empty opening.

### 地 · frame-earth.webp

Earthen ARTIFACT tier. Distinct compact Greek rectangular bronze relic border with wide flat squared corner caps bearing deeply carved GREEK KEY SPIRAL geometric ornament. Aged weathered bronze and small details of moss green verdigris, narrow jade green stone veins. Simple fully RECTANGULAR minimalist design, two perfectly straight architectural Greek temple pillars down both sides with fine fluted texture. Very thin and flat top and bottom horizontal lintels with tiny carved repeating rectangular meander. No large crest or gemstone. NO flowers, no scrolls, no wings. All four corners geometrically identical. Humble square and elegant.

### 天 · frame-heaven.webp

Heavenly Greek ARTIFACT tier. Distinct architectural border like an exquisite miniature ancient Greek temple made in pale ivory marble edged with shining antique gold leaf. Thin fluted white and gold Doric columns on two sides with golden engraved Greek spiral Ionic capitals leading up to a triangular Greco-Roman temple pediment at the top. The top pediment spans the entire width, forming one elegant low triangular roof with a tiny radiant raised golden sun medallion in the middle of the triangular tympanum. Keep the shallow triangle to the upper 9% of the total height. Thin bottom ledge with carved golden meander and square corner plinths. Visually clean and balanced. No feathered wings. Clearly resembles a tiny glowing columned TEMPLE doorway. Leave center hollow, NO keystone hanging into opening.

### 专属 · frame-oath.webp

Private pact relic reserved for an oracle. Distinctive custom high-fantasy antique Greek LOCKET theme: elegant delicate Old Gold and turquoise jewelry chain of thick INTERLOCKING oval links wraps around all four very thin straight dark teal frame rails. At the top center, a lustrous deep EMERALD GREEN hexagonal precious stone in a small ornate baroque gold oval brooch, looped with thin gold braided cords, occupying only the upper 6% of the total height. Symmetric four-leaf decorative green and golden L-shaped knots at the corners. Tiny turquoise highlights. A small delicately carved Greek infinity knot sits at the center of the bottom rail. Precious, slender, ceremonial. Keep top and bottom very slim. Metallic intertwined golden links are clear and prominent. No wings, no spikes, no faces.

## v3.3 新增神器

![五件神器的器灵面板与装备加成](artifacts-v3.3.jpg)

内置 imagegen 生成六格插画图集，按从左至右、从上到下的顺序取前五格。图鉴按新版库存表排列，插画沿用固定编号。

[阿尔戈战桨](../public/art/card-128.webp) · [奥林匹斯神酒](../public/art/card-129.webp) · [冥河渡币](../public/art/card-130.webp) · [阿喀琉斯神铠](../public/art/card-131.webp) · [冥界红石榴](../public/art/card-132.webp)

```text
Paint ONE precise game texture atlas, landscape 6:5 aspect. Exactly SIX independent, fully finished vertical illustrations arranged in a perfectly regular grid of THREE columns and TWO rows. Hard cuts at x=33.33%,66.67% and y=50%. Full bleed edge-to-edge; NO gutters, frames, borders, UI, labels, numbers, writing or watermarks. No objects cross cuts. Premium Greek mythology trading card art. Semi-realistic hand-painted cinematic fantasy with expressive brushwork, deep cast shadows, exquisite material details, saturated luminous light. One magical relic per panel, instantly readable silhouette, strong contrast, large close-up focal point near 40% cell height, bottom quarter expendable. No people.
Top row left to right: (1) The Argo's enchanted single long carved bronze and wood rowing oar, diagonal across crashing turquoise waves, golden wing motif on its wide blade and ancient Greek ship in background. (2) An ornate ancient Greek two-handled golden cup of Olympian wine brimming and swirling with glowing violet liquid and stars among marble columns at sunset. (3) A single oversized ancient silver obol coin with an embossed skull in profile and meander ring, floating over the dark River Styx, ghostly cyan flames.
Bottom row left to right: (4) Achilles' divine gleaming gold muscle cuirass with embossed lion, intricate winged shoulders and blood red cloak in shaft of sunlight amid a Greek armory. Empty suit of armor. (5) Persephone's cracked-open ruby pomegranate, luminous translucent red seeds spilling and flying, delicate gold leaves in dark amethyst underworld cavern. (6) A single winged golden laurel victory wreath floating above blue mountains at dawn.
```
