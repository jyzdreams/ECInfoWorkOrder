(() => {
  const W = window.ecWarehouse;
  const pages = {inventory:'庫存台賬',prices:'供應商價目',mr:'材料需求',inbound:'採購收貨',kitting:'備料領退'};
  const icons = {inventory:'package',prices:'tag',mr:'fileText',inbound:'receipt',kitting:'route'};
  const flowTypes = ['採購入庫','鎖庫備料','階段備齊','全部備齊','領料出庫','餘料退庫','盤點調整'];
  const dispatchHint = '工單尚未分派師傅，待主管派工後方可領料出庫';
  const filters = {};
  const esc = escapeHtml;
  const value = v => esc(v === '' || v == null ? '—' : String(v));
  const quantity = n => Number(n || 0).toLocaleString('en-HK', {maximumFractionDigits: 3});
  const money = n => 'HKD ' + Number(n || 0).toLocaleString('en-HK', {minimumFractionDigits: 2, maximumFractionDigits: 2});
  const sum = (rows, key) => rows.reduce((total, row) => total + Number(row[key] || 0), 0);
  const badge = (v, tone = '') => `<span class="wh-badge ${tone}">${value(v)}</span>`;
  const tone = v => /備齊|已入庫|已領料/.test(v) ? 'green' : /缺料|低庫存/.test(v) ? 'amber' : /部分|備料中/.test(v) ? 'blue' : '';
  const button = (title, action, id = '', primary = false, extra = '') =>
    `<button type="button" class="${primary ? 'primary-btn' : 'secondary-btn'}" data-wh-action="${action}" data-wh-id="${esc(id)}" ${extra}>${esc(title)}</button>`;
  const allowed = page => {
    const action = {inventory:'inventory',prices:'suppliers',inbound:'orders'}[page];
    return Boolean(pages[page] && (!action || W.can(action)));
  };
  const tab = () => allowed(state.warehouseTab) ? state.warehouseTab : W.can('inventory') ? 'inventory' : 'mr';
  const screen = () => state.view === 'pc' && state.page === 'warehouse' && hasPagePermission(state.role, 'warehouse');
  const digits = s => `<span class="wh-id">${value(s)}</span>`;
  const opts = (entries, current) => entries.map(entry => {
    const [v, label] = Array.isArray(entry) ? entry : [entry, entry];
    return `<option value="${esc(v)}" ${String(v) === String(current) ? 'selected' : ''}>${esc(label)}</option>`;
  }).join('');
  const productOpts = (db, current, placeholder = '請選擇貨品') =>
    opts([['', placeholder], ...db.items.map(p => [p.code, p.code + ' · ' + p.name])], current);
  const numeric = v => ({v, num:true});
  const table = (headers, rows, empty = '沒有符合條件的記錄', className = '') => `<div class="wh-table-wrap pc-table-wrapper">
    <table class="pc-table wh-table ${className}"><thead><tr>${headers.map(h => `<th ${Array.isArray(h) ? 'data-wh-n' : ''}>${esc(Array.isArray(h) ? h[0] : h)}</th>`).join('')}</tr></thead>
    <tbody>${rows.length ? rows.map(row => `<tr>${row.map(cell => typeof cell === 'object'
      ? `<td data-wh-n>${cell.v}</td>` : `<td>${cell}</td>`).join('')}</tr>`).join('') : `<tr><td colspan="${headers.length}" class="wh-empty">${esc(empty)}</td></tr>`}</tbody></table></div>`;
  const card = (title, html) => `<section class="wh-card"><h3>${esc(title)}</h3>${html}</section>`;
  const related = (label,action,id) => label && id ? {html:button(label,action,id)} : '';
  const info = entries => `<dl class="wh-info">${entries.map(([label, v]) => `<div><dt>${esc(label)}</dt><dd>${v?.html || value(v)}</dd></div>`).join('')}</dl>`;
  const listFilter = page => filters[page] ||= {q:'',kind:''};
  function match(page, ...fields) {
    return fields.join(' ').toLowerCase().includes(listFilter(page).q.trim().toLowerCase());
  }
  let drawer = null;
  let previousFocus = null;
  function nav(collapsed) {
    const open = Boolean(state.warehouseOpen ?? state.page === 'warehouse');
    const active = screen();
    const children = Object.entries(pages).filter(([key]) => allowed(key)).map(([key,title]) =>
      `<button type="button" class="nav-subitem ${active && tab() === key ? 'active' : ''}" data-wh-page="${key}"><span class="nav-subitem-icon">${appIcon(icons[key],15)}</span>${esc(title)}</button>`).join('');
    return `<div class="nav-item-parent ${active ? 'active' : ''}" ${collapsed ? 'data-wh-collapsed' : ''}><button type="button" class="nav-item ${active ? 'active' : ''} ${collapsed ? 'nav-collapsed-btn' : ''}"
      data-wh-toggle data-collapsed-label="倉庫管理" aria-label="倉庫管理" aria-expanded="${collapsed ? false : open}" ${collapsed ? 'aria-controls="whNavPopover"' : ''}>
      <span class="${collapsed ? 'nav-collapsed-char' : 'nav-icon'}">${appIcon('package', collapsed ? 20 : 16)}</span>
      ${collapsed ? '' : `<span class="nav-label">倉庫管理</span><span class="nav-arrow ${open ? 'expanded' : ''}">${appIcon('chevronDown',14)}</span>`}</button>
      ${collapsed ? `<template data-wh-nav-template>${children}</template>` : `<div class="nav-submenu ${open ? 'expanded' : ''}">${children}</div>`}</div>`;
  }
  let navPopover, closeTimer;
  function closeNav() {
    clearTimeout(closeTimer);
    document.querySelector('[data-wh-collapsed] [data-wh-toggle]')?.setAttribute('aria-expanded','false');
    navPopover?.remove();
    navPopover = null;
  }
  function openNav(parent) {
    closeNav();
    const trigger=parent.querySelector('[data-wh-toggle]');
    const rect=trigger.getBoundingClientRect();
    navPopover=document.createElement('div');
    navPopover.id='whNavPopover';
    navPopover.className='wh-nav-popover';
    navPopover.style.left=rect.right+'px';
    navPopover.style.top=Math.max(6,Math.min(rect.top,innerHeight-255))+'px';
    navPopover.append(parent.querySelector('template').content.cloneNode(true));
    document.body.append(navPopover);
    trigger.setAttribute('aria-expanded','true');
  }
  const scheduleClose = () => { closeTimer=setTimeout(closeNav,180); };
  document.addEventListener('pointerover',event=>{
    const parent=event.target.closest('[data-wh-collapsed]');
    if(parent && !parent.contains(event.relatedTarget))openNav(parent);
    if(event.target.closest('#whNavPopover'))clearTimeout(closeTimer);
  });
  document.addEventListener('pointerout',event=>{
    const panel=event.target.closest('[data-wh-collapsed],#whNavPopover');
    if(panel && !panel.contains(event.relatedTarget))scheduleClose();
  });
  function go(page, kind) {
    if (!hasPagePermission(state.role,'warehouse') || !allowed(page)) { toast('目前身份沒有查看此頁的權限', 'error'); return false; }
    close(false);
    closeNav();
    if (page==='kitting' && kind==='todayFlows') {
      state.warehouseKittingTab='flows';
      filters.flows={q:'',kind:'',day:W.date()};
    } else if (kind !== undefined) {
      filters[page]={q:'',kind};
      if (page==='kitting') {
        state.warehouseKittingTab='kitting';
        delete filters.flows;
      }
    }
    Object.assign(state,{page:'warehouse',view:'pc',warehouseOpen:true,warehouseTab:page});
    render();
    return true;
  }
  const listStatus = (db,mr) => {
    const status = W.status(db,mr);
    if (['已領料','待配對物料','有缺料','已取消'].includes(status))return ({已領料:'全部出庫',待配對物料:'待配對'})[status] || status;
    if (db.orders.some(po=>po.mrId===mr.id && W.inbound(po)==='部分入庫'))return '部分入庫';
    return (W.allocation(db,mr.id).mode || status==='備料中') ? '備貨中' : '處理中';
  };
  const specs = {
    inventory: [['', '全部類型'], ...W.categories, '低庫存'],
    mr: [['', '全部狀態'], '未結','處理中','待配對','有缺料','部分入庫','備貨中','全部出庫','已取消'],
    inbound: [['', '全部狀態'], '未完成入庫','待入庫','部分入庫','已入庫'],
    kitting: [['', '全部狀態'], '待確認備齊','已確認備齊','已領料'],
    flows: [['', '全部'], ...flowTypes]
  };
  const descriptions = {
    inventory:'可用庫存為總庫存扣除鎖定庫存。低於安全庫存的貨品會顯示預警。',
    prices:'轉採購訂單時，按供應商及貨品帶入採購單價。',
    mr:'集中處理成交報價、無報價申料、保固換料及倉管自主申料。',
    inbound:'按採購訂單登記每批實收數量。確認入庫後即更新庫存。'
  };
  const product = (db, code) => db.items.find(p => p.code === code);
  const suppliers = db => [...new Map(db.prices.map(p=>[p.supplierCode,p.supplierName]))];
  const poAmount = po => Math.round(po.lines.reduce((n,l)=>n+Math.round(l.qty*l.unitPrice*100),0))/100;
  const csv = (key,rows) => window.ecCsv?.setRows(key,rows);

  function inventory(db) {
    const kind = listFilter('inventory').kind;
    const rows = db.items.filter(p => match('inventory',p.code,p.name,p.spec,p.brand) &&
      (!kind || (kind === '低庫存' ? W.inventory(db,p.code).available < p.safety : p.ecType === kind)));
    csv('warehouseItems',rows.map(p=>({...p,...W.inventory(db,p.code)})));
    return table(['貨品編號','貨品名稱','EC 貨物類型','規格','品牌','單位',['總庫存'],['鎖定庫存'],['可用庫存'],['安全庫存'],['成本單價'],['銷售單價'],'操作'],
      rows.map(p => {
        const s = W.inventory(db,p.code);
        return [digits(p.code),value(p.name),value(p.ecType),value(p.spec),value(p.brand),value(p.unit),
          ...[s.onHand,s.locked].map(n => numeric(quantity(n))),numeric(`<strong>${quantity(s.available)}</strong>${s.available < p.safety ? ' ' + badge('低庫存','amber') : ''}`),
          numeric(quantity(p.safety)),numeric(money(p.costPrice)),numeric(money(p.salesPrice)),`<div class="wh-row-actions">${button('查看流水','product',p.code)}${W.can('editItem') ? button('編輯','editItem',p.code)+button('盤點調整','adjust',p.code) : ''}</div>`];
      }),undefined,'wh-inventory-table');
  }
  function prices(db) {
    const f=listFilter('prices');
    const rows=db.prices.filter(p=>{
      const item=product(db,p.productCode);
      return match('prices',p.supplierCode,p.supplierName,p.productCode,item?.name) &&
        (!f.supplier || f.supplier===p.supplierCode) && (!f.kind || f.kind===item?.ecType);
    });
    csv('warehousePrices',rows.map(p=>({...p,itemName:product(db,p.productCode)?.name,ecType:product(db,p.productCode)?.ecType})));
    return table(['供應商編碼','供應商名稱','貨品編號','貨品名稱','規格','單位','類型',['採購單價'],'操作'],
      rows.map(p => {
        const item = product(db,p.productCode);
        return [digits(p.supplierCode),value(p.supplierName),digits(p.productCode),value(item?.name),value(item?.spec),value(item?.unit),value(item?.ecType),
          numeric(money(p.purchasePrice)),`<div class="wh-row-actions">${button('詳情','priceView',p.id)}${W.can('price') ? button('編輯','price',p.id)+button('刪除','deletePrice',p.id) : ''}</div>`];
      }));
  }
  function materials(db, requests) {
    const f = listFilter('mr');
    const rows = requests.map(mr=>({...mr,listStatus:listStatus(db,mr)})).filter(mr =>
      match('mr',mr.id,mr.ticketId,mr.site,mr.quoteRef,mr.quotationId,mr.projectDesc,mr.source) &&
      (!f.category || f.category===mr.category) && (!f.kind || f.kind===mr.listStatus ||
        (f.kind==='未結' && !['已領料','已取消'].includes(W.status(db,mr)))));
    csv('warehouseMr',rows.map(mr=>({...mr,category:W.types[mr.category],contractAmount:W.can('cost') ? mr.contractAmount : undefined})));
    return table(['MR 編號','申料日期','類型','申料來源','場地','報價參考編號','關聯工單',['物料項數'],'狀態','操作'],
      rows.map(mr => [digits(mr.id),digits(mr.createdAt?.slice(0,10)),value(W.types[mr.category]),value(mr.source),value(mr.site),digits(mr.quoteRef || mr.quotationId),digits(mr.ticketId),
        numeric(quantity(mr.lines.length)),badge(mr.listStatus,tone(mr.listStatus)),button('詳情','mr',mr.id)]));
  }
  function inbound(db) {
    const kind = listFilter('inbound').kind;
    const rows=db.orders.filter(po => match('inbound',po.id,po.mrId,po.supplierName,po.supplierCode,po.orderedBy) &&
      (!kind || (kind === '未完成入庫' ? W.inbound(po) !== '已入庫' : kind === W.inbound(po))));
    csv('warehousePo',rows.map(po=>({...po,status:W.inbound(po),totalAmount:poAmount(po)})));
    return table(['採購訂單號','關聯 MR','供應商編碼','供應商','下單人','訂單日期','需到貨日期',['採購總額'],['已入庫／採購量'],'入庫狀態','操作'],
      rows.map(po=>[digits(po.id),button(po.mrId,'mr',po.mrId),digits(po.supplierCode),value(po.supplierName),value(po.orderedBy),digits(po.date),
        digits(po.expectedDate),numeric(money(poAmount(po))),numeric(quantity(sum(po.lines,'received'))+' / '+quantity(sum(po.lines,'qty'))),
        badge(W.inbound(po),tone(W.inbound(po))),button('詳情','po',po.id)]),
      '尚未建立採購訂單。可從有缺料的 MR 轉單。');
  }
  function flows(rows) {
    return table(['單號','類型','貨品編號',['庫存變動'],['鎖庫變動'],'關聯 MR／工單','操作人','時間','備註'],
      rows.map(r => [digits(r.ref),value(r.type),digits(r.code),
        numeric(r.delta ? `<strong class="${r.delta > 0?'wh-positive':''}">${r.delta > 0 ? '+' : ''}${quantity(r.delta)}</strong>` : '—'),
        numeric(r.lock ? (r.lock > 0 ? '+' : '') + quantity(r.lock) : '—'),
        [r.mrId,r.ticketId].filter(Boolean).map(digits).join('<br>') || '—',
        value(r.actor) + (r.party ? '<br><small>' + esc(r.party) + '</small>' : ''),
        digits(r.at.slice(0,16)),value(r.remark)]),'尚未有出入庫流水');
  }
  function moveButtons(db,mr,showBoth=false) {
    if (!W.can('move') || W.status(db,mr)==='已取消')return '';
    const lines=W.metrics(db,mr);
    const issue=!W.issueLock(db,mr.id)&&lines.some(l=>l.reserved && l.released>l.issued);
    const blocked=Boolean(W.issueLock(db,mr.id) || mr.ticketId && !W.recipients(db,mr,'issue').length);
    const canReturn=lines.some(l=>l.issued>l.returned) && W.recipients(db,mr,'return').length;
    return (issue || blocked || showBoth ? button('領料出庫','issue',mr.id,false,issue&&!blocked?'':'disabled') : '') +
      (canReturn || showBoth ? button('餘料退庫','return',mr.id,false,canReturn?'':'disabled') : '');
  }
  const dispatchNotice = (db,mr) => W.can('move') && W.status(db,mr)!=='已取消' && mr.ticketId && !W.recipients(db,mr,'issue').length
    ? `<small class="wh-dispatch-hint">${dispatchHint}</small>` : '';
  function kitting(db, requests) {
    const kind = listFilter('kitting').kind;
    const rows = requests.filter(mr => match('kitting',mr.id,mr.ticketId,mr.spId,mr.site) &&
      (!kind || (kind === '待確認備齊' ? !W.allocation(db,mr.id).mode :
        kind === '已領料' ? W.status(db,mr)==='已領料' : Boolean(W.allocation(db,mr.id).mode))));
    return table(['關聯工單／MR','場地',['鎖定量'],['採購入庫量'],['已領／已退'],'放行狀態','操作'],
      rows.map(mr => {
        const m = W.metrics(db,mr), s = W.status(db,mr);
        return [[mr.ticketId,mr.id].filter(Boolean).map(digits).join('<br>'),value(mr.site),numeric(quantity(sum(m,'reserved'))),
          numeric(quantity(sum(m,'received'))),numeric(quantity(sum(m,'issued'))+' / '+quantity(sum(m,'returned'))),badge(s,tone(s)) + (W.issueLock(db,mr.id)?instructions(W.issueLock(db,mr.id)):''),
          `<div class="wh-row-actions">${button('查看備料','mr',mr.id)}${moveButtons(db,mr,true)}</div>${dispatchNotice(db,mr)}`];
      }));
  }
  function flowList(db, requests) {
    const ids=new Set(requests.map(mr=>mr.id));
    const f=listFilter('flows');
    const rows=db.moves.filter(row=>(W.can('inventory') || ids.has(row.mrId)) &&
      (!f.day || row.at.startsWith(f.day)) && (!f.kind || row.type===f.kind) && match('flows',row.ref,row.mrId,row.ticketId,row.code,row.type,row.actor,row.remark));
    csv('warehouseFlows',rows);
    return flows(rows);
  }
  const activeList = () => tab()==='kitting' && state.warehouseKittingTab==='flows' ? 'flows' : tab();
  const list = (page, db, requests) => ({inventory,prices,mr:materials,inbound,kitting,flows:flowList}[page])(db,requests);
  function renderPage() {
    const page=tab(), listKey=activeList(), db=W.get(), f=listFilter(listKey);
    const add=({inventory:['item','新增物料'],prices:['price','新增供應商價格'],mr:['request','新增 MR']}[page]);
    const dataset={inventory:'warehouseItems',prices:'warehousePrices',mr:'warehouseMr',inbound:'warehousePo',flows:'warehouseFlows'}[listKey];
    const choices=listKey==='prices' ? [['','全部分類'],...W.categories] : specs[listKey];
    const listing=list(listKey,db,W.requests(db));
    return `<section class="page active pc-container wh-page"><header class="wh-page-head"><div><h1>${pages[page]}</h1>${descriptions[page] ? `<p>${descriptions[page]}</p>` : ''}</div>
      <div class="wh-tools"><input type="search" id="whSearch" value="${esc(f.q)}" aria-label="搜尋此頁" placeholder="搜尋編號、名稱或單據">
        <select id="whFilter" data-native-select aria-label="${listKey==='flows'?'流水類型':'篩選此頁'}">${opts(choices,f.kind)}</select>
        ${page==='mr' ? `<select id="whCategory" data-native-select aria-label="申料類型">${opts([['','全部類型'],...Object.entries(W.types)],f.category||'')}</select>` : ''}
        ${page==='prices' ? `<select id="whSupplier" data-native-select aria-label="供應商">${opts([['','全部供應商'],...suppliers(db)],f.supplier||'')}</select>` : ''}
        ${listKey==='flows' ? `<label>流水日期 <input type="date" id="whFlowDay" value="${esc(f.day || '')}"></label>` : ''}
        <button class="secondary-btn" type="button" data-wh-reset>重置</button>
        ${dataset ? window.ecCsv?.toolbar(dataset) || '' : ''}
        ${add && W.can(add[0]) ? button('+ '+add[1],add[0],'',true) : ''}</div></header>
      ${page==='kitting' ? `<div class="pc-subpage-tabs wh-kitting-tabs" role="tablist" aria-label="備料領退">
        <button type="button" class="secondary-btn" role="tab" aria-selected="${listKey==='kitting'}" data-wh-kitting="kitting">工單備料</button>
        <button type="button" class="secondary-btn" role="tab" aria-selected="${listKey==='flows'}" data-wh-kitting="flows">出入庫流水</button></div>` : ''}
      <div id="whList">${listing}</div></section>`;
  }
  function refresh() {
    const container=document.getElementById('whList');
    if (!screen() || !container) return;
    const db=W.get();
    container.innerHTML=list(activeList(),db,W.requests(db));
  }

  const field = (label, name, options = {}) => {
    const {type='text',initial='',required=false,entries=null,min='',step='',span=false,placeholder='',list='',readonly=false} = options;
    const attr = `name="${name}" ${required ? 'required' : ''}`;
    const input = entries !== null ? `<select ${attr}>${opts(entries,initial)}</select>` :
      type === 'textarea' ? `<textarea ${attr} rows="3" maxlength="500">${esc(initial)}</textarea>` :
        `<input ${attr} type="${type}" value="${esc(initial)}" ${min !== '' ? `min="${esc(min)}"` : ''} ${step ? `step="${step}"` : ''}
          ${list ? `list="${list}"` : ''} ${readonly?'readonly':''} ${type === 'text' ? 'maxlength="200"' : ''} placeholder="${esc(placeholder)}">`;
    return `<label class="wh-field ${span ? 'wh-span' : ''}"><span>${esc(label)} ${required ? '<b aria-hidden="true">*</b>' : '<small>選填</small>'}</span>${input}</label>`;
  };
  const num = (label,name,initial='',required=false,step='0.001',min=0) => field(label,name,{type:'number',initial,required,step,min});
  const grid = fields => `<div class="wh-form-grid">${fields.join('')}</div>`;
  const picker = db => [['','請選擇貨品'], ...db.items.map(p=>[p.code,p.code+' · '+p.name])];
  const optsTickets = () => [['','不關聯工單'], ...tickets.filter(t => t.status !== '已取消').map(t => [t.id,t.id+' · '+t.customer])];
  const instructions = content => `<p class="wh-instruction">${esc(content)}</p>`;
  function requestLine(db) {
    return `<div class="wh-request-line" data-wh-row><label><span>貨品 <b>*</b></span><select name="code" required>${productOpts(db,'')}</select><small data-wh-available aria-live="polite"></small></label>
      <label><span>需求數量 <b>*</b></span><input type="number" required name="qty" min="0.001" step="0.001"></label>
      <label><span>預算單價 <small>選填</small></span><input type="number" name="unitPrice" min="0" step="0.01"></label>
      <button class="secondary-btn" type="button" data-wh-line-remove aria-label="移除物料行">×</button></div>`;
  }
  const form = (action, body) => `<form id="whForm" data-wh-form="${action}">${body}<p class="wh-error" role="alert" hidden></p></form>`;
  const qtyField = (name, label, {initial='',max=null,step='0.001'} = {}) =>
    `<input type="number" name="${name}" min="0" ${max == null ? '' : `max="${max}"`} step="${step}" value="${esc(initial)}"
      aria-label="${esc(label)}">`;
  const rowEditor = (heading, headers, rows) => card(heading,`<div class="wh-detail-scroll"><table class="wh-table wh-form-table">
    <thead><tr>${headers.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(([id,...cells]) => `<tr data-wh-row data-wh-line="${esc(id)}">${cells.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
  function itemForm(p={}) {
    const edit=Boolean(p.code);
    return form(edit?'editItem':'item',grid([field('貨品編號','code',{required:true,initial:p.code,readonly:edit}),
      field('貨品名稱','name',{required:true,initial:p.name}),
      field('EC 貨物類型','ecType',{required:true,initial:p.ecType,entries:[['','請選擇類型'],...new Set([...W.categories,...(p.ecType?[p.ecType]:[])])]}),
      field('單位','unit',{required:true,initial:p.unit,list:'whUnits'}),
      field('規格','spec',{initial:p.spec}),field('品牌','brand',{initial:p.brand}),field('產地','origin',{initial:p.origin}),
      ...(!edit?[num('期初庫存','opening')]:[]),num('安全庫存','safety',p.safety),
      num('成本單價（HKD）','costPrice',p.costPrice,false,'0.01'),num('銷售價格（HKD）','salesPrice',p.salesPrice,false,'0.01')])
      +`<datalist id="whUnits">${['件','套','部','台','米','卷','箱','盒'].map(unit=>`<option value="${unit}"></option>`).join('')}</datalist>`);
  }
  function adjustForm(db,p) {
    const stock=W.inventory(db,p.code);
    return form('adjust',info([['貨品編號',p.code],['目前總庫存',quantity(stock.onHand)],['鎖定庫存',quantity(stock.locked)]])
      +grid([field('調整方式','adjustMode',{entries:[['count','輸入新實盤數'],['gain','盤盈（增加）'],['loss','盤虧（減少）']]}),
        num('實盤／調整數量','qty','',true),field('調整原因','remark',{required:true,type:'textarea',span:true})]));
  }
  function priceForm(db, price = {}) {
    const vendors=suppliers(db);
    return form('price',grid([field('供應商編碼','supplierCode',{required:true,initial:price.supplierCode,list:'whSuppliers'}),
      field('供應商名稱','supplierName',{required:true,initial:price.supplierName}),field('貨品','productCode',{required:true,entries:picker(db),initial:price.productCode,span:true}),
      num('採購單價（HKD）','purchasePrice',price.purchasePrice,true,'0.01')])
      +`<datalist id="whSuppliers">${opts(vendors,'')}</datalist>`);
  }
  function requestForm(db) {
    return form('request',grid([field('申料來源','source',{required:true,entries:W.sources.filter(s => state.role !== 'PUR' || s !== '倉管自主新增')}),
      field('申料類型','category',{required:true,entries:Object.entries(W.types),initial:'P'}),
      field('關聯工單','ticketId',{entries:optsTickets()}),field('場地','site',{placeholder:'有關聯工單可沿用其場地'}),
      field('工程項目／申料原因','projectDesc',{required:true,type:'textarea',span:true})])
      + card('物料明細',`<div id="whRequestRows">${requestLine(db)}</div><button class="secondary-btn" type="button" data-wh-line-add>新增物料行</button>`));
  }
  function mrBody(db,mr) {
    const lines = W.metrics(db,mr);
    const a = W.allocation(db,mr.id);
    const parts = db.orders.filter(po => po.mrId === mr.id);
    const budget = lines.reduce((total,l) => total + l.qty*l.unitPrice,0);
    const summary = info([['狀態',W.status(db,mr)],['申料類型',W.types[mr.category]],['申料來源',mr.source],['場地',mr.site],
      ['申料日期',mr.createdAt],['領料完成日',mr.completedAt],
      ['報價參考編號',mr.quoteRef],['關聯報價',related(mr.quotationId,'quoteLink',mr.id)],
      ['關聯工單',related(mr.ticketId,'workLink',mr.id)],['關聯備貨單',related(mr.spId,'spLink',mr.id)],
      ['申請人',mr.applicant],['工程項目',mr.projectDesc],...(W.can('cost') ? [['合約總價',mr.contractAmount == null?'—':money(mr.contractAmount)],['預算總額',money(budget)],['實際入庫金額',money(sum(lines,'actual'))]] : []),
      ...(a.mode ? [['確認記錄',a.lastRef+' · '+a.confirmedAt.slice(0,16)],['施工範圍',a.remark || '全部物料']] : [])]);
    const linked = tickets.find(t=>t.id===mr.ticketId);
    const stock = stockPreparations.find(sp=>sp.id===mr.spId);
    const st = W.status(db, mr);
    const guideText = W.issueLock(db,mr.id) || (st === '待配對物料' ? '尚有自訂品名未配對貨品編號，請先點「配對物料」。'
      : st === '有缺料' ? '現有可用庫存不足，可先「鎖庫備料」或「建立採購單」補貨。'
      : st === '已確認階段備齊' ? '本階段已放行，只可領取已確認數量。整單進行中，待全部備齊後提交最終 CP。'
      : st === '已確認全部備齊' ? '全部物料已備齊，主管派工後即可登記「領料出庫」。'
      : st === '全部出庫' ? '本單物料已全部領用，完工如有餘料可登記「餘料退庫」。' : '');
    const guide = guideText ? instructions(guideText) : '';
    return summary + guide + dispatchNotice(db,mr) + (linked ? card('關聯工單及備貨',info([['工單內容',linked.desc],['工單狀態',linked.status],['負責主管',linked.tl],
      ['已分派師傅',linked.master],['備貨記錄',stock ? W.stockProgress(stock,db)?.status || stock.status : '待建立備貨記錄']])) : '') + card('需求與備料明細',table(['貨品／規格','品牌','銷售備註','供應商','採購單號（PO）',['需求'],['可用'],['鎖庫'],['在途'],['缺料'],['已領／退']],
      lines.map(l=>[`<strong>${value(l.name)}</strong><br><small>${value([l.code,l.spec,l.unit].filter(Boolean).join(' · '))}</small>`,
        value(l.brand),value(l.salesRemark),value([...new Set(parts.filter(po=>po.lines.some(row=>row.mrLineId===l.id)).map(po=>po.supplierName))].join('、')),
        parts.filter(po=>po.lines.some(row=>row.mrLineId===l.id)).map(po=>allowed('inbound') ? button(po.id,'po',po.id) : digits(po.id)).join(' ') || '—',
        ...['qty','available','reserved','incoming','shortage'].map(k=>numeric(quantity(l[k]))),numeric(quantity(l.issued)+' / '+quantity(l.returned))]),'未有物料明細'))
      + (W.can('cost') ? card('預算與實際入庫',table(['貨品',['預算單價'],['預算小計'],['實際入庫量'],['實際單價'],['實際金額']],
        lines.map(l=>[value(l.name),numeric(money(l.unitPrice)),numeric(money(l.qty*l.unitPrice)),numeric(quantity(l.received)),numeric(l.received ? money(l.actual/l.received) : '—'),numeric(money(l.actual))]))) : '')
      + (parts.length ? card('關聯採購訂單',`<div class="wh-chips">${parts.map(po => allowed('inbound') ?
        button(po.id+' · '+W.inbound(po),'po',po.id):badge(po.id+' · '+W.inbound(po))).join('')}</div>`) : '');
  }
  function orderForm(db,mr) {
    const vendors = suppliers(db).map(([code,name])=>[code,code+' · '+name]);
    const lines = W.metrics(db,mr).filter(l=>l.shortage > 0);
    const initial = vendors.find(([code]) => lines.every(l => db.prices.some(p => p.supplierCode === code && p.productCode === l.code)))?.[0] || vendors[0]?.[0] || '';
    return form('po',grid([field('供應商','supplierCode',{required:true,entries:[['','請選擇供應商'],...vendors],initial}),
      field('需到貨日期','expectedDate',{required:true,type:'date',initial:W.date(),min:W.date()}),
      field('採購備註','remark',{type:'textarea',span:true})]) + instructions('只採購本次缺料。已有鎖庫、可用庫存及未到貨採購量均已計入。')
      + rowEditor('缺料明細',['貨品','未下單缺口','採購數量','採購單價（HKD）'],lines.map(l=>{
        const price = db.prices.find(p=>p.supplierCode===initial && p.productCode===l.code)?.purchasePrice;
        return [l.id,value(l.code)+'<br>'+value(l.name),quantity(l.shortage),qtyField('qty',l.name+'採購數量',{initial:price==null?0:l.shortage,max:l.shortage}),
          `<div data-wh-sku="${esc(l.code)}">${qtyField('unitPrice',l.name+'採購單價',{initial:price??'',step:'0.01'})}</div>`];
      }))+`<p class="wh-form-total">採購總額 <output data-wh-po-total aria-live="polite"></output></p>`);
  }
  const poBody = (db,po) => info([['訂單狀態',W.inbound(po)],['供應商',po.supplierName],['關聯 MR',related(po.mrId,'mr',po.mrId)],['關聯工單',po.ticketId],
    ['供應商編碼',po.supplierCode],['下單人',po.orderedBy],['採購總額',money(poAmount(po))],['訂單日期',po.date],['需到貨日期',po.expectedDate],['採購備註',po.remark]])
    + card('訂單明細',table(['貨品編號','貨品名稱','規格','單位',['採購量'],['已入庫'],['尚欠'],['採購單價'],['行小計']],
      po.lines.map(l=>[digits(l.code),value(l.name),value(l.spec),value(l.unit),numeric(quantity(l.qty)),numeric(quantity(l.received)),numeric(quantity(l.qty-l.received)),numeric(money(l.unitPrice)),numeric(money(l.qty*l.unitPrice))])))
    + card('收貨記錄',table(['入庫單號','操作人','登記時間','收貨明細'],db.receipts.filter(r=>r.poId===po.id).map(r=>
      [digits(r.id),value(r.actor),digits(r.at.slice(0,16)),value(r.lines.map(l=>l.code+' × '+quantity(l.qty)).join('、'))]),'尚未收貨'));
  function receiveForm(db,po) {
    return form('receive',grid([field('入庫單號','grn',{required:true,initial:W.grnSuggestion(db),placeholder:'輸入送貨單或入庫單號'}),field('備註','remark')])
      + '<button class="secondary-btn" type="button" data-wh-fill-receive>一鍵填滿尚欠數</button>' + rowEditor('本批實收',['貨品','尚欠數量','本次入庫數量'],po.lines.filter(l=>l.received < l.qty).map(l=>
        [l.id,value(l.name),quantity(l.qty-l.received),qtyField('qty',l.name+'本次入庫',{max:Math.round((l.qty-l.received)*1000)/1000})])));
  }
  function mapForm(db,mr) {
    return form('map',rowEditor('報價物料配對',['報價明細','庫存貨品'],mr.lines.filter(l=>!l.code).map(l=>
      [l.id,value(l.name),`<select name="code" aria-label="${esc(l.name)}的庫存貨品" required>${productOpts(db,'')}</select>`])));
  }
  function confirmForm(db,mr,mode) {
    const stage = mode === 'stage';
    return form('confirm',instructions('更新備料狀態並通知主管，由主管決定是否安排施工。')
      + grid([field('施工範圍','remark',{required:stage,type:'textarea',span:true})])
      + (stage ? field('階段放行','release',{required:true,entries:[['','請選擇'],['yes','本階段物料已齊套，確認放行（整單進行中至最終 CP）']]}) : '')
      + (stage ? rowEditor('本階段可用物料',['貨品','可確認量','本次確認數量'],W.metrics(db,mr).filter(l=>l.reserved+l.issued>l.released).map(l=>{
        const max = Math.round((l.reserved+l.issued-l.released)*1000)/1000;
        return [l.id,value(l.name),quantity(max),qtyField('qty',l.name+'本階段數量',{max})];
      })) : ''));
  }
  function moveForm(db,mr,mode) {
    const parties = W.recipients(db,mr,mode);
    const isIssue = mode === 'issue';
    const rows = W.metrics(db,mr).filter(l=>isIssue ? l.reserved && l.released>l.issued : l.issued > l.returned);
    return form('move',grid([field(isIssue?'領料師傅':'退料師傅','party',{required:true,entries:parties,initial:parties[0]}),
      field(isIssue?'領料單號':'退庫單號','ref',{placeholder:'留空會自動編號'}),field('備註','remark',{span:true})])
      + rowEditor(isIssue?'領料明細':'退庫明細',['貨品',isIssue?'可領數量':'可退數量','本次數量'],rows.map(l=>{
        const max = isIssue?Math.min(l.reserved,l.released-l.issued):W.returnable(db,mr.id,l.id,parties[0]);
        const rounded = Math.round(max*1000)/1000;
        return [l.id,value(l.name),`<span data-wh-move-max>${quantity(rounded)}</span>`,qtyField('qty',l.name+'本次數量',{max:rounded})];
      })));
  }
  function mrActions(db,mr) {
    if (W.status(db,mr)==='已取消')return '';
    const m = W.metrics(db,mr);
    const mapped = m.length && m.every(l=>l.code);
    const options = [];
    if (W.can('allocate') && m.some(l=>!l.code)) options.push(['配對物料','map']);
    if (W.can('allocate') && m.some(l=>l.code && l.needed>0 && l.available>0)) options.push(['鎖庫備料','allocate']);
    if (W.can('po') && mapped && m.some(l=>l.shortage>0)) options.push(['生成採購單','order']);
    if (W.can('confirm') && W.allocation(db,mr.id).mode !== 'full' && mapped) {
      if (!W.pendingPo(db,mr.id) && m.every(l=>l.needed===0)) options.push(['確認全部備齊','full']);
      else if (m.some(l=>l.reserved+l.issued>l.released)) options.push(['確認階段備齊','stage']);
    }
    return options.map(([label,action],i)=>button(label,action,mr.id,i===0)).join('') + moveButtons(db,mr);
  }
  function linkedRecord(db,mr,mode) {
    if (mode==='workLink') {
      const t=tickets.find(row=>row.id===mr.ticketId);
      if(t)return {title:t.id,body:info([['客戶',t.customer],['場地',t.address],['工單內容',t.desc],['工單狀態',t.status],
        ['負責主管',t.tl],['已分派師傅',t.master]])};
    }
    if (mode==='quoteLink') {
      const q=quotations.find(row=>row.id===mr.quotationId);
      if(q)return {title:q.id,body:info([['報價參考編號',q.ourRef],['客戶',q.customerName],['報價內容',q.title],
        ['狀態',quotationStatusLabel(q.status)],...(W.can('cost')?[['合約總價',money(mr.contractAmount)]]:[])])};
    }
    if (mode==='spLink') {
      const sp=stockPreparations.find(row=>row.id===mr.spId);
      if(sp)return {title:sp.id,body:info([['客戶',sp.customerName],['關聯工單',mr.ticketId],['材料狀態',W.stockProgress(sp,db)?.status||sp.status]])};
    }
    return null;
  }
  function content(db, {mode,id,arrival=false}) {
    const mr = W.requests(db).find(r=>r.id===id);
    const po = db.orders.find(r=>r.id===id);
    const p = product(db,id);
    const price = db.prices.find(r=>r.id===id);
    const save = text => `<button type="submit" class="primary-btn" form="whForm">${text}</button>`;
    const result = (title, body, actions = '', wide = true) => ({title,body,actions,wide});
    if (mode === 'item' && W.can('item')) return result('新增物料',itemForm(),save('儲存物料'),false);
    if (mode==='editItem' && p && W.can('editItem')) return result('編輯物料',itemForm(p),save('儲存物料'),false);
    if (mode==='adjust' && p && W.can('adjust')) return result('盤點調整',adjustForm(db,p),save('確認調整'),false);
    if (mode === 'product' && p && W.can('inventory')) {
      const s=W.inventory(db,p.code);
      return result(p.name,info([['貨品編號',p.code],['產品編號',p.productNo],['銷售價格',money(p.salesPrice)],...(W.can('cost')?[['成本單價',money(p.costPrice)]]:[]),['總庫存',quantity(s.onHand)+' '+p.unit],['鎖定庫存',quantity(s.locked)+' '+p.unit],
        ['可用庫存',quantity(s.available)+' '+p.unit],['規格',p.spec],['品牌',p.brand],['產地',p.origin]])
        +card('單品出入庫流水',flows(db.moves.filter(r=>r.code===p.code))),
        W.can('editItem') ? button('編輯','editItem',p.code)+button('盤點調整','adjust',p.code) : '');
    }
    if (mode === 'price' && W.can('price') && (!id || price)) return result(id?'編輯供應商價格':'新增供應商價格',priceForm(db,price),save('儲存價格'),false);
    if (mode === 'priceView' && price && W.can('suppliers')) {
      const item=product(db,price.productCode);
      return result('供應商價格詳情',info([['供應商',price.supplierName],['供應商編碼',price.supplierCode],['貨品編號',price.productCode],
        ['貨品名稱',item?.name],['規格',item?.spec],['單位',item?.unit],['類型',item?.ecType],['採購單價',money(price.purchasePrice)]]),
        W.can('price') ? button('編輯','price',id)+button('刪除','deletePrice',id) : '',false);
    }
    if (mode==='deletePrice' && price && W.can('deletePrice'))return result('刪除供應商價格',
      form('deletePrice',instructions('刪除 '+price.supplierName+' 的 '+price.productCode+' 價格。已下單的採購單保留原單價。')),save('刪除價格'),false);
    if (['workLink','quoteLink','spLink'].includes(mode) && mr) {
      const linked=linkedRecord(db,mr,mode);
      if(linked)return result(linked.title,linked.body,'',false);
    }
    if (mode === 'request' && W.can('request')) return result('新增 MR 材料需求單',requestForm(db),save('建立 MR'));
    if (mode === 'mr' && mr) return result(mr.id,mrBody(db,mr),mrActions(db,mr));
    if (mode === 'order' && mr && W.can('po')) return result('由 MR 生成採購訂單',orderForm(db,mr),save('建立採購訂單'));
    if (mode === 'po' && po && W.can('orders')) return result(po.id,poBody(db,po),
      (W.can('receive') && W.inbound(po)!=='已入庫' ? button('登記分批收貨入庫','receive',id,true) : '') +
      (arrival ? button('前往 MR 鎖庫備料','mr',po.mrId,true) : ''));
    if (mode === 'receive' && po && W.can('receive')) return result('登記分批收貨入庫',receiveForm(db,po),save('確認入庫'));
    if (mode === 'map' && mr && W.can('allocate')) return result('配對報價物料',mapForm(db,mr),save('儲存配對'));
    if (['stage','full'].includes(mode) && mr && W.can('confirm')) return result(mode==='stage'?'確認階段備齊':'確認全部備齊',
      confirmForm(db,mr,mode),save(mode==='stage'?'確認階段備齊':'確認全部備齊'));
    if (['issue','return'].includes(mode) && mr && W.can('move') && W.recipients(db,mr,mode).length) return result(mode==='issue'?'領料出庫':'餘料退庫',
      moveForm(db,mr,mode),save(mode==='issue'?'確認出庫':'確認退庫'));
    return null;
  }
  function open(mode,id='',arrival=false) {
    const db = W.get();
    const detail = content(db,{mode,id,arrival});
    if (!detail) { toast('找不到單據，或目前身份沒有操作權限', 'error'); return; }
    if (!drawer) previousFocus = document.activeElement;
    document.getElementById('warehouseDrawer')?.remove();
    drawer = {mode,id};
    const back = {editItem:'product',adjust:'product',deletePrice:'priceView',workLink:'mr',quoteLink:'mr',spLink:'mr',order:'mr',map:'mr',stage:'mr',full:'mr',issue:'mr',return:'mr',receive:'po'}[mode];
    document.body.insertAdjacentHTML('beforeend',`<div class="wh-overlay" id="warehouseDrawer">
      <aside class="wh-drawer ${detail.wide?'wh-drawer-wide':''}" role="dialog" aria-modal="true" aria-labelledby="whDrawerTitle">
        <header><h2 id="whDrawerTitle">${esc(detail.title)}</h2><button class="wh-close" type="button" aria-label="關閉" data-wh-close>×</button></header>
        <div class="wh-drawer-content">${detail.body}</div>
        <footer>${back ? button('返回',back,id) : '<button type="button" class="secondary-btn" data-wh-close>關閉</button>'}
          ${detail.actions}</footer>
      </aside></div>`);
    document.getElementById('whDrawerTitle').setAttribute('tabindex','-1');
    document.getElementById('whDrawerTitle').focus();
    if(mode==='order') updateOrderTotal(document.getElementById('whForm'));
  }
  function close(restore = true) {
    document.getElementById('warehouseDrawer')?.remove();
    drawer = null;
    if (restore && previousFocus?.isConnected) previousFocus.focus();
    previousFocus = null;
  }
  function openMr(id) {
    if (document.getElementById('spDrawerOverlay')) hideSpDrawer();
    const prior = document.querySelector('#woDrawerOverlay');
    if (prior) prior.remove();
    if (typeof workOrderState !== 'undefined') workOrderState.selectedWorkOrderId = null;
    if (go('mr')) open('mr',id);
  }
  const confirmations = {
    deletePrice:['確定刪除供應商價格？','之後轉採購單將不再帶入此價格，已下單的價格仍保留。','確認刪除'],
    receive:['確認登記入庫？','確認後會增加庫存及累計已入庫數量。','確認入庫'],
    confirm:['確認本次備料？','確認後會更新備貨與工單狀態，並通知主管。','確認備料'],
    move:['確認登記庫存變動？','確認後會更新庫存和出入庫流水。','確認登記']
  };
  const success = {
    item:'已新增物料',editItem:'已更新物料',adjust:'已登記盤點調整',deletePrice:'已刪除供應商價格',price:'已儲存供應商價格',request:'已建立材料需求單',po:'已建立採購訂單',receive:'已登記本批入庫',
    map:'已儲存物料配對',confirm:'已確認備料狀態',move:'已更新庫存和出入庫流水'
  };
  document.addEventListener('submit',async event=>{
    const form = event.target;
    if (!form.matches('#whForm') || !drawer) return;
    event.preventDefault();
    const {mode,id} = drawer;
    const action = form.dataset.whForm;
    const fields = Object.fromEntries(new FormData(form));
    const rowFields = element => Object.fromEntries([...element.querySelectorAll('[name]')].map(input=>[input.name,input.value]));
    const rows = [...form.querySelectorAll('[data-wh-row]')].map(element=>({id:element.dataset.whLine,...rowFields(element)}));
    const error = form.querySelector('.wh-error');
    error.hidden = true;
    const control = document.querySelector('[form="whForm"]');
    if (control) control.disabled = true;
    try {
      const confirm = confirmations[action];
      if (confirm && !await openActionConfirmation({title:confirm[0],body:confirm[1],confirmText:confirm[2]})) return;
      const target = await W.transact(action==='map'?'allocate':action,{id,mode,fields,rows,
        productCodes:action==='map'?Object.fromEntries(rows.map(r=>[r.id,r.code])):undefined});
      if (screen()) refresh();
      else if (state.view==='pc' && state.page==='dashboard')render();
      const next = {item:'product',editItem:'product',adjust:'product',request:'mr',po:'po',receive:'po',map:'mr',confirm:'mr',move:'mr'}[action];
      if (['item','editItem'].includes(action)) updateWarehouseProductOptions();
      if (next) open(next,target,action==='receive');
      else close();
      toast(success[action],'success');
    } catch(err) {
      error.textContent=err.message;
      error.hidden=false;
      error.scrollIntoView({block:'nearest'});
    } finally { if (control) control.disabled=false; }
  });
  document.addEventListener('click',async event=>{
    const target = event.target.closest('button');
    if (event.target.id==='warehouseDrawer' || target?.hasAttribute('data-wh-close')) { close(); return; }
    if (!target) return;
    if (target.hasAttribute('data-wh-toggle')) {
      event.stopImmediatePropagation();
      const parent=target.closest('[data-wh-collapsed]');
      if(parent) {
        openNav(parent);
        navPopover.querySelector('button')?.focus();
      } else if (target.closest('#navList')) {
        state.warehouseOpen = !(state.warehouseOpen ?? screen());
        renderShell();
        document.querySelector('#navList [data-wh-toggle]')?.focus();
      } else go(tab(),'');
      return;
    }
    if (target.dataset.whPage) { go(target.dataset.whPage,target.dataset.whKind ?? ''); return; }
    if (navPopover && !target.closest('#whNavPopover'))closeNav();
    if (target.dataset.whKitting) {
      state.warehouseKittingTab=target.dataset.whKitting;
      render();
      document.querySelector('[data-wh-kitting][aria-selected="true"]')?.focus();
      return;
    }
    if (target.hasAttribute('data-wh-reset')) {
      delete filters[activeList()];
      render();
      return;
    }
    if (target.hasAttribute('data-wh-fill-receive')) {
      document.querySelectorAll('#whForm [data-wh-row] input[name="qty"]').forEach(input=>{input.value=input.max;});
      return;
    }
    if (target.hasAttribute('data-wh-line-add')) {
      document.getElementById('whRequestRows').insertAdjacentHTML('beforeend',requestLine(W.get()));
      return;
    }
    if (target.hasAttribute('data-wh-line-remove')) {
      if (target.closest('#whRequestRows').children.length > 1) target.closest('[data-wh-row]').remove();
      else toast('請保留至少一項物料','error');
      return;
    }
    const action = target.dataset.whAction;
    if (!action) return;
    const id = target.dataset.whId;
    if (action==='quoteLink' || action==='workLink' || action==='spLink') {
      const mr=W.requests(W.get()).find(row=>row.id===id);
      if (!mr) return;
      if (action==='quoteLink' && mr.quotationId && hasPagePermission(state.role,'quotations') &&
          quotations.some(q=>q.id===mr.quotationId && canReadQuotationRecord(q))) {
        close(false); setPage('quotations'); openQuotationDrawer(mr.quotationId); return;
      }
      if (action==='workLink' && mr.ticketId && hasPagePermission(state.role,'workorder') &&
          tickets.some(t=>t.id===mr.ticketId && canReadCallRecord(t))) {
        close(false); setPage('workorder'); openCallDetail(mr.ticketId); return;
      }
      if (action==='spLink' && mr.spId && hasPagePermission(state.role,'procurement') &&
          stockPreparations.some(sp=>sp.id===mr.spId)) {
        close(false); setPage('procurement'); showSpDrawer(mr.spId); return;
      }
    }
    if (action !== 'allocate') { open(action,id); return; }
    const ok = await openActionConfirmation({title:'鎖定可用庫存？',body:'將鎖定此 MR 現時可用的庫存，尚未備齊的數量會繼續保留在待處理清單。',confirmText:'確認鎖庫'});
    if (!ok) return;
    try { await W.transact('allocate',{id}); refresh(); open('mr',id); toast('已鎖庫備料','success'); }
    catch(err) { toast(err.message,'error'); }
  });
  function updateOrderTotal(form) {
    const rows=[...form.querySelectorAll('[data-wh-row]')];
    const total=rows.reduce((sum,row)=>sum+Math.round(Number(row.querySelector('[name="qty"]').value)*Number(row.querySelector('[name="unitPrice"]').value)*100),0);
    form.querySelector('[data-wh-po-total]').textContent=money(total/100);
  }
  document.addEventListener('input',event=>{
    if (event.target.id==='whSearch') {
      listFilter(activeList()).q=event.target.value;
      refresh();
    }
    const order=event.target.closest('[data-wh-form="po"]');
    if(order)updateOrderTotal(order);
  });
  document.addEventListener('change',event=>{
    const field = event.target;
    const filterKey={whFilter:'kind',whCategory:'category',whSupplier:'supplier',whFlowDay:'day'}[field.id];
    if(filterKey) { listFilter(activeList())[filterKey]=field.value; refresh(); }
    const form=field.closest('#whForm');
    if (!form || !drawer) return;
    const db=W.get();
    if (drawer.mode==='request' && field.name==='code') {
      const p=product(db,field.value), row=field.closest('[data-wh-row]');
      row.querySelector('[name="unitPrice"]').value=p && W.can('cost') ? p.costPrice : '';
      row.querySelector('[data-wh-available]').textContent=p?'可用庫存 '+quantity(W.inventory(db,p.code).available)+' '+p.unit:'';
    }
    if (drawer.mode==='request' && field.name==='ticketId') {
      const t=tickets.find(row=>row.id===field.value);
      if(t)form.elements.site.value=t.address||t.customer||'';
    }
    if (field.name==='supplierCode' && drawer.mode==='price') {
      const name=db.prices.find(p=>p.supplierCode===field.value.trim().toUpperCase())?.supplierName;
      if(name)form.elements.supplierName.value=name;
    }
    if (field.name==='supplierCode' && drawer.mode==='order') {
      form.querySelectorAll('[data-wh-sku]').forEach(cell=>{
        const price=db.prices.find(p=>p.supplierCode===field.value && p.productCode===cell.dataset.whSku)?.purchasePrice;
        const qty=cell.closest('tr').querySelector('[name="qty"]');
        cell.querySelector('input').value=price??'';
        qty.value=price==null?0:(Number(qty.value) || qty.max);
      });
      updateOrderTotal(form);
    }
    if (field.name==='party' && drawer.mode==='return') document.querySelectorAll('[data-wh-move-max]').forEach(cell=>{
      const row=cell.closest('[data-wh-line]');
      const max=W.returnable(db,drawer.id,row.dataset.whLine,field.value);
      cell.textContent=quantity(max);
      row.querySelector('input').max=max;
      row.querySelector('input').value='';
    });
  });
  document.addEventListener('keydown',event=>{
    if (navPopover && event.key==='Escape') {
      document.querySelector('[data-wh-collapsed] [data-wh-toggle]')?.focus();
      closeNav();
      return;
    }
    if (!drawer || document.querySelector('[data-action-confirmation]')) return;
    if (event.key==='Escape') { close(); return; }
    if (event.key!=='Tab') return;
    const elements=[...document.querySelectorAll('#warehouseDrawer button:not(:disabled), #warehouseDrawer input, #warehouseDrawer select, #warehouseDrawer textarea')];
    const first=elements[0], last=elements.at(-1);
    if (event.shiftKey && document.activeElement===first) { event.preventDefault(); last?.focus(); }
    if (!event.shiftKey && document.activeElement===last) { event.preventDefault(); first?.focus(); }
  });
  window.addEventListener('storage',event=>{
    if (event.key===W.key && screen()) refresh();
  });
  window.ecWarehouseUi={nav,go,open,render:renderPage,title:()=>pages[tab()],close,openMr};
  if (screen()) render();
})();
