import '../notice-store.js';
import { enhanceSelects, selectOverlay, SearchableSelect, normalizeFilter } from './components/selects.js';
import { BottomSheet } from './components/bottom-sheet.js';
import{load,db,roles,access,modules,visible,allowed,editable,ownsTask,dispatchable,save,reset,log,storageProblem,linkMode,setLinkMode,reloadFromPC,identityOptions,setIdentity,branchTicket,MOBILE_ROLES,currentArea,transportTasks,submitTransport}from'./store.js';
import{esc,icon,note,empty,link,reportNumber}from'./components/ui.js';import{home,profile}from'./pages/home.js';import{list,quotes,boundaries,messages,quickPreview,renderFilterFields}from'./pages/lists.js';import{detail}from'./pages/detail.js';
import{editor}from'./pages/editor.js';
import{reportData,reportKey,canRevise,printableReport}from'./pages/reports.js';
import{modes,recordFor,transportList,transportPreview,transportDetail,successReport,receiptView}from'./pages/transport.js';
import{candidates,updateRoster}from'./pages/assignment.js';
const app=document.querySelector('#app');let module='home',id='',branchKey='',query='',filter='全部',homeQuery='',homeTab='today',media={photos:[],signature:'',receipt:null,quoteLines:[],cpPhotos:[]},drawing=false,dirty=false, wizardStep=0, homeScope='mine', sheetEditor=null, legacyTransport={};
export function toast(t){document.querySelector('#toast').textContent=t;document.querySelector('#toast').classList.add('show');clearTimeout(window.toastTimer);window.toastTimer=setTimeout(()=>document.querySelector('#toast').classList.remove('show'),3500);}
function route(){const parts=location.hash.replace(/^#\/?/,'').split('/');return [parts[0]||'home',decodeURIComponent(parts[1]||''),parts[2]||''];}
function ticket(){return visible(normalizeFilter(filter).scope==='all'||normalizeFilter(background.filter).scope==='all'||(background.module==='home'&&homeScope==='all')?'all':'mine').find(t=>t.id===id);}
const workflow=globalThis.ecFieldWorkflow;
function editorTicket(){
  const t=ticket(), key=sheetEditor?.key??branchKey;
  return t?.workBranches?branchTicket(t,key):key?null:t;
}
function canRoute(m){return m==='edit'?access[db.role].includes('tasks'):allowed(m);}
// UI context is separate from the unchanged business Mock store.
let background={hash:'#/home',module:'home',query:'',filter:'全部',scroll:0};
let views={};
let formOrigin='', formFromDetail=false, displayedHash=location.hash||'#/home', canGoBack=false;
try { const ui=JSON.parse(sessionStorage.getItem('ec_mobile_sheet_context')); if(ui?.background)background=ui.background;formOrigin=ui?.formOrigin||'';views=ui?.views||{}; } catch {}
formFromDetail=Boolean(history.state?.ecFormOrigin);
const sheet=new BottomSheet({onClose:closeDetail,onViewChange:kind=>{
  if(sheetEditor&&kind!=='editor'&&kind!=='confirm'){sheetEditor=null;dirty=false;}
}});
const pageTitle=m=>m==='reports'?'單據':modules[m]?.[0]||({home:'流動工作台',edit:'現場作業',me:'個人中心',messages:'消息'})[m]||'工作台';
function remember(){try{sessionStorage.setItem('ec_mobile_sheet_context',JSON.stringify({background,formOrigin,views}));}catch{}}
function saveView(){if(!id&&module!=='edit'){views[db.role+':'+module]={query,filter,scroll:sheet.active?sheet.scrollY:window.scrollY};remember();}}
function mainBody(m){if(!canRoute(m))return note('此身份沒有此頁面的權限。請使用下方工作入口。');if(m==='home')return home({query:homeQuery,tab:homeTab,scope:homeScope});if(m==='me')return profile();if(m==='messages')return messages(query,filter);if(m==='quotes')return quotes('',query,filter);if(m==='materials')return boundaries(m,'',query,filter);if(m==='transport')return transportList(normalizeFilter(filter).status);return list(m,query,filter);}
function shell(m,body){
  const roleTabs={
    MASTER:[['tasks','任務','task'],['reports','單據','file']],
    TL:[['dispatch','派工','calendar'],['calls','業務','task']],
    CR:[['calls','業務','task'],['reports','單據','file']]
  };
  const nav=[['home','工作台','home'],...roleTabs[db.role],['me','我的','user']];
  const editing=m==='edit';
  const atTab=nav.some(([key])=>key===m);
  const back=editing?formOrigin||'#/tasks/'+encodeURIComponent(id):'#/home';
  app.innerHTML=`<div class="phone-shell${editing?' is-editing':''}"><header${m==='home'?' class="home-head"':''}>
    ${atTab?'':`<a href="${esc(back)}" aria-label="返回">${icon('back')}</a>`}
    <span class="mobile-wordmark"><span class="mobile-brand-mark" aria-hidden="true">EC</span><span>ECInfo</span></span>
    <span class="header-title">${pageTitle(m)}</span><button type="button" class="lang-toggle" data-lang-toggle aria-label="切換語言">${window.ecI18n?.get?.()==='zh-CN'?'简':'繁'}</button><a class="bell" href="#/messages" aria-label="消息">${icon('bell')}${db.messages.some(m=>!m.read)?'<b></b>':''}</a></header>
    <div class="review-strip ${m==='home'?'home-strip':''}"><span>${linkMode?'評審原型 · PC 聯調':'評審原型 · 隔離 Mock'}</span>
      <button type="button" data-ui="roles" class="role-select-trigger" role="combobox" aria-label="切換評審身份" aria-expanded="false" aria-haspopup="listbox">${esc(roles[db.role][0])} ⇄</button></div>
    <main>${body}</main>
    ${editing?'':`<nav aria-label="底部導航">${nav.map(([key,label,image])=>`<a href="#/${key}" class="${m===key?'active':''}">${icon(image)}<span>${label}</span></a>`).join('')}</nav>`}</div>`;
}
function render(){selectOverlay.close(false);const oldScroll=sheet.active&&!['preview','filter'].includes(sheet.kind)?sheet.body.scrollTop:0;sheet.hide();[module,id,branchKey]=route();displayedHash=location.hash||'#/home';
if(module==='edit'){
  if(!formOrigin.split('/').includes(encodeURIComponent(id)))formOrigin='#/tasks/'+encodeURIComponent(id);
  const t=editorTicket(), canEdit=canRoute(module)&&t&&(editable(t)||canRevise(t));
  const revised=canEdit&&canRevise(t), source=canEdit?editorSource(t,revised):{};
  shell('edit',canEdit?editor(t,source,revised):note('此工單目前不可編輯。'));
  if(canEdit)bindEditor(t,source,revised);
  enhancePickers();return;
}
if(!id){shell(module,mainBody(module));enhancePickers();return;}
if(!allowed(background.module)||background.module==='edit')background={hash:'#/'+module,module,query:'',filter:'全部',scroll:0};
const savedQuery=query,savedFilter=filter;query=background.query;filter=background.filter;shell(background.module,mainBody(background.module));query=savedQuery;filter=savedFilter;window.scrollTo(0,background.scroll);
let body;if(!canRoute(module))body=note('此身份沒有此頁面的權限。');else if(module==='quotes')body=id.startsWith('request-')?requestDetail(Number(id.slice(8))):quotes(id);else if(module==='messages')body=messageDetail(Number(id));else if(module==='materials')body=boundaries(module,id);else if(module==='transport')body=transportDetail(transportTasks().find(t=>t.id===id));else{const t=ticket();body=t?detail(t,module,module==='reports'?branchKey:''):empty('此記錄不在你的工作範圍');}
sheet.open({title:pageTitle(module)+'詳情',html:body,kind:module==='dispatch'?'form':'detail'});
const action=sheet.body.querySelector('.actionbar');if(action){sheet.footer.replaceChildren(...action.childNodes);sheet.footer.hidden=false;action.remove();}else{const quick=[...sheet.body.querySelectorAll('[data-action=call-note],[data-action=call-quote]')];if(quick.length){sheet.footer.replaceChildren(...quick);sheet.footer.hidden=false;}}
sheet.body.scrollTop=oldScroll;
if(module==='transport')bindTransport();
enhancePickers();}
function closeDetail(){if(id&&module!=='edit'){if(canGoBack){canGoBack=false;history.back();}else{history.replaceState(null,'',background.hash);query=background.query;filter=background.filter;render();window.scrollTo(0,background.scroll);}}else sheet.hide();}
async function navigate(){const target=location.hash||'#/home';if(target===displayedHash)return;saveView();if(selectOverlay.popup){selectOverlay.close();history.replaceState(null,'',displayedHash);canGoBack=false;return;}
if(sheet.pending){history.replaceState(null,'',displayedHash);sheet.answer('stay');return;}
if(sheet.frames.length){history.replaceState(null,'',displayedHash);await sheet.back();return;}
if(module==='edit'&&dirty){history.replaceState(null,'',displayedHash);const answer=await sheet.ask('離開現場表單？','表單目前有未儲存的現場資料',[['save','儲存草稿並離開'],['leave','放棄修改'],['stay','繼續編輯']],{tone:'warning',icon:'task',note:'可以先儲存草稿，下次返回時繼續填寫。'});if(answer==='stay')return;if(answer==='save'&&!stash()){toast(storageProblem||'草稿未能儲存');return;}dirty=false;history.replaceState(null,'',target);}
else if(sheet.active&&sheet.dirty){history.replaceState(null,'',displayedHash);if(!await sheet.mayLeave())return;history.replaceState(null,'',target);}
const [next,nextId]=route();if(next==='edit'){formFromDetail=Boolean(id&&module!=='edit');formOrigin=displayedHash;history.replaceState({ecFormOrigin:formOrigin},'',target);remember();}
else if(next==='transport'&&nextId&&id){const v=views[db.role+':transport'];background={hash:'#/transport',module:'transport',query:'',filter:v?.filter||'全部',scroll:0};canGoBack=false;remember();}
else if(nextId&&module!=='edit'&&!id){background={hash:displayedHash,module,query,filter,scroll:sheet.active?sheet.scrollY:window.scrollY};canGoBack=true;remember();}
else if(!nextId){const v=views[db.role+':'+next];query=target===background.hash?background.query:v?.query||'';filter=target===background.hash?background.filter:v?.filter||'全部';}
const closedHash=displayedHash;dirty=false;render();if(!nextId&&target===background.hash){window.scrollTo(0,background.scroll);document.querySelector(`a[href="${CSS.escape(closedHash)}"]`)?.focus({preventScroll:true});}else if(next==='edit'||!nextId)window.scrollTo(0,views[db.role+':'+next]?.scroll||0);}
function requestDetail(i){const r=db.quoteRequests[i];return r?`<section class="panel"><h3>${esc(r.ticketId)}</h3><p>${esc(r.text)}</p>${note('公共報價待辦（演示），正式接手與版本操作保留 PC。')}</section>`:empty('找不到報價需求');}
function messageDetail(i){const m=db.messages[i];return m?`<section class="panel"><p>${esc(m.text)}</p><p>${m.read?'已讀':'未讀'}</p><div class="actionbar"><button type="button" class="primary" data-read="${i}">標記已讀</button></div></section>`:empty('找不到消息');}
function enhancePickers(){enhanceSelects();}
function openListFilters() {
  sheet.open({
    title:'篩選', kind:'filter', guard:false, html:renderFilterFields(module,module==='home'?{scope:homeScope}:filter),
    footer:'<button type="button" class="secondary" data-ui="clear-filters">清除篩選</button><button type="button" class="primary" data-ui="apply-filters">套用</button>'
  });
  enhanceSelects(sheet.body);
}
function updateListFilters(nextFilter) {
  filter = nextFilter;
  saveView();
  render();
}
function switchRole(choice){const[role,person]=String(choice).split('::');if(!MOBILE_ROLES.includes(role))return toast('身份不可用');saveView();homeScope='mine';homeQuery='';homeTab='today';query='';filter='全部';sheet.hide();if(person)setIdentity(role,person);db.role=role;save();background={hash:'#/home',module:'home',query:'',filter:'全部',scroll:0};remember();history.replaceState(null,'','#/home');render();window.scrollTo(0,0);}
function showAcceptSuccess(t){
  sheet.open({title:'已接單',kind:'confirm',guard:false,nested:true,html:`<div class="sheet-confirm">
    <div class="sheet-confirm-badge success">${icon('check')}</div>
    <p class="sheet-confirm-text">已成功接單，下一步到場打卡</p>
    <div class="sheet-confirm-context">
      <div><span>工單</span><strong>${esc(t.id)}</strong></div>
      <div><span>客戶</span><strong>${esc(t.customer)}</strong></div>
      <div><span>目前狀態</span><strong>待處理</strong></div>
    </div>
    <p class="sheet-confirm-note">到達現場後，在工單詳情點「記錄到場」，系統會記錄到場時間。</p>
  </div>`,footer:`<button type="button" class="secondary" data-accept-later>稍後處理</button><button type="button" class="primary" data-accept-start>立即開始</button>`});
  document.querySelector('[data-accept-later]')?.addEventListener('click',()=>{sheet.hide();location.hash='#/tasks';});
  document.querySelector('[data-accept-start]')?.addEventListener('click',()=>{sheet.close();});
}
async function showRoles(anchor){if(module==='edit'&&dirty){const a=await sheet.ask('切換身份前處理草稿','目前現場表單尚未儲存',[['save','儲存草稿'],['leave','放棄修改'],['stay','繼續編輯']],{tone:'warning',icon:'user',note:'儲存草稿後仍可切換身份，返回時再繼續填寫。'});if(a==='stay')return;if(a==='save'&&!stash())return toast(storageProblem);dirty=false;}
const catalog=identityOptions();
const roleList=[];
catalog.forEach(o=>{const hit=roleList.find(r=>r.role===o.role);if(hit)hit.count++;else roleList.push({role:o.role,count:1});});
const pickPerson=role=>{
  const people=catalog.filter(o=>o.role===role);
  new SearchableSelect({anchor,label:'選擇人員',value:db.role===role?db.role+'::'+roles[role][1]:'',options:[{value:'__back__',label:'‹ 返回選擇角色'},...people.map(o=>({value:o.role+'::'+o.person,label:o.person+(o.area?'（'+o.area+'）':'')}))],onChange:value=>{if(value==='__back__'){showRoles(anchor);return;}switchRole(value);}}).open();
};
new SearchableSelect({anchor,label:'選擇角色',value:db.role,options:roleList.map(r=>({value:r.role,label:roles[r.role][0]+'（'+r.count+'）'})),onChange:pickPerson}).open();}
function editorSource(t,revised){
  const key=t.draftKey||t.id;
  const draft=db.drafts[revised?key+'::revision':key];
  if(draft)return draft;
  if(!revised)return t.report||{};
  const report=reportData(ticket(),t.branchKey);
  const {draft:unused,...source}=report;
  return {...source,cpNo:t.cpNo||source.cpNo||source.no,serviceReportNo:t.serviceReportNo||source.serviceReportNo||source.no,wizardStep:0};
}
function openSheetEditor(key,revised=false){
  const root=ticket(), work=key?branchTicket(root,key):root;
  if(!work||!(revised?canRevise(work):editable(work)))return toast('此工單目前不可編輯。');
  const source=editorSource(work,revised);
  if(!sheet.open({title:revised?'編輯 '+work.reportKind+' 報告':'填寫 '+work.reportKind+' 現場記錄',
    html:editor(work,source,revised),kind:'editor',nested:true}))return;
  sheetEditor={key,revised};
  const bar=sheet.body.querySelector('.wizard-footer');
  sheet.footer.replaceChildren(...bar.childNodes);bar.remove();sheet.footer.hidden=false;
  bindEditor(work,source,revised);
  enhancePickers();
}
function wizardControl(selector){
  return (sheetEditor?sheet.panel:document.querySelector('#reportForm')).querySelector(selector);
}
function showReportSuccess(t,number,kind,revised=false){
  if(!sheetEditor){
    let detailHash=formOrigin;
    if(!detailHash.split('/').includes(encodeURIComponent(t.id)))detailHash='#/tasks/'+encodeURIComponent(t.id);
    history.replaceState(null,'',detailHash);
    canGoBack=false;
    render();
  }
  sheet.open({title:revised?'報告已更新':'提交成功',html:successReport(t,number,kind),kind:'success',guard:false,
    footer:`<button type="button" class="secondary" data-action="return-task">返回任務</button>
      <a class="primary" href="#/transport/${encodeURIComponent(t.id)}">填報本次車資</a>`});
}
function collect(){
  const form=document.querySelector('#reportForm');
  const data=new FormData(form);
  const fields=Object.fromEntries(data);
  const missing=fields.cpType!=='實體完工紙'&&Boolean(fields.signaturePending);
  return {...legacyTransport,...fields,...media,srSystems:data.getAll('srSystems'),srObjectives:data.getAll('srObjectives'),
    signaturePending:missing,missingSignatureReason:missing?fields.missingSignatureReason.trim():'',
    signedBy:missing?'':fields.signedBy,signature:missing||fields.cpType==='實體完工紙'?'':media.signature,
    quoteLines:fields.instantQuote||fields.needQuote==='yes'?media.quoteLines:[],wizardStep};
}
function stash(){
  const form=document.querySelector('#reportForm'), t=editorTicket();
  if(!form||!t)return false;
  const key=t.draftKey||t.id;
  db.drafts[form.dataset.revised==='true'?key+'::revision':key]=structuredClone(collect());
  return save();
}
function setWizardStep(step,{scroll=true,clear=true}={}){
  wizardStep=Math.min(2,Math.max(0,Number(step)||0));
  const form=document.querySelector('#reportForm');
  form.querySelectorAll('[data-wizard-page]').forEach(panel=>{panel.hidden=Number(panel.dataset.wizardPage)!==wizardStep;});
  form.querySelectorAll('[data-wizard-step]').forEach(button=>{
    if(Number(button.dataset.wizardStep)===wizardStep)button.setAttribute('aria-current','step');
    else button.removeAttribute('aria-current');
  });
  wizardControl('[data-wizard-move="-1"]').hidden=wizardStep===0;
  wizardControl('[data-wizard-move="1"]').hidden=wizardStep===2;
  wizardControl('[data-wizard-submit]').hidden=wizardStep!==2;
  if(clear)form.querySelector('#formError').hidden=true;
  if(scroll){if(sheetEditor)sheet.body.scrollTop=0;else window.scrollTo(0,0);}
}
function renderQuoteLines(){
  const form=document.querySelector('#reportForm');
  const instant=Boolean(form.elements.instantQuote?.checked);
  const required=instant||form.elements.needQuote?.value==='yes';
  const general=form.querySelector('[data-general-quote]');
  const destination=form.querySelector(instant?'[data-instant-lines]':'[data-general-lines]');
  const fields=form.querySelector('[data-quote-fields]');
  if(!fields)return;
  if(fields.parentElement!==destination)destination.append(fields);
  general.hidden=instant;
  fields.hidden=!required;
  fields.querySelector('[data-instant-title]').hidden=!instant;
  if(instant&&!media.quoteLines.length)media.quoteLines.push({name:'',model:'',location:''});
  fields.querySelector('#quoteLines').innerHTML=media.quoteLines.map((line,i)=>`<div class="report-line" role="group" aria-label="${instant?'維修項目':'報價項目'} ${i+1}"><h4>${instant?'維修項目':'報價項目'} ${i+1}</h4>
    ${[['name','名稱'],['model','型號'],['location','位置']].map(([key,label])=>`<label>${label}${required?'<span class="req" aria-hidden="true">*</span>':''}<input data-line="${i}" data-key="${key}" value="${esc(line[key])}" ${required?'required':''}></label>`).join('')}
    ${!instant||media.quoteLines.length>1?`<button type="button" data-remove-line="${i}">移除此項</button>`:''}</div>`).join('');
}
function mediaRender(){
  document.querySelectorAll('.ba-slots').forEach(container=>{
    const kind=container.dataset.kind, limit=Number(container.dataset.count);
    const photos=media.photos.filter(photo=>photo.kind===kind);
    const accept=kind.endsWith('正本')?'image/jpeg,image/png,image/webp,application/pdf':'image/jpeg,image/png,image/webp';
    container.innerHTML=Array.from({length:limit},(_,i)=>{
      const photo=photos[i];
      if(!photo)return `<label class="ba-slot ba-empty"><input type="file" accept="${accept}" data-photo-kind="${kind}" hidden><span>+</span><small>${kind}</small></label>`;
      const idx=media.photos.indexOf(photo);
      return `<div class="ba-slot ba-filled">${photo.pdf?`<a href="${esc(photo.url)}" download="${esc(photo.name)}">PDF</a>`:/^(?:data:image\/(?:png|jpeg|webp|gif|avif|bmp);base64,|samples\/)/i.test(photo.url)?`<img src="${esc(photo.url)}" alt="${esc(photo.name)}">`:`<small>${esc(photo.name||'已附檔案')}</small>`}<button type="button" data-remove-photo="${idx}" aria-label="移除檔案">×</button></div>`;
    }).join('');
  });
  renderQuoteLines();
}
function refreshSigning(){
  const form=document.querySelector('#reportForm');
  const physical=form.elements.cpType?.value==='實體完工紙';
  const pending=form.elements.signaturePending.checked;
  form.querySelector('[data-electronic-sign]').hidden=physical;
  form.querySelector('[data-physical-sign]').hidden=!physical;
  form.querySelector('[data-sign-pad]').hidden=pending;
  form.querySelector('[data-sign-pending]').hidden=!pending;
  const cpHelp=form.querySelector('[data-cp-instructions]');
  if(cpHelp){
    cpHelp.textContent=physical?'請上傳含客戶簽名或蓋章的實體完工紙正本。':'請在提交步驟由客戶手寫簽名，亦可附上已簽正本。';
    form.querySelector('[data-photo-required="CP正本"]').innerHTML=physical?'<span class="req" aria-hidden="true">*</span>':'<span class="ui-optional">選填</span>';
  }
  const submit=wizardControl('[data-wizard-submit]');
  const revised=form.dataset.revised==='true';
  form.elements.signedBy.closest('label').hidden=pending;
  submit.textContent=revised?'儲存報告':`提交 ${editorTicket().reportKind}`;
  submit.hidden=wizardStep!==2;
}
function bindEditor(t,d,revised=false){
  const form=document.querySelector('#reportForm');
  form.dataset.revised=String(revised);
  legacyTransport=Object.fromEntries(['transportFee','transportMode','receipt'].filter(key=>d[key]!=null).map(key=>[key,d[key]]));
  media=structuredClone({photos:d.photos||[],signature:d.signature||'',quoteLines:d.quoteLines||[],cpPhotos:d.cpPhotos||[]});
  const c=form.querySelector('#signature'),ctx=c.getContext('2d');
  ctx.strokeStyle='#122d45';ctx.lineWidth=3;ctx.lineCap='round';
  if(/^(?:data:image\/(?:png|jpeg|webp);base64,|samples\/)/i.test(media.signature)){const original=media.signature,img=new Image();img.onload=()=>{if(c.isConnected&&media.signature===original)ctx.drawImage(img,0,0,c.width,c.height);};img.src=original;}
  c.addEventListener('pointerdown',e=>{drawing=true;c.setPointerCapture(e.pointerId);const r=c.getBoundingClientRect();ctx.beginPath();ctx.moveTo((e.clientX-r.left)*c.width/r.width,(e.clientY-r.top)*c.height/r.height);});
  c.addEventListener('pointermove',e=>{if(!drawing)return;const r=c.getBoundingClientRect();ctx.lineTo((e.clientX-r.left)*c.width/r.width,(e.clientY-r.top)*c.height/r.height);ctx.stroke();media.signature=c.toDataURL();markEditorDirty();});
  c.addEventListener('pointerup',()=>{drawing=false;});
  c.addEventListener('pointercancel',()=>{drawing=false;});
  const paid=form.elements.fieldPaid;
  if(paid){
    const panel=form.querySelector('[data-field-payment]');
    const updatePayment=()=>{panel.hidden=!paid.checked;panel.querySelectorAll('input,select,textarea,.compact-select').forEach(control=>{control.disabled=!paid.checked;});};
    paid.addEventListener('change',updatePayment); updatePayment();
  }
  form.elements.signaturePending.addEventListener('change',refreshSigning);
  form.elements.instantQuote?.addEventListener('change',renderQuoteLines);
  form.elements.needQuote?.addEventListener('change',renderQuoteLines);
  form.addEventListener('change',event=>{
    if(event.target.value==='Others')refreshOtherFields(form);
  });
  refreshOtherFields(form);
  (sheetEditor?sheet.panel:form).querySelectorAll('[data-wizard-step],[data-wizard-move]').forEach(button=>button.addEventListener('click',()=>{
    setWizardStep(button.dataset.wizardStep??wizardStep+Number(button.dataset.wizardMove));
    refreshSigning();
    if(button.dataset.wizardMove)form.querySelector('[aria-current=step]')?.focus({preventScroll:true});
  }));
  form.addEventListener('submit',event=>{event.preventDefault();if(wizardStep===2)submitReport(t,revised);});
  setWizardStep(d.wizardStep,{scroll:false}); refreshSigning(); mediaRender();
}
function reportError(message,step=wizardStep){
  setWizardStep(step,{clear:false}); refreshSigning();
  if(step===2)document.querySelector('.instant-repair')?.setAttribute('open','');
  const error=document.querySelector('#formError');
  error.textContent=message; error.hidden=false;
  error.scrollIntoView({block:'center'});
}
function validateReport(t,d,srNumber,revised){
  const cp=t.reportKind==='CP', physical=cp&&d.cpType==='實體完工紙';
  if(!d.serviceDate)return [0,'請填寫服務日期。'];
  if(!d.srSystems.length)return [0,'請選擇系統。'];
  if(!d.srObjectives.length)return [0,'請選擇工作目的。'];
  if(!d.completedWork.trim()||!d.faultResult.trim())return [0,'請填妥工作內容及跟進事項。'];
  if(revised)return null;
  if(cp&&t.warehouseReadiness==='stage')return [0,'本階段已放行，整單仍在進行中。請待倉庫確認全部備齊後提交最終 CP。'];
  if(cp&&!String(d.cpNo||'').trim())return [0,'請填寫 CP 編號。'];
  if(!cp&&linkMode&&!srNumber)return [0,'請填寫 SR 編號。'];
  if(!cp&&srNumber&&srNumber!==t.serviceReportNo&&!/^\d{6,7}$/.test(srNumber.replace(/^SR-/i,'')))return [0,'SR 編號請填寫 6 至 7 位數字。'];
  if(cp&&['Before','After'].some(k=>!d.photos.some(p=>p.kind===k)))return [1,'CP 需附施工前及施工後照片。'];
  if(physical&&!d.photos.some(p=>p.kind==='CP正本'))return [1,'請上傳已簽署或蓋章的實體完工紙正本。'];
  if(!d.needQuote&&!d.instantQuote)return [2,'請選擇是否需要報價。'];
  if(d.signaturePending&&!d.missingSignatureReason)return [2,'請填寫缺簽原因說明。'];
  if(!physical&&!d.signaturePending&&(!d.signedBy.trim()||!d.signature))return [2,'請輸入簽署人及請客戶手寫簽名，或勾選缺簽並填寫原因。'];
  if(d.instantQuote&&!d.fieldPaid)return [2,'請先登記現場收款，方可轉後補報價。'];
  if(d.fieldPaid&&(!Number.isFinite(Number(d.fieldAmount))||Number(d.fieldAmount)<0.01||!/^\d+(\.\d{1,2})?$/.test(d.fieldAmount)||!workflow.paymentMethods.includes(d.fieldMethod)))return [2,'請填寫實收金額（最多兩位小數）及收款方式。'];
  if((d.instantQuote||d.needQuote==='yes')&&(!d.quoteLines.length||d.quoteLines.some(l=>!l.name.trim()||!l.model.trim()||!l.location.trim())))return [2,'需報價時，請填妥每項名稱、型號及位置。'];
  return null;
}
function saveOrdinaryReport(t,d,reportNo,completedAt){
  t.report=structuredClone({...d,completedAt});
  Object.assign(t,reportExtras(d));
  Object.assign(t,{serviceDate:d.serviceDate,completedWork:d.completedWork,faultResult:d.faultResult,
    beforeServicePhotos:d.photos.filter(p=>p.kind==='Before').map(p=>p.url),
    afterServicePhotos:d.photos.filter(p=>p.kind==='After').map(p=>p.url)});
  if(t.reportKind==='CP'){
    Object.assign(t,{cpNo:reportNo,cpType:d.cpType||'電子完工紙',cpCompletionDate:completedAt.slice(0,10),cpSignature:d.signature,
      cpSourceImage:d.photos.find(p=>p.kind==='CP正本')?.url,cpPhotos:d.cpPhotos||[],cpStatus:'已完成',cpSubmittedAt:completedAt});
  }else{
    if(reportNo)t.serviceReportNo=reportNo;
    Object.assign(t,{srSystems:d.srSystems,srObjectives:d.srObjectives,signature:d.signature,srSourceImage:d.photos.find(p=>p.kind==='SR正本')?.url});
  }
  Object.assign(t,{submitted:true,status:'已完成',completedAt,mobileCompletionEvidence:{
    kind:t.reportKind,submittedAt:completedAt,missingSignatureReason:d.missingSignatureReason,hasDocument:t.reportKind==='CP'?Boolean(t.cpNo&&(t.cpSourceImage||d.signature)):Boolean(d.signature||t.srSourceImage),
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
function reportExtras(d){
  return {srSystemOther:d.srSystemOther||'',srObjectiveOther:d.srObjectiveOther||'',customerSatisfaction:d.customerSatisfaction||''};
}
function saveRevision(root,t,d){
  const key=t.branchKey;
  const original=key?root.branchReports?.[key]:root.report;
  const changes={serviceDate:d.serviceDate,completedWork:d.completedWork,faultResult:d.faultResult,materialUse:d.materialUse,
    srSystems:d.srSystems,srObjectives:d.srObjectives,photos:d.photos,...reportExtras(d)};
  const report={...original,...changes,revisedAt:new Date().toISOString()};
  if(key){
    const previous=root.workBranches[key];
    root.__branchChange={key,previous};
    root.workBranches[key]={...previous,
      hasAfterPhoto:previous.hasAfterPhoto||d.photos.some(photo=>photo.kind==='After'),
      hasDocument:previous.hasDocument||d.photos.some(photo=>photo.kind===t.reportKind+'正本')};
    (root.branchReports ||= {})[key]=report;
  }else{
    root.__reportRevision=true;
    root.report=report;
    const {photos,materialUse,...top}=changes;
    Object.assign(root,top,{
      beforeServicePhotos:photos.filter(photo=>photo.kind==='Before').map(photo=>photo.url),
      afterServicePhotos:photos.filter(photo=>photo.kind==='After').map(photo=>photo.url)
    });
  }
  return log(root,t.reportKind+' 報告已修正');
}
function submitReport(t,revised){
  const root=ticket(), fresh=editorTicket();
  if(!root||!fresh||!(revised?canRevise(fresh):editable(fresh)))return toast('沒有提交權限');
  const d=collect();
  const srNumber=String(d.serviceReportNo||'').trim();
  const error=validateReport(t,d,srNumber,revised);
  if(error)return reportError(error[1],error[0]);
  const draftKey=t.draftKey||t.id;
  if(revised){
    const number=reportData(root,t.branchKey).no;
    if(!saveRevision(root,t,d))return reportError(storageProblem);
    delete db.drafts[draftKey+'::revision'];save();
    dirty=false;sheet.dirty=false;showReportSuccess(root,number,t.reportKind,true);return;
  }
  const reportNo=t.reportKind==='CP'?d.cpNo.trim():srNumber===t.serviceReportNo?srNumber:srNumber.replace(/^SR-/i,'');
  const completedAt=new Date().toISOString();
  if(t.branchKey){
    const previous=root.workBranches[t.branchKey];
    root.__branchChange={key:t.branchKey,previous};
    root.workBranches[t.branchKey]={...previous,status:'已完成',reportNo,completedAt,
      missingSignatureReason:d.missingSignatureReason,hasDocument:!d.signaturePending,hasAfterPhoto:d.photos.some(photo=>photo.kind==='After')};
    workflow.applyComboStatus(root);
    root.submitted=true;
    (root.branchReports ||= {})[t.branchKey]=structuredClone({...d,completedAt});
  }else saveOrdinaryReport(root,d,reportNo,completedAt);

  if(d.needQuote==='yes'&&!d.instantQuote){
    db.quoteRequests.push({ticketId:root.id,text:d.quoteLines.map(l=>`${l.name}／${l.model}／${l.location}`).join('；')});
  }
  const followUp=d.instantQuote?'；已登記現場收款並轉後補歸檔':d.fieldPaid?'；已登記現場收款':d.needQuote==='yes'?'；需報價已轉公共待辦':'';
  const reportLabel=t.branchKey?workflow.branches[t.branchKey].name+' '+t.reportKind:t.reportKind;
  if(!log(root,`${reportLabel} 已提交，本次工作已完成（提交即完工，無須主管再確認）${followUp}${d.signaturePending?'；缺簽原因：'+d.missingSignatureReason:''}`))return reportError(storageProblem);
  if (linkMode) {
    try { globalThis.ecNoticeStore.mobileCompleted(root,{reportKind:t.reportKind,reportNo,branchKey:t.branchKey,completedAt}); }
    catch { toast('工單已完成，通知未能寫入本機儲存'); }
  }
  delete db.drafts[draftKey];
  save();
  dirty=false;sheet.dirty=false;
  showReportSuccess(root,reportNumber(t.reportKind,reportNo),t.reportKind);
}
async function readPhoto(file,allowPdf=false,anyImage=false){
  const pdf=file.type==='application/pdf';
  const image=anyImage?file.type.startsWith('image/'):['image/jpeg','image/png','image/webp'].includes(file.type);
  if(!image&&!(pdf&&allowPdf))throw Error(allowPdf?'請選擇圖片或 PDF 檔案':'請選擇 JPG、PNG 或 WebP 圖片');
  if(file.size>(pdf?5:2)*1024*1024)throw Error(pdf?'PDF 大於 5 MB':'圖片大於 2 MB');
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onerror=()=>reject(Error('無法讀取檔案，請重新選取'));
    reader.onload=()=>resolve({name:file.name,url:reader.result,pdf});
    reader.readAsDataURL(file);
  });
}
function markEditorDirty(){
  dirty=true;
  if(sheetEditor)sheet.dirty=true;
}
function refreshOtherFields(form){
  form.querySelectorAll('[data-other-for]').forEach(label=>{
    const show=form.querySelector(`[name="${label.dataset.otherFor}"][value="Others"]`).checked;
    label.hidden=!show;
    label.querySelector('input').disabled=!show;
  });
}
function applySrRecognition(photo,form=document.querySelector('#reportForm')){
  if(!form?.isConnected||!form.elements.serviceReportNo)return;
  if(!form.elements.serviceReportNo.readOnly)form.elements.serviceReportNo.value='310889';
  const systems=new Set(['CCTV','Access Control']);
  form.querySelectorAll('[name=srSystems]').forEach(chip=>chip.checked=systems.has(chip.value));
  form.querySelectorAll('[name=srObjectives]').forEach(chip=>chip.checked=chip.value==='Routine Check');
  form.elements.completedWork.value='完成閉路電視及門禁例行檢查，已測試錄影、開門及警報訊號。';
  form.elements.faultResult.value='無。設備運作正常。';
  media.photos=[...media.photos.filter(item=>item.kind!=='SR正本'),{...photo,kind:'SR正本'}];
  const result=form.querySelector('[data-ocr-result]');
  result.textContent='已自動識別 SR 內容並預填以下欄位，所有欄位均可人工核對修改。';
  result.hidden=false;
  refreshOtherFields(form);markEditorDirty();mediaRender();
}
function dictate(button){
  const input=document.querySelector('#reportForm').elements[button.dataset.dictate];
  const fallback=()=>append(button.dataset.dictate==='completedWork'?'已檢查設備並完成現場測試。':'下次巡檢時再核對設備運作。',true);
  const append=(text,example=false)=>{
    if(!input.isConnected)return;
    input.value=[input.value.trim(),text.trim()].filter(Boolean).join('\n').slice(0,input.maxLength);
    input.dispatchEvent(new Event('input',{bubbles:true}));input.focus();
    if(example)toast('已加入示例聽寫文字，可按需要修改。');
  };
  const recognitionType=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!recognitionType||navigator.webdriver){fallback();return;}
  let recognition;
  try{
    recognition=new recognitionType();
    recognition.lang='zh-HK';recognition.interimResults=false;
    recognition.onresult=event=>append([...event.results].map(result=>result[0].transcript).join(' '));
    recognition.onerror=()=>fallback();
    recognition.onend=()=>{button.disabled=false;button.textContent='🎤 語音輸入';};
    recognition.start();
    button.disabled=true;button.textContent='聆聽中…';
  }catch{fallback();}
}
function bindTransport(){
  const form=sheet.body.querySelector('#transportForm');
  const t=transportTasks().find(record=>record.id===id);
  if(!form||!t)return;
  let receipt=recordFor(t).receipt;
  const receiptBlock=form.querySelector('[data-taxi-receipt]');
  const error=form.querySelector('[data-transport-error]');
  const update=()=>{
    receiptBlock.hidden=form.elements.transportMode.value!=='Taxi';
    form.querySelector('[data-receipt-preview]').innerHTML=receipt&&receipt.url?receiptView(receipt):'';
    error.hidden=true;
  };
  form.elements.transportMode.addEventListener('change',update);
  const input=form.querySelector('#transportReceipt');
  form.querySelector('[data-transport-receipt]').onclick=()=>input.click();
  form.querySelector('[data-sample-receipt]').onclick=()=>{
    receipt={name:'的士收據示例',url:'samples/taxi-receipt.png'};
    sheet.dirty=true;update();
  };
  input.onchange=async()=>{
    if(!input.files?.length)return;
    try{const photo=await readPhoto(input.files[0]);if(form.isConnected){receipt=photo;sheet.dirty=true;update();}}
    catch(reason){error.textContent=reason.message;error.hidden=false;}
    finally{input.value='';}
  };
  form.onsubmit=event=>{
    event.preventDefault();
    const mode=form.elements.transportMode.value;
    const value=form.elements.transportFee.value;
    const amount=Number(value);
    const message=!modes.some(([key])=>key===mode)?'請選擇交通方式。':
      !/^\d+(?:\.\d{1,2})?$/.test(value)||amount>99999?'請填寫有效車資（最多兩位小數）。':
      mode==='Taxi'&&!receipt?'乘搭的士必須附上收據。':'';
    if(message){error.textContent=message;error.hidden=false;return;}
    if(!submitTransport(t,mode,amount,mode==='Taxi'?receipt:null)){
      error.textContent=storageProblem||'這筆車資目前未能提交。';error.hidden=false;return;
    }
    sheet.dirty=false;render();toast('車資已提交');
  };
  update();
}
document.addEventListener('input',e=>{
  if(e.target.closest('.select-popover')||e.target.dataset.filterField)return;
  if(e.target.hasAttribute('data-assignment-search')){updateRoster(e.target.closest('[data-assignment]'));return;}
  if(e.target.id==='search'){
    query=e.target.value;saveView();const pos=e.target.selectionStart;render();
    const input=document.querySelector('#search');input?.focus();input?.setSelectionRange(pos,pos);
  }else if(e.target.id==='homeSearch'){
    homeQuery=e.target.value;const pos=e.target.selectionStart;render();
    const input=document.querySelector('#homeSearch');input?.focus();input?.setSelectionRange(pos,pos);
  }else if(e.target.closest('#reportForm')){
    const error=document.querySelector('#formError');
    if(error)error.hidden=true;
    markEditorDirty();
    if(e.target.dataset.line!==undefined)media.quoteLines[e.target.dataset.line][e.target.dataset.key]=e.target.value;
  }
});
async function supplement(t,key,file){
  const report=reportData(t,key);
  const branch=key?branchTicket(t,key):t;
  if(!report?.submitted || !(ownsTask(branch)||['TL','CR'].includes(db.role)))return toast('沒有補傳這份單據的權限');
  const photo=await readPhoto(file,true);
  photo.kind=report.kind+'正本';
  const source=key?(t.branchReports ||= {})[key]||{}:t.report||{};
  const next={...source,signaturePending:false,photos:[...(source.photos||[]).filter(item=>item.kind!==photo.kind),photo]};
  if(key){
    const previous=t.workBranches[key];
    t.__branchChange={key,previous};
    t.workBranches[key]={...previous,hasDocument:true};
    t.branchReports[key]=next;
  }else{
    t.report=next;
    t.mobileCompletionEvidence={...t.mobileCompletionEvidence,kind:report.kind,
      submittedAt:t.mobileCompletionEvidence?.submittedAt||report.completedAt||new Date().toISOString(),
      hasDocument:true,hasAfterPhoto:report.photos.some(item=>item.kind==='After')};
  }
  if(log(t,report.kind+' 已補傳簽署正本')){sheet.dirty=false;render();toast('已儲存簽署正本');}
  else toast(storageProblem);
}
document.addEventListener('change',async e=>{
  const input=e.target;
  if(!input.files?.length)return;
  const file=input.files[0];
  const activeForm=input.closest('#reportForm');
  try{
    if(input.hasAttribute('data-report-document')){
      const t=ticket();
      if(t)await supplement(t,input.dataset.reportDocument,file);
      return;
    }
    if(!activeForm)return;
    if(input.id==='srOcrImage'){
      const photo=await readPhoto(file,true,true);
      if(input.isConnected)applySrRecognition(photo,activeForm);
      return;
    }
    if(input.dataset.photoKind){
      const kind=input.dataset.photoKind;
      const limit=Number(input.closest('.ba-slots').dataset.count);
      if(media.photos.filter(photo=>photo.kind===kind).length>=limit)return;
      const photo=await readPhoto(file,kind.endsWith('正本'));
      if(!input.isConnected||document.querySelector('#reportForm')!==activeForm)return;
      media.photos.push({...photo,kind,name:kind+' · '+photo.name});
    }else return;
    markEditorDirty();mediaRender();
  }catch(error){toast(error.message);}
  finally{input.value='';}
});
document.addEventListener('click',async e=>{
  const b=e.target.closest('button');
  if(!b)return;
  const t=ticket();
  if(b.dataset.read!==undefined){db.messages[b.dataset.read].read=true;save();sheet.dirty=false;render();return;}
  if(b.dataset.cpType!==undefined){
    document.querySelector('#reportForm').elements.cpType.value=b.dataset.cpType;
    document.querySelectorAll('[data-cp-type]').forEach(x=>{
      const selected=x===b;
      x.classList.toggle('primary',selected);x.classList.toggle('secondary',!selected);x.setAttribute('aria-pressed',String(selected));
    });
    markEditorDirty();refreshSigning();return;
  }
  if(b.dataset.removePhoto!==undefined){media.photos.splice(Number(b.dataset.removePhoto),1);markEditorDirty();mediaRender();return;}
  if(b.dataset.removeLine!==undefined){media.quoteLines.splice(Number(b.dataset.removeLine),1);markEditorDirty();mediaRender();return;}
  if(b.dataset.dictate){dictate(b);return;}
  const roster=b.closest('[data-assignment]');
  if(roster&&b.dataset.assignmentFilter){
    roster.querySelectorAll('[data-assignment-filter]').forEach(control=>control.setAttribute('aria-pressed',String(control===b)));
    updateRoster(roster);return;
  }
  if(roster&&b.dataset.assignmentChoice){
    roster.querySelectorAll('[data-assignment-choice]').forEach(control=>control.setAttribute('aria-pressed',String(control===b)));
    roster.querySelector('[data-assignment-master]').value=b.dataset.assignmentChoice;
    const picked=roster.querySelector('[data-assignment-picked]');
    picked.textContent='已選 '+b.dataset.assignmentChoice;picked.hidden=false;return;
  }
  const a=b.dataset.action;
  if(!a)return;
  if(a==='toggle-link'){setLinkMode(!linkMode);location.reload();return;}
  if(a==='reset'){
    if(await sheet.ask('重設演示資料？','手機端的草稿、照片與消息記錄會被清除',[['leave','確認重設'],['stay','取消']],{tone:'danger',icon:'bell',note:'PC 工單資料不受影響。'})==='leave'){
      reset();dirty=false;location.hash='#/home';render();toast('手機演示資料已重設');
    }
    return;
  }
  if(a==='upload-ocr'){document.querySelector('#srOcrImage')?.click();return;}
  if(a==='sample-ocr'){applySrRecognition({name:'服務報告示例',url:'samples/signed.png'});return;}
  if(a==='return-task'){render();return;}
  if(a==='draft'){const saved=stash();if(saved){dirty=false;sheet.dirty=false;}toast(saved?'草稿已儲存在本機':storageProblem||'草稿未能儲存');return;}
  if(a==='sample-photo'){
    const slots=[...document.querySelectorAll('.ba-slots')];
    const kinds=slots.map(slot=>slot.dataset.kind).filter(kind=>!media.photos.some(photo=>photo.kind===kind));
    if(!kinds.length)return toast('各組已有照片');
    const files={Before:'before.png',After:'after.png','CP正本':'signed.png','SR正本':'signed.png'};
    kinds.forEach(kind=>media.photos.push({kind,name:kind+' · 模擬照片',url:'samples/'+files[kind]}));
    markEditorDirty();mediaRender();return;
  }
  if(a==='clear-sign'){document.querySelector('#signature').getContext('2d').clearRect(0,0,640,280);media.signature='';markEditorDirty();return;}
  if(a==='add-line'){media.quoteLines.push({name:'',model:'',location:''});markEditorDirty();mediaRender();return;}
  if(!t||!canRoute(module))return toast('沒有操作權限');
  const key=b.dataset.workBranch||'';
  const work=key?branchTicket(t,key):t;
  if(!work)return toast('這條支線目前不可操作');
  if(a==='revise-report'){openSheetEditor(key,true);return;}
  if(a==='print-report'&&db.role==='CR'){
    const report=reportData(t,key);
    if(report?.submitted)sheet.open({title:'列印預覽',html:printableReport(t,report),kind:'print',guard:false,nested:true});
    return;
  }
  if(a==='report-document'){b.parentElement.querySelector('[data-report-document]')?.click();return;}
  if(a==='send-report'&&db.role==='CR'){
    const report=reportData(t,key);
    if(!report?.submitted)return toast('此單據尚未提交');
    const channel=await sheet.ask('發送客戶','請選擇發送方式', [['Email','Email'],['WhatsApp','WhatsApp'],['stay','取消']],
      {icon:'file',context:[{label:'客戶',value:t.customer},{label:'單據',value:report.no}],note:'這次操作只記錄模擬發送。'});
    if(channel==='stay')return;
    (db.reportDeliveries ||= {})[reportKey(t,key)]={channel,at:new Date().toISOString()};
    if(save()){sheet.dirty=false;render();toast(channel+' 已模擬發送客戶');}
    else toast(storageProblem);
    return;
  }

  const dispatch=b.closest('[data-assignment]');
  const date=dispatch?.querySelector('[data-assignment-time]')?.value;
  const master=dispatch?.querySelector('[data-assignment-master]')?.value;
  const dispatchNote=dispatch?.querySelector('[data-assignment-note]')?.value.trim();
  if(a==='dispatch'){
    if(!dispatchable(work))return toast('目前未能安排此工單');
    if(!date||!candidates().some(person=>person.person===master))return toast('請選擇師傅及預約日期時間');
  }
  const dialog={
    accept:['確認接單','接單後可記錄到場。','check'],
    arrive:['記錄到場','到場後可填寫現場記錄。','calendar'],
    dispatch:['確認安排',master+' · '+date?.replace('T',' '),'calendar'],
    'call-quote':['轉報價公共待辦','跟進內容會轉交報價組。','file']
  }[a];
  if(dialog){
    const answer=await sheet.ask(dialog[0],dialog[1],[['leave','確認'],['stay','取消']],
      {icon:dialog[2],context:[{label:'工單',value:t.id},{label:'客戶',value:t.customer}]});
    if(answer!=='leave')return;
  }
  let text='';
  const updateBranch=patch=>{
    const previous=t.workBranches[key];
    t.__branchChange={key,previous};
    t.workBranches[key]={...previous,...patch};
    workflow.applyComboStatus(t);
  };
  if(a==='branch-accept'&&ownsTask(work)&&work.status==='待確認'){
    updateBranch({status:'待處理'});text=workflow.branches[key].name+'已接單，等待出發';
  }else if(a==='branch-arrive'&&ownsTask(work)&&work.status==='待處理'){
    updateBranch({status:'處理中',arrivedAt:new Date().toISOString()});text=workflow.branches[key].name+'已記錄到場時間';
  }else if(a==='accept'&&ownsTask(t)&&t.status==='待確認'){
    t.status='待處理';text='已接單，等待出發';
  }else if(a==='arrive'&&ownsTask(t)&&t.status==='待處理'){
    t.arrivedAt=new Date().toISOString();t.status='處理中';text='已記錄到場時間';
  }else if(a==='dispatch'&&dispatchable(work)){
    if(key)updateBranch({scheduleDate:date,master,status:'待確認',dispatchNote});
    else Object.assign(t,{schedule:date,master,status:'待確認',dispatchNote});
    text=`安排 ${master}，${date.replace('T',' ')}${dispatchNote?' · '+dispatchNote:''}`;
  }else if(['call-note','call-quote'].includes(a)&&['CR','TL'].includes(db.role)){
    const noteText=sheet.body.querySelector('#callNote').value.trim();
    if(!noteText)return toast('請先填寫跟進內容');
    if(a==='call-quote')db.quoteRequests.push({ticketId:t.id,text:noteText});
    text=(a==='call-quote'?'CALL 需報價已轉公共待辦：':'CALL 跟進：')+noteText;
  }else return toast('此狀態或身份不可執行操作');
  const saved=log(t,text);
  sheet.dirty=false;render();toast(saved?'已更新工單':storageProblem);
  if(a==='accept')showAcceptSuccess(t);
});
document.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.homeTab) { homeTab=b.dataset.homeTab; render(); return; }
  if (b.dataset.langToggle !== undefined && window.ecI18n) {
    const next = window.ecI18n.get() === 'zh-CN' ? 'zh-TW' : 'zh-CN';
    window.ecI18n.set(next);
    render();
    if (window.ecUiRefresh) window.ecUiRefresh();
    toast(window.ecI18n.LABELS[next]);
    return;
  }
  if (b.dataset.message!==undefined) location.hash='#/messages/'+b.dataset.message;
  const preview = b.dataset.homePreview;
  if (preview && module==='home' && canRoute(preview)) {
    sheet.open({title:b.textContent.trim(),html:preview==='transport'?transportPreview():quickPreview(preview,{pending:b.hasAttribute('data-preview-pending'),drafts:b.hasAttribute('data-preview-drafts'),scope:homeScope}),headerHref:'#/'+preview,kind:'preview',guard:false});
    return;
  }
  if (b.dataset.mobileStatus) {
    updateListFilters({...normalizeFilter(filter),status:b.dataset.mobileStatus});
    document.querySelector('[data-mobile-status][aria-pressed=true]')?.focus({preventScroll:true});
    return;
  }
  switch (b.dataset.ui) {
    case 'roles': showRoles(b); break;
    case 'filters': openListFilters(); break;
    case 'apply-filters': {
      const entries = [...sheet.body.querySelectorAll('[data-filter-field]')].map(field=>[field.dataset.filterField,field.value]);
      if(module==='home'){homeScope=Object.fromEntries(entries).scope||'mine';render();}
      else updateListFilters({...normalizeFilter(filter),...Object.fromEntries(entries)});
      document.querySelector('[data-ui=filters]')?.focus({preventScroll:true});
      break;
    }
    case 'clear-filters':
      if(module==='home'){homeQuery='';homeScope='mine';render();}
      else {query='';updateListFilters('全部');}
      document.querySelector('[data-ui=filters]')?.focus({preventScroll:true});
      break;
    case 'clear-search':
      query='';
      updateListFilters(filter);
      document.querySelector('#search')?.focus();
      break;
  }
});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!sheet.active&&module==='edit')location.hash=formOrigin||'#/tasks/'+id;});
document.addEventListener('click',e=>{
  const entry=e.target.closest('[data-fill-report]');
  if(entry&&sheet.active&&sheet.panel.contains(entry)&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey){
    e.preventDefault();openSheetEditor(entry.dataset.fillReport);return;
  }
  const a=e.target.closest('a[href]');if(module==='edit'&&a?.getAttribute('href')===formOrigin&&history.state?.ecFormOrigin===formOrigin){e.preventDefault();history.back();}},true);
window.addEventListener('storage',e=>{if(['ecinfo_tickets','ecinfo_quotations'].includes(e.key)&&!sheetEditor&&!(sheet.active&&sheet.kind==='success')&&!(module==='edit'&&dirty)&&!(module==='transport'&&sheet.active&&sheet.dirty)&&reloadFromPC()){render();toast('已同步 PC 工單更新');}});
window.addEventListener('hashchange',navigate);window.addEventListener('beforeunload',e=>{if(dirty){stash();e.preventDefault();e.returnValue='';}else if(sheet.active&&sheet.dirty){e.preventDefault();e.returnValue='';}});
try{await load();const v=views[db.role+':'+route()[0]];if(!route()[1]&&v){query=v.query;filter=v.filter;}render();if(!route()[1]&&v)window.scrollTo(0,v.scroll||0);}catch(err){app.innerHTML=`<main>${note('工作台資料未能載入，請檢查 HTTP 服務後重試。')}<button class="primary" id="retry">重新載入</button></main>`;document.querySelector('#retry').onclick=()=>location.reload();}
