import fs from 'node:fs/promises'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import ts from 'typescript'
import sharp from 'sharp'
import { build } from 'vite'
import react from '@vitejs/plugin-react'

export const root = path.resolve(import.meta.dirname, '..')
export const runtime = path.join(root, '.workroom')
export const project = path.join(runtime, 'project')
export const repository = '0choki0/mobile-wedding-invitation'
export const remote = 'https://github.com/' + repository + '.git'
export const site = 'https://0choki0.github.io/mobile-wedding-invitation/'
const editable = /^(src\/|public\/|docs\/|(?:invitation-a|invitation-b|design-lab|draft)\/index\.html$|index\.html$)/
const allowedText = /\.(tsx?|jsx?|json|css|html|md|txt|svg|mjs)$/
export function safeFile(name, textOnly = true, workspace = project) {
  if (typeof name !== 'string' || name.includes('\\') || name.includes('\0') || name.split('/').some(p => p === '..' || p === '.' || p.startsWith('.')) || !editable.test(name) || (textOnly && !allowedText.test(name))) throw new Error('이 작업실의 편집 가능한 파일 경로가 아닙니다.')
  const result = path.resolve(workspace, name)
  if (!result.startsWith(workspace + path.sep)) throw new Error('작업 폴더 밖에 접근할 수 없습니다.')
  return result
}
export async function ensureNoSymlink(file, workspace = project) {
  let current = file
  while (current !== workspace) {
    try { if ((await fs.lstat(current)).isSymbolicLink()) throw new Error('심볼릭 링크는 사용할 수 없습니다.') } catch (e) { if (e.code !== 'ENOENT') throw e }
    current = path.dirname(current)
    if (!current.startsWith(workspace + path.sep) && current !== workspace) throw new Error('잘못된 경로입니다.')
  }
}
export async function command(exe, args, cwd = project, log = () => {}, options = {}) {
  return await new Promise((resolve, reject) => {
    if (options.signal?.aborted) { reject(options.signal.reason); return }
    const child = spawn(exe, args, { cwd, windowsHide: true, shell: false, env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'Never' }, stdio: ['ignore', 'pipe', 'pipe'] })
    let output = ''
    const timer = setTimeout(() => { child.kill(); reject(new Error('작업 제한 시간을 초과했습니다.')) }, 240000)
    const abort = () => { child.kill(); clearTimeout(timer); reject(options.signal.reason) }
    options.signal?.addEventListener('abort', abort, { once: true })
    const cleanup = () => { clearTimeout(timer); options.signal?.removeEventListener('abort', abort) }
    const receive = chunk => { const s = chunk.toString(); output = (output + s).slice(-30000); log(s) }
    child.stdout.on('data', receive); child.stderr.on('data', receive)
    child.on('error', error => { cleanup(); reject(error) })
    child.on('close', code => { cleanup(); if(code===0)resolve(output.trim());else reject(new Error(output.slice(-6000)||'명령 실행 실패')) })
  })
}
export const git = (args, log) => command('git', args, project, log)
export async function initialize() {
  await fs.mkdir(runtime, { recursive: true })
  try { await fs.access(path.join(project, '.git')) } catch {
    await command('git', ['clone', '--no-hardlinks', root, project], root)
    await git(['remote', 'set-url', 'origin', remote])
    await git(['config', 'user.email', 'wlgh0324@gmail.com'])
    await git(['config', 'user.name', 'Wedding Workroom'])
  }
}
export async function filesList(workspace = project) {
  const result = []
  async function walk(dir, prefix = '') {
    for (const item of await fs.readdir(dir, { withFileTypes: true })) {
      const name = prefix + item.name
      if (item.isSymbolicLink() || item.name.startsWith('.')) continue
      if (item.isDirectory() && /^(src|public|docs|invitation-a|invitation-b|design-lab|draft)(\/|$)/.test(name)) await walk(path.join(dir, item.name), name + '/')
      else if (item.isFile() && editable.test(name)) { const stat = await fs.stat(path.join(dir,item.name)); result.push({ path:name, size:stat.size, text:allowedText.test(name) }) }
    }
  }
  await walk(workspace)
  return result.sort((a,b)=>a.path.localeCompare(b.path))
}
export async function readText(name, workspace = project) {
  const file = safeFile(name, true, workspace)
  await ensureNoSymlink(file, workspace)
  if ((await fs.stat(file)).size > 500000) throw new Error('이 파일은 편집기에 표시하기에 너무 큽니다.')
  return fs.readFile(file, 'utf8')
}
export async function writeText(name, text, workspace = project) {
  if (typeof text !== 'string' || Buffer.byteLength(text) > 500000) throw new Error('파일은 500KB 이하여야 합니다.')
  const file = safeFile(name, true, workspace)
  await ensureNoSymlink(file, workspace)
  await fs.mkdir(path.dirname(file), { recursive: true })
  await fs.writeFile(file, text)
}
function copyNode(source) {
  let object
  function visit(node) {
    if (ts.isVariableDeclaration(node) && node.name.getText(source) === 'copyDefaults' && node.initializer && ts.isObjectLiteralExpression(node.initializer)) object = node.initializer
    ts.forEachChild(node, visit)
  }
  visit(source)
  if (!object) throw new Error('기본 청첩장 정보(copyDefaults)를 찾을 수 없습니다.')
  return object
}
export async function readCopy(workspace = project) {
  const text = await readText('src/draftCopy.ts', workspace)
  const source = ts.createSourceFile('draftCopy.ts', text, ts.ScriptTarget.Latest, true)
  const result = {}
  for (const prop of copyNode(source).properties) {
    if (ts.isPropertyAssignment(prop) && ts.isStringLiteralLike(prop.initializer)) result[prop.name.getText(source).replace(/^['"]|['"]$/g,'')] = prop.initializer.text
  }
  return result
}
export async function saveCopy(values) {
  const text = await readText('src/draftCopy.ts')
  const source = ts.createSourceFile('draftCopy.ts', text, ts.ScriptTarget.Latest, true)
  const edits = []
  for (const prop of copyNode(source).properties) {
    if (!ts.isPropertyAssignment(prop) || !ts.isStringLiteralLike(prop.initializer)) continue
    const key = prop.name.getText(source).replace(/^['"]|['"]$/g,'')
    if (!(key in values)) continue
    if (typeof values[key] !== 'string' || values[key].length > 4000) throw new Error('입력 내용이 너무 깁니다.')
    edits.push({start:prop.initializer.getStart(source),end:prop.initializer.end,value:JSON.stringify(values[key])})
  }
  let next = text
  for (const edit of edits.sort((a,b)=>b.start-a.start)) next = next.slice(0,edit.start) + edit.value + next.slice(edit.end)
  await writeText('src/draftCopy.ts', next)
}
export async function checkpoint(message) {
  await git(['add', '--', 'src', 'public', 'docs', 'index.html', 'invitation-a', 'invitation-b', 'draft', 'design-lab'])
  if (await git(['diff','--cached','--name-only'])) await git(['commit','-m',message.slice(0,160)])
  return git(['rev-parse','HEAD'])
}
export async function history() {
  const output = await git(['log','-100','--format=%H%x09%s%x09%cI'])
  let items=output.split('\n').filter(Boolean).map(line=> {const [id,message,date]=line.split('\t');return {id,message,date}})
  try {
    const hidden = new Set(JSON.parse(await fs.readFile(path.join(runtime,'hidden-versions.json'),'utf8')).map(item=>item.id))
    items=items.filter(item=>!hidden.has(item.id))
  } catch(error) { if(error.code!=='ENOENT')throw error }
  try{const initial=JSON.parse(await fs.readFile(path.join(runtime,'initial-version.json'),'utf8'));const index=items.findIndex(item=>item.id===initial.id);if(index>=0){items=items.slice(0,index+1);items[index].message='초기 청첩장'}}catch(error){if(error.code!=='ENOENT')throw error}
  return items.slice(0,20)
}
export async function restore(id) {
  if (!/^[a-f0-9]{40}$/.test(id) || !(await history()).some(item=>item.id===id)) throw new Error('복원 가능한 버전이 아닙니다.')
  await git(['restore','--source='+id,'--staged','--worktree','--','src','public','docs','index.html','invitation-a','invitation-b','draft','design-lab'])
  await checkpoint('Restore workroom version ' + id.slice(0,7))
}
export async function upload(slot, buffer, galleryId) {
  if (!buffer.length || buffer.length > 25*1024*1024) throw new Error('파일은 25MB 이하여야 합니다.')
  const dir = path.join(project,'public/images/draft')
  if (slot === 'music') {
    if (!(buffer.subarray(0,3).toString()==='ID3' || (buffer[0]===255 && (buffer[1]&224)===224))) throw new Error('MP3 파일을 선택해주세요.')
    await fs.writeFile(path.join(project,'public/audio/carefree-kevin-macleod.mp3'), buffer)
  } else {
    const image = sharp(buffer, { limitInputPixels: 50000000, animated:false }).rotate()
    const meta = await image.metadata()
    if (!['jpeg','png','webp','heif','avif'].includes(meta.format)) throw new Error('JPG·PNG·WEBP 이미지가 필요합니다.')
    if (slot==='intro' || slot==='main') {
      for (const width of [800,1400]) await image.clone().resize({width}).webp({quality:84}).toFile(path.join(dir,slot+'-'+width+'.webp'))
      if (slot==='main') for (const variant of ['main','a','b']) await image.clone().resize(1200,630,{fit:'cover',position:'attention'}).jpeg({quality:88}).toFile(path.join(project,'public/images/share/wedding-'+variant+'.jpg'))
    } else if (slot==='gallery') {
      if (!/^(0[1-9]|1[0-9]|2[0-5]|21-[12])$/.test(galleryId)) throw new Error('갤러리 위치를 선택해주세요.')
      for (const width of [320,1200]) await image.clone().resize({width}).webp({quality:82}).toFile(path.join(dir,'gallery',galleryId+'-'+width+'.webp'))
    } else if (slot==='map') { await image.clone().resize({width:1600,withoutEnlargement:true}).png().toFile(path.join(dir,'venue-naver-map.png')); await writeText('src/DraftMap.tsx',"export default function DraftMap({ address, venue = '', transit = '' }: { address: string; venue?: string; transit?: string }) {\n  const url = 'https://map.naver.com/p/search/' + encodeURIComponent(venue + ' ' + address)\n  return <div className=\"draft-location-map\" role=\"region\" aria-label=\"예식장 지도 안내\">\n    <a className=\"draft-naver-map\" href={url} target=\"_blank\" rel=\"noopener noreferrer\" aria-label=\"예식장 지도 크게 보기\"><span className=\"draft-naver-canvas\"><img src={import.meta.env.BASE_URL + 'images/draft/venue-naver-map.png'} loading=\"lazy\" alt={venue + ' 지도'} /></span></a>\n    <a className=\"draft-naver-credit\" href={url} target=\"_blank\" rel=\"noopener noreferrer\"><span className=\"draft-map-source\"><strong>{venue || '예식장 위치'}</strong></span><span>지도 크게 보기 ↗</span></a>\n    {transit && <p className=\"draft-map-error\">{transit}</p>}\n  </div>\n}\n") }
    else if (slot==='directions') { await image.clone().resize({width:1600,withoutEnlargement:true}).webp({quality:88}).toFile(path.join(dir,'venue-directions.webp')); await writeText('src/DraftDirections.tsx',"import { useEffect, useRef, useState } from 'react'\nimport DraftRouteImage from './DraftRouteImage'\nexport default function DraftDirections() {\n  const [open, setOpen] = useState(false)\n  const dialog = useRef<HTMLDialogElement>(null)\n  useEffect(() => {\n    const element = dialog.current\n    if (!element || !open) return\n    element.showModal()\n    return () => element.close()\n  }, [open])\n  return <><button type=\"button\" aria-haspopup=\"dialog\" onClick={() => setOpen(true)}>약도</button>\n    <dialog ref={dialog} className=\"draft-shuttle-modal is-map\" aria-label=\"예식장 약도\" onCancel={() => setOpen(false)} onClose={() => setOpen(false)} onClick={event => { if (event.target === event.currentTarget) setOpen(false) }}>\n      <button type=\"button\" className=\"draft-directions-close\" aria-label=\"안내 모달 닫기\" onClick={() => setOpen(false)}>×</button>\n      {open && <DraftRouteImage />}\n    </dialog></>\n}\n"); const layout=await readText('src/DraftStudio.tsx'); await writeText('src/DraftStudio.tsx',layout.replace("{copy.venueAddress.includes('000') && <DraftDirections />}",'<DraftDirections />')); const route=await readText('src/DraftRouteImage.tsx'); await writeText('src/DraftRouteImage.tsx',route.replace(/alt="[^"]*"/,'alt="예식장 찾아오는 길 약도"')) }
    else if (slot==='share') for (const variant of ['main','a','b']) await image.clone().resize(1200,630,{fit:'cover'}).jpeg({quality:88}).toFile(path.join(project,'public/images/share/wedding-'+variant+'.jpg'))
    else throw new Error('지원하지 않는 이미지 위치입니다.')
    const manifestPath = path.join(project,'docs/illustration-assets.json')
    const manifest = JSON.parse(await fs.readFile(manifestPath,'utf8'))
    for (const name of Object.keys(manifest.assets)) manifest.assets[name] = createHash('sha256').update(await fs.readFile(safeFile(name,false))).digest('hex')
    await fs.writeFile(manifestPath, JSON.stringify(manifest,null,2)+'\n')
  }
}
const htmlEscape = text => String(text).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
function calendars(copy) {
  const {ceremonyDate:d,ceremonyTime:t,ceremonyEndTime:e}=copy
  if (!/^\d{4}-\d\d-\d\d$/.test(d||'') || !/^\d\d:\d\d$/.test(t||'') || !/^\d\d:\d\d$/.test(e||'')) return null
  const start = new Date(d+'T'+t+':00+09:00'), end = new Date(d+'T'+e+':00+09:00')
  if (!Number.isFinite(+start)||!Number.isFinite(+end)||end<=start) return null
  const stamp=x=>x.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'')
  const escape=x=>String(x||'').replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/;/g,'\\;').replace(/,/g,'\\,')
  const fold=line=>{let n=0,out='';for(const c of line){const bytes=Buffer.byteLength(c);if(n+bytes>75){out+='\r\n ';n=1}out+=c;n+=bytes}return out}
  return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Wedding Workroom//KO','BEGIN:VEVENT','UID:our-wedding@mobile-wedding-invitation','DTSTAMP:'+stamp(new Date()),'DTSTART:'+stamp(start),'DTEND:'+stamp(end),'SUMMARY:'+escape(copy.groom+' ♥ '+copy.bride+' 결혼식'),'LOCATION:'+escape([copy.venueName,copy.venueHall,copy.venueAddress].join(' · ')),'END:VEVENT','END:VCALENDAR',''].map(fold).join('\r\n')
}
export async function buildProject(outDir, base, log=()=>{}, workspace=project, options={}) {
  log('청첩장 파일을 검증하고 미리보기를 생성합니다.\n')
  if(!outDir.startsWith(runtime+path.sep))throw new Error('Invalid build output directory')
  const stagedOut=outDir+'.building'
  await command(process.execPath,[path.join(root,'node_modules/typescript/bin/tsc'),'-p',path.join(workspace,'tsconfig.app.json'),'--noEmit'],workspace,log,options)
  options.signal?.throwIfAborted()
  const copy = await readCopy(workspace)
  const calendar = calendars(copy)
  const nodeModules = path.join(root,'node_modules') + path.sep
  const within = candidate => candidate===workspace || candidate.startsWith(workspace+path.sep) || candidate.startsWith(nodeModules)
  await build({
    configFile:false,envFile:false,root:workspace,base,publicDir:path.join(workspace,'public'),logLevel:'error',
    define:{'import.meta.env.VITE_PUBLIC_SITE_URL':JSON.stringify(site),'import.meta.env.VITE_KAKAO_JS_KEY':JSON.stringify(process.env.VITE_KAKAO_JS_KEY||'')},
    plugins:[react({babel:{babelrc:false,configFile:false}}),{
      name:'workroom-trusted-build',
      enforce:'pre',
      load(id){if(id.startsWith('\0')||!path.isAbsolute(id.split('?')[0]))return null;if(!within(path.resolve(id.split('?')[0])))throw new Error('작업 공간 밖의 파일은 빌드할 수 없습니다.');return null},
      transformIndexHtml(html) {
        const title=htmlEscape(copy.groom+' ♥ '+copy.bride+' 결혼합니다')
        const description=htmlEscape([copy.ceremonyDate||'예식일 미정',copy.ceremonyTime||'시간 미정',copy.venueName,copy.venueHall].filter(Boolean).join(' · '))
        return html.replaceAll('__WEDDING_SITE_URL__',site).replace(/<title>[\s\S]*?<\/title>/,'<title>'+title+'</title>').replace(/(<meta\s+(?:property|name)="(?:og:title|twitter:title)"\s+content=")[^"]*/g,'$1'+title).replace(/(<meta\s+(?:property|name)="(?:description|og:description)"\s+content=")[^"]*/g,'$1'+description)
      },
      generateBundle(){if(calendar)for(const name of ['wedding','wedding-main','wedding-a','wedding-b'])this.emitFile({type:'asset',fileName:'calendar/'+name+'.ics',source:calendar})}
    }],
    css:{postcss:{plugins:[]}},
    build:{outDir:stagedOut,emptyOutDir:true,rollupOptions:{input:Object.fromEntries(['index.html','invitation-a/index.html','invitation-b/index.html','draft/index.html','design-lab/index.html'].map((name,index)=>['page'+index,path.join(workspace,name)]))}}
  })
  options.signal?.throwIfAborted()
  await fs.rm(outDir,{recursive:true,force:true})
  await fs.cp(stagedOut,outDir,{recursive:true})
  await fs.rm(stagedOut,{recursive:true,force:true})
  log('빌드 완료\n')
}
export async function deploy(log) {
  const output = path.join(runtime,'publish')
  await buildProject(output,'/mobile-wedding-invitation/',log)
  // Publishing source is static assets only. Customer-generated code never runs in GitHub Actions.
  const sourceSha = await checkpoint('Save customer workroom edits')
  await git(['push','origin','HEAD:refs/heads/workroom-source'],log)
  const publishRepo = path.join(runtime,'publisher')
  await fs.mkdir(publishRepo,{recursive:true})
  try {await fs.access(path.join(publishRepo,'.git'))}catch {
    await command('git',['init','-b','gh-pages'],publishRepo,log)
    await command('git',['remote','add','origin',remote],publishRepo,log)
    await command('git',['config','user.email','wlgh0324@gmail.com'],publishRepo)
    await command('git',['config','user.name','Wedding Workroom'],publishRepo)
  }
  const remoteBranch = await command('git',['ls-remote','origin','refs/heads/gh-pages'],publishRepo)
  if(remoteBranch) {
    await command('git',['fetch','origin','gh-pages'],publishRepo,log)
    const local = await command('git',['rev-parse','--verify','HEAD'],publishRepo).catch(()=>'')
    if(!local) await command('git',['checkout','-B','gh-pages','FETCH_HEAD'],publishRepo,log)
    else if(!remoteBranch.startsWith(local)) throw new Error('배포 브랜치가 외부에서 변경되었습니다. 관리자 확인이 필요합니다.')
  }
  const previous = await command('git',['ls-files','-z'],publishRepo)
  for(const name of previous.split('\0').filter(Boolean)) {
    const target=path.resolve(publishRepo,name)
    if(!target.startsWith(publishRepo+path.sep)||name.startsWith('.git/'))throw new Error('잘못된 배포 경로')
    await fs.rm(target,{force:true})
  }
  await fs.cp(output,publishRepo,{recursive:true,filter:source=>path.basename(source)!=='.git'})
  await fs.writeFile(path.join(publishRepo,'.nojekyll'),'')
  await command('git',['add','-A'],publishRepo)
  const changes=await command('git',['diff','--cached','--name-only'],publishRepo)
  if(changes)await command('git',['commit','-m','Publish wedding invitation '+sourceSha.slice(0,7)],publishRepo,log)
  await command('git',['push','-u','origin','gh-pages'],publishRepo,log)
  log('공개 사이트에 반영 중입니다.\n')
  const cred=await new Promise((resolve,reject)=>{
    const child=spawn('git',['credential','fill'],{cwd:project,windowsHide:true,env:{...process.env,GIT_TERMINAL_PROMPT:'0',GCM_INTERACTIVE:'Never'}})
    let text='';child.stdout.on('data',x=>text+=x);child.stderr.resume();child.stdin.end('protocol=https\nhost=github.com\nusername=0choki0\n\n')
    child.on('close',code=>code===0?resolve(text):reject(new Error('GitHub 인증이 필요합니다.')))
  })
  const token=cred.split(/\r?\n/).find(x=>x.startsWith('password='))?.slice(9)
  if(!token)throw new Error('GitHub 인증이 필요합니다.')
  const headers={Authorization:'Bearer '+token,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28','Content-Type':'application/json'}
  const pagesResponse=await fetch('https://api.github.com/repos/'+repository+'/pages',{method:'PUT',headers,body:JSON.stringify({build_type:'legacy',source:{branch:'gh-pages',path:'/'}})})
  if(!pagesResponse.ok)throw new Error('GitHub Pages 연결 실패: HTTP '+pagesResponse.status)
  const requested=await fetch('https://api.github.com/repos/'+repository+'/pages/builds',{method:'POST',headers})
  if(!requested.ok&&requested.status!==409)throw new Error('GitHub 배포 시작 실패: HTTP '+requested.status)
  for(let attempt=0;attempt<60;attempt++){
    const statusResponse=await fetch('https://api.github.com/repos/'+repository+'/pages/builds/latest',{headers})
    if(statusResponse.ok){
      const status=await statusResponse.json()
      if(status.status==='built'){log('공개 배포 완료\n');return {url:site,sourceSha,branch:'gh-pages',published:true}}
      if(status.status==='errored')throw new Error('GitHub Pages 배포 실패: '+(status.error?.message||'배포 기록을 확인해주세요.'))
    }
    if(attempt%5===0)log('GitHub Pages 공개 반영을 기다리는 중…\n')
    await new Promise(resolve=>setTimeout(resolve,3000))
  }
  throw new Error('GitHub에서 배포를 진행 중입니다. 잠시 후 공개 사이트를 확인해주세요.')
}
