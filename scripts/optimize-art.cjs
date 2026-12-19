// Offline only. Keep the original illustrations for the detail view and the film.
// On artwork revisions use a new web-N directory and update the page references
// together. Browsers cache files in these versioned directories for a year.
const { mkdirSync, readdirSync, statSync } = require('node:fs')
const { join } = require('node:path')
const sharp = require('sharp')
const source = join(__dirname, '../public/art')
const target = join(source, 'web-1')
mkdirSync(target, { recursive: true })

async function optimize(name, width, quality, suffix = '') {
  const input = join(source, name + '.webp')
  const output = join(target, name + suffix + '.webp')
  const { size } = await sharp(input)
    .resize({ width, withoutEnlargement: true })
    .webp({ quality, effort: 5, alphaQuality: 88, smartSubsample: true })
    .toFile(output)
  if (size >= statSync(input).size) throw Error('No savings for ' + output)
  return size
}

async function build() {
  let bytes = 0
  for (const [name, width, quality, suffix] of [
    ['title', 1050, 88],
    ['back', 460, 82],
    ['athena', 1536, 77],
    ['athena', 960, 74, '-mobile'],
    ['olympus', 1440, 71],
    ['olympus', 960, 68, '-mobile'],
  ]) bytes += await optimize(name, width, quality, suffix)
  for (const file of readdirSync(source).sort()) {
    if (/^card-\d+\.webp$/.test(file)) bytes += await optimize(file.slice(0, -5), 224, 79)
    if (/^frame-[\w-]+\.webp$/.test(file)) bytes += await optimize(file.slice(0, -5), 408, 84)
  }
  console.log('Optimized assets:', bytes, 'bytes')
}

build().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
