import { normalizeFilter } from '../components/selects.js';
import { db, visible, modules, taskStatus, currentArea } from '../store.js';
import { esc, card, heading, tag, note, empty, field, icon, categoryLabel, ticketReportNumbers } from '../components/ui.js';
import { hasReport, reportItems, reportCard } from './reports.js';

const taskTabs = ['全部','待確認','處理中','已完成'];
const documentTabs = ['全部','草稿','已提交','待補件'];
const usesTabs = page => ['tasks','reports'].includes(page);
const matchStatus = (t, status) => status === '全部' || t.status === status ||
  (status === '處理中' && t.status === '待處理');
const matches = (words, keyword) => words.join(' ').toLowerCase().includes(keyword.trim().toLowerCase());
const materialUse = t => [...new Set([t.report?.materialUse,...Object.values(t.branchReports || {}).map(report => report?.materialUse)].filter(Boolean))].join(' · ');

function ticketsFor(page,scope) {
  const rows = visible(scope);
  if (page === 'calls') return rows.filter(t => !t.id.includes('FIN'));
  if (page === 'reports') return rows.filter(hasReport);
  if (page === 'materials') return rows.filter(t => materialUse(t));
  if (page === 'finance') return db.tickets.filter(t => t.status === '已完成');
  return rows;
}

function filterSource(page,scope) {
  if (page === 'messages') return db.messages.map((record,index) => ({ ...record,index,status:record.read?'已讀':'未讀' }));
  if (page === 'quotes') {
    const area = db.role==='CR' && scope!=='all' ? currentArea() : '';
    const records=db.quotes.map(q=>({...q,area:q.area||db.tickets.find(t=>t.id===q.ticketId||t.id===q.sourceTicketId||t.id===q.generatedTicketId)?.area}));
    return area?records.filter(q=>q.area===area):records;
  }
  return ticketsFor(page,scope);
}
function statusValue(page, row) {
  return page === 'finance' ? row.invoiceStatus : row.status;
}
function filterFields(page,scope) {
  // Options describe this list's records and stay available while narrower filters are applied.
  const records = filterSource(page,scope);
  const values = get => [...new Set(records.map(get).map(v => String(v ?? '').trim()).filter(Boolean))].sort((a,b) => a.localeCompare(b,'zh-HK'));
  const fields = [];
  if(db.role==='CR'&&page!=='messages')fields.push(['scope','區域範圍',['mine','all'],value=>value==='mine'?'本區':'全部']);
  if(page==='home')return fields;
  if (page !== 'messages') {
    fields.push(['category','類別',values(row => row.category),categoryLabel]);
    fields.push(['area','區域',values(row => row.area)]);
  }
  if (!usesTabs(page)) fields.push(['status',page==='finance'?'發票狀態':page==='messages'?'閱讀狀態':'狀態',values(row => statusValue(page,row))]);
  return fields;
}
export function renderFilterFields(page, filter) {
  const active = normalizeFilter(filter);
  return `<div class="mobile-filter-fields">${filterFields(page,active.scope).map(([key,label,values,display]) => {
    const selected = active[key];
    const options = key==='scope'?values:['全部',...new Set([...values,selected].filter(value => value && value !== '全部'))];
    return `<label>${label}<select data-filter-field="${key}">${options.map(value =>
      `<option value="${esc(value)}" ${value===selected?'selected':''}>${esc(value==='全部'?value:display?.(value)||value)}</option>`).join('')}</select></label>`;
  }).join('')}</div>`;
}
function listSearch(page, keyword, filter, placeholder) {
  const active = normalizeFilter(filter);
  const count = filterFields(page,active.scope).filter(([key]) => key==='scope'?active.scope==='all':active[key] && active[key] !== '全部').length;
  return `<div class="mobile-list-toolbar">
    <div class="search task-search">${icon('search')}<input id="search" aria-label="${esc(placeholder)}" placeholder="${esc(placeholder)}" value="${esc(keyword)}" autocomplete="off">
      ${keyword?'<button type="button" data-ui="clear-search" aria-label="清空搜尋">×</button>':''}</div>
    <button type="button" class="list-filter-button" data-ui="filters" aria-haspopup="dialog">${icon('filter')}篩選${count?`<span class="list-filter-count">${count}</span>`:''}</button>
  </div>`;
}
function matchingRecords(page, keyword, filter) {
  return filterSource(page,filter.scope).filter(row =>
    (filter.category === '全部' || row.category === filter.category) &&
    (filter.area === '全部' || row.area === filter.area) &&
    (usesTabs(page) || filter.status === '全部' || statusValue(page,row) === filter.status) &&
    matches([row.id,row.customer,row.customerName,row.contractNo,row.title,row.desc,row.owner,row.text,
      ...ticketReportNumbers(row),page==='materials'?materialUse(row):''],keyword));
}
export function list(page, keyword = '', filter = '全部') {
  const active=normalizeFilter(filter);
  const tabs=page==='reports'?documentTabs:taskTabs;
  if(usesTabs(page)&&!tabs.includes(active.status))active.status='全部';
  const documents=page==='reports'
    ? filterSource(page,active.scope).filter(t=>(active.category==='全部'||t.category===active.category)&&(active.area==='全部'||t.area===active.area))
      .flatMap(t=>reportItems(t).map(r=>({t,r}))).filter(({t,r})=>matches([t.id,t.customer,t.contractNo,r.no,r.kind,r.completedWork],keyword))
    : null;
  const matching=documents||matchingRecords(page,keyword,active);
  const statusMatch=(row,status)=>documents?status==='全部'||row.r.status===status:matchStatus(row,status);
  const rows=usesTabs(page)?matching.filter(row=>statusMatch(row,active.status)):matching;
  const tabBar=usesTabs(page)?`<div class="mobile-status-tabs" role="group" aria-label="${documents?'單據狀態':'工單狀態'}">
    ${tabs.map(status=>`<button type="button" data-mobile-status="${status}" aria-pressed="${active.status===status}">${status}<span>${matching.filter(row=>statusMatch(row,status)).length}</span></button>`).join('')}
  </div>`:'';
  const placeholder=documents?'搜尋報告編號、客戶或工單':'搜尋客戶、合約或工單';
  const narrowed=keyword.trim()||active.category!=='全部'||active.area!=='全部';
  const noRows=documents?`<div class="empty" role="status"><h3>${narrowed?'篩選無結果':'目前尚無此類單據'}</h3></div>`:empty();
  return `${usesTabs(page)?'':heading(modules[page][0])}${tabBar}${listSearch(page,keyword,active,placeholder)}
    <div id="results">${rows.map(row=>documents?reportCard(row.t,row.r):card(row,page)).join('')||noRows}</div>`;
}

export function messages(keyword='',filter='全部') {
  const rows = matchingRecords('messages',keyword,normalizeFilter(filter));
  return `${listSearch('messages',keyword,filter,'搜尋消息')}
    <div id="results">${rows.map(m=>`<button class="message ${m.read?'read':''}" data-message="${m.index}">${icon('bell')}<span>${esc(m.text)}<small>${m.status}</small></span></button>`).join('')||empty('暫無符合條件的消息')}</div>`;
}
export function quotes(id, keyword = '', filter = '全部') {
  if (id) {
    const x = db.quotes.find(row=>row.id===id);
    if (!x) return empty('找不到報價');
    return `${heading('報價詳情')}${note('手機只讀。修訂、客戶接受及中單請使用 PC；即時後補記錄不重走接受／中單。')}
      <section class="panel"><h2>${esc(x.id)}</h2>${tag(x.status)}${field('客戶',x.customerName)}${field('版本',`R${x.revision||0}`)}${field('負責人',x.owner)}${field('類別',x.category||'原資料未標示，待核')}${field('總額 (HKD)',Number(x.totalAmount).toLocaleString('en-HK'))}</section>
      ${heading('報價明細')}${(x.items||[]).map(i=>`<section class="panel"><h3>${esc(i.name)}</h3><p>${esc(i.spec)}</p>${field('數量',`${i.qty} ${i.unit}`)}${field('金額 (HKD)',Number(i.amount).toLocaleString('en-HK'))}</section>`).join('')}`;
  }
  const active = normalizeFilter(filter);
  const rows = matchingRecords('quotes',keyword,active);
  const requests = db.quoteRequests.map((row,index)=>({ ...row,index })).filter(row =>
    active.category==='全部' && active.area==='全部' && ['全部','待接手'].includes(active.status) && matches([row.ticketId,row.text],keyword));
  return `${listSearch('quotes',keyword,active,'搜尋報價或客戶')}
    ${requests.length?heading('公共報價待辦')+requests.map(r=>`<a class="panel summary-link" href="#/quotes/request-${r.index}"><strong>${esc(r.ticketId)}</strong><p>${esc(r.text)}</p>${tag('待接手')}</a>`).join(''):''}
    ${heading('報價記錄')}<div id="results">${rows.map(x=>`<a class="task-card" href="#/quotes/${encodeURIComponent(x.id)}"><div class="card-top"><span class="serial">${esc(x.id)} · R${x.revision||0}</span>${tag(x.status)}</div><h3>${esc(x.customerName)}</h3><p>${esc(x.title)}</p><strong>HK$ ${Number(x.totalAmount).toLocaleString('en-HK')}</strong></a>`).join('')||empty()}</div>`;
}
export function boundaries(page, id = '', keyword = '', filter = '全部') {
  if (page === 'finance') {
    if (id) {
      const t = ticketsFor(page).find(row => row.id === id);
      return t ? `<section class="panel"><h3>${esc(t.customer)}</h3>${field('工作工單',t.id)}${field('本次工作',t.status)}${field('發票',t.invoiceStatus)}${field('收款',t.paymentStatus)}</section>` : empty('找不到財務記錄');
    }
    const rows = matchingRecords(page,keyword,normalizeFilter(filter));
    return `${listSearch(page,keyword,filter,'搜尋客戶、合約或工單')}<div id="results">${rows.map(t=>`<a class="panel summary-link" href="#/finance/${encodeURIComponent(t.id)}"><h3>${esc(t.customer)}</h3><p>${esc(t.id)}</p>${tag(t.status)}<small>查看財務狀態摘要</small></a>`).join('')||empty('暫無財務記錄')}</div>`;
  }
  if (page === 'materials') {
    if (id === 'scope') return note('MR 申請完成、到貨、出庫均不自動等於可供施工。C-04：本次／本階段確認人與憑據待確認；可分階段供料。')+
      `<section class="panel"><h3>申請 → 採購 → 階段供料</h3><p>普通成交報價一張 MR；同一 MR 可關聯多張採購 PO。申請及領料操作保留 PC／倉庫通。</p><span class="tag amber">手機申請／出庫未開放</span></section>`;
    if (id) {
      const t = ticketsFor(page).find(row => row.id === id);
      return t ? `<section class="panel"><h3>${esc(t.id)}</h3><p>${esc(materialUse(t))}</p><small>師傅現場使用備註，並非庫存扣賬</small></section>` : empty('找不到材料記錄');
    }
    const rows = matchingRecords(page,keyword,normalizeFilter(filter));
    return `${listSearch(page,keyword,filter,'搜尋材料、客戶或工單')}
      <a class="material-scope-link" href="#/materials/scope">材料申請與領料範圍 ${icon('arrow')}</a>
      <div id="results">${rows.map(t=>`<a class="panel summary-link" href="#/materials/${encodeURIComponent(t.id)}"><h3>${esc(t.customer)}</h3><p class="serial">${esc(t.id)}</p><p>${esc(materialUse(t))}</p></a>`).join('')||empty('暫無手機現場使用記錄')}</div>`;
  }
  const title = page === 'tender' ? '標書管理' : '倉庫通邊界';
  const info = note(page==='tender'?'手機投標操作尚未確認，本期保留 PC 標書管理入口。':'PC EC 沒有獨立倉庫角色。倉庫在倉庫通辦理；不在手機原型新增出庫或施工放行權限。')+
    `<section class="panel"><h3>此操作保留原系統</h3><p>本頁只供評審範圍說明，未實作任何提交或審批交易。</p></section>`;
  return id ? info : `${heading(title)}<a class="panel summary-link" href="#/${page}/scope"><h3>查看操作範圍</h3><p>原系統分工及手機未開放事項 ⌄</p></a>`;
}

const previewRow = (href,title,subtitle,status='') => `<a class="quick-preview-row" href="${href}">
  <span><strong>${esc(title)}</strong><small>${esc(subtitle)}</small></span>${status?tag(status):''}${icon('arrow')}</a>`;
export function quickPreview(page,{pending=false,drafts=false,scope='mine'}={}) {
  const rows = filterSource(page,scope).filter(row=>!pending||row.status==='待分派');
  if(page==='reports'){
    return rows.flatMap(t=>reportItems(t).filter(r=>!drafts||r.status==='草稿').map(r=>({t,r}))).slice(0,5).map(({t,r})=>{
      const path=r.status==='草稿'&&db.role==='MASTER'?'#/edit/':'#/reports/';
      return previewRow(path+encodeURIComponent(t.id)+(r.key?'/'+r.key:''),r.no||t.id,t.customer,r.status);
    }).join('')||`<p class="quick-preview-empty">${drafts?'目前尚無草稿單據。':'目前尚無單據。'}</p>`;
  }
  if (page === 'messages') {
    return rows.slice(0,5).map(row=>previewRow('#/messages/'+row.index,row.text,row.status)).join('') || empty('暫無消息');
  }
  if (page === 'quotes') {
    return rows.slice(0,5).map(row=>previewRow('#/quotes/'+encodeURIComponent(row.id),row.customerName,row.id,row.status)).join('') || empty('暫無報價');
  }
  if (['tender','warehouse'].includes(page)) return boundaries(page);
  if (page === 'tasks') rows.sort((a,b) => Number(a.status==='已完成') - Number(b.status==='已完成'));
  return rows.slice(0,5).map(t => {
    const url = '#/'+page+'/'+encodeURIComponent(t.id);
    if (page === 'materials') return previewRow(url,t.customer,`${t.id} · ${materialUse(t)}`);
    return previewRow(url,t.customer,t.id,taskStatus(t));
  }).join('') || (page==='materials'
    ? `<p class="quick-preview-empty">暫無現場材料使用記錄。</p>${previewRow('#/materials/scope','材料申請與領料範圍','查看申料及領料說明')}`
    : `<p class="quick-preview-empty">${pending?'目前沒有待分派工單。':'目前沒有任務。'}</p>`);
}
