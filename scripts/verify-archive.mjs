import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile, readdir } from 'node:fs/promises'

const root = new URL('../', import.meta.url)
const read = path => readFile(new URL(path, root))
const manifest = JSON.parse(await read('docs/illustration-assets.json'))
const ids = Array.from({ length: 25 }, (_, i) => String(i + 1).padStart(2, '0'))
  .flatMap(id => id === '21' ? [id, '21-1', '21-2'] : [id])
const expected = [
  ...ids.flatMap(id => [320, 1200].map(width => `public/images/draft/gallery/${id}-${width}.webp`)),
  ...['intro', 'main'].flatMap(name => [800, 1400].map(width => `public/images/draft/${name}-${width}.webp`)),
  ...['main', 'a', 'b'].map(variant => `public/images/share/wedding-${variant}.jpg`),
].sort()
assert.deepEqual(Object.keys(manifest.assets).sort(), expected, 'Illustration manifest must contain all 61 public derivatives')
for (const path of expected) {
  const hash = createHash('sha256').update(await read(path)).digest('hex')
  assert.equal(hash, manifest.assets[path], `Unreviewed image: ${path}. Review its illustration content before updating the manifest.`)
}
for (const folder of ['public/images/draft/gallery/', 'public/images/share/']) {
  const actual = (await readdir(new URL(folder, root))).map(name => folder + name).sort()
  assert.deepEqual(actual, expected.filter(path => path.startsWith(folder)), `Unexpected file in ${folder}`)
}
const copy = (await read('src/draftCopy.ts')).toString()
for (const key of ['groomAccountNumber', 'groomFamily1Number', 'groomFamily2Number', 'brideAccountNumber']) {
  assert.match(copy, new RegExp(`${key}: '\\*\\*\\*-\\*\\*\\*-\\*\\*\\*\\*\\*\\*'`), `Unmasked default: ${key}`)
}
console.log('Archive verified: 27 gallery illustrations, 4 covers, 3 share cards and masked account defaults.')
