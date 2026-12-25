import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readFile, writeFile, rm, copyFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import sharp from 'sharp'
import { setShareImage, verifyShareImage, sharePages } from '../scripts/share-image.mjs'

test('share uploads change the URL and synchronize Kakao, link metadata and image bytes', async () => {
  const fixture = await mkdtemp(path.join(tmpdir(),'wedding-share-test-'))
  const files = [...sharePages,'docs/illustration-assets.json','src/invitationShare.ts']
  try {
    for (const file of files) {
      await mkdir(path.dirname(path.join(fixture,file)),{recursive:true})
      await copyFile(new URL('../'+file,import.meta.url),path.join(fixture,file))
    }
    await mkdir(path.join(fixture,'public/images/share'),{recursive:true})
    const makeImage = color => sharp({create:{width:764,height:400,channels:3,background:color}}).jpeg().toBuffer()
    const first = await setShareImage(fixture,await makeImage('#d9d1c0'),{preserve:true})
    await verifyShareImage(fixture)
    const raw = await makeImage('#a8b9c9')
    const next = await setShareImage(fixture,raw,{preserve:true})
    assert.notEqual(first.publishedPath,next.publishedPath)
    assert.deepEqual(await readFile(path.join(fixture,'public',next.publishedPath)),raw)
    await verifyShareImage(fixture)
    const htmlPath = path.join(fixture,'index.html')
    const html = await readFile(htmlPath,'utf8')
    await writeFile(htmlPath,html.replace(next.publishedPath,first.publishedPath))
    await assert.rejects(verifyShareImage(fixture),/Stale share URL/)
  } finally {
    await rm(fixture,{recursive:true,force:true})
  }
})
