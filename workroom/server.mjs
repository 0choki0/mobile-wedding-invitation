import http from 'node:http'
import fs from 'node:fs/promises'
import path from 'node:path'
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import { initialize, root, runtime, site, filesList, readCopy, saveCopy, readText, writeText, checkpoint, history, restore, upload, buildProject, deploy } from './project.mjs'
import { runAI } from './ai.mjs'
import { createJobQueue } from './job-queue.mjs'
const port=Number(process.env.WORKROOM_PORT||4310)
await fs.mkdir(runtime,{recursive:true})
const settingsPath=path.join(runtime,'settings.json')
let settings
try{settings=JSON.parse(await fs.readFile(settingsPath,'utf8'))}catch{
  const owner=randomBytes(15).toString('base64url'),customer=randomBytes(12).toString('base64url')
  const salt=randomBytes(16).toString('hex')
  settings={salt,ownerHash:scryptSync(owner,salt,32).toString('hex'),customerHash:scryptSync(customer,salt,32).toString('hex'),baseUrl:'https://api.openai.com/v1',model:'',apiKey:''}
  await fs.writeFile(settingsPath,JSON.stringify(settings,null,2),{mode:0o600})
  await fs.writeFile(path.join(runtime,'access.txt'),'관리자 접속 코드: '+owner+'\n고객 접속 코드: '+customer+'\n',{mode:0o600})
}
const envPath=path.join(runtime,'.env')
try {
  const envText=await fs.readFile(envPath,'utf8')
  const value=envText.split(/\r?\n/).find(line=>line.startsWith('OPENAI_API_KEY='))?.slice(15)
  if(value) settings.apiKey=JSON.parse(value)
} catch(error) { if(error.code!=='ENOENT') throw error }
settings.apiKey=process.env.OPENAI_API_KEY||settings.apiKey||''
await saveSettings()
const sessions=new Map(),attempts=new Map()
const previewId=randomBytes(24).toString('hex')
const previewPath='/preview/'+previewId+'/'
const previewDir=path.join(runtime,'preview')
let previewReady=false,activeJob=null,currentPreviewPath=previewPath
const previewVersions=new Map([[previewPath,previewDir]])
const queue=createJobQueue({sanitize:clean,onActive:job=>{activeJob=job}})
const jobs=queue.jobs
function clean(text){let s=String(text);if(settings.apiKey)s=s.split(settings.apiKey).join('[REDACTED]');return s.replace(/(?:sk-[\w-]{12,}|gh[pousr]_[\w]{16,})/g,'[REDACTED]')}
async function saveSettings(){
  const {apiKey,...publicSettings}=settings
  await fs.writeFile(settingsPath,JSON.stringify(publicSettings,null,2),{mode:0o600})
  await fs.writeFile(envPath,'OPENAI_API_KEY='+JSON.stringify(apiKey||'')+'\n',{mode:0o600})
}
async function startJob(type,action){return queue.add(type,action)}
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.mp3':'audio/mpeg','.woff2':'font/woff2','.woff':'font/woff','.ico':'image/x-icon','.ics':'text/calendar; charset=utf-8'}
function json(res,status,value){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(value))}
async function body(req,limit=600000){
  let size=0;const parts=[]
  for await(const part of req){size+=part.length;if(size>limit)throw new Error('업로드 용량을 초과했습니다.');parts.push(part)}
  return Buffer.concat(parts)
}
async function jsonBody(req){return JSON.parse((await body(req)).toString()||'{}')}
function session(req){
  const token=req.headers.cookie?.split(';').map(s=>s.trim()).find(s=>s.startsWith('workroom_session='))?.slice(17)
  const value=sessions.get(token)
  if(!value||value.expires<Date.now()){if(token)sessions.delete(token);return null}
  return value
}
function verifyPassword(value,hash){if(typeof value!=='string'||value.length>200)return false;return timingSafeEqual(scryptSync(value,settings.salt,32),Buffer.from(hash,'hex'))}
async function serveFile(res,dir,relative,preview=false){
  const target=path.resolve(dir,relative)
  if(target!==dir&&!target.startsWith(dir+path.sep))return json(res,403,{error:'잘못된 경로입니다.'})
  let file=target
  try{
    if((await fs.stat(file)).isDirectory())file=path.join(file,'index.html')
    const real=await fs.realpath(file),base=await fs.realpath(dir)
    if(!real.startsWith(base+path.sep))return json(res,403,{error:'잘못된 경로입니다.'})
    const data=await fs.readFile(file)
    const headers={'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}
    if(preview){headers['Access-Control-Allow-Origin']='*';headers['Content-Security-Policy']="default-src 'self' https: data: blob:; script-src 'self' 'unsafe-inline' https: blob:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'"}
    else{headers['X-Frame-Options']='DENY';headers['Content-Security-Policy']="default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; frame-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'"}
    res.writeHead(200,headers);res.end(data)
  }catch{json(res,404,{error:'파일을 찾을 수 없습니다.'})}
}
await initialize()
const server=http.createServer(async(req,res)=>{
  try{
    const url=new URL(req.url,'http://localhost'),pathname=url.pathname
    if(pathname==='/health')return json(res,200,{ok:true})
    const previewRoute=[...previewVersions].sort(([a],[b])=>b.length-a.length).find(([prefix])=>pathname.startsWith(prefix))
    if(previewRoute)return serveFile(res,previewRoute[1],decodeURIComponent(pathname.slice(previewRoute[0].length)),true)
    if(!pathname.startsWith('/api/'))return serveFile(res,path.join(root,'workroom/ui'),pathname==='/'?'index.html':decodeURIComponent(pathname.slice(1)))
    if(req.method!=='GET'){
      const origin=req.headers.origin
      if(req.headers['x-workroom-request']!=='1'||origin&&(origin==='null'||!/^https?:\/\//.test(origin)||new URL(origin).host!==req.headers.host))return json(res,403,{error:'이 페이지에서 다시 요청해주세요.'})
    }
    if(pathname==='/api/login'&&req.method==='POST'){
      const ip=req.headers['cf-connecting-ip']||req.socket.remoteAddress
      const item=attempts.get(ip)||{count:0,start:Date.now()}
      if(Date.now()-item.start>60000){item.count=0;item.start=Date.now()}
      if(++item.count>10)return json(res,429,{error:'잠시 후 다시 시도해주세요.'})
      attempts.set(ip,item)
      const data=await jsonBody(req)
      const role=verifyPassword(data.password,settings.ownerHash)?'owner':verifyPassword(data.password,settings.customerHash)?'customer':null
      if(!role)return json(res,401,{error:'접속 코드를 확인해주세요.'})
      const token=randomBytes(32).toString('hex')
      sessions.set(token,{role,expires:Date.now()+8*3600000})
      res.setHeader('Set-Cookie','workroom_session='+token+'; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800'+(req.headers['x-forwarded-proto']==='https'?'; Secure':''))
      return json(res,200,{role})
    }
    const user=session(req)
    if(!user)return json(res,401,{error:'접속 코드로 로그인해주세요.'})
    if(pathname==='/api/logout'&&req.method==='POST'){for(const[k,v]of sessions)if(v===user)sessions.delete(k);res.setHeader('Set-Cookie','workroom_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');return json(res,200,{ok:true})}
    if(req.method==='GET'&&pathname==='/api/state')return json(res,200,{role:user.role,site,preview:previewReady?currentPreviewPath:null,aiReady:!!settings.apiKey&&!!settings.model,activeJob,waitingJobs:queue.waiting,jobs:jobs.slice(0,8),history:await history(),copy:await readCopy()})
    if(req.method==='GET'&&pathname==='/api/files')return json(res,200,await filesList())
    if(req.method==='GET'&&pathname==='/api/file')return json(res,200,{content:await readText(url.searchParams.get('path'))})
    if(pathname==='/api/settings'){
      if(user.role!=='owner')return json(res,403,{error:'관리자만 AI 설정을 변경할 수 있습니다.'})
      if(req.method==='GET')return json(res,200,{baseUrl:settings.baseUrl,model:settings.model,hasKey:!!settings.apiKey,preserveIntro:settings.preserveIntro!==false,aiTimeoutMinutes:settings.aiTimeoutMinutes||10,aiRepairAttempts:settings.aiRepairAttempts??3})
      if(req.method==='POST'){
        if(activeJob)throw new Error('AI 작업이 끝난 후 설정해주세요.')
        const data=await jsonBody(req),base=new URL(data.baseUrl)
        if(base.protocol!=='https:'||base.username||base.password||/^(localhost|127\.|10\.|192\.168\.|169\.254\.|0\.|::)/.test(base.hostname)||base.hostname.endsWith('.local'))throw new Error('외부 HTTPS API 주소를 입력해주세요.')
        if(typeof data.model!=='string'||data.model.length>120)throw new Error('모델명을 확인해주세요.')
        settings.baseUrl=base.href.replace(/\/$/,'');settings.model=data.model.trim()
        settings.preserveIntro=data.preserveIntro!==false&&data.preserveIntro!=='false'
        settings.aiTimeoutMinutes=Math.max(5,Math.min(30,Number(data.aiTimeoutMinutes)||10))
        settings.aiRepairAttempts=Math.max(0,Math.min(5,Number(data.aiRepairAttempts??3)))
        if(typeof data.apiKey==='string'&&data.apiKey.trim())settings.apiKey=data.apiKey.trim()
        if(data.clearKey)settings.apiKey=''
        await saveSettings();return json(res,200,{ok:true})
      }
    }
    if(req.method==='POST'&&pathname==='/api/copy'){
      const data=await jsonBody(req)
      return json(res,202,await startJob('내용 저장',async log=>{await saveCopy(data);await checkpoint('Update invitation details');await buildProject(previewDir,previewPath,log);previewReady=true;currentPreviewPath=previewPath;return {preview:previewPath}}))
    }
    if(req.method==='POST'&&pathname==='/api/file'){
      const data=await jsonBody(req)
      return json(res,202,await startJob('파일 저장',async log=>{await writeText(data.path,data.content);await checkpoint('Edit '+data.path);await buildProject(previewDir,previewPath,log);previewReady=true;currentPreviewPath=previewPath;return {preview:previewPath}}))
    }
    if(req.method==='POST'&&pathname==='/api/upload'){
      const bytes=await body(req,25*1024*1024)
      return json(res,202,await startJob('파일 업로드',async log=>{await upload(url.searchParams.get('slot'),bytes,url.searchParams.get('galleryId'));await checkpoint('Replace '+url.searchParams.get('slot')+' asset');await buildProject(previewDir,previewPath,log);previewReady=true;currentPreviewPath=previewPath;return {preview:previewPath}}))
    }
    if(req.method==='POST'&&pathname==='/api/build')return json(res,202,await startJob('미리보기',async log=>{await buildProject(previewDir,previewPath,log);previewReady=true;currentPreviewPath=previewPath;return {preview:previewPath}}))
    if(req.method==='POST'&&pathname==='/api/restore'){
      const data=await jsonBody(req)
      return json(res,202,await startJob('이전 버전 복원',async log=>{await restore(data.id);await buildProject(previewDir,previewPath,log);previewReady=true;currentPreviewPath=previewPath;return {preview:previewPath}}))
    }
    if(req.method==='POST'&&pathname==='/api/ai'){
      const data=await jsonBody(req)
      if(!settings.apiKey||!settings.model)return json(res,409,{error:'관리자가 AI 설정에서 API를 연결하면 사용할 수 있습니다.'})
      return json(res,202,await startJob('AI 수정',async log=>{
        const timeout=Math.max(5,Math.min(30,Number(settings.aiTimeoutMinutes)||10))*60000
        const result=await runAI(data.prompt,settings,log,AbortSignal.timeout(timeout),{previewBase:previewPath})
        const {previewDir:validatedDir,previewPath:validatedPath,...publicResult}=result
        previewVersions.set(validatedPath,validatedDir);currentPreviewPath=validatedPath;previewReady=true
        return {...publicResult,preview:validatedPath}
      }))
    }
    if(req.method==='POST'&&pathname==='/api/deploy')return json(res,202,await startJob('공개 배포',async log=>{
      const result=await deploy(log)
      await fs.writeFile(path.join(runtime,'last-deployment.json'),JSON.stringify({...result,date:new Date().toISOString()},null,2))
      return result
    }))
    return json(res,404,{error:'없는 작업입니다.'})
  }catch(error){json(res,400,{error:clean(error.message)})}
})
server.requestTimeout=120000;server.headersTimeout=15000
server.listen(port,'127.0.0.1',()=>console.log('Wedding Workroom http://127.0.0.1:'+port))
await startJob('첫 미리보기',async log=>{await buildProject(previewDir,previewPath,log);previewReady=true;currentPreviewPath=previewPath;return {preview:previewPath}})
