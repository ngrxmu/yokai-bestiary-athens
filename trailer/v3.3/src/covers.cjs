// Camera-ready typography and card layouts, using the same sprites as the film.
const { chromium } = require('playwright')
const { pathToFileURL } = require('node:url')
const { resolve } = require('node:path')
const fs = require('node:fs')
const formats = [
  [
    '16x9',
    1920,
    1080,
    [1360, 520, 598, 9],
    [
      [1040, 785, 250, -16],
      [1255, 815, 267, 2],
      [1475, 830, 272, 16],
    ],
    [101, 131, 448],
    [96, 373, 176],
    [92, 618, 196],
  ],
  [
    '4x3',
    1600,
    1200,
    [1160, 479, 578, 10],
    [
      [904, 908, 280, -13],
      [1130, 919, 293, 0],
      [1360, 920, 277, 14],
    ],
    [89, 109, 452],
    [90, 361, 177],
    [77, 605, 164],
  ],
  [
    'xiaohongshu',
    1080,
    1440,
    [538, 516, 547, 1],
    [
      [209, 622, 290, -19],
      [867, 602, 281, 19],
      [851, 805, 266, 12],
    ],
    [235, 54, 358],
    [132, 919, 128],
    [130, 1091, 192],
  ],
]
async function cover(browser, [name, w, h, hero, group, brand, line, main]) {
  const page = await browser.newPage({ viewport: { width: w, height: h } })
  const mobile = w < h
  const [x, y, size] = hero
  let seed = 189
  const rnd = () => (seed = Math.imul(48271, seed) >>> 0) / 4294967296
  const board = (id, [u, v, width, a]) =>
    '<img class="board" src="cards/' +
    id +
    '.png" style="width:' +
    width +
    'px;left:' +
    u +
    'px;top:' +
    v +
    'px;transform:translate(-50%,-50%) rotate(' +
    a +
    'deg)">'
  let bolt = ''
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.25) * Math.PI) / 6,
      pts = []
    for (let t = 0; t < 22; t++) {
      const angle = a + 0.15 * (rnd() - 0.5)
      const r = size * (0.3 + t * 0.04)
      pts.push([x + Math.cos(angle) * r, y + Math.sin(angle) * r])
    }
    bolt +=
      '<polyline opacity="' +
      (0.34 + 0.65 * rnd()) +
      '" stroke-width="' +
      (1 + 4 * rnd()) +
      '" points="' +
      pts.join(' ') +
      '"/>'
  }
  const wheel = Array.from(
    { length: 120 },
    (_, i) => '<path transform="rotate(' + 3 * i + ')" d="M0 486v' + (i % 5 ? 12 : 37) + '"/>',
  ).join('')
  const sparks = Array.from(
    { length: 480 },
    () =>
      '<circle fill="' +
      (rnd() < 0.6 ? '#f8c168' : '#fff6b0') +
      '" opacity="' +
      (0.25 + 0.72 * rnd()) +
      '" cx="' +
      rnd() * w +
      '" cy="' +
      rnd() * h +
      '" r="' +
      (0.55 + 2.55 * rnd() ** 4) +
      '"/>',
  ).join('')
  const [l, t, logo] = brand
  const text = ([tx, ty, sz], word) =>
    '<div class="line" style="top:' + ty + 'px;left:' + tx + 'px;font-size:' + sz + 'px">' + word + '</div>'
  const html = `<!DOCTYPE html><meta charset="utf-8"><style>
  *{box-sizing:border-box}html,body{height:100%}body{background:#030b18 url("../../../public/art/olympus.webp") center/cover no-repeat;margin:0;overflow:hidden;color:#ffde92}
  svg,img,.shade,.line,header,.border{position:absolute}svg,.shade{inset:0}
  .board{filter:drop-shadow(0 22px 16px #010719ce)}
  .line{line-height:1.05;padding-bottom:.25em;font-family:"Songti SC";font-weight:900;white-space:nowrap;filter:drop-shadow(0 6px 8px #030916) drop-shadow(0 0 25px #0009);
   background:linear-gradient(#fffdeb 20%,#ffe090 60%,#f0a640 94%);background-clip:text;color:transparent}
  .line b{font:italic 900 1.33em/.9 Georgia;letter-spacing:.05em}
  .line i{font-style:normal;font-size:.68em;letter-spacing:.04em}
  header{left:${l}px;top:${t}px;display:flex;align-items:center;gap:25px;font:900 ${logo * 0.143}px "Songti SC";mix-blend-mode:screen;white-space:nowrap}
  header img{width:${logo}px;position:static}header span{border-left:2px solid #e6c77d99;padding-left:26px;letter-spacing:.1em}
  .border{inset:24px;border:2px solid #ffe3a46b;outline:1px solid #ffe3a433;outline-offset:6px}
  </style>
  <div class="shade" style="background:radial-gradient(circle at ${x}px ${y}px,#8ccfffad,#0d234b44 44%,#02122bbb 90%)"></div>
  <svg width="${w}" height="${h}">
    <g fill="none" stroke="#ffc874" stroke-width="2" opacity=".76" transform="translate(${x},${y})"><circle r="520"/><circle r="530"/><circle r="485"/>${wheel}</g>
    <g fill="none" stroke="#e6faff" style="filter:drop-shadow(0 0 7px #3caaff) drop-shadow(0 0 16px #2d90ff)">${bolt}</g>${sparks}
  </svg>
  ${mobile ? group.map((g, i) => board(['giant', 88, 0][i], g)).join('') : ''}
  ${board('zeus', hero)}
  <div class="shade" style="background:${mobile ? 'linear-gradient(#061123 0%,transparent 20%,transparent 47%,#061123ea 69%,#041122 98%)' : 'linear-gradient(100deg,#050d1eed,#031023bd 30%,transparent 60%)'}"></div>
  ${mobile ? '' : group.map((g, i) => board(['giant', 0, 88][i], g)).join('')}
  <header><img src="../../../public/art/title.webp"><span>雅典篇</span></header>
  ${text(line, '<i>宙斯</i> <b>9</b>攻')}${text(main, '连破<b>3</b>张')}
  <div class="border"></div>`
  const file = resolve('work/cover.html')
  fs.writeFileSync(file, html)
  await page.goto(pathToFileURL(file).href)
  await page.evaluate(async () => {
    await document.fonts.ready
    await Promise.all([...document.images].map((i) => i.decode()))
  })
  await page.screenshot({ path: 'output/cover-' + name + '.png' })
  if (name === '16x9') await page.screenshot({ path: 'output/poster.jpg', quality: 86 })
  await page.close()
}
;(async () => {
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    for (const f of formats) await cover(browser, f)
  } finally {
    await browser.close()
  }
})()
