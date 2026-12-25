import {db, ownsTask, branchTicket, editable} from '../store.js';
import {esc,field,heading,reportNumber,tag} from '../components/ui.js';

export const values = value => (Array.isArray(value) ? value : String(value ?? '').split(/[,，、]/)).map(v=>String(v).trim()).filter(Boolean);
export const canRevise=t=>ownsTask(t)&&t.status==='已完成';
export const reportKey = (t,key) => key ? t.id+'::'+key : t.id;
export function hasReport(t){
  return Boolean(t.submitted || t.report || t.cpNo || t.serviceReportNo || t.cpSourceImage || t.srSourceImage ||
    Object.keys(t.branchReports || {}).length || [t.id,reportKey(t,'M'),reportKey(t,'P')].some(key=>db.drafts[key]));
}
export function reportData(t,key=''){
  const branch=t.workBranches?.[key];
  if(key && !branch)return null;
  const kind = key ? (key==='M'?'SR':'CP') : t.reportKind || (t.cpNo?'CP':'SR');
  const useTop = !key || (kind==='CP' ? Boolean(t.cpNo) : !t.cpNo && Boolean(t.serviceReportNo));
  const d = (key ? t.branchReports?.[key] : t.report) || {};
  const top = useTop ? t : {};
  const no = (kind==='CP' ? d.cpNo : d.serviceReportNo) || branch?.reportNo || (kind==='CP'?top.cpNo:top.serviceReportNo);
  const draftKey=reportKey(t,key);
  const draft=db.drafts?.[draftKey];
  const submitted=key
    ? Boolean(d.completedAt || branch?.status==='已完成' || t.branchReports?.[key] || (!draft&&branch?.reportNo))
    : Boolean(t.status==='已完成' || t.submitted || t.report || (!draft&&(no || t.cpSourceImage || t.srSourceImage)));
  const photo=(kind,label,url)=>({kind,name:label,url});
  const photos=(d.photos || []).slice();
  for(const [group,label,legacy] of [
    ['Before','施工前',top.beforeServicePhotos],['After','施工後',top.afterServicePhotos],
    ['Other','補充施工照片',d.cpPhotos||top.cpPhotos],
    [kind+'正本','已簽署正本',[(kind==='CP'?top.cpSourceImage:top.srSourceImage||top.signatureOriginalPhoto)]],
  ]) {
    if(!photos.some(item=>item.kind===group))photos.push(...(legacy||[]).filter(Boolean).map(url=>photo(group,label,typeof url==='string'?url:url.url)));
  }
  const signature = d.signature || (kind==='CP'?top.cpSignature||top.signature:top.signature);
  const document = photos.some(item=>item.kind===kind+'正本'&&item.url);
  const signed = !d.signaturePending && Boolean(signature || document || branch?.hasDocument || (!key && top.mobileCompletionEvidence?.hasDocument));
  return {
    ...d, id:t.id, kind, key, draft, draftKey, submitted, signed, photos, signature,
    missingSignatureReason:d.missingSignatureReason || branch?.missingSignatureReason || (!key && top.mobileCompletionEvidence?.missingSignatureReason),
    no:reportNumber(kind,no||(kind==='CP'?draft?.cpNo:draft?.serviceReportNo)),
    status:submitted?(signed?'已提交':'待補件'):'草稿',
    completedAt:d.completedAt || branch?.completedAt || top.completedAt || top.cpSubmittedAt || top.confirmedAt,
    confirmedAt:d.confirmedAt || top.confirmedAt,
    cpType:d.cpType || top.cpType, serviceDate:d.serviceDate || top.serviceDate || top.cpCompletionDate,
    completedWork:d.completedWork || top.completedWork, faultResult:d.faultResult || top.faultResult,
    signedBy:d.signedBy || top.signedBy, srSystems:d.srSystems || top.srSystems, srObjectives:d.srObjectives || top.srObjectives,
    materialUse:d.materialUse || (Array.isArray(top.materials)?top.materials.map(item=>item.name||item).join('、'):top.materials),
    customerSatisfaction:d.customerSatisfaction || top.customerSatisfaction,
    srSystemOther:d.srSystemOther || top.srSystemOther,srObjectiveOther:d.srObjectiveOther || top.srObjectiveOther,
    transportFee:t.transportClaim?.amount ?? (key ? d.transportFee : top.transportFee ?? d.transportFee),
    transportMode:t.transportClaim?.mode || d.transportMode || top.transportMode,
    receipt:t.transportClaim?.submittedAt?t.transportReceipt:d.receipt||t.transportReceipt
  };
}

export function reportItems(t){
  const entries = t.workBranches ? ['M','P'] : [''];
  return entries.filter(key=>!key || db.role!=='MASTER' || ownsTask(t.workBranches[key]))
    .map(key=>reportData(t,key)).filter(r=>r?.submitted || r?.draft);
}
export function reportEditorLink(t,r){
  return '#/edit/'+encodeURIComponent(t.id)+(r.key?'/'+r.key:'');
}
export function displayTime(value){
  if(!value)return '';
  const string=String(value);
  const parsed=Date.parse(string);
  return /T.*Z$/.test(string)&&Number.isFinite(parsed)
    ? new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Hong_Kong',dateStyle:'short',timeStyle:'short',hourCycle:'h23'}).format(parsed)
    : string.replace('T',' ').slice(0,16);
}
const sourcePath = url => /^(?:data:(?:image\/(?:png|jpeg|webp)|application\/pdf);base64,|samples\/)/i.test(String(url||''));
function attachment(p) {
  if(!p.url)return '';
  const label = p.kind==='Before'?'施工前':p.kind==='After'?'施工後':p.kind==='Other'?'補充施工照片':'已簽署正本';
  if(!sourcePath(p.url))return `<p class="muted">${label} · ${esc(p.url)}</p>`;
  if(p.pdf||p.url.startsWith('data:application/pdf'))return `<a href="${esc(p.url)}" download="${esc(p.name||'單據.pdf')}">${label}（PDF）</a>`;
  return `<figure><img loading="lazy" src="${esc(p.url)}" alt="${label}"><figcaption>${label}</figcaption></figure>`;
}
const choicesWithOther=(items,other)=>values(items).map(item=>item==='Others'&&other?item+'（'+other+'）':item).join('、');
export function reportSection(t,r){
  if(!r || !r.submitted)return '';
  const branch=r.key?branchTicket(t,r.key):t;
  const canUpload=ownsTask(branch) || db.role==='TL' || db.role==='CR';
  const delivery=db.reportDeliveries?.[r.draftKey];
  return `<section class="panel report-summary" data-report-summary="${r.kind}" data-report-key="${r.key}">
    ${heading(r.kind==='CP'?'完工報告':'服務紀錄',tag(r.status==='待補件'?'待補簽名正本':'已提交'))}
    ${field('報告編號',r.no)}${r.cpType?field('完工紙',r.cpType):''}${field('服務日期',r.serviceDate)}
    ${field('完工時間',displayTime(r.completedAt))}${r.confirmedAt&&r.confirmedAt!==r.completedAt?field('確認時間',displayTime(r.confirmedAt)):''}
    ${values(r.srSystems).length?field('系統',choicesWithOther(r.srSystems,r.srSystemOther)):''}${values(r.srObjectives).length?field('工作目的',choicesWithOther(r.srObjectives,r.srObjectiveOther)):''}
    ${r.completedWork?`<h4>已完成工作</h4><p>${esc(r.completedWork)}</p>`:''}
    ${r.faultResult?`<h4>需跟進事項</h4><p>${esc(r.faultResult)}</p>`:''}
    ${r.materialUse?field('材料使用備註',r.materialUse):''}${r.transportFee!=null?field('車資（HKD）',String(r.transportFee)):''}
    ${r.customerSatisfaction?field('客戶滿意度',r.customerSatisfaction):''}
    ${r.transportMode?field('交通方式',r.transportMode==='Taxi'?'的士（Taxi）':r.transportMode):''}${r.missingSignatureReason?field('缺簽原因',r.missingSignatureReason):''}${r.signedBy?field('簽署人',r.signedBy):''}
    ${r.receipt?.url&&sourcePath(r.receipt.url)?`<figure class="report-signature"><img src="${esc(r.receipt.url)}" alt="的士收據"><figcaption>的士收據</figcaption></figure>`:''}
    ${r.signature&&sourcePath(r.signature)?`<figure class="report-signature"><img src="${esc(r.signature)}" alt="客戶手寫簽名"><figcaption>客戶手寫簽名</figcaption></figure>`:''}
    ${r.photos.length?`<div class="report-photos">${r.photos.map(attachment).join('')}</div>`:''}
    ${r.quoteLines?.length?heading('需報價明細')+r.quoteLines.map(i=>`<p>${esc(i.name)}／${esc(i.model)}／${esc(i.location)}</p>`).join(''):''}
    <div class="report-actions">
      ${canRevise(branch)?`<button type="button" class="secondary" data-action="revise-report" data-work-branch="${r.key}">編輯報告</button>`:''}
      ${canUpload?`<button type="button" class="secondary" data-action="report-document" data-work-branch="${r.key}">檢視／補傳單據</button><input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" data-report-document="${r.key}" hidden>`:''}
      ${db.role==='CR'?`<button type="button" class="secondary" data-action="print-report" data-work-branch="${r.key}">列印預覽</button><button type="button" class="primary" data-action="send-report" data-work-branch="${r.key}">發送客戶（Email / WhatsApp）</button>`:''}
    </div>
    ${delivery?`<p class="muted" data-report-delivery>${esc(delivery.channel)} 已模擬發送 · ${esc(displayTime(delivery.at))}</p>`:''}
  </section>`;
}
export function reportCard(t,r){
  const path='#/reports/'+encodeURIComponent(t.id)+(r.key?'/'+r.key:'');
  const canEdit=editable(r.key?branchTicket(t,r.key):t);
  return `<article class="task-card report-list-card">
    <div class="card-top"><span class="category">${r.kind}</span><strong>${esc(r.no||'報告編號待填')}</strong>${tag(r.status==='待補件'?'待補簽名正本':r.status)}</div>
    <h3>${esc(t.customer)}</h3><p class="serial">${esc(t.id)}</p>
    <div class="report-card-action"><a class="secondary" href="${r.draft&&!r.submitted&&canEdit?reportEditorLink(t,r):path}" ${r.status==='待補件'?'data-open-supplement':''}>${r.draft&&!r.submitted&&canEdit?'繼續編輯':r.status==='待補件'?'補傳正本':'查看完整報告'}</a></div>
  </article>`;
}

export function printableReport(t,r){
  return `<article class="mobile-print-report" data-print-report>
    <div class="print-report-head"><strong>ECInfo</strong><span>EC InfoTech</span><h2>${r.kind==='CP'?'工程完工報告':'服務紀錄'}</h2><p>${esc(r.no)}</p></div>
    <dl>${[['工單編號',t.id],['合約編號',t.contractNo],['客戶',t.customer],['服務地址',t.address],
      ['服務日期',r.serviceDate||displayTime(r.completedAt)],['系統',choicesWithOther(r.srSystems,r.srSystemOther)],
      ['工作目的',choicesWithOther(r.srObjectives,r.srObjectiveOther)],['客戶滿意度',r.customerSatisfaction],
      r.missingSignatureReason?['缺簽原因',r.missingSignatureReason]:['簽署人',r.signedBy],['簽認',r.signed?'已有簽認':'待補簽名正本']].map(([label,value])=>
      `<div><dt>${esc(label)}</dt><dd>${esc(value||'—')}</dd></div>`).join('')}</dl>
    <section><h3>已完成工作</h3><p>${esc(r.completedWork||'—')}</p><h3>需跟進事項</h3><p>${esc(r.faultResult||'—')}</p></section>
    ${r.photos.length?`<div class="report-photos">${r.photos.map(attachment).join('')}</div>`:''}
    ${r.signature&&sourcePath(r.signature)?`<figure class="report-signature"><img src="${esc(r.signature)}" alt="客戶手寫簽名"><figcaption>客戶手寫簽名</figcaption></figure>`:''}
  </article>`;
}
