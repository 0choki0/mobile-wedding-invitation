const app=document.querySelector('#app')
const state={data:null,tab:'content',group:'greeting',files:[],file:'',fileContent:'',dirty:false,prompt:'',latestJob:null,revision:Date.now(),variant:'',settings:null,slot:'intro',galleryId:'01'}
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const groups=[
 ['greeting','이름과 인사말',[['groom','신랑 이름'],['bride','신부 이름'],['coverGroomName','신랑 영문 이름'],['coverBrideName','신부 영문 이름'],['groomParents','신랑 부모님·관계'],['brideParents','신부 부모님·관계'],['scriptureKorean','한글 성경 문구'],['scriptureEnglish','영문 성경 문구'],['greetingMessage','인사말'],['greetingInvite','초대 문구']]],
 ['date','예식 일시와 장소',[['ceremonyDate','예식 날짜','date'],['ceremonyTime','시작 시간','time'],['ceremonyEndTime','종료 시간','time'],['venueName','예식장 이름'],['venueHall','층·홀'],['venueAddress','주소'],['venuePhone','예식장 전화번호'],['transitStop','지하철 안내'],['transport','교통·주차·셔틀 안내']]],
 ['accounts','마음 전하실 곳',[['groomAccountName','신랑측 예금주'],['groomAccountBank','신랑측 은행'],['groomAccountNumber','신랑측 계좌번호'],['groomFamily1Name','신랑측 가족 1 예금주'],['groomFamily1Bank','신랑측 가족 1 은행'],['groomFamily1Number','신랑측 가족 1 계좌번호'],['groomFamily2Name','신랑측 가족 2 예금주'],['groomFamily2Bank','신랑측 가족 2 은행'],['groomFamily2Number','신랑측 가족 2 계좌번호'],['brideAccountName','신부측 예금주'],['brideAccountBank','신부측 은행'],['brideAccountNumber','신부측 계좌번호'],['brideFamily1Name','신부측 가족 1 예금주'],['brideFamily1Bank','신부측 가족 1 은행'],['brideFamily1Number','신부측 가족 1 계좌번호'],['brideFamily2Name','신부측 가족 2 예금주'],['brideFamily2Bank','신부측 가족 2 은행'],['brideFamily2Number','신부측 가족 2 계좌번호']]],
 ['words','표지와 마무리',[['introCaption','첫 화면 문구'],['coverCaption','표지 하단 문구'],['greetingTitle','인사말 제목'],['greetingAccent','강조 문구'],['galleryTitle','갤러리 제목'],['galleryAccent','갤러리 강조 문구'],['galleryMessage','갤러리 소개'],['accountsMessage','계좌 안내'],['footerLabel','감사 문구'],['footerTitle','마지막 제목'],['footerNote','마지막 하단 문구']]]
]
const nav=[['content','✎','내용 편집'],['assets','▧','사진·파일'],['ai','✦','AI 수정'],['files','⌘','코드 편집'],['history','↶','버전 기록'],['settings','⚙','AI 설정']]
async function api(url,options={}){
 const headers={'x-workroom-request':'1',...options.headers}
 if(options.body&&!(options.body instanceof Blob)&&typeof options.body!=='string'){headers['Content-Type']='application/json';options.body=JSON.stringify(options.body)}
 const response=await fetch('/api/'+url,{...options,headers}),data=await response.json()
 if(!response.ok){if(response.status===401&&url!=='login'){state.data=null;render()}throw Error(data.error||'요청에 실패했습니다.')}
 return data
}
function notify(text,error=false){document.querySelector('.notice')?.remove();const el=document.createElement('div');el.className='notice'+(error?' error':'');el.textContent=text;document.body.append(el);setTimeout(()=>el.remove(),6000)}
function jobMarkup(){
 const j=state.data?.activeJob||state.latestJob
 if(!j)return ''
 const waiting=j.status==='queued',busy=waiting||j.status==='running'
 return '<div class="busybar '+(busy?'':j.status)+'">'+(busy?'<span class="spinner"></span>':'')+'<strong>'+esc(j.type)+'</strong> · '+(waiting?'앞선 작업이 끝나면 자동으로 시작합니다.':j.status==='running'?'검사와 자동 보완을 진행 중입니다.':j.status==='success'?'완료되었습니다.':esc(j.error))+(state.data.waitingJobs?' · 대기 '+state.data.waitingJobs+'건':'')+'</div>'
}
async function refresh(full=false){
 try{
  const before=state.data?.activeJob,data=await api('state');state.data=data
  if(before&&!data.activeJob){state.latestJob=data.jobs[0];if(state.latestJob?.status==='success'){state.revision=Date.now();state.dirty=false}full=true}
  if(full||!before&&data.activeJob)render()
  else{const el=document.querySelector('#job-status');if(el)el.innerHTML=jobMarkup();document.querySelectorAll('[data-mutating]').forEach(b=>{if(data.activeJob)b.disabled=true})}
 }catch(e){if(!state.data)render();else notify(e.message,true)}
}
const heading=(label,title,description)=>'<div class="eyebrow">'+label+'</div><h2>'+title+'</h2><p class="lead">'+description+'</p>'
function loginMarkup(){return '<div class="login-page"><section class="login-art"><div class="brand"><b>W.</b> Wedding Workroom<small>A LITTLE SPACE FOR YOUR BIG DAY</small></div><h1>우리의 이야기를,<br>우리다운 모습으로.</h1><p>사진 한 장, 문장 하나부터 시작하세요.<br>미리보고, 다듬고, 준비가 되면 세상에 전합니다.</p></section><main class="login-main"><form class="login-box" id="login"><div class="eyebrow">PRIVATE WORKSPACE</div><h2>청첩장 작업실</h2><p>전달받은 접속 코드를 입력해주세요.<br>작업 내용은 배포하기 전까지 공개되지 않습니다.</p><label for="password">접속 코드</label><input id="password" name="password" type="password" autocomplete="current-password" required placeholder="접속 코드를 입력하세요"><button class="primary" type="submit">작업실 들어가기 →</button><div class="login-foot">초대받은 분만 이용할 수 있는 작업실입니다.<br>접속 코드는 관리자에게 문의해주세요.</div></form></main></div>'}
function contentMarkup(){
 const g=groups.find(x=>x[0]===state.group)||groups[0]
 return heading('INVITATION DETAILS','우리의 소식을 담아요','작은 문구까지 편하게 수정하세요.<br>저장하면 오른쪽 미리보기에 반영됩니다.')+'<div class="chips">'+groups.map(x=>'<button data-group="'+x[0]+'" class="'+(x===g?'selected':'')+'">'+x[1]+'</button>').join('')+'</div><form id="copy-form"><section class="panel"><h3>'+g[1]+'</h3><div class="form-grid">'+g[2].map(([key,label,type])=>{
 const value=state.data.copy[key]??'',long=/Message|Invite|Label|transport|Parents|footer|scripture/.test(key)
 return '<label class="field '+(long?'wide':'')+'">'+label+(type?'<input name="'+key+'" type="'+type+'" value="'+esc(value)+'">':long?'<textarea name="'+key+'" rows="3">'+esc(value)+'</textarea>':'<input name="'+key+'" value="'+esc(value)+'">')+'</label>'
 }).join('')+'</div><div class="save-row"><p>배포 전까지 자유롭게 고칠 수 있어요.</p><button class="primary" data-mutating type="submit">저장하고 미리보기</button></div></section></form>'
}
function assetsMarkup(){
 const slots=[['intro','첫 화면 이미지'],['main','메인 표지 이미지'],['gallery','갤러리 사진'],['share','카카오톡 공유 이미지'],['directions','찾아오는 길 약도'],['music','배경음악 MP3']]
 const ids=Array.from({length:25},(_,i)=>String(i+1).padStart(2,'0')).flatMap(x=>x==='21'?[x,'21-1','21-2']:x)
 const card=(slot,file,label,id='')=>'<button type="button" class="asset-card" data-asset-slot="'+slot+'" data-gallery-id="'+id+'" aria-label="'+label+' 교체" aria-pressed="'+(state.slot===slot&&(slot!=='gallery'||state.galleryId===id))+'"><img src="'+state.data.preview+'images/draft/'+file+'?v='+state.revision+'" alt="'+label+'" loading="lazy" decoding="async"><span class="asset-caption">'+label+'</span></button>'
 return heading('YOUR PHOTOS & FILES','소중한 순간을 올려요','사진 크기는 자동으로 맞춰드립니다.<br>메인 표지를 바꾸면 공유 이미지도 함께 만들어집니다.')+'<form id="upload-form"><section class="panel"><h3>어디에 사용할 파일인가요?</h3><div class="form-grid"><label class="field">사용할 위치<select name="slot" id="asset-slot">'+slots.map(([v,t])=>'<option value="'+v+'" '+(state.slot===v?'selected':'')+'>'+t+'</option>').join('')+'</select></label><label class="field" id="gallery-field">갤러리 위치<select name="galleryId">'+ids.map(id=>'<option '+(state.galleryId===id?'selected':'')+'>'+id+'</option>').join('')+'</select></label></div><p class="hint" id="selected-asset"></p><label class="drop-zone"><span>↥</span><strong>파일을 선택해주세요</strong><small>JPG · PNG · WEBP / 최대 25MB<br>음악은 MP3 형식으로 올려주세요.</small><input type="file" name="asset" required accept="image/jpeg,image/png,image/webp,audio/mpeg"></label><div class="save-row"><p>선택한 위치의 기존 파일을 교체합니다.</p><button class="primary" data-mutating>업로드하고 미리보기</button></div></section></form>'+(state.data.preview?'<section class="asset-section" aria-labelledby="cover-assets-heading"><h3 id="cover-assets-heading">표지 이미지</h3><div class="asset-list">'+card('intro','intro-800.webp','첫 화면')+card('main','main-800.webp','메인 표지')+'</div></section><section class="asset-section" aria-labelledby="gallery-assets-heading"><h3 id="gallery-assets-heading">갤러리 사진 <span>'+ids.length+'장</span></h3><p class="hint">교체할 사진을 누르면 위의 업로드 위치가 선택됩니다.</p><div class="asset-list asset-gallery">'+ids.map(id=>card('gallery','gallery/'+id+'-320.webp','갤러리 '+id,id)).join('')+'</div></section>':'')
}
const suggestions=['색상을 차분한 베이지 톤으로 바꿔줘','인사말을 조금 더 다정하게 다듬어줘','모바일에서 글씨가 더 잘 읽히게 해줘']
function aiMarkup(){
 const latest=state.data.jobs.find(j=>j.type==='AI 수정'&&j.result?.answer)
 return heading('CREATE WITH AI','원하는 모습을 말해주세요','문구부터 색상, 레이아웃까지 자연어로 요청하세요.<br>수정 결과도 배포 전 미리보기로 확인할 수 있습니다.')+(!state.data.aiReady?'<div class="busybar">관리자가 API를 연결하면 AI 수정을 사용할 수 있어요.</div>':'')+'<form id="ai-form"><section class="panel"><h3>어떻게 바꿔볼까요?</h3><textarea id="prompt" class="prompt" placeholder="전체 배경을 따뜻한 아이보리색으로 바꾸고, 이름을 조금 더 크게 보여줘.">'+esc(state.prompt)+'</textarea><div class="chips">'+suggestions.map((s,i)=>'<button type="button" data-suggestion="'+i+'">'+s+'</button>').join('')+'</div><small class="hint">AI는 청첩장 프로젝트 안에서 수정하며 자동으로 공개 배포하지 않습니다.</small><div class="save-row"><span class="connection"><span class="status-dot"></span>'+(state.data.aiReady?'AI 연결됨':'관리자 연결 대기')+'</span><button class="primary" data-mutating '+(!state.data.aiReady?'disabled':'')+'>✦ AI에게 수정 요청</button></div></section></form>'+(latest?'<section class="panel"><h3>최근 AI 작업 결과</h3><div class="chat-result">'+esc(latest.result.answer)+'</div><small class="hint">'+esc(latest.result.files.join(' · '))+'</small></section>':'')
}
function filesMarkup(){return heading('PROJECT FILES','직접 다듬는 작업 공간','청첩장의 코드와 스타일을 직접 편집할 수 있습니다.<br>저장하면 버전이 남고, 오류는 작업 결과에 표시됩니다.')+'<div class="file-layout"><nav class="file-list" aria-label="프로젝트 파일">'+state.files.filter(f=>f.text&&f.size<500000).map(f=>'<button data-file="'+esc(f.path)+'" class="'+(f.path===state.file?'active':'')+'">'+esc(f.path)+'</button>').join('')+'</nav><div class="code-pane"><header>'+esc(state.file||'왼쪽에서 파일을 선택하세요')+'</header><textarea id="code" aria-label="파일 내용" spellcheck="false" '+(!state.file?'disabled':'')+'>'+esc(state.fileContent)+'</textarea></div></div><div class="file-controls"><input id="new-file" aria-label="새 파일 경로" placeholder="src/MySection.tsx"><button class="secondary" id="create-file">새 파일</button><button class="primary" id="save-file" data-mutating '+(!state.file?'disabled':'')+'>저장</button></div>'}
function historyMarkup(){
 const j=state.data.activeJob||state.latestJob||state.data.jobs[0]
 return heading('VERSION HISTORY','마음 놓고 시도하세요','저장할 때마다 버전이 기록됩니다.<br>복원해도 공개 사이트는 배포 전까지 바뀌지 않습니다.')+'<section class="panel"><h3>저장된 버전</h3><div class="timeline">'+state.data.history.map((v,i)=>'<div class="version"><div><strong>'+esc(v.message)+'</strong><small>'+esc(new Date(v.date).toLocaleString('ko-KR'))+' · '+v.id.slice(0,7)+'</small></div>'+(i===0?'<span class="tag">현재 버전</span>':'<button class="secondary" data-restore="'+v.id+'" data-mutating>복원</button>')+'</div>').join('')+'</div></section>'+(j?'<section class="panel"><h3>작업 기록 · '+esc(j.type)+'</h3><pre class="logs">'+esc(j.log||'기록을 준비 중입니다.')+'</pre></section>':'')
}
function settingsMarkup(){
 const s=state.settings||{}
 return heading('OWNER SETTINGS','AI를 작업실에 연결해요','관리자만 변경할 수 있습니다.<br>API 키는 이 PC 서버에 저장되며 고객에게 전달되지 않습니다.')+'<form id="settings-form"><section class="panel"><h3>OpenAI 호환 API</h3><div class="form-grid"><label class="field wide">API 기본 주소<input name="baseUrl" type="url" required value="'+esc(s.baseUrl||'https://api.openai.com/v1')+'"></label><label class="field wide">모델 ID<input name="model" required value="'+esc(s.model||'')+'" placeholder="제공받은 모델명을 입력하세요"></label><label class="field wide">API 키<input name="apiKey" type="password" autocomplete="off" placeholder="'+(s.hasKey?'키를 바꿀 때만 입력하세요':'API 키를 입력하세요')+'"></label><label class="field">AI 작업 시간 (분)<input name="aiTimeoutMinutes" type="number" min="5" max="30" value="'+esc(s.aiTimeoutMinutes||10)+'"></label><label class="field">자동 보완 횟수<input name="aiRepairAttempts" type="number" min="0" max="5" value="'+esc(s.aiRepairAttempts??3)+'"></label><label class="field wide">첫 화면 레터링<select name="preserveIntro"><option value="true" '+(s.preserveIntro!==false?'selected':'')+'>현재 레터링 유지</option><option value="false" '+(s.preserveIntro===false?'selected':'')+'>AI 수정 허용</option></select></label></div><small class="hint">OpenAI는 Responses API, 다른 제공사는 도구 호출을 지원하는 Chat Completions API를 사용합니다. Codex 앱 로그인과는 별도 연결입니다.</small><div class="save-row"><span class="connection">'+(s.hasKey?'● 키 저장됨':'연결 전')+'</span><button class="primary" data-mutating>AI 설정 저장</button></div></section></form><section class="panel"><h3>작업실 운영 안내</h3><p class="lead">이 PC와 외부 접속 연결이 실행 중일 때 사용할 수 있습니다. 공개 청첩장은 GitHub Pages에서 별도로 운영됩니다.</p><button class="secondary" id="logout">로그아웃</button></section>'
}
function render(){
 if(!state.data){app.innerHTML=loginMarkup();document.querySelector('#login').onsubmit=async e=>{e.preventDefault();const b=e.target.querySelector('button');b.disabled=true;try{await api('login',{method:'POST',body:{password:new FormData(e.target).get('password')}});await refresh(true)}catch(error){notify(error.message,true);b.disabled=false}};return}
 const page={content:contentMarkup,assets:assetsMarkup,ai:aiMarkup,files:filesMarkup,history:historyMarkup,settings:settingsMarkup}
 const preview=state.data.preview?state.data.preview+state.variant+'?v='+state.revision:null,show=document.querySelector('.shell')?.classList.contains('show-preview')
 app.innerHTML='<div class="shell '+(show?'show-preview':'')+'"><aside class="sidebar"><div class="brand"><b>W.</b> Workroom<small>YOUR WEDDING STUDIO</small></div><nav class="nav">'+nav.filter(([tab])=>tab!=='settings'||state.data.role==='owner').map(([tab,icon,label])=>'<button data-tab="'+tab+'" class="'+(tab===state.tab?'active':'')+'"><span>'+icon+'</span>'+label+'</button>').join('')+'</nav><div class="side-foot"><span class="status-dot"></span>개인 청첩장 작업실<br>작은 수정도, 새로운 시도도.<br><br>'+(state.data.role==='owner'?'관리자로 접속 중':'고객 작업 공간')+'</div></aside><header class="header"><div><h1>우리의 청첩장</h1><small>WEDDING INVITATION · PRIVATE WORKSPACE</small></div><div class="actions"><a href="'+state.data.site+'" target="_blank" rel="noopener">공개 사이트 ↗</a><button class="secondary mobile-preview-toggle" id="toggle-preview">미리보기</button><button class="secondary build-button" id="build" data-mutating>↻ 미리보기</button><button class="primary" id="deploy" data-mutating>배포하기 ↗</button></div></header><main class="editor"><div id="job-status">'+jobMarkup()+'</div>'+(page[state.tab]||contentMarkup)()+'</main><aside class="preview"><div class="preview-toolbar"><strong>모바일 미리보기</strong><div class="view-switch"><select id="variant" aria-label="청첩장 버전"><option value="" '+(!state.variant?'selected':'')+'>기본</option><option value="invitation-a/" '+(state.variant==='invitation-a/'?'selected':'')+'>A 버전</option><option value="invitation-b/" '+(state.variant==='invitation-b/'?'selected':'')+'>B 버전</option></select><button id="reload-preview" aria-label="미리보기 새로고침">↻</button></div></div><div class="phone-area"><div class="phone">'+(preview?'<iframe title="청첩장 모바일 미리보기" sandbox="allow-scripts allow-forms allow-popups" src="'+preview+'"></iframe>':'<div class="preview-empty">첫 미리보기를 준비하고 있습니다.<br>잠시만 기다려주세요.</div>')+'</div></div><div class="preview-note">작업 중인 화면입니다.<br>배포하기 전에는 공개 사이트가 바뀌지 않습니다.</div></aside></div>'
 bind();if(state.data.activeJob)document.querySelectorAll('[data-mutating]').forEach(b=>b.disabled=true)
}
async function run(url,body){try{const j=await api(url,{method:'POST',body});state.latestJob=j;state.data.activeJob=j;render()}catch(e){notify(e.message,true)}}
function confirmDialog(title,message,action){
 const el=document.createElement('div');el.className='dialog-wrap';el.innerHTML='<section class="dialog" role="dialog" aria-modal="true" aria-labelledby="dialog-title"><h3 id="dialog-title">'+esc(title)+'</h3><p>'+esc(message)+'</p><div class="buttons"><button class="secondary" id="dialog-cancel">취소</button><button class="primary" id="dialog-confirm">계속하기</button></div></section>';document.body.append(el)
 el.querySelector('#dialog-cancel').onclick=()=>el.remove();el.querySelector('#dialog-confirm').onclick=()=>{el.remove();action()};el.querySelector('#dialog-cancel').focus()
}
async function selectTab(tab){
 if(state.dirty){confirmDialog('저장하지 않은 내용이 있어요','다른 화면으로 이동하면 입력 중인 내용을 잃을 수 있습니다.',()=>{state.dirty=false;selectTab(tab)});return}
 state.tab=tab
 try{if(tab==='files')state.files=await api('files');if(tab==='settings')state.settings=await api('settings')}catch(e){notify(e.message,true)}
 render()
}
function bind(){
 document.querySelectorAll('[data-tab]').forEach(el=>{el.setAttribute('aria-label',nav.find(item=>item[0]===el.dataset.tab)[2]);el.onclick=()=>selectTab(el.dataset.tab)})
 document.querySelectorAll('[data-group]').forEach(el=>el.onclick=()=>{if(state.dirty)return notify('먼저 입력한 내용을 저장해주세요.');state.group=el.dataset.group;render()})
 const form=document.querySelector('#copy-form')
 if(form){form.oninput=()=>state.dirty=true;form.onsubmit=e=>{e.preventDefault();run('copy',Object.fromEntries(new FormData(e.target)))}}
 document.querySelector('#build').onclick=()=>run('build',{})
 document.querySelector('#deploy').onclick=()=>{if(state.dirty)return notify('먼저 입력한 내용을 저장해주세요.');confirmDialog('청첩장을 공개할까요?','지금 저장된 내용으로 공개 사이트가 바뀝니다. 배포에는 잠시 시간이 걸릴 수 있습니다.',()=>run('deploy',{}))}
 const reload=()=>{state.revision=Date.now();const iframe=document.querySelector('iframe');if(iframe)iframe.src=state.data.preview+state.variant+'?v='+state.revision}
 document.querySelector('#reload-preview').onclick=reload
 document.querySelector('#toggle-preview')?.addEventListener('click',()=>document.querySelector('.shell').classList.toggle('show-preview'))
 document.querySelector('#variant').onchange=e=>{state.variant=e.target.value;reload()}
 if(state.tab==='assets'){
  const select=document.querySelector('#asset-slot'),field=document.querySelector('#gallery-field'),gallery=document.querySelector('select[name=galleryId]')
  const updateSelection=()=>{
   state.slot=select.value;state.galleryId=gallery.value
   field.style.display=state.slot==='gallery'?'flex':'none'
   document.querySelector('#selected-asset').textContent=state.slot==='gallery'?'교체할 사진: 갤러리 '+state.galleryId:'교체할 파일: '+select.selectedOptions[0].textContent
   document.querySelectorAll('[data-asset-slot]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.assetSlot===state.slot&&(state.slot!=='gallery'||button.dataset.galleryId===state.galleryId))))
  }
  select.onchange=updateSelection;gallery.onchange=updateSelection
  document.querySelectorAll('[data-asset-slot]').forEach(button=>button.onclick=()=>{
   select.value=button.dataset.assetSlot
   if(button.dataset.galleryId)gallery.value=button.dataset.galleryId
   updateSelection()
   document.querySelector('#upload-form').scrollIntoView({behavior:'smooth',block:'start'})
  })
  updateSelection()
  document.querySelector('#upload-form').onsubmit=async e=>{e.preventDefault();const d=new FormData(e.target),f=d.get('asset');if(!f.size)return notify('파일을 선택해주세요.',true);if(f.size>25*1024*1024)return notify('25MB 이하 파일을 선택해주세요.',true);try{const j=await api('upload?slot='+d.get('slot')+'&galleryId='+d.get('galleryId'),{method:'POST',body:f});state.latestJob=j;state.data.activeJob=j;render()}catch(error){notify(error.message,true)}}
 }
 if(state.tab==='ai'){
  document.querySelector('#prompt').oninput=e=>state.prompt=e.target.value
  document.querySelectorAll('[data-suggestion]').forEach(el=>el.onclick=()=>{state.prompt=suggestions[Number(el.dataset.suggestion)];document.querySelector('#prompt').value=state.prompt})
  document.querySelector('#ai-form').onsubmit=e=>{e.preventDefault();if(state.prompt.trim())run('ai',{prompt:state.prompt})}
 }
 if(state.tab==='files'){
  document.querySelectorAll('[data-file]').forEach(el=>el.onclick=async()=>{if(state.dirty)return notify('먼저 파일을 저장해주세요.');try{const d=await api('file?path='+encodeURIComponent(el.dataset.file));state.file=el.dataset.file;state.fileContent=d.content;render()}catch(e){notify(e.message,true)}})
  document.querySelector('#code').oninput=e=>{state.fileContent=e.target.value;state.dirty=true}
  document.querySelector('#save-file').onclick=()=>run('file',{path:state.file,content:state.fileContent})
  document.querySelector('#create-file').onclick=()=>{const v=document.querySelector('#new-file').value.trim();if(v){if(state.dirty)return notify('먼저 파일을 저장해주세요.');state.file=v;state.fileContent='';render()}}
 }
 if(state.tab==='history')document.querySelectorAll('[data-restore]').forEach(el=>el.onclick=()=>confirmDialog('이 버전으로 복원할까요?','현재 편집 내용을 이전 버전으로 되돌립니다. 공개 사이트에는 아직 반영되지 않습니다.',()=>run('restore',{id:el.dataset.restore})))
 if(state.tab==='settings'){
  document.querySelector('#settings-form').onsubmit=async e=>{e.preventDefault();const b=e.target.querySelector('button');b.disabled=true;try{await api('settings',{method:'POST',body:Object.fromEntries(new FormData(e.target))});state.settings=await api('settings');await refresh(true);notify('AI 설정을 저장했습니다.')}catch(error){notify(error.message,true)}finally{b.disabled=false}}
  document.querySelector('#logout').onclick=async()=>{await api('logout',{method:'POST',body:{}});state.data=null;render()}
 }
}
window.addEventListener('beforeunload',e=>{if(state.dirty){e.preventDefault();e.returnValue=''}})
await refresh(true)
setInterval(()=>{if(state.data)refresh()},1800)
