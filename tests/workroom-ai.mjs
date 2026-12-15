import fs from 'node:fs/promises'
import assert from 'node:assert/strict'
import {setTimeout as delay} from 'node:timers/promises'
const base='http://127.0.0.1:4310'
const password=(await fs.readFile(new URL('../.workroom/access.txt',import.meta.url),'utf8')).split(/\r?\n/)[0].split(': ')[1]
const login=await fetch(base+'/api/login',{method:'POST',headers:{'x-workroom-request':'1','Content-Type':'application/json'},body:JSON.stringify({password})})
const headers={cookie:login.headers.get('set-cookie').split(';')[0],'x-workroom-request':'1','Content-Type':'application/json'}
async function state(){return(await fetch(base+'/api/state',{headers})).json()}
async function wait(id){for(let i=0;i<360;i++){const s=await state(),j=s.jobs.find(x=>x.id===id);if(j&&!['queued','running'].includes(j.status))return j;if(i%10===0)console.log('Waiting for',j?.type||'queued job');await delay(2000)}throw Error('Timed out')}
const before=await state()
if(before.activeJob)throw Error('Another task is running')
const baseline=before.history[0].id
try{
 const response=await fetch(base+'/api/ai',{method:'POST',headers,body:JSON.stringify({prompt:"src/draftCopy.ts를 먼저 읽고 footerNote 값만 'OUR WEDDING INVITATION · TEST'로 바꿔줘. 다른 항목과 파일은 수정하지 마."})})
 const submitted=await response.json();assert.equal(response.status,202,submitted.error)
 const job=await wait(submitted.id)
 assert.equal(job.status,'success',job.error)
 assert(job.result.files.includes('src/draftCopy.ts'))
 const applied=await state()
 assert.equal(applied.copy.footerNote,'OUR WEDDING INVITATION · TEST')
 assert(applied.preview.includes('/revisions/'))
 const preview=await fetch(base+applied.preview)
 assert.equal(preview.status,200)
 const html=await preview.text()
 const script=html.match(/<script[^>]+src="([^"]+)"/)
 assert(script)
 assert.equal((await fetch(base+script[1])).status,200)
 assert(!JSON.stringify(applied).includes('ai-builds'))
 console.log('Actual AI tool call, file edit and preview build passed.')
}finally{
 const response=await fetch(base+'/api/restore',{method:'POST',headers,body:JSON.stringify({id:baseline})})
 const submitted=await response.json()
 if(response.status===202){const restored=await wait(submitted.id);assert.equal(restored.status,'success',restored.error);console.log('AI test changes restored before publication.')}
}
