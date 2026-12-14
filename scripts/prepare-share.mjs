import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { createHash } from 'node:crypto'
import sharp from 'sharp'

const source=process.argv[2]
if(!source)throw new Error('상단 기준으로 만들 원본 사진 경로를 전달해주세요.')
const project=path.resolve(import.meta.dirname,'..')
const bytes=await sharp(source).rotate().resize(1200,600,{fit:'cover',position:'north'}).jpeg({quality:90,mozjpeg:true}).toBuffer()
const hash=createHash('sha256').update(bytes).digest('hex')
const imagePath='images/share-preview/wedding-'+hash.slice(0,12)+'.jpg'
await mkdir(path.join(project,'public/images/share-preview'),{recursive:true})
await writeFile(path.join(project,'public',imagePath),bytes)
for(const edition of ['main','a','b'])await writeFile(path.join(project,'public/images/share/wedding-'+edition+'.jpg'),bytes)
const manifestPath=path.join(project,'docs/illustration-assets.json')
const manifest=JSON.parse(await readFile(manifestPath,'utf8'))
for(const edition of ['main','a','b'])manifest.assets['public/images/share/wedding-'+edition+'.jpg']=hash
manifest.shareImage={kind:'customer-supplied-photo',crop:'top',width:1200,height:600,publishedPath:imagePath,sha256:hash}
await writeFile(manifestPath,JSON.stringify(manifest,null,2)+'\n')
for(const file of ['index.html','invitation-a/index.html','invitation-b/index.html']){
 const filePath=path.join(project,file)
 const html=(await readFile(filePath,'utf8'))
  .replace(/images\/share\/wedding-(?:main|a|b)\.jpg(?:\?v=[^"]+)?|images\/share-preview\/wedding-[a-f0-9]+\.jpg/g,imagePath)
  .replace(/\?share=photo-top-[a-f0-9]+/g,'')
  .replace(/(property="og:image:width" content=")\d+/,'$1'+'1200')
  .replace(/(property="og:image:height" content=")\d+/,'$1'+'600')
 await writeFile(filePath,html)
}
const sharePath=path.join(project,'src/invitationShare.ts')
const share=(await readFile(sharePath,'utf8'))
 .replace('  const pageUrl = ','  const url = ')
 .replace(/^  const url = pageUrl .*?\r?\n/m,'')
 .replace(/imageUrl: [^\r\n]+,/,'imageUrl: site + '+JSON.stringify(imagePath)+',')
 .replace(/imageWidth:\s*\d+,\s*imageHeight:\s*\d+/,'imageWidth: 1200, imageHeight: 600')
 .replace('// Share the selected invitation with a controlled preview version; never share editor paths.','// Keep the original invitation URL; version only the image asset, never the page link.')
await writeFile(sharePath,share)
console.log('Canonical page URLs preserved; share image: '+imagePath)
