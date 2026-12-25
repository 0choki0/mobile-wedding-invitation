import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { setShareImage } from './share-image.mjs'
const source=process.argv[2]
if(!source)throw new Error('Provide the share image path')
const project=path.resolve(import.meta.dirname,'..')
const result=await setShareImage(project,await readFile(source),{preserve:process.argv.includes('--preserve')})
console.log('Canonical page URLs preserved; share image: '+result.publishedPath)
