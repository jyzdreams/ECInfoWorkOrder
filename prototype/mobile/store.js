import '../maintenance-sync.js';
import '../field-workflow.js';

export const KEY='ecinfo_mobile_review_v1';
export const LINK_KEY='ecinfo_mobile_link';
export const roles={MASTER:['師傅','周師傅'],CS:['CS','陳小姐'],CR:['CR','何關係'],TL:['主管','李組長'],QUO:['報價組','鄒組長'],TENDER:['標書組','郭標書'],WAREHOUSE:['倉庫（邊界）','外部系統'],PUR:['採購','張採購'],FIN:['財務','陳會計'],ADMIN:['管理員','林主管'],BOSS:['管理層','黃老闆']};
export const access={MASTER:['tasks','reports','materials','transport'],CS:['calls','tasks','dispatch','reports'],CR:['calls','tasks','dispatch','reports','quotes','materials'],TL:['calls','tasks','dispatch','reports'],QUO:['quotes'],TENDER:['quotes','tender'],WAREHOUSE:['warehouse'],PUR:['materials'],FIN:['finance'],ADMIN:['calls','tasks','dispatch','reports','quotes','materials','finance','tender'],BOSS:['calls','tasks','dispatch','reports','quotes','materials','finance','tender']};
export const modules={tasks:['現場任務','task'],calls:['CALL 跟進','phone'],dispatch:['派工排期','calendar'],reports:['SR / CP','file'],approvals:['主管待辦','check'],quotes:['報價查閱','file'],materials:['材料記錄','box'],transport:['車資報銷','file'],finance:['財務資料','file'],tender:['標書','file'],warehouse:['倉庫通邊界','box']};
export let db, initial, storageProblem='', linkMode=localStorage.getItem(LINK_KEY)==='1';
const PC_TICKETS='ecinfo_tickets',PC_CUSTOMERS='ecinfo_customers',PC_QUOTATIONS='ecinfo_quotations';
const readJSON=(key,fallback)=>{try{const value=JSON.parse(localStorage.getItem(key)||'null');return value??fallback;}catch{return fallback;}};
export const isLinkMode=()=>linkMode;
const PC_ROLE_MAP={MASTER:'MASTER',CS:'CS',CR:'CR',TL:'TL',QUO:'QUO',TENDER:'TENDER',PUR:'PUR',FIN:'FIN',ADMIN:'ADMIN',BOSS:'BOSS'};
export const MOBILE_ROLES=['MASTER','TL','CR'];
// 評審身份清單：以 PC 用戶管理（ecinfo_users）為準，按部門分類，補上固定演示身份作保底
const IDENTITY_GROUPS={TL:[1,1],MASTER:[1,2],CS:[2,1],CR:[2,2],QUO:[3,1],TENDER:[3,2],PUR:[4,1],FIN:[4,2],ADMIN:[5,1],BOSS:[5,2],WAREHOUSE:[6,1]};
export function identityOptions(){
  const seen=new Set(),options=[];
  let pcUsers=[];
  try{pcUsers=JSON.parse(localStorage.getItem('ecinfo_users')||'[]');}catch{}
  (Array.isArray(pcUsers)?pcUsers:[]).filter(u=>['啓用','啟用','启用'].includes(u.status)&&PC_ROLE_MAP[u.role]&&MOBILE_ROLES.includes(PC_ROLE_MAP[u.role])).forEach(u=>{
    const role=PC_ROLE_MAP[u.role],person=String(u.name||'').trim();
    if(!person)return;
    const key=role+'::'+person;
    if(seen.has(key))return;
    seen.add(key);
    const [groupOrder,roleOrder]=IDENTITY_GROUPS[role]||[9,9];
    options.push({role,person,area:u.area||'',skills:u.skills||'',groupOrder,roleOrder});
  });
  Object.entries(roles).forEach(([role,value])=>{
    if(!MOBILE_ROLES.includes(role))return;
    const key=role+'::'+value[1];
    if(seen.has(key))return;
    seen.add(key);
    const [groupOrder,roleOrder]=IDENTITY_GROUPS[role]||[9,9];
    options.push({role,person:value[1],groupOrder,roleOrder,demo:true});
  });
  return options.sort((a,b)=>a.groupOrder-b.groupOrder||a.roleOrder-b.roleOrder||String(a.person).localeCompare(String(b.person),'zh-Hant'));
}
export function setIdentity(role,person){
  if(!roles[role]||!person)return;
  roles[role][1]=person;
  if(!db.persons||typeof db.persons!=='object')db.persons={};
  db.persons[role]=person;
}
export function setLinkMode(on){linkMode=Boolean(on);try{localStorage.setItem(LINK_KEY,linkMode?'1':'0');}catch{}return linkMode;}
const workflow=globalThis.ecFieldWorkflow;
const LINK_SCENARIO='聯調模式：工單資料來自 PC，操作會寫回 PC；照片、簽名與草稿只保存在手機端。';
export function quotationFor(t, quotations) {
  const linked = q => !q.isInstantRepair && (q.ticketId === t.id || q.sourceTicketId === t.id || q.generatedTicketId === t.id);
  return quotations.find(q => q.id === t.quotationId)
    || quotations.find(q => q.id === t.sourceQuotationId)
    || quotations.find(q => linked(q) && q.status === '已中單')
    || quotations.find(linked)
    || null;
}
function categoryFor(t,customer,quotation){
  if(t.maintenanceVisitNo)return 'M';
  if(workflow.isCombo(t,quotation))return 'M+P';
  const categories=[t.category,t.dispatchTaskType].map(value=>String(value??'').trim().toUpperCase().replace(/\s/g,'').replaceAll('＋','+'));
  const type=String(t.type??'').trim().replaceAll('＋','+');
  if(categories.includes('CM')||/^CM(?:$|\s|[（(])/i.test(type)||/緊急[維维]修|紧急[維维]修/.test(type))return 'CM';
  const maintenanceType=/保[養养]/.test(type);
  if(categories.includes('M+P')||/M\s*\+\s*P/i.test(type)||(maintenanceType&&type.includes('工程')))return 'M+P';
  if(categories.includes('M')||t.isMaintenance===true||maintenanceType)return 'M';
  if(categories.includes('P')||/^P(?:$|\s|[（(])/i.test(type))return 'P';
  if(['M','P','M+P'].includes(quotation?.category))return quotation.category;
  if(/工程|[維维]修/.test(type))return 'P';
  if(['M','P','M+P'].includes(customer?.businessCategory))return customer.businessCategory;
  const contract=String(customer?.contractNo||'');
  if(contract.includes('M+P'))return 'M+P';
  if(/M/.test(contract))return 'M';
  return 'P';
}
function pcSchedule(t){
  const date = String(t.scheduleDate || t.plannedDate || t.scheduledDate || '').trim().replace(' ', 'T');
  return (date.length===10 && (t.plannedTime||t.scheduleTime) ? date+'T'+(t.plannedTime||t.scheduleTime) : date).slice(0,16);
}
function mapPcTicket(t,ctx,overlay){
  const customer=ctx.customers.find(c=>c.id===t.customerId)||ctx.customers.find(c=>c.nameZh===t.customer);
  const quotation=quotationFor(t,ctx.quotations);
  const category=categoryFor(t,customer,quotation);
  const mapped={...t,
    category,
    contractNo:customer?.contractNo||'',
    scenario:LINK_SCENARIO,
    schedule:pcSchedule(t),
    reportKind:category === 'CM'
      ? (t.cpNo || t.dispatchPaperType === '完工單' || quotation?.status === '已中單' ? 'CP' : 'SR')
      : (category.startsWith('M') ? 'SR' : 'CP'),
    submitted:Boolean(t.cpNo||t.serviceReportNo||t.submitted),
    invoiceStatus:t.invoiceStatus||'未核對',
    paymentStatus:t.paymentStatus||'未核對',
    phaseReady:t.status==='待分派'
  };
  // 手機端獨有欄位（現場表單、照片、簽名）在重新同步時保留
  const keep=['arrivedAt','report','submitted','completedWork','faultResult','transportFee','beforeServicePhotos','afterServicePhotos','cpNo','cpSignature','cpSourceImage','cpStatus','cpSubmittedAt','srSystems','srObjectives','signature','schedule'];
  if(overlay)keep.forEach(key=>{if(overlay[key]!==undefined&&mapped[key]===undefined)mapped[key]=overlay[key];});
  if(overlay?.report&&(!mapped.report||overlay.report.revisedAt))mapped.report={...mapped.report,...overlay.report};
  if(category==='M+P'){
    mapped.workBranches=workflow.comboBranches(t);
    mapped.branchReports={...t.branchReports,...overlay?.branchReports};
    workflow.applyComboStatus(mapped);
    mapped.submitted ||= Object.values(mapped.workBranches).some(branch=>branch.status==='已完成');
  }
  return mapped;
}
function linkContext(){return {customers:readJSON(PC_CUSTOMERS,[]),quotations:readJSON(PC_QUOTATIONS,[])};}
function applyLinkTickets(){
  const ctx=linkContext();
  const previous=Array.isArray(db?.tickets)?db.tickets:[];
  const pcTickets=readJSON(PC_TICKETS,[]);
  db.tickets=pcTickets.map(t=>mapPcTicket(t,ctx,previous.find(x=>x.id===t.id)));
  db.quotes=ctx.quotations.map(q=>({
    id:q.id, title:q.title, customerName:q.customerName, status:q.status, owner:q.owner, category:q.category, area:q.area, isInstantRepair:q.isInstantRepair,
    ticketId:q.ticketId, sourceTicketId:q.sourceTicketId, generatedTicketId:q.generatedTicketId,
    revision:q.acceptedRevision ?? q.revision,
    totalAmount:q.acceptedTotalAmount ?? q.totalAmount ?? q.amount,
    items:q.acceptedItems ?? q.items ?? []
  }));
}
export async function load(){
  const response=await fetch('fixtures.json');
  if(!response.ok)throw Error('資料讀取失敗');
  initial=await response.json();
  let saved;
  try{saved=JSON.parse(localStorage.getItem(KEY));}catch{storageProblem='本機資料無法讀取，已載入演示初始資料。';}
  const savedRole=saved?.role in roles?saved.role:'MASTER';
  if(saved?.version===1&&saved.link===linkMode){
    db=structuredClone(saved);
    db.role=savedRole;
  }else{
    // 切換模式時只保留角色／消息／草稿，工單回到目前模式的資料源
    db={...structuredClone(initial),version:1,role:savedRole,messages:saved?.messages||[],drafts:saved?.drafts||{},callNotes:saved?.callNotes||{},quoteRequests:saved?.quoteRequests||[]};
  }
  if(!(db.role in roles)||!MOBILE_ROLES.includes(db.role))db.role='MASTER';
  if(db.persons&&typeof db.persons==='object')Object.keys(db.persons).forEach(role=>{if(roles[role]&&db.persons[role])roles[role][1]=db.persons[role];});
  if(linkMode)applyLinkTickets();
  else {
    for (const fixture of initial.tickets.filter(row=>row.demoReportVersion)) {
      const i=db.tickets.findIndex(row=>row.id===fixture.id);
      if(i<0)db.tickets.push(structuredClone(fixture));
      else if(!db.tickets[i].demoReportVersion&&!db.tickets[i].report&&!db.tickets[i].branchReports)db.tickets[i]=structuredClone(fixture);
    }
    for(const t of db.tickets.filter(row=>workflow.isCombo(row))) {
      t.workBranches=workflow.comboBranches(t);
      workflow.applyComboStatus(t);
    }
  }
}
function syncDirtyToPC(){
  const pc=readJSON(PC_TICKETS,null);
  if(!Array.isArray(pc))return true;
  const changed=[];
  let branchConflict=false;
  db.tickets.filter(t=>t.__dirty).forEach(t=>{
    const target=pc.find(x=>x.id===t.id);
    if(!target)return;
    if(t.__branchChange){
      const {key,previous}=t.__branchChange;
      const branches=workflow.comboBranches(target);
      const latest=branches[key];
      if(target.status==='已取消'||latest.master!==previous.master||latest.status!==previous.status){
        branchConflict=true;
        t.workBranches=branches;
        workflow.applyComboStatus(t);
        t.records=target.records||[];
        delete t.__dirty;
        delete t.__branchChange;
        return;
      }
      branches[key]=t.workBranches[key];
      target.workBranches=branches;
      workflow.applyComboStatus(target);
      if(key==='M'&&branches.M.reportNo)target.serviceReportNo=branches.M.reportNo;
      if(key==='P'&&branches.P.reportNo)target.cpNo=branches.P.reportNo;
      target.records=[...(target.records||[]),t.records.at(-1)];
      target.updatedAt=t.records.at(-1).time;
      t.workBranches=branches;
      t.records=target.records;
      workflow.applyComboStatus(t);
      changed.push(t);
      return;
    }
    if(t.__reportRevision){
      if(target.status!=='已完成'||target.master!==t.master){
        branchConflict=true;
        delete t.__dirty;
        return;
      }
      for(const key of ['serviceDate','completedWork','faultResult','srSystems','srObjectives','srSystemOther','srObjectiveOther','customerSatisfaction']){
        if(t[key]!==undefined)target[key]=t[key];
      }
      target.records=[...(target.records||[]),t.records.at(-1)];
      target.updatedAt=t.records.at(-1).time;
      t.records=target.records;
      changed.push(t);
      return;
    }
    ['status','master','tl','records','updatedAt','cpNo','serviceReportNo','serviceDate','completedWork','faultResult','arrivedAt','confirmedAt','confirmedBy','submitted','cpCompletionDate','completedAt','srSystems','srObjectives','srSystemOther','srObjectiveOther','customerSatisfaction','dispatchNote','mobileCompletionEvidence','fieldPayment','instantRepair'].forEach(key=>{if(t[key]!==undefined)target[key]=t[key];});
    if(t.schedule && t.schedule !== pcSchedule(target)){
      target.scheduleDate=t.schedule.replace('T',' ');
      [target.plannedDate,target.plannedTime]=t.schedule.split('T');
    }
    changed.push(t);
  });
  if(branchConflict){
    storageProblem='此支線的派工或進度已更新，請返回工單查看最新資料。';
    return false;
  }
  if(!changed.length)return true;
  try{
    localStorage.setItem(PC_TICKETS,JSON.stringify(pc));
    changed.forEach(t=>{delete t.__dirty;delete t.__branchChange;delete t.__reportRevision;});
    if(changed.some(t=>t.maintenancePlanId||t.mobileCompletionEvidence?.kind==='SR'||t.workBranches))globalThis.ecMaintenanceSync.refresh(pc);
    if(changed.some(t=>t.instantRepair)){
      const quotes=readJSON(PC_QUOTATIONS,[]);
      if(workflow.ensureInstantQuotes(quotes,pc))localStorage.setItem(PC_QUOTATIONS,JSON.stringify(quotes));
    }
    return true;
  }catch{
    storageProblem='寫回 PC 工單或保養計劃失敗：本機儲存空間不足或瀏覽器禁止儲存。';
    return false;
  }
}
export function save(){
  const pcSaved=!linkMode||syncDirtyToPC();
  const tickets=db.tickets.map(t=>{const{__dirty,__branchChange,__reportRevision,...rest}=t;return rest;});
  try{localStorage.setItem(KEY,JSON.stringify({...db,tickets,link:linkMode}));if(pcSaved)storageProblem='';return pcSaved;}catch{storageProblem='本機儲存空間不足或瀏覽器禁止儲存。資料尚在本頁，請勿重新整理。';return false;}
}
export function reloadFromPC(){if(!linkMode)return false;applyLinkTickets();return true;}
export function reset(){
  if(linkMode){Object.assign(db,{messages:[],drafts:{},callNotes:{},quoteRequests:[]});applyLinkTickets();save();return;}
  Object.assign(db,structuredClone(initial),{version:1,role:db.role,messages:[],drafts:{},callNotes:{},quoteRequests:[]});save();
}
export function currentArea(){
  return identityOptions().find(person=>person.role===db.role&&person.person===roles[db.role][1])?.area ||
    initial.roles?.find(person=>person.key===db.role&&person.name===roles[db.role][1])?.area ||
    (db.role==='CR'&&roles.CR[1]==='何關係'?'2區':'');
}
export function visible(scope='mine'){
const area=db.role==='MASTER'?'':currentArea();
return db.tickets.filter(t=>{
  if(db.role==='MASTER')return t.workBranches?Object.values(t.workBranches).some(b=>b.master===roles.MASTER[1]):t.master===roles.MASTER[1];
  if(db.role==='TL')return t.tl===roles.TL[1] || (!t.tl && t.area===area && Boolean(t.area));
  if(db.role==='CR'&&scope!=='all')return !area || t.area===area;
  return true;
});
}
export function dispatchable(t){
  return ['TL','CR'].includes(db.role) && t?.status==='待分派' && t.phaseReady &&
    (db.role!=='CR'||!currentArea()||t.area===currentArea());
}
export function branchTicket(t,key){
  const branch=t?.workBranches?.[key];
  if(!branch||t.status==='已取消')return null;
  return {...t,...branch,branchKey:key,draftKey:t.id+'::'+key,report:t.branchReports?.[key],
    reportKind:workflow.branches[key].reportKind,serviceReportNo:key==='M'?branch.reportNo:'',cpNo:key==='P'?branch.reportNo:''};
}
export const taskStatus=t=>t.status==='已完成'&&t.workBranches&&workflow.comboDone(t.workBranches)?'雙支線均已完工':t.status;
export const allowed=m=>['home','me','messages'].includes(m)||access[db.role].includes(m);
export const ownsTask=t=>db.role==='MASTER'&&t?.master===roles.MASTER[1];
export const editable=t=>ownsTask(t)&&(t.status==='處理中'||(!t.branchKey&&t.status==='待處理'));
export function log(t,text){
  const record={time:new Date().toLocaleString('zh-HK'),actor:roles[db.role][1],text};
  (t.records ||= []).push(record);
  t.__dirty=true;
  db.messages.unshift({text:`${t.id}：${text}`,read:false});
  return save();
}

export const hkDate = (date=new Date()) => new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Hong_Kong',dateStyle:'short'}).format(date);
const transportStatuses = new Set(['待處理','處理中','待審批','待完工確認','已完成']);
function canClaimTransport(t){
  if(db.role!=='MASTER'||t.status==='已取消')return false;
  const work=t.workBranches|| (workflow.isCombo(t)?workflow.comboBranches(t):{'':t});
  return Object.values(work).some(branch=>ownsTask(branch)&&transportStatuses.has(branch.status));
}
export function transportTasks(){
  return db.tickets.filter(canClaimTransport);
}
// The ticket is the single source for this reimbursement. A linked submission updates only its transport fields.
export function submitTransport(t, mode, amount, receipt) {
  if(!canClaimTransport(t)||t.transportClaim?.submittedAt)return false;
  const claim={mode,amount,submittedAt:new Date().toISOString(),submittedBy:roles.MASTER[1]};
  const patch={transportClaim:claim,transportFee:amount,transportMode:mode,transportReceipt:receipt};
  const fail=reason=>{storageProblem=reason;return false;};
  if(linkMode){
    const records=readJSON(PC_TICKETS,[]);
    const current=records.find(record=>record.id===t.id);
    if(!current||!canClaimTransport(current))return fail('派工資料已更新，請重新開啟記錄。');
    if(current.transportClaim?.submittedAt){
      reloadFromPC();
      return fail('這張工單已有已提交車資。');
    }
    try{Object.assign(current,patch);localStorage.setItem(PC_TICKETS,JSON.stringify(records));}
    catch{return fail('車資未能寫回 PC，請檢查本機儲存空間。');}
    Object.assign(t,patch);
    save();
    return true;
  }
  const previous=Object.fromEntries(Object.keys(patch).map(key=>[key,t[key]]));
  Object.assign(t,patch);
  if(save())return true;
  Object.assign(t,previous);
  return false;
}
