import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { createHash } from 'node:crypto'
import sharp from 'sharp'

const source = process.argv[2]
if (!source) throw new Error('상단 기준으로 만들 원본 사진의 경로를 전달해주세요.')
const project = path.resolve(import.meta.dirname, '..')
const bytes = await sharp(source).rotate().resize(1200, 600, { fit:'cover', position:'north' }).jpeg({ quality:90, mozjpeg:true }).toBuffer()
const revision = 'photo-top-' + createHash('sha256').update(bytes).digest('hex').slice(0,12)
for (const edition of ['main','a','b']) {
  await writeFile(path.join(project,'public/images/share/wedding-'+edition+'.jpg'), bytes)
}
const manifestPath = path.join(project,'docs/illustration-assets.json')
const manifest = JSON.parse(await readFile(manifestPath,'utf8'))
for (const edition of ['main','a','b']) manifest.assets['public/images/share/wedding-'+edition+'.jpg'] = createHash('sha256').update(bytes).digest('hex')
manifest.shareImage = { kind:'customer-supplied-photo', crop:'top', width:1200, height:600, revision }
await writeFile(manifestPath,JSON.stringify(manifest,null,2)+'\n')
for (const file of ['index.html','invitation-a/index.html','invitation-b/index.html']) {
  const filePath = path.join(project,file)
  const html = (await readFile(filePath,'utf8'))
    .replace(/(wedding-(?:main|a|b)\.jpg)\?v=[^"]+/g,'$1?v='+revision)
    .replace(/(property="og:image:width" content=")\d+/, '$1'+'1200')
    .replace(/(property="og:image:height" content=")\d+/, '$1'+'600')
  await writeFile(filePath,html.replace(/\?share=photo-top-[a-f0-9]+/g,'?share='+revision))
}
const sharePath = path.join(project,'src/invitationShare.ts')
const share = (await readFile(sharePath,'utf8')).replace(/v=illustration-20261125|v=photo-top-[a-f0-9]+/g,'v='+revision).replace(/imageWidth:\s*\d+,\s*imageHeight:\s*\d+/, 'imageWidth: 1200, imageHeight: 600')
await writeFile(sharePath,share.replace(/\?share=photo-top-[a-f0-9]+/g,'?share='+revision))
console.log('Share photo prepared from the top: 1200 × 600; '+revision)
