/* 共用顯示層。保留業務資料、表單值及既有事件處理。 */
(() => {
  const tableSelector = 'table:not(.ec-inv-info,.ec-inv-items,.ec-inv-totals,.ec-receipt-info)';
  const tableWrappers = '.pc-table-wrapper,.data-table-wrap,.qm-table-scroll,.sp-items-wrap,.qm-material-table-wrap,.quote-material-scroll,.quotation-history-table-wrap,.wb-table-wrap,.table-scroll,.ui-table-scroll';
  const printPreview = '.quotation-print-preview-paper,.ec-invoice-print,.ec-inv-page,.ec-receipt,.sr-print-page';
  const drawers = '.wo-drawer,.dm-drawer';
  const dialogBody = '.wo-drawer-body,.dm-drawer-body,.dispatch-modal-body,.qf-body,.um-modal-body';
  const controls = 'button,a[href],input[type=submit]';
  const statusTones = [
    ['danger', /緊急|逾期|已取消|不通過|未中標|丟單|失敗|作廢|拒絕|^CM$/],
    ['neutral', /草稿|未啟用|未啓用|已歸檔|已後補歸檔|停用|禁用|離職/],
    ['warning', /^待|未派|未核|未收|停滯|未到/],
    ['success', /已完成|已中單|已中標|已收款|已驗收|已入庫|已到貨|已開具|已關單|已確認|已提交|雙支線均已完工|啟用|啓用|生效/],
    ['info', /處理中|報價中|修訂中|已投標|已分派|已排程|已下單|已發貨|已安排|進行中/]
  ];
  const zhTerms = [
    ['搜索','搜尋'],['創建','建立'],['登錄','登入'],['郵箱','電郵'],['工作人員信息','人員資料'],
    ['客戶信息','客戶資料'],['保存配置','儲存設定'],['配置','設定'],['備註信息','備註'],['用戶信息','用戶資料'],['MVP 固定狀態，不新增主狀態','工單流程狀態'],['採購及備貨管理模塊','採購及備貨管理'],['基本信息','基本資料'],['權限信息','角色權限'],['聯繫人','聯絡人'],
    ['聯繫電話','聯絡電話'],['服務器','伺服器'],['支持','支援'],['當前','目前'],['數據字典','資料字典'],
    ['自动','自動'],['后补','後補'],['同步并','同步並'],['EC Contract No.','EC 合約編號'],['EC Contract No','EC 合約編號'],
    ['OUR REF','本公司參考編號'],['Contract No.','合約編號'],['Contract No','合約編號'],['信息','資料'],['Internal Ref','內部編號'],['Customer ID','客戶編號'],['Sales Rep','銷售負責人'],
    ['Payment Terms','付款條款'],['Shipping Method','送貨方式'],['Ship Date','送貨日期'],
    ['Completion Date','完工日期'],['Billing Period','帳期'],['Billing Address','帳單地址'],
    ['Due Date','到期日'],['Job Code','工作編號'],['Job ID','工作編號']
  ];
  const uiDateFormat = new Intl.DateTimeFormat('sv-SE', { timeZone:'Asia/Hong_Kong', year:'numeric', month:'2-digit',
    day:'2-digit', hour:'2-digit', minute:'2-digit', hourCycle:'h23' });
  const simplify = globalThis.ecHKCharacters || {};
  const simplified = new RegExp('['+Object.keys(simplify).join('')+']','g');
  const pad = value => String(value).padStart(2,'0');
  const formatDate = (raw,y,m,d,period,h,min) => {
    if(+m<1||+m>12||+d<1||+d>31)return raw;
    const day=y+'-'+pad(m)+'-'+pad(d);
    if(h==null)return day;
    const hour=period?(+h%12+(['下午','中午','pm'].includes(period)?12:0)):(+h%24);
    return day+' '+pad(hour)+':'+min;
  };
  const ecI18n = globalThis.ecI18n || { get:()=>'zh-TW', T2S:{}, T2S_RE:/[]/g, toEnglish:t=>t };
  const toSimplified = value => Object.keys(ecI18n.T2S).length ? value.replace(ecI18n.T2S_RE, letter=>ecI18n.T2S[letter]) : value;
  const applyDates = value => value
    .replace(/\b(20\d{2})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?(Z|[+-]\d{2}:\d{2})?\b/g,
      (raw,y,m,d,h,min,zone)=>zone&&Number.isFinite(Date.parse(raw))?uiDateFormat.format(new Date(raw)):`${y}-${m}-${d} ${h}:${min}`)
    .replace(/\b(\d{1,2})\/(\d{1,2})\/(20\d{2})(?:[\s,，]+(?:(上午|下午|中午|凌晨)\s*)?(\d{1,2}):(\d{2})(?::\d{2})?(?:\s*([ap]m)\b)?)?(?!\d)/gi,
      (raw,d,m,y,period,h,min,suffix)=>formatDate(raw,y,m,d,period||suffix?.toLowerCase(),h,min))
    .replace(/\b(20\d{2})[/-](\d{1,2})[/-](\d{1,2})(?:[\s,，]+(?:(上午|下午|中午|凌晨)\s*)?(\d{1,2}):(\d{2})(?::\d{2})?)?(?!\d)/g,
      formatDate);
  const localize = value => {
    const lang = ecI18n.get();
    if (lang === 'zh-CN') return applyDates(toSimplified(value));
    let text = Object.keys(simplify).length ? value.replace(simplified, letter=>simplify[letter]) : value;
    for(const [before,after] of zhTerms) if(text.includes(before))text=text.replaceAll(before,after);
    text = applyDates(text);
    return lang === 'en' ? ecI18n.toEnglish(text) : text;
  };

  function normalizeText(root) {
    const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
    for(let node=walker.nextNode();node;node=walker.nextNode()){
      const parent=node.parentElement;
      if(!parent||!node.data.trim()||parent.closest('script,style,textarea,svg,[contenteditable],'+printPreview))continue;
      let value=localize(node.data);
      const legacy=value.match(/^(\s*)(\d{1,2})[/-](\d{1,2})\s+(\d{1,2}):(\d{2})(\s*)$/);
      if(legacy&&+legacy[2]<=12&&+legacy[3]<=31){
        const nearby=parent.closest('tr,.wo-drawer,.sheet-body')?.textContent||'';
        const year=nearby.match(/WO-(20\d{2})\d{4}/)?.[1]||String(new Date().getFullYear());
        const [,start,month,day,hour,minute,end]=legacy;
        value=`${start}${year}-${pad(month)}-${pad(day)} ${pad(+hour%24)}:${minute}${end}`;
      }
      if(value===node.data)continue;
      if(parent.tagName==='OPTION'&&!parent.hasAttribute('value'))parent.value=parent.value;
      node.data=value;
    }
  }

  const tableRecords=new WeakMap();
  const observers=new ResizeObserver(entries=>{
    for(const {target} of entries){
      const table=target.querySelector(':scope > table.ui-table');
      if(table)updateTableWidth(table);
    }
  });

  function updateTableWidth(table) {
    const record=tableRecords.get(table);
    if(!record)return;
    const {wrapper,first,actions,money}=record;
    if(!wrapper.clientWidth)return;
    const wide=table.scrollWidth>wrapper.clientWidth+2;
    table.toggleAttribute('data-ui-wide',wide);
    const leading=wide&&first?first.getBoundingClientRect().width:0;
    const trailing=wide&&actions?actions.getBoundingClientRect().width:0;
    const moneyWidths=money.map(group=>group[0]?.getBoundingClientRect().width||0);
    const moneyTotal=moneyWidths.reduce((sum,width)=>sum+width,0);
    const pinMoney=wide&&wrapper.clientWidth>leading+trailing+moneyTotal+120;
    wrapper.style.setProperty('--ui-leading',leading+'px');
    wrapper.style.setProperty('--ui-trailing',(trailing+(pinMoney?moneyTotal:0))+'px');
    let left=leading,right=trailing+moneyTotal;
    for(const [index,group] of money.entries()){
      right-=moneyWidths[index];
      for(const cell of group){
        cell.toggleAttribute('data-ui-pin',pinMoney);
        if(pinMoney){
          cell.style.setProperty('--ui-money-left',left+'px');
          cell.style.setProperty('--ui-money-right',right+'px');
        }
      }
      left+=moneyWidths[index];
    }
  }

  function decorateTable(table) {
    const header=table.tHead?.rows[0];
    if(!header||table.closest(printPreview))return;
    let wrapper=table.parentElement;
    if(!wrapper.matches(tableWrappers)){
      if(getComputedStyle(wrapper).overflowX==='auto'||getComputedStyle(wrapper).overflowX==='scroll'){
        wrapper.classList.add('ui-table-scroll');
      }else{
        wrapper=document.createElement('div');
        wrapper.className='ui-table-scroll';
        table.before(wrapper);
        wrapper.append(table);
      }
    }
    wrapper.classList.add('ui-table-scroll');
    table.classList.add('ui-table');
    const headers=[...header.cells];
    // 選取欄與主要編號一併保留，並將小計和合計留在操作欄之外。
    const columns=headers.map(cell=>cell.textContent.trim());
    const actionIndex=columns.findLastIndex(title=>/^(操作|操作選項|動作|詳情|Actions?)$/i.test(title));
    const firstIndex=columns.findIndex(Boolean);
    const groups=columns.map(()=>[]);
    for(const row of table.rows){
      const cells=[...row.cells];
      if(cells.length===1&&cells[0].colSpan>1){
        if(/^(暫無|沒有|未找到|未有|找不到|尚無)/.test(cells[0].textContent.trim()))cells[0].classList.add('ui-empty-cell');
        continue;
      }
      if(cells.length!==columns.length||cells.some(cell=>cell.colSpan!==1))continue;
      for(const [index,cell] of cells.entries()){
        const label=columns[index];
        const money=/(金額|單價|小計|報價總|總價|總額|銀碼|帳款|結餘|收款額|價值|收費|^合計|Amount|Unit Price|^Total)/i.test(label);
        const numeric=money||/數量|^數目$|份數|筆數|次數|期數|^Qty|^Quantity/i.test(label);
        cell.classList.toggle('ui-first',index===firstIndex&&index!==actionIndex);
        cell.classList.toggle('ui-actions',index===actionIndex);
        cell.classList.toggle('ui-number',numeric);
        cell.classList.toggle('ui-money',money);
        if(money)groups[index].push(cell);
        if(index===actionIndex){
          const directActions=[...cell.children].filter(child=>child.matches(controls));
          if(directActions.length>1){
            const group=Object.assign(document.createElement("div"),{className:"ui-action-group"});
            directActions[0].before(group);
            group.append(...directActions);
          }
          for(const button of cell.querySelectorAll(controls)){
            button.toggleAttribute('data-ui-detail',/^(詳情|查看|檢視|查看詳情)$/.test(button.textContent.trim()));
          }
        }
      }
    }
    const previous=tableRecords.get(table);
    tableRecords.set(table,{wrapper,first:headers[firstIndex],actions:headers[actionIndex],money:groups.filter(group=>group.length)});
    if(!previous)observers.observe(wrapper);
    updateTableWidth(table);
  }

  function markActions(container,footer=false) {
    const buttons=[...container.querySelectorAll(controls)].filter(button=>!button.closest('.ui-table,.fin-more-menu,[role=menu]')&&
      button.getClientRects().length&&button.textContent.trim());
    const primary=buttons.filter(button=>button.matches('.primary-btn,.wb-primary,.qf-btn-primary,.qf-btn-save,.um-btn-primary,.primary'));
    const danger=button=>/^(刪除|作廢|撤銷|清空|拒絕|取消此|放棄|重設演示)/.test(button.textContent.trim())||
      button.matches('.danger-btn,.wo-delete-btn,[data-ui-destructive]');
    const chosen=primary.filter(button=>!danger(button)).at(-1);
    if(footer)container.classList.add('ui-dialog-footer');
    for(const button of buttons){
      const destructive=danger(button);
      if(destructive)button.dataset.uiDanger='true';
      else delete button.dataset.uiDanger;
      const isPrimary=button===chosen;
      button.classList.toggle('ui-main-action',isPrimary);
      button.toggleAttribute('data-ui-secondary',primary.includes(button)&&!isPrimary);
    }
  }

  function decorateDrawer(drawer) {
    const finance=/^(發票詳情|待開票詳情|待開票|收款詳情|保養合約詳情|會計客戶檔案詳情)/.test(drawer.getAttribute('aria-label')||'');
    drawer.toggleAttribute('data-ui-complex',Boolean(finance||drawer.closest('.qm-layout,#spDrawerOverlay')||drawer.querySelector('table')));
    for(const grid of drawer.querySelectorAll('.wo-detail-grid,.dm-detail-grid,.component-call-detail-grid')){
      // 每遇通欄重新計算同一列的格數。
      const items=[...grid.children].filter(child=>!child.hidden);
      let fields=0;
      for(const child of items){
        child.classList.remove('ui-span-end');
        fields=child.matches('.full-width,.wo-detail-empty,[style*="grid-column"]')?0:fields+1;
      }
      if(fields%2===1&&items.length)items.at(-1).classList.add('ui-span-end');
    }
  }

  function decorateForm(form) {
    for(const field of form.querySelectorAll('input:not([type=hidden],[type=checkbox],[type=radio],[type=file],[type=button],[type=submit]),textarea,select')){
      const item=field.closest('label,.qf-field,.field,.dm-form-group,.rem-won-field');
      const label=field.labels?.[0]||item?.querySelector('label,.qf-label,.wo-detail-label')||(item?.matches('label')?item:null);
      if(!label||label.closest('.ui-table'))continue;
      const labelCopy=label.cloneNode(true);
      labelCopy.querySelectorAll('input,select,textarea,button,.ui-optional,.ui-required').forEach(node=>node.remove());
      const name=labelCopy.textContent.trim();
      const optional=!field.required&&!/[＊*]/.test(name)&&!label.matches('.required')&&!label.querySelector('.req,.required-mark,.ui-required')&&/備註|客戶確認文件|標書負責人/.test(name);
      const textWithStar=[...label.childNodes].find(node=>node.nodeType===Node.TEXT_NODE&&/[＊*]\s*$/.test(node.data));
      if(textWithStar){
        textWithStar.data=textWithStar.data.replace(/\s*[＊*]\s*$/,'');
        const star=Object.assign(document.createElement('span'),{className:'ui-required',textContent:'*'});
        star.setAttribute('aria-hidden','true');
        textWithStar.after(star);
      }
      const required=field.required&&!/[＊*]/.test(name)&&!(label.matches('.required')||label.querySelector('.req,.required-mark,.ui-required'));
      if(optional&&!/選填|可選|可後補|非必填/.test(name)&&!label.querySelector('.ui-optional')){
        const hint=Object.assign(document.createElement('span'),{className:'ui-optional',textContent:'選填'});
        label.insertBefore(hint,field.parentElement===label?field:null);
      }else if(required){
        const star=Object.assign(document.createElement('span'),{className:'ui-required',textContent:'*'});
        star.setAttribute('aria-hidden','true');
        label.insertBefore(star,field.parentElement===label?field:null);
      }
    }
  }

  function decorateUpload(input) {
    if(input.hidden||input.closest('.ba-slot,.cp-photo')||getComputedStyle(input).display==='none'||getComputedStyle(input).opacity==='0')return;
    const wrapper=Object.assign(document.createElement('div'),{className:'ui-file-control'});
    const trigger=Object.assign(document.createElement('button'),{type:'button',className:'secondary-btn',textContent:'選擇檔案'});
    const names=Object.assign(document.createElement('span'),{className:'ui-file-names',textContent:'未上傳'});
    names.setAttribute('aria-live','polite');
    input.hidden=true;
    trigger.addEventListener('click',()=>input.click());
    input.addEventListener('change',()=>{names.textContent=[...input.files].map(file=>file.name).join('、')||'未上傳';});
    input.after(wrapper);
    wrapper.append(trigger,names);
  }

  function decorateDateInput(input) {
    let display=input.parentElement.matches('.ui-date-control')?input.nextElementSibling:null;
    if(!display){
      const frame=Object.assign(document.createElement('span'),{className:'ui-date-control'});
      display=Object.assign(document.createElement('span'),{className:'ui-date-value'});
      display.setAttribute('aria-hidden','true');
      input.before(frame);
      frame.append(input,display);
      input.addEventListener('input',()=>decorateDateInput(input));
      input.addEventListener('change',()=>decorateDateInput(input));
    }
    const date=input.value.replace('T',' ').slice(0,16);
    if(display.textContent!==date)display.textContent=date;
    display.classList.toggle('ui-date-empty',!input.value);
  }

  function decorateTabCounts() {
    const tabs = '[role=tab],.proc-tabs button,.settings-tabs button,.pc-subpage-tabs button,.um-role-tabs button,[data-role-filter],[data-call-quick],.home-tabs button,.wo-status-tabs button';
    for (const tab of document.querySelectorAll(tabs)) {
      const count = [...tab.children].find(child => /^\(?\d+\)?$/.test(child.textContent.trim()));
      if (count) {
        if (!count.classList.contains("ui-tab-count")) {
          count.classList.add("ui-tab-count");
          count.textContent = count.textContent.trim().replace(/[()]/g,"");
        }
        continue;
      }
      const suffix = [...tab.childNodes].find(node => node.nodeType === Node.TEXT_NODE && /\(\d+\)\s*$/.test(node.data));
      if (!suffix) continue;
      const pieces = suffix.data.match(/^(.*?)\s*\((\d+)\)\s*$/);
      if (!pieces) continue;
      suffix.data = pieces[1];
      const badge = Object.assign(document.createElement("strong"),{className:"ui-tab-count",textContent:pieces[2]});
      suffix.after(badge);
    }
  }

  function refresh() {
    normalizeText(document.body);
    decorateTabCounts();
    for(const el of document.querySelectorAll('[placeholder],[aria-label],[title]')){
      if(el.closest(printPreview)||el.matches('svg'))continue;
      for(const attr of ['placeholder','aria-label','title']){
        const value=el.getAttribute(attr);
        if(value==null)continue;
        const translated=localize(value);
        if(translated!==value)el.setAttribute(attr,translated);
      }
    }
    for(const table of document.querySelectorAll(tableSelector))if(table.getClientRects().length)decorateTable(table);
    for(const drawer of document.querySelectorAll(drawers))decorateDrawer(drawer);
    for(const el of document.querySelectorAll(dialogBody))el.classList.add('ui-overlay-body');
    for(const form of document.forms)decorateForm(form);
    for(const input of document.querySelectorAll('input[type=date],input[type=datetime-local]')){
      if(input.getClientRects().length&&!input.closest('.ec-date-wrap,'+printPreview))decorateDateInput(input);
    }
    for(const input of document.querySelectorAll('input[type="file"]'))decorateUpload(input);
    for(const el of document.querySelectorAll('.tag,.chip,.status-badge,.wb-status,.category')){
      const status=el.textContent.trim();
      const tone=statusTones.find(([,regex])=>regex.test(status))?.[0];
      if(tone) {
        el.classList.add('ui-status');
        el.dataset.uiTone=tone;
      }
    }
    for(const toolbar of document.querySelectorAll('.wo-data-page-toolbar,.tender-toolbar-row,.qm-status-header,.fin-proc-tabs,.wo-actions-top,.pc-header,.rem-toolbar,.sr-folder-toolbar'))markActions(toolbar);
    for(const footer of document.querySelectorAll('.wo-drawer-footer,.dm-drawer-foot,.dm-drawer-footer,.qf-footer,.um-modal-actions,.dispatch-modal-footer'))markActions(footer,true);
  }

  let pending=false;
  const requestRefresh=()=>{
    if(pending)return;
    pending=true;
    requestAnimationFrame(()=>{pending=false;refresh();});
  };
  new MutationObserver(requestRefresh).observe(document.body,{childList:true,subtree:true,characterData:true});
  requestRefresh();
  globalThis.ecUiFormat={dateText:localize,dateTime:value=>uiDateFormat.format(new Date(value))};
  globalThis.ecUiRefresh=refresh;
})();
