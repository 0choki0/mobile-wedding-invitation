import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import ts from 'typescript'
import { runtime } from '../workroom/project.mjs'
import { createAiTransaction, guardWrite } from '../workroom/ai-transaction.mjs'
import { runAI } from '../workroom/ai.mjs'
import { createJobQueue } from '../workroom/job-queue.mjs'

const model = "import { copyDefaults } from './draftCopy'\nexport type DraftConfig={version:1;intro:{text:string;color:string;x:number};palette:{blue:string};copy:typeof copyDefaults}\nexport const defaults:DraftConfig={version:1,intro:{text:'KEEP',color:'#F4D84F',x:51},palette:{blue:'#274D85'},copy:{...copyDefaults}}\n"
async function fixture(t) {
 const dir=await fs.mkdtemp(path.join(runtime,'test-ai-'))
 await fs.mkdir(path.join(dir,'src'),{recursive:true});await fs.mkdir(path.join(dir,'public'),{recursive:true})
 await fs.writeFile(path.join(dir,'src/draftModel.ts'),model)
 await fs.writeFile(path.join(dir,'src/draftCopy.ts'),"export const copyDefaults={groom:'고객',bride:'원본',ceremonyDate:'2027-03-13'}\n")
 await fs.writeFile(path.join(dir,'src/DraftStudio.tsx'),"export default function DraftStudio(){return 'customer layout'}\n")
 await fs.writeFile(path.join(dir,'src/DraftLettering.tsx'),"export default function DraftLettering(){return 'protected font'}\n")
 await fs.writeFile(path.join(dir,'public/customer.webp'),Buffer.from([0,1,2,3,254,255]))
 t.after(async()=>{assert(dir.startsWith(runtime+path.sep));await fs.rm(dir,{recursive:true,force:true})})
 return dir
}
async function build(out,base,log,workspace) {
 const sources=['src/draftModel.ts','src/draftCopy.ts','src/DraftStudio.tsx','src/DraftLettering.tsx'].map(name=>path.join(workspace,name))
 const program=ts.createProgram(sources,{noEmit:true,skipLibCheck:true,target:ts.ScriptTarget.ES2023,module:ts.ModuleKind.ESNext,jsx:ts.JsxEmit.ReactJSX})
 const errors=ts.getPreEmitDiagnostics(program).filter(item=>item.file&&path.resolve(item.file.fileName).startsWith(workspace+path.sep)&&item.category===ts.DiagnosticCategory.Error)
 if(errors.length)throw Error(errors.map(item=>'TS'+item.code+' '+ts.flattenDiagnosticMessageText(item.messageText,' ')).join('\n'))
 await fs.mkdir(out,{recursive:true});await fs.writeFile(path.join(out,'index.html'),'<p>Validated</p>')
}
async function txFor(t,workspace,extra={}) {
 const tx=await createAiTransaction({workspace,build,commit:async()=>{},...extra})
 t.after(async()=>{await tx.dispose();assert(tx.output.startsWith(runtime+path.sep));await fs.rm(tx.output,{recursive:true,force:true})})
 return tx
}
test('prevents blank files, missing exports, unread rewrites and leaked keys',async t=>{
 assert.throws(()=>guardWrite('src/App.tsx','export default function App(){}',''),/비울/)
 assert.throws(()=>guardWrite('src/App.tsx','export default function App(){}','export const changed=true'),/default export/)
 assert.throws(()=>guardWrite('src/key.ts','export const x=1',"export const key='sk-proj-"+'x'.repeat(40)+"'"),/인증 키/)
 const dir=await fixture(t),tx=await txFor(t,dir)
 await assert.rejects(tx.write('src/draftModel.ts',model),/먼저/)
 await tx.read('src/DraftStudio.tsx');await assert.rejects(tx.write('src/DraftStudio.tsx',''),/비울/)
 assert.equal(await fs.readFile(path.join(dir,'src/DraftStudio.tsx'),'utf8'),"export default function DraftStudio(){return 'customer layout'}\n")
})
test('checks required version and protects intro lettering without changing customer files',async t=>{
 const dir=await fixture(t),tx=await txFor(t,dir)
 await tx.read('src/draftModel.ts')
 await tx.replace('src/draftModel.ts','={version:1,','={')
 assert.match((await tx.check()).diagnostics,/version: 1/)
 await tx.replace('src/draftModel.ts','={intro:','={version:1,intro:')
 await tx.replace('src/draftModel.ts',"color:'#F4D84F'","color:'#FFFFFF'")
 assert.match((await tx.check()).diagnostics,/레터링/)
 await assert.rejects(tx.promote('bad'),/통과하지/)
 assert.equal(await fs.readFile(path.join(dir,'src/draftModel.ts'),'utf8'),model)
 await tx.read('src/DraftLettering.tsx')
 await assert.rejects(tx.replace('src/DraftLettering.tsx','protected font','different font'),/폰트/)
})
test('applies only validated candidates and keeps customer binary assets intact',async t=>{
 const dir=await fixture(t);let commits=0
 const tx=await txFor(t,dir,{commit:async()=>{commits++}})
 await tx.read('src/draftModel.ts');await tx.replace('src/draftModel.ts',"blue:'#274D85'","blue:'#3D3028'")
 assert.equal(await fs.readFile(path.join(dir,'src/draftModel.ts'),'utf8'),model)
 assert.equal((await tx.check()).ok,true)
 const result=await tx.promote('good')
 assert.equal(commits,1);assert.equal(result.files.length,1)
 assert.match(await fs.readFile(path.join(dir,'src/draftModel.ts'),'utf8'),/#3D3028/)
 assert.deepEqual(await fs.readFile(path.join(dir,'public/customer.webp')),Buffer.from([0,1,2,3,254,255]))
})
test('commit failures roll back files and preserve the existing source',async t=>{
 const dir=await fixture(t),tx=await txFor(t,dir,{commit:async()=>{throw Error('commit unavailable')}})
 await tx.read('src/draftModel.ts');await tx.replace('src/draftModel.ts',"blue:'#274D85'","blue:'#3D3028'")
 assert.equal((await tx.check()).ok,true)
 await assert.rejects(tx.promote('good'),/commit unavailable/)
 assert.equal(await fs.readFile(path.join(dir,'src/draftModel.ts'),'utf8'),model)
})
test('does not overwrite edits made outside the job while validation runs',async t=>{
 const dir=await fixture(t),tx=await txFor(t,dir)
 await tx.read('src/draftModel.ts');await tx.replace('src/draftModel.ts',"blue:'#274D85'","blue:'#3D3028'")
 assert.equal((await tx.check()).ok,true)
 await fs.writeFile(path.join(dir,'src/draftCopy.ts'),"export const copyDefaults={groom:'NEW CUSTOMER EDIT'}\n")
 await assert.rejects(tx.promote('conflict'),/다른 곳/)
 assert.equal(await fs.readFile(path.join(dir,'src/draftModel.ts'),'utf8'),model)
 assert.match(await fs.readFile(path.join(dir,'src/draftCopy.ts'),'utf8'),/NEW CUSTOMER EDIT/)
})
function reply(calls,content='') {
 return {ok:true,json:async()=>({choices:[{message:{role:'assistant',content,tool_calls:calls?.map((call,i)=>({id:'call-'+i,type:'function',function:{name:call[0],arguments:JSON.stringify(call[1])}}))}}]})}
}
test('AI receives actual TypeScript errors and repairs them before any source promotion',async t=>{
 const dir=await fixture(t);let turn=0,commits=0,sawDiagnostics=false
 const request=async(_url,options)=>{
  assert.equal(await fs.readFile(path.join(dir,'src/draftModel.ts'),'utf8'),model)
  const payload=JSON.parse(options.body)
  if(turn===3)sawDiagnostics=payload.messages.some(message=>typeof message.content==='string'&&message.content.includes('TS2322'))
  const replies=[
   reply([['read_file',{path:'src/draftModel.ts'}]]),
   reply([['replace_in_file',{path:'src/draftModel.ts',old_text:"blue:'#274D85'",new_text:'blue:42'}]]),
   reply(null,'수정했습니다.'),
   reply([['replace_in_file',{path:'src/draftModel.ts',old_text:'blue:42',new_text:"blue:'#3D3028'"}]]),
   reply(null,'검사를 통과했습니다.')
  ]
  return replies[turn++]
 }
 const result=await runAI('본문 색상만 바꿔줘',{baseUrl:'https://mock.invalid/v1',model:'mock',apiKey:'unit-test',aiRepairAttempts:2},()=>{},undefined,{workspace:dir,build,commit:async()=>{commits++},request})
 t.after(()=>{assert(path.resolve(result.previewDir).startsWith(runtime+path.sep));return fs.rm(result.previewDir,{recursive:true,force:true})})
 assert(sawDiagnostics);assert.equal(result.autoRepairs,1);assert.equal(commits,1)
 assert.match(await fs.readFile(path.join(dir,'src/draftModel.ts'),'utf8'),/#3D3028/)
})
test('exhausted repair attempts leave the original source unchanged and make no commit',async t=>{
 const dir=await fixture(t);let turn=0,commits=0
 const request=async()=>{
  const responses=[reply([['read_file',{path:'src/draftModel.ts'}]]),reply([['replace_in_file',{path:'src/draftModel.ts',old_text:"blue:'#274D85'",new_text:'blue:42'}]])]
  return responses[turn++]||reply(null,'완료')
 }
 await assert.rejects(runAI('색상 변경',{baseUrl:'https://mock.invalid/v1',model:'mock',apiKey:'unit-test',aiRepairAttempts:1},()=>{},undefined,{workspace:dir,build,commit:async()=>{commits++},request}),/기존 내용을 유지/)
 assert.equal(commits,0);assert.equal(await fs.readFile(path.join(dir,'src/draftModel.ts'),'utf8'),model)
})
test('aborted requests cannot apply candidate changes',async t=>{
 const dir=await fixture(t),controller=new AbortController();let turn=0
 const request=async()=>{
  if(turn++===0)return reply([['read_file',{path:'src/draftModel.ts'}]])
  controller.abort()
  return reply([['replace_in_file',{path:'src/draftModel.ts',old_text:"blue:'#274D85'",new_text:"blue:'#3D3028'"}]])
 }
 await assert.rejects(runAI('수정',{baseUrl:'https://mock.invalid/v1',model:'mock',apiKey:'unit-test'},()=>{},controller.signal,{workspace:dir,build,commit:async()=>{},request}),/기존 내용은 그대로/)
 assert.equal(await fs.readFile(path.join(dir,'src/draftModel.ts'),'utf8'),model)
})
test('queues concurrent work sequentially and continues after a failed job',async()=>{
 const events=[];let release
 const gate=new Promise(resolve=>{release=resolve})
 const queue=createJobQueue()
 const first=queue.add('first',async()=>{events.push('first-start');await gate;events.push('first-end')})
 const second=queue.add('second',async()=>{events.push('second');throw Error('expected failure')})
 const third=queue.add('third',async()=>{events.push('third');return 'done'})
 assert.equal(first.status,'running');assert.equal(second.status,'queued');assert.equal(queue.waiting,2)
 await new Promise(resolve=>setImmediate(resolve));assert.deepEqual(events,['first-start'])
 release()
 for(let i=0;i<20&&third.status!=='success';i++)await new Promise(resolve=>setImmediate(resolve))
 assert.deepEqual(events,['first-start','first-end','second','third'])
 assert.equal(second.status,'error');assert.equal(third.status,'success');assert.equal(queue.waiting,0)
})

test('explicit content preservation blocks accidental changes to names and wording',async t=>{
 const dir=await fixture(t),tx=await txFor(t,dir,{preserveCopy:true})
 await tx.read('src/draftCopy.ts')
 await tx.replace('src/draftCopy.ts',"groom:'고객'","groom:'WRONG'")
 assert.match((await tx.check()).diagnostics,/콘텐츠 유지/)
 assert.match(await fs.readFile(path.join(dir,'src/draftCopy.ts'),'utf8'),/groom:'고객'/)
})
test('transient AI connection failures retry without touching source files',async t=>{
 const dir=await fixture(t);let count=0
 const request=async()=>{if(++count===1)throw new TypeError('temporary network failure');return reply(null,'변경할 필요가 없습니다.')}
 const result=await runAI('상태만 확인해줘',{baseUrl:'https://mock.invalid/v1',model:'mock',apiKey:'unit-test'},()=>{},undefined,{workspace:dir,build,commit:async()=>{},request})
 t.after(()=>{assert(path.resolve(result.previewDir).startsWith(runtime+path.sep));return fs.rm(result.previewDir,{recursive:true,force:true})})
 assert.equal(count,2)
 assert.equal(await fs.readFile(path.join(dir,'src/draftModel.ts'),'utf8'),model)
})

test('a cancelled validation process terminates instead of blocking queued work',async t=>{
 const dir=await fixture(t)
 const {command}=await import('../workroom/project.mjs')
 await assert.rejects(command(process.execPath,['-e','setTimeout(()=>{},60000)'],dir,()=>{},{signal:AbortSignal.timeout(30)}),error=>error.name==='TimeoutError')
})
