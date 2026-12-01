import {hkDate,transportTasks} from '../store.js';
import {esc, field, icon, categoryLabel,tag} from '../components/ui.js';

export const modes = [['公共交通','公共交通'],['Taxi','的士（Taxi）'],['公司車','公司車'],['其他','其他']];
const statusList=['全部','待填報','已提交'];
const formatMoney=amount=>Number(amount).toLocaleString('en-HK',{minimumFractionDigits:2,maximumFractionDigits:2});
export function recordFor(t){
  const claim=t.transportClaim;
  const scheduled=[t.schedule,...Object.values(t.workBranches||{}).map(branch=>branch.scheduleDate)].find(Boolean);
  const raw=t.completedAt||t.arrivedAt||scheduled||t.serviceDate||t.createdAt||hkDate();
  const date=/^\d{4}-\d{2}-\d{2}/.test(raw)?raw.slice(0,10):/^\d{2}-\d{2} /.test(raw)?hkDate().slice(0,4)+'-'+raw.slice(0,5):raw;
  return {t,date,mode:claim?.mode||t.transportMode||t.report?.transportMode||'',
    amount:claim?.amount??t.transportFee??t.report?.transportFee??'',receipt:t.transportReceipt||t.report?.receipt||null,
    status:claim?.submittedAt?'已提交':'待填報'};
}
const recordHref=id=>'#/transport/'+encodeURIComponent(id);
export function transportPreview(){
  return transportTasks().map(recordFor).slice(0,4).map(r=>`<a class="quick-preview-row" href="${recordHref(r.t.id)}"><span><strong>${esc(r.t.customer)}</strong><small>${esc(r.t.id)} · ${esc(r.date)}</small></span>${tag(r.status)}${icon('arrow')}</a>`).join('')||
    '<p class="quick-preview-empty">接單後，車資記錄會在這裏顯示。</p>';
}
export function transportList(status){
  const all=transportTasks().map(recordFor);
  const view=statusList.includes(status)?status:'全部';
  const count=s=>s==='全部'?all.length:all.filter(r=>r.status===s).length;
  const month=hkDate().slice(0,7);
  const total=all.filter(r=>r.t.transportClaim?.submittedAt&&hkDate(new Date(r.t.transportClaim.submittedAt)).slice(0,7)===month)
    .reduce((sum,r)=>sum+Math.round(Number(r.amount)*100),0)/100;
  const rows=all.filter(r=>view==='全部'||r.status===view);
  return `<div class="transport-totals"><span>本月已提交 <strong>HKD ${formatMoney(total)}</strong></span><span>待填報 <strong>${count('待填報')} 筆</strong></span></div>
    <div class="mobile-status-tabs transport-tabs" role="group" aria-label="報銷狀態">${statusList.map(s=>`<button type="button" data-mobile-status="${s}" aria-pressed="${view===s}">${s}<span>${count(s)}</span></button>`).join('')}</div>
    <div id="results">${rows.map(r=>`<a class="task-card transport-card" href="${recordHref(r.t.id)}"><div class="card-top"><span class="serial">${esc(r.t.id)}</span>${tag(r.status)}</div><h3>${esc(r.t.customer)}</h3><p>${esc(r.date)} · ${esc(categoryLabel(r.t.category))}${r.status==='已提交'?' · HKD '+formatMoney(r.amount):''}</p>
      <span class="transport-card-action">${r.status==='已提交'?'查看詳情':'填報車資'} ${icon('arrow')}</span></a>`).join('')||'<div class="empty" role="status"><h3>目前沒有此類車資記錄</h3></div>'}</div>`;
}
export function transportDetail(t){
  if(!t)return '<p>這張工單暫未開放車資填報。</p>';
  const row=recordFor(t);
  const submitted=row.status==='已提交';
  return `<section class="panel transport-reference"><strong>${esc(t.customer)}</strong>${tag(row.status)}
    ${field('工單編號',t.id)}${field('日期與類別',row.date+' · '+categoryLabel(t.category))}</section>
    ${submitted?`<section class="panel">${field('交通方式',modes.find(([value])=>value===row.mode)?.[1]||row.mode)}
      ${field('車資金額（HKD）',formatMoney(row.amount))}${row.receipt?receiptView(row.receipt):''}</section>`:
    `<form id="transportForm" novalidate><section class="panel">
      <label>交通方式 <span class="req">*</span><select name="transportMode" required><option value="">請選擇</option>${modes.map(([value,label])=>`<option value="${value}" ${value===row.mode?'selected':''}>${label}</option>`).join('')}</select></label>
      <label>車資金額（HKD） <span class="req">*</span><input name="transportFee" type="number" min="0" max="99999" step="0.01" inputmode="decimal" required value="${esc(row.amount)}"></label>
      <div data-taxi-receipt hidden><label>的士收據 <span class="req">*</span></label>
        <div class="inline"><button type="button" class="secondary" data-transport-receipt>上傳收據</button><button type="button" class="secondary" data-sample-receipt>加入示例收據</button></div>
        <input id="transportReceipt" type="file" accept="image/jpeg,image/png,image/webp" hidden><div data-receipt-preview aria-live="polite"></div>
      </div>
      <p class="error" data-transport-error role="alert" hidden></p>
    </section><div class="actionbar"><button class="primary" type="submit" form="transportForm">提交報銷</button></div></form>`}`;
}
export function receiptView(receipt){
  if(!receipt)return '';
  return `<figure class="report-signature"><img src="${esc(receipt.url)}" alt="的士收據"><figcaption>${esc(receipt.name)}</figcaption></figure>`;
}
export function successReport(t,number,kind){
  return `<div class="report-success" data-report-success>
    <span class="success-mark" aria-hidden="true">✓</span>
    <dl><div><dt>工單編號</dt><dd>${esc(t.id)}</dd></div><div><dt>${kind} 報告編號</dt><dd>${esc(number||'已提交')}</dd></div></dl>
    <p>${t.transportClaim?.submittedAt?'本次車資已提交，可查看報銷記錄。':'已關聯本次車資報銷記錄，可獨立填報。'}</p></div>`;
}
