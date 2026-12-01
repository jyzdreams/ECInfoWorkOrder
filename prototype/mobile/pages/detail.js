import {db,roles,editable,ownsTask,branchTicket,taskStatus} from '../store.js';
import {esc,heading,field,tag,button,icon,categoryLabel,reportNumber} from '../components/ui.js';
import {hasReport,reportData,reportSection,displayTime} from './reports.js';
import {assignment} from './assignment.js';

const workflow=globalThis.ecFieldWorkflow;
function branchCards(t,selected=''){
  if(!t.workBranches)return '';
  return Object.entries(workflow.branches).filter(([key])=>!selected||key===selected).map(([key,meta])=>{
    const b=t.workBranches[key];
    const branch=branchTicket(t,key);
    const mine=ownsTask(branch);
    const route='edit/'+encodeURIComponent(t.id)+'/'+key;
    let action='';
    if(mine&&b.status==='待確認')action=`<button class="primary" type="button" data-action="branch-accept" data-work-branch="${key}">確認接單</button>`;
    if(mine&&b.status==='待處理')action=`<button class="primary" type="button" data-action="branch-arrive" data-work-branch="${key}">記錄到場</button>`;
    if(mine&&b.status==='處理中')action=`<a class="primary" href="#/${route}" data-fill-report="${key}">填寫 ${meta.reportKind} 現場記錄</a>`;
    return `<section class="panel" data-mobile-branch="${key}">${heading(meta.name+'（'+meta.reportKind+'）')}
      ${tag(t.status==='已取消'?'已取消':b.status)}${field('施工師傅',b.master)}${field('預約時間',displayTime(b.scheduleDate))}${b.dispatchNote?field('派工備註',b.dispatchNote):''}
      ${b.arrivedAt?field('到場時間',displayTime(b.arrivedAt)):''}
      ${b.reportNo?field('報告編號',reportNumber(meta.reportKind,b.reportNo)):''}
      ${b.completedAt?field('完工時間',displayTime(b.completedAt)):''}
      ${branch?assignment(branch,key):''}${action}${reportSection(t,reportData(t,key))}</section>`;
  }).join('');
}
export function detail(t,page,selectedReport=''){
  let action='';
  if(!t.workBranches&&ownsTask(t)){
    if(t.status==='待確認')action=button('確認接單','accept');
    else if(t.status==='待處理')action=button('記錄到場','arrive');
    else if(editable(t))action=`<a class="primary" href="#/edit/${encodeURIComponent(t.id)}" data-fill-report="">填寫 ${t.reportKind} 現場記錄</a>`;
  }
  const reports=t.workBranches?branchCards(t,selectedReport):hasReport(t)||t.status==='已完成'?reportSection(t,reportData(t)):'';
  return `<div class="detail-heading"><p>${esc(t.id)}</p><h1>${esc(t.customer)}</h1>
    <div class="inline">${tag(taskStatus(t))}<span class="category ${t.category==='CM'?'category-cm':''}">${esc(categoryLabel(t.category))}</span>${t.workBranches?'':`<span class="muted">${t.reportKind}</span>`}</div></div>
    ${!t.workBranches?assignment(t):''}${reports}
    ${t.fieldPayment?`<section class="panel">${heading('現場收款登記')}${field('實收金額（HKD）',Number(t.fieldPayment.amount).toFixed(2))}
      ${field('收款方式',t.fieldPayment.method)}${field('收據備註',t.fieldPayment.receiptNote)}${field('後補報價',t.instantRepair?.quoteId)}</section>`:''}
    <section class="panel">${heading('現場資料')}${field('合約編號',t.contractNo)}${field('服務地址',t.address)}${field('聯絡人',t.contact)}
      <div class="data-row"><span>聯絡電話</span><a href="tel:${esc(String(t.phone||'').replace(/[^+0-9]/g,''))}">${esc(t.phone)} ${icon('phone')}</a></div>
      ${field('負責主管',t.tl)}${field('施工師傅',t.master)}${field('預約時間',displayTime(t.schedule))}${t.dispatchNote?field('派工備註',t.dispatchNote):''}
      ${t.arrivedAt?field('本次到場時間',displayTime(t.arrivedAt)):''}<h3>工作內容</h3><p>${esc(t.desc)}</p></section>
    ${page==='calls'&&['CR','TL'].includes(db.role)?`<section class="panel">${heading('CALL 跟進')}
      <label>跟進內容<textarea id="callNote" placeholder="記錄已聯絡事項及下一步"></textarea></label>
      <div class="inline">${button('儲存跟進','call-note','secondary')}${button('轉報價公共待辦','call-quote','secondary')}</div></section>`:''}
    <section class="panel">${heading('處理進度')}<ol class="timeline">${(t.records||[]).map(r=>`<li><small>${esc(r.time)} · ${esc(r.actor)}</small><p>${esc(r.text)}</p></li>`).join('')}</ol></section>
    ${action?`<div class="actionbar">${action}</div>`:''}`;
}
