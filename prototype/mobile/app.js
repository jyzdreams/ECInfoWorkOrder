import { enhanceSelects, selectOverlay, SearchableSelect, normalizeFilter } from './components/selects.js';
import { BottomSheet } from './components/bottom-sheet.js';
import{load,db,roles,access,modules,visible,allowed,editable,save,reset,log,storageProblem,linkMode,setLinkMode,reloadFromPC,identityOptions,setIdentity,branchTicket}from'./store.js';
import{esc,icon,note,empty,link}from'./components/ui.js';import{home,profile,messages}from'./pages/home.js';import{list,quotes,boundaries}from'./pages/lists.js';import{detail,editor}from'./pages/detail.js';
const app=document.querySelector('#app');let module='home',id='',branchKey='',query='',filter='全部',homeQuery='',homeTab='today',media={photos:[],signature:'',receipt:null,quoteLines:[],cpPhotos:[]},drawing=false,dirty=false;
export function toast(t){document.querySelector('#toast').textContent=t;document.querySelector('#toast').classList.add('show');clearTimeout(window.toastTimer);window.toastTimer=setTimeout(()=>document.querySelector('#toast').classList.remove('show'),3500);}
function route(){const parts=location.hash.replace(/^#\/?/,'').split('/');return [parts[0]||'home',decodeURIComponent(parts[1]||''),parts[2]||''];}
function ticket(){return visible().find(t=>t.id===id);}
const workflow=globalThis.ecFieldWorkflow;
function editorTicket(){
  const t=ticket();
  return t?.workBranches?branchTicket(t,branchKey):branchKey?null:t;
}
function canRoute(m){return m==='edit'?access[db.role].includes('tasks'):allowed(m);}
// UI context is separate from the unchanged business Mock store.
let background={hash:'#/home',module:'home',query:'',filter:'全部',scroll:0};
let views={};
let formOrigin='', formFromDetail=false, displayedHash=location.hash||'#/home', canGoBack=false;
try { const ui=JSON.parse(sessionStorage.getItem('ec_mobile_sheet_context')); if(ui?.background)background=ui.background;formOrigin=ui?.formOrigin||'';views=ui?.views||{}; } catch {}
formFromDetail=Boolean(history.state?.ecFormOrigin);
const sheet=new BottomSheet({onClose:closeDetail});
const pageTitle=m=>m==='reports'?'單據':modules[m]?.[0]||({home:'流動工作台',edit:'現場作業',me:'個人中心',messages:'消息'})[m]||'工作台';
function remember(){try{sessionStorage.setItem('ec_mobile_sheet_context',JSON.stringify({background,formOrigin,views}));}catch{}}
function saveView(){if(!id&&module!=='edit'){views[db.role+':'+module]={query,filter,scroll:window.scrollY};remember();}}
function mainBody(m){if(!canRoute(m))return note('此身份沒有此頁面的權限。請使用下方工作入口。');if(m==='home')return home({query:homeQuery,tab:homeTab});if(m==='me')return profile();if(m==='messages')return messages();if(m==='quotes')return quotes('',query);if(['materials','finance','tender','warehouse'].includes(m))return boundaries(m);return list(m,query,filter);}
function shell(m,body){
  const nav=[['home','工作台','home'],[access[db.role][0],db.role==='MASTER'?'任務':'業務','task'],[db.role==='TL'?'approvals':access[db.role].includes('reports')?'reports':'messages',db.role==='TL'?'待辦':access[db.role].includes('reports')?'單據':'消息','file'],['me','我的','user']];
  const editing=m==='edit';
  const atTab=nav.some(([key])=>key===m);
  const back=editing?formOrigin||'#/tasks/'+encodeURIComponent(id):'#/home';
  app.innerHTML=`<div class="phone-shell${editing?' is-editing':''}"><header${m==='home'?' class="home-head"':''}>
    ${m==='home'?'<img src="../assets/ecinfo-official.svg" alt="EC InfoTech">':atTab?'':`<a href="${esc(back)}" aria-label="返回">${icon('back')}</a>`}
    <span class="header-title">${pageTitle(m)}</span><a class="bell" href="#/messages" aria-label="消息">${icon('bell')}${db.messages.some(m=>!m.read)?'<b></b>':''}</a></header>
    <div class="review-strip ${m==='home'?'home-strip':''}"><span>${linkMode?'評審原型 · PC 聯調':'評審原型 · 隔離 Mock'}</span>
      <button type="button" data-ui="roles" class="role-select-trigger" role="combobox" aria-label="切換評審身份" aria-expanded="false" aria-haspopup="listbox">${esc(roles[db.role][0])} ⇄</button></div>
    <main>${body}</main>
    ${editing?'':`<nav aria-label="底部導航">${nav.map(([key,label,image])=>`<a href="#/${key}" class="${m===key?'active':''}">${icon(image)}<span>${label}</span></a>`).join('')}</nav>`}</div>`;
}
function render(){selectOverlay.close(false);const oldScroll=sheet.active?sheet.body.scrollTop:0;sheet.hide();[module,id,branchKey]=route();displayedHash=location.hash||'#/home';
if(module==='edit'){if(!formOrigin.endsWith('/'+id))formOrigin='#/tasks/'+id;const t=editorTicket();shell('edit',canRoute(module)&&t&&editable(t)?editor(t):note('此工單目前不可編輯；只允許師傅填寫本人進行中的工作。'));if(t&&canRoute(module)&&editable(t))bindEditor(t);enhancePickers();return;}
if(!id){shell(module,mainBody(module));enhancePickers();if(module==='reports')bindReportPicker();return;}
if(!allowed(background.module)||background.module==='edit')background={hash:'#/'+module,module,query:'',filter:'全部',scroll:0};
const savedQuery=query,savedFilter=filter;query=background.query;filter=background.filter;shell(background.module,mainBody(background.module));query=savedQuery;filter=savedFilter;window.scrollTo(0,background.scroll);
let body;if(!canRoute(module))body=note('此身份沒有此頁面的權限。');else if(module==='quotes')body=id.startsWith('request-')?requestDetail(Number(id.slice(8))):quotes(id);else if(module==='messages')body=messageDetail(Number(id));else if(['materials','finance','tender','warehouse'].includes(module))body=boundaries(module,id);else{const t=ticket();body=t?detail(t,module):empty('此記錄不在你的工作範圍');}
sheet.open({title:pageTitle(module)+'詳情',html:body,kind:module==='approvals'?'approval':module==='dispatch'?'form':'detail'});
const action=sheet.body.querySelector('.actionbar');if(action){sheet.footer.replaceChildren(...action.childNodes);sheet.footer.hidden=false;action.remove();}else{const quick=[...sheet.body.querySelectorAll('[data-action=call-note],[data-action=call-quote],[data-action=dispatch]')];if(quick.length){sheet.footer.replaceChildren(...quick);sheet.footer.hidden=false;}}
sheet.body.scrollTop=oldScroll;enhancePickers();}
function closeDetail(){if(id&&module!=='edit'){if(canGoBack){canGoBack=false;history.back();}else{history.replaceState(null,'',background.hash);query=background.query;filter=background.filter;render();window.scrollTo(0,background.scroll);}}else sheet.hide();}
async function navigate(){const target=location.hash||'#/home';if(target===displayedHash)return;saveView();if(selectOverlay.popup){selectOverlay.close();history.replaceState(null,'',displayedHash);canGoBack=false;return;}
if(sheet.pending){history.replaceState(null,'',displayedHash);sheet.answer('stay');return;}
if(sheet.frames.length){history.replaceState(null,'',displayedHash);canGoBack=false;await sheet.back();return;}
if(module==='edit'&&dirty){history.replaceState(null,'',displayedHash);const answer=await sheet.ask('離開現場表單？','表單目前有未儲存的現場資料',[['save','儲存草稿並離開'],['leave','放棄修改'],['stay','繼續編輯']],{tone:'warning',icon:'task',note:'可以先儲存草稿，下次返回時繼續填寫。'});if(answer==='stay')return;if(answer==='save'&&!stash()){toast(storageProblem||'草稿未能儲存');return;}dirty=false;history.replaceState(null,'',target);}
else if(sheet.active&&sheet.dirty){history.replaceState(null,'',displayedHash);if(!await sheet.mayLeave())return;history.replaceState(null,'',target);}
const [next,nextId]=route();if(next==='edit'){formFromDetail=Boolean(id&&module!=='edit');formOrigin=displayedHash;history.replaceState({ecFormOrigin:formOrigin},'',target);remember();}
else if(nextId&&module!=='edit'&&!id){background={hash:displayedHash,module,query,filter,scroll:window.scrollY};canGoBack=true;remember();}
else if(!nextId){const v=views[db.role+':'+next];query=target===background.hash?background.query:v?.query||'';filter=target===background.hash?background.filter:v?.filter||'全部';}
const closedHash=displayedHash;dirty=false;render();if(!nextId&&target===background.hash){window.scrollTo(0,background.scroll);document.querySelector(`a[href="${CSS.escape(closedHash)}"]`)?.focus({preventScroll:true});}else if(next==='edit'||!nextId)window.scrollTo(0,views[db.role+':'+next]?.scroll||0);}
function requestDetail(i){const r=db.quoteRequests[i];return r?`<section class="panel"><h3>${esc(r.ticketId)}</h3><p>${esc(r.text)}</p>${note('公共報價待辦（演示），正式接手與版本操作保留 PC。')}</section>`:empty('找不到報價需求');}
function messageDetail(i){const m=db.messages[i];return m?`<section class="panel"><p>${esc(m.text)}</p><p>${m.read?'已讀':'未讀'}</p><div class="actionbar"><button type="button" class="primary" data-read="${i}">標記已讀</button></div></section>`:empty('找不到消息');}
function enhancePickers(){enhanceSelects();}
function bindReportPicker(){document.querySelectorAll('[data-report-picker]').forEach(btn=>{if(btn.dataset.bound)return;btn.dataset.bound='1';btn.addEventListener('click',()=>{const reports=visible().filter(t=>t.submitted||t.report||db.drafts[t.id]);const options=[{value:'',label:'全部工單'},...reports.map(t=>({value:t.id,label:`${t.id} · ${t.customer}`}))];new SearchableSelect({anchor:btn,label:'工單編號',value:query,options,maxRows:6,onChange:value=>{query=value;render();}}).open();});});}
function switchRole(choice){const[role,person]=String(choice).split('::');if(!roles[role])return toast('身份不可用');saveView();sheet.hide();if(person)setIdentity(role,person);db.role=role;save();background={hash:'#/home',module:'home',query:'',filter:'全部',scroll:0};remember();history.replaceState(null,'','#/home');render();window.scrollTo(0,0);}
async function showRoles(anchor){if(module==='edit'&&dirty){const a=await sheet.ask('切換身份前處理草稿','目前現場表單尚未儲存',[['save','儲存草稿'],['leave','放棄修改'],['stay','繼續編輯']],{tone:'warning',icon:'user',note:'儲存草稿後仍可切換身份，返回時再繼續填寫。'});if(a==='stay')return;if(a==='save'&&!stash())return toast(storageProblem);dirty=false;}
const catalog=identityOptions();
const roleList=[];
catalog.forEach(o=>{const hit=roleList.find(r=>r.role===o.role);if(hit)hit.count++;else roleList.push({role:o.role,count:1});});
const pickPerson=role=>{
  const people=catalog.filter(o=>o.role===role);
  new SearchableSelect({anchor,label:'選擇人員',value:db.role===role?db.role+'::'+roles[role][1]:'',options:[{value:'__back__',label:'‹ 返回選擇角色'},...people.map(o=>({value:o.role+'::'+o.person,label:o.person+(o.area?'（'+o.area+'）':'')}))],onChange:value=>{if(value==='__back__'){showRoles(anchor);return;}switchRole(value);}}).open();
};
new SearchableSelect({anchor,label:'選擇角色',value:db.role,options:roleList.map(r=>({value:r.role,label:roles[r.role][0]+'（'+r.count+'）'})),onChange:pickPerson}).open();}
function collect(){const f=document.querySelector('#reportForm');return {...Object.fromEntries(new FormData(f)),...media};}
function stash(){if(module==='edit'&&document.querySelector('#reportForm')){db.drafts[editorTicket()?.draftKey||id]=structuredClone(collect());return save();}return false;}
function renderQuoteLines(){
  const form=document.querySelector('#reportForm');
  const instant=Boolean(form.elements.instantQuote?.checked);
  const required=instant||form.elements.needQuote?.value==='yes';
  const general=form.querySelector('[data-general-quote]');
  const destination=form.querySelector(instant?'[data-instant-lines]':'[data-general-lines]');
  const fields=form.querySelector('[data-quote-fields]');
  if(fields.parentElement!==destination)destination.append(fields);
  general.hidden=instant;
  fields.querySelector('[data-instant-title]').hidden=!instant;
  if(instant&&!media.quoteLines.length)media.quoteLines.push({name:'',model:'',location:''});
  fields.querySelector('#quoteLines').innerHTML=media.quoteLines.map((line,i)=>`<div class="report-line" role="group" aria-label="${instant?'維修項目':'報價項目'} ${i+1}"><h4>${instant?'維修項目':'報價項目'} ${i+1}</h4>
    ${[['name','名稱'],['model','型號'],['location','位置']].map(([key,label])=>`<label>${label}${required?'<span class="req" aria-hidden="true">*</span>':''}<input data-line="${i}" data-key="${key}" value="${esc(line[key])}" ${required?'required':''}></label>`).join('')}
    ${!instant||media.quoteLines.length>1?`<button type="button" data-remove-line="${i}">移除此項</button>`:''}</div>`).join('');
}
function mediaRender(){document.querySelectorAll('.ba-slots').forEach(container=>{const kind=container.dataset.kind;const count=parseInt(container.dataset.count||'2',10);const photos=media.photos.filter(p=>p.kind===kind);container.innerHTML=Array.from({length:count},(_,i)=>{const p=photos[i];if(!p)return `<label class="ba-slot ba-empty"><input type="file" accept="${kind==='CP正本'?'image/jpeg,image/png,image/webp,application/pdf':'image/jpeg,image/png,image/webp'}" data-photo-kind="${kind}" hidden><span>+</span><small>${kind}</small></label>`;const idx=media.photos.indexOf(p);return p.pdf?`<div class="ba-slot ba-filled ba-pdf"><a href="${p.url}" target="_blank" rel="noopener">PDF</a><small>${esc(p.name)}</small><button type="button" data-remove-photo="${idx}" aria-label="移除檔案">×</button></div>`:`<div class="ba-slot ba-filled"><img src="${p.url}" alt="${esc(p.name)}"><button type="button" data-remove-photo="${idx}" aria-label="移除照片">×</button></div>`;}).join('');});document.querySelectorAll('.cp-photos').forEach(g=>{const n=parseInt(g.dataset.count||'9',10);const photos=media.cpPhotos||[];const cnt=Math.min(photos.length+1,n);g.innerHTML=Array.from({length:cnt},(_,i)=>{const p=photos[i];if(p)return `<div class="cp-photo"><img src="${p.url}" alt="${esc(p.name)}"><button type="button" data-remove-cp-photo="${i}" aria-label="移除照片">×</button></div>`;return `<label class="cp-photo cp-empty"><input type="file" accept="image/jpeg,image/png,image/webp" data-cp-photo-input hidden><span>+</span></label>`;}).join('');});document.querySelector('#receiptPreview').innerHTML=media.receipt?`<p>${esc(media.receipt.name)} ${'<button type="button" data-action="remove-receipt">移除收據</button>'}</p>`:'';renderQuoteLines();}
function bindEditor(t){const d=db.drafts[t.draftKey||t.id]||t.report||{};media=structuredClone({photos:d.photos||[],signature:d.signature||'',receipt:d.receipt||null,quoteLines:d.quoteLines||[],cpPhotos:d.cpPhotos||[]});mediaRender();const c=document.querySelector('#signature'),ctx=c.getContext('2d');ctx.strokeStyle='#122d45';ctx.lineWidth=3;ctx.lineCap='round';if(media.signature){const img=new Image();img.onload=()=>ctx.drawImage(img,0,0,c.width,c.height);img.src=media.signature;}c.addEventListener('pointerdown',e=>{drawing=true;c.setPointerCapture(e.pointerId);const r=c.getBoundingClientRect();ctx.beginPath();ctx.moveTo((e.clientX-r.left)*c.width/r.width,(e.clientY-r.top)*c.height/r.height);});c.addEventListener('pointermove',e=>{if(!drawing)return;const r=c.getBoundingClientRect();ctx.lineTo((e.clientX-r.left)*c.width/r.width,(e.clientY-r.top)*c.height/r.height);ctx.stroke();media.signature=c.toDataURL();dirty=true;});c.addEventListener('pointerup',()=>{drawing=false;});c.addEventListener('pointercancel',()=>drawing=false);
const form=document.querySelector('#reportForm');
const paid=form.elements.fieldPaid;
if(paid){
  const panel=form.querySelector('[data-field-payment]');
  const updatePayment=()=>{panel.hidden=!paid.checked;panel.querySelectorAll('input,select,textarea,.compact-select').forEach(control=>{control.disabled=!paid.checked;});};
  paid.addEventListener('change',updatePayment);
  updatePayment();
}
form.elements.instantQuote?.addEventListener('change',renderQuoteLines);
form.elements.needQuote?.addEventListener('change',renderQuoteLines);
form.addEventListener('submit',event=>{event.preventDefault();submitReport(t);});
}

function reportError(message){
  const error=document.querySelector('#formError');
  error.textContent=message;
  error.scrollIntoView({block:'center'});
}
function validateReport(t,d,srNumber){
  if(!d.serviceDate)return '請填寫服務日期。';
  if(!d.srSystems)return '請選擇系統。';
  if(!d.srObjectives)return '請選擇工作目的。';
  if(!d.completedWork.trim()||!d.faultResult.trim()||!d.signedBy.trim())return '請填妥工作內容、跟進事項及簽署人。';
  if(!d.needQuote&&!d.instantQuote)return '請選擇是否需要報價。';
  if(t.reportKind==='CP'&&!String(d.cpNo||'').trim())return '請填寫 CP 編號。';
  if(t.reportKind==='SR'&&linkMode&&!srNumber)return '請填寫 SR 編號。';
  if(t.reportKind==='SR'&&srNumber&&srNumber!==t.serviceReportNo&&!/^\d{6,7}$/.test(srNumber.replace(/^SR-/i,'')))return 'SR 編號請填寫 6 至 7 位數字。';
  if(!d.signature)return '請由客戶在簽名框手寫簽署。';
  if(t.reportKind==='CP'&&['Before','After','CP正本'].some(k=>!d.photos.some(p=>p.kind===k)))return 'CP 需附 Before、After 及已簽 CP 正本照片（演示可加入各類示例）。';
  if(d.transportMode==='Taxi'&&!d.receipt)return 'Taxi 車資必須附上收據。';
  if(d.instantQuote&&!d.fieldPaid)return '請先登記現場收款，方可轉後補報價。';
  if(d.fieldPaid&&(!Number.isFinite(Number(d.fieldAmount))||Number(d.fieldAmount)<0.01||!/^\d+(\.\d{1,2})?$/.test(d.fieldAmount)||!workflow.paymentMethods.includes(d.fieldMethod)))return '請填寫實收金額（最多兩位小數）及收款方式。';
  if((d.instantQuote||d.needQuote==='yes')&&(!d.quoteLines.length||d.quoteLines.some(l=>!l.name.trim()||!l.model.trim()||!l.location.trim())))return '需報價時，請填妥每項名稱、型號及位置。';
  return '';
}
function saveOrdinaryReport(t,d,reportNo,completedAt){
  t.report=structuredClone(d);
  Object.assign(t,{serviceDate:d.serviceDate,completedWork:d.completedWork,faultResult:d.faultResult,
    transportFee:Number(d.transportFee||0),beforeServicePhotos:d.photos.filter(p=>p.kind==='Before').map(p=>p.url),
    afterServicePhotos:d.photos.filter(p=>p.kind==='After').map(p=>p.url)});
  if(t.reportKind==='CP'){
    Object.assign(t,{cpNo:reportNo,cpType:d.cpType||'電子完工紙',cpCompletionDate:completedAt.slice(0,10),cpSignature:d.signature,
      cpSourceImage:d.photos.find(p=>p.kind==='CP正本')?.url,cpPhotos:d.cpPhotos||[],cpStatus:'已完成',cpSubmittedAt:completedAt});
  }else{
    if(reportNo)t.serviceReportNo=reportNo;
    Object.assign(t,{srSystems:[d.srSystems],srObjectives:[d.srObjectives],signature:d.signature});
  }
  Object.assign(t,{submitted:true,status:'已完成',completedAt,mobileCompletionEvidence:{
    kind:t.reportKind,submittedAt:completedAt,hasDocument:t.reportKind==='CP'?Boolean(t.cpNo&&t.cpSourceImage):Boolean(d.signature),
    hasAfterPhoto:t.afterServicePhotos.some(Boolean)
  }});
  if(d.fieldPaid){
    t.fieldPayment={amount:Number(d.fieldAmount),method:d.fieldMethod,receiptNote:d.fieldReceiptNote.trim(),
      recordedAt:completedAt,recordedBy:roles[db.role][1]};
  }
  if(d.instantQuote){
    t.instantRepair={quoteId:workflow.instantQuoteId(t.id),createdAt:completedAt,
      lines:d.quoteLines.map(({name,model,location})=>({name:name.trim(),model:model.trim(),location:location.trim()}))};
  }
}
function submitReport(t){
  const root=ticket();
  if(!root||!editable(t))return toast('沒有提交權限');
  const d=collect();
  const srNumber=String(d.serviceReportNo||'').trim();
  const error=validateReport(t,d,srNumber);
  if(error)return reportError(error);
  const reportNo=t.reportKind==='CP'?d.cpNo.trim():srNumber===t.serviceReportNo?srNumber:srNumber.replace(/^SR-/i,'');
  const completedAt=new Date().toISOString();
  if(t.branchKey){
    const previous=root.workBranches[t.branchKey];
    root.__branchChange={key:t.branchKey,previous};
    root.workBranches[t.branchKey]={...previous,status:'已完成',reportNo,completedAt,
      hasDocument:true,hasAfterPhoto:d.photos.some(photo=>photo.kind==='After')};
    workflow.applyComboStatus(root);
    root.submitted=true;
    (root.branchReports ||= {})[t.branchKey]=structuredClone(d);
  }else saveOrdinaryReport(root,d,reportNo,completedAt);

  if(d.needQuote==='yes'&&!d.instantQuote){
    db.quoteRequests.push({ticketId:root.id,text:d.quoteLines.map(l=>`${l.name}／${l.model}／${l.location}`).join('；')});
  }
  const followUp=d.instantQuote?'；已登記現場收款並轉後補歸檔':d.fieldPaid?'；已登記現場收款':d.needQuote==='yes'?'；需報價已轉公共待辦':'';
  const reportLabel=t.branchKey?workflow.branches[t.branchKey].name+' '+t.reportKind:t.reportKind;
  if(!log(root,`${reportLabel} 已提交，本次工作已完成（提交即完工，無須主管再確認）${followUp}`))return reportError(storageProblem);
  delete db.drafts[t.draftKey||t.id];
  save();
  dirty=false;
  if(formFromDetail&&history.state?.ecFormOrigin===formOrigin){history.back();}
  else if(formOrigin){history.replaceState(null,'',formOrigin);render();}
  else location.hash='#/tasks/'+encodeURIComponent(t.id);
  toast('已提交並標記本次完工（本機演示）');
}
async function readPhoto(file,allowPdf=false){const isPdf=file.type==='application/pdf';if(isPdf&&!allowPdf)throw Error('此欄位只接受圖片');if(!isPdf&&!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('只接受 JPEG、PNG、WebP 或 PDF 檔案');if(isPdf&&file.size>5*1024*1024)throw Error('PDF 大於 5MB，請選較小檔案');if(!isPdf&&file.size>2*1024*1024)throw Error('圖片大於 2MB，請選較小圖片');return new Promise((resolve,reject)=>{const r=new FileReader();r.onerror=()=>reject(Error('無法讀取檔案，請重新選取'));r.onload=()=>resolve({name:file.name,url:r.result,pdf:isPdf});r.readAsDataURL(file);});}
document.addEventListener('input',e=>{if(e.target.closest('.select-popover')||e.target.dataset.filterField)return;if(e.target.id==='search'){query=e.target.value;saveView();const pos=e.target.selectionStart;render();const s=document.querySelector('#search');s.focus();s.setSelectionRange(pos,pos);}else if(e.target.id==='homeSearch'){homeQuery=e.target.value;const pos=e.target.selectionStart;render();const s=document.querySelector('#homeSearch');if(s){s.focus();s.setSelectionRange(pos,pos);}}else if(module==='edit'){const err=document.querySelector('#formError');if(err)err.textContent='';dirty=true;if(e.target.dataset.line!==undefined)media.quoteLines[e.target.dataset.line][e.target.dataset.key]=e.target.value;}});
document.addEventListener('change',async e=>{if(e.target.dataset.filterField){filter={...normalizeFilter(filter),[e.target.dataset.filterField]:e.target.value};saveView();render();return;}if(e.target.id==='receiptInput'||e.target.dataset.photoKind||e.target.hasAttribute('data-cp-photo-input')){try{for(const file of e.target.files){if(e.target.dataset.photoKind){const limit=editorTicket()?.reportKind==='CP'?5:4;if(media.photos.length>=limit)throw Error(`最多可加入 ${limit} 張照片`);const photo=await readPhoto(file,e.target.dataset.photoKind==='CP正本');photo.kind=e.target.dataset.photoKind;photo.name=photo.kind+' · '+photo.name;media.photos.push(photo);}else if(e.target.hasAttribute('data-cp-photo-input')){if((media.cpPhotos||[]).length>=9)throw Error('最多可加入 9 張施工照片');media.cpPhotos.push(await readPhoto(file));}else if(e.target.id==='receiptInput'){media.receipt=await readPhoto(file);}}dirty=true;mediaRender();}catch(err){toast(err.message);}finally{e.target.value='';}}});
document.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;const t=ticket();if(b.dataset.read!==undefined){db.messages[b.dataset.read].read=true;save();sheet.dirty=false;render();return;}if(b.dataset.removePhoto!==undefined){media.photos.splice(Number(b.dataset.removePhoto),1);dirty=true;mediaRender();return;}if(b.dataset.cpType!==undefined){const hidden=document.querySelector('input[name="cpType"]');if(hidden)hidden.value=b.dataset.cpType;document.querySelectorAll('[data-cp-type]').forEach(x=>x.classList.toggle('primary',x.dataset.cpType===b.dataset.cpType));dirty=true;return;}if(b.dataset.removeCpPhoto!==undefined){media.cpPhotos.splice(Number(b.dataset.removeCpPhoto),1);dirty=true;mediaRender();return;}if(b.dataset.removeLine!==undefined){media.quoteLines.splice(Number(b.dataset.removeLine),1);dirty=true;mediaRender();return;}const a=b.dataset.action;if(!a)return;
if(a==='toggle-link'){setLinkMode(!linkMode);location.reload();return;}
if(['accept','arrive','dispatch','call-quote'].includes(a)&&!b.dataset.approved){const meta={accept:{title:'確認接單',note:'接單後狀態轉為「待處理」，可開始前往現場。',tone:'info',icon:'check'},arrive:{title:'記錄到場',note:'記錄到場時間並轉為「處理中」。',tone:'info',icon:'calendar'},dispatch:{title:'確認安排',note:'安排師傅及時間後，工單轉為「待確認」。',tone:'info',icon:'calendar'},'call-quote':{title:'轉報價公共待辦',note:'只進入公共待辦，不指定報價員，不自動結束 CALL。',tone:'info',icon:'file'}}[a]||{title:'確認操作'};const answer=await sheet.ask(meta.title,b.textContent.trim(),[['leave','確認'],['stay','取消']],{tone:meta.tone,icon:meta.icon,note:meta.note,context:t?[{label:'工單',value:t.id},{label:'客戶',value:t.customer}]:[]});if(answer==='leave'){b.dataset.approved='yes';b.click();}return;}delete b.dataset.approved;
if(a==='reset'){if(await sheet.ask('重設演示資料？','手機端的草稿、照片與操作記錄會被清除',[['leave','確認重設'],['stay','取消']],{tone:'danger',icon:'bell',note:'此操作無法復原；PC 工單資料不受影響。'})==='leave'){reset();dirty=false;location.hash='#/home';render();toast('手機演示資料已重設');}return;}
if(a==='upload-receipt'){document.querySelector('#receiptInput')?.click();return;}
if(a==='draft'){toast(stash()?'草稿已儲存在本機':storageProblem||'草稿未能儲存');dirty=false;return;}
if (a === 'sample-photo') {
  const slots = [...document.querySelectorAll('.ba-slots')];
  const active=editorTicket();
  const kinds = active?.reportKind === 'CP'
    ? slots.map(slot => slot.dataset.kind).filter(kind => !media.photos.some(photo => photo.kind === kind))
    : slots.filter(slot => media.photos.filter(photo => photo.kind === slot.dataset.kind).length < Number(slot.dataset.count))
      .slice(0, 1).map(slot => slot.dataset.kind);
  if (!kinds.length) return toast(active?.reportKind === 'CP' ? '所需的照片類別已齊全' : '最多 4 張照片');
  const canvas = document.createElement('canvas');
  canvas.width = 480;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#edf6fc';
  ctx.fillRect(0, 0, 480, 320);
  ctx.fillStyle = '#122d45';
  ctx.fillRect(140, 50, 200, 180);
  ctx.fillStyle = '#2990d0';
  ctx.fillRect(160, 70, 160, 100);
  ctx.fillStyle = '#fff';
  ctx.font = '22px sans-serif';
  ctx.fillText('EC · 示範設備', 165, 125);
  ctx.fillStyle = '#122d45';
  ctx.fillText('模擬照片 · 非真實現場', 100, 280);
  const url = canvas.toDataURL('image/png');
  kinds.forEach(kind => media.photos.push({kind, name: kind + ' · 模擬照片', url}));
  dirty = true;
  mediaRender();
  return;
}if(a==='sample-cp-photo'){if((media.cpPhotos||[]).length>=9)return toast('最多 9 張施工照片');const c=document.createElement('canvas');c.width=480;c.height=320;const x=c.getContext('2d');x.fillStyle='#edf6fc';x.fillRect(0,0,480,320);x.fillStyle='#122d45';x.fillRect(140,50,200,180);x.fillStyle='#2990d0';x.fillRect(160,70,160,100);x.fillStyle='#fff';x.font='22px sans-serif';x.fillText('EC · 示範設備',165,125);x.fillStyle='#122d45';x.fillText('施工照片 · 模擬',100,280);media.cpPhotos.push({name:'施工照片 · 模擬照片',url:c.toDataURL('image/png')});dirty=true;mediaRender();return;}
if(a==='clear-sign'){document.querySelector('#signature').getContext('2d').clearRect(0,0,640,280);media.signature='';dirty=true;return;}if(a==='remove-receipt'){media.receipt=null;dirty=true;mediaRender();return;}if(a==='add-line'){media.quoteLines.push({name:'',model:'',location:''});dirty=true;mediaRender();return;}
if(!t||!canRoute(module))return toast('沒有操作權限');
if(a==='branch-accept'){
  const key=b.dataset.workBranch;
  const branch=branchTicket(t,key);
  if(!branch||db.role!=='MASTER'||branch.master!==roles.MASTER[1]||branch.status!=='待確認')return toast('此支線目前不可接單');
  const previous=t.workBranches[key];
  t.__branchChange={key,previous};
  t.workBranches[key]={...previous,status:'待處理'};
  workflow.applyComboStatus(t);
  log(t,workflow.branches[key].name+'已接單，等待出發');
}
else if(a==='accept'&&db.role==='MASTER'&&t.master===roles.MASTER[1]&&t.status==='待確認'){t.status='待處理';log(t,'已接單，等待出發');}
else if(a==='arrive'&&editable(t)&&t.status==='待處理'){t.arrivedAt=new Date().toISOString();t.status='處理中';log(t,'已記錄到場時間');}
else if(a==='dispatch'&&['TL','CR'].includes(db.role)&&t.phaseReady&&t.status==='待分派'){const date=document.querySelector('#schedule').value;if(!date)return toast('請選擇預約時間');t.schedule=date;t.master=document.querySelector('#master').value;t.status='待確認';log(t,`安排 ${t.master}，${date.replace('T',' ')}`);}
else if(['call-note','call-quote'].includes(a)&&['CS','CR','TL'].includes(db.role)){let text=document.querySelector('#callNote').value.trim();if(!text)return toast('請先填寫跟進內容');if(a==='call-quote')db.quoteRequests.push({ticketId:t.id,text});log(t,(a==='call-quote'?'CALL 需報價已轉公共待辦：':'CALL 跟進：')+text);}
else return toast('此狀態或身份不可執行操作');sheet.dirty=false;render();toast(storageProblem||'已更新本機演示記錄');});
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.homeTab){homeTab=b.dataset.homeTab;render();return;}if(b.dataset.message!==undefined)location.hash='#/messages/'+b.dataset.message;if(b.dataset.ui==='roles')showRoles(b);if(['clear-filters','clear-search'].includes(b.dataset.ui)){
  const clearSearch=b.dataset.ui==='clear-search';
  query='';
  if(!clearSearch)filter='全部';
  saveView();
  render();
  if(clearSearch)document.querySelector('#search')?.focus();
}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!sheet.active&&module==='edit')location.hash=formOrigin||'#/tasks/'+id;});
document.addEventListener('click',e=>{const a=e.target.closest('a[href]');if(module==='edit'&&a?.getAttribute('href')===formOrigin&&history.state?.ecFormOrigin===formOrigin){e.preventDefault();history.back();}},true);
window.addEventListener('storage',e=>{if(['ecinfo_tickets','ecinfo_quotations'].includes(e.key)&&!(module==='edit'&&dirty)&&reloadFromPC()){render();toast('已同步 PC 工單更新');}});
window.addEventListener('hashchange',navigate);window.addEventListener('beforeunload',e=>{if(dirty){stash();e.preventDefault();e.returnValue='';}else if(sheet.active&&sheet.dirty){e.preventDefault();e.returnValue='';}});
try{await load();const v=views[db.role+':'+route()[0]];if(!route()[1]&&v){query=v.query;filter=v.filter;}render();if(!route()[1]&&v)window.scrollTo(0,v.scroll||0);}catch(err){app.innerHTML=`<main>${note('工作台資料未能載入，請檢查 HTTP 服務後重試。')}<button class="primary" id="retry">重新載入</button></main>`;document.querySelector('#retry').onclick=()=>location.reload();}
