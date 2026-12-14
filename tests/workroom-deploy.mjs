import fs from 'node:fs/promises'
import {setTimeout as delay} from 'node:timers/promises'
const base='http://127.0.0.1:4310'
const password=(await fs.readFile(new URL('../.workroom/access.txt',import.meta.url),'utf8')).split(/\r?\n/)[0].split(': ')[1]
const login=await fetch(base+'/api/login',{method:'POST',headers:{'x-workroom-request':'1','Content-Type':'application/json'},body:JSON.stringify({password})})
if(!login.ok)throw Error('Owner login failed')
const headers={cookie:login.headers.get('set-cookie').split(';')[0],'x-workroom-request':'1','Content-Type':'application/json'}
let current=await(await fetch(base+'/api/state',{headers})).json()
for(let i=0;current.activeJob&&i<60;i++){await delay(1000);current=await(await fetch(base+'/api/state',{headers})).json()}
if(current.activeJob)throw Error('Another task is running')
const response=await fetch(base+'/api/deploy',{method:'POST',headers,body:'{}'})
const submitted=await response.json()
if(response.status!==202)throw Error(submitted.error)
for(let attempt=0;attempt<150;attempt++){
 const state=await(await fetch(base+'/api/state',{headers})).json(),job=state.jobs.find(x=>x.id===submitted.id)
 if(job?.status==='success'){console.log(JSON.stringify(job.result,null,2));break}
 if(job?.status==='error')throw Error(job.error+'\n'+job.log)
 if(attempt%5===0)console.log('Deploying latest invitation; waiting for GitHub Pages…')
 await delay(2000)
 if(attempt===149)throw Error('Deployment did not finish in time')
}
