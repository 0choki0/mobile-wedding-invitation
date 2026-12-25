import { createHash, randomUUID } from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'

const manifestName = 'docs/illustration-assets.json'
const slotName = 'src/draftGallerySlots.json'
const widths = [320, 1200]
const assetName = (id, width) => 'public/images/draft/gallery/' + id + '-' + width + '.webp'
const readJson = async file => JSON.parse(await fs.readFile(file, 'utf8'))

async function slotIds(project) {
  let slots
  try {
    slots = await readJson(path.join(project, slotName))
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
    // Older workroom versions contain only the original 27 gallery slots.
    return Array.from({ length: 25 }, (_, index) => String(index + 1).padStart(2, '0'))
      .flatMap(id => id === '21' ? [id, '21-1', '21-2'] : [id])
  }
  const ids = [...slots.existing, ...slots.additional]
  if (new Set(ids).size !== ids.length || ids.length > 50 ||
      !ids.every(id => typeof id === 'string' && /^(0[1-9]|[1-4][0-9]|50|21-[12])$/.test(id))) {
    throw new Error('갤러리 위치 목록을 확인해주세요.')
  }
  return ids
}

export async function readGallerySlots(project) {
  const [ids, manifest] = await Promise.all([
    slotIds(project),
    readJson(path.join(project, manifestName)),
  ])
  return ids.map((id, index) => {
    const thumb = assetName(id, 320)
    const hash = manifest.assets[thumb]
    const thumbnail = /^[a-f0-9]{64}$/.test(hash) && /^[a-f0-9]{64}$/.test(manifest.assets[assetName(id, 1200)])
      ? thumb.slice('public/images/draft/'.length) + '?v=' + hash
      : null
    const position = index + 1
    const label = Number(id) === position ? position + '번' : position + '번째 (기존 ' + id + '번)'
    return { id, label, thumbnail }
  })
}

export async function uploadGallery(project, id, image, ensureNoSymlink) {
  if (!(await slotIds(project)).includes(id)) throw new Error('갤러리 위치를 선택해주세요.')
  const manifestFile = path.join(project, manifestName)
  await ensureNoSymlink(manifestFile)
  const manifest = await readJson(manifestFile)
  const images = await Promise.all(widths.map(async width => {
    const name = assetName(id, width)
    const file = path.join(project, name)
    await ensureNoSymlink(file)
    const previous = await fs.readFile(file).catch(error => {
      if (error.code === 'ENOENT') return null
      throw error
    })
    const bytes = await image.clone().resize({ width, withoutEnlargement: true }).webp({ quality: 82 }).toBuffer()
    manifest.assets[name] = createHash('sha256').update(bytes).digest('hex')
    return { file, previous, bytes }
  }))
  const pending = manifestFile + '.' + randomUUID() + '.tmp'
  const modified = []
  try {
    await fs.writeFile(pending, JSON.stringify(manifest, null, 2) + '\n', { flag: 'wx' })
    for (const image of images) {
      modified.push(image)
      await fs.writeFile(image.file, image.bytes)
    }
    await fs.rename(pending, manifestFile)
  } catch (error) {
    for (const { file, previous } of modified) {
      if (previous === null) await fs.rm(file, { force: true })
      else await fs.writeFile(file, previous)
    }
    throw error
  } finally {
    await fs.rm(pending, { force: true })
  }
}
