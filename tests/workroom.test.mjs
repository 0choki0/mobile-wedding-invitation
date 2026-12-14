import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import { setTimeout as delay } from 'node:timers/promises'
import { safeFile, project } from '../workroom/project.mjs'
const base=process.env.WORKROOM_TEST_URL||'http://127.0.0.1:4310'
const access=(await fs.readFile(new URL('../.workroom/access.txt',import.meta.url),'utf8')).trim().split(/\r?\n/).map(x=>x.split(': ')[1])
async function login(password){const r=await fetch(base+'/api/login',{method:'POST',headers:{'x-workroom-request':'1','Content-Type':'application/json'},body:JSON.stringify({password})});assert.equal(r.status,200);assert.match(r.headers.get('set-cookie'),/HttpOnly/);return r.headers.get('set-cookie').split(';')[0]}
const owner=await login(access[0]),customer=await login(access[1])
async function api(route,cookie=owner,body){
 const r=await fetch(base+'/api/'+route,{method:body===undefined?'GET':'POST',headers:{cookie,'x-workroom-request':'1','Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)})
 return {status:r.status,data:await r.json()}
}
async function idle(){for(let i=0;i<180;i++){const {data}=await api('state');if(!data.activeJob)return data;await delay(500)}throw Error('Job did not finish')}
async function job(route,body){await idle();const {status,data}=await api(route,owner,body);assert.equal(status,202,JSON.stringify(data));for(let i=0;i<180;i++){const s=await idle();const found=s.jobs.find(j=>j.id===data.id);if(found){assert.equal(found.status,'success',found.error);return found}await delay(500)}throw Error('Job missing')}
test('authentication, customer permissions and request origin isolation',async()=>{
 assert.equal((await fetch(base+'/api/state')).status,401)
 assert.equal((await api('settings',customer)).status,403)
 const settings=await api('settings')
 assert.equal(settings.status,200);assert.equal('apiKey'in settings.data,false)
 const state=await idle()
 assert.equal(state.role,'owner')
 assert.equal((await api('state',customer)).data.role,'customer')
 assert.equal((await fetch(base+'/api/build',{method:'POST',headers:{cookie:owner,origin:'null','x-workroom-request':'1','Content-Type':'application/json'},body:'{}'})).status,403)
 assert.equal((await fetch(base+'/api/build',{method:'POST',headers:{cookie:owner,'Content-Type':'application/json'},body:'{}'})).status,403)
})
test('project and credential files cannot be accessed through traversal',async()=>{
 for(const name of ['../.env','.git/config','src/../../.workroom/.env','src/./foo.ts','src\\foo.ts','workroom/server.mjs','package.json','src/.env']){
  assert.throws(()=>safeFile(name))
  assert.equal((await api('file?path='+encodeURIComponent(name))).status,400)
 }
 const {data:files}=await api('files')
 assert(files.length>20);assert(files.every(f=>!f.path.startsWith('.')))
 const text=JSON.stringify((await api('state')).data)
 assert(!text.includes('sk-proj-'));assert(!text.includes('ownerHash'));assert(!text.includes('customerHash'))
 const settings=JSON.parse(await fs.readFile(new URL('../.workroom/settings.json',import.meta.url),'utf8'))
 assert.equal('apiKey'in settings,false)
})
test('content saves, creates a preview, and restores a complete checkpoint',async()=>{
 const before=await idle(),id=before.history[0].id
 try{
  const updated=(before.copy.greetingMessage||'')+'\n작업실 저장 검증'
  await job('copy',{greetingMessage:updated})
  const saved=await idle();assert.equal(saved.copy.greetingMessage,updated)
  const html=await fetch(base+saved.preview);assert.equal(html.status,200);assert.match(await html.text(),/<title>/)
  await job('file',{path:'src/WorkroomVerification.ts',content:'export const workroomVerification = true\n'})
  assert.equal((await api('file?path=src/WorkroomVerification.ts')).status,200)
 }finally{await job('restore',{id})}
 assert.equal((await api('state')).data.copy.greetingMessage,before.copy.greetingMessage)
 assert.equal((await api('file?path=src/WorkroomVerification.ts')).status,400)
})
test('invalid uploads fail before modifying files',async()=>{
 const before=await idle()
 const r=await fetch(base+'/api/upload?slot=intro',{method:'POST',headers:{cookie:owner,'x-workroom-request':'1','Content-Type':'application/octet-stream'},body:Buffer.from('not an image')})
 assert.equal(r.status,202)
 const id=(await r.json()).id,s=await idle(),j=s.jobs.find(x=>x.id===id)
 assert.equal(j.status,'error')
 assert.equal((await api('state')).data.history[0].id,before.history[0].id)
})
test('source workspace is separate from the original project',()=>{
 assert(project.endsWith('.workroom'+(process.platform==='win32'?'\\':'/')+'project'))
})

test('photo uploads are converted to both gallery sizes and can be restored',async()=>{
 const before=await idle(),id=before.history[0].id
 try{
  const {default:sharp}=await import('sharp')
  const bytes=await sharp({create:{width:30,height:40,channels:3,background:'#dfd5c8'}}).png().toBuffer()
  const response=await fetch(base+'/api/upload?slot=gallery&galleryId=01',{method:'POST',headers:{cookie:owner,'x-workroom-request':'1','Content-Type':'application/octet-stream'},body:bytes})
  assert.equal(response.status,202)
  const submitted=await response.json(),after=await idle(),task=after.jobs.find(x=>x.id===submitted.id)
  assert.equal(task.status,'success',task.error)
  for(const width of[320,1200]){
   const meta=await sharp(await fs.readFile(project+'/public/images/draft/gallery/01-'+width+'.webp')).metadata()
   assert.equal(meta.width,width)
  }
 }finally{await job('restore',{id})}
})

test('uploaded destination map and directions are connected to the real venue layout',async()=>{
 const before=await idle(),id=before.history[0].id
 try{
  const {default:sharp}=await import('sharp')
  const bytes=await sharp({create:{width:60,height:40,channels:3,background:'#dde8e0'}}).png().toBuffer()
  for(const slot of ['map','directions']){
   const response=await fetch(base+'/api/upload?slot='+slot,{method:'POST',headers:{cookie:owner,'x-workroom-request':'1','Content-Type':'application/octet-stream'},body:bytes})
   assert.equal(response.status,202)
   const submitted=await response.json(),after=await idle(),task=after.jobs.find(x=>x.id===submitted.id)
   assert.equal(task.status,'success',task.error)
  }
  const map=await fs.readFile(project+'/src/DraftMap.tsx','utf8')
  assert(!map.includes("address.includes('000')"))
  const layout=await fs.readFile(project+'/src/DraftStudio.tsx','utf8')
  assert(!layout.includes("{copy.venueAddress.includes('000') && <DraftDirections />}"))
 }finally{await job('restore',{id})}
})
