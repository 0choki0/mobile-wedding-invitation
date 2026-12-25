import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { createHash } from 'node:crypto'
import sharp from 'sharp'

export const sharePages = ['index.html', 'invitation-a/index.html', 'invitation-b/index.html']

// Version only the image URL; never the wedding invitation URL.
export async function setShareImage(project, bytes, { preserve = false, guard = async () => {} } = {}) {
  if (!preserve) bytes = await sharp(bytes, { limitInputPixels: 50000000 }).rotate().resize({width:1200, withoutEnlargement:true}).jpeg({quality:90, mozjpeg:true}).toBuffer()
  const { format, width, height, orientation } = await sharp(bytes, { limitInputPixels: 50000000 }).metadata()
  if (format !== 'jpeg' || !width || !height || (orientation && orientation !== 1)) throw new Error('Invalid share JPEG')
  const hash = createHash('sha256').update(bytes).digest('hex')
  const imagePath = 'images/share-preview/wedding-' + hash.slice(0,12) + '.jpg'
  const at = name => path.join(project, name)
  const manifestName = 'docs/illustration-assets.json'
  const shareName = 'src/invitationShare.ts'
  const legacy = ['main','a','b'].map(variant => 'public/images/share/wedding-'+variant+'.jpg')
  for (const name of [manifestName, shareName, ...sharePages, ...legacy, 'public/'+imagePath]) await guard(at(name))
  const manifest = JSON.parse(await readFile(at(manifestName),'utf8'))
  const updates = []
  for (const file of sharePages) {
    const html = await readFile(at(file),'utf8')
    const next = html
      .replace(/((?:property|name)="(?:og:image|og:image:secure_url|twitter:image)" content=")[^"]+"/g, (_,prefix) => prefix+'__WEDDING_SITE_URL__'+imagePath+'"')
      .replace(/(property="og:image:width" content=")\d+/g, (_,prefix) => prefix+width)
      .replace(/(property="og:image:height" content=")\d+/g, (_,prefix) => prefix+height)
    if (!next.includes(imagePath)) throw new Error('Missing share metadata: '+file)
    updates.push([file,next])
  }
  const share = await readFile(at(shareName),'utf8')
  const next = share.replace(/imageUrl: [^\r\n]+,/, 'imageUrl: site + '+JSON.stringify(imagePath)+',')
    .replace(/imageWidth:\s*\d+,\s*imageHeight:\s*\d+/, 'imageWidth: '+width+', imageHeight: '+height)
  if (!next.includes(imagePath)) throw new Error('Missing Kakao image metadata')
  updates.push([shareName,next])
  await mkdir(at('public/images/share-preview'),{recursive:true})
  await writeFile(at('public/'+imagePath),bytes)
  for (const name of legacy) {
    await writeFile(at(name),bytes)
    manifest.assets[name]=hash
  }
  manifest.shareImage={kind:'customer-supplied-photo', width, height, publishedPath:imagePath, sha256:hash}
  for (const [name,text] of updates) await writeFile(at(name),text)
  await writeFile(at(manifestName),JSON.stringify(manifest,null,2)+'\n')
  return manifest.shareImage
}

export async function verifyShareImage(project) {
  const read = name => readFile(path.join(project,name))
  const manifest=JSON.parse(await read('docs/illustration-assets.json'))
  const share=manifest.shareImage
  if (!share) return
  const {publishedPath,sha256,width,height}=share
  if (!/^[a-f0-9]{64}$/.test(sha256) || publishedPath !== 'images/share-preview/wedding-'+sha256.slice(0,12)+'.jpg') throw new Error('Invalid versioned share image path')
  const bytes=await read('public/'+publishedPath)
  if (createHash('sha256').update(bytes).digest('hex') !== sha256) throw new Error('Share image bytes do not match manifest')
  const info=await sharp(bytes).metadata()
  if (info.width!==width || info.height!==height) throw new Error('Share image dimensions do not match manifest')
  for(const variant of ['main','a','b']) {
    const file='public/images/share/wedding-'+variant+'.jpg'
    if (!bytes.equals(await read(file)) || manifest.assets[file]!==sha256) throw new Error('Share derivative mismatch: '+file)
  }
  for(const page of sharePages) {
    const html=(await read(page)).toString()
    for(const property of ['og:image','og:image:secure_url','twitter:image']) {
      if(!html.includes(property+'" content="__WEDDING_SITE_URL__'+publishedPath+'"')) throw new Error('Stale share URL: '+page+' '+property)
    }
    for(const [property,value] of [['width',width],['height',height]]) {
      if(!html.includes('og:image:'+property+'" content="'+value+'"')) throw new Error('Stale share dimensions: '+page)
    }
  }
  const script=(await read('src/invitationShare.ts')).toString()
  if(!script.includes('imageUrl: site + '+JSON.stringify(publishedPath)) || !script.includes('imageWidth: '+width+', imageHeight: '+height)) throw new Error('Stale Kakao share image')
}
