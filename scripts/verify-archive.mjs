import { verifyShareImage } from './share-image.mjs'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile, readdir } from 'node:fs/promises'

const root = new URL('../', import.meta.url)
await verifyShareImage(fileURLToPath(root))
const read = path => readFile(new URL(path, root))
const manifest = JSON.parse(await read('docs/illustration-assets.json'))
const slots = JSON.parse(await read('src/draftGallerySlots.json'))
const galleryPaths = id => [320, 1200].map(width => `public/images/draft/gallery/${id}-${width}.webp`)
const ids = [...slots.existing, ...slots.additional.filter(id => galleryPaths(id).some(path => path in manifest.assets))]
const expected = [
  ...ids.flatMap(galleryPaths),
  ...['intro', 'main'].flatMap(name => [800, 1400].map(width => `public/images/draft/${name}-${width}.webp`)),
  ...['main', 'a', 'b'].map(variant => `public/images/share/wedding-${variant}.jpg`),
].sort()
assert.deepEqual(Object.keys(manifest.assets).sort(), expected, 'Illustration manifest must contain a complete set of public derivatives')
for (const path of expected) {
  const hash = createHash('sha256').update(await read(path)).digest('hex')
  assert.equal(hash, manifest.assets[path], `Unreviewed image: ${path}. Review its illustration content before updating the manifest.`)
}
for (const folder of ['public/images/draft/gallery/', 'public/images/share/']) {
  const actual = (await readdir(new URL(folder, root))).map(name => folder + name).sort()
  assert.deepEqual(actual, expected.filter(path => path.startsWith(folder)), `Unexpected file in ${folder}`)
}
console.log(`Archive verified: ${ids.length} gallery photos, 4 covers and 3 share cards.`)
