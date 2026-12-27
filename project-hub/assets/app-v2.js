(() => {
  const D = window.HUB_DATA;
  const U = D.businessUpdate1026;
  // Current display projects the knowledge supplement; original embedded records stay immutable.
  const activeQuestions = D.questions.map(q => {
    const update = U?.questionUpdates.find(x => x.id === q.id);
    return update ? {...q,...update,previousRecord:q,confirmationSource:U.sourceId} : q;
  }).concat(U && !D.questions.some(q=>q.id===U.open.id) ? [{...U.open,confirmationSource:U.sourceId}] : []);
  const $ = (selector, scope = document) => scope.querySelector(selector);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const byId = name => new Map(D[name].map(item => [item.id, item]));
  const maps = { files: byId('files'), facts: byId('facts'), decisions: byId('decisions'), flows: byId('flows'), requirements: byId('requirements'), pages: byId('pages') };
  const counts = D.audit.counts;
  const primaryIa = [
    { id: 'progress', number: '01', title: '总览看板', children: [] },
    { id: 'flows', number: '02', title: '业务流程', children: ['业务全景图', '各业务流程'] },
    { id: 'requirements', number: '03', title: '系统需求（PRD）', children: [] },
    { id: 'dev-docs', number: '04', title: '开发设计（ADD / SDD）', children: [] },
    { id: 'questions', number: '05', title: '待确认问题', children: [] },
    { id: 'qa', number: '06', title: '测试管理', children: [] },
    ...(D.workRegister?.harnessControl ? [{ id: 'harness', number: '07', title: '变更日志', children: [] }] : []),
    { id: 'governance', number: '08', title: '项目规范', children: [] },
  ];
  const sections = Object.fromEntries(primaryIa.map(x => [x.id, x]));
  const NAV_ICONS = {
    progress: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
    flows: '<circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="12" cy="18" r="2.5"/><path d="M8.5 6h7M6 8.5V11a3 3 0 0 0 3 3h6a3 3 0 0 0 3-3V8.5M12 14v1.5"/>',
    requirements: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',
    'dev-docs': '<path d="m12 3 9 4.5-9 4.5-9-4.5L12 3z"/><path d="m3 12 9 4.5 9-4.5"/><path d="m3 16.5 9 4.5 9-4.5"/>',
    questions: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 0 1 5 .5c0 1.8-2.5 2-2.5 3.5"/><path d="M12 17h.01"/>',
    qa: '<rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9 4V3a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v1"/><path d="m9.5 13 1.8 1.8 3.5-3.6"/>',
    harness: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/>',
    governance: '<path d="M12 3 4.5 6.5v5.5c0 4.5 3.2 8.2 7.5 9 4.3-.8 7.5-4.5 7.5-9V6.5L12 3z"/><path d="m9.5 12.2 1.8 1.8 3.5-3.6"/>',
    prototype: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
    collapse: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/><path d="m16 15-3-3 3-3"/>',
    expand: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/><path d="m13 9 3 3-3 3"/>',
  };
  const navSvg = id => `<svg class="sidebar-svg" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${NAV_ICONS[id] || NAV_ICONS.requirements}</svg>`;
  const EN_SOURCE_BANNER = '<div class="en-source-banner" role="note">English UI active · Detailed specification body is maintained in Chinese (Markdown single source).</div>';
  const state = { view: 'progress', sub: '', flow: 'FLOW-MAIN', module: '', factStatus: '', search: '' };
  const statusBadge = (status, delivery = false) => `<span class="badge ${esc(String(status).toLowerCase())} ${delivery ? 'delivery-state' : 'fact-state'}">${esc(status)}</span>`;
  const link = (kind, id, label) => `<button class="inline-link" data-kind="${esc(kind)}" data-id="${esc(id)}">${esc(label ?? id)}</button>`;
  const refs = (kind, ids, empty = 'UNLINKED') => ids?.length ? `<div class="refs">${ids.map(id => link(kind, id, id)).join('')}</div>` : `<span class="empty-ref">${esc(empty)}</span>`;
  const panel = (title, body, note = '') => `<section class="panel"><div class="panel-head"><div><h2>${esc(title)}</h2>${note ? `<p class="sub">${esc(note)}</p>` : ''}</div></div>${body}</section>`;
  const fileAnchor = (id, label) => { const f = maps.files.get(id); return f ? `<a class="file-link" href="${encodeURI(f.path)}" target="_blank" rel="noopener">${esc(label || f.name)} ↗</a>` : '<span class="empty-ref">MISSING SOURCE</span>'; };
  const fileRefList = ids => ids?.length ? `<div class="file-ref-list">${ids.map(id => { const f = maps.files.get(id); return f ? `<div><span>${statusBadge(f.deliveryStatus, true)}</span> ${fileAnchor(id)}<small class="path">${esc(f.projectPath)}</small></div>` : '' }).join('')}</div>` : '<div class="missing-box">MISSING</div>';
  const roleAliases = { TL: ['主管'], MASTER: ['师傅'], TENDER: ['tender', '标书'], PUR: ['采购'], WAREHOUSE: ['仓管', '仓务'], FIN: ['财务'] };
  const roleFlows = role => {
    const tokens = [role.code, role.name, ...(roleAliases[role.code] || [])].map(x => String(x).toLowerCase());
    return D.flows.filter(f => f.roles.some(label => tokens.some(token => String(label).toLowerCase().includes(token))));
  };
  const flowNodes = (flow, startIndex = 0) => `<div class="flow-strip">${flow.nodes.map((n, index) => `<button class="node" data-kind="${n.confirmationIds ? 'current-node' : 'node'}" data-id="${esc(n.id)}"><small>${String(index + startIndex + 1).padStart(2, '0')} · ${esc(n.actor)}</small><strong>${esc(n.label)}</strong><span class="state">${esc(n.state)}</span><small>→ ${esc(n.nextRole)}</small></button>`).join('')}</div>`;
  const confirmationRef = (numbers, label = '') => U ? `<div class="sync-refs">${numbers.map(n=>{const id='CONFIRM-10-26-'+String(n).padStart(2,'0');return link('confirmation1026',id,label || U.confirmations.find(c=>c.id===id)?.title || id)}).join('')}</div>` : '';
  const latestSourceLink = (label = '10/26确认原文与适用边界') => U ? `<a class="file-link" href="${encodeURI('../'+U.sourcePath)}" target="_blank" rel="noopener">${esc(label)} ↗</a>` : '';
  function latestNotice() {
    return '';
  }
  function testChainPanel() {
    return U ? `<section class="sync-test-chain" aria-label="第一批部门测试链"><div class="sync-test-heading"><h2>第一批部门测试链</h2><strong>目标测试链 · 尚未通过</strong></div><p>下一阶段：把第一条完整业务链梳理、整改到可供部门测试；目前不表示已具备测试条件。</p><div class="sync-chain">${U.direction.steps.map((s,i)=>`<span>${esc(s)}</span>${i<U.direction.steps.length-1?'<i aria-hidden="true">→</i>':''}`).join('')}</div><small>参与：${esc(U.direction.roles.join(' → '))}。阶段材料交接、变更与未决细则须确认；本条为选定测试路径，不是所有业务必经流程。</small><button class="inline-link" data-kind="question" data-id="OPEN-10-26-01">中单后材料变更仍为OPEN／P0 →</button></section>` : '';
  }
  function displayFlow(f) {
    if (!U || !f || ['FLOW-MAIN','FLOW-MAINT-ISSUE'].includes(f.id)) return f;
    // Display corrections cite existing confirmations; no new FLOW/node IDs or approved state dictionary.
    const changes = {
      'P-01':['报价组／接手报价员','报价公共池与接手','CALL／SR报价需求进入全组可见公共待办；接手报价员负责报价及跟进','待接手／报价中',[7,9,10]],
      'P-02':['接手报价员','报价版本沟通','维护V1、V2、V3等版本，保留历史','报价沟通中',[8]],
      'P-03':['接手报价员','接受与中单','客户接受某一版本后，由该报价员确认中单；成交版本作为下游依据','已中单',[8]],
      'P-04':['系统','成交报价生成1张MR','普通成交报价按最终成交版本生成1张MR；不据此决定中单后变更规则','材料申请',[11]],
      'P-05':['仓库／采购','多PO与分阶段供料','一MR可多采购PO、分供应商、分阶段采购及到货，不要求所有材料一次齐套','分阶段供料',[11,12]],
      'P-06':['主管；材料确认岗位待明确','阶段材料与派工交接','按本次／本阶段供料安排施工；材料确认岗位、单据和回EC口径仍待C-04；既有派工备注／电话交接说明保留','阶段供料确认待明确',[12,13]],
      'P-07':['师傅','分阶段／多日施工','按供料阶段施工，可连续多日；不要求每天形成独立完工结果','施工中',[12,15]],
      'P-08':['师傅','最终完工单CP','最终施工完成后提交最终完工单，交主管核对','待主管确认',[15]],
      'P-09':['主管','主管确认P业务完成','主管确认最终完工单并更新完成；业务完成与开票、收款独立','P业务完成',[15,16,20]],
      'IR-01':['师傅','现场发现维修问题','上门发现维修问题，判断是否能现场处理','现场判断',[9,17]],
      'IR-02':['师傅／客户','现场沟通','与客户沟通现场可处理的维修；不强制先联系报价组制作正式报价','沟通确认',[9]],
      'IR-03':['客户','客户同意现场维修','现场可处理且取得客户同意后直接维修','客户同意',[9,17]],
      'IR-04':['师傅','当场维修','现场直接维修，后续补报价','已处理',[9]],
      'IR-05':['师傅；交款岗位待确认','现场收款（适用时）','保留既有现场收款事实；接款、登记及对账仍待C-06，不作为业务完成统一前置','现场款交接待明确',[20]],
      'IR-06':['师傅／客户','提交现场资料','现场服务记录保留；即时维修SR／CP特例仍待C-08，费用可现场填并后补改','单据特例待明确',[14,15,19]],
      'IR-07':['后补手续完整归口待确认','后补报价','先维修后补报价；后补手续责任与现场收款细则仍待确认','后补手续待明确',[9]],
      'M-06':['师傅／客户','本次上门SR','每次M上门一份SR，同一M多次上门可多份SR','待本次工作确认',[14]],
      'M-07':['主管','本次工作工单关闭','提交本次现场资料后主管确认关闭本次工单；不代表整个M完成，发现P另行推进','本次工单关闭',[16,17]],
      'MR-01':['系统；特殊入口按原未决保留','普通成交报价生成MR','普通成交报价对应1张MR；历史无报价手工／自主申请入口的适用细则仍按原问题保留','材料申请',[11]],
      'MR-02':['仓库／采购','一MR多PO、分阶段供料','允许分供应商采购、多PO、分阶段到货及施工；不以全项目一次齐套为唯一门槛','分阶段供料',[11,12]],
      'MR-03':['确认岗位待明确','阶段材料进度交接','阶段可供施工由谁、在哪张单据确认及怎样回EC仍待C-04；中单后变化如何改报价／MR／PO仍OPEN','阶段确认口径待定',[12]],
      'FIN-04':['财务；现场交款岗位待确认','收款与对账独立跟踪','P／M完成、开票、收款独立；不以收款阻止工单或业务关闭；交款、对账及特殊票款规则仍未决','独立财务状态',[20]],
    };
    const summaries = {
      'FLOW-P':'普通报价维修：报价公共池→接手报价员→版本／接受／中单（不接受则丢单关闭）→1MR多PO→采购确认分批到货通知主管分阶段施工→师傅提交最终CP即完工（11/30内部口径）；业务与票款独立。',
      'FLOW-INSTANT':'现场可处理且客户同意可先维修并登记现场收款，师傅提交现场单据即完工；随后异步生成后补报价待办，报价组确认后补归档，财务标示免重复收款（细则待客户C-06/C-08）。',
      'FLOW-M':'合同周期保养沿用既有计划／排期；每次上门一SR，师傅提交SR即本次完工并同步刷新计划期次与财务合约进度，整个M的结束条件待客户C-10确认。',
      'FLOW-MR':'普通成交报价1MR，可多采购PO与分阶段采购、到货及施工。采购确认分批到货并通知主管决定第一阶段派工（11/30内部口径），中单后材料变更待OPEN-10-26-01。',
      'FLOW-FINANCE':'资料核对／补件、开票、收款分别记录；P／M业务完成不等于开票或收款。具体交接、特殊票款仍待确认。',
    };
    const nodes=f.nodes.map(n=>{
      const nextRoles={'P-01':'接手报价员','P-02':'客户／接手报价员','P-03':'系统／仓库供料','P-04':'仓库／采购','P-05':'主管；材料确认岗位待明确','P-06':'师傅','P-07':'师傅（最终完工单）','P-08':'主管','P-09':'业务完成；财务独立跟进','M-06':'主管','M-07':'后续保养；原M分别推进','MR-03':'主管；阶段供料责任待明确'};
      const row=changes[n.id];return row?{...n,actor:row[0],label:row[1],action:row[2],state:row[3],nextRole:nextRoles[n.id]||n.nextRole,confirmationIds:row[4],previousRecord:n}:n;
    });
    return summaries[f.id] ? {...f,summary:summaries[f.id],factStatus:'PARTIAL',nodes,
      roles:[...new Set(nodes.map(n=>n.actor))],keyStates:[...new Set(nodes.map(n=>n.state))]} : f;
  }
  const mapNode = ({ title, meta, nodeId = '', flowId = '', tone = '', className = '' }) => {
    const attrs = nodeId ? `data-kind="node" data-id="${esc(nodeId)}"` : flowId ? `data-view="flows" data-flow="${esc(flowId)}"` : '';
    const tag = attrs ? 'button' : 'div';
    return `<${tag} class="business-node ${tone} ${className}" ${attrs}><strong>${esc(title)}</strong>${meta ? `<span>${esc(meta)}</span>` : ''}</${tag}>`;
  };
  const sceneOverviewCard = ({ number, title, status, summary, flowId = '' }) => {
    const tag = flowId ? 'button' : 'div';
    const attrs = flowId ? `data-view="flows" data-flow="${esc(flowId)}"` : 'aria-label="该场景暂无独立详情页"';
    return `<${tag} class="scene-card scene-button overview-scene-card ${flowId ? '' : 'entry-only'}" ${attrs}><div class="scene-card-top"><span class="scene-number">${esc(number)}</span>${statusBadge(status)}</div><h3>${esc(title)}</h3><p>${esc(summary)}</p>${!flowId ? '<small>独立入口 · 详情待后续建立</small>' : ''}</${tag}>`;
  };
  const deliveryCard = item => `<button class="delivery-card" data-view="design" data-sub="${esc(item.kind)}"><strong>${esc(item.kind)}</strong>${statusBadge(item.status, true)}<small>${item.count} 个文件 · ${item.status === 'MISSING' ? '缺口' : '待内容核验'}</small></button>`;

  function nav() {
    $('#nav').innerHTML = primaryIa.map(section => `<div class="nav-group"><button class="nav-main ${state.view === section.id ? 'active' : ''}" data-view="${section.id}" title="${esc(section.title)}" data-tooltip="${esc(section.title)}"><span class="nav-icon" aria-hidden="true">${navSvg(section.id)}</span><em class="nav-label">${esc(section.title)}</em></button>${state.view === section.id && section.children.length ? `<div class="nav-children">${section.children.map(child => `<button class="nav-child ${state.sub === child || (child==='各业务流程' && state.sub!=='业务全景图') ? 'selected' : ''}" data-view="${section.id}" data-sub="${esc(child)}">${esc(child)}</button>`).join('')}</div>` : ''}</div>`).join('');
    const requirementPage = state.view === 'requirements' && D.requirementsV1?.pages.find(p => state.sub === 'v1:' + p.id);
    const subtitle = state.sub.startsWith('v2:') || ['governance','dev-docs'].includes(state.view) ? '' : state.view === 'flows' ? (state.sub === '业务全景图' ? '业务全景图' : flowPageLabel()) : requirementPage ? '04-' + requirementPage.id + ' ' + (pageTitles[requirementPage.id] || requirementPage.title) : state.sub;
    $('#compact-page').textContent = state.search ? '全局搜索' : sections[state.view]?.title || '总览看板';
    $('#view-title').textContent = state.search ? '全局搜索' : state.view === 'harness' ? '07｜变更日志' : (sections[state.view]?.title || '总览看板') + (subtitle ? ' / ' + subtitle : '');
  }
  function logList(h){
    return `      <section class="panel home-records" id="home-history">
        <h2>变更日志</h2>
        <p>按登记日期倒序。点摘要查改前、改后和证据。登记状态不代表独立复核通过。</p>
        <div class="log-filter">
          <label>类别<select id="log-kind"><option value="">全部类别</option>${Object.entries(logKinds).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></label>
          ${[['actor','修改人',actorRole],['review','复核状态',reviewLabel]].map(([id,label,read])=>
            `<label>${label}<select id="log-${id}"><option value="">全部</option>${[...new Set(h.records.map(read))].map(x=>`<option>${esc(x)}</option>`).join('')}</select></label>`).join('')}
          <label>关键词<input id="log-query" type="search" placeholder="日期 修改人 编号（空格组合）"></label>
          <button class="btn" id="log-reset">清空筛选</button>
        </div>
        <div class="log-pages"><label>每页 <select id="log-size"><option>10</option><option>20</option></select> 条</label>
          <button class="btn" data-page-step="-1" disabled>上一页</button>
          <span role="status" id="log-count" data-page="1">1 / ${Math.max(1,Math.ceil(h.records.length/10))} 页 · 共 ${h.records.length} 条</span>
          <button class="btn" data-page-step="1" ${h.records.length<=10?'disabled':''}>下一页</button></div>
        <div class="log-results">${historyTable(sortedLogs(h.records).slice(0,10))}</div>
      </section>`;
  }
  function harnessView() {
    const h = D.workRegister?.harnessControl;
    return `<div class="view hub-dashboard">${logList(h)}</div>`;
  }
  const recorded = value => esc(String(value ?? '').trim() || '未记录');
  const recordButton = (row,title) => `<button type="button" data-record="${esc(row.id)}" aria-haspopup="dialog">${recorded(title)} <span aria-hidden="true">›</span></button>`;
  const table = (name,cols,rows) => `<table aria-label="${name}"><thead><tr>${cols.map(c=>`<th scope="col">${c}</th>`).join('')}</tr></thead><tbody>${rows.join('') || `<tr><td colspan="${cols.length}">暂无记录</td></tr>`}</tbody></table>`;

  const logKinds={progress:'进度',prd:'PRD',qa:'测试用例',harness:'协作规则'};
  const sortedLogs = records => [...records].reverse().sort((a,b)=>b.date.localeCompare(a.date));
  const actorRole = ({actor}) => /Dot/.test(actor) ? 'Dot' : /Hub/.test(actor) ? 'Hub 专责' : /未核实/.test(actor) ? '待核实' : actor;
  const reviewLabel = ({reviewResult,state}) => ({
    PASS:'已通过', FAIL:'未通过', BLOCKED:'受阻'
  })[reviewResult] || reviewResult || (/待.*复核/.test(state) ? '待复核' : '暂无复核记录');
  function historyTable(records) {
    return table('历史记录',['日期','修改人','改动摘要','复核结果'],records.map(l=>{
      const label=reviewLabel(l);
      const badge=`<span class="review-chip" data-result="${esc(label)}">${esc(label)}</span>`;
      return `<tr data-category="${esc(l.category)}"><td>${recorded(l.date)}<small>${esc(logKinds[l.category])}</small></td><td>${recorded(actorRole(l))}</td><td>${recordButton(l,l.action)}<small class="mobile-review">${badge}</small></td><td>${badge}</td></tr>`;
    }));
  }
  function filterLogs(root,step=0){
    const value=id=>root.querySelector('#log-'+id).value;
    const terms=value('query').trim().toLowerCase().split(/\s+/);
    const rows=sortedLogs(D.workRegister.harnessControl.records).filter(l=>{
      const text=[logKinds[l.category],actorRole(l),reviewLabel(l),...Object.values(l)].join(' ').toLowerCase();
      return (!value('kind')||value('kind')===l.category) && (!value('actor')||value('actor')===actorRole(l))
        && (!value('review')||value('review')===reviewLabel(l)) && terms.every(term=>text.includes(term));
    });
    const count=root.querySelector('#log-count'), size=Number(value('size'));
    const pages=Math.max(1,Math.ceil(rows.length/size)), page=step?Math.min(pages,Math.max(1,Number(count.dataset.page)+step)):1;
    count.dataset.page=page;
    count.textContent=`${page} / ${pages} 页 · 共 ${rows.length} 条`;
    root.querySelector('[data-page-step="-1"]').disabled=page===1;
    root.querySelector('[data-page-step="1"]').disabled=page===pages;
    root.querySelector('.log-results').innerHTML=historyTable(rows.slice((page-1)*size,page*size));
  }
  document.addEventListener('input',e=>{
    if(e.target.matches('#home-history input,#home-history select')) filterLogs(e.target.closest('#home-history'));
  });
  document.addEventListener('click',e=>{
    const root=e.target.closest('#home-history');
    if(!root)return;
    if(e.target.dataset.pageStep) filterLogs(root,Number(e.target.dataset.pageStep));
    if(e.target.id==='log-reset'){
      root.querySelectorAll('.log-filter input,.log-filter select').forEach(el=>el.value='');
      filterLogs(root);
      root.querySelector('#log-query').focus();
    }
  });
  const bar = $('.topbar');
  bar.insertAdjacentHTML('afterbegin', '<strong class="compact-title"><span class="brand-mark">EC</span><span id="compact-page"></span></strong><button id="search-toggle" aria-label="搜索" aria-controls="global-search" aria-expanded="false">🔍</button>');
  bar.insertAdjacentHTML('beforeend', '<button id="menu-toggle" aria-controls="nav" aria-expanded="false">菜单 ☰</button>');
  const compact = matchMedia('(max-width:900px)');
  function setPanel(name) {
    for (const key of ['menu','search']) {
      document.body.classList.toggle(key+'-open', name===key);
      $('#'+key+'-toggle').setAttribute('aria-expanded', String(name===key));
    }
    if (name==='search') $('#global-search').focus();
  }
  compact.addEventListener('change',()=>setPanel());
  document.addEventListener('click', e=>{
    if (!compact.matches) return;
    const toggle=e.target.closest('#menu-toggle,#search-toggle');
    if (toggle) setPanel(toggle.getAttribute('aria-expanded')==='true' ? null : toggle.id.split('-')[0]);
    else if (e.target.closest('[data-view],.side-links a') || !e.target.closest('.sidebar,.topbar')) setPanel();
  },true);
  document.addEventListener('keydown', e=>{
    if (e.key==='Escape' && compact.matches) setPanel();
  });

  const sideLinks = $('.side-links');
  if (sideLinks) {
    const protoLink = sideLinks.querySelector('a');
    if (protoLink) {
      const protoText = protoLink.textContent.trim();
      protoLink.title = protoText;
      protoLink.setAttribute('data-tooltip', protoText);
      protoLink.innerHTML = `<span class="side-link-icon" aria-hidden="true">${navSvg('prototype')}</span><em class="side-link-label">${esc(protoText)}</em>`;
    }
    sideLinks.insertAdjacentHTML('beforeend', `<button type="button" id="sidebar-toggle" class="sidebar-toggle" aria-expanded="true" title="收起侧边栏" data-tooltip="收起侧边栏"><span class="sidebar-toggle-icon" aria-hidden="true">${navSvg('collapse')}</span><em class="sidebar-toggle-text">收起侧边栏</em></button>`);
  }
  const SIDEBAR_KEY = 'ec-hub-sidebar-collapsed';
  const sidebarBtn = $('#sidebar-toggle');
  function applySidebar(collapsed) {
    document.body.classList.toggle('sidebar-collapsed', !!collapsed);
    if (!sidebarBtn) return;
    sidebarBtn.setAttribute('aria-expanded', String(!collapsed));
    const label = collapsed ? '展开侧边栏' : '收起侧边栏';
    sidebarBtn.title = label;
    sidebarBtn.setAttribute('data-tooltip', label);
    sidebarBtn.setAttribute('aria-label', label);
    sidebarBtn.querySelector('.sidebar-toggle-icon').innerHTML = navSvg(collapsed ? 'expand' : 'collapse');
    sidebarBtn.querySelector('.sidebar-toggle-text').textContent = label;
  }
  try { applySidebar(localStorage.getItem(SIDEBAR_KEY) === '1'); } catch { applySidebar(false); }
  sidebarBtn?.addEventListener('click', () => {
    const next = !document.body.classList.contains('sidebar-collapsed');
    applySidebar(next);
    try { localStorage.setItem(SIDEBAR_KEY, next ? '1' : '0'); } catch {}
  });

  const THEMES = [
    { id: 'default', label: '浅色', desc: '默认浅色（深青绿）' },
    { id: 'dark', label: '深色', desc: '深色夜间模式' },
    { id: 'warm', label: '暖纸', desc: '暖纸护眼模式' },
    { id: 'slate', label: '石板蓝', desc: '极简石板蓝' },
  ];
  const THEME_KEY = 'ec-hub-theme';
  const langBtn = $('#hub-lang');
  if (langBtn) {
    langBtn.insertAdjacentHTML('beforebegin', '<button type="button" id="hub-theme" class="hub-theme-btn" aria-label="切换界面色调"><span class="theme-dot" aria-hidden="true"></span><span class="theme-label">浅色</span></button>');
  }
  const themeBtn = $('#hub-theme');
  function applyTheme(id) {
    const item = THEMES.find(t => t.id === id) || THEMES[0];
    if (item.id === 'default') delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = item.id;
    if (themeBtn) {
      themeBtn.dataset.theme = item.id;
      themeBtn.querySelector('.theme-label').textContent = item.label;
      const tip = '界面色调：' + item.desc + '（点击切换）';
      themeBtn.title = tip;
      themeBtn.setAttribute('aria-label', tip);
    }
  }
  try { applyTheme(localStorage.getItem(THEME_KEY)); } catch { applyTheme('default'); }
  themeBtn?.addEventListener('click', () => {
    const current = document.documentElement.dataset.theme || 'default';
    const idx = THEMES.findIndex(t => t.id === current);
    const next = THEMES[(idx + 1) % THEMES.length];
    applyTheme(next.id);
    try { localStorage.setItem(THEME_KEY, next.id); } catch {}
  });
  window.addEventListener('storage', e => {
    if (e.key === THEME_KEY) applyTheme(e.newValue);
    if (e.key === SIDEBAR_KEY) applySidebar(e.newValue === '1');
  });

  let progress;
  let progressError = false;
  fetch('data/dev-progress.json', {cache:'no-cache'})
    .then(response => {
      if (!response.ok) throw Error(response.status);
      return response.json();
    })
    .then(data => { progress = data; })
    .catch(() => { progressError = true; })
    .finally(() => {
      const placeholder = $('#dev-loading');
      if (placeholder) placeholder.outerHTML = homeRecords();
      const stagesBox = $('#archive-stages');
      if (stagesBox) stagesBox.innerHTML = archiveStagesHtml();
    });

  function badgeTone(value) {
    const v = String(value || '').trim();
    if (/^(PASS|全模块 PASS)$/.test(v)) return 'pass';
    if (/^(未启动|未测|待排|待排期|—|-)$/.test(v)) return 'idle';
    return 'pending';
  }
  function archiveStagesHtml() {
    if (!progress) return '';
    const { baseline: b } = progress;
    return `<div class="archive-stages-block">
      <div class="archive-stages-head">
        <p class="archive-baseline-note"><strong>工程基线</strong> · ${esc(b.stack)} · ${esc(b.mobileCloud)} · ${esc(b.branchPolicy)}</p>
        <div class="archive-quick-tools">
          <button class="btn" data-list="tasks" aria-haspopup="dialog">任务管理</button>
          <button class="btn" data-list="history" aria-haspopup="dialog">历史记录</button>
        </div>
      </div>
    </div>`;
  }
  function renderInitLinks(links) {
    if (!links?.length) return '';
    return `<div class="init-links">${links.map(item => item.href
      ? `<a class="btn init-link-btn" href="${esc(item.href)}" target="_blank" rel="noopener">${esc(item.label)}</a>`
      : `<button type="button" class="btn init-link-btn" data-view="${esc(item.view)}"${item.sub ? ` data-sub="${esc(item.sub)}"` : ''}>${esc(item.label)}</button>`
    ).join('')}</div>`;
  }
  function renderInitDeliverables(items) {
    if (!items?.length) return '';
    return `<ul class="init-deliverables">${items.map(line => `<li>${esc(line)}</li>`).join('')}</ul>`;
  }
  let activeInitFilter = 'all';
  let activeReviewFilter = 'all';
  function renderReviewActions(actions) {
    if (!actions?.length) return '';
    return `<div class="review-actions">${actions.map(item => {
      if (item.href) return `<a class="btn review-action-btn" href="${esc(item.href)}" target="_blank" rel="noopener">${esc(item.label)}</a>`;
      if (item.focus === 'initiatives') return `<button type="button" class="btn review-action-btn" data-initiatives-focus>${esc(item.label)}</button>`;
      return `<button type="button" class="btn review-action-btn" data-view="${esc(item.view)}"${item.sub ? ` data-sub="${esc(item.sub)}"` : ''}>${esc(item.label)}</button>`;
    }).join('')}</div>`;
  }
  function renderPendingReviews(pendingReviews, decisions, updatedAt) {
    if (!pendingReviews?.length) {
      return `<section id="decisions" aria-label="待我决策">
        <div class="decisions-head"><strong>⚡ 待我决策</strong><time>${esc(updatedAt)}</time></div>
        <ol>${decisions.slice(0, 2).map(d => `<li>${esc(d)}</li>`).join('')}</ol>
      </section>`;
    }
    const countsByStatus = {
      now: pendingReviews.filter(r => r.status === 'now').length,
      soon: pendingReviews.filter(r => r.status === 'soon').length,
      external: pendingReviews.filter(r => r.status === 'external').length,
      passed: pendingReviews.filter(r => r.status === 'passed').length,
    };
    const pills = [
      ['now', '现在可审', countsByStatus.now],
      ['soon', '明早出炉', countsByStatus.soon],
      ['external', '外部待签', countsByStatus.external],
      ['passed', '已通过', countsByStatus.passed],
    ];
    return `<section id="decisions" class="review-panel" aria-label="待我审核与决策清单">
      <header class="decisions-head review-panel-head">
        <strong>⚡ 待我审核 / 决策清单</strong>
        <div class="review-counts" role="group" aria-label="审项状态筛选">
          ${pills.map(([key, label, n]) => `<button type="button" class="review-count-pill is-${key}" data-review-filter="${key}" aria-pressed="${activeReviewFilter === key}">${esc(label)} ${n}</button>`).join('')}
          <time>${esc(updatedAt)}</time>
        </div>
      </header>
      <div class="review-list">${pendingReviews.map(item => `<details class="review-item is-${esc(item.status)}" data-review-status="${esc(item.status)}" data-review-id="${esc(item.id)}"${activeReviewFilter !== 'all' && activeReviewFilter !== item.status ? ' hidden' : ''}>
        <summary>
          <span class="review-index">${esc(item.indexLabel)}</span>
          <strong class="review-title">${esc(item.title)}</strong>
          <span class="review-status-pill is-${esc(item.status)}">${esc(item.statusLabel)}</span>
        </summary>
        <div class="review-body">
          <div class="review-criteria-label">怎么才算 PASS</div>
          <ol class="review-criteria">${(item.criteria || []).map(c => `<li>${esc(c)}</li>`).join('')}</ol>
          <footer class="review-footer">
            ${renderReviewActions(item.actions)}
            ${item.approvalPhrase ? `<div class="review-phrase"><span>拍板口令</span><code>${esc(item.approvalPhrase)}</code></div>` : ''}
          </footer>
        </div>
      </details>`).join('')}</div>
    </section>`;
  }
  function homeRecords() {
    if (!progress) return '<p id="dev-loading">' + (progressError ? '开发进度加载失败，请通过 HTTP 打开并刷新。' : '正在加载开发进度…') + '</p>';
    const { batches, decisions, pendingReviews = [], updatedAt, initiatives = [] } = progress;
    const labels = ['开发自检', 'Mac-QA', 'Win-QA', '分支/审核'];
    const devStageOpen = !matchMedia('(max-width:720px)').matches ? ' open' : '';
    const batchTable = ({ items }, index) => `<div data-batch-panel="${index}" ${index ? 'hidden' : ''}>
      <table class="dev-table"><thead><tr><th>PR</th><th>模块与 PRD 对应</th>${labels.map(l => `<th>${l}</th>`).join('')}</tr></thead>
      <tbody>${items.map(row => `<tr>
        <th scope="row">${esc(row.id)}</th>
        <td>${esc(row.title)}<div class="dev-ref" ${row.sha ? '' : 'data-empty'}>${row.sha ? esc(row.branch + ' @ ' + row.sha) : 'SHA · —'}</div></td>
        ${[row.devCheck, row.macQa, row.winQa, row.reviewStatus].map((value, i) => `<td><span class="dev-label">${labels[i]}</span><span class="dev-badge" data-tone="${badgeTone(value)}">${esc(value)}</span></td>`).join('')}
      </tr><tr class="dev-note" ${row.blockers ? '' : 'data-empty'}><td colspan="6">当前透明卡点 · ${esc(row.blockers || '—')}</td></tr>`).join('')}</tbody></table>
      ${items.filter(r => r.blockers).map(r => `<div class="dev-alert">当前透明卡点 · ${esc(r.id)} · ${esc(r.blockers)}</div>`).join('')}
    </div>`;
    const batchTrackerHtml = () => `<details${devStageOpen} id="dev-stage" class="init-batch-tracker">
      <summary><span>PR 批次明细表</span><small>第 1～3 批 · PR01～PR12</small></summary>
      <div class="init-batch-body">
        <div class="phase-filter">${batches.map((batch, i) => `<button type="button" data-batch="${i}" aria-pressed="${!i}">${esc(batch.label)}</button>`).join('')}</div>
        ${batches.map(batchTable).join('')}
      </div>
    </details>`;
    const categories = [
      {
        id: 'biz', icon: 'flows', title: '业务与需求', badge: '10 流程 · V2.0',
        desc: '定做什么：全景流程与产品规格单源',
        actions: [
          '<button type="button" class="btn dir-btn" data-view="flows" data-sub="业务全景图">业务全景图 →</button>',
          '<button type="button" class="btn dir-btn" data-view="flows" data-sub="各业务流程">各业务流程 →</button>',
          '<button type="button" class="btn dir-btn dir-btn-primary" data-view="requirements" data-sub="v2:01">PRD V2 规格书 →</button>',
        ],
      },
      {
        id: 'dev', icon: 'dev-docs', title: '架构与开发', badge: '5 文档 · PR15/18',
        desc: '怎么建、做到哪：架构规范与代码进度',
        actions: [
          '<button type="button" class="btn dir-btn dir-btn-primary" data-view="dev-docs">ADD / SDD 设计 →</button>',
          '<button type="button" class="btn dir-btn" data-initiatives-focus>大推进清单 ↓</button>',
          '<a class="btn dir-btn" href="../prototype/index.html" target="_blank" rel="noopener">当前原型 ↗</a>',
        ],
      },
      {
        id: 'qa', icon: 'qa', title: '测试与签批', badge: '293 用例 · 16 项',
        desc: '质量门禁与待香港客户拍板清单',
        actions: [
          '<button type="button" class="btn dir-btn dir-btn-primary" data-view="qa">测试管理 (QA) →</button>',
          '<button type="button" class="btn dir-btn" data-view="questions">待确认问题 →</button>',
        ],
      },
      {
        id: 'gov', icon: 'governance', title: '治理与留痕', badge: '规范 v1.4.0',
        desc: '团队协作铁律、分支门禁与全量变更记录',
        actions: [
          '<button type="button" class="btn dir-btn dir-btn-primary" data-view="governance">项目规范 →</button>',
          '<button type="button" class="btn dir-btn" data-view="harness">变更日志 →</button>',
        ],
      },
    ];
    const activeItems = initiatives.filter(x => x.status === 'active');
    const plannedItems = initiatives.filter(x => x.status === 'planned');
    const doneItems = initiatives.filter(x => x.status === 'done');
    const showGroup = key => activeInitFilter === 'all' || activeInitFilter === key;
    return `<section class="milestones">
      ${renderPendingReviews(pendingReviews, decisions, updatedAt)}
      <section class="hub-directory" aria-label="全站 4 大核心板块">
        ${categories.map(cat => `<article class="dir-card dir-${cat.id}">
          <header class="dir-card-head">
            <span class="dir-icon" aria-hidden="true">${navSvg(cat.icon)}</span>
            <h2>${esc(cat.title)}</h2>
            <span class="dir-badge">${esc(cat.badge)}</span>
          </header>
          <p class="dir-desc">${esc(cat.desc)}</p>
          <div class="dir-actions">${cat.actions.join('')}</div>
        </article>`).join('')}
      </section>
      <section class="panel initiatives-board" id="initiatives-board" aria-label="项目大推进清单">
        <header class="init-board-head">
          <h2>项目大推进清单</h2>
          <div class="init-filters" role="group" aria-label="推进状态筛选">
            <button type="button" class="init-filter-btn" data-init-filter="all" aria-pressed="${activeInitFilter === 'all'}">全部推进</button>
            <button type="button" class="init-filter-btn" data-init-filter="active" aria-pressed="${activeInitFilter === 'active'}">● 正在推进 (${activeItems.length})</button>
            <button type="button" class="init-filter-btn" data-init-filter="planned" aria-pressed="${activeInitFilter === 'planned'}">○ 后续规划 (${plannedItems.length})</button>
            <button type="button" class="init-filter-btn" data-init-filter="done" aria-pressed="${activeInitFilter === 'done'}">✓ 历史已完成 (${doneItems.length})</button>
          </div>
        </header>
        ${activeItems.length ? `<div class="init-group" data-group-status="active"${showGroup('active') ? '' : ' hidden'}>
          <h3 class="init-group-title">🔥 正在推进</h3>
          <div class="init-active-list">${activeItems.map(item => `<article class="init-card is-active" data-init-id="${esc(item.id)}">
            <header class="init-card-head">
              <span class="init-phase-tag">${esc(item.phaseTag)}</span>
              <h4>${esc(item.title)}</h4>
              <span class="init-status-pill is-active">${esc(item.progressText || '进行中')}</span>
            </header>
            <div class="init-progress-row" aria-label="推进进度">
              <div class="init-progress-track"><div class="init-progress-fill" style="width:${Math.max(0, Math.min(100, Number(item.progressPercent) || 0))}%"></div></div>
              <span class="init-progress-num">${Number(item.progressPercent) || 0}%</span>
            </div>
            <p class="init-summary">${esc(item.summary)}</p>
            ${renderInitDeliverables(item.deliverables)}
            ${renderInitLinks(item.links)}
            ${item.useBatchTracker ? batchTrackerHtml() : ''}
          </article>`).join('')}</div>
        </div>` : ''}
        ${plannedItems.length ? `<div class="init-group" data-group-status="planned"${showGroup('planned') ? '' : ' hidden'}>
          <h3 class="init-group-title">○ 后续规划</h3>
          <div class="init-planned-list">${plannedItems.map(item => `<details class="init-planned-item" data-init-id="${esc(item.id)}">
            <summary>
              <span class="init-dot is-planned" aria-hidden="true"></span>
              <span class="init-phase-tag">${esc(item.phaseTag)}</span>
              <strong class="init-item-title">${esc(item.title)}</strong>
              <span class="init-status-pill is-planned">${esc(item.progressText || '规划中')}</span>
            </summary>
            <div class="init-detail-body">
              <p class="init-summary">${esc(item.summary)}</p>
              ${renderInitDeliverables(item.deliverables)}
              ${renderInitLinks(item.links)}
            </div>
          </details>`).join('')}</div>
        </div>` : ''}
        ${doneItems.length ? `<div class="init-group" data-group-status="done"${showGroup('done') ? '' : ' hidden'}>
          <h3 class="init-group-title">✓ 历史已完成大推进</h3>
          <div class="init-done-timeline">${doneItems.map(item => `<details class="init-done-item" data-init-id="${esc(item.id)}">
            <summary>
              <span class="init-dot is-done" aria-hidden="true"></span>
              <time class="init-date">${esc(item.date)}</time>
              <strong class="init-item-title">${esc(item.title)}</strong>
              <span class="init-status-pill is-done">${esc(item.progressText || '已完成')}</span>
            </summary>
            <div class="init-detail-body">
              <p class="init-summary">${esc(item.summary)}</p>
              ${renderInitDeliverables(item.deliverables)}
              ${renderInitLinks(item.links)}
            </div>
          </details>`).join('')}</div>
        </div>` : ''}
      </section>
    </section>`;
  }
  document.addEventListener('click', e => {
    const revFilter = e.target.closest('[data-review-filter]');
    if (revFilter) {
      const clicked = revFilter.dataset.reviewFilter;
      activeReviewFilter = activeReviewFilter === clicked ? 'all' : clicked;
      const panelEl = $('#decisions');
      if (panelEl) {
        panelEl.querySelectorAll('[data-review-filter]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.reviewFilter === activeReviewFilter)));
        panelEl.querySelectorAll('.review-item').forEach(item => {
          item.hidden = activeReviewFilter !== 'all' && item.dataset.reviewStatus !== activeReviewFilter;
        });
      }
      return;
    }
    const filterBtn = e.target.closest('[data-init-filter]');
    if (filterBtn) {
      const next = filterBtn.dataset.initFilter || 'all';
      activeInitFilter = next;
      const board = $('#initiatives-board');
      if (board) {
        board.querySelectorAll('[data-init-filter]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.initFilter === next)));
        board.querySelectorAll('.init-group').forEach(g => {
          g.hidden = next !== 'all' && g.dataset.groupStatus !== next;
        });
      }
      return;
    }
    const initFocus = e.target.closest('[data-initiatives-focus]');
    if (initFocus) {
      const board = $('#initiatives-board');
      if (board) board.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    const button = e.target.closest('[data-batch],[data-dev-focus]');
    if (!button) return;
    const stage = $('#dev-stage');
    if (!stage) return;
    stage.open = true;
    if (button.dataset.batch !== undefined) {
      const batch = button.dataset.batch;
      stage.querySelectorAll('[data-batch]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.batch === batch)));
      stage.querySelectorAll('[data-batch-panel]').forEach(p => { p.hidden = p.dataset.batchPanel !== batch; });
    }
    if (button.hasAttribute('data-dev-focus')) stage.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  function taskList(tasks) {
    return `<section class="home-records" id="home-tasks">
      <div class="log-filter">
        <label>状态<select id="task-mode"><option value="active">进行中 / 待确认</option><option value="blocked">未完成且有卡点</option><option value="all">全部任务</option></select></label>
        <label>查任务<input id="task-query" type="search" placeholder="任务、编号、负责人或卡点"></label>
        <button class="btn" id="task-reset">清空筛选</button>
      </div>
      <p role="status" id="task-count"></p>
      ${table('任务管理',['任务','负责人','状态','卡点','截止'],tasks.map(t=>`<tr><td>${recordButton(t,t.title)}<small>${esc(t.id)}</small></td><td><span class="task-field">负责人</span>${recorded(t.owner)}</td><td><span class="task-field">状态</span>${recorded(t.status)}</td><td><span class="task-field">卡点</span><div>${recorded(t.blocker)}</div></td><td><span class="task-field">截止</span>${recorded(t.plannedFinish)}</td></tr>`))}
    </section>`;
  }
  function filterTasks(){
    const mode=$('#task-mode').value, words=$('#task-query').value.trim().toLowerCase().split(/\s+/);
    const tasks=D.workRegister.tasks;
    let count=0;
    document.querySelectorAll('#home-tasks tbody tr').forEach((tr,i)=>{
      const t=tasks[i];
      if(!t)return;
      const active=['进行中','待确认','待前置确认'].includes(t.status);
      const blocked=t.status!=='已完成' && !!t.blocker?.trim();
      const text=[t.title,t.id,t.owner,t.status,t.blocker,t.next].join(' ').toLowerCase();
      tr.hidden=(mode==='active' && !active) || (mode==='blocked' && !blocked) || !words.every(q=>/^task-[0-9]+$/.test(q) ? t.id.toLowerCase()===q : text.includes(q));
      if(!tr.hidden)count++;
    });
    $('#task-count').textContent=count ? `显示 ${count} / ${tasks.length} 条 · 点任务看验收标准及证据` : '没有匹配任务，请切换全部或清空筛选。';
  }
  document.addEventListener('input',e=>{if(e.target.matches('#task-mode,#task-query'))filterTasks()});
  if(!$('#record-detail')) document.body.insertAdjacentHTML('beforeend','<dialog id="record-detail" aria-labelledby="record-heading"></dialog>');
  const modal=$('#record-detail');
  let origin;
  function showRecords(button,title,html){
    origin={button,y:window.scrollY};
    modal.innerHTML=`<div class="record-bar"><h2 id="record-heading">${esc(title)}</h2><button class="btn" data-dismiss autofocus>关闭</button></div>${html}`;
    modal.showModal();
    modal.scrollTop=0;
  }
  modal.addEventListener('close',()=>{
    modal.replaceChildren();
    origin?.button.focus({preventScroll:true});
    if(origin)window.scrollTo({top:origin.y,behavior:'instant'});
    origin=null;
  });
  document.addEventListener('click', e=>{
    if(e.target.closest('[data-dismiss]'))return modal.close();
    if(e.target.closest('[data-back-list]')){
      const list=$('#record-list'), button=list.querySelector('[aria-current]');
      $('#record-body').remove();
      $('[data-back-list]').remove();
      list.hidden=false;
      modal.scrollTop=Number(list.dataset.offset);
      button.focus({preventScroll:true});
      button.removeAttribute('aria-current');
      return;
    }
    if(e.target.id==='task-reset'){
      $('#task-mode').value='all';
      $('#task-query').value='';
      filterTasks();
      return;
    }
    const trigger=e.target.closest('[data-list]');
    if(trigger){
      const tasks=trigger.dataset.list==='tasks';
      const content=tasks ? taskList(D.workRegister.tasks) : logList(D.workRegister.harnessControl);
      showRecords(trigger,trigger.textContent,`<div id="record-list">${content}</div>`);
      if(tasks)filterTasks();
      return;
    }
    const button=e.target.closest('.home-records [data-record]');
    if(!button)return;
    const id=button.dataset.record, w=D.workRegister;
    const t=w.tasks?.find(x=>x.id===id), l=w.harnessControl?.records.find(x=>x.id===id);
    const bug=button.closest('#bugs-pane') && window.HUB_HOME.bugs.find(row=>row.id===id);
    const fields=bug ? Object.entries({'模块':bug.module,'类型':bug.type,'位置':bug.place,'现状':bug.issue,'期望':bug.expected,'状态':bug.status,'来源':bug.source.startsWith('https://alidocs.dingtalk.com/notable/record?')?'钉钉 · EC 工單系統 需求確認與進度 → 待確認問題':bug.source,'来源编号':bug.sourceId,'版本与证据':bug.version,'复测':bug.retest}) : t ? [['负责人',t.owner],['截止',t.plannedFinish],['状态',t.status],['卡点',t.blocker],['下一步',t.next],['完成标准',t.doneWhen],['关联需求',t.requirementIds?.join('、')],['任务结果',t.result],['测试结果',t.testResult],['业务验收',t.businessAcceptance],['证据',t.evidence]]
      : [['日期',l.date],['修改人',l.actor],['复核人',l.reviewer || l.actor.match(/复核[：:]([^；]+)/)?.[1]],['复核结果',l.reviewResult],['登记状态',l.state],['改前',l.before],['改后',l.after],['原因',l.basis],['涉及',l.ids.join('、')],['版本',l.version],['证据',l.proof]];
    const body=`<h2>${esc(bug ? bug.place : t ? t.title : l.action)}</h2><small>${esc(id)}</small>
      <dl>${fields.map(([k,v])=>`<dt>${k}</dt><dd>${recorded(v)}</dd>`).join('')}</dl>
      ${l?.link?.startsWith('https://') ? `<a href="${esc(l.link)}" target="_blank" rel="noopener">打开原始证据 ↗</a>` : ''}`;
    if(bug)return showRecords(button,id+' · '+bug.module,`<section id="record-body">${body}${bugSource(bug)}${bugImages(bug)}</section>`);
    if(!modal.open)return showRecords(button,'变更详情',body);
    const list=$('#record-list');
    list.dataset.offset=modal.scrollTop;
    button.setAttribute('aria-current','true');
    list.hidden=true;
    modal.querySelector('[data-dismiss]').insertAdjacentHTML('beforebegin','<button class="btn" data-back-list>← 返回列表</button>');
    list.insertAdjacentHTML('afterend',`<section id="record-body">${body}</section>`);
    modal.scrollTop=0;
    $('[data-back-list]').focus({preventScroll:true});
  });

  // Separate independent checks, keeping a single condition and its context together.
  function coverageItems(items) {
    if(items.length===1)return items[0];
    return '<ol class="coverage-items">'+items.map(v=>`<li>${v}</li>`).join('')+'</ol>';
  }
  function coverageText(text) {
    const pending=text.match(/^(.+?)(?:，(?=手机与电脑)|、(?=报表指标))(.+?)(?:，均未核完。|尚未逐项核对。)$/);
    if(pending)return '尚未核完：'+coverageItems(pending.slice(1).map(esc));
    const checks=text.match(/^(按同一客户编号追踪|按同一中单版本追到完工单，核对|分开核对|按同一工单串联)(.+?)(各自的放行凭据。|，逐项比对两端状态。|。)$/);
    if(checks){
      const [,lead,items,end]=checks;
      const parts=items.split(/、|和(?= CALL|主管通知|正式开工|收款记录)/);
      if(parts.length>1)return esc(lead+(end.startsWith('各自')?'各自的放行凭据':''))+'：'+coverageItems(parts.map(v=>esc(v.trim())))+(end.startsWith('，')?esc(end.slice(1)):'');
    }
    if(text.includes('再核双支关闭及即时维修补单、收款防重')) {
      return coverageItems(text.split(/，(?=再核)|及(?=即时维修补单)|、(?=收款防重)/).map(esc));
    }
    return coverageItems(text.split(/(?<=。)(?=.)|，(?=即时维修补单未核|中标凭据交接未核|再核双支关闭|从报表指标反查)|、(?=中标凭据到下游接收)/).map(esc));
  }
  function attentionHome(review) {
    return `<section aria-label="当前推进与关注点" id="attention-review" style="display:grid;gap:12px;margin-bottom:14px">
      ${review.coverage?.length ? `<details class="panel" id="delivery-coverage" style="margin:0;min-width:0">
        <summary>一期交付盘点 · 七组概览</summary>
        <p>关键规则已完成首轮对照。现有证据仅覆盖部分场景，整条流程仍待逐项核实。</p>

        <style>
          #delivery-coverage .coverage-line{display:grid;grid-template-columns:1fr 2.3fr 1.65fr 1.5fr;gap:16px;padding:14px 0;border-top:1px solid #dce3e8;line-height:1.6;overflow-wrap:anywhere}
          #delivery-coverage .coverage-label{display:none}
          @media(max-width:950px){
            #delivery-coverage .coverage-line{grid-template-columns:1fr;gap:6px}
            #delivery-coverage .coverage-head{display:none}
            #delivery-coverage .coverage-label{display:inline}
          }
        </style>
        <div class="coverage-line coverage-head"><b>业务事项</b><b>已核证 · 正式入口与历史记录</b><b>缺口或冲突</b><b>建议下一步</b></div>
        ${review.coverage.map((x,i)=>`<article class="coverage-line">
          <strong>${i+1} · ${esc(x.name)}</strong>
          <div>${coverageItems(['PRD '+esc(x.prd),...x.entry.split(/、(?=\d{3})/).map(v=>esc(v.replace(/\d{3}/g,'PAGE-$&'))),'<b>历史 PASS</b> · '+esc(x.qa)])}</div>
          <div><b class="coverage-label">缺口或冲突 · </b>${coverageText(x.gap)}</div>
          <div><b class="coverage-label">建议下一步 · </b>${coverageText(x.next)}</div>
        </article>`).join('')}
      </details>` : ''}
      <section class="panel" id="plan-evidence" style="margin:0">
        <h2>四个里程碑与依据</h2>
        <p>${recorded(window.HUB_HOME?.source)}</p>
        <details><summary>查看原登记摘要与提醒</summary>
        <p class="sub">正式基线 8220757 · PRD V1 页码 · 正式原型入口按 PAGE 编号索引。QA v1.3 共 270 条，81 条历史脚本 PASS、182 条待人工、7 条待客户确认。RC10 候选 63 条另计。本轮未实测，未作客户验收。</p>
          <p>当前动作 · ${recorded(window.HUB_HOME?.action)}</p><p>卡点 · ${recorded(window.HUB_HOME?.blocker)}</p>
          ${[review.current,review.progress,review.goal,review.next,review.decision,review.alert].map(v=>`<p>${recorded(v)}</p>`).join('')}
        </details>
        <p class="sub">点开里程碑看成果和证据。完成指内部审核，不是客户验收。</p>
        ${review.milestones.map(m=>`<details style="padding:10px 0;border-top:1px solid #dce3e8">
          <summary style="cursor:pointer"><strong>${esc(m.title)}</strong> · ${esc(m.status)}</summary>
          <p>${esc(m.summary)}</p>
          <ul>${m.details.map(d=>`<li>${esc(d)}</li>`).join('')}</ul>
        </details>`).join('')}
      </section>
      <p class="sub">${esc(review.warning)}</p>
    </section>`;
  }
  function progressView({ showOverview = false } = {}) {
    // Read-only progress summary of existing records; no business data is written here.
    // IA frozen V1 (2026-10-25): seven stages only. Update states/current stage or fix links; keep business details in the on-demand overview.
    const w = D.workRegister;
    const businessModel = D.currentBusinessModel;
    const modelSource = (label = 'SOURCE-033 · 用户业务模型确认') => businessModel
      ? `<a class="file-link" href="${encodeURI('../' + businessModel.sourcePath)}" target="_blank" rel="noopener">${esc(label)} ↗</a>`
      : '<span class="empty-ref">业务模型确认尚未投影，请按知识源定向生成</span>';
    const focus = w.workView?.items.find(t => t.id === w.taskTree?.focus?.taskId);
    const clientById = new Map(w.clientQuestions.map(q => [q.id, q]));
    const pending = q => !['CLOSED', 'RESOLVED'].includes(q.status);
    const hasCustomerEvidence = q => Boolean(q?.decision && q.confirmedBy && q.confirmedAt);
    const recordLabel = text => /暂定|待客户|待核|规则未定|未说明/.test(text || '')
      ? '待核实' : /SOURCE-029|SOURCE-032/.test(text || '') ? '用户已说明' : '待核实';
    const evidenceTag = (label, note = '') => `<span class="convergence-tag" title="${esc(note)}">${esc(label)}</span>`;
    const flowConflicts = f => D.conflicts.filter(c => c.status === 'CONFLICT' && c.flowIds?.includes(f.id));
    const flowState = (f, qs) => {
      if (f.status === 'CONFLICT' || flowConflicts(f).length || qs.some(q => q.status === 'CONFLICT')) return '存在冲突';
      // A historical CONFIRMED label is not evidence of project/customer approval.
      if (!qs.length && f.approvalStatus === '已批准' && f.confirmedBy && f.confirmedAt) return '已确认';
      if (qs.some(q => {
        const c = clientById.get(q.id);
        return c?.status === '待确认' && !hasCustomerEvidence(c);
      })) return '待客户确认';
      if (f.status === 'PARTIAL' || f.nodes.some(n => /SOURCE-029|SOURCE-032/.test(n.description || ''))) return '梳理中';
      return '待梳理';
    };
    const taskActive = id => w.tasks.some(t => t.id === id && t.status === '进行中');
    const phases = [
      {title: '需求事实梳理', status: taskActive('TASK-051') || taskActive('TASK-052') ? '进行中' : '待进入', note: '已有用户说明，仍需核对；没有完成记录'},
      {title: '业务流程确认', status: /逐组业务确认/.test(w.project.stage) ? '进行中' : '待进入', note: w.project.stage},
      {title: '系统需求确认', status: /未批准|待确认/.test(w.project.scopeApproval || '') ? '阻塞' : '待进入', note: w.project.scopeApproval || '阶段启动情况待核实'},
      {title: '原型定版', status: /未通过|还没全部检查通过/.test(w.project.wholeChain || '') ? '阻塞' : taskActive('TASK-064') ? '进行中' : '待进入', note: `${w.project.frozenBatches}批定稿；${w.project.wholeChain || '整链结果待核实'}`},
    ];
    // C numbers may cover different subquestions across snapshots; keep the flow's own title.
    const questionName = q => q.title;
    const flowDetails = (f, qs) => {
      const userNodes = f.nodes.filter(n => /SOURCE-029|SOURCE-032/.test(n.description || ''));
      return `<details class="convergence-detail"><summary>已有说明与依据</summary><div class="convergence-detail-body">
        <p class="sub">原流程状态：${esc(f.status)}；事实标签：${esc(f.factStatus || '待核实')}。这些标签不等于客户批准。</p>
        ${flowConflicts(f).length ? `<h4>已记录冲突（未裁定）</h4>${flowConflicts(f).map(c => `<article><h4>${link('conflict', c.id, c.title)}</h4><small>${esc(c.id)} · ${esc((c.questionIds || []).join('、'))}</small><p>${esc(c.evidenceNote)}</p></article>`).join('')}` : ''}
        ${userNodes.length ? userNodes.map(n => `<article><h4>${esc(n.label)} ${evidenceTag(recordLabel(n.description))}</h4><p>${esc(n.description)}</p>${link('node', n.id, '查看原节点与关联')}</article>`).join('') : `<p>${evidenceTag('待核实')} ${esc(f.summary)}</p><p class="sub">本流程暂无已标注SOURCE-029／032的节点说明；原流程标签不代表客户已确认。</p>`}
        ${qs.length ? `<h4>本流程已关联的未决问题</h4>${qs.map(q => {
          const c = clientById.get(q.id);
          return `<article><h4>${link('question', q.id, q.title)} ${evidenceTag(hasCustomerEvidence(c) ? '客户已确认' : '待确认')}</h4><small>${esc(q.id)}</small>${(q.clarifications || []).map(x => `<p>${esc(x.title)}<br><small>${esc(x.audience)}</small></p>`).join('')}${q.options ? `<p><strong>原记录候选方案（待确认）：</strong>${esc(q.options)}</p>` : ''}</article>`;
        }).join('')}` : '<p>现有关联未列出未决问题，完整性待核实；不表示没有阻塞。</p>'}
        <button class="inline-link" data-view="flows" data-flow="${esc(f.id)}">查看原业务流程 →</button>
      </div></details>`;
    };
    const legacyMainOverview = (f, qs) => {
      // Presentation summaries of existing records only; no business state is written here.
      const userSources = [
        ['SOURCE-022', 'docs/knowledge/03-business/B01-B02-INTERNAL-BASELINE-20261013.md'],
        ['SOURCE-029', 'docs/knowledge/03-business/BUSINESS-CLARIFICATIONS-20261016.md'],
        ['SOURCE-032', 'docs/knowledge/03-business/BUSINESS-CLARIFICATIONS-20261020.md'],
      ];
      const rules = [
        ['M是保养，P是维修，M+P是维修加保养，三类均收费。', 'SOURCE-032 Q5；MAIN-06', false],
        ['CS记录CALL并填写主管；主管和负责区域的CR可自行报价，自主报价不必补建CALL。', 'SOURCE-029 第01、02、04项', true],
        ['SR提出需要报价，由报价组处理；标书组可以制作标书报价。', 'SOURCE-029 第05、06项', true],
        ['客户接受报价后，由实际报价人确认中单。', 'SOURCE-029 第03项', true],
        ['正常周期保养不另建CALL；CR排师傅和时间，本期完成可由CR或主管确认。', 'SOURCE-029 第12～15项', false],
        ['报价中单维修用完工纸CP，交主管核对并确认完工；保养或CALL上门使用SR。', 'SOURCE-022「报价中单维修用完工纸」「主管确认状态」；MAIN-08/09', true],
        ['维修完工与收款分别记录，主管确认完工不代表财务已收款。', 'SOURCE-022「主管确认状态，财务独立」；MAIN-09/10；CONFIRMED-017', false],
      ];
      const chain = [
        ['MAIN-01', '客户需求', ''], ['MAIN-03', '报价及修订', '职责有差异'],
        ['MAIN-04', '客户接受报价', ''], ['MAIN-05', '确认中单', '职责有差异'],
        ['MAIN-06', 'M / P / M+P分流', ''], ['MAIN-07', '排期与服务', ''],
        ['MAIN-08', '对应单据确认', '旧记录有差异'], ['MAIN-09', '完工状态共享', ''],
      ].filter(([id]) => f.nodes.some(n => n.id === id));
      const sourceIds = [...new Set([
        ...f.sourceFileIds, ...(f.knowledgeFileIds || []), f.baselineFileId,
        ...userSources.map(([, path]) => fileIdByPath(path)),
        ...f.decisionIds.flatMap(id => maps.decisions.get(id)?.sourceFileIds || []),
      ].filter(Boolean))];
      const keyQuestions = qs.filter(q => !/^N\b/.test(q.blocking || ''));
      const section = (number, title, body) => `<section class="main-overview-section"><h3><span>${number}</span>${title}</h3>${body}</section>`;
      return `<div class="main-overview" id="main-overview-panel">
        <p class="main-overview-intro">全局业务总览 · 先看已说明的规则，再看主链与分支；具体操作在对应子流程查看。</p>
        ${section('A', '已明确的业务规则', `<p class="main-overview-note">以下为用户已说明的内容；与旧记录不同的地方仍保留差异，不作为最终裁定。</p><ol class="main-core-rules">${rules.map(([text, , different]) => `<li><span>${esc(text)}</span><div>${evidenceTag('用户已说明')}${different ? evidenceTag('旧记录有差异') : ''}</div></li>`).join('')}</ol><p class="main-overview-note">客户已确认：本组尚未核到可将上述用户说明标为客户正式确认的记录。</p>`)}
        ${section('B', '当前业务流程', `<p class="main-overview-label">已报价业务主链</p><div class="main-overview-chain" aria-label="已报价业务主链">${chain.map(([id, text, note]) => `<div>${link('node', id, text)}${note ? `<small>${esc(note)}</small>` : ''}</div>`).join('<span aria-hidden="true">→</span>')}</div><div class="main-overview-branches"><p><strong>P 维修</strong><span>材料及施工准备 → 现场维修 → 完工确认</span><small>材料备齐的确认岗位、单据待确认。</small></p><p><strong>M 保养</strong><span>整期计划与排期 → 周期服务 → 每期完成</span></p><p><strong>M+P</strong><span>同一报价包含M与P；原讨论记录两线分别推进，无固定先后顺序。</span><small>原讨论已记录；客户正式确认情况待核实。</small></p></div><p class="main-overview-boundary"><strong>已有例外：</strong>现场即时维修可先修、当场收款、后补报价；补单归口及现场款交接仍待确认。不能把全部业务都套入先报价的主链。</p><p class="main-overview-boundary"><strong>独立跟进：</strong>完工、开票与收款分别记录；完工不代表自动开票或收款完成。</p>`)}
        ${section('C', '未确认／冲突', `<div class="main-overview-conflicts">${flowConflicts(f).map(c => c.id === 'CONFLICT-007' ? `<article><h4>${link('conflict', c.id, '报价制作和中单确认的职责不一致')}</h4><p><strong>旧流程：</strong>统一由报价组制作报价、确认中单。</p><p><strong>后续用户说明：</strong>主管／CR、报价组、标书组按来源报价，由实际报价人确认中单。</p><small>差异尚未统一；${esc(c.id)}，原证据全文见下方。</small></article>` : `<article><h4>${link('conflict', c.id, c.title)}</h4><p>具体差异待核实；完整证据保留在下方。</p><small>${esc(c.id)}</small></article>`).join('')}${f.nodes.find(n => n.id === 'MAIN-08')?.status === 'CONFLICT' ? `<article><h4>${link('node', 'MAIN-08', '完工单据的旧记录与后续说明不同')}</h4><p><strong>旧记录：</strong>服务完成后统一描述为提交SR，由CR／主管确认。</p><p><strong>后续用户说明：</strong>保养／CALL上门用SR；报价中单维修用CP，由主管确认完工。</p><small>保留原记录及后续说明；单据特例、打印交付与补证仍待确认。</small></article>` : ''}</div><h4 class="main-overview-label">影响总流程的未决问题</h4><ul class="main-overview-pending">${keyQuestions.map(q => `<li>${link('question', q.id, q.title)}<small>${esc(q.id)} · 待确认</small></li>`).join('')}</ul>`)}
        <details class="main-overview-history"><summary><span>D</span>依据与历史记录 <small>原文、来源与内部标签</small></summary><div class="main-overview-history-body"><h4>核心规则的依据</h4><ol class="main-rule-sources">${rules.map(([text, locator]) => `<li><strong>${esc(text)}</strong><p>${esc(locator)}</p></li>`).join('')}</ol><h4>本轮用户说明原文</h4><div class="refs">${userSources.map(([id, path]) => fileAnchor(fileIdByPath(path), id)).join('')}</div><h4>原展开内容与完整差异证据</h4>${flowDetails(f, qs)}<h4>全部原节点与内部标签</h4>${f.nodes.map(n => `<article><h4>${link('node', n.id, n.label)}</h4><small>${esc(n.id)} · ${esc(n.status)}</small><p>${esc(n.actor)} → ${esc(n.action)} → ${esc(n.state)} → ${esc(n.nextRole)}</p>${n.description ? `<p>${esc(n.description)}</p>` : ''}${refs('decision', n.decisionIds)}</article>`).join('')}<h4>Decision与未决讨论</h4>${refs('decision', [...f.decisionIds, ...f.openDecisionIds])}<h4>关联Fact</h4>${refs('fact', f.factIds)}<h4>原始资料与知识文件</h4>${fileRefList(sourceIds)}<button class="inline-link" data-view="flows" data-flow="${esc(f.id)}">查看原业务流程 →</button></div></details>
      </div>`;
    };
    const mainOverview = (f, qs) => {
      if (!businessModel) return legacyMainOverview(f, qs);
      const section = (letter, title, body) => `<section class="main-overview-section"><h3><span>${letter}</span>${title}</h3>${body}</section>`;
      const relation = key => businessModel.relations.find(r => r.key === key);
      const relationRow = key => { const r = relation(key); return `<p><strong>${esc(r.title)}</strong><span>${esc(r.text)}</span><small>${esc(r.basis)}</small></p>`; };
      const groups = [...new Set(businessModel.items.map(i => i.group))];
      const oldBody = legacyMainOverview(f, qs).replace('id="main-overview-panel"', 'id="main-overview-legacy-panel"');
      return `<div class="main-overview" id="main-overview-panel" data-business-model="${esc(businessModel.version)}">${latestNotice()}${U ? '<p class="main-overview-note">下方保留模型结构；具体流程按10/26确认展示，原始来源、旧解释和未决事项继续可追溯。</p>' : ''}
        <p class="main-overview-intro">核心业务分类及模型骨架已明确，具体业务流程规则仍逐项确认中。${modelSource()}</p>
        ${section('A', '已明确的业务模型', `<p class="main-overview-note">以下8项为项目用户明确确认；不是客户正式签批，也不代表维修整链通过。</p><ol class="main-core-rules">${businessModel.confirmations.map(c => `<li><span>${esc(c.summary)}</span><div>${evidenceTag('用户已确认模型', c.id)}<small>${esc(c.id)}</small></div></li>`).join('')}</ol>`)}
        ${section('B', '总体业务关系', `<p class="main-overview-label">业务来源／取得方式</p><div class="tag-wrap">${businessModel.items.filter(i => i.group === '业务来源／取得方式').map(i => `<span class="chip">${esc(i.title)}${i.key === 'po-direct' ? '〔当前适用性待核〕' : ''}</span>`).join('')}</div>
          <p class="main-overview-boundary">${esc(relation('entry').text)}。不是每种来源都进入每种类型，也不是每个CALL都必须报价或施工。</p>
          <div class="main-overview-branches">${groups.filter(g => ['P｜维修', 'M｜保养', 'M+P｜组合业务'].includes(g)).map(g => `<p><strong>${esc(g)}</strong><span>${businessModel.items.filter(i => i.group === g).map(i => i.flowId ? link('flow', i.flowId, i.title) : esc(i.title)).join(' ／ ')}</span><small>${g.startsWith('M+P') ? esc(relation('mp').text) : g.startsWith('P') ? '普通、即时、CM为P内路径／环节；工程安装新装归P，具体操作不自动等同普通维修。' : '合同周期服务；排程及每期确认按已有说明，首期与到期细则仍待核。'}</small></p>`).join('')}</div>
          <div class="main-overview-branches">${relationRow('p-quote')}${relationRow('m')}${relationRow('m-to-p-a')}${relationRow('m-to-p-b')}</div>
          <p class="main-overview-boundary">${esc(relation('result').text)}。${esc(relation('result').basis)}</p>
          <details class="convergence-detail"><summary>按实际需要引用的公共业务过程</summary><div class="convergence-detail-body"><p>各业务是否经过、顺序、责任和完成条件以对应事实为准，不是全部必经节点。</p><div class="tag-wrap">${businessModel.processes.map(p => `<span class="chip">${esc(p)}</span>`).join('')}</div>${directoryTable(commonDirectories, '公共业务过程已有引用')}<details class="knowledge-original-records"><summary>原07／08完整记录</summary>${flowTable(flowRow('FLOW-MR') + flowRow('FLOW-FINANCE'), '原MR及财务记录')}</details></div></details>
          <details class="convergence-detail"><summary>辅助单据与既有角色引用</summary><div class="convergence-detail-body"><p>对象和单据承载数据，不是核心业务类型；角色职责不在此重新定义。</p><div class="tag-wrap">${businessModel.objects.map(o => `<span class="chip">${esc(o)}</span>`).join('')}</div>${directoryTable(objectDirectories, '业务对象与单据已有引用')}<div class="knowledge-role-refs">${D.roles.map(r => `<div>${link('role', r.id, r.name)}<small>${esc(r.code)} · ${esc(r.id)}</small></div>`).join('')}</div></div></details>`)}
        ${section('C', '仍待确认／历史差异', `<ul class="main-overview-pending">${businessModel.unresolved.map(q => `<li><span>${esc(U && q.questionIds.includes('C-04') ? U.questionUpdates.find(x=>x.id==='C-04').title : q.text)}</span><small>${q.questionIds.map(id => link('question', id)).join(' ')}</small></li>`).join('')}</ul><p class="main-overview-note">归属已明确的CM不再重复问性质；未决细则及原冲突不自动关闭。无依据的状态、权限、金额和异常规则保持待确认。</p><div class="refs">${flowConflicts(f).map(c => link('conflict', c.id, c.title)).join('')}${link('node', 'MAIN-08', '单据旧记录及差异')}</div>`)}
        <details class="main-overview-history"><summary><span>D</span>依据与历史记录 <small>确认原文、旧判断与原FLOW</small></summary><div class="main-overview-history-body">
          <h4>本次确认原文与适用边界</h4>${modelSource()}${businessModel.confirmations.map(c => `<article><h4>${esc(c.id)} · ${esc(c.title)}</h4><p>${esc(c.summary)}</p><p class="sub">${esc(c.boundary)}</p></article>`).join('')}
          <h4>旧判断 → 用户最新确认</h4>${businessModel.history.map(h => `<article><h4>${esc(h.before)}</h4><p>${esc(h.basis)}：${esc(h.boundary)}</p></article>`).join('')}
          <details class="convergence-detail"><summary>旧00完整正文与全部追溯〔历史版本〕</summary><p class="sub">下方保留原展示正文，包括旧分类及旧未定判断；当前模型以SOURCE-033为准。旧Decision、节点和冲突仍可打开，未据本次模型批准整链。</p>${oldBody}</details>
        </div></details>
      </div>`;
    };
    const flowRow = (id, displayName = '', displayState = '', modelItem = null) => {
      const f = maps.flows.get(id);
      const qs = activeQuestions.filter(q => q.flowIds?.includes(f.id) && pending(q));
      const issues = [...flowConflicts(f).map(c => ({kind: 'conflict', id: c.id, title: c.title})), ...qs.map(q => ({kind: 'question', id: q.id, title: questionName(q)}))];
      const visible = issues.slice(0, 2);
      const isMain = f.id === 'FLOW-MAIN';
      return `<tr data-progress-flow="${esc(f.id)}"><td><strong class="convergence-flow-name">${esc(displayName || f.name)}</strong>${!isMain ? `<small class="knowledge-origin">${displayName && displayName !== f.name ? esc(f.name) + ' · ' : ''}${esc(f.id)}</small>` : ''}${modelItem ? `<small>${evidenceTag('用户已确认归属')} ${esc(modelItem.known)}</small>${modelItem.key === 'm-to-p' ? `<div class="refs">${link('flow', 'FLOW-INSTANT', '现场直接处理 → P即时维修')}${link('flow', 'FLOW-P', '先报价中单 → P普通报价维修')}</div>` : ''}<p class="sub">原FLOW详情及旧判断保留，当前分类以${modelSource('SOURCE-033')}为准。</p>` : ''}${displayState ? '<small>原记录保留用于追溯，业务性质待核实。</small>' : ''}${isMain ? '<div class="convergence-detail"><button class="main-overview-toggle" data-main-overview-toggle aria-expanded="false" aria-controls="main-overview-panel"><span aria-hidden="true">▸</span> 已有说明与依据</button></div>' : flowDetails(f, qs)}</td>
        <td><strong class="convergence-state">${esc(displayState || flowState(f, qs))}</strong></td>
        <td>${modelItem ? `<p>${esc(modelItem.pending)}</p>` : ''}${visible.length ? visible.map(q => `<div class="convergence-question">${link(q.kind, q.id, q.title)}<small class="convergence-reference">${esc(q.id)}</small></div>`).join('') + (issues.length > visible.length ? `<small>其余${issues.length - visible.length}项见「已有说明与依据」</small>` : '') : '<span>待核实：未找到关联问题记录</span>'}</td>
        <td>${nextSteps[f.id] ? nextStep(f.id) : isMain && focus?.nextDeliverable ? `<span>${esc(focus.nextDeliverable)}</span><small>当前内部安排</small>` : '<span>待确认</span><small>现有记录未指定本流程下一步；不从问题编号推断安排。</small>'}</td></tr>${isMain ? `<tr class="main-overview-row" hidden><td colspan="4">${mainOverview(f, qs)}</td></tr>` : ''}`;
    };
    const flowTable = (body, label) => `<div class="convergence-table-scroll" role="region" aria-label="${esc(label)}" tabindex="0"><table class="convergence-table"><caption class="sr-only">${esc(label)}；保留原FLOW及证据关联</caption><thead><tr><th scope="col">当前事项</th><th scope="col">状态</th><th scope="col">阻塞或待确认</th><th scope="col">下一步</th></tr></thead><tbody>${body}</tbody></table></div>`;
    const sourceRef = id => {
      const s = D.sourceMappings.find(s => s.sourceId === id);
      return s ? fileAnchor(s.fileId, id) : '<span class="empty-ref">来源待定位</span>';
    };
    // User-authorized follow-up actions, projected only for this page; not business answers or task-state writes.
    const nextSteps = {
      'FLOW-P': ['核对报价及中单职责差异，并按同一维修单验证完整链路。', `${link('conflict', 'CONFLICT-007', '报价职责差异')}${link('question', 'C-04', '材料交接未决项')}${sourceRef('SOURCE-022')}`],
      'FLOW-MAINT-ISSUE': ['核对保养SR转P报价、二次施工的关联与交接，已说明的报价归口不重复问。', `${link('question', 'C-07', '后续施工关联')}${link('question', 'C-11', '报告与任务关联')}${sourceRef('SOURCE-032')}`],
      'FLOW-INSTANT': ['确认现场款交接、后补报价及单据补录规则，保留先修后补报价的已有说明。', `${link('question', 'C-06', '现场款及后补报价')}${link('question', 'C-08', '即时维修单据特例')}${sourceRef('SOURCE-029')}`],
      'FLOW-M': ['按已说明职责核对每期完成，确认到期补做及续保细则，保留现有状态差异。', `${link('conflict', 'CONFLICT-008', '保养状态差异')}${link('question', 'C-10', '到期及续保未决项')}${sourceRef('SOURCE-032')}`],
      'mp': ['梳理M／P两线衔接、整体完成条件及票款分配等未决规则。', `${refs('decision', ['CONFIRMED-011', 'CONFIRMED-013'])}${link('question', 'C-02', '状态与结束条件')}${link('question', 'C-14', 'M+P票款分配')}`],
      'customer-service': ['梳理答疑、投诉、无需报价上门的分流及结束条件。', `${sourceRef('SOURCE-005')}${sourceRef('SOURCE-022')}${link('question', 'C-02', '状态与结束条件')}`],
      'FLOW-TENDER': ['核对中标后责任交接，以及进入M／P／M+P履约的规则。', `${sourceRef('SOURCE-029')}${refs('decision', ['CONFIRMED-016'])}${link('question', 'C-15', '标书交接未决项')}`],
      'FLOW-CM': ['核实紧急维修的入口与结束细则，CM归P的性质已由用户确认，不再重复问。', `${modelSource()}${link('question', 'C-02', 'CM入口与结束细则')}${link('question', 'C-05', 'CM排程冲突')}`],
      'walk-in': ['核实客户PO直接下单业务当前是否仍存在，以及是否纳入一期。', `${sourceRef('SOURCE-004')}${link('question', 'C-01', '本期业务范围')}`],
    };
    const nextStep = key => {
      const item = businessModel?.items.find(i => i.key === key || i.flowId === key);
      return `<span data-progress-next="${esc(key)}">${esc(item?.next || nextSteps[key][0])}</span><details class="convergence-detail"><summary>推进依据</summary><div class="convergence-detail-body">${item ? modelSource() : ''}${nextSteps[key]?.[1] || ''}<p class="sub">仅安排核对动作，不代填业务答案；先核已有资料，真正未明的部分再确认。</p></div></details>`;
    };
    const placeholderRow = (key, title, status, references, note) => `<tr data-knowledge-placeholder="${esc(key)}"><td><strong class="convergence-flow-name">${esc(title)}</strong><small class="knowledge-origin">待建立完整流程 · 未建立独立FLOW</small><details class="convergence-detail"><summary>已有资料引用</summary><div class="convergence-detail-body">${references}</div></details></td><td><strong class="convergence-state">${esc(status)}</strong></td><td>${esc(note)}</td><td>${nextStep(key)}</td></tr>`;
    const directoryTable = (items, label) => `<div class="convergence-table-scroll" role="region" aria-label="${esc(label)}" tabindex="0"><table class="knowledge-directory-table"><thead><tr><th scope="col">目录项</th><th scope="col">已有资料引用</th></tr></thead><tbody>${items.map(([title, references]) => `<tr><td>${esc(title)}</td><td>${references}</td></tr>`).join('')}</tbody></table></div>`;
    const group = (id, title, note, body, open = true) => `<details class="knowledge-map-group${['objects', 'roles'].includes(id) ? ' knowledge-support' : ''}" data-knowledge-group="${esc(id)}"${open ? ' open' : ''}><summary><strong>${esc(title)}</strong><small>${esc(note)}</small></summary><div class="knowledge-map-group-body">${body}</div></details>`;

    // User-approved 2026-10-24: one knowledge skeleton for subsequent Hub page reviews.
    // Mount only inside 01 current-progress / convergence-business, as authorized this round.
    // Left-navigation 02 / overview() is independent and unchanged. No business approval changes.
    // 01 layout internally frozen V1 after this round's verification; future work follows business facts.
    const commonDirectories = [
      ['CALL受理与分流', `${link('node', 'MAIN-01', '客户需求')}${link('node', 'MAIN-02', '受理原节点')}${sourceRef('SOURCE-029')}`],
      ['报价、修订及客户接受', `${link('node', 'P-02', '报价版本原节点')}${link('node', 'MAIN-04', '客户接受原节点')}${sourceRef('SOURCE-029')}`],
      ['中单确认与履约衔接', `${link('node', 'MAIN-05', '中单原节点')}${link('node', 'MAIN-06', '类型分流原节点')}`],
      ['MR材料申请及供料交接', link('flow', 'FLOW-MR', '原07完整记录')],
      ['排期、派工与接单', `${link('node', 'P-06', '维修派工原节点')}${link('node', 'M-04', '保养排期原节点')}`],
      ['现场服务记录与客户签认', `${link('node', 'MAIN-07', '现场服务原节点')}${link('node', 'MAIN-08', '现场单据原节点')}`],
      ['服务结果核对与业务完工确认', `${link('node', 'P-09', '维修完工原节点')}${link('node', 'M-07', '保养完成原节点')}`],
      ['财务资料核对与补件', `${link('node', 'FIN-01', '资料核对原节点')}${link('node', 'FIN-02', '补件／例外原节点')}${link('flow', 'FLOW-FINANCE', '原08完整记录')}`],
      ['开票及例外处理', `${link('node', 'FIN-03', '开票原节点')}${link('node', 'FIN-02', '例外原节点')}${link('flow', 'FLOW-FINANCE', '原08完整记录')}`],
      ['收款登记与对账', `${link('node', 'FIN-04', '收款对账原节点')}${link('flow', 'FLOW-FINANCE', '原08完整记录')}`],
    ];
    const objectDirectories = [
      ['客户', sourceRef('SOURCE-014')], ['合同', sourceRef('SOURCE-014')],
      ['CALL', `${link('node', 'MAIN-01', '原客户需求记录')}${sourceRef('SOURCE-029')}`],
      ['报价单及修订版本', link('node', 'P-02', '报价原记录')],
      ['标书记录', link('flow', 'FLOW-TENDER', '原06完整记录')],
      ['MR', link('flow', 'FLOW-MR', '原07完整记录')],
      ['保养计划及每期服务记录', `${link('node', 'M-03', '计划原记录')}${link('node', 'M-06', '本期服务原记录')}`],
      ['SR', `${link('node', 'MAIN-08', '单据原记录')}${sourceRef('SOURCE-022')}`],
      ['CP', `${link('node', 'P-08', '完工纸原记录')}${sourceRef('SOURCE-022')}`],
      ['附件及签署资料', `${link('node', 'MAIN-08', '单据原记录')}${sourceRef('SOURCE-014')}`],
      ['发票', link('node', 'FIN-03', '发票原记录')],
      ['收款记录', link('node', 'FIN-04', '收款原记录')],
      ['PO', `${link('node', 'FIN-01', '资料原记录')}${sourceRef('SOURCE-014')}${sourceRef('SOURCE-004')}`],
    ];
    const modelItemRow = item => {
      if (item.flowId) return flowRow(item.flowId, item.title, '', item);
      const origins = {
        mp: `${refs('decision', ['CONFIRMED-011', 'CONFIRMED-013'])}${link('flow', 'FLOW-M', '引用M履约')}${link('flow', 'FLOW-P', '引用P履约')}`,
        call: `${sourceRef('SOURCE-005')}${sourceRef('SOURCE-029')}${link('node', 'MAIN-02', '原受理记录')}`,
        'direct-quote': sourceRef('SOURCE-029'), 'invited-quote': sourceRef('SOURCE-014'),
        'po-direct': sourceRef('SOURCE-004'),
        'p-engineering': `${sourceRef('SOURCE-004')}${refs('decision', ['CONFIRMED-001'])}`,
      };
      const relationOnly = ['mp', 'call', 'direct-quote', 'invited-quote', 'po-direct'].includes(item.key);
      return `<tr data-business-item="${esc(item.key)}"><td><strong class="convergence-flow-name">${esc(item.title)}</strong><small>${evidenceTag('用户已确认归属')} ${esc(item.known)}</small><small class="knowledge-origin">${relationOnly ? '来源／组合关系引用 · 不新建独立FLOW' : '具体履约待梳理 · 无独立完整FLOW'}</small><details class="convergence-detail"><summary>已有资料与确认依据</summary><div class="convergence-detail-body">${modelSource()}<p>${esc(item.confirmationIds.join('、'))}</p>${origins[item.key] || ''}</div></details></td>
        <td><strong class="convergence-state">${item.key === 'po-direct' ? '待核实' : '梳理中'}</strong><small>分类已明确；具体规则未定稿</small></td><td>${esc(item.pending)}</td><td>${nextStep(item.key)}</td></tr>`;
    };
    // User-selected work order, not a new taxonomy or a rewrite of recorded task/business states.
    const progressBusiness = () => {
      if (!businessModel) return '<p class="knowledge-map-note">业务模型尚未投影，请先核对知识源。</p>';
      const item = key => businessModel.items.find(i => i.key === key);
      const priority = item('p-quote');
      const repairTask = w.tasks.find(t => t.id === 'TASK-040');
      const quoteTask = w.tasks.find(t => t.id === 'TASK-052')?.subtasks?.find(t => t.id === 'TASK-052/01');
      const processing = repairTask?.status === '进行中' || quoteTask?.status === '进行中';
      const detail = (i, title = '查看已有进展、问题与依据') => `<details class="progress-item-detail"><summary>${esc(title)}</summary>${flowTable(modelItemRow(i), i.title)}</details>`;
      const later = [['p-instant', 'P｜即时维修'], ['p-cm', 'P｜CM紧急维修'], ['m-contract', 'M｜合同周期保养'], ['mp', 'M+P']];
      const sourceNames = {call:'CALL', 'direct-quote':'自主询价', 'invited-quote':'邀请报价', tender:'Tender', 'po-direct':'PO直单待核'};
      return `<div class="progress-business-body">
        <section class="progress-current" aria-labelledby="progress-current-title"><h3 id="progress-current-title">当前优先</h3>
          <div class="progress-current-title"><strong>P｜${esc(priority.title)}</strong><span class="convergence-phase-state" title="按既有维修整链／报价核对任务记录展示">${processing ? '当前处理中' : '进度待核实'}</span></div>
          <p><strong>阻塞：</strong>${esc(priority.pending)}。</p>
          <p><strong>下一步：</strong>梳理完整真实业务链。</p>
          ${detail(priority)}
        </section>
        <section class="progress-later" aria-labelledby="progress-later-title"><h3 id="progress-later-title">后续业务</h3>
          <ul>${later.map(([key, title]) => `<li><details class="progress-item-detail"><summary>${esc(title)}</summary>${flowTable(modelItemRow(item(key)), title)}</details></li>`).join('')}</ul>
        </section>
        <section class="progress-relationship" aria-labelledby="progress-relationship-title"><h3 id="progress-relationship-title">业务关系</h3><strong>M→P</strong>
          <p>现场直接维修 → ${link('flow', 'FLOW-INSTANT', '即时维修')}</p><p>需要报价 → ${link('flow', 'FLOW-P', '普通报价维修')}</p>
          ${detail(item('m-to-p'), '查看转换记录与待确认项')}
        </section>
        <section class="progress-sources" aria-labelledby="progress-sources-title"><h3 id="progress-sources-title">业务来源</h3>
          <p>${Object.entries(sourceNames).map(([key, title]) => `<span data-progress-source="${esc(key)}">${esc(title)}</span>`).join('<span aria-hidden="true">｜</span>')}</p>
          <details class="progress-item-detail"><summary>查看来源说明与待核事项</summary>${flowTable(businessModel.items.filter(i => i.group === '业务来源／取得方式').map(modelItemRow).join(''), '业务来源说明')}</details>
        </section>
      </div>`;
    };
    const entryLinks = `<div class="convergence-links"><a class="btn btn-secondary" href="../prototype/index.html">当前原型</a><a class="btn btn-secondary" href="${encodeURI('../' + w.clientExport.path)}">客户推进表 · ${esc(w.clientExport.asOf)}快照</a><button class="btn btn-secondary" data-view="questions">待确认问题</button></div>`;
    const changeAndTaskHistory = `<details class="work-details task-history"><summary>内部执行与历史记录</summary>${entryLinks}${panel('本轮变化', `<div class="change-grid">${w.changes.map(c => `<article><h3>${esc(c.area)}</h3><p>${esc(c.summary)}</p></article>`).join('')}</div>`)}${panel('原任务与历史记录', `<div class="task-list">${w.tasks.slice().reverse().map(t => `<button data-kind="work-task" data-id="${esc(t.id)}"><span>${esc(t.title)}</span><small>${esc(t.id)} · ${esc(t.status)}</small></button>`).join('')}</div>`, '保留原编号和对应版本的结果；任务拆分不新增业务批准，历史检查不代表当前整链已通过。')}</details>`;
    if (showOverview) return `<div class="convergence-view progress-overview-detail"><h2>00 真实业务总流程</h2>${mainOverview(maps.flows.get('FLOW-MAIN'), activeQuestions.filter(q => q.flowIds?.includes('FLOW-MAIN') && pending(q)))}</div>`;
    // Map existing records to the four homepage states; prototype checks do not start production testing/UAT.
    const homepageStatus = status => ['进行中', '阻塞', '已完成'].includes(status) ? status : '未开始';
    const laterStatus = id => homepageStatus(w.tasks.find(t => t.id === id)?.status);
    const stages = [
      { title: '需求事实梳理', status: homepageStatus(phases[0].status), target: 'data-view="evidence"' },
      { title: '业务流程确认', status: homepageStatus(phases[1].status), target: 'data-kind="current-business-overview"', current: true },
      { title: '系统需求确认', status: homepageStatus(phases[2].status), target: 'data-view="requirements"' },
      { title: '原型确认', status: homepageStatus(phases[3].status), target: 'data-view="design" data-sub="Prototype"' },
      { title: '开发', status: laterStatus('TASK-021') },
      { title: '测试 / UAT', status: laterStatus('TASK-023') },
      { title: '上线', status: laterStatus('TASK-025') },
    ];
    const matrix = [
      {
        mod: '客户与合同', sub: '客户档案、合约识别与区域关联',
        flow: ['已明确', 'ok', 'data-view="flows" data-sub="业务全景图"'],
        prd: ['已内审', 'ok', 'data-kind="requirements-v1-current" data-id="03"'],
        proto: ['已有页面', 'ok', 'href="../prototype/index.html"'],
        qa: ['v1.2 待审', 'warn', 'href="qa.html#v12-PAGE-018"'],
        client: ['待确认 (v1.0)', 'warn', 'data-view="questions"'],
      },
      {
        mod: '来电受理（CALL）', sub: '客服建单、选主管与分流',
        flow: ['进行中', 'warn', 'data-view="flows" data-sub="各业务流程" data-flow="FLOW-MAIN"'],
        prd: ['已内审', 'ok', 'data-kind="requirements-v1-current" data-id="04"'],
        proto: ['已有页面', 'ok', 'href="../prototype/index.html"'],
        qa: ['v1.2 待审', 'warn', 'href="qa.html#v12-PAGE-003"'],
        client: ['待确认 (关闭/权限)', 'warn', 'data-view="questions"'],
      },
      {
        mod: '报价、版本与中单', sub: '公共池接手、多版本沟通、按接受版中单、Net Price',
        flow: ['已明确', 'ok', 'data-view="flows" data-sub="各业务流程" data-flow="FLOW-P"'],
        prd: ['已内审+对齐', 'ok', 'data-kind="requirements-v1-current" data-id="05"'],
        proto: ['已同步正式版', 'ok', 'href="../prototype/index.html"'],
        qa: ['双向复测通过', 'ok', 'href="qa.html#v12-PAGE-007"'],
        client: ['待确认 (v1.0)', 'warn', 'data-view="questions"'],
      },
      {
        mod: '备货与仓库通（MR/PO）', sub: '中单生成 MR、采购确认分批到货通知主管',
        flow: ['内部已定口径', 'warn', 'data-view="flows" data-sub="各业务流程" data-flow="FLOW-MR"'],
        prd: ['已内审+对齐', 'ok', 'data-kind="requirements-v1-current" data-id="09"'],
        proto: ['已加到货通知', 'warn', 'href="../prototype/index.html"'],
        qa: ['2 项接口受阻', 'warn', 'href="qa.html#v12-PAGE-009"'],
        client: ['待客签 (C-04)', 'warn', 'data-view="questions"'],
      },
      {
        mod: '派工与普通维修完工', sub: '主管分阶段派工、师傅提交 CP/SR 即算完工',
        flow: ['统一提交即完工', 'ok', 'data-view="flows" data-sub="各业务流程" data-flow="FLOW-P"'],
        prd: ['已内审+对齐', 'ok', 'data-kind="requirements-v1-current" data-id="06"'],
        proto: ['两端已统一', 'ok', 'href="../prototype/index.html"'],
        qa: ['待同源整链验', 'warn', 'href="qa.html#v12-PAGE-005"'],
        client: ['待客签 (C-08)', 'warn', 'data-view="questions"'],
      },
      {
        mod: '保养、即时维修与组合', sub: '周期保养 M、先修后补报价、M+P 双支',
        flow: ['梳理中', 'warn', 'data-view="flows" data-sub="各业务流程" data-flow="FLOW-M"'],
        prd: ['已内审', 'ok', 'data-kind="requirements-v1-current" data-id="07"'],
        proto: ['未整链复测', 'muted', 'href="../prototype/index.html"'],
        qa: ['未复测', 'muted', 'href="qa.html#v12-PAGE-006"'],
        client: ['待确认 (首期/收款)', 'warn', 'data-view="questions"'],
      },
      {
        mod: '财务开票与收款', sub: '完工接件、分拆发票、发票编辑、收款对账',
        flow: ['口径已定', 'ok', 'data-view="flows" data-sub="各业务流程" data-flow="FLOW-FINANCE"'],
        prd: ['已内审+对齐', 'ok', 'data-kind="requirements-v1-current" data-id="10"'],
        proto: ['已含分拆发票', 'ok', 'href="../prototype/index.html"'],
        qa: ['未整链验', 'muted', 'href="qa.html#v12-PAGE-010"'],
        client: ['待确认 (款项分配)', 'warn', 'data-view="questions"'],
      },
      {
        mod: '标书、紧急维修与通用规则', sub: 'Tender、CM（一期完整做）、编号、附件、验收标准',
        flow: ['梳理中', 'warn', 'data-view="flows" data-sub="各业务流程" data-flow="FLOW-TENDER"'],
        prd: ['已内审 (04-12)', 'ok', 'data-kind="requirements-v1-current" data-id="12"'],
        proto: ['部分页面', 'muted', 'href="../prototype/index.html"'],
        qa: ['v1.2 待审', 'muted', 'href="qa.html#v12-PAGE-008"'],
        client: ['待发客户确认', 'warn', 'data-view="questions"'],
      },
    ];
    const cellBtn = ([label, tone, attr]) => attr.startsWith('href=')
      ? `<a class="mx-pill tone-${tone}" ${attr} target="${attr.includes('prototype') ? '_blank' : '_self'}" rel="noopener">${esc(label)}</a>`
      : `<button class="mx-pill tone-${tone}" ${attr}>${esc(label)}</button>`;
    const bigTasks = [
      {
        id: 'BT-1', num: '大任务一', title: '锁定一期范围与客户评审表', status: '待客户签批', tone: 'confirmed',
        brief: '内部工作已全部收口（04-12 已内审、发客户一页纸与客户表 v1.0 已备齐），等待发香港客户正式签批。',
        doneWhen: 'PRD 通用规则审完、一期必做／延后边界清楚，并获得客户对一期范围与 v1.0 的正式确认。',
        steps: [
          ['已完成', 'ok', '定口对外客户简易表 requirement-confirm/v1.0（＝内部 v3.4，覆盖 16 模块表单）'],
          ['已完成', 'ok', '2026-11-30 通过 PRD 最后一块通用规则（04-12）内部页面人工评审'],
          ['已完成', 'ok', '定口一期范围建议（紧急维修／标书／统计报表一期完整做；借用／自动推送放二期）并生成发客户一页纸'],
          ['待客户', 'warn', '带客户表 v1.0 与一页纸范围建议给香港客户正式签批（收回 9 题核心规则）'],
        ],
        reviewChecklist: [
          '核对对外客户表 v1.0 是否不含内部进度栏、且覆盖全部 16 个模块表单。',
          '核对发客户一页纸里列出的「一期必做 / 放二期 / 首批 9 题」是否符合你的对外口径。',
        ],
        walkthrough: [
          '打开下方「客户表 v1.0」和「一页纸范围建议」各扫一眼目录与首批 9 题。',
          '确认无误后直接发给香港客户，重点收回：标书交接与无报价申料（C-02/C-15）、紧急撞期规则（C-05）、即时维修后补报价（C-06）、整期保养结束口径（C-10）、组合单结案与分账（C-14）。',
        ],
        evidenceNote: '文件已入库（基线 8d45060）：requirement-confirm/EC工單系統客戶需求確認與進度表v1.0.xlsx、outputs/2026-11-30-phase1-scope-client-brief/EC工單系統_一期範圍建議與首批待確認事項.md。',
        links: [
          '<button class="btn" data-kind="requirements-v1-current" data-id="12">查看 04-12 通用规则 →</button>',
          '<button class="btn" data-view="questions">查看 16 项待确认问题 →</button>',
          `<a class="btn" href="${encodeURI('../' + w.clientExport.path)}" target="_blank" rel="noopener">打开客户表 v1.0 ↗</a>`,
        ],
      },
      {
        id: 'BT-2', num: '大任务二', title: '走通普通报价维修（P）整条链', status: '已同步正式版·待核对', tone: 'confirmed',
        brief: '2026-12-01 Codex 已在正式原型修完 6 处断点（含你刚抓到的新建报价总价汇总＋财务首页卡片金额一致），独立浏览器全绿 0 报错，已同步正式原型（264a187）。',
        doneWhen: '用同一张普通报价维修单从建 CALL、报价中单、备货到货、派工、手机完工到财务待开票全链跑通，你复核同步正式版，并最终通过客户验收。',
        steps: [
          ['正式已同步', 'ok', '报价按接受版本中单、仅接手人可中单、分批到货通知主管、两端提交即完工、同事 64e4671 已同步正式版（8d45060）'],
          ['正式已同步', 'ok', '【本轮补修】新建报价弹窗填单价/数量/折扣、删行或选参考报价时，自动汇总「總價」与「報價總金額」（不再停在 0.00）'],
          ['正式已同步', 'ok', '报价跨区可见＋编辑报价实时算总价；选旧版 R1 中单后，报价/采购/手机端/财务首页卡片/财务待开票全部统一显示成交版金额'],
          ['正式已同步', 'ok', '手机端一键示例照片自动补齐 Before/After/CP 正本，填 CP 编号不再双前缀，提交后立刻变「已完成」并消除财务缺完工单/完工相提示'],
          ['待你复核', 'warn', '已同步正式原型（264a187），请按下方 4 步在正式原型核对并在首页打勾（客户正式验收 UAT-03 仍待香港客户现场签收）'],
        ],
        reviewChecklist: [
          '新建报价：填单价 150、数量 2 → 确认「報價總金額」立刻变成 300.00；填折扣 10 → 变成 270.00。',
          '编辑报价与跨区：3 区報價王能打开 2 区报价单并改数量自动算总价；非接手人不能点中单。',
          '手机端 PC 联调：点一次示例照片补齐 3 类照片；填 CP 编号提交后立刻变「已完成」且没有 CP-CP- 重复前缀。',
          '财务两端一致：财务「首頁 → 待開票工作清單」与「會計管理 → 待開票」金额完全一致，且完工后不再提示缺服務報告／完工相。',
        ],
        walkthrough: [
          '<strong>步骤 1（新建报价算总价）</strong>：打开 <a href="../prototype/index.html" target="_blank" rel="noopener">正式原型电脑端 ↗</a> → 右上角切「報價王」→ 进「報價管理」点「新增報價」→ 第 1 行单价填 150、数量填 2 → 看右下角「報價總金額」是否立刻变成 300.00；折扣填 10 → 看是否变 270.00。',
          '<strong>步骤 2（编辑与中单）</strong>：在「報價管理」随便打开一张「報價中」单据点「編輯」→ 改数量看总价自动算；保存后点「標記中單」确认中单。',
          '<strong>步骤 3（手机端完工）</strong>：打开 <a href="../prototype/mobile/index.html" target="_blank" rel="noopener">正式原型手机端 ↗</a> → 点右下角「我的」打开「PC 聯調」→ 进「任務」打开一张 P（工程）工单 → 点「加入示例照片（模擬）」看 Before/After/CP 正本是否齐备 → 填 CP 编号提交 → 确认立刻变「已完成」。',
          '<strong>步骤 4（财务核对）</strong>：切回正式原型电脑端 → 右上角切「陳會計（FIN）」→ 先看「首頁 → 待開票工作清單」金额，再进「會計管理 → 發票管理 → 待開票」核对同一张单金额一致、且已消除完工文件欠件提示。',
        ],
        evidenceNote: '独立浏览器复测 0 JS 报错（2026-12-01 11:38）：回归日志 .codex/verification/2026-12-01-task2-4fixes/batch2-regression.log ｜ 代码补丁 .codex/verification/2026-12-01-task2-4fixes/codex-diff.patch ｜ 已同步正式原型（264a187）。',
        links: [
          '<a class="btn" href="../prototype/index.html" target="_blank" rel="noopener">打开正式版电脑端 ↗</a>',
          '<a class="btn" href="../prototype/mobile/index.html" target="_blank" rel="noopener">打开正式版手机端 ↗</a>',
          '<button class="btn" data-view="flows" data-sub="各业务流程" data-flow="FLOW-P">查看普通维修流程 →</button>',
        ],
      },
      {
        id: 'BT-3', num: '大任务三', title: '走通保养（M）、即时维修与组合单', status: '已同步正式版·待核对', tone: 'confirmed',
        brief: '3 条链已全部在正式原型打通并通过独立浏览器复测（0 报错）：M 合约与计划联动、M+P 双支线独立推进、现场即时维修先修收款与后补归档均已跑通；仅剩客户细则待签批。',
        doneWhen: '同合同多次保养、现场先修后补报价、同合同 M+P 双支并行三条线各自独立推进、不串单、不重复收款。',
        steps: [
          ['正式已同步', 'ok', '周期保养（M）：手机联调识别 M+SR，提交 SR 后同步刷新保养计划期次与财务「保養合約」进度（如 1/2 期＋最新 SR）；保留 C-10 提示'],
          ['正式已同步', 'ok', 'M+P 组合单：PC 与手机端已拆成「M 保養支線（SR）」与「P 工程支線（CP）」独立提交互不覆盖，双线均交才显示「雙支線均已完工」；保留 C-14 提示'],
          ['正式已同步', 'ok', '现场即时维修：手机端支持「現場已收款（金额/方式）＋需後補報價」，PC 报价组可「確認後補歸檔」，财务收款对账显示「免重複收款」；保留 C-06/C-08 提示'],
          ['待你复核', 'warn', '已同步正式原型（264a187），请按下方步骤抽查并在首页打勾；对应业务细则（C-10 / C-06 / C-14）随客户表 v1.0 发香港客户签批'],
        ],
        reviewChecklist: [
          '周期保养：在正式原型手机端提交 SR 后，切回 PC 财务「保養合約」能看到期次进度（如 1/2 期）和最新 SR 编号。',
          'M+P 组合单：打开 WO-DEMO-FIN-MP-001，确认 M（SR）和 P（CP）两条支线分开显示且提交 SR 不覆盖已有 CP。',
          '现场即时维修：手机端勾选现场已收款＋需后补报价提交 → PC 报价管理确认后补归档 → 财务收款对账显示「現場已收款 · 免重複收款」。',
        ],
        walkthrough: [
          '<strong>保养（M）</strong>：在 <a href="../prototype/index.html" target="_blank" rel="noopener">正式原型电脑端 ↗</a> 切「陳會計」→ 进「會計管理 → 保養合約」打开合约详情看期次进度与最新 SR 联动。',
          '<strong>M+P 组合单</strong>：在 <a href="../prototype/mobile/index.html" target="_blank" rel="noopener">正式原型手机端 ↗</a> 开启「PC 聯調」→ 打开 WO-DEMO-FIN-MP-001 → 切换「保養支線（SR）」独立提交 SR，确认「工程支線（CP）」不被覆盖，顶栏变为「雙支線均已完工」。',
          '<strong>现场即时维修</strong>：在手机端打开一张待处理工单 → 填单时勾选「現場已收款（填金额/FPS）」＋「需後補報價」提交 → 回电脑端「報價管理」点「確認後補歸檔」→ 进「會計管理 → 收款記錄」确认标注「免重複收款」。',
        ],
        evidenceNote: '独立浏览器全链复测 PASS（0 JS 报错，2026-12-01 15:02）：回归日志 wave1-regression.log / wave2-regression.log ｜ 代码补丁 codex-diff.patch ｜ 已同步正式原型（264a187）。',
        links: [
          '<a class="btn" href="../prototype/index.html" target="_blank" rel="noopener">打开正式版电脑端 ↗</a>',
          '<a class="btn" href="../prototype/mobile/index.html" target="_blank" rel="noopener">打开正式版手机端 ↗</a>',
          '<button class="btn" data-view="flows" data-sub="各业务流程" data-flow="FLOW-M">查看周期保养流程 →</button>',
        ],
      },
      {
        id: 'BT-4', num: '大任务四', title: '收口财务、标书与例外场景', status: '已同步正式版·待核对', tone: 'confirmed',
        brief: '财务分拆收款、紧急维修（CM）独立闭环、标书回标＋中标防误点＋生成报价/无报价 MR 已全部在正式原型打通并复测 0 报错；仅剩客户细则待签批。',
        doneWhen: '一期范围内的财务例外、标书交接、紧急维修撞期与改料撤单规则清晰并完成测试。',
        steps: [
          ['已通过', 'ok', '财务分拆发票（12 期＋尾差）、缺件填理由独立开票、部分/全额收款登记均已走通'],
          ['正式已同步', 'ok', '紧急维修（CM）：新增独立「緊急維修（CM）」类型（自动切紧急）、分派中心 CM 徽章＋同师傅撞期提醒弹窗、手机端识别 CM 完工回写；保留 C-05 提示'],
          ['正式已同步', 'ok', '标书（Tender）：启用「回標」动作、「標記中標」二次确认弹窗、中标后一键「生成報價／查看關聯報價」与「無報價申料（MR）」；保留 C-02/C-15 提示'],
          ['待你复核', 'warn', '已同步正式原型（264a187），请按下方步骤抽查并在首页打勾；对应业务细则（C-02 / C-05 / C-13 / C-15）随客户表 v1.0 发香港客户签批'],
        ],
        reviewChecklist: [
          '紧急维修 CM：新建 CALL 选「緊急維修（CM）」自动变「緊急」，分派中心有 CM 徽章，派给同时间段已有任务的师傅会弹出撞期提醒。',
          '标书全链：待投标标书可点「回標」进已投标 → 点「標記中標」先弹防误点确认框 → 已中标详情可直接点「無報價申料（MR）」或「生成/查看關聯報價」。',
        ],
        walkthrough: [
          '<strong>紧急维修（CM）</strong>：在 <a href="../prototype/index.html" target="_blank" rel="noopener">正式原型电脑端 ↗</a> 进「CALL 管理 → 新增 CALL」选「緊急維修（CM）」看优先级自动变紧急 → 提交后进「分派中心」看 CM 徽章并测试同师傅撞期提醒。',
          '<strong>标书（Tender）</strong>：进「標書管理」对一条待投标标书（如 T-2026-001）点「回標」提交 → 再点「標記中標」看防误点弹窗并确认 → 打开已中标详情，点「無報價申料（MR）」提交 1 条物料验证闭环。',
        ],
        evidenceNote: '独立浏览器全链复测 PASS（0 JS 报错，2026-12-01 15:02）：T-2026-001 回标→中标→MR-TENDER-T-2026-001 全通；CM 独立建单→派工→手机完工全通。',
        links: [
          '<a class="btn" href="../prototype/index.html" target="_blank" rel="noopener">打开正式版电脑端 ↗</a>',
          '<button class="btn" data-view="flows" data-sub="各业务流程" data-flow="FLOW-FINANCE">查看财务交接流程 →</button>',
          '<button class="btn" data-kind="requirements-v1-current" data-id="10">查看财务 PRD →</button>',
        ],
      },
      {
        id: 'BT-5', num: '大任务五', title: '全量测试回归与定版', status: '待前置', tone: 'pending',
        brief: 'v1.2 复核版用例（40 页 / 302 条）已接入看板 QA 页；待前 4 个大任务客户拍板并补齐后，跑电脑端＋手机端全量回归并定版。',
        doneWhen: '关键缺陷清零，PRD、原型与 v1.2 用例基线正式冻结，通过开发准入评审。',
        steps: [
          ['已完成', 'ok', '已定口 v1.2 复核版（40 页 / 302 条）为唯一评审稿并接入 Hub QA 页'],
          ['待前置', 'muted', '完成 v1.2 用例逐页评审与冻结'],
          ['待前置', 'muted', '执行 PC ＋ 独立手机端全量回归测试并清零关键缺陷'],
          ['待前置', 'muted', '正式冻结一期 PRD 与原型基线'],
        ],
        links: [
          '<a class="btn" href="qa.html">打开 v1.4 测试用例→</a>',
        ],
      },
      {
        id: 'BT-6', num: '大任务六', title: '正式开发、试点与客户验收上线', status: '未开始', tone: 'archive',
        brief: '定版后再建开发计划与技术设计（SDD/TDD），对接真实钉钉／宜搭／仓库通并试点上线。',
        doneWhen: '真实环境跑通 7–10 工作日试点，问题闭环，客户正式签收并上线交付。',
        steps: [
          ['未开始', 'muted', '按定版范围编写技术架构（SDD）与详细设计（TDD），建立正式开发计划'],
          ['未开始', 'muted', '对接真实钉钉账号免登、角色权限、宜搭／仓库通真实接口'],
          ['未开始', 'muted', '导入 20–30 张真实样例工单，运行 7–10 工作日试点并闭环问题'],
          ['未开始', 'muted', '完成客户正式 UAT 签收与上线交付'],
        ],
        links: [],
      },
    ];
    const REVIEW_STORAGE_KEY = 'ec_hub_flow_review_v1';
    const PB_CHECK_KEY = 'ec_hub_playbook_checks_v1';
    const loadFlowReviews = () => { try { return JSON.parse(localStorage.getItem(REVIEW_STORAGE_KEY) || '{}'); } catch { return {}; } };
    const loadPbChecks = () => { try { return JSON.parse(localStorage.getItem(PB_CHECK_KEY) || '{}'); } catch { return {}; } };
    const reviews = loadFlowReviews();
    const pbChecks = loadPbChecks();
    const flowPlaybooks = {
      'FLOW-1-P': {
        id: 'FLOW-1-P', title: '1. 普通报价维修（P）｜端到端核对剧本', duration: '约 5 分钟',
        env: '电脑端 http://127.0.0.1:18863/ ＋ 手机端 http://127.0.0.1:18863/mobile/',
        accounts: '管理員（林主管）→ 報價王（3区）→ 採購/倉管 → 梁師傅 → 陳會計（FIN）',
        sample: '新建报价测试 ＋ 现有 P 工程单（如 WO-DEMO-FIN-P-001 或新建 CALL 转报价）',
        steps: [
          { role: '報價王（報價組）· 电脑端', action: '右上角切「報價王」→ 左侧进「報價管理」→ 点「新增報價」→ 第 1 行单价填 150、数量填 2；再在下方「折扣（%）」填 10。', expect: '填完单价与数量后，右下角「報價總金額」立刻变成 300.00；填折扣 10 后立刻变成 270.00（不会停在 0.00）。' },
          { role: '報價王（跨区＋修订）· 电脑端', action: '关闭新建弹窗 → 在「報價管理」点开一张非 3 区的「報價中」报价单点「編輯」→ 改数量保存 → 点「修訂報價」建新版本（如改高金额 900）保存。', expect: '3 区的「報價王」能直接查看并编辑其他区域报价单，改数量时总价实时自动重算，历史版本完整保留。' },
          { role: '報價王（选旧版中单＋权限）· 电脑端', action: '先切「報價李」打开同一张单确认不能代点中单 → 切回「報價王」点「標記中單」→ 选旧版（如 R1 / 200）作为成交版本，不上传确认文件直接点「確認中單」。', expect: '非接手人被拦截；接手人可不传文件直接中单，报价列表与详情立刻显示成交版金额（200 而非 900）。' },
          { role: '採購／主管（分批到货派工）· 电脑端', action: '切「管理員（林主管）」进「備貨管理 / 採購」→ 打开对应备货单 → 点「採購確認到貨並通知主管」→ 进「分派中心」安排第一阶段派工给师傅。', expect: '备货抽屉即时刷新到货状态并通知主管；主管无需等全部齐货即可先派第一阶段施工。' },
          { role: '師傅（手机端 PC 联调交 CP）· 手机端', action: '打开手机端 18863/mobile → 点右下角「我的」开启「PC 聯調」→ 进「任務」打开该 P 工程单（或 WO-DEMO-FIN-P-001）→ 点一次「加入示例照片（模擬）」→ 填 CP 编号 CP-20261201-001 点提交。', expect: '点一次示例照片自动补齐 Before / After / CP 正本；提交后状态立刻变「已完成」（无主管确认门禁），编号不重复拼成 CP-CP-。' },
          { role: '陳會計（FIN 财务核对）· 电脑端', action: '切回电脑端 18863 → 右上角切「陳會計（FIN）」→ 先看「首頁 → 待開票工作清單」金额，再进「會計管理 → 發票管理 → 待開票」查看同一张单。', expect: '财务首页卡片与待开票列表金额完全一致（均按成交版金额），且手机提交完工后不再报“缺服務報告／完工相”。' },
        ],
      },
      'FLOW-2-FIN': {
        id: 'FLOW-2-FIN', title: '2. 财务分拆开票与收款｜端到端核对剧本', duration: '约 3 分钟',
        env: '电脑端 http://127.0.0.1:18863/',
        accounts: '陳會計（FIN）',
        sample: '待开票列表任意已中单报价（如 PI-2026-0001 / QT-DEMO-FIN-P-001 HKD 12,800）',
        steps: [
          { role: '陳會計（FIN）· 电脑端', action: '右上角切「陳會計（FIN）」→ 进「會計管理 → 發票管理 → 待開票」→ 选中一张待开票单（如 PI-2026-0001）。', expect: '清晰显示报价成交金额、完工文件是否齐全（欠缺文件标红提示）。' },
          { role: '陳會計（分拆发票）· 电脑端', action: '点击「分拆發票」→ 输入拆分成 12 期（或 3 期）→ 检查各期金额与尾差分配 → 确认拆分。', expect: '自动按期拆分且尾差自动补齐，各期合计严格等于原成交总金额，无精度丢失。' },
          { role: '陳會計（缺件填理由开票）· 电脑端', action: '挑一张提示缺文件（如缺客戶確認文件）的待开票单 → 点「開具發票」→ 不填理由先点提交，再填例外理由后点提交。', expect: '不填理由被拦截；填写理由后可独立开票并留存理由记录，业务完工与开票状态互不锁死。' },
          { role: '陳會計（部分＋全额收款）· 电脑端', action: '切到「已開具」发票列表 → 打开刚开的发票点「登記收款」→ 先登记一半金额（部分收款），确认状态后，再登记剩余尾款。', expect: '支持部分收款并准确计算剩余应收余额；收齐尾款后状态才变为「已收款」，其他未收款分期发票不受影响。' },
        ],
      },
      'FLOW-3-M': {
        id: 'FLOW-3-M', title: '3. 周期保养（M）｜端到端核对剧本', duration: '约 4 分钟',
        env: '电脑端 http://127.0.0.1:18863/ ＋ 手机端 http://127.0.0.1:18863/mobile/',
        accounts: '管理員（林主管）→ 周師傅／陳大文 → 陳會計（FIN）',
        sample: '样例保养单 WO-20260615-004（或新建 M 计划绑定保养合约 4M123458）',
        steps: [
          { role: '管理員（林主管）· 电脑端', action: '进「CALL管理 → 新增CALL」选客户「九龍國際廣場」、類型选「M 保養」提交 → 进「分派中心」为该单安排 2 期周期保养排期并派给师傅（如陳大文）。', expect: '自动生成 2 期独立保养任务（M-01 / M-02），不混成单次工单。' },
          { role: '陳會計（查看合约）· 电脑端', action: '切「陳會計（FIN）」→ 进「會計管理 → 保養合約」→ 打开对应合约（如 4M123458）详情。', expect: '抽屉内显示「保養計劃進度」区块，并保留「整期結束口徑待客戶確認 C-10」提示。' },
          { role: '師傅（手机端识别 M+SR）· 手机端', action: '打开手机端 18863/mobile 开启「PC 聯調」→ 进「任務」找到保养单（如 WO-20260615-004 或刚派的第 1 期保养单）。', expect: '卡片徽章正确显示「M（保養）」，点进去填写的表单是「SR（服務報告）」，不再错归类成 P + CP。' },
          { role: '師傅（提交 SR 即完工）· 手机端', action: '打开第 1 期保养单 → 确认接单 → 填写 SR 编号（如 SR-778899）、勾选项目与签名 → 点击提交。', expect: '提交后本期保养立刻变「已完成」（无主管确认门禁），第 2 期保持待排期不被误关。' },
          { role: '陳會計（复核合约进度联动）· 电脑端', action: '刷新电脑端 18863 → 切「陳會計（FIN）」→ 进「會計管理 → 保養合約」再次打开该合约详情。', expect: '期次进度即时更新为「已完成 1 / 共 2 期」，并显示最新 SR 编号（SR-778899），合约仍保持生效中（不提前强制结案）。' },
        ],
      },
      'FLOW-4-CM': {
        id: 'FLOW-4-CM', title: '4. 紧急维修（CM）｜端到端核对剧本', duration: '约 4 分钟',
        env: '电脑端 http://127.0.0.1:18863/ ＋ 手机端 http://127.0.0.1:18863/mobile/',
        accounts: '管理員（林主管）→ 吳師傅／黃師傅',
        sample: '新建 1 条「緊急維修（CM）」CALL 单',
        steps: [
          { role: '管理員／CS · 电脑端', action: '进「CALL管理 → 新增CALL」→ 选客户「港島商業中心」→ 在「Call類型」下拉选「緊急維修（CM）」。', expect: '选中「緊急維修（CM）」后，下方「優先級」自动从「普通」切换为「緊急」。' },
          { role: '主管 · 电脑端', action: '提交该 CM 单 → 进「分派中心」查看刚生成的任务行。', expect: '列表中醒目显示红色「CM」徽章且优先级为「緊急」，清晰区别于普通 P 单和 M 保养单。' },
          { role: '主管（撞期提醒测试）· 电脑端', action: '查看某位师傅（如黃師傅）已有排期的日期与时间 → 打开分派弹窗选同一位师傅、同一天同一时间 → 点击提交。', expect: '系统拦截并弹出「師傅排程衝突」弹窗，列出冲突工单号与时间，提供「返回調整」和「仍確認派工」两按钮（并提示强抢规则待客户 C-05）。' },
          { role: '主管（返回调整＋正常派工）· 电脑端', action: '先点「返回調整」确认没有误派工 → 再点「仍確認派工」（或改选吳師傅）完成派工。', expect: '点返回不写入；点确认后仅派发新 CM 单，师傅原有旧排期任务完整保留不被自动删除。' },
          { role: '師傅（手机端 CM 完工回写）· 手机端', action: '打开手机端 18863/mobile 开启「PC 聯調」→ 切对应师傅打开该 CM 工单 → 填写现场记录并提交。', expect: '手机端显示「CM（緊急維修）」徽章；提交后立刻变「已完成」并同步回写 PC 工单状态。' },
        ],
      },
      'FLOW-5-TENDER': {
        id: 'FLOW-5-TENDER', title: '5. 标书管理（Tender）｜端到端核对剧本', duration: '约 4 分钟',
        env: '电脑端 http://127.0.0.1:18863/',
        accounts: '管理員（林主管）或標書組（TENDER）',
        sample: '待投标标书 T-2026-001 或 T-2026-005',
        steps: [
          { role: '管理員／標書組 · 电脑端', action: '左侧进「標書管理」→ 切到「待投標」页签 → 找到 T-2026-001，点击「回標」按钮。', expect: '弹出系统风格回标弹窗（可填回标日期、回标金额、回执编号与备注）。' },
          { role: '管理員／標書組（正式回标）· 电脑端', action: '填回标日期 2026-12-01、回标金额 820000、回执编号 RCPT-2026-001 → 点击提交。', expect: '提示「已記錄回標，標書狀態為已投標」，标书自动移入「已投標」页签并保留回标金额与回执。' },
          { role: '管理員／標書組（防误点中标）· 电脑端', action: '在「已投標」打开 T-2026-001 详情 → 点「標記中標」→ 查看弹窗提示后先点「取消」。', expect: '弹窗清楚标明标书编号、项目名称、是否已过截标日期、是否已关联报价；点「取消」状态保持不变，防误操作生效。' },
          { role: '管理員／標書組（确认中标＋转报价）· 电脑端', action: '再次点「標記中標」→ 点「確認標記中標」→ 在「已中標」页签重新打开该标书详情看底部按钮。', expect: '状态变为「已中標」；详情底部同时提供「生成報價／查看關聯報價」与「無報價申料（MR）」两个下游入口，不再断头。' },
          { role: '管理員／標書組（无报价申料 MR）· 电脑端', action: '点「無報價申料（MR）」→ 填 1 条物料名称与数量（如控制器 2 件）提交 → 进采购/物料申请列表核对。', expect: '弹窗提示「細則待客戶 C-02 確認」；提交后生成 MR-TENDER-T-2026-001，采购侧可直接看到来源标书、物料与数量。' },
        ],
      },
      'FLOW-6-MP': {
        id: 'FLOW-6-MP', title: '6. M+P 组合单｜端到端核对剧本', duration: '约 4 分钟',
        env: '电脑端 http://127.0.0.1:18863/ ＋ 手机端 http://127.0.0.1:18863/mobile/',
        accounts: '管理員（林主管）→ 梁師傅（2區）',
        sample: '现成组合单 WO-DEMO-FIN-MP-001（維多利亞酒店，M+P 组合）',
        steps: [
          { role: '管理員（林主管）· 电脑端', action: '进「分派中心 → 全部」找到「維多利亞酒店」的 M+P 组合单 WO-DEMO-FIN-MP-001，打开详情抽屉。', expect: '详情页清晰拆成两条独立支线：「M 保養支線（SR）」（待確認）和「P 工程支線（CP）」（已完成 CP-DEMO-MP-001），并保留「組合單整單結案與款項分配待客戶確認 C-14」提示。' },
          { role: '梁師傅（手机端双支线视图）· 手机端', action: '打开手机端 18863/mobile 开启「PC 聯調」→ 切「梁師傅（2區）」→ 打开 WO-DEMO-FIN-MP-001。', expect: '手机端清楚区分「保養支線（SR）」和「工程支線（CP）」两个独立区块/标签，不再把 SR 和 CP 混在一张单里。' },
          { role: '梁師傅（独立提交 SR）· 手机端', action: '在 WO-DEMO-FIN-MP-001 中进入「保養支線（SR）」→ 确认接单 → 填写 SR 编号（如 SR-880123）与现场内容 → 点击提交。', expect: '提交后仅更新 M 保养支线为「已完成（SR-880123）」，原有的 P 工程支线（CP-DEMO-MP-001）完整保留不被覆盖；因两条支线均已交齐，顶栏变「雙支線均已完工」。' },
          { role: '管理員（PC 端回写复核）· 电脑端', action: '刷新电脑端 18863 → 再次打开 WO-DEMO-FIN-MP-001 详情。', expect: 'PC 端同步显示 M 支线（SR-880123 已完成）和 P 支线（CP-DEMO-MP-001 已完成）双线各自独立记录，状态完全一致。' },
        ],
      },
      'FLOW-7-INSTANT': {
        id: 'FLOW-7-INSTANT', title: '7. 现场即时维修｜端到端核对剧本', duration: '约 4 分钟',
        env: '手机端 http://127.0.0.1:18863/mobile/ ＋ 电脑端 http://127.0.0.1:18863/',
        accounts: '梁師傅（2區）→ 報價王（報價組）→ 陳會計（FIN）',
        sample: '现成待处理工单 WO-20260613-010（灣仔商業大廈）',
        steps: [
          { role: '梁師傅（手机端登记现场收款）· 手机端', action: '打开手机端 18863/mobile 开启「PC 聯調」→ 切「梁師傅（2區）」→ 打开 WO-20260613-010 → 进「填寫 CP 現場記錄」→ 找到「現場即時維修（先修後補）」区块。', expect: '清晰看到「現場已收款」（金额＋收款方式）和「需後補報價」选项，以及「先修後補細則待客戶確認 C-06／C-08」提示。' },
          { role: '梁師傅（提交现场完工＋后补）· 手机端', action: '勾选「現場已收款」（填 4950、选 FPS）并勾选「需後補報價」→ 添加 1 行维修明细、补示例照片与签名 → 点击提交。', expect: '工单立刻变「已完成」并记录现场收款 4,950；系统后台自动向 PC 报价管理生成一条「現場先修後補」待办报价单（Q-INSTANT-WO-20260613-010）。' },
          { role: '報價王（确认后补归档）· 电脑端', action: '切回电脑端 18863 → 切「報價王」进「報價管理」→ 找到带「後補」标记的 Q-INSTANT-WO-20260613-010 打开详情 → 点「確認後補歸檔（免重走中單／免重複收款）」。', expect: '详情明确展示「現場已收款（HKD 4,950.00）· 免重複收款」；确认后状态变「已後補歸檔」，不会触发普通中单派工或重复建 MR。' },
          { role: '陳會計（财务免重复收款对账）· 电脑端', action: '切「陳會計（FIN）」→ 进「會計管理 → 收款記錄」查看「現場收款對帳」列表。', expect: '清晰列出 WO-20260613-010｜灣仔商業大廈｜「現場已收款（HKD 4,950.00）· 免重複收款」｜FPS｜「已後補歸檔」，不会要求再次开票收款。' },
        ],
      },
    };
    window.__HUB_PLAYBOOKS = flowPlaybooks;
    const flowHealthRows = [
      {
        id: 'FLOW-1-P', name: '1. 普通报价维修（P）', task: 'BT-2', status: '已同步正式版·待你核对', tone: 'warn',
        fixed: '新建/编辑报价自动算总价、跨区报价、选旧版中单、采购分批到货、手机 CP 即完工、财务首页与待开票金额一致（9 项全绿）',
        gap: '无流程阻塞（客户正式签收 UAT-03 待现场验收）',
      },
      {
        id: 'FLOW-2-FIN', name: '2. 财务分拆开票与收款', task: 'BT-4', status: '已同步正式版·待你核对', tone: 'warn',
        fixed: '12 期分拆发票＋尾差、缺件填理由独立开票、部分/全额收款登记、首页与列表成交金额统一',
        gap: '无流程阻塞',
      },
      {
        id: 'FLOW-3-M', name: '3. 周期保养（M）', task: 'BT-3', status: '已同步正式版·待你核对', tone: 'warn',
        fixed: '手机联调识别 M+SR；手机提交 SR 后同步更新保养计划期次与财务「保養合約」进度（如 1/2 期＋最新 SR）',
        gap: '无流程阻塞（整期结束口径待香港客户确认 C-10）',
      },
      {
        id: 'FLOW-4-CM', name: '4. 紧急维修（CM）', task: 'BT-4', status: '已同步正式版·待你核对', tone: 'warn',
        fixed: '独立「緊急維修（CM）」类型（自动紧急）、分派中心 CM 徽章＋同师傅撞期提醒弹窗、手机端 CM 完工回写全通',
        gap: '无流程阻塞（撞期强抢细则待香港客户确认 C-05）',
      },
      {
        id: 'FLOW-5-TENDER', name: '5. 标书管理（Tender）', task: 'BT-4', status: '已同步正式版·待你核对', tone: 'warn',
        fixed: '「回標」动作、「標記中標」防误点确认弹窗、中标后一键「生成/查看關聯報價」与「無報價申料（MR）」全通',
        gap: '无流程阻塞（回标与无报价申料细则待香港客户确认 C-02/C-15）',
      },
      {
        id: 'FLOW-6-MP', name: '6. M+P 组合单', task: 'BT-3', status: '已同步正式版·待你核对', tone: 'warn',
        fixed: 'PC 与手机端拆出「M 保養支線（SR）」与「P 工程支線（CP）」独立提交互不覆盖，双线均交才显示「雙支線均已完工」',
        gap: '无流程阻塞（组合单整单结案与分账待香港客户确认 C-14）',
      },
      {
        id: 'FLOW-7-INSTANT', name: '7. 现场即时维修', task: 'BT-3', status: '已同步正式版·待你核对', tone: 'warn',
        fixed: '手机端「現場已收款（金额/方式）＋需後補報價」→ PC 报价组「確認後補歸檔」→ 财务对账标示「免重複收款」全通',
        gap: '无流程阻塞（先修后补细则待香港客户确认 C-06/C-08）',
      },
    ];
    window.__HUB_FLOW_HEALTH = flowHealthRows;
    const rvCounts = flowHealthRows.reduce((acc, r) => {
      const st = reviews[r.id]?.status || 'pending';
      acc[st] = (acc[st] || 0) + 1;
      return acc;
    }, { pending: 0, pass: 0, fail: 0 });
    window.__HUB_BIG_TASKS = bigTasks;
    return `<div class="view hub-dashboard" id="overview" data-ia-version="workbench-v2">
      ${homeRecords(w)}
      <details class="panel history-archive" id="history-archive">
        <summary><span>底层登记簿与七组盘点明细</span><small>一期交付盘点 · 2026-12-18 四个里程碑 · 任务管理与历史记录</small></summary>
        <div class="history-archive-body">
          <div id="archive-stages">${archiveStagesHtml()}</div>
          ${w.attentionReview ? attentionHome(w.attentionReview) : ''}
          <details id="home-snapshot"><summary>客户推进、历史快照与其他模块（12 月 2 日，不是当前进度）</summary>
      <section class="panel dash-bar">
        <div class="dash-bar-main">
          <div>
            <p class="eyebrow">当前阶段：PC 9 项 ＋ 移动端全量重构 ＋ 一体化仓库 6 页已同步正式版 · 待你拍板与终验 · 更新 2026-12-02</p>
            <h2>EC 工单系统项目工作台</h2>
          </div>
          <div class="dash-actions">
            <a class="btn primary" href="../prototype/index.html" target="_blank" rel="noopener">打开正式原型（电脑端）↗</a>
            <a class="btn" href="../prototype/mobile/index.html" target="_blank" rel="noopener">正式原型（手机端）↗</a>
            <a class="btn" href="qa.html">QA 用例库 v1.4 →</a>
            <button class="btn" data-view="questions">全部待确认问题 (16) →</button>
          </div>
        </div>
        <div class="dash-summary-strip">
          <span class="badge confirmed">主流程与仓库：7 条主流程 ＋ 仓库 V2 精修全链跑通（0 报错）</span>
          <span class="badge confirmed">QA 零掺水实测：81 PASS · 0 FAIL（CS 权限已修）· 7 待客确认 · 182 待抽查</span>
          <span class="badge pending">你的人工核对：已核对 ${rvCounts.pass} · 不通过 ${rvCounts.fail} · 待核对 ${rvCounts.pending}</span>
        </div>
      </section>
      <section class="panel" style="border-left:4px solid #0a6b5e">
        <div class="panel-head">
          <div>
            <h2>待你拍板 ＆ 审核清单（2026-12-02 必看）</h2>
            <p class="sub">集中列出当前需要你本人做决定或抽查终验的 4 件事（原 CS 权限红标已修复转绿，自动化实测 81 PASS / 0 FAIL）。</p>
          </div>
          <span class="badge pending">共 4 项待你终验 / 拍板</span>
        </div>
        <div class="table-wrap">
          <table class="bt-table">
            <thead>
              <tr>
                <th style="width:125px">类型 / 状态</th>
                <th style="width:220px">待你决定或审核的事项</th>
                <th>现状与需要你拍板的点</th>
                <th style="width:170px">直达核对入口</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><span class="badge confirmed">已修复转绿</span></td>
                <td><strong>1. CS 客服侧边栏权限收紧</strong><div class="mx-sub">PAGE-043_TC-002（已转 PASS）</div></td>
                <td>已从 <code>CS</code>（陳小姐）侧边栏移除「基礎設置」，实测 CS 侧栏 <code>settings = 0</code> 且 CALL 管理正常，QA 红标清零（<code>81 PASS / 0 FAIL</code>）。</td>
                <td><a class="btn" href="qa.html">看 QA 绿标 ↗</a></td>
              </tr>
              <tr>
                <td><span class="badge pending">待你终验 · 原型</span></td>
                <td><strong>2. EC 一體化倉庫管理 V2（独立工作台＋5短名子页）</strong><div class="mx-sub">TASK-062 · 留痕待验收</div></td>
                <td>林倉管已升级为独立顶层「我的工作台」（4 KPI 单行＋5 条全周期真实模拟数据），侧栏精简为 <code>庫存台賬 / 供應商價目 / 材料需求 / 採購收貨 / 備料領退</code>，补齐编辑/盘点/删价/原宜搭 4 表字段/显性出库提示与 CSV 导表。<strong>请抽查终验</strong>。</td>
                <td><a class="btn primary" href="../prototype/index.html" target="_blank" rel="noopener">登林倉管体验 ↗</a><br><button class="inline-link" data-view="requirements" data-sub="v1:09" style="margin-top:4px">看 04-09 仓库需求 →</button></td>
              </tr>
              <tr>
                <td><span class="badge pending">待你终验 · 原型</span></td>
                <td><strong>3. PC 9 项 ＋ 移动端全量重构</strong><div class="mx-sub">留痕 PENDING_USER_ACCEPTANCE</div></td>
                <td>PC 端已隐藏一期「服務器空間」并补齐 13 表 CSV 导入导出/通知联动/报表与字典双栏；移动端已重构同弹框 3 步完工、<strong>独立「車資報銷」</strong>、<strong>SR 拍照识别（模拟 OCR）</strong>及三角色派工/打印。<strong>请抽查</strong>后即可签收内部终验。</td>
                <td><a class="btn" href="../prototype/mobile/index.html" target="_blank" rel="noopener">体验手机端 ↗</a></td>
              </tr>
              <tr>
                <td><span class="badge pending">待你核对 · 流程</span></td>
                <td><strong>4. 7 条主流程逐条勾选核对</strong><div class="mx-sub">已核对 ${rvCounts.pass} / 待核对 ${rvCounts.pending}</div></td>
                <td>请直接在下方「7 条主流程通顺度 ＆ 待你核对总表」点「查看步骤 →」核对实操闭环，点「已核对」或「不通过写原因」后复制发我收口。</td>
                <td><span class="mx-sub">见下方紧邻表格 ↓</span></td>
              </tr>
              <tr>
                <td><span class="badge pending">待发香港客户</span></td>
                <td><strong>5. 香港客户拍板：仓库二选一 ＋ 首批 9 题</strong><div class="mx-sub">C-02/04/05/06/08/10/13/14/15 · UAT-03</div></td>
                <td>对外客户表 <code>v1.0</code> 已同步「<strong>EC 内置轻量仓库（6 页）vs 外部宜搭仓库通二选一</strong>」及 9 题待拍板清单。<strong>请决定：</strong>何时发出客户表回收香港客户正式签批。</td>
                <td><button class="btn" data-view="questions">查看待确认问题 →</button></td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
      <section class="panel">
        <div class="panel-head">
          <div>
            <h2>7 条主流程通顺度 ＆ 待你核对总表</h2>
            <p class="sub">可直接点击「已核对」或「不通过」并填写原因（自动保存在本机浏览器），核完点右侧「复制核对结果发给 AI」即可一次性交给我处理。</p>
          </div>
          <div class="rv-toolbar">
            <span class="rv-summary-pill" id="rv-summary-pill">已核对 ${rvCounts.pass} / 不通过 ${rvCounts.fail} / 待核对 ${rvCounts.pending}</span>
            <button type="button" class="btn primary" data-copy-flow-reviews>复制核对结果发给 AI</button>
          </div>
        </div>
        <div class="table-wrap">
          <table class="bt-table">
            <thead>
              <tr>
                <th style="width:175px">核心业务流程</th>
                <th style="width:215px">你的人工核对（点选＋写原因）</th>
                <th>本批已打通内容</th>
                <th>待客户细则 / 备注</th>
                <th style="width:108px">操作</th>
              </tr>
            </thead>
            <tbody>
              ${flowHealthRows.map(r => {
                const rv = reviews[r.id] || { status: 'pending', reason: '' };
                const pb = flowPlaybooks[r.id];
                const totalSteps = pb ? pb.steps.length : 0;
                const doneSteps = pb ? pb.steps.filter((_, i) => pbChecks[`${r.id}:${i}`]).length : 0;
                return `<tr class="${rv.status === 'pass' ? 'bt-active-row' : ''}" data-review-row="${esc(r.id)}">
                <td><strong>${esc(r.name)}</strong><div class="mx-sub">${esc(r.status)}</div></td>
                <td>
                  <div class="review-ctrl">
                    <div class="review-btn-group">
                      <button type="button" class="rv-btn is-pending ${rv.status === 'pending' ? 'active' : ''}" data-rv-set="${esc(r.id)}" data-rv-val="pending">待核对</button>
                      <button type="button" class="rv-btn is-pass ${rv.status === 'pass' ? 'active' : ''}" data-rv-set="${esc(r.id)}" data-rv-val="pass">已核对</button>
                      <button type="button" class="rv-btn is-fail ${rv.status === 'fail' ? 'active' : ''}" data-rv-set="${esc(r.id)}" data-rv-val="fail">不通过</button>
                    </div>
                    <input type="text" class="rv-reason ${rv.status === 'fail' ? 'is-fail' : ''}" data-rv-reason="${esc(r.id)}" value="${esc(rv.reason || '')}" placeholder="${rv.status === 'fail' ? '请填写不通过原因…' : '备注／原因（选填，自动保存）'}">
                  </div>
                </td>
                <td>${esc(r.fixed)}</td>
                <td>${esc(r.gap)}</td>
                <td><button class="inline-link" data-kind="flow-playbook" data-id="${esc(r.id)}">核对剧本 (${doneSteps}/${totalSteps}) →</button></td>
              </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
      </section>
      <section class="panel">
        <div class="panel-head">
          <div>
            <h2>业务模块进度矩阵</h2>
            <p class="sub">按业务模块查看 5 个交付维度状态，点击任意状态胶囊直达对应流程、PRD、问题或测试用例。</p>
          </div>
        </div>
        <div class="table-wrap">
          <table class="mx-table">
            <thead>
              <tr>
                <th>业务模块</th>
                <th>业务流程</th>
                <th>系统需求（PRD）</th>
                <th>原型页面</th>
                <th>测试用例（QA）</th>
                <th>客户确认</th>
              </tr>
            </thead>
            <tbody>
              ${matrix.map(r => `<tr>
                <td><strong>${esc(r.mod)}</strong><div class="mx-sub">${esc(r.sub)}</div></td>
                <td>${cellBtn(r.flow)}</td>
                <td>${cellBtn(r.prd)}</td>
                <td>${cellBtn(r.proto)}</td>
                <td>${cellBtn(r.qa)}</td>
                <td>${cellBtn(r.client)}</td>
              </tr>`).join('')}
            </tbody>
          </table>
        </div>
      </section>
      <section class="panel">
        <div class="panel-head">
          <div>
            <h2>6 个大任务推进路线</h2>
            <p class="sub">点击任意大任务「查看明细」，在右侧抽屉查看该任务的过关标准、子步骤清单与精准直达入口。</p>
          </div>
        </div>
        <div class="table-wrap">
          <table class="bt-table">
            <thead>
              <tr>
                <th style="width:92px">阶段</th>
                <th style="width:230px">大任务</th>
                <th style="width:90px">状态</th>
                <th>当前进展与下一步</th>
                <th style="width:108px">操作</th>
              </tr>
            </thead>
            <tbody>
              ${bigTasks.map(t => `<tr class="${t.status === '进行中' ? 'bt-active-row' : ''}">
                <td><strong>${esc(t.num)}</strong></td>
                <td><strong>${esc(t.title)}</strong></td>
                <td><span class="badge ${t.tone}">${esc(t.status)}</span></td>
                <td>${esc(t.brief)}</td>
                <td><button class="inline-link" data-kind="big-task" data-id="${esc(t.id)}">查看明细 →</button></td>
              </tr>`).join('')}
            </tbody>
          </table>
        </div>
      </section>
    </details>
        </div>
      </details></div>`;
  }
  // Append revisions here. Keep original FLOW records separate from displayFlow corrections.
  const diagramVersions = [
    { id:'current', label:'现行版（2026-12-24 · D-01 更新）' },
    { id:'2026-10-25', label:'历史基线（2026-10-25 · 原始模型）', overview:() => overviewBody(true), flow:baselineFlow },
  ];
  function versionedDiagram(key, current) {
    return `<div class="diagram-versions" data-diagram-key="${esc(key)}">
      <label>图表版本<select>${diagramVersions.map(v => `<option value="${v.id}">${v.label}</option>`).join('')}</select></label>
      <div role="status" class="diagram-history-note" hidden>历史版本只读参考，现行口径请看 2026-12-24 现行版</div>
      ${key==='overview'?'<button class="btn map-scale" aria-pressed="false">放大并横滑查看</button>':''}
      <div class="diagram-current">${current}</div><div class="diagram-archive" hidden></div>
    </div>`;
  }
  document.addEventListener('change', event => {
    if(event.target.id==='flow-picker'){
      const key=event.target.value;
      if(key.startsWith('structure:'))navigate('flows',key);
      else navigate('flows',maps.flows.get(key).name,key);
      return;
    }
    if (!event.target.matches('.diagram-versions > label > select')) return;
    const root = event.target.closest('.diagram-versions');
    const key = root.dataset.diagramKey;
    const version = diagramVersions.find(v => v.id === event.target.value);
    const archive = root.querySelector('.diagram-archive');
    const historical = version.id !== 'current';
    const scale=root.querySelector('.map-scale[aria-pressed=true]');
    if(scale)scale.click();
    archive.innerHTML = historical ? (key === 'overview' ? version.overview() : version.flow(key)) : '';
    archive.hidden = !historical;
    root.querySelector('.diagram-current').hidden = historical;
    root.querySelector('.diagram-history-note').hidden = !historical;
  });
  document.addEventListener('click',event=>{
    const button=event.target.closest('.map-scale');
    if(!button)return;
    const container=button.closest('.diagram-versions');
    const expanded=container.classList.toggle('map-expanded');
    button.textContent=expanded?'适应宽度':'放大并横滑查看';
    button.setAttribute('aria-pressed',String(expanded));
    container.querySelectorAll('.diagram-current,.diagram-archive').forEach(area=>area.scrollLeft=0);
  });
  function baselineFlow(key) {
    const flow = maps.flows.get(key);
    const model = D.currentBusinessModel;
    const items = model?.version === '2026-10-25' ? model.items.filter(item =>
      (flow && item.flowId === key) || 'structure:' + item.key === key ||
      (key === 'structure:sources' && ['direct-quote','invited-quote','po-direct'].includes(item.key))) : [];
    return `<section class="baseline-flow"><h2>${esc(flow?.name || flowPageLabel())}</h2>
      ${items.map(item => `<h3>${esc(item.title)}</h3><p>${esc(item.known)}</p><p>待核对 · ${esc(item.pending)}</p>`).join('')}
      ${flow ? `<p>${esc(flow.summary)}</p><ol>${flow.nodes.map(node => `<li><strong>${esc(node.label)}</strong><div>${esc(node.actor)} · ${esc(node.action)}</div></li>`).join('')}</ol>` :
        '<p>原始模型未单列此流程图。</p>'}</section>`;
  }
  function overview() {
    return `<div class="view overview-view overview-flowchart" data-ia-version="flowchart-v1" data-model-version="${esc(D.currentBusinessModel?.version || '')}">${EN_SOURCE_BANNER}${versionedDiagram('overview', currentMap())}</div>`;
  }
  function currentMap() {
    const nodes = [], paths = [];
    const line = d => paths.push(`<path d="${d}" fill="none" stroke="#68858b" stroke-width="1.7" marker-end="url(#route-tip)"/>`);
    const label = (x,y,value,size=15,color='#48616a',weight=500) =>
      `<text x="${x}" y="${y}" text-anchor="middle" fill="${color}" font-size="${size}" font-weight="${weight}">${esc(value)}</text>`;
    const box = (id,x,y,w,title,note='',action='',color='') => {
      const attrs = !action ? '' : action.startsWith('FLOW-') ? `data-kind="flow" data-id="${action}"` : `data-view="flows" data-sub="structure:${action}"`;
      const h = note ? 66 : 46;
      nodes.push(`<g data-node="${id}" ${attrs ? `${attrs} class="fc-action" role="button" tabindex="0"` : ''}>
        <rect x="${x-w/2}" y="${y-h/2}" width="${w}" height="${h}" rx="9" fill="${color || 'white'}" stroke="${color || '#b9cdd0'}"/>
        ${label(x,y+(note?-4:6),title,color?20:17,color?'white':'#173940',650)}
        ${note ? label(x,y+20,note) : ''}
        ${attrs ? label(x+w/2-15,y-h/2+18,'↗',14,color?'white':'#13766e') : ''}</g>`);
    };
    const teal = '#106761', blue = '#214e79', purple = '#59427b';
    const columns = [180,540,900];
    nodes.push(label(540,43,'业务识别基础：客户（新客先建档） → 合同编号 + 客户名称 → 业务识别',18,teal,650));
    ['客户服务入口（CALL）','商务取得','既有业务触发'].forEach((title,i) => {
      const x = columns[i];
      paths.push(`<rect x="${x-172}" y="80" width="344" height="324" rx="14" fill="#f2f7f7"/>`);
      nodes.push(label(x,113,title,19,teal,700));
    });
    box('call',180,166,300,'CALL 受理','紧急为 CALL 优先级，不自动派工','call');
    ['即场解决 · 记录并关闭','报价任务 · 进入报价公共池','主管／CR 派工 · 上门服务'].forEach((title,i) => {
      const y = 240+i*64;
      box('call-'+i,199,y,262,title);
      line(`M43 199V${y}H66`);
    });
    box('quote',540,156,300,'直接报价  /  邀请报价');
    box('tender',540,231,300,'Tender','中标可直接申料，关联报价防重复','FLOW-TENDER');
    box('acquisition-result',540,325,300,'商务取得结果','未中标／取消／不投标 → 结束');
    line('M540 264V290');
    nodes.push(label(540,388,'PO直接下单（一期暂缓）'));
    box('plan',900,156,300,'合同  /  保养计划  /  周期');
    box('existing-m',900,234,300,'直达 M 保养履约','','FLOW-M',teal);
    line('M900 179V209');
    nodes.push(label(900,289,'含 M+P 中的 M 部分'));
    box('dispatch',540,453,300,'业务识别 / 分流','','','#23474e');
    paths.push('<path d="M330 368H344" stroke="#68858b" stroke-width="1.7"/>');
    line('M330 304H344V414H190V453H388');
    nodes.push(label(286,443,'有实际业务需求'));
    paths.push('<path d="M390 231H375" stroke="#68858b" stroke-width="1.7"/>');
    line('M390 156H375V414H540V428');
    nodes.push(label(617,420,'报价获批 / 中标'));
    const trunks = [['p','P  |  维修',blue,'FLOW-P'],['m','M  |  保养',teal,'FLOW-M'],['mp','M+P  |  维修+保养',purple,'mp']];
    trunks.forEach(([id,title,color,action],i) => {
      const x = columns[i];
      box(id,x,530,324,title,'',action,color);
      line(`M540 476V491H${x}V505`);
    });
    [['FLOW-CM','CM 紧急维修','直接指派 · 不走前置流程'],['FLOW-P','普通报价维修',''],['FLOW-INSTANT','即时维修','']].forEach(([flow,title,sub],i) => {
      const y = 599+i*64;
      box(flow,198,y,288,title,sub,flow);
      line(`M32 553V${y}H52`);
    });
    box('discovery',540,599,324,'保养中发现维修需求');
    line('M540 553V574');
    line('M540 622V663H344');
    line('M652 622V727H344');
    nodes.push(label(441,651,'需要报价'),label(497,715,'现场可处理 + 客户同意'));
    box('mp-m',918,609,288,'M 部分','引用保养履约','FLOW-M');
    box('mp-p',918,703,288,'P 部分','引用维修履约','FLOW-P');
    line('M752 553V609H772'); line('M752 609V703H772');
    nodes.push(label(540,751,'保养转维修不自动成为组合业务'));
    box('mr',180,815,330,'MR / 内部仓库','申料 → 库存核对或采购 → 领料','FLOW-MR');
    box('done',540,815,330,'完工提交（CP/SR即完工）','师傅提交最终单据');
    box('finance',900,815,330,'财务独立开票 / 收款','业务完工 ≠ 已开票 ≠ 已收款','FLOW-FINANCE');
    return `<section class="business-map">
      <svg viewBox="0 0 1080 862" role="group" aria-label="EC业务全景流程图">
        <defs><marker id="route-tip" markerWidth="6" markerHeight="6" refX="5.5" refY="3" orient="auto"><path d="M0 0L6 3L0 6Z" fill="#68858b"/></marker></defs>
        <rect y="768" width="1080" height="94" rx="12" fill="#e1efec"/>
        ${paths.join('')}${nodes.join('')}
      </svg>
      <button class="inline-link" data-view="questions">查看待确认事项 ↗</button>
    </section>`;
  }
  function overviewBody(historical) {
    const poLabel = historical ? 'PO直接下单〔待核〕' : 'PO直接下单（一期暂缓）';
    const cmNote = historical ? 'CM详细规则待确认' : '已纳一期（强抢规则 C-05 待客户）';
    // 02 is a read-only flowchart projection. References reuse existing FLOWs.
    const model = D.currentBusinessModel;
    if (!model) return '<div class="view overview-flowchart"><p>业务模型资料尚未载入，请先核对知识源。</p></div>';
    const target = key => {
      const item = model.items.find(i => i.key === key);
      return item?.flowId && maps.flows.has(item.flowId) ? ` data-kind="flow" data-id="${esc(item.flowId)}"` : '';
    };
    const diagram = mobile => {
      const prefix = (historical ? 'archive-' : '') + (mobile ? 'ec-map-narrow' : 'ec-map-wide');
      const nodes = [], edges = [], labels = [];
      const n = (id, x, y, w, h, text, tone = '', key = '', shape = 'rect') => {
        if (['service-question','service-result','visit-result','acquisition-result','po','cm','emergency','existing-m'].includes(id)) tone += ' fc-secondary';
        const action = historical ? '' : key === '?' ? ' data-view="questions"' : target(key);
        nodes.push(`<g class="fc-node ${tone}${action ? ' fc-action' : ''}" data-node="${id}" data-box="${x-w/2},${y-h/2},${w},${h}"${action}${action ? ' role="button" tabindex="0"' : ''}><title>${esc(action ? key === '?' ? '查看待确认问题' : '进入已有流程查看；不代表流程已确认' : text.replaceAll('|','；'))}</title>${shape === 'diamond' ? `<polygon points="${x},${y-h/2} ${x+w/2},${y} ${x},${y+h/2} ${x-w/2},${y}"/>` : `<rect x="${x-w/2}" y="${y-h/2}" width="${w}" height="${h}" rx="${tone.includes('result') ? 20 : 8}"/>`}<text x="${x}" y="${y}" text-anchor="middle">${text.split('|').map((line,i,a) => `<tspan x="${x}" dy="${i ? 23 : -(a.length-1)*11.5+(tone.includes('core') ? 10 : 6)}">${esc(line)}</tspan>`).join('')}</text></g>`);
      };
      const e = (from, to, d, tone = '') => {
        // A small bridge distinguishes the return to P from the existing P result line.
        if (tone.includes('fc-bridge')) edges.push(`<path class="fc-line-clearance" d="${d}"/>`);
        edges.push(`<path class="fc-edge ${tone}" data-from="${from}" data-to="${to}" d="${d}" marker-end="url(#${prefix}-${tone.includes('fc-transfer') ? 'transfer-arrow' : tone.includes('fc-main') ? 'main-arrow' : 'arrow'})"${from === 'p' && to === 'repair' ? ' aria-label="已有中单，引用维修履约"' : ''}/>`);
      };
      const t = (x,y,text,tone='') => {
        const pending = !historical && /待核|待确认|待进一步确认|C-05 待客户/.test(text);
        labels.push(`<text class="fc-label ${tone}${pending ? ' fc-action' : ''}" x="${x}" y="${y}" text-anchor="middle"${pending ? ' data-view="questions" role="button" tabindex="0"' : ''}>${esc(text)}</text>`);
      };
      if (!mobile) {
        // Keep the three source columns and P/M/M+P centre; omit execution steps.
        t(255,22,'客户服务入口','fc-heading'); t(715,22,'商务取得','fc-heading'); t(1195,22,'既有业务触发','fc-heading');
        n('call',255,66,150,40,'CALL','entry');
        n('service-result',160,160,200,48,'客服处理结果','result');
        e('call','service-result','M255 86 V112 H160 V136');
        e('call','identify','M330 66 H480 V328 H525');
        t(390,193,'有实际业务需求','fc-quiet');
        n('direct-quote',680,60,210,36,'自主询价／自主报价','entry');
        n('renewal',680,109,210,36,'EC主动续保报价','entry');
        n('invitation',680,158,210,36,'邀请报价','entry');
        n('tender',680,217,180,40,'Tender','entry','tender');
        n('po',680,276,210,36,poLabel,'pending','?');
        ['direct-quote','renewal','invitation'].forEach((id,i)=>e(id,'identify',`M785 ${60+i*49} H815 V328 H755`));
        n('acquisition-result',1178,217,265,56,'商务取得结果|未中标／取消／不投标','result');
        e('tender','acquisition-result','M770 217 H1045');
        e('tender','identify','M770 217 H924 V328 H755'); t(924,290,'中标后按业务内容分流','fc-quiet');
        t(680,250,'邀请报价与Tender边界待核','fc-quiet');
        n('existing',1195,65,260,46,'合同／保养计划／周期','entry');
        n('existing-m',1195,139,260,54,'直达M保养履约 ↗|含M+P中的M部分','m reference','m-contract');
        e('existing','existing-m','M1195 88 V112'); t(1195,181,'既有履约，不重新取得业务','fc-quiet');
        n('identify',640,328,230,58,'业务识别／分流','hub');
        e('identify','p','M640 357 V373 H290 V390','fc-main'); e('identify','m','M640 357 V373 H790 V390','fc-main'); e('identify','mp','M640 357 V373 H1180 V390','fc-main');
        n('p',290,423,245,66,'P｜维修|维修／工程／安装／新装','p core');
        n('m',790,423,245,66,'M｜保养|合同周期保养','m core','m-contract');
        n('mp',1180,423,290,66,'M+P｜维修＋保养','mp core');
        n('normal',260,501,174,42,'普通报价维修','p','p-quote'); n('instant',490,501,160,42,'即时维修','p','p-instant');
        e('p','normal','M290 456 V469 H260 V480'); e('p','instant','M290 456 V469 H490 V480');
        n('cm',78,501,110,36,'CM紧急维修',historical ? 'p pending' : 'p','p-cm'); e('p','cm','M167.5 423 H78 V483',historical ? 'fc-dashed' : '');
        t(historical ? 100 : 135,553,cmNote,'fc-quiet');
        n('discovery',790,522,200,64,'保养发现维修需求','m');
        e('m','discovery','M790 456 V490');
        e('discovery','instant','M690 522 H630 V501 H570','fc-transfer');
        t(623,556,'现场可处理＋客户同意','fc-quiet');
        e('discovery','normal','M790 554 V590 H385 V501 H347','fc-transfer');
        t(640,581,'需要报价','fc-quiet');
        t(710,650,'原M与新P分别推进，不自动变成M+P','fc-quiet');
        n('mp-m',1105,506,130,36,'M部分','mp'); n('mp-p',1275,506,130,36,'P部分','mp');
        e('mp','mp-m','M1180 456 V472 H1105 V488'); e('mp','mp-p','M1180 456 V472 H1275 V488');
        n('mp-ref-m',1105,565,130,38,'引用M履约 ↗','m reference','m-contract'); n('mp-ref-p',1275,565,130,38,'引用P履约 ↗','p reference','p-quote');
        e('mp-m','mp-ref-m','M1105 524 V546'); e('mp-p','mp-ref-p','M1275 524 V546');
        t(1190,604,'业务开始可定义为M+P','fc-quiet'); t(1190,624,'不固定先P后M','fc-quiet'); t(1190,646,'整体结束规则待确认','fc-quiet');
      } else {
        // The same relationships in the existing narrow-screen vertical layout.
        t(200,26,'客户服务入口','fc-heading'); n('call',200,66,200,42,'CALL','entry');
        n('service-result',200,130,260,42,'客服处理结果','result'); e('call','service-result','M200 87 V109');
        e('call','identify','M300 66 H385 V800 H320'); t(200,180,'有实际业务需求 → 分流','fc-quiet');
        t(200,202,'商务取得','fc-heading');
        n('direct-quote',200,244,290,40,'自主询价／自主报价','entry'); n('renewal',200,298,290,40,'EC主动续保报价','entry'); n('invitation',200,352,290,40,'邀请报价','entry');
        ['direct-quote','renewal','invitation'].forEach((id,i)=>e(id,'identify',`M345 ${244+i*54} H385 V800 H320`));
        n('tender',200,406,290,40,'Tender','entry','tender'); n('acquisition-result',200,468,290,50,'商务取得结果|未中标／取消／不投标','result');
        e('tender','acquisition-result','M200 426 V443'); e('tender','identify','M345 406 H385 V800 H320'); t(330,436,'中标 →','fc-quiet');
        n('po',200,544,290,40,poLabel,'pending','?'); t(200,585,'邀请报价与Tender边界待核','fc-quiet');
        t(200,618,'既有业务触发','fc-heading'); n('existing',200,661,290,40,'合同／保养计划／周期','entry');
        n('existing-m',200,720,300,46,'直达M保养履约 ↗|含M+P中的M部分','m reference','m-contract'); e('existing','existing-m','M200 681 V697');
        n('identify',200,800,240,54,'业务识别／分流','hub');
        n('p',200,900,290,68,'P｜维修|维修／工程／安装／新装','p core');
        n('m',200,1160,290,64,'M｜保养|合同周期保养','m core','m-contract');
        n('mp',200,1510,300,64,'M+P｜维修＋保养','mp core');
        e('identify','p','M200 827 V866','fc-main'); e('identify','m','M80 800 H10 V1160 H55','fc-main'); e('identify','mp','M80 800 H10 V1510 H50','fc-main');
        n('normal',110,1000,170,44,'普通报价维修','p','p-quote'); n('instant',300,1000,160,44,'即时维修','p','p-instant');
        e('p','normal','M200 934 V960 H110 V978'); e('p','instant','M200 934 V960 H300 V978');
        n('cm',300,1068,170,44,'CM紧急维修',historical ? 'p pending' : 'p','p-cm'); e('p','cm','M345 900 H390 V1068 H385',historical ? 'fc-dashed' : ''); t(200,1115,cmNote,'fc-quiet');
        n('discovery',200,1240,260,48,'保养发现维修需求','m'); e('m','discovery','M200 1192 V1216');
        t(200,1290,'原M与新P分别推进','fc-quiet');
        n('to-instant',110,1370,170,54,'现场可处理＋客户同意|→P即时维修 ↗','p reference small','p-instant');
        n('to-normal',300,1370,170,54,'需要报价|→P普通报价维修 ↗','p reference small','p-quote');
        e('discovery','to-instant','M200 1264 V1310 H110 V1343','fc-transfer'); e('discovery','to-normal','M200 1264 V1310 H300 V1343','fc-transfer');
        t(200,1430,'不自动变成M+P','fc-quiet');
        n('mp-m',110,1595,170,40,'M部分','mp'); n('mp-p',300,1595,170,40,'P部分','mp');
        e('mp','mp-m','M200 1542 V1560 H110 V1575'); e('mp','mp-p','M200 1542 V1560 H300 V1575');
        n('mp-ref-m',110,1660,170,44,'引用M履约 ↗','m reference','m-contract'); n('mp-ref-p',300,1660,170,44,'引用P履约 ↗','p reference','p-quote');
        e('mp-m','mp-ref-m','M110 1615 V1638'); e('mp-p','mp-ref-p','M300 1615 V1638');
        t(200,1707,'业务开始可定义为M+P','fc-quiet'); t(200,1730,'不固定先P后M','fc-quiet'); t(200,1752,'整体结束规则待确认','fc-quiet');
      }
      return `<svg class="fc-diagram fc-${mobile ? 'narrow' : 'wide'}" viewBox="0 0 ${mobile ? '400 1780' : '1360 680'}" role="group" aria-label="EC业务全景流程图${mobile ? '，纵向版' : ''}"><defs><marker id="${prefix}-arrow" markerWidth="7" markerHeight="7" refX="6.5" refY="3.5" orient="auto" markerUnits="strokeWidth"><path d="M0 0 L7 3.5 L0 7 Z" fill="#8899a3"/></marker><marker id="${prefix}-main-arrow" markerWidth="7" markerHeight="7" refX="6.5" refY="3.5" orient="auto"><path d="M0 0 L7 3.5 L0 7 Z" fill="#284d65"/></marker><marker id="${prefix}-transfer-arrow" markerWidth="7" markerHeight="7" refX="6.5" refY="3.5" orient="auto"><path d="M0 0 L7 3.5 L0 7 Z" fill="#608a9f"/></marker></defs>${mobile ? '' : '<path class="fc-separator" d="M1025 476 V660"/>'}<g class="fc-edges">${edges.join('')}</g><g>${nodes.join('')}</g><g class="fc-labels">${labels.join('')}</g></svg>`;
    };
    const capabilities = [
      [['报价', '报价修订'], '报价／修订'], [['MR／材料申请', '仓库供料', '采购', '材料准备'], historical ? 'MR／材料' : 'MR / 内部仓库'],
      [['排期', '派工', '接单'], '排期／派工'], [['现场服务'], '现场服务'],
      [['服务记录与客户签认'], 'SR／CP'], [['业务完工确认'], historical ? '完工确认' : '完工提交（CP/SR即完工）'],
      [['财务资料核对', '补件'], '财务资料'], [['开票'], '开票'], [['收款'], '收款'],
    ].filter(([origins]) => origins.every(p => model.processes.includes(p)));
    return `<div>
      ${U && !historical ? `<div class="sync-contract"><strong>业务识别基础：客户 → 合同编号＋客户名称 → 业务识别</strong><span>一客多合同、一合同一客户，客户名称可重复；政府ECA／ECB等编号或分类另列。</span></div>` : ''}<div class="fc-map">${diagram(false)}${diagram(true)}</div>
      <section class="fc-capabilities" aria-label="公共业务能力"><strong>公共业务能力</strong><div>${capabilities.map(([origins,label])=>`<span data-process-refs="${esc(origins.join('、'))}">${esc(label)}</span>`).join('')}</div><p>按实际业务调用，不代表统一执行顺序。</p></section>
      <section class="fc-results" aria-label="业务及财务结果"><h2>业务／财务结果</h2><div><span>客服处理结果</span><span>商务取得结果</span><span>维修履约结果</span><span>本期保养结果</span><span>财务结果</span></div><strong>业务完工 ≠ 已开票 ≠ 已收款</strong><footer><span>M合同整体结束／M+P整单结束规则待确认</span>${historical ? '' : '<button class="inline-link" data-view="questions">查看待确认问题 →</button>'}</footer></section>
    </div>`;
  }
  function factTable(list) {
    return `<div class="table-wrap"><table><thead><tr><th>ID</th><th>事实 / 规则</th><th>状态</th><th>来源</th><th>关联流程</th></tr></thead><tbody>${list.map(f => `<tr><td>${link('fact', f.id)}</td><td>${esc(f.title)}<div class="table-note">${esc(f.statement)}</div></td><td>${statusBadge(f.status)}</td><td>${f.sourceFileIds.length ? refs('file', f.sourceFileIds) : '<span class="empty-ref">MISSING SOURCE</span>'}</td><td>${refs('flow', f.flowIds, f.legacyFlowIds?.length ? 'LEGACY ONLY' : 'UNLINKED')}</td></tr>`).join('')}</tbody></table></div>`;
  }
  function sourceList() {
    const sourceFiles = D.files.filter(f => ['Original Source', 'Legacy Source', 'Source Reference'].includes(f.category));
    const subtypes = [
      ['客户访谈 / 听记', f => f.projectPath.includes('听记') || f.projectPath.includes('纪要')],
      ['客户提供文件', f => /\.docx$|\.pdf$/i.test(f.name) && !f.projectPath.includes('听记')],
      ['Excel / 表单', f => /\.xlsx$/i.test(f.name) || f.projectPath.includes('纸质材料')],
      ['截图 / 旧系统', f => /\.png$|\.jpg$/i.test(f.name) || f.projectPath.includes('prototype')],
      ['其他事实源', f => !/听记|纪要|纸质材料|prototype|\.docx$|\.pdf$|\.xlsx$|\.png$|\.jpg$/i.test(f.projectPath)],
    ];
    return `${panel('原始资料', `<p class="sub">${sourceFiles.length} 个原始或历史事实源。每个入口指向原路径；旧资料保留版本身份。</p><div class="source-groups">${subtypes.map(([title, filter]) => { const fs = sourceFiles.filter(filter); return `<details><summary>${esc(title)} <span>${fs.length}</span></summary>${fs.map(f => `<div class="source-item">${link('file', f.id, f.name)}<small class="path">${esc(f.projectPath)}</small></div>`).join('')}</details>` }).join('')}</div>`)}`;
  }
  function questionsList(items) { return `<div class="question-list">${items.map(q => `<button data-kind="question" data-id="${q.id}"><span class="priority">${esc(q.priority)}</span><span><strong>${esc(q.id)} · ${esc(q.title)}</strong><small>${esc(q.reason || q.provenance || '')}</small></span>${statusBadge(q.status)}</button>`).join('')}</div>`; }
  function conflictsList() { return D.conflicts.map(c => `<button class="conflict-row" data-kind="conflict" data-id="${c.id}"><strong>${esc(c.id)} · ${esc(c.title)}</strong><span>${esc(c.kind)}</span>${statusBadge(c.status)}</button>`).join(''); }
  function factsView() {
    const sub = state.sub || '原始资料';
    if (sub === '原始资料') return `<div class="view">${sourceList()}</div>`;
    if (sub === '事实条目') return `<div class="view">${panel('事实条目', `<div class="toolbar"><select id="fact-status-filter"><option value="">全部事实状态</option>${['CONFIRMED','PARTIAL','OPEN','CONFLICT'].map(s=>`<option value="${s}" ${state.factStatus===s?'selected':''}>${s}</option>`).join('')}</select><span class="sub">筛选仅作用于事实条目，不改变确认状态</span></div>${factTable(D.facts.filter(f=>!state.factStatus||f.status===state.factStatus))}`, '历史工作方案、旧规则和本轮沟通记录分层；原文表达不等于客户一期批准')}</div>`;
    if (sub === '待确认事项') return `<div class="view">${panel('待确认事项', questionsList(activeQuestions.filter(q => ['OPEN','PENDING','CONFLICT'].includes(q.status))), '含未决与冲突；客户问题和先向用户核实的问题分别记录')}</div>`;
    return `<div class="view">${panel('冲突与差异', conflictsList(), '原始资料、讨论结论、PRD 与原型之间的已识别差异')}${panel('历史规则冲突', factTable(D.facts.filter(f => f.status === 'CONFLICT')))}</div>`;
  }
  // 03 navigation projection only: never add these presentation entries to D.flows.
  function flowGroups() {
    return [
      { key: 'call', title: 'A｜客户服务', entries: [{ structure: 'call', title: '03-06 CALL受理与分流' }] },
      { key: 'acquisition', title: 'B｜商务取得', entries: [{ flowId: 'FLOW-TENDER', title: '03-07 Tender办理' }] },
      { key: 'p', title: 'C｜P 维修', entries: [
        { flowId: 'FLOW-P', title: '03-01 普通报价维修' },
        { flowId: 'FLOW-INSTANT', title: '03-02 即时维修' },
        { flowId: 'FLOW-CM', title: '03-03 CM紧急维修' },
      ] },
      { key: 'm', title: 'D｜M 保养', entries: [{ flowId: 'FLOW-M', title: '03-04 合同周期保养' }] },
      { key: 'mp', title: 'E｜M+P', entries: [{ structure: 'mp', title: '03-05 M+P组合控制' }] },
      { key: 'shared', title: 'F｜内部一体化仓库', entries: [
        { flowId: 'FLOW-MR', title: '03-08 MR／材料供给' },
      ] },
      { key: 'finance', title: 'G｜财务与异常', entries: [
        { flowId: 'FLOW-FINANCE', title: '03-09 财务处理' },
        { structure: 'exceptions', title: '03-10 异常闭环（丢单／撤单／改料／退款）' },
      ] },
    ];
  }
  function flowDisplayName(flow) {
    return flowGroups().flatMap(g => g.entries).find(e => e.flowId === flow?.id)?.title || flow?.name || '';
  }
  function findFlowBySub() { return D.flows.find(f => f.name === state.sub) || maps.flows.get(state.flow); }
  function flowPageLabel() {
    if (state.sub.startsWith('structure:')) return ({ mp: '03-05 M+P组合控制', call: '03-06 CALL受理与分流', sources: '商务取得／其他取得方式', exceptions: '03-10 异常闭环（丢单／撤单／改料／退款）' })[state.sub.slice(10)] || '业务流程';
    if (state.sub.startsWith('group:')) return flowGroups().find(g => g.key === state.sub.slice(6))?.title || '';
    const f = findFlowBySub();
    return f ? (['FLOW-MAIN', 'FLOW-MAINT-ISSUE'].includes(f.id) ? '历史追溯／' + f.name : flowDisplayName(f)) : '';
  }
  function flowEntryRow(entry, selected = '') {
    const key = entry.flowId || 'structure:' + entry.structure;
    const action = entry.flowId ? `data-kind="flow" data-id="${esc(entry.flowId)}"` : `data-view="flows" data-sub="structure:${esc(entry.structure)}"`;
    return `<button class="flows-entry ${selected === key ? 'is-selected' : ''}" ${action}${selected === key ? ' aria-current="page"' : ''}><span>${esc(entry.title)}</span></button>`;
  }
  function sourceMethodList(interactive = true) {
    return `<ul class="flows-methods">${[
      ['客户直接询价／独立报价', '业务入口'], ['EC主动续保报价', 'M商务衔接'],
      ['邀请报价', '是否独立FLOW待确认'], ['PO直接下单', '当前适用性待核'],
    ].map(([title,note]) => `<li>${interactive ? `<button class="inline-link" data-view="flows" data-sub="structure:sources">${esc(title)}</button>` : `<span>${esc(title)}</span>`}<small>${esc(note)}</small></li>`).join('')}</ul>`;
  }
  function flowGroupRelations(group) {
    if (group.key === 'p') return '<p class="flows-group-note">CM与普通报价／即时维修的完整关系待确认。</p>';
    if (group.key === 'm') return `<div class="flows-group-relations"><span>发现维修需求</span><div>→ ${link('flow','FLOW-INSTANT','03-02 即时维修')}</div><div>→ ${link('flow','FLOW-P','03-01 普通报价维修')}</div></div>`;
    if (group.key === 'mp') return '<p class="flows-group-note">M部分引用M，P部分引用对应P流程；整体关系／结束条件待确认。</p>';
    if (group.key === 'call') return '<p class="flows-group-note">客服处理结果 · 上门查看／服务结果 · 后续报价／实际业务交接</p>';
    if (group.key === 'acquisition') return sourceMethodList(false);
    return '<p class="flows-group-note">财务处理内分资料核对／补件、开票、收款；不是三条新FLOW。</p>';
  }
  function flowDirectoryCards(groups) {
    return `<div class="flows-directory-grid">${groups.map(g => `<section class="flows-group" data-group="${g.key}"><h2>${esc(g.title)}</h2>${g.entries.map(e => flowEntryRow(e)).join('')}${flowGroupRelations(g)}</section>`).join('')}</div>`;
  }
  function flowSideDirectory(selected) {
    const options=flowGroups().map(group=>`<optgroup label="${esc(group.title)}">${group.entries.map(entry=>{
      const key=entry.flowId||'structure:'+entry.structure;
      return `<option value="${esc(key)}" ${selected===key?'selected':''}>${esc(entry.title)}</option>`;
    }).join('')}</optgroup>`).join('');
    return `<label class="flow-picker">业务流程<select id="flow-picker">${options}</select></label><nav class="flows-local-nav" aria-label="业务流程分组"><button class="flows-directory-home" data-view="flows">全部流程分组</button>${flowGroups().map(g => `<section data-flow-group="${g.key}"><button class="flows-nav-heading" data-view="flows" data-sub="group:${g.key}">${esc(g.title)}</button>${g.entries.map(e => flowEntryRow(e,selected)).join('')}</section>`).join('')}</nav>`;
  }
  function flowStructureView(kind) {
    const sourcePath = D.currentBusinessModel?.sourcePath;
    const evidence = `<div class="flows-structure-source">依据：${sourcePath ? `<a class="file-link" href="${encodeURI('../' + sourcePath)}" target="_blank" rel="noopener">SOURCE-033／用户业务模型确认 ↗</a>` : '<span>现有业务模型确认记录</span>'}。结构已明确不等于流程定稿。</div>`;
    if (kind === 'mp') return `${panel('03-05 M+P组合控制', `${statusBadge('PARTIAL')}<p class="flows-boundary">结构入口；没有独立完整履约FLOW。${U?'M+P可在业务开始时定义；M产生P不自动变成M+P。':''}</p><div class="flows-structure-branches"><section><h3>M部分</h3>${link('flow','FLOW-M','引用03-04 合同周期保养')}</section><section><h3>P部分</h3><button class="inline-link" data-view="flows" data-sub="group:p">查看对应P维修流程 →</button></section><section><h3>整体关系</h3><p>不固定先P后M</p><p>整体结束条件待确认</p>${refs('decision',['CONFIRMED-013'])}</section></div>${confirmationRef([17,18])}${evidence}`)}`;
    if (kind === 'call') return `${panel('03-06 CALL受理与分流', `${statusBadge('PARTIAL')}<p class="flows-boundary">结构入口；业务方向已说明，完整状态机、投诉及各分流结束细则仍待确认。</p>${U?`<div class="sync-chain"><span>CS建CALL</span><i>→</i><span>合同编号＋客户名称模糊查询</span><i>→</i><span>选择主管名称（区域）</span><i>→</i><span>主管处理</span></div><p>一合同可多CALL；主管候选可搜索所有区域／项目，区域只辅助展示，不推定所有账号跨区数据可见。</p><ul class="flows-structure-list"><li>自己解决 → 客服受理结果（具体结束细则待确认）</li><li>需要报价 → 报价组公共待办 → 报价员接手</li><li>需要上门 → 主管派师傅 → SR／服务结果；需报价时填写名称／型号／位置，再进公共待办</li></ul>${confirmationRef([1,2,4,5,6,7,9,10,13,14])}`:'<ul class="flows-structure-list"><li>客服处理结果</li><li>上门查看／服务结果</li><li>后续报价／实际业务分流</li></ul>'}${evidence}`)}`;
    return `${panel('商务取得／其他取得方式', `<p class="flows-boundary">取得方式分组，不合并为一条大FLOW，不为以下入口创建完整流程。</p>${sourceMethodList(false)}<div class="flows-group-relations">${link('flow','FLOW-M','查看M合同周期保养衔接 →')}<button class="inline-link" data-view="flows">查看业务流程分组 →</button></div><div class="flows-group-relations">Tender已有独立办理记录：${link('flow','FLOW-TENDER','03-07 Tender办理')}</div>${evidence}`)}`;
  }
  function flowRelationNotice(f) {
    if (f.id === 'FLOW-M') return `<section class="flows-relation-panel"><h2>发现维修需求：引用P流程</h2><div>→ ${link('flow','FLOW-INSTANT','03-02 即时维修')}</div><div>→ ${link('flow','FLOW-P','03-01 普通报价维修')}</div><small>原M与新P分别推进；具体转换关联待确认。旧转换记录保留在历史追溯中。</small></section>`;
    if (f.id === 'FLOW-CM') return '<p class="flows-boundary">CM归P紧急维修；与普通报价／即时维修的完整关系待确认，尚不能认定独立完整履约链。</p>';
    if (f.id === 'FLOW-TENDER') return '<p class="flows-boundary">政府项目有事实实例，但Tender不限定为政府业务。以下内部记录保留原历史表述，本轮未校正节点。</p>';
    if (['FLOW-MAIN','FLOW-MAINT-ISSUE'].includes(f.id)) return `<section class="flows-legacy-notice"><strong>历史追溯记录</strong><p>${f.id === 'FLOW-MAIN' ? '这不是当前最新版00，不作为当前业务总模型。' : '此记录保留原MI节点和证据，不再作为独立当前主流程；现行M→P通过M引用P表达。'}</p><button class="inline-link" data-kind="current-business-overview">查看最新版00 →</button> · <button class="inline-link" data-view="flows" data-sub="group:m">查看M保养分组 →</button></section>`;
    return '';
  }
  function financeConfirmationUnits(f) {
    const units = [ ['资料核对／补件',['FIN-01','FIN-02']], ['开票',['FIN-03']], ['收款',['FIN-04']] ];
    return `<p class="flows-boundary">三个确认单元分别记录，不等于固定顺序或全部业务必经。以下均引用原FIN节点，未新增FLOW。</p><div class="flows-finance-units">${units.map(([title,ids]) => `<section><h3>${esc(title)}</h3>${ids.map(id => { const node = f.nodes.find(n => n.id === id); return node ? flowNodes({nodes:[node]}, f.nodes.findIndex(n => n.id === id)) : ''; }).join('')}</section>`).join('')}</div>`;
  }
  // Fixed-size SVG text stays readable when the detail pane narrows.
  function flowKnowledge(conclusion, questions, facts, title = '相关事实与结论') {
    return `<section class="p-quote-knowledge" aria-label="${esc(title)}">
      <div class="flow-conclusion"><h2>${esc(title)}</h2><span>${esc(conclusion)}</span></div>
      <div class="flow-pending">待客户确认 ${questions.map(id => link('question', id)).join('')}</div>
      <details class="flow-facts"><summary>查看完整事实依据、参与角色与历史出处（A/B/C/D 全部留底）</summary>${facts}</details>
    </section>`;
  }
  function ordinaryQuoteWorkbench(f) {

    const conclusions = [
      'CALL／SR报价需求进入报价组公共待办，不提前指定具体报价人。',
      '谁接手报价，谁负责该报价及后续跟进；非接手人不可代点中单。',
      '报价支持V1／V2／V3等版本并保留历史；客户接受则按成交版本中单，客户拒绝则丢单关闭。',
      '客户接受后由该报价员确认中单，按最终成交报价生成1张MR（客户确认文件非必填且支持多档）。',
      '一张MR可对应多个采购PO；11/30内部定口：分批到货由采购确认并通知主管，由主管决定第一阶段派工。',
      '11/30内部定口：电脑端与独立手机端统一为「师傅提交完工单（CP）即算完工」，不设主管确认门禁。',
      'P业务完成、开票、收款分别记录，不以收款阻止业务完成。',
    ];
    return `<div class="p-quote-workbench">
      <section class="p-quote-process"><header><h2>普通报价维修</h2><p>派工可与采购并行，开工前须核对派工和备料放行条件。　<button class="inline-link" data-kind="p-quote-test-chain">查看完整测试链 →</button></p></header>
        ${repairDiagram('quote')}
      </section>
      ${flowKnowledge('普通报价中单后自动生成 MR，丢单则归档，不派工。', ['C-13', 'C-04'], `
        <section class="p-quote-fact-group" data-quote-group="a"><h3>A. 已确认业务结论</h3><p class="p-quote-authority">Michael 10/26会后人工确认，非客户正式签批；流程整体仍PARTIAL，维修整链未通过。</p><ul>${conclusions.map(t=>`<li>${esc(t)}</li>`).join('')}</ul></section>
        <section class="p-quote-fact-group" data-quote-group="b" id="p-quote-open" tabindex="-1"><h3>B. 当前待确认</h3><div class="p-quote-open-heading"><strong>中单后材料发生变化，报价／MR／PO如何修改和同步？</strong><span>OPEN／P0</span></div><small>OPEN-10-26-01 · 原C-13下的具体子问题</small><ul class="p-quote-open-items">${(U?.open.items||[]).map(t=>`<li>${esc(t)}？</li>`).join('')}</ul><p>当前没有结论，未选择任何处理方案。${link('question','OPEN-10-26-01','查看问题原记录 →')}</p><p class="p-quote-related-open">阶段材料可供施工由谁、在哪张单据确认及如何回EC，仍待明确。${link('question','C-04','查看C-04 →')}</p></section>
        <section class="p-quote-fact-group" data-quote-group="c"><h3>C. 关联信息</h3><dl class="p-quote-related"><dt>参与角色</dt><dd>报价组 · 报价员 · 仓库／采购 · 师傅 · 主管</dd><dt>主要业务单据</dt><dd>报价及版本 · MR · 采购PO · 完工单</dd><dt>关联流程</dt><dd><button class="inline-link" data-view="flows" data-sub="structure:call">03-06 CALL受理与分流 →</button>${link('flow','FLOW-MR','MR／材料供给 →')}${link('flow','FLOW-FINANCE','财务处理（独立关联）→')}</dd></dl></section>
        <details open class="p-quote-fact-group p-quote-evidence" data-quote-group="d"><summary>D. 证据与追溯</summary><p>保留原节点、Fact、Decision、Source、REQ、PAGE及全部历史入口；按需展开，不以旧记录覆盖10/26确认。</p>${flowRecordBody(f)}</details>`)}
    </div>`;
  }
  function instantRepairWorkbench(f) {
    // 03-02 presentation only; reuse the approved 03-01 workbench styles and preserve all original evidence.
    const followup=U?.instantFollowup;
    const followupSource=followup ? `<a class="file-link" href="${encodeURI('../'+followup.sourcePath)}#${esc(followup.anchor)}" target="_blank" rel="noopener">SOURCE-039／Michael最新确认 ↗</a>` : '';
    const conclusions = [
      '即时维修属于P；师傅在现场工作／保养时发现维修需求，现场可处理且客户同意后，可直接维修并登记现场收款。',
      ...(followup?.rules || []),
      '【已理顺顺序 · 11/30口径】师傅现场提交单据即算本次即时维修完工（无主管确认门禁）；报价组「后补报价归档」为异步对账动作，不阻塞现场完工，也不重走中单或重复收款。',
      'M过程中产生即时维修P，不代表原M自动变成M+P；原M与新P分别推进。',
      '车资关联师傅工作工单，可在SR或完工单现场填写，后续可补充／修改具体明细；Taxi必须有收据，未确认其他交通方式同样要求。',
    ];
    return `<div class="p-quote-workbench p-instant-workbench">
      <section class="p-quote-process" aria-label="即时维修业务流程"><header><h2>即时维修｜业务流程</h2><p>客户现场同意 → 即时维修／现场收款 → 报价组补报价记录；不再接受、中单或收款。</p></header>
        ${repairDiagram('instant')}
      </section>
      ${flowKnowledge('即时维修现场收款后由报价组补录报价，不重复收款。', ['C-06', 'C-08'], `
        <section class="p-quote-fact-group" data-quote-group="a"><h3>A. 已确认业务结论</h3><p class="p-quote-authority">依据Michael 10/27最新人工确认及10/26确认，非客户正式签批；流程整体仍PARTIAL，维修整链未通过。</p><ul>${conclusions.map(t=>`<li>${esc(t)}</li>`).join('')}</ul></section>
        <section class="p-quote-fact-group" data-quote-group="b" id="p-instant-open" tabindex="-1"><h3>B. 当前待确认</h3><div class="p-quote-open-heading"><strong>现场款登记、权限、交款、对账及后补记录具体操作</strong><span>PENDING／P0</span></div><p>已明确报价组补记录、补录前已现场收款；这些已答子项不再提问。</p><ul>${(followup?.pending||[]).slice(0,2).map(t=>`<li>${esc(t)}</li>`).join('')}</ul><p>${link('instant-followup','C-06','查看C-06最新已答／未答边界 →')}</p><p class="p-quote-related-open">本页按P最终完工单展示；单据打印／交付、缺签及补件等公共细则仍待确认。${link('question','C-08','查看C-08原记录 →')}</p></section>
        <section class="p-quote-fact-group" data-quote-group="c"><h3>C. 关联信息</h3><dl class="p-quote-related"><dt>参与角色</dt><dd>师傅 · 客户 · 主管 · 报价组／报价员（组内操作人与权限待确认）</dd><dt>主要业务单据</dt><dd>完工单 · 后补报价记录</dd><dt>SR边界</dt><dd>可属于上游保养／上门检修记录，不作为即时维修必备完成单据。</dd><dt>关联流程</dt><dd>${link('flow','FLOW-P','03-01 普通报价维修（仅报价参考，不重新进入）→')}${link('flow','FLOW-M','03-04 合同周期保养（M现场触发时）→')}${link('flow','FLOW-FINANCE','财务处理（独立关联）→')}</dd></dl></section>
        <details open class="p-quote-fact-group p-quote-evidence" data-quote-group="d"><summary>D. 证据与追溯</summary><p>最新收款／后补范围以本轮人工确认为准；下方原流程投影、Fact、Decision、Source、REQ、PAGE及旧未决全文保留历史身份，不覆盖本页最新结论。</p><p>${followupSource}　${link('instant-followup','CONFIRM-10-27-01','CONFIRM-10-27-01／最新规则与边界 →')}</p>${confirmationRef([9,14,15,16,17,19,20])}<p>${latestSourceLink('SOURCE-038／10月26日确认原文与边界')}</p>${flowRecordBody(f)}</details>`)}
    </div>`;
  }
  function emergencyRepairWorkbench(f) {
    // CM presentation only: preserve the original FLOW and qualified historical Decisions below.
    const sourceLink = (path,label) => `<a class="file-link" href="${encodeURI('../'+path)}" target="_blank" rel="noopener">${esc(label)} ↗</a>`;
    const modelSource = sourceLink('docs/knowledge/decisions/DEC-20261025-业务模型确认.md','SOURCE-033／用户业务模型确认');
    const marchSource = sourceLink('materials/听记纪要/纪要_ECInfo-dingtalk報價方案和POC反饋溝通20260326.pdf','SOURCE-005／3月26日原始沟通（P3、P8）');
    const laterSource = sourceLink('docs/knowledge/03-business/BUSINESS-CLARIFICATIONS-20261016.md','SOURCE-029／10月16日用户说明（第16项）');
    const audit = [
      ['什么场景触发CM？','PARTIAL','紧急／临时任务的性质已说明；具体触发事件、入口和建单条件仍未明确。','SOURCE-029第16项；SOURCE-033 CONFIRM-08','C-02'],
      ['CM是否经过CALL？','OPEN','3月资料在CALL类型及调度语境中讨论CM；用户后来说明“不是CALL”。不能据此认定必经或永不经过CALL。','SOURCE-005 P3／P8；SOURCE-029第16项','C-02'],
      ['谁判断这是CM？','OPEN','归属P已明确；判定岗位、标准与权限没有当前明确结论。','SOURCE-033 CONFIRM-08；10/26保留边界','C-02'],
      ['谁派师傅？','CONFLICT','3月资料提CS／CR指定、另一处写CS指定；9月Decision写“通常由CR／主管指定”。适用范围和当前派工责任待核，不裁定。','SOURCE-005 P3／P8；CONFIRMED-015','C-03'],
      ['是否需要立即上门？','NO EVIDENCE','未找到CM专属的立即上门要求或响应时限；“紧急”不能代替具体规则。','当前已核CM资料未明确','C-02'],
      ['CM是否需要报价？','OPEN','CM完整报价路径仍明确保留待确认；不从普通报价或即时维修推定。','10/26保留边界','C-02'],
      ['报价在维修前还是后？','NO EVIDENCE','没有CM专属的报价时点结论，不能套用先报价或后补报价。','当前已核CM资料未明确','C-02'],
      ['是否可能现场收款？','NO EVIDENCE','现有现场收款确认针对即时维修，不能扩展为CM收费或收款规则。','SOURCE-039适用范围为即时维修','C-02'],
      ['现场用SR、CP或其他单据？','PARTIAL','9月Decision有现场后交SR的描述；最新仍保留CM完整规则待核。本页不指定CM必用SR或CP。','CONFIRMED-015；SOURCE-033；10/26保留边界','C-08'],
      ['谁确认本次CM完成？','PARTIAL','旧基线写CR／主管确认，Decision写现场后提交SR并确认完工；当前CM确认岗位与条件仍待核。','旧基线§9；CONFIRMED-010／015；SOURCE-033','C-02'],
      ['CM完成是否直接代表P完成？','OPEN','未明确本次紧急处理结束与P整项业务完成的对应关系。','SOURCE-033；10/26保留边界','C-02'],
      ['业务完成与开票／收款是否独立？','CONFIRMED','已有P业务通用原则：业务完成不等于已开票／已收款。CM具体票款操作并未因此确认。','CONFIRM-10-26-20',''],
      ['与普通报价／即时维修是什么关系？','PARTIAL','同属P已明确；是否互斥、能否衔接及何时引用仍待确认，不能画成三条互斥完整路径。','SOURCE-033 CONFIRM-08；现有CM关系边界','C-02'],
      ['还有哪些规则没有依据？','OPEN','与原PM／其他任务冲突时谁协调、可否拒绝、怎样重排仍未定；不采用自动释放或重排政策。','PENDING-002；C-05；原SOP仅作历史','C-05'],
    ];

    return `<div class="p-quote-workbench cm-workbench">
      <section class="p-quote-process"><header><h2>CM 紧急维修</h2><p>直接指派 · 不走 CALL／报价前置流程</p></header>
        ${emergencyDiagram()}
      </section>
      ${flowKnowledge('CM 属于 P 紧急维修，触发条件、派工和排程冲突处理仍待确认。', ['C-02', 'C-03', 'C-05', 'C-08'], `
        <section class="p-quote-fact-group" data-quote-group="a"><h3>A. 已确认业务结论</h3><p class="p-quote-authority">区分原始沟通、已确认Decision与用户后续说明；本次审查不新增客户批准或完整流程结论。</p><ul>
          <li>CM业务真实存在。〔9/27已确认Decision：CONFIRMED-014〕</li>
          <li>CM是P中的紧急维修独立环节，不与P／M／M+P平级；完整规则仍待确认。〔SOURCE-033／用户明确确认〕</li>
          <li>P业务完成与开票、收款分别记录。〔10/26人工确认的通用原则；不据此补CM票款细则〕</li>
        </ul></section>
        <section class="p-quote-fact-group" data-quote-group="b" id="cm-open" tabindex="-1"><h3>B. 当前待确认</h3><p>沿用既有C-02／C-05及相关岗位、单据主题；未创建新OPEN，未关闭任何问题。先由Michael核实，无法确定或已要求客户核实的再请客户。</p>
          <div class="cm-audit-list">${audit.map(([title,status,answer,source,question],i)=>`<section class="cm-audit-item" data-cm-check="${i+1}"><div class="cm-audit-heading"><h4>${String(i+1).padStart(2,'0')} ${esc(title)}</h4>${statusBadge(status)}</div><p>${esc(answer)}</p><small>依据／边界：${esc(source)}${question?' · '+link('question',question,'查看'+question+' →'):''}</small></section>`).join('')}</div>
        </section>
        <section class="p-quote-fact-group" data-quote-group="c"><h3>C. 关联信息</h3><dl class="p-quote-related">
          <dt>业务归属</dt><dd>P｜维修；紧急维修环节的完整关系待确认。</dd>
          <dt>历史提及角色</dt><dd>CS · CR · 主管 · 师傅 · 客户；派工及完工职责按上方差异保留待核。</dd>
          <dt>单据边界</dt><dd>旧记录提SR；当前CM使用SR／CP及其他凭据的规则未定。</dd>
          <dt>相关流程</dt><dd>${link('flow','FLOW-P','03-01 普通报价维修（仅对照，非自动衔接）→')}${link('flow','FLOW-INSTANT','03-02 即时维修（仅对照，非自动衔接）→')}</dd>
          <dt>相关未决</dt><dd>${link('question','C-02','入口、对象与完成关系 →')}${link('question','C-05','CM／原任务冲突 →')}${link('decision','PENDING-002','冲突原记录 →')}</dd>
        </dl></section>
        <details open class="p-quote-fact-group p-quote-evidence" data-quote-group="d"><summary>D. 证据与追溯</summary>
          <h4>当前归属与未决边界</h4><p>${modelSource}　${laterSource}　${latestSourceLink('SOURCE-038／10月26日确认及保留边界')}</p>${confirmationRef([20])}<p>${link('decision','CONFIRMED-014','CM存在的原Decision →')}　${link('decision','CONFIRMED-015','通常派工及SR的原Decision →')}　${link('decision','PENDING-002','冲突政策仍待确认 →')}</p>
          <h4>原始沟通与历史差异</h4><p>${marchSource}</p><p>3月沟通提CS／CR或CS指定；9月Decision描述“通常由CR／主管直接指定，现场后提交SR并确认完工”。两者适用范围待核；不把“通常”升级为唯一派工或整链完成规则。</p>
          <p>${sourceLink('docs/knowledge/03-business/EC-REAL-BUSINESS-BASELINE.md','业务基线（含CM旧链与当前适用边界）')}　${sourceLink('docs/knowledge/05-pending/OPEN-QUESTIONS.md','既有待确认原文')}</p>
          <p>${sourceLink('outputs/019fb6ef-a630-7810-adc9-c8fd4cb24432/02-SOP流程图/纯SOP版/SOP-01-来电与CM调度流程图.svg','历史SOP调度图（非当前批准政策）')}</p>
          <h4>Prototype现状〔仅设计参照，不是业务依据〕</h4><p>原型存在“糾正維修”类型、一般接收动作及冲突待确认说明，演示CM工单无报价。不能据此认定CM无需报价、可拒单或自动重排PM。</p><p>${sourceLink('prototype/index.html','当前原型源码（只读核对）')}　${sourceLink('prototype/remediation.js','演示CM记录（只读核对）')}</p>
          <h4>原FLOW-CM、节点及全部追溯〔原样保留〕</h4><p>下方保留原节点、Fact、Decision、SOURCE、REQ、PAGE及历史标签。旧记录中的CONFIRMED标签只表示对应记录，不等于当前CM完整流程已确认。</p>${flowRecordBody(f)}
        </details>`)}
    </div>`;
  }
  function maintenanceWorkbench(f) {
    // 03-04 display only. Reuse the approved workbench; do not create or mutate FLOW nodes.
    const conclusions=[
      'M为合同周期保养，由合同／保养计划／周期触发；同一M可有多次上门，不把每次上门重建为新的M。',
      '一次上门一份SR，记录本次现场工作；一个M可有多份SR，不合成一张。',
      '【11/30内部口径】师傅提交本次SR即算本次保养完工（无主管确认门禁），并同步刷新保养计划期次与财务「保養合約」进度；本次完工不等于整个M完成。',
      '排期／派工责任：现行原型由主管在分派中心统一排期，历史资料另有CR排期描述，具体权限边界待客户确认。',
      '须完成该M应做的全部保养工作，才是M整体完成；谁触发、如何判定与确认仍未明确。',
      '现场发现维修需求且客户同意直接处理时，可产生新P即时维修／完成现场收款，引用03-02；不在M中重复维护P流程。',
      '需要报价时，在本次SR勾选「需要报价」，填写货品名称、型号、位置，支持多行；SR阶段不指定报价员，需求进入报价组公共池，谁接手谁跟进。',
      '原M与新P分别推进，M产生P不自动变成M+P；M+P可以从业务开始定义。',
      'M业务完成不代表已开票或已收款，票款状态独立。',
      '车资关联本次工作工单，可在SR现场填写并后补明细；Taxi必须有收据，未确认其他交通方式同样要求。',
    ];
    return `<div class="p-quote-workbench m-contract-workbench">
      <section class="p-quote-process" aria-label="合同周期保养业务流程"><header><h2>合同周期保养｜业务流程</h2><p>同一M可多次上门，一次上门一份SR；本次工作完成与整个M完成分别看。</p></header>
        ${maintenanceDiagram()}
      </section>
      ${flowKnowledge('师傅提交 SR 即完成本次保养，合同整体完成条件仍待确认。', ['C-02', 'C-10'], `
        <section class="p-quote-fact-group" data-quote-group="a"><h3>A. 已确认业务结论</h3><p class="p-quote-authority">依据已有人工确认及本轮明确说明，非客户正式签批；整体仍PARTIAL，M整体完成的操作规则未确认。</p><ul>${conclusions.map(t=>`<li>${esc(t)}</li>`).join('')}</ul></section>
        <section class="p-quote-fact-group" data-quote-group="b" id="m-contract-open" tabindex="-1"><h3>B. 当前待确认</h3><div class="p-quote-open-heading"><strong>M整体完成怎样触发、判定和确认？</strong><span>PENDING／P0</span></div><ul><li>谁触发M整体完成，系统自动还是人工确认？</li><li>是否需要主管再次确认？</li><li>保养计划次数发生变化怎样处理？</li></ul><p>沿用既有C-02对象终态、C-10合同周期／次数及整体完成未答范围，不新建OPEN、不选处理方案。${link('question','C-02','对象终态未决 →')} ${link('question','C-10','合同周期与次数未决 →')}</p><p class="p-quote-related-open">首期／尾期、到期补做等原未决仍保留；M+P整体完成不由M主链代答，见<button class="inline-link" data-view="flows" data-sub="structure:mp">03-05组合控制 →</button>。</p></section>
        <section class="p-quote-fact-group" data-quote-group="c"><h3>C. 关联信息</h3><dl class="p-quote-related"><dt>参与角色</dt><dd>师傅 · 主管 · 客户 · CR（既有排程说明）· 报价组／报价员（产生P时）</dd><dt>主要业务单据</dt><dd>本次SR · 报价需求（需要维修报价时）</dd><dt>关联流程</dt><dd>${link('flow','FLOW-INSTANT','03-02 即时维修 →')}${link('flow','FLOW-P','03-01 普通报价维修 →')}<button class="inline-link" data-view="flows" data-sub="structure:mp">03-05 M+P组合控制（关系参考）→</button>${link('flow','FLOW-FINANCE','财务处理（独立关联）→')}</dd></dl></section>
        <details open class="p-quote-fact-group p-quote-evidence" data-quote-group="d"><summary>D. 证据与追溯</summary><p>当前多次上门、单次关闭、M→P、车资与票款边界见人工确认；原FLOW节点、Fact、Decision、Source、REQ、PAGE及全部历史记录继续保留。M整体完成操作未因本次展示而定案。</p>${confirmationRef([7,9,10,14,16,17,18,19,20])}<p>${latestSourceLink('SOURCE-038／10月26日人工确认')}　<a class="file-link" href="${encodeURI('../'+U.sourcePath)}#instant-followup-20261027" target="_blank" rel="noopener">SOURCE-039／即时维修收款与后补报价 ↗</a></p>${flowRelationNotice(f)}${flowRecordBody(f)}</details>`)}
    </div>`;
  }
  function branchDiagram(kind) {
    const tender = kind === 'tender';
    const nodes = tender ? [
      ['1. 登记标书','不限政府 · 默认 17:00','负责人可先不填'],
      ['2. 递交投标','待投标 → 已投标','记录递交时间'],
      ['3. 投标结果','6种状态分两路','中标 / 终止'],
      ['直接归档结束','未中标 / 已取消 / 不投标','不产生 MR，也不建工单'],
      ['关联或新建报价','标书组可直接报','不强制走 CALL 池','路径 A · 常规走法'],
      ['无报价先申料（MR）','不等合同 / PO','后补报价复用原 MR 防重','路径 B · 急需备料（D-05）'],
      ['人工选定类型 → 进入 P 维修 / M 保养 / M+P 组合履约','直申 MR 仅备料，不自动放行施工'],
    ] : [
      ['1. 查合同建 CALL','合同编号＋客户名称','新客先建档'],
      ['2. 登记问题与级别','紧急仅提优先级','不自动派工'],
      ['3. CS 直接分流','三向分流','不强制先交主管'],
      ['即场解决并关闭','CS 现场答复关闭','不派工也不转报价'],
      ['进报价组公共池','生成报价任务','不预选报价员，谁接手谁跟进','路径 A · 报价需求'],
      ['转主管 / CR 派工','全区模糊查主管不硬锁','派师傅上门出 SR','路径 B · 需上门检修'],
      ['CS 转交后结束自身动作 · 后续任务保持与原 CALL 关联'],
    ];
    return branchSvg(kind,nodes,370,(card,arrow) => `
      ${card(0,4,6,160,82,'primary')}${card(1,196,6,160,82,'primary')}
      ${card(2,388,6,160,82,'decision')}${card(3,634,6,182,82,'exit')}
      ${arrow('M164 47H195')}${arrow('M356 47H387')}${arrow('M548 47H633','exit')}
      <text x="591" y="36">${tender?'未中标等':'现场解决'}</text>
      <path class="branch-line main" d="M468 88V127"/>
      <text class="branch-tag main" x="501" y="112">${tender?'已中标':'需跟进'}</text>
      ${arrow('M468 127H216V155')}${arrow('M468 127H604V155')}
      ${card(4,68,156,296,104,'main')}${card(5,456,156,296,104,'special')}
      ${tender ? arrow('M456 212H365','return')+'<text x="410" y="201">后续补报价</text>' : ''}
      ${tender ? arrow('M216 260V303') + arrow('M604 260V303') : '<path class="branch-line main" d="M216 260V282H604V260"/>'+arrow('M410 282V303')}
      ${card(6,68,304,684,60,'primary')}
    `);
  }
  function repairDiagram(kind) {
    if (kind === 'instant') {
      const nodes = [
        ['1. 上门检查发现问题','保养或 CALL 检修现场','先检查，不等材料'],
        ['2. 判断能否即修 &amp; 客户同意','现场条件具备 + 客户当场同意','任一不满足则走正式报价'],
        ['转 03-01 正式报价','SR 勾选「需要报价」','进报价公共池，不现场维修'],
        ['3. 现场完工即结束（D-02 · 无主管审批）','现场维修 + 登记现场收款 + 提交单据','暂用服务单 SR 完工 · 缺客签须填原因 · 车资可后补'],
        ['4. 报价组后补报价（只补记录）','补齐报价单据归档 · 标示已现场收款','不重等接受 · 不重走中单 · 不二次收款'],
        ['若由 M 保养现场触发：原 M 不自动变 M+P，两者分别推进 ｜ 已现场收款 ≠ 已开票'],
      ];
      return branchSvg(kind,nodes,310,(card,arrow) => `
        ${card(0,4,6,194,82,'primary')}${card(1,236,6,246,82,'decision')}${card(2,572,6,244,82,'exit')}
        ${arrow('M198 47H235')}${arrow('M482 47H571','exit')}<text x="527" y="36">不能/不同意</text>
        ${arrow('M359 88V145')}<text class="branch-tag main" x="405" y="120">现场同意即修</text>
        ${card(3,4,146,438,82,'main')}${card(4,532,146,284,82,'special')}
        ${arrow('M442 187H531','exit')}<text x="487" y="176">异步补单</text>
        ${card(5,4,246,812,58,'primary')}
      `);
    }
    const nodes = [
      ['1. 报价公共池','CALL / SR / 标书进入','不预选报价员'],
      ['2. 接手与多版报价','谁接手谁跟进','保留 V1/V2/V3 历史'],
      ['3. 客户答复','接受某版本','或拒绝丢单'],
      ['丢单归档关闭','不生成 MR','也不安排派工'],
      ['4. 接手报价员确认中单 → 按成交版自动生成 1 张 MR','非接手人不可代点中单；客户确认件非必填，支持多档'],
      ['5A. 备料与放行（D-04）','1 MR 拆多 PO · 分批到货确认','单 PO 未齐锁住不开放；本批备齐后通知主管放行'],
      ['5B. 主管派工（可先预排）','按阶段放行并指派师傅','开工前核对备料放行，支持分阶段多次上门'],
      ['6. 现场施工与完工（D-02 / D-03）','提交最终完工纸即完工（无主管审批）','分阶段须全阶段完才交最终完工纸；缺客签须填原因'],
      ['异常回排（不取消工单）','记录现场受阻原因，退回主管再排','无人 / 无法入场 / 料具异常等，重新预约上门'],
      ['完工后返修：另建新维修单（可选关联原单） ｜ 财务开票与收款独立跟踪，不卡完工'],
    ];
    return branchSvg(kind,nodes,564,(card,arrow) => `
      ${card(0,4,6,160,82,'primary')}${card(1,196,6,160,82,'primary')}
      ${card(2,388,6,160,82,'decision')}${card(3,634,6,182,82,'exit')}
      ${arrow('M164 47H195')}${arrow('M356 47H387')}${arrow('M548 47H633','exit')}
      <text x="591" y="36">拒绝</text>
      ${arrow('M468 88V131')}<text class="branch-tag main" x="507" y="114">接受并中单</text>
      ${card(4,4,132,812,60,'main')}
      <path class="branch-line main" d="M410 192V216"/>
      ${arrow('M410 216H184V239')}${arrow('M410 216H636V239')}
      ${card(5,4,240,360,82,'special')}${card(6,456,240,360,82,'primary')}
      ${arrow('M364 281H455')}<text class="branch-tag main" x="410" y="270">放行</text>
      ${arrow('M636 322V375')}${arrow('M184 376V349H516V323','return')}
      ${card(7,456,376,360,82,'main')}${card(8,4,376,360,82,'exit')}
      ${arrow('M456 417H365','return')}<text class="branch-tag return" x="410" y="406">未完成</text>
      ${card(9,4,492,812,66,'primary')}
    `);
  }
  function emergencyDiagram() {
    const nodes = [
      ['1. 直派新建 CM 紧急维修','不走 CALL / 报价前置流程','老板或授权主管发起'],
      ['2. 直接指派师傅 &amp; 查排程','核对当日原 PM 排程','无撞期直接下发'],
      ['人工协调排程（C-05）','系统仅提示，不自动重排原 PM','改派他人或人工调整后下发'],
      ['3. 师傅接单上门紧急处理','按合同/客户上下文现场处置','同步记录照片与车资'],
      ['4. 提交现场单据即完工（D-02 / D-03）','提交服务单（SR）或完工纸 → 直接完工','无主管审批门禁 · 缺客签须填原因 · 回写任务状态'],
      ['CM 归属 P 维修（独立直派入口） ｜ 财务开票与收款独立跟踪，不卡完工']
    ];
    return branchSvg('cm',nodes,340,(card,arrow) => `
      ${card(0,4,6,220,82,'primary')}${card(1,264,6,240,82,'decision')}${card(2,584,6,232,82,'special')}
      ${arrow('M224 47H263')}${arrow('M504 47H583','return')}<text class="branch-tag return" x="544" y="36">撞期提醒</text>
      ${arrow('M320 88V117H112V174')}<text class="branch-tag main" x="216" y="109">确认派单下发</text>
      ${arrow('M700 88V146H280V174','return')}<text class="branch-tag return" x="490" y="138">协调后下发</text>
      ${card(3,4,175,360,82,'primary')}${arrow('M364 216H419')}${card(4,420,175,396,82,'main')}
      ${card(5,4,276,812,58,'primary')}
    `);
  }

  function maintenanceDiagram() {
    const nodes = [
      ['1. 合同保养计划','按合同周期生成期次','同一 M 可多次上门'],
      ['2. 安排本次上门','主管 / CR 排期派师傅','各次时间可自定义'],
      ['3. 师傅上门保养','一次上门一份 SR','记录照片与车资'],
      ['4A. 提交本次服务单（SR）即完工（D-02）','无主管审批 · 自动刷新期次与财务合约进度','缺客签须填原因；本次完工 ≠ 整个 M 合同结束'],
      ['4B. 独立触发新 P（原 M 不变 M+P）','① 能即修且同意 → 走 03-02 即时维修','② 需报价 → SR 勾「需要报价」进 03-01 池'],
      ['到期未全完成例外（例如仅完成 3/4 次）：标记「合约过期 / 服务未全完成」· 保留剩余次数 · 主管另派补做'],
      ['M 业务进度与财务开票/收款独立跟踪 ｜ 整份合同关闭判定待香港客户确认（C-02 / C-10）']
    ];
    return branchSvg('maintenance',nodes,420,(card,arrow) => `
      ${card(0,4,6,236,82,'primary')}${arrow('M240 47H291')}${card(1,292,6,236,82,'decision')}
      ${arrow('M528 47H579')}${card(2,580,6,236,82,'primary')}
      ${arrow('M646 88V124H200V159')}<text class="branch-tag main" x="410" y="115">本次保养完成</text>
      ${arrow('M674 88V159','return')}<text class="branch-tag return" x="745" y="115">现场发现故障（M→P）</text>
      ${card(3,4,160,392,82,'main')}${card(4,424,160,392,82,'special')}
      ${arrow('M200 242V291','exit')}<text x="263" y="270">合约到期仍未做满</text>
      ${card(5,4,292,812,52,'exit')}${card(6,4,356,812,58,'primary')}
    `);
  }

  function combinationDiagram() {
    const nodes = [
      ['1. 业务开始即定义为 M+P（同时含保养与维修）','区别：原 M 现场新发现的维修单独建 P，不自动变成 M+P'],
      ['M 保养支线（引用 03-04）','按合同周期多次上门 · 提交服务单（SR）','单次提交即本次完工，继续按期履约 / 维修开票不关闭保养计划'],
      ['P 维修支线（引用 03-01 / 03-02）','按维修路径施工 · 提交最终完工纸','备料、派工、施工复用原 P 流程 / 维修款可先独立开票，不卡保养'],
      ['2. 组合视图并列汇看 M 与 P 真实进度（互不覆盖 · 不合成虚假百分比）']
    ];
    return branchSvg('mp',nodes,346,(card,arrow) => `
      ${card(0,140,6,540,66,'primary')}
      <path class="branch-line main" d="M410 72V114"/><text x="505" y="98">双支线独立推进 · 不固定先后</text>
      ${arrow('M410 114H200V145')}${arrow('M410 114H620V145')}
      ${card(1,4,146,392,82,'main')}${card(2,424,146,392,82,'special')}
      <path class="branch-line main" d="M200 228V254H620V228"/>${arrow('M410 254V281')}
      ${card(3,4,282,812,58,'primary')}
    `);
  }

  function branchSvg(kind,nodes,height,draw) {
    const card = (i,x,y,w,h,tone) => {
      const [title,a,b,tag] = nodes[i];
      const baseline = tag ? 47 : b ? 26 : a ? 25 : 35;
      return `<g class="branch-card ${tone}" transform="translate(${x} ${y})">
        <rect width="${w}" height="${h}" rx="10"/>
        <g transform="translate(${w/2} 0)">
          ${tag ? `<text class="branch-tag" y="21">${tag}</text>` : ''}
          <text class="branch-title" y="${baseline}">${title}</text>
          ${a ? `<text y="${baseline+21}">${a}</text>` : ''}
          ${b ? `<text y="${baseline+38}">${b}</text>` : ''}
        </g></g>`;
    };
    const arrow = (d,tone='main') => `<path class="branch-line ${tone}" d="${d}" marker-end="url(#${kind}-${tone})"/>`;
    return `<div class="branch-scroll" tabindex="0"><svg class="branch-map" viewBox="0 0 820 ${height}" role="img" aria-label="${nodes.flat().join('，')}">
      <defs>${['main','exit','return','special'].map(t => `<marker id="${kind}-${t}" orient="auto" markerWidth="6" markerHeight="6" refX="6" refY="3"><path class="${t}" d="M0 0L6 3L0 6Z"/></marker>`).join('')}</defs>
      ${draw(card,arrow)}
    </svg></div>`;
  }
  function callWorkbench() {
    // 03-06 display projection only; retain the original structure entry and all source records below.
    const oldEntry=flowStructureView('call');
    const conclusions=[
      'CALL是客户服务受理与分流入口，不是P／M／M+P之外的第四种核心业务，也不必然派师傅或产生SR。',
      '通过一个文本框模糊查询合同编号＋客户名称，选择对应客户／合同；不先选客户再单独选合同，不把合同编号解释为数据库主键。',
      '一客可多合同，一合同只属于一个客户；客户名称可能重复，一合同可有多个CALL，每个CALL保留合同编号＋客户名称的业务识别。',
      '仅转派工时选择主管，可模糊查询所有区域／项目主管，显示主管名称（区域）；区域不硬锁候选，不据此推定全员跨区数据权限。',
      'CS 直接三向分流。即场解决由 CS 记录并关闭，转报价或派工后 CS 的转交动作完成。',
      'CALL／SR需要报价时均进入报价组公共待办，报价组有权限人员可见，不提前指定具体报价员；谁接手，谁负责报价及后续跟进。',
      '需要上门由主管派师傅；基础工作信息包括合同编号、客户名称、地址、联系人／电话及工作内容，特殊要求可写工作内容。',
      '正常上门检修使用SR；11/30内部口径：师傅提交本次SR即完工（无主管确认门禁），不代表整个合同业务完成。',
      '现场需另行报价时，SR勾选「需要报价」，填写货品名称、型号、位置，支持多行；师傅不选具体报价员。',
      '现场可处理且客户同意直接维修时，可产生P即时维修，引用03-02；其收款、后补及完工规则在对应流程维护。',
    ];
    return `<div class="p-quote-workbench call-workbench">
      <section class="p-quote-process" aria-label="CALL受理与分流业务流程"><header><h2>CALL受理与分流｜业务流程</h2><p>CS 受理后直接分流，只有转派工时才需要选主管。</p></header>
        ${branchDiagram('call')}
      </section>
      ${flowKnowledge('2026-12-25 内部定版（方案 B）：CS 直接三向分流，转交即结束自身动作。', ['C-07', 'C-11', 'C-02', 'C-03'], `
        <section class="p-quote-fact-group" data-quote-group="a"><h3>A. 已确认业务结论</h3><p class="p-quote-authority">2026-12-25 Michael 拍板方案 B（CS 直接三向分流），取代 10/26 旧“所有 CALL 必先交主管判断”口径。</p><p class="p-quote-authority">历史 10/26 旧口径，已由 12/25 方案 B 取代：主管有自行解决／需要报价／需要上门三种方向。</p><ul>${conclusions.map(t=>`<li>${esc(t)}</li>`).join('')}</ul></section>
        <section class="p-quote-fact-group" data-quote-group="b"><h3>B. 当前待确认</h3><ul><li>后续施工恢复原CALL还是建立新CALL，关联／编号怎样体现？${link('question','C-07','C-07 →')}</li><li>SR与CALL／工作任务怎样关联，无CALL独立新增SR及已交修改边界是什么？${link('question','C-11','C-11 →')}</li><li>CALL各分流、投诉及关闭的具体条件和终态仍未完整确认。${link('question','C-02','C-02 →')}</li><li>主管候选可跨区，不等于所有人员均获跨区操作权限；具体授权与名单仍待核实。${link('question','C-03','C-03 →')}</li></ul><p class="p-quote-related-open">只引用现有问题，不新增OPEN、不补关闭或关联方案；CALL与本次工作工单分别看。</p></section>
        <section class="p-quote-fact-group" data-quote-group="c"><h3>C. 关联信息</h3><dl class="p-quote-related"><dt>参与角色</dt><dd>CS／客服 · 主管／CR · 师傅 · 报价组／报价员 · 客户</dd><dt>主要业务对象</dt><dd>CALL · 工作工单 · SR · 报价需求</dd><dt>关联流程</dt><dd>${link('flow','FLOW-P','03-01 普通报价维修 →')}${link('flow','FLOW-INSTANT','03-02 即时维修 →')}</dd></dl><small>CALL查询保养或分流涉及M时，按具体业务关联；本页不强制所有CALL转P或M。</small></section>
        <details open class="p-quote-fact-group p-quote-evidence" data-quote-group="d"><summary>D. 证据与追溯</summary><p>历史依据：SOURCE-033及10/26确认，分流以 A 节方案 B 为准；原CALL结构入口完整保留。本页未新增完整CALL FLOW、Fact、REQ或PAGE，也不以主题相关冒充已验证映射。</p>${confirmationRef([1,2,4,5,6,7,9,10,13,14,16])}<p>${latestSourceLink()}</p><h4>原结构入口与依据</h4>${oldEntry}<h4>已有主流程的Fact／Decision／REQ／PAGE追溯</h4><p>后续报价及即时维修的既有追溯保留在${link('flow','FLOW-P','03-01证据区')}与${link('flow','FLOW-INSTANT','03-02证据区')}；CALL目前没有独立完整FLOW，不创建虚假编号。</p></details>`)}
    </div>`;
  }
  function combinationWorkbench() {
    // 03-05 projection only: references and unresolved aggregate control, not a new FLOW.
    const conclusions=[
      'M+P是EC核心业务分类之一，可以在业务开始时定义，包含M部分与P部分。',
      'M部分引用M履约，P部分按实际业务类型引用对应P履约，不复制第三套履约流程。',
      'M与P按实际业务分别推进，没有固定先M后P或先P后M，不规定统一的并行／串行方式。',
      'M部分可能多次上门，每次上门一份SR；11/30内部口径：提交即完工，单次完工不等于整个M或M+P完成。',
      '原M执行中发现新的P需求，原M继续、新P单独推进，不自动变成M+P。',
      '正式原型已实现 M（SR）与 P（CP）双支线独立提交互不覆盖；整单结案与款项分配规则仍待客户确认（C-14）。',
      '业务完成不等于已开票／已收款，票款状态独立；M+P金额、折扣及收款分配规则未决。',
    ];
    const basisPath=D.currentBusinessModel?.sourcePath;
    return `<div class="p-quote-workbench mp-workbench">
      <section class="p-quote-process" aria-label="M+P组合控制业务流程"><header><h2>M+P组合控制｜业务流程</h2><p>正式原型已打通 M（SR）与 P（完工纸）双支线独立提交互不覆盖；整单结案与分账规则待客户 C-14 确认。</p></header>
        ${combinationDiagram()}
      </section>
      ${flowKnowledge('M 与 P 分别提交 SR 和完工纸，整单结案与款项分配仍待确认。', ['C-14', 'C-02'], `
        <section class="p-quote-fact-group" data-quote-group="a"><h3>A. 已确认业务结论</h3><p class="p-quote-authority">9/27 Decision、SOURCE-033用户模型及Michael 10/26人工确认；非客户正式签批。下列未决边界不是已确认的完成规则。</p><ul>${conclusions.map(t=>`<li>${esc(t)}</li>`).join('')}</ul></section>
        <section class="p-quote-fact-group" data-quote-group="b" id="mp-open" tabindex="-1"><h3>B. 当前待确认</h3><h4>M+P整体完成</h4><p>谁触发、自动还是人工、是否需主管再次确认？M和P完成是否足以结束整单、是否有额外审核动作，均未定。</p><p>${link('question','C-02','C-02：对象状态与终态 →')}</p><h4>金额与财务关系</h4><p>M／P金额、折扣、部分收款和冲销怎样分配，单据／票款怎样关联，仍保持OPEN；没有采用比例或计算方案。</p><p>${link('question','C-14','C-14：组合金额与票款分配 →')}</p><small>沿用SOURCE-033中C-02／C-14的组合未决边界，不新增OPEN，不自动关闭任何主题。</small></section>
        <section class="p-quote-fact-group" data-quote-group="c"><h3>C. 关联信息</h3><dl class="p-quote-related"><dt>参与角色</dt><dd>按M／P引用流程参与：CR、主管、师傅、报价组／报价员；组合整体确认责任待明确。</dd><dt>关联流程</dt><dd>${link('flow','FLOW-M','03-04 合同周期保养 →')}${link('flow','FLOW-P','03-01 普通报价维修 →')}${link('flow','FLOW-INSTANT','03-02 即时维修 →')}${link('flow','FLOW-FINANCE','财务处理（独立关联）→')}</dd></dl></section>
        <details open class="p-quote-fact-group p-quote-evidence" data-quote-group="d"><summary>D. 证据与追溯</summary><p>保留原结构入口及真实依据；M+P没有独立完整FLOW，不新造FLOW／FACT／REQ／PAGE，也不把引用当作已完成的系统映射。</p>${basisPath?`<p><a class="file-link" href="${encodeURI('../'+basisPath)}" target="_blank" rel="noopener">SOURCE-033／核心分类与组合关系 ↗</a></p>`:''}<h4>本页结论对应依据</h4><ul><li>核心分类与分别引用M／P：SOURCE-033 CONFIRM-01、CONFIRMED-011。</li><li>不固定先后：CONFIRMED-013；不规定所有业务统一并行或串行。</li><li>M上门SR及单次关闭边界：CONFIRM-10-26-14／16，引用03-04，不复制其履约节点。</li><li>M新增P不自动变M+P、开始时可定义M+P、整体结束仍未决：CONFIRM-10-26-17／18。</li><li>业务与财务状态独立：CONFIRM-10-26-20；组合金额及票款关系仍见C-14。</li></ul>${confirmationRef([14,16,17,18,20])}<p>${latestSourceLink('SOURCE-038／人工确认原文与适用边界')}</p><p>10/27即时维修确认仅适用于03-02：后补报价前已现场收款、报价组只补记录；不能扩展为M+P整单收款或统一完成条件。<a class="file-link" href="${encodeURI('../'+U.sourcePath)}#instant-followup-20261027" target="_blank" rel="noopener">SOURCE-039／即时维修适用边界 ↗</a></p><h4>既有Fact与Decision</h4>${refs('fact',['FACT-011','FACT-012','FACT-013'].filter(id=>maps.facts.has(id)))}${refs('decision',['CONFIRMED-011','CONFIRMED-012','CONFIRMED-013','CONFIRMED-017'].filter(id=>maps.decisions.has(id)))}<h4>原结构入口〔保留〕</h4>${flowStructureView('mp')}<p>既有REQ／PAGE及其历史对应，按所引用${link('flow','FLOW-M','M流程证据区')}、${link('flow','FLOW-P','普通报价维修证据区')}、${link('flow','FLOW-INSTANT','即时维修证据区')}追溯；本页未建立新的专属映射。</p></details>`)}
    </div>`;
  }

  function materialSupplyDiagram() {
    const nodes = [
      ['1. 生成 / 申请 MR','普通报价中单自动生成 1 张','标书中标无报价可直接申请'],
      ['2. 核对库存 · 优先旧货','有现货直接预留','不足部分转采购下 PO'],
      ['3. 拆多张采购 PO · 分批到货','1 张 MR 可拆 N 张采购 PO','采购与仓库分批核对到货数量'],
      ['4. 齐套 / 分阶段显式放行（D-04）','确认本批备齐 → 通知主管放行施工','无需全项目 100% 齐套，余料继续采购跟进'],
      ['未齐锁定（D-04 硬门禁）','单张 PO 未到齐（如 3/5）锁定','不可放行、不可领料，等待余货到齐'],
      ['5. 领料出库（严禁超额领料）','按本阶段放行数量领用','各阶段全部完成才可交最终完工纸'],
      ['6. 完工余料退仓（可选）','剩余可用物料退回仓库入库','供后续工单优先复用'],
      ['一期直接内建内部一体化仓库（废弃宜搭仓库通） ｜ 采购 PO 与客户 PO 分开追溯'],
    ];
    return branchSvg('mr',nodes,416,(card,arrow) => `
      ${card(0,4,6,216,82,'primary')}${arrow('M220 47H263')}
      ${card(1,264,6,218,82,'main')}${arrow('M482 47H565','special')}<text x="524" y="38">缺口采购</text>
      ${card(2,566,6,250,82,'special')}
      ${arrow('M373 88V116H505V139')}<text x="441" y="109">现货已齐</text>
      ${arrow('M691 88V139','special')}<text x="731" y="117">核对到货</text>
      ${card(3,426,140,390,82,'main')}${arrow('M426 181H315','exit')}<text x="370" y="171">单 PO 未到齐</text>
      ${card(4,4,140,310,82,'exit')}
      ${arrow('M621 222V267')}<text x="679" y="248">放行后开放领料</text>
      ${card(5,426,268,390,82,'main')}${arrow('M426 309H315','exit')}
      ${card(6,4,268,310,82,'primary')}${card(7,4,364,812,48,'primary')}
    `);
  }

  function financeDiagram() {
    const nodes = [
      ['1. 核对业务资料','完工纸 / 照片 / 客户 PO 等','缺件可填原因特批或补件，不改完工'],
      ['2. 开具发票（一单多票）','完工前后均可开票','一期暂不自动对接 Peachtree'],
      ['3. 登记收款（一票多收）','支持分次收款与共用转账分摊','按对应发票分摊，不重复计收'],
      ['账目更正 · 人工红字冲销（D-06）','对发票或收款人工红字冲销，自动重算余额','保留原账与操作留痕，严禁直接删除历史账目'],
      ['03-02 即时维修衔接','现场已收款 · 报价补单后标示免二次收款','现场收款不等于已开票，后续交款对账独立跟踪'],
      ['业务完工 · 开票 · 收款三态完全独立（未收款不卡完工 · 欠件不反改业务状态）'],
    ];
    return branchSvg('finance',nodes,306,(card,arrow) => `
      ${card(0,4,6,248,82,'primary')}${arrow('M252 47H291')}
      ${card(1,292,6,236,82,'main')}${arrow('M528 47H567')}
      ${card(2,568,6,248,82,'main')}
      ${arrow('M350 88V147','return')}<text x="300" y="121">错账/需更正</text>
      ${arrow('M692 88V147','exit')}<text x="641" y="121">即时维修特例</text>
      ${card(3,4,148,394,82,'special')}${card(4,422,148,394,82,'decision')}
      ${card(5,4,246,812,56,'primary')}
    `);
  }

  function exceptionsDiagram() {
    const nodes = [
      ['1. 识别异常 · 核对原单状态','先判断「未中单」还是「已中单后」','区分四类异常路径'],
      ['① 丢单 / 未中标（已闭环 · 直接归档）','报价被拒（03-01）或标书未中标 / 取消 / 不投标（03-07）','直接关闭归档，不生 MR、不派工、不进财务'],
      ['② 中单后撤单（C-13）','核查已派工与采购进度，终止并保留原单','审批与已购料细则待客户确认'],
      ['③ 中单后改料 / 错型号','须客户确认，严禁覆写原报价与已发 PO','OPEN-10-26-01 待客户确认'],
      ['④ 退款 / 红字冲销（D-06）','人工红字冲销，不删原账','关联原发票与贷项通知单 · C-14 待客户'],
      ['统一底线：关联原单留痕归档，严禁静默覆盖历史报价、已发采购 PO 或历史财务账目'],
    ];
    return branchSvg('exceptions',nodes,350,(card,arrow) => `
      ${card(0,4,6,300,82,'primary')}${arrow('M304 47H397','exit')}<text x="351" y="38">未中单</text>
      ${card(1,398,6,418,82,'exit')}
      <path class="branch-line special" d="M154 88V130H692"/><text x="235" y="120">已中单后异常（三类）</text>
      ${arrow('M154 130H128V163','special')}${arrow('M410 130V163','special')}${arrow('M692 130V163','special')}
      ${card(2,4,164,248,82,'special')}${card(3,286,164,248,82,'special')}${card(4,568,164,248,82,'special')}
      <path class="branch-line special" d="M128 246V268H692V246M410 246V268"/>
      ${arrow('M410 268V289','special')}${card(5,4,290,812,56,'primary')}
    `);
  }

  function materialSupplyWorkbench(f) {
    // FLOW-MR display only: confirmed supply relationships, not warehouse integration or new FLOW nodes.

    const conclusions = [
      '普通报价维修中，报价员确认中单后，按最终成交报价中的材料需求生成1张MR。',
      '一张MR可以对应多张采购PO，不是MR与采购PO一对一。',
      '材料可分供应商、分阶段采购，并分阶段到货。',
      '满足本次／本阶段施工需要时，11/30内部定口：由采购确认分批到货并通知主管，由主管决定第一阶段派工；不要求全项目材料一次齐套。',
      '剩余材料可继续采购、到货，材料供给与施工按实际阶段推进。',
      'MR／材料供给是公共子流程；既承接03-01普通成交报价自动MR，也预留03-07标书中标无报价手工MR入口（细则待客户C-02确认）。',
      '中单后材料变化如何处理仍无结论；一成交报价一MR，不代表已经确定变更时修改或新建MR的方案。',
      '当前不假设仓库通与工单系统已经自动打通；库存、出入库及状态回写的实现方式不在本页确定。',
    ];
    return `<div class="p-quote-workbench mr-workbench">
      <section class="p-quote-process"><header><h2>内部一体化仓库 · MR 材料供给</h2><p>单张采购 PO 未到齐时锁定，本阶段备齐并显式放行后才可领料。</p></header>
        ${materialSupplyDiagram()}
      </section>
      ${flowKnowledge('普通报价中单自动生成 MR，标书中标无报价时可手工申料。', ['C-13', 'C-04', 'C-02'], `
        <section class="p-quote-fact-group" data-quote-group="a"><h3>A. 已确认业务结论</h3><p class="p-quote-authority">依据10/26会议及Michael会后人工确认，非客户正式签批；材料供给流程仍PARTIAL。</p><ul>${conclusions.map(t=>`<li>${esc(t)}</li>`).join('')}</ul></section>
        <section class="p-quote-fact-group" data-quote-group="b" id="mr-material-open" tabindex="-1"><h3>B. 当前待确认</h3><div class="p-quote-open-heading"><strong>中单后材料变更怎么办？</strong><span>OPEN／P0</span></div><small>OPEN-10-26-01 · 既有C-13下的具体子问题</small><ul>${(U?.open.items||[]).map(t=>`<li>${esc(t)}？</li>`).join('')}</ul><p>未采购、已采购材料及变更审批责任同样尚未明确；没有选择改原单、重建MR或处理既有PO的方案。${link('question','OPEN-10-26-01','查看既有OPEN原记录 →')}</p><p class="p-quote-related-open">本次／本阶段材料由谁、在哪张单据确认可供施工，怎样将进度交给EC？${link('question','C-04','查看C-04 →')} MR关闭条件及系统衔接方式不由本页补齐。</p></section>
        <section class="p-quote-fact-group" data-quote-group="c"><h3>C. 关联信息</h3><dl class="p-quote-related"><dt>上游流程</dt><dd>${link('flow','FLOW-P','03-01 普通报价维修 →')}</dd><dt>下游／关联</dt><dd>采购 · 仓库／材料供给 · 现场施工（只表达业务关系）</dd><dt>主要角色</dt><dd>报价员 · 采购 · 仓库 · 施工／师傅；阶段确认及变更审批职责待明确。</dd><dt>主要业务单据</dt><dd>最终成交报价 · MR · 采购PO</dd></dl></section>
        <details open class="p-quote-fact-group p-quote-evidence" data-quote-group="d"><summary>D. 证据与追溯</summary><p>保留原FLOW-MR、节点、Fact、Decision、Source、REQ、PAGE及历史记录。原系统方案或旧齐料说法不作为已实现集成或全项目开工门槛；本页未修改任何底层业务记录。</p>${confirmationRef([11,12])}<p>${latestSourceLink('SOURCE-038／Michael会后确认')}　<a class="file-link" href="${encodeURI('../materials/听记纪要/會議錄製_ECInfo工单定版推进会议2026102603.md')}" target="_blank" rel="noopener">SOURCE-036／会议全文3 ↗</a></p><h4>原流程记录与全部追溯〔保留〕</h4>${flowRecordBody(f)}</details>`)}
    </div>`;
  }
  function tenderWorkbench(f) {
    // Tender display only: acquisition skeleton, not another fulfillment FLOW.
    const audits = [
      ['什么情况进入Tender？','PARTIAL','存在标书／投标取得项目；具体准入仍待核。1/30 P3写过“5万以上工程”，保留历史原话，不据此设当前金额门槛。','SOURCE-004 P3；CONFIRMED-016'],
      ['政府还是其他客户？','PARTIAL','Decision为“主要用于政府”，不是“仅政府”；其他客户的实际实例未找到。','CONFIRMED-016；SOURCE-033 CONFIRM-05'],
      ['谁创建／登记？','OPEN','有新建标书诉求，但没有已确认的唯一登记岗位及授权。','SOURCE-014 P4；C-03'],
      ['谁负责跟进？','PARTIAL','标书组跨部门组成且兼本职；中标后暂拟由标书组负责，用户明确要求客户核实。','SOURCE-029第17项；C-03／15'],
      ['相邻取得方式？','CONFIRMED','邀请报价、自主询价／报价、续保报价等来源已存在；PO直单当前适用性仍待核。','SOURCE-033；冻结02；SOURCE-038'],
      ['哪些核心信息有依据？','PARTIAL','负责人可非必填、日期／具体时间、投标状态及邀请报价关联已有诉求；完整字段、必填与映射未定。','SOURCE-014 P4／7／21／24；C-15'],
      ['截止／递交日期？','PARTIAL','原文要求具体时间、截止时间默认17:00；日期重命名表达需核对，不把投标日期与结果日期混用。','SOURCE-014 P4；C-15'],
      ['是否记录递交结果？','PARTIAL','“已投标”状态及回标骨架有依据；实际递交方式、回执和责任仍OPEN。','SOURCE-014 P6／7；CONFIRMED-016；C-15'],
      ['Tender结果有哪些？','CONFIRMED','工作副本明确待投标、已投标、已中标、未中标、已取消、不投标六种名称；合法转换未因此确认。','SOURCE-014 P7（明确诉求，非客户签批）'],
      ['中标后怎样进入业务？','PARTIAL','按内容进入P／M／M+P；人员、对象与单据交接仍待核，无报价可直接申料，申料不代表放行施工。','CONFIRMED-016；C-03／15'],
      ['是否重新判断P/M/M+P？','OPEN','按实际内容进入对应类型已明确；不等于必须中标后重新分类，也未禁止前期已记录类型。','CONFIRMED-011／016；C-02'],
      ['与普通报价的关系？','PARTIAL','Tender可产生报价，标书组可报价；不等于套用03-01全链或统一进CALL／SR公共池。','CONFIRMED-009；SOURCE-029第06项；10/26适用边界'],
      ['与邀请报价的关系？','PARTIAL','原文要求邀请报价关联／生成标书、两边可标中标；不是同义词，双对象同步与办理边界仍未定。','SOURCE-014 P21／24；SOURCE-033'],
      ['与合同的关系？','PARTIAL','合同编号＋客户名称是全局识别基础；Tender何时关联／建立合同、数量关系未明确。','CONFIRM-10-26-01～03；C-07／09／11'],
      ['是否涉及ECA/ECB？','PARTIAL','政府项目存在另列编号／分类；不是客户主键，不替代合同编号；Tender绑定时点未定。','CONFIRM-10-26-03；C-09'],
      ['未中标／取消怎样结束？','PARTIAL','存在未中标、取消、不投标结果；本次未取得业务。系统关闭、重开、资料留存及关联影响未明确。','SOURCE-014 P7；C-02／13／15'],
      ['原型有哪些偏差？','CONFLICT','自动分类把“维修”关键词归M，与P维修的分类语义有冲突；区域TL默认指派及中标自动改报价／通知开票无完整依据。','prototype/index.html：autoAssignTender／updateTenderStatus'],
      ['其他缺依据的规则？','OPEN','一期范围、正式回标、权限、双对象同步、无报价中标与手工MR关联、结束／重开及编号规则仍未定。','C-01／02／03／09／13／15；Q-018'],
    ];
    const proto = [
      ['Tender登记','PARTIAL','有新建／编辑、客户、金额、附件与类型选项；完整必填规则尚无确认。'],
      ['负责人','PARTIAL','owner非必填符合P4诉求；区域TL筛选／自动选首人仅为实现选择，不能视为标书组责任确认。'],
      ['截止／递交信息','PARTIAL','datetime-local截止时间默认17:00、submittedDate及resultDate；结果更新时补投标日期，不能证明真实递交。'],
      ['投标结果','PARTIAL','六种状态可选；转换限制、回执与关闭机制未验证为业务规则，导出入口被隐藏。'],
      ['中标后业务识别','CONFLICT','autoAssignTender按名称关键词选M/P，含“维修”即偏向M；不是已确认识别算法。'],
      ['P/M/M+P承接','PARTIAL','有tenderCategory；中标沿用关联报价或提示建报价，自动置中单并通知财务；未证明三类完整履约交接。'],
      ['ECA/ECB','NO EVIDENCE','客户／工单代码存在政府前缀；本次未发现Tender专属绑定时点或合同编号映射闭环。'],
    ];
    const src=(path,label)=>`<a class="file-link" href="${encodeURI('../'+path)}" target="_blank" rel="noopener">${esc(label)} ↗</a>`;

    return `<div class="p-quote-workbench tender-workbench">
      <section class="p-quote-process" aria-label="标书办理业务流程"><header><h2>标书办理（Tender，不限政府）｜业务流程</h2><p>中标后可关联报价，也可无报价直接申料（MR）。先查关联 MR，已有申请直接查看，避免重复生成。具体授权细则待客户 C-02/15 确认。</p></header>
        ${branchDiagram('tender')}<div class="tender-refs">${link('flow','FLOW-P','中标转 P 维修 → 03-01')}${link('flow','FLOW-M','中标转 M 保养 → 03-04')}<button class="inline-link" data-view="flows" data-sub="structure:mp">中标转 M+P 组合 → 03-05</button></div><p class="tender-boundary">标书属于商务取得方式，不限政府项目；中标后按内容进入对应 P / M / M+P 履约。<a href="#tender-open">查看未决边界 ↓</a></p>
      </section>
      ${flowKnowledge('中标后可关联报价或直接申料，先查已有 MR，避免重复申请。', ['C-02', 'C-15', 'C-03', 'C-09', 'C-01'], `
        <section class="p-quote-fact-group" data-quote-group="a"><h3>A. 已确认业务结论</h3><p class="p-quote-authority">来源身份分开：已确认Decision、用户说明、客户沟通工作副本诉求；均不等于本次客户正式签批。</p><ul><li>Tender属于业务取得方式；核心业务仍为P／M／M+P。〔SOURCE-033〕</li><li>Tender主要用于政府项目；中标后按业务内容进入M、P或M+P。〔CONFIRMED-016〕</li><li>Tender是报价来源之一；标书组可以制作标书报价。〔CONFIRMED-009；SOURCE-029第06项用户说明〕</li><li>0928工作副本要求负责人非必填、具体截止时间默认17:00、六种投标状态；状态转换与完整字段映射未定。〔SOURCE-014 P4／6／7〕</li><li>邀请报价有关联／生成标书及中标标记诉求；两者不作为同义词。〔SOURCE-014 P21／24〕</li><li>政府ECA／ECB等编号或分类另列；不能取代合同编号＋客户名称的业务识别基础。〔10/26人工确认〕</li></ul></section>
        <section class="p-quote-fact-group" data-quote-group="b" id="tender-open" tabindex="-1"><h3>B. 历史核对记录（现行规则见上图）</h3><p>正式回标、日期字段映射、邀请报价／标书同步与中标后交接：${link('question','C-15','C-15 →')} ${link('question','C-03','岗位授权 →')}；政府编号及合同绑定：${link('question','C-09','C-09 →')}；入口／终态与无报价中标关联：${link('question','C-02','C-02 →')}。一期范围仍见${link('question','C-01','C-01 →')}，未新建或关闭问题。</p><p>历史1/30原文有“5万以上工程”及“中标后新单号”描述；现行适用范围／编号尚未核定，保留追溯，不转成统一准入算法。标书组履约责任是用户候选，待客户核实。</p><details class="tender-audit"><summary>18项事实审查：已知、未决与差异</summary>${audits.map(([q,status,a,source],i)=>`<section data-tender-check="${i+1}"><h4>${String(i+1).padStart(2,'0')} ${esc(q)} ${statusBadge(status)}</h4><p>${esc(a)}</p><small>${esc(source)}</small></section>`).join('')}</details></section>
        <section class="p-quote-fact-group" data-quote-group="c"><h3>C. 关联信息</h3><dl class="p-quote-related"><dt>角色边界</dt><dd>标书组（可报价，跨部门兼本职）；登记授权、中标后责任及履约交接待确认。</dd><dt>关联页面</dt><dd><button class="inline-link" data-view="overview">02业务全景 →</button>${link('flow','FLOW-P','03-01 普通报价维修（参考）→')}${link('flow','FLOW-M','03-04 合同周期保养 →')}<button class="inline-link" data-view="flows" data-sub="structure:mp">03-05 M+P →</button><button class="inline-link" data-view="flows" data-sub="structure:sources">其他商务取得方式 →</button></dd></dl><details class="tender-audit"><summary>Prototype映射差异〔只读代码核对，非业务确认〕</summary><div class="table-wrap"><table><thead><tr><th>能力</th><th>状态</th><th>当前实现／边界</th></tr></thead><tbody>${proto.map(([a,b,c])=>`<tr><td>${esc(a)}</td><td>${esc(b)}</td><td>${esc(c)}</td></tr>`).join('')}</tbody></table></div></details></section>
        <details open class="p-quote-fact-group p-quote-evidence" data-quote-group="d"><summary>D. 证据与追溯</summary><p>原FLOW-TENDER、节点、Fact、Decision、REQ、PAGE及历史记录原样保留；旧“Government”名称和节点不代表仅限政府或当前整链已确认。</p><p>${src('materials/溝通筆記/ec+cs+報價組+會計0928.docx','SOURCE-014／P4、6、7、10、21、24原文')}　${src('materials/听记纪要/纪要_ECInfo-dingtalk項目溝通和demo演示20260130.pdf','SOURCE-004／P3历史标书、门槛及编号描述')}　${src('docs/knowledge/03-business/BUSINESS-CLARIFICATIONS-20261016.md','SOURCE-029／第06、07、17项用户说明')}　${src('docs/knowledge/decisions/DEC-20261025-业务模型确认.md','SOURCE-033／取得方式')}</p>${confirmationRef([1,2,3])}<p>${latestSourceLink()}　${src('prototype/index.html','Prototype源码（仅设计参照）')}</p><p>原型核对位置：openTenderModal、autoAssignTender、updateTenderStatus、createQuotationFromTender；未将实现选择升级为业务结论。</p>${flowRecordBody(f)}</details>`)}</div>`;
  }
  function financeWorkbench(f) {
    // FLOW-FINANCE projection only. No invoice/payment operations or new business policy.
    const audit=[
      ['什么状态进入财务？','PARTIAL','存在资料核对、待开票／欠文件诉求；不是主管完工后的统一后置审批。各业务进入条件及交接责任未齐。','SOURCE-014 P33；CONFIRM-10-26-20'],
      ['必须业务完成后才能开票？','OPEN','普通资料齐备要求与特殊开票诉求均存在；没有全部业务都必须整项完成后开票的统一结论。','SOURCE-014 P33／34；C-03／08'],
      ['未完全完成但已开票？','NO EVIDENCE','本次未找到足够明确的当前业务实例；特殊开票不直接等于允许未完成开票，原型周期账单也不是事实。','SOURCE-014 P34；C-03／14'],
      ['谁发起开票？','PARTIAL','会计部开票有原始描述；工单系统中的申请、审批及特殊授权岗位未完整确认。','SOURCE-004 P4；C-03'],
      ['开票依据什么资料？','PARTIAL','0928列完工纸、照片、客户确认PO；1/30列报价、员工纸、员工相。各业务适用清单与例外仍待核，不能合并为全业务必备包。','SOURCE-014 P33；SOURCE-004 P4；C-08'],
      ['财务需要看什么？','PARTIAL','履约结果、关联报价及相关凭据有依据；完整可见字段、清单、交接和补件责任未定。','CONFIRMED-017；SOURCE-014 P33／38；C-03／08'],
      ['收款怎样记录？','PARTIAL','收款应与业务完成、开票分别跟踪；登记人、字段、权限及账务操作未确认。','CONFIRM-10-26-20；C-06'],
      ['是否允许部分收款？','OPEN','已有部分收款及分配未决主题，没有已选择的处理方案。','C-14'],
      ['是否存在分次收款？','OPEN','分次登记、分配与核销规则未明确；不能从部分收款主题推出完整分次收款制度。','C-06／14'],
      ['M+P金额怎样对应M/P？','OPEN','组合分类与分别履约已明确；金额拆分、单据、票款对应仍未决。','SOURCE-033；C-14'],
      ['折扣怎样处理？','PARTIAL','需要discount已明确，金额还是百分比及组合分摊未确认。','SOURCE-015 P2；C-14'],
      ['冲销怎样处理？','OPEN','冲销／分配及取消、更正对票款的影响未决，没有自动核销或冲销规则。','C-13／14'],
      ['即时维修现场款怎样登记？','PARTIAL','后补报价前已完成现场收款；登记操作及权限仍未决，报价组补记录不等于财务入账。','SOURCE-039；C-06'],
      ['现场款怎样交公司？','OPEN','未确认接款岗位、交款时间、凭据与交接方式。','PENDING-001；C-06'],
      ['怎样对账？','OPEN','对账责任、核对依据、差异及异常处理未确认。','PENDING-001；C-06／14'],
      ['发票关联哪个对象？','PARTIAL','正常发票主要关联报价；描述需合同编号、PO、PM period。并不定义唯一外键或全业务对象基数。','CONFIRMED-017；SOURCE-014 P38'],
      ['收款关联哪个对象？','PARTIAL','正常收款主要关联报价业务；如何对应发票、合同、工单及部分款项未完整确认。','CONFIRMED-017；C-06／14'],
      ['CP/SR/PO/报价哪些交财务？','PARTIAL','有CP、照片、客户确认PO及历史报价／员工纸／照片依据；SR按上游业务保留，不据此指定全部财务必需件。客户PO不等同采购PO。','SOURCE-014 P33；SOURCE-004 P4；C-08'],
      ['车资／费用怎样进资料？','PARTIAL','费用关联工作工单，可在SR／CP现场填并后补改，Taxi必须收据；报销、入账、财务交接和其他交通收据规则未定。','CONFIRM-10-26-19；C-06／08／13'],
      ['财务影响P/M/M+P完成吗？','CONFIRMED','业务、开票、收款独立；不以票款作为统一完工条件或反向阻止主管确认。M／M+P整体完成本身仍有未决。','CONFIRMED-017；CONFIRM-10-26-20；SOURCE-033'],
    ];
    const proto=[
      ['业务完成状态','PARTIAL','工单有完成与主管确认；requiresCompletionPaper把成交M/P/M+P一律用CP，与M每次SR范围不符。'],
      ['开票状态','PARTIAL','有发票、普通待开票与合同周期账单；+30天到期默认与0928两日期默认当天不符。'],
      ['收款状态','PARTIAL','markAsPaid按发票全额建收款记录；不是已经确认的全额／核销政策。'],
      ['三者是否独立','CONFLICT','工单状态、发票和收款记录分开存在，但invoice.status从已开具改成已收款，票款语义混用；不能认作三套状态闭环。'],
      ['财务资料交接','PARTIAL','getQuotationMissingDocs有CP／PO／照片检查；照片以任意附件判断，免拍及全业务CP门槛没有完整适用确认。'],
      ['现场收款','PARTIAL','通用登记要求先选已开具发票；未见与03-02已现场收款的专属登记闭环，存在重复登记／收款风险，不认定已发生重复收款。'],
      ['部分／分次收款','MISSING','当前markAsPaid金额只读、按整张发票金额登记并标已收款；未见该入口部分／分次余额处理。'],
      ['M+P金额关系','NO EVIDENCE','未找到已核定的M/P组合金额映射；现有金额实现不能替代C-14业务决定。'],
      ['车资／收据','PARTIAL','SR／CP有transportFee，部分文案供HR报销；未证明Taxi收据与财务交接、后补明细闭环。'],
    ];
    const src=(path,label)=>`<a class="file-link" href="${encodeURI('../'+path)}" target="_blank" rel="noopener">${esc(label)} ↗</a>`;

    return `<div class="p-quote-workbench finance-workbench">
      <section class="p-quote-process"><header><h2>财务处理</h2><p>业务完工、开票与收款分别跟踪，缺件可补交或填写原因申请特批。</p></header>
        ${financeDiagram()}
      </section>
      ${flowKnowledge('业务完成、开票与收款分别跟踪，未收款不阻止业务完成。', ['C-06', 'C-14', 'C-03', 'C-08', 'C-13'], `
        <section class="p-quote-fact-group" data-quote-group="a"><h3>A. 已确认业务结论</h3><p class="p-quote-authority">已确认Decision、Michael人工确认与客户沟通工作副本分开标识；不提升为客户正式签批。</p><ul><li>业务完成与开票、收款独立，票款状态分别跟踪，不用收款阻止工单或业务完成。〔CONFIRMED-017；10/26-20〕</li><li>正常发票和收款主要关联报价业务；这不是全业务唯一关联模型。〔CONFIRMED-017〕</li><li>0928提出CP、照片、客户确认PO齐备才待开票，否则欠文件；特殊开票、低额开票需要原因。各业务适用及授权仍待确认。〔SOURCE-014 P33／34／39〕</li><li>即时维修后补报价前已完成现场收款；报价组补记录不再接受、中单或收款，已收款不等于已开票。〔SOURCE-039〕</li><li>车资关联工作工单，可在SR／CP填写并后补明细；Taxi必须收据，不扩为所有交通方式。〔CONFIRM-10-26-19〕</li><li>M+P分别引用M／P履约，整体结束仍OPEN；不从票款推导整单业务完成。〔SOURCE-033；现有03-05边界〕</li></ul></section>
        <section class="p-quote-fact-group" data-quote-group="b" id="finance-open" tabindex="-1"><h3>B. 历史核对记录（现行规则见上图）</h3><ul><li>现场款登记、交款、对账和权限：${link('question','C-06','C-06 →')} ${link('decision','PENDING-001','原Pending →')}</li><li>各业务资料清单、补件与交付：${link('question','C-08','C-08 →')}；特殊开票授权：${link('question','C-03','C-03 →')}。</li><li>M+P金额、折扣、部分／分次款及冲销：${link('question','C-14','C-14 →')}；重开／变更对票款影响：${link('question','C-13','C-13 →')}。</li></ul><p>1/30原记录由采购部专人整理报价／员工纸／员工相交会计；现行资料交接责任和0928客户PO等适用清单尚未统一。保留两处依据，不擅自选择统一责任人或必备资料包。</p><details class="finance-audit"><summary>20项事实审查：已知与未决</summary>${audit.map(([q,status,a,source],i)=>`<section data-finance-check="${i+1}"><h4>${String(i+1).padStart(2,'0')} ${esc(q)} ${statusBadge(status)}</h4><p>${esc(a)}</p><small>${esc(source)}</small></section>`).join('')}</details></section>
        <section class="p-quote-fact-group" data-quote-group="c"><h3>C. 关联信息</h3><dl class="p-quote-related"><dt>角色边界</dt><dd>主管确认业务结果；财务独立跟踪票款；师傅涉及现场资料／款项，报价组涉及即时维修后补记录。交款接收、资料交接及例外批准岗位未定。</dd><dt>资料边界</dt><dd>CP／照片／客户确认PO、历史报价及员工纸相片有依据；合同／客户识别、SR、现场款和费用资料按业务关联，完整财务清单待核。</dd><dt>关联流程</dt><dd>${link('flow','FLOW-P','03-01 普通报价维修 →')}${link('flow','FLOW-INSTANT','03-02 即时维修 →')}${link('flow','FLOW-M','03-04 合同周期保养 →')}<button class="inline-link" data-view="flows" data-sub="structure:mp">03-05 M+P →</button></dd></dl><details class="finance-audit"><summary>Prototype差异〔只读代码审查〕</summary><div class="table-wrap"><table><thead><tr><th>能力</th><th>状态</th><th>当前实现及边界</th></tr></thead><tbody>${proto.map(([a,b,c])=>`<tr><td>${esc(a)}</td><td>${esc(b)}</td><td>${esc(c)}</td></tr>`).join('')}</tbody></table></div></details></section>
        <details open class="p-quote-fact-group p-quote-evidence" data-quote-group="d"><summary>D. 证据与追溯</summary><p>保留原FLOW-FINANCE、FIN节点、Fact、Decision、REQ、PAGE与历史记录；原四节点顺序不代表所有业务必须同序或主管完工后自动开票收款。</p>${confirmationRef([15,16,19,20])}<p>${latestSourceLink()}　${src('docs/knowledge/decisions/DEC-20261026-客户业务确认补充.md#instant-followup-20261027','SOURCE-039／即时维修已答与未答边界')}　${src('materials/溝通筆記/ec+cs+報價組+會計0928.docx','SOURCE-014／P33～39会计原文')}　${src('materials/溝通筆記/ec原型+倉庫+cr0930.docx','SOURCE-015／P2折扣诉求')}　${src('materials/听记纪要/纪要_ECInfo-dingtalk項目溝通和demo演示20260130.pdf','SOURCE-004／P4历史资料交接')}　${src('prototype/index.html','Prototype源码（仅设计参照）')}</p><p>原型核对：requiresCompletionPaper、getFinancePendingQuotations、getQuotationMissingDocs、generateContractBillingItems、createInvoice、markAsPaid。未操作原型、未验证实际账务或外部同步。</p>${flowRecordBody(f)}</details>`)}</div>`;
  }
  function exceptionsWorkbench() {
    return `<div class="p-quote-workbench exc-workbench">
      <section class="p-quote-process" aria-label="四类异常闭环业务流程">
        <header><h2>异常闭环（丢单／撤单／改料／退款）｜业务流程</h2><p>未中单直接归档。中单后撤单、改料或退款须关联原单留痕。</p></header>
        ${exceptionsDiagram()}
      </section>
      ${flowKnowledge('丢单或未中标直接归档，撤单、改料与退款须保留原始记录。', ['C-13', 'OPEN-10-26-01', 'C-14'], `
        <section class="p-quote-fact-group" data-quote-group="a">
          <h3>A. 已明确的处理边界</h3>
          <ul>
            <li><strong>丢单／未中标（已闭环）</strong>：报价客户拒绝（03-01）或标书未中标／取消／不投标（03-07）直接归档关闭，不生成 MR、不派工、不进入财务待开票。</li>
            <li><strong>中单后改料（P0 未决）</strong>：业务上真实存在，严禁在未定方案前强行覆写原已发出的采购 PO 或覆盖历史报价版本。</li>
            <li><strong>票款独立原则</strong>：撤单或退款与业务完工分开留痕，财务需保留发票、贷项通知单（Credit Note）与收款冲销记录。</li>
          </ul>
        </section>
        <section class="p-quote-fact-group" data-quote-group="b" id="exc-open" tabindex="-1">
          <h3>B. 待香港客户拍板的 3 组异常细则</h3>
          <ul>
            <li><strong>撤单与重开</strong>：中单或派工后谁有权撤单？已采购材料与师傅排程如何联动处理？${link('question','C-13','查看 C-13 →')}</li>
            <li><strong>中单后改料（OPEN-10-26-01）</strong>：增减料是改原报价/原 MR，还是新建补充单？已下 PO 如何处理？${link('question','OPEN-10-26-01','查看 OPEN-10-26-01 →')}</li>
            <li><strong>退款、红冲与部分收款冲销</strong>：Credit Note 与退款审批、组合单退款分摊怎么算？${link('question','C-14','查看 C-14 →')}</li>
          </ul>
        </section>
        <section class="p-quote-fact-group" data-quote-group="c">
          <h3>C. 关联流程</h3>
          <dl class="p-quote-related">
            <dt>关联主流程</dt>
            <dd>${link('flow','FLOW-P','03-01 普通报价维修 →')}${link('flow','FLOW-TENDER','03-07 标书办理 →')}${link('flow','FLOW-MR','MR／材料供给 →')}${link('flow','FLOW-FINANCE','财务处理 →')}</dd>
          </dl>
        </section>`, '相关规则与待确认')}
    </div>`;
  }
  function flowsView() {
    const structure = state.sub.startsWith('structure:') ? state.sub.slice(10) : '';
    const f = structure ? null : findFlowBySub() || maps.flows.get('FLOW-P');
    const selected = structure ? 'structure:' + structure : f?.id || '';
    let body;
    if (structure) body = structure === 'call' ? callWorkbench() : structure === 'mp' ? combinationWorkbench() : structure === 'exceptions' ? exceptionsWorkbench() : flowStructureView(structure);
    else if (f) { state.flow = f.id; body = f.id === 'FLOW-P' ? ordinaryQuoteWorkbench(f) : f.id === 'FLOW-INSTANT' ? instantRepairWorkbench(f) : f.id === 'FLOW-CM' ? emergencyRepairWorkbench(f) : f.id === 'FLOW-M' ? maintenanceWorkbench(f) : f.id === 'FLOW-MR' ? materialSupplyWorkbench(f) : f.id === 'FLOW-TENDER' ? tenderWorkbench(f) : f.id === 'FLOW-FINANCE' ? financeWorkbench(f) : flowRelationNotice(f) + flowRecordBody(f); }
    const pendingCount = ({'structure:call':4,'FLOW-TENDER':5,'FLOW-P':2,'FLOW-INSTANT':2,'FLOW-CM':4,'FLOW-M':2,'structure:mp':2,'FLOW-MR':3,'FLOW-FINANCE':5,'structure:exceptions':3})[selected];
    const status = pendingCount ? `已内部定版 · ${pendingCount}项待客户签批` : ({CONFIRMED:'已确认',PARTIAL:'部分确认',OPEN:'待确认'})[f?.factStatus] || '待确认';
    return `<div class="view flows-workspace"><div class="flows-layout">${flowSideDirectory(selected)}<div class="flows-detail">${versionedDiagram(selected, `<span class="review-chip" data-result="${status}">${status}</span>` + body)}</div></div></div>`;
  }
  function flowRecordBody(f) {
    const original = f;
    f = displayFlow(f);
    const reqs = D.requirements.filter(r => r.flowIds.includes(f.id));
    const questionItems = activeQuestions.filter(q => q.flowIds?.includes(f.id));
    const source = [...new Set([...f.sourceFileIds, ...f.decisionIds.flatMap(id => maps.decisions.get(id)?.sourceFileIds || [])])];
    const prd = [...new Set(reqs.flatMap(r => r.prdFileIds))];
    const pageIds = [...new Set(reqs.flatMap(r => r.pageIds))];
    return `<div class="flows-record">${panel('现有流程记录 · ' + flowDisplayName(f), `<div class="flow-meta"><div><strong>业务目的</strong><p>${esc(f.purpose)}</p></div><div><strong>触发条件</strong><p>${esc(f.trigger)}</p></div><div><strong>事实状态</strong><p>${statusBadge(f.factStatus)}</p></div></div>${f!==original?`<p class="sync-inline-note">按10/26人工确认修正当前展示，整体仍PARTIAL；下列处理标签不是批准的完整状态字典。${latestSourceLink()}</p>${['FLOW-P','FLOW-M','FLOW-INSTANT'].includes(f.id)?`<p class="sync-inline-note">现场任务：合同编号、客户名称、地址、联系人／电话、工作内容；特殊要求写工作内容。车资关联本次工单，可在SR／CP现场填写、后续补改；Taxi必须收据，其他交通未确认同样要求。</p>`:''}`:''}<p class="flow-instruction">按角色 → 动作 → 状态 → 下一角色阅读。点击节点可查看当前确认依据及原历史记录。</p>${f.id === 'FLOW-FINANCE' ? financeConfirmationUnits(f) : flowNodes(f)}`, f.summary)}
      <div class="detail-columns">${panel('参与角色与关键阶段', `<h3>参与角色</h3><div class="tag-wrap">${f.roles.map(role => `<span class="chip">${esc(role)}</span>`).join('')}</div><h3>阶段描述${f!==original?'（非批准状态字典）':''}</h3><div class="tag-wrap">${f.keyStates.map(s => `<span class="chip">${esc(s)}</span>`).join('')}</div>`)}${panel('业务依据与待确认', `${f!==original?`<h3>当前10/26人工确认</h3>${confirmationRef([...new Set(f.nodes.flatMap(n=>n.confirmationIds||[]))])}<p class="sub">下面保留旧Fact／Decision，不自动覆盖最新确认或关闭冲突。</p>`:''}<h3>原Fact</h3>${refs('fact', f.factIds)}<h3>原Decision</h3><div class="ref-stack">${f.decisionIds.map(id => { const d = maps.decisions.get(id); return `<div>${link('decision', id)} ${esc(d?.title || '')}</div>` }).join('')}</div><h3>Open Question</h3>${questionItems.length ? questionsList(questionItems) : '<span class="empty-ref">当前场景无单独登记问题；通用问题见事实库</span>'}${f.openDecisionIds.length ? refs('decision', f.openDecisionIds) : ''}`)}</div>
      <div class="detail-columns">${panel('关联事实来源', (f!==original?`<p>${latestSourceLink('SOURCE-038／Michael会后人工确认')}</p><p class="sub">原始三份全文与三份AI纪要可从该文件或A证据页追溯；下方为原历史来源。</p>`:'')+fileRefList(source))}${panel('关联需求与设计', `<h3>功能需求 ${reqs.length}</h3>${refs('requirement', reqs.map(r => r.id))}<h3>PRD</h3>${fileRefList(prd)}<h3>原型页面</h3>${refs('page', pageIds)}<p class="sub">关联只表示可追溯的主题对应；原型行为是否对齐当前决策仍待核验。</p>`)}</div>
      ${f!==original?`<details class="flows-record-history"><summary>10/26修正前的完整流程记录与节点〔历史〕</summary><p>保留旧FLOW／节点及追溯，不以历史岗位、全料门槛或旧状态标签覆盖本次人工确认。</p><p>${esc(original.summary)}</p>${flowNodes(original)}</details>`:''}<details class="flows-record-history"><summary>历史业务核对记录</summary>${clarificationPanel()}</details>
    </div>`;
  }
  function reqTable(list) { return `<div class="table-wrap"><table><thead><tr><th>REQ</th><th>功能需求</th><th>模块</th><th>状态</th><th>流程</th><th>PRD / 原型</th></tr></thead><tbody>${list.map(r => `<tr><td>${link('requirement', r.id, r.id + ' / ' + r.legacyId)}</td><td>${esc(r.title)}</td><td>${esc(r.module)}</td><td>${statusBadge(r.status)}</td><td>${refs('flow', r.flowIds)}</td><td>${r.prdFileIds.length ? 'PRD ' + r.prdFileIds.length : 'UNLINKED PRD'} · ${r.pages.length ? 'PAGE ' + r.pages.length : 'UNLINKED PROTOTYPE'}</td></tr>`).join('')}</tbody></table></div>`; }
  function designView() {
    const sub = state.sub || '功能清单';
    const toolbar = `<div class="toolbar"><select id="module-filter"><option value="">全部模块</option>${D.moduleNames.map(m => `<option value="${esc(m)}" ${state.module === m ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select><span class="sub">需求状态 OPEN 表示原确认栏仍待确认</span></div>`;
    if (sub === '功能清单') return `<div class="view">${U?'<p class="sync-inline-note">原型确认仍阻塞；以下为历史功能关联，原型需按10/26事实重新审查。本轮未改原型，历史检查不代表整链通过。</p>':''}${panel('功能清单', `${toolbar}${reqTable(D.requirements.filter(r => !state.module || r.module === state.module))}`, '80 项历史功能需求，保留原 REQ/F 编号与原确认状态')}</div>`;
    const kind = sub === 'Testing' ? 'Testing' : sub;
    const fs = D.files.filter(f => f.category === kind);
    const overview = D.deliverables.find(d => d.kind === kind);
    return `<div class="view">${U && kind === 'Prototype' ? '<p class="sync-inline-note">原型确认仍阻塞；原型需按10/26事实重新审查。本轮未修改原型，也没有整链测试通过记录。</p>' : ''}${panel(kind, `<div class="coverage-intro">${statusBadge(overview.status, true)} <span>${fs.length} 个文件 · ${esc(overview.note)}</span></div>${fs.length ? `<div class="artifact-list">${fs.map(f => `<div>${link('file', f.id, f.name)}<small class="path">${esc(f.projectPath)}</small><span>${statusBadge(f.deliveryStatus, true)}</span></div>`).join('')}</div>` : '<div class="missing-box">MISSING：项目中未识别到正式对应文件。</div>'}`, '资料存在、范围覆盖与验收状态独立记录')}
      ${kind === 'Prototype' ? panel('原型整改与回归', `<p>历史回归记录 ${D.prototypeRegression?.passed || 0}/${D.prototypeRegression?.total || 0}；本轮没有复测全链，不计当前PASS。10/12入口复核和16个UAT草案见本批资料。</p>${fileRefList([fileIdByPath('docs/review/prototype-remediation/REMEDIATION-RESULT.md'),fileIdByPath('docs/review/prototype-remediation/evidence/regression-results.json')].filter(Boolean))}`) + panel('原型页面地图', `<div class="page-grid">${D.pages.map(p => `<button data-kind="page" data-id="${p.id}"><strong>${esc(p.id)} · ${esc(p.name)}</strong><small>${esc(p.key)} · ${p.requirementIds.length} 条需求</small></button>`).join('')}</div>`, '点击页面可反查 REQ → Flow → Decision → Fact → Source') : ''}
      ${panel('模块主题关联', `<div class="module-grid">${D.moduleNames.map(m => { const items = D.requirements.filter(r => r.module === m); const linked = items.filter(r => r.flowIds.length).length; return `<button class="module-card" data-view="design" data-sub="功能清单" data-module="${esc(m)}"><h3>${esc(m)}</h3><p>${linked}/${items.length} 需求已关联当前场景</p>${statusBadge(linked === items.length ? 'PARTIAL' : 'DRAFT', true)}</button>` }).join('')}</div>`, '仅统计知识关联，不代表功能实现')}</div>`;
  }
  // 04 V1 only. Business facts and legacy REQs are read-only references, never rewritten here.
  function requirementV1Badge(value) { return `<span class="req-v1-badge" data-maturity="${esc(value)}">${esc(value)}</span>`; }
  function requirementV1Table(headers, rows) {
    return `<div class="table-wrap req-v1-table"><table><thead><tr>${headers.map(h=>`<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map((cell,i)=>`<td data-column="${esc(headers[i])}">${cell}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  }
  function requirementV1Basis(numbers) {
    return `<span class="req-v1-basis">${numbers.map(n=>`<a href="${encodeURI('../'+U.sourcePath)}#confirm-10-26-${String(n).padStart(2,'0')}" target="_blank" rel="noopener">10/26-${String(n).padStart(2,'0')}</a>`).join(' · ')}</span>`;
  }
  function requirementV1Questions(ids) { return ids.map(id=>link('question',id)).join(' · '); }
  function requirementV1Section(title, body, id='') { return `<section class="panel req-v1-section"${id?` id="${esc(id)}"`:''}><h3>${esc(title)}</h3>${body}</section>`; }
  const pageTitles = {'09':'内部一体化仓库','11':'紧急维修与标书','12':'通用规则与验收'};
  const pageSummary = [
    ['一期范围按 12/19 决议执行，12/24 补充五项内部决策。','业务、移动单据、财务与权限统计纳入一期。','C-01 范围签字及各模块细则'],
    ['用客户与合同识别业务，关联工单、单据和票款。','共用对象和关系，保留来源编号。','C-09 编号样张'],
    ['岗位权限与业务状态分开维护。','按岗位控制操作，业务完成与票款独立。','C-02 终态、C-03 授权名单'],
    ['用合同编号与客户名称检索，新客先建档。','一客可有多份合同。','C-09 编号及前缀'],
    ['客服受理后由主管分流，紧急不自动派工。','自行解决、报价或上门。','C-03 夜班跨区权限'],
    ['报价员接手后跟进版本和中单。','成交版本生成材料申请。','C-13 中单后变更'],
    ['师傅提交最终 CP 即完工，无需主管审批。','移动单据支持返修可选关联原单，缺签须说明。','C-08 打印、交付及补证'],
    ['按合同排期，每次服务独立提交 SR。','本次服务完成与整份合同完成分开。','C-10 首尾期和改期'],
    ['组合业务分别跟进维修与保养。','保养转维修不自动变为组合业务。','C-14 票款分摊'],
    ['内部仓库按批次备料，主管决定阶段派工。','支持多笔采购和分批到货，不恢复外部仓库通。','C-04 放行岗位与凭据'],
    ['开票、收款与业务完成独立记录。','人工冲销或红字留痕，暂缓 Peachtree 自动对接。','C-14 分摊与会计回执'],
    ['紧急维修和投标均纳入一期。','中标转交并防重复领料、派单。无报价直接 PO 暂缓。','C-05 撞期协调、C-03／15 交接授权'],
    ['统一编号、附件、通知与验收规则。','纳入权限与统计报表，外部自动邮件和短信暂缓。','C-09 编号、C-12 归档权限']
  ];
  // D-02 also supersedes references in maintenance, combination and finance.
  const completionRefs=[
    ['04-06-I','pFulfillment','action'],['04-06-J','pFulfillment','result'],
    ['04-06-K','pFulfillment','action'],['04-07-G','mService','action'],
    ['04-08-D','mpControl','action'],['04-10-B','financeHandoff','result']
  ];
  function pageChanges(id){
    if(id==='00')return prdDecisions;
    return clauseChanges().filter(c=>c.clause.startsWith('04-'+id+'-'));
  }
  function requirementV1Overview(R) {
    const index=(id,label)=>`<button class="inline-link" data-view="requirements" data-sub="v1:${id}">${esc(label)}</button>`;
    return `<h2>一期范围矩阵</h2><p>${index('06','师傅移动单据 ↗')} · ${index('12','统计报表 ↗')}</p>
      ${requirementV1Table(['需求域','一期范围与暂缓事项','待客户确认'],R.pages.slice(1).map(p=>[
        index(p.id,'04-'+p.id+' '+p.title),...pageSummary[Number(p.id)].slice(1).map(esc)]))}
      <p>另行暂缓借用、升降设备及无报价直接 PO。宜搭仓库通仅供字段参考。</p>
      <h2>修订总表 · 12/24</h2>
      ${prdDecisions.map(c=>revisionComparison(R,c)).join('')}
      <p><a href="data/requirements-v1.json">V1 维护源 ↗</a> · <a href="../docs/review/project-work/WORK-REGISTER.json">内部工作记录 ↗</a></p>`;
  }
  function requirementV1Objects(R) {
    return `<h2>核心对象与关系</h2><p class="req-v1-boundary">只表达已有依据的逻辑关系，不决定数据库表、技术ID或全表外键。</p>
      <div class="req-v1-relations">${R.objectModel.relations.map(r=>`<div class="req-v1-relation"><strong>${esc(r.from)}</strong><span><b>${esc(r.cardinality)}</b></span><strong>${esc(r.to)}</strong><p>${esc(r.meaning)} ${requirementV1Basis(r.basis)}</p></div>`).join('')}</div>
      ${requirementV1Section('识别原则',`<ul>${R.objectModel.principles.map(s=>`<li>${esc(s)}</li>`).join('')}</ul>`)}
      ${requirementV1Section('其他已有关系与未决边界',requirementV1Table(['关系','已有依据','OPEN'],R.objectModel.otherRelations.map(r=>[esc(r.relation),esc(r.known)+'<br>'+requirementV1Basis(r.basis),esc(r.open)])))}
      <button class="inline-link" data-view="requirements" data-sub="v1:03">查看04-03客户与合同识别需求 →</button>`;
  }
  function requirementV1States(R) {
    const S=R.stateAndPermission;
    return `<h2>状态与权限</h2><p class="req-v1-boundary">本轮只建立框架，不定义完整状态枚举，不编写其他业务域需求。</p>
      ${requirementV1Section('状态边界',`<ul>${S.principles.map(s=>`<li>${esc(s)}</li>`).join('')}</ul><div class="req-v1-object-list">${S.objects.map(o=>`<span>${esc(o)}</span>`).join('')}</div><p class="sub">以上对象分别定义状态；旧REQ-001的七状态不是V1基线。${requirementV1Questions(['C-02','C-04'])}</p>`)}
      ${requirementV1Section('权限结构：对象 × 角色 × 动作 × 数据范围',requirementV1Table(['对象','角色／动作','数据范围','依据／OPEN'],S.permissions.map(p=>[esc(p.object),esc(p.role)+'<br>'+esc(p.action),esc(p.scope),esc(p.status)+'<br>'+(p.basis.length?requirementV1Basis(p.basis):requirementV1Questions(['C-03']))])))}
      <p class="sub">${esc(S.boundary)}</p>`;
  }
  function requirementV1Customer(R) {
    const C=R.customerContract;
    const evidence=R.sources.map(s=>`<div class="req-v1-source"><a href="${encodeURI('../'+s.path)}${s.anchor?'#'+s.anchor:''}" target="_blank" rel="noopener">${esc(s.id)} · ${esc(s.title)} ↗</a><small>${esc(s.identity)} ${esc(s.locator||'')}</small></div>`).join('');
    return `<h2>客户与合同识别</h2>
      ${requirementV1Section('① 需求摘要',`<p class="req-v1-lead">${esc(C.goal)}</p><p>${requirementV1Badge(C.maturity)} <strong>${esc(C.maturityLabel)}</strong> · ${esc(C.reviewStatus)} · ${esc(C.customerApproval)}</p><p class="sub">${esc(C.factBoundary)}</p>`)}
      ${requirementV1Section('② 业务依据',`<p>当前采用Michael会后确认 ${requirementV1Basis(C.basis)}；不是客户正式签批，也不是原型规则批准。</p><div class="req-v1-links"><button class="inline-link" data-view="flows" data-sub="structure:call">03-06 CALL当前业务基线 →</button><button class="inline-link" data-view="overview">02业务全景 →</button><button class="inline-link" data-kind="current-business-overview">最新版00 →</button></div><details class="req-v1-evidence"><summary>原始沟通、Decision及适用边界</summary>${evidence}</details>`)}
      ${requirementV1Section('③ 系统行为',requirementV1Table(['行为','角色／前置','系统结果','依据／验收'],C.behaviors.map(b=>[
        `<strong>${esc(b.id.slice(-1))} · ${esc(b.title)}</strong><p>${esc(b.action)}</p>${clauseRevisions(R,b.id)}`,esc(b.role)+'<p>'+esc(b.precondition)+'</p>',esc(b.result),requirementV1Basis(b.basis)+'<br>'+b.acceptanceIds.map(id=>`<a href="#req-v1-${id}">${esc(id)}</a>`).join(' · ')
      ]))+'<p class="sub">A～F是04-03内部行为单元，不创建新的全局REQ编号。对象关系改变不等于新增维护岗位授权。</p>')}
      ${requirementV1Section('④ 规则、字段与权限',requirementV1Table(['对象／字段','含义及要求','依据身份'],C.fields.map(f=>[
        '<strong>'+esc(f.object)+'</strong><br>'+esc(f.field),esc(f.meaning)+'<p>'+esc(f.requirement)+'</p>',esc(f.identity)+(f.basis.length?'<br>'+requirementV1Basis(f.basis):'')
      ]))+`<h4>动作授权</h4>`+requirementV1Table(['角色','动作','边界／OPEN'],C.permissions.map(p=>[esc(p.role),esc(p.action)+'<br>'+esc(p.status),esc(p.boundary)+'<br>'+requirementV1Questions(p.openIds)])))}
      ${requirementV1Section('⑤ 当前OPEN与范围边界',`<div class="req-v1-open-list">${C.opens.map(o=>`<article><strong>${esc(o.title)}</strong><p>${esc(o.impact)}</p>${requirementV1Questions(o.ids)}</article>`).join('')}</div><p class="sub">C-04只阻塞阶段材料交接，不阻塞本页。完整政府枚举、维护授权及后续任务自动建立不在本轮定案。</p>`)}
      ${requirementV1Section('⑥ Prototype映射与验收',`<p class="req-v1-boundary">${esc(C.prototypeBoundary)}</p>`+requirementV1Table(['能力','只读映射结果','对应行为／验收'],C.prototype.map(p=>[
        '<strong>'+esc(p.capability)+'</strong><br>'+esc(p.status),esc(p.current)+'<small class="req-v1-code">'+esc(p.path)+' · '+esc(p.locator)+'</small>',esc(p.target)
      ]))+`<h4>可测试验收条件</h4><p class="sub">以下仅完成需求定义，全部待执行。未整改Prototype、未进行产品验收。</p><div class="req-v1-acceptance">${C.acceptance.map(a=>`<article id="req-v1-${a.id}"><header><strong>${esc(a.id)} ${esc(a.title)}</strong><span>${esc(a.status)}</span></header><dl><dt>Given</dt><dd>${esc(a.given)}</dd><dt>When</dt><dd>${esc(a.when)}</dd><dt>Then</dt><dd>${esc(a.then)}</dd></dl><p class="sub">边界：${esc(a.boundary)}</p></article>`).join('')}</div>
        <h4>旧REQ → 当前表达</h4><p class="sub">旧119条数据及状态不改。本页维护当前表达，下列仅为追溯；旧REQ其他范围没有被全部迁移或批准。</p>`+requirementV1Table(['旧REQ','当前行为／OPEN','适用范围'],C.legacyMappings.map(m=>[
          link('requirement',m.id),m.targets.map(id=>id.startsWith('C-')?link('question',id):esc(id)).join(' · '),esc(m.note)
        ]))+`<p><a href="${encodeURI('../'+R.sourcePath)}" target="_blank" rel="noopener">需求维护原文 ↗</a></p>`)}
    `;
  }
  function requirementV1Call(R) {
    const C=R.callIntake;
    const evidence=R.sources.filter(s=>['SOURCE-038','SOURCE-035','BASELINE','OPEN'].includes(s.id)).map(s=>`<div class="req-v1-source"><a href="${encodeURI('../'+s.path)}${s.anchor?'#'+s.anchor:''}" target="_blank" rel="noopener">${esc(s.id)} · ${esc(s.title)} ↗</a><small>${esc(s.identity)} ${esc(C.sourceHints[s.id]||s.locator||'')}</small></div>`).join('');
    return `<h2>CALL受理与分流</h2>
      ${requirementV1Section('① 需求摘要',`<p class="req-v1-lead">${esc(C.goal)}</p><p>${requirementV1Badge(C.maturity)} <strong>${esc(C.maturityLabel)}</strong> · ${esc(C.reviewStatus)} · ${esc(C.customerApproval)}</p><p class="sub">${esc(C.factBoundary)}</p><button class="inline-link" data-view="requirements" data-sub="v1:03">合同搜索与业务上下文：引用04-03 →</button>`)}
      ${requirementV1Section('② 业务依据',`<p>当前采用Michael会后确认 ${requirementV1Basis(C.basis)} 及03-06业务基线；不是客户正式签批。</p><div class="req-v1-links"><button class="inline-link" data-view="flows" data-sub="structure:call">03-06 CALL受理与分流 →</button><button class="inline-link" data-view="overview">02业务全景 →</button><button class="inline-link" data-view="requirements" data-sub="v1:01">04-01对象关系 →</button><button class="inline-link" data-view="requirements" data-sub="v1:02">04-02状态与权限 →</button></div><details class="req-v1-evidence"><summary>原始沟通、Decision及未决依据</summary>${evidence}</details>`)}
      ${requirementV1Section('③ 系统行为',requirementV1Table(['行为','角色／前置','系统结果与边界','依据／验收'],C.behaviors.map(b=>[
        `<strong>${esc(b.id.slice(-1))} · ${esc(b.title)}</strong><p>${esc(b.action)}</p>${clauseRevisions(R,b.id)}`,esc(b.role)+'<p>'+esc(b.precondition)+'</p>',esc(b.result)+'<p>'+esc(b.boundary)+'</p>'+(b.requirementOrigin?'<small>'+esc(b.requirementOrigin)+'</small>':''),requirementV1Basis(b.basis)+'<br>'+b.acceptanceIds.map(id=>`<a href="#req-v1-${id}">${esc(id)}</a>`).join(' · ')
      ]))+'<p class="sub">'+esc(C.behaviorNote)+'</p>')}
      ${requirementV1Section('④ 规则与数据',`<h4>对象与交接关系</h4>`+requirementV1Table(['对象关系','基数','已有依据／OPEN'],C.relations.map(r=>[
        esc(r.from)+' → '+esc(r.to),esc(r.cardinality),esc(r.meaning)+'<br>'+requirementV1Basis(r.basis)+(r.openIds.length?'<br>'+requirementV1Questions(r.openIds):'')
      ]))+`<h4>业务节点与方向，不是状态枚举</h4><p>${esc(C.stateBoundary)}</p><h4>必要数据</h4>`+requirementV1Table(['对象／字段','含义与要求','依据身份'],C.fields.map(f=>[
        '<strong>'+esc(f.object)+'</strong><br>'+esc(f.field),esc(f.meaning)+'<p>'+esc(f.requirement)+'</p>',esc(f.identity)+(f.basis.length?'<br>'+requirementV1Basis(f.basis):'')
      ]))+`<h4>角色 × 动作 × 数据范围</h4>`+requirementV1Table(['角色','动作','边界／OPEN'],C.permissions.map(p=>[
        esc(p.role),esc(p.action)+'<br>'+esc(p.status),esc(p.boundary)+'<br>'+requirementV1Questions(p.openIds)
      ])))}
      ${requirementV1Section('⑤ 未决与异常',`<div class="req-v1-open-list">${C.opens.map(o=>`<article><strong>${esc(o.title)}</strong><p>${esc(o.impact)}</p>${requirementV1Questions(o.ids)}</article>`).join('')}</div><p class="sub">未新增或关闭OPEN；不新增重复CALL自动识别，不默认创建任务，不定义关闭／重开方案。C-04材料交接不阻塞本页受理与接口需求整理。</p>`)}
      ${requirementV1Section('⑥ Prototype映射与验收',`<p class="req-v1-boundary">${esc(C.prototypeBoundary)}</p>`+requirementV1Table(['检查项','只读映射结果','需求对应'],C.prototype.map(p=>[
        '<strong>'+esc(p.capability)+'</strong><br>'+esc(p.status),esc(p.current)+'<small class="req-v1-code">'+esc(p.path)+' · '+esc(p.locator)+'</small>',esc(p.target)
      ]))+`<h4>可测试验收条件</h4><p class="sub">全部待执行。AC-CALL-06只验追溯接口；具体任务创建及完整关闭规则仍OPEN，未伪造通过条件。</p><div class="req-v1-acceptance">${C.acceptance.map(a=>`<article id="req-v1-${a.id}"><header><strong>${esc(a.id)} ${esc(a.title)}</strong><span>${esc(a.status)}</span></header><dl><dt>Given</dt><dd>${esc(a.given)}</dd><dt>When</dt><dd>${esc(a.when)}</dd><dt>Then</dt><dd>${esc(a.then)}</dd></dl><p class="sub">边界：${esc(a.boundary)}</p></article>`).join('')}</div><h4>旧REQ → 当前CALL需求</h4><p class="sub">保留旧编号、来源和原始状态。本页仅承接CALL相关范围，搜索与客户合同规则引用04-03，未迁移全部119条。</p>`+requirementV1Table(['旧REQ','当前行为／OPEN','适用范围'],C.legacyMappings.map(m=>[
        link('requirement',m.id),m.targets.map(id=>id.startsWith('C-')?link('question',id):id.startsWith('04-03-')?`<button class="inline-link" data-view="requirements" data-sub="v1:03">${esc(id)} →</button>`:esc(id)).join(' · '),esc(m.note)
      ]))+`<p><a href="${encodeURI('../'+R.sourcePath)}" target="_blank" rel="noopener">需求维护原文 ↗</a></p>`)}
    `;
  }
  function requirementV1Quotation(R) {
    const C=R.quotation;
    const evidence=C.sources.map(s=>`<div class="req-v1-source"><a href="${encodeURI('../'+s.path)}${s.anchor?'#'+s.anchor:''}" target="_blank" rel="noopener">${esc(s.id)} · ${esc(s.title)} ↗</a><small>${esc(s.identity)} ${esc(s.locator||'')}</small></div>`).join('');
    return `<h2>报价、版本与中单</h2>
      ${requirementV1Section('① 需求摘要',`<p class="req-v1-lead">${esc(C.goal)}</p><p>${requirementV1Badge(C.maturity)} <strong>${esc(C.maturityLabel)}</strong> · ${esc(C.reviewStatus)} · ${esc(C.customerApproval)}</p><p class="sub">${esc(C.factBoundary)}</p><button class="inline-link" data-view="requirements" data-sub="v1:03">合同搜索与业务上下文：引用04-03 →</button>`)}
      ${requirementV1Section('② 业务依据',`<p>当前采用Michael会后确认 ${requirementV1Basis(C.basis)} ；即时维修后补适用 <a href="${encodeURI('../'+U.sourcePath)}#instant-followup-20261027" target="_blank" rel="noopener">SOURCE-039／10/27确认</a>。不是客户正式签批。</p><div class="req-v1-links"><button class="inline-link" data-kind="flow" data-id="FLOW-P">03-01普通报价维修 →</button><button class="inline-link" data-kind="flow" data-id="FLOW-INSTANT">03-02即时维修 →</button><button class="inline-link" data-view="flows" data-sub="structure:call">03-06 CALL来源 →</button><button class="inline-link" data-view="requirements" data-sub="v1:04">04-04 CALL接口 →</button><button class="inline-link" data-view="overview">02业务全景 →</button><button class="inline-link" data-view="requirements" data-sub="v1:01">04-01对象关系 →</button><button class="inline-link" data-view="requirements" data-sub="v1:02">04-02状态与权限 →</button></div><details class="req-v1-evidence"><summary>原始沟通、Decision及未决依据</summary>${evidence}</details>`)}
      ${requirementV1Section('③ 系统行为',requirementV1Table(['行为','角色／前置','系统结果与边界','依据／验收'],C.behaviors.map(b=>[
        `<strong>${esc(b.id.slice(-1))} · ${esc(b.title)}</strong><p>${esc(b.action)}</p>${clauseRevisions(R,b.id)}`,esc(b.role)+'<p>'+esc(b.precondition)+'</p>',esc(b.result)+'<p>'+esc(b.boundary)+'</p>'+(b.requirementOrigin?'<small>'+esc(b.requirementOrigin)+'</small>':''),requirementV1Basis(b.basis)+'<br>'+b.acceptanceIds.map(id=>`<a href="#req-v1-${id}">${esc(id)}</a>`).join(' · ')
      ]))+'<p class="sub">'+esc(C.behaviorNote)+'</p>'+`<h4>普通报价 vs 即时维修后补报价</h4>`+requirementV1Table(['路径','进入前提','本页处理','输出','边界'],C.pathComparison.map(p=>[esc(p.path),esc(p.entry),esc(p.handling),esc(p.output),esc(p.boundary)])))}
      ${requirementV1Section('④ 规则与数据',`<h4>对象与交接关系</h4>`+requirementV1Table(['对象关系','基数','已有依据／OPEN'],C.relations.map(r=>[
        esc(r.from)+' → '+esc(r.to),esc(r.cardinality),esc(r.meaning)+'<br>'+requirementV1Basis(r.basis)+(r.openIds.length?'<br>'+requirementV1Questions(r.openIds):'')
      ]))+`<h4>业务节点与版本，不是完整状态机</h4><p>${esc(C.stateBoundary)}</p><h4>必要数据</h4>`+requirementV1Table(['对象／字段','含义与要求','依据身份'],C.fields.map(f=>[
        '<strong>'+esc(f.object)+'</strong><br>'+esc(f.field),esc(f.meaning)+'<p>'+esc(f.requirement)+'</p>',esc(f.identity)+(f.basis.length?'<br>'+requirementV1Basis(f.basis):'')
      ]))+`<h4>角色 × 动作 × 数据范围</h4>`+requirementV1Table(['角色','动作','边界／OPEN'],C.permissions.map(p=>[
        esc(p.role),esc(p.action)+'<br>'+esc(p.status),esc(p.boundary)+'<br>'+requirementV1Questions(p.openIds)
      ])))}
      ${requirementV1Section('⑤ 未决与异常',`<div class="req-v1-open-list">${C.opens.map(o=>`<article><strong>${esc(o.title)}</strong><p>${esc(o.impact)}</p>${requirementV1Questions(o.ids)}${o.ids.includes('C-13')?' · '+link('question','OPEN-10-26-01','OPEN-10-26-01／P0 →'):''}</article>`).join('')}</div><p class="sub">未新增或关闭OPEN；成交后变化不采用改原单、重建或自动同步等任何候选。C-04只限制阶段材料交接，不阻塞本页正常成交输出接口。</p>`)}
      ${requirementV1Section('⑥ Prototype映射与验收',`<p class="req-v1-boundary">${esc(C.prototypeBoundary)}</p>`+requirementV1Table(['检查项','只读映射结果','需求对应'],C.prototype.map(p=>[
        '<strong>'+esc(p.capability)+'</strong><br>'+esc(p.status),esc(p.current)+'<small class="req-v1-code">'+esc(p.path)+' · '+esc(p.locator)+'</small>',esc(p.target)
      ]))+`<h4>可测试验收条件</h4><p class="sub">AC-QUOTE-01～08全部待执行。AC-QUOTE-07只验后补不重复成交／收款边界；具体补录操作仍C-06。AC-QUOTE-08只验未知变更能力不自动执行，不能替代变更流程确认。</p><div class="req-v1-acceptance">${C.acceptance.map(a=>`<article id="req-v1-${a.id}"><header><strong>${esc(a.id)} ${esc(a.title)}</strong><span>${esc(a.status)}</span></header><dl><dt>Given</dt><dd>${esc(a.given)}</dd><dt>When</dt><dd>${esc(a.when)}</dd><dt>Then</dt><dd>${esc(a.then)}</dd></dl><p class="sub">边界：${esc(a.boundary)}</p></article>`).join('')}</div><h4>旧REQ → 当前报价需求</h4><p class="sub">保留旧编号、来源和原始状态。本页仅承接报价相关范围；历史金额、签章及邀请报价诉求不因关联而全部批准，未迁移全部119条。</p>`+requirementV1Table(['旧REQ','当前行为／OPEN','适用范围'],C.legacyMappings.map(m=>[
        link('requirement',m.id),m.targets.map(id=>id.startsWith('C-')?link('question',id):id.startsWith('04-03-')?`<button class="inline-link" data-view="requirements" data-sub="v1:03">${esc(id)} →</button>`:esc(id)).join(' · '),esc(m.note)
      ]))+`<p><a href="${encodeURI('../'+R.sourcePath)}" target="_blank" rel="noopener">需求维护原文 ↗</a></p>`)}
    `;
  }
  function requirementV1P(R) {
    const C=R.pFulfillment;
    const evidence=C.sources.map(s=>`<div class="req-v1-source"><a href="${encodeURI('../'+s.path)}${s.anchor?'#'+s.anchor:''}" target="_blank" rel="noopener">${esc(s.id)} · ${esc(s.title)} ↗</a><small>${esc(s.identity)} ${esc(s.locator||'')}</small></div>`).join('');
    const flowRow=(rows,key)=>`<div class="req-p-flow-row" data-p-flow-row="${key}">${rows.map((n,i)=>`${i?'<span class="req-p-flow-arrow" aria-hidden="true">→</span>':''}<div class="req-p-flow-node"><strong>${esc(n.title)}</strong><small>${esc(n.detail)}</small></div>`).join('')}</div>`;
    const f=C.normalFlow;
    const normalFlow=`<h4>普通报价P履约链</h4><div class="req-p-flow" aria-label="普通报价P履约链，C-04阶段材料接口仍阻塞">${flowRow(f.incoming,'incoming')}<div class="req-p-flow-down" aria-hidden="true">↓</div><div class="req-p-flow-blocker" id="req-p-c04">${requirementV1Badge(f.blocker.status)} ${requirementV1Questions(['C-04'])}<strong>${esc(f.blocker.title)}</strong><p>${f.blocker.questions.map(esc).join('　')}</p><small>${esc(f.blocker.boundary)}</small></div><div class="req-p-flow-down" aria-hidden="true">↓</div>${flowRow(f.execution,'execution')}<div class="req-p-flow-down" aria-hidden="true">↓</div>${flowRow(f.completion,'completion')}</div><p class="sub">MR内部采购与供料规则留04-09；此图表达已知节点与未决接口，不代表阶段材料已经获准施工。</p>`;
    return `<h2>P维修履约</h2>
      ${requirementV1Section('① 需求摘要',`<p class="req-v1-lead">${esc(C.goal)}</p><p>${requirementV1Badge(C.maturity)} <strong>${esc(C.maturityLabel)}</strong> · ${esc(C.reviewStatus)} · ${esc(C.customerApproval)}</p><p class="sub">${esc(C.factBoundary)}</p><button class="inline-link" data-view="requirements" data-sub="v1:03">合同与客户上下文：引用04-03 →</button>`)}
      ${requirementV1Section('② 业务依据',`<p>当前采用Michael会后确认 ${requirementV1Basis(C.basis)} ；即时维修后补适用 <a href="${encodeURI('../'+U.sourcePath)}#instant-followup-20261027" target="_blank" rel="noopener">SOURCE-039／10/27确认</a>。不是客户正式签批。</p><div class="req-v1-links"><button class="inline-link" data-kind="flow" data-id="FLOW-P">03-01普通报价维修 →</button><button class="inline-link" data-kind="flow" data-id="FLOW-INSTANT">03-02即时维修 →</button><button class="inline-link" data-kind="flow" data-id="FLOW-MR">MR／材料供给基线 →</button><button class="inline-link" data-view="requirements" data-sub="v1:05">04-05成交输出 →</button><button class="inline-link" data-view="requirements" data-sub="v1:09">04-09材料需求（结构入口）→</button><button class="inline-link" data-view="requirements" data-sub="v1:10">04-10财务需求（结构入口）→</button><button class="inline-link" data-view="overview">02业务全景 →</button><button class="inline-link" data-view="requirements" data-sub="v1:01">04-01对象关系 →</button><button class="inline-link" data-view="requirements" data-sub="v1:02">04-02状态与权限 →</button></div><details class="req-v1-evidence"><summary>原始沟通、Decision及未决依据</summary>${evidence}</details>`)}
      ${requirementV1Section('③ 系统行为',normalFlow+`<h4>普通报价维修 vs 即时维修</h4>`+requirementV1Table(['环节','普通报价维修','即时维修'],C.pathComparison.map(p=>[esc(p.step),esc(p.normal),esc(p.instant)]))+`<p class="req-v1-boundary">${esc(C.instantChain)}</p><p class="req-v1-boundary">${esc(C.mToPBoundary)}</p><h4>可验收系统行为</h4>`+requirementV1Table(['行为','角色／前置','系统结果与边界','依据／验收'],C.behaviors.map(b=>[
        `<strong>${esc(b.id.slice(-1))} · ${esc(b.title)}</strong><p>${esc(b.action)}</p>${clauseRevisions(R,b.id)}`,esc(b.role)+'<p>'+esc(b.precondition)+'</p>',esc(b.result)+'<p>'+esc(b.boundary)+'</p>'+(b.requirementOrigin?'<small>'+esc(b.requirementOrigin)+'</small>':''),requirementV1Basis(b.basis)+'<br>'+b.acceptanceIds.map(id=>`<a href="#req-v1-${id}">${esc(id)}</a>`).join(' · ')
      ]))+'<p class="sub">'+esc(C.behaviorNote)+'</p>')}
      ${requirementV1Section('④ 规则与数据',`<h4>对象与交接关系</h4>`+requirementV1Table(['对象关系','基数','已有依据／OPEN'],C.relations.map(r=>[
        esc(r.from)+' → '+esc(r.to),esc(r.cardinality),esc(r.meaning)+'<br>'+requirementV1Basis(r.basis)+(r.openIds.length?'<br>'+requirementV1Questions(r.openIds):'')
      ]))+`<h4>业务节点，不是完整P状态机</h4><p>${esc(C.stateBoundary)}</p><h4>必要数据</h4>`+requirementV1Table(['对象／字段','含义与要求','依据身份'],C.fields.map(f=>[
        '<strong>'+esc(f.object)+'</strong><br>'+esc(f.field),esc(f.meaning)+'<p>'+esc(f.requirement)+'</p>',esc(f.identity)+(f.basis.length?'<br>'+requirementV1Basis(f.basis):'')
      ]))+`<h4>角色 × 动作 × 数据范围</h4>`+requirementV1Table(['角色','动作','边界／OPEN'],C.permissions.map(p=>[
        esc(p.role),esc(p.action)+'<br>'+esc(p.status),esc(p.boundary)+'<br>'+requirementV1Questions(p.openIds)
      ])))}
      ${requirementV1Section('⑤ 未决与异常',`<div class="req-v1-open-list">${C.opens.map(o=>`<article><strong>${esc(o.title)}</strong><p>${esc(o.impact)}</p>${requirementV1Questions(o.ids)}${o.ids.includes('C-13')?' · '+link('question','OPEN-10-26-01','OPEN-10-26-01／P0 →'):''}</article>`).join('')}</div><p class="sub">未新增或关闭OPEN。C-04明确阻塞正式阶段材料放行，相关需求可继续整理；不能因此声称P整链已走通。任务建立、CP公共例外及即时P材料接口不补答案。</p>`)}
      ${requirementV1Section('⑥ Prototype映射与验收',`<p class="req-v1-boundary">${esc(C.prototypeBoundary)}</p>`+requirementV1Table(['检查项','只读映射结果','需求对应'],C.prototype.map(p=>[
        '<strong>'+esc(p.capability)+'</strong><br>'+esc(p.status),esc(p.current)+'<small class="req-v1-code">'+esc(p.path)+' · '+esc(p.locator)+'</small>',esc(p.target)
      ]))+`<h4>可测试验收条件</h4><p class="sub">AC-P-01～11全部待执行。AC-P-02／03只验阶段表达与未知规则保护，正式阶段放行实施验收仍BLOCKED；AC-P-09不验证未确认的自动建任务；不声称已通过产品验收。</p><div class="req-v1-acceptance">${C.acceptance.map(a=>`<article id="req-v1-${a.id}"><header><strong>${esc(a.id)} ${esc(a.title)}</strong><span>${esc(a.status)}</span></header><dl><dt>Given</dt><dd>${esc(a.given)}</dd><dt>When</dt><dd>${esc(a.when)}</dd><dt>Then</dt><dd>${esc(a.then)}</dd></dl><p class="sub">边界：${esc(a.boundary)}</p></article>`).join('')}</div><h4>旧REQ → 当前P履约需求</h4><p class="sub">保留旧编号、来源和原始状态。只映射P现场履约／材料接口／CP直接相关范围；旧推荐、自动建单、后缀及统一CP规则不因关联而批准。</p>`+requirementV1Table(['旧REQ','当前行为／OPEN','适用范围'],C.legacyMappings.map(m=>[
        link('requirement',m.id),m.targets.map(id=>id.startsWith('C-')?link('question',id):esc(id)).join(' · '),esc(m.note)
      ]))+`<details class="req-v1-evidence"><summary>已检查但本轮不承接的旧REQ范围</summary><ul>${C.reviewedLegacyNotAdopted.map(m=>`<li>${link('requirement',m.id)}：${esc(m.reason)}</li>`).join('')}</ul></details><p><a href="${encodeURI('../'+R.sourcePath)}" target="_blank" rel="noopener">需求维护原文 ↗</a></p>`)}
    `;
  }
  function requirementV1M(R) {
    const C=R.mService;
    const evidence=C.sources.map(s=>`<div class="req-v1-source"><a href="${encodeURI('../'+s.path)}${s.anchor?'#'+s.anchor:''}" target="_blank" rel="noopener">${esc(s.id)} · ${esc(s.title)} ↗</a><small>${esc(s.identity)} ${esc(s.locator||'')}</small></div>`).join('');
    const sourceRefs=ids=>(ids||[]).map(id=>{const t=C.sources.find(s=>s.id===id);return t?`<a href="${encodeURI('../'+t.path)}" target="_blank" rel="noopener">${esc(id)}</a>`:esc(id);}).join(' · ');
    const row=nodes=>`<div class="req-m-row">${nodes.map((n,i)=>`${i?'<span class="req-m-arrow" aria-hidden="true">→</span>':''}<div class="req-m-node"><strong>${esc(n.title)}</strong><small>${esc(n.detail)}</small></div>`).join('')}</div>`;
    const hierarchy=`<h4>M业务层级：逻辑关联</h4><div class="req-m-hierarchy" aria-label="M计划、本次服务、上门及SR逻辑层次">${row(C.hierarchy.slice(0,3))}<div class="req-m-down" aria-hidden="true">↓</div>${row(C.hierarchy.slice(3))}<p class="sub">${esc(C.hierarchyNote)}</p><div class="req-m-completion" id="req-m-completion"><strong>本次工作完成 ≠ M整体完成</strong><p>${esc(C.completionBoundary)}</p>${requirementV1Questions(['C-02','C-10'])} ${requirementV1Badge('PARTIAL')} 整体结束规则OPEN</div></div>`;
    const branches=`<h4>M现场发现维修</h4><div class="req-m-branches" aria-label="M本次正常完成与新P引用关系">${C.discoveryBranches.map(n=>`<article><strong>${esc(n.title)}</strong><p>${esc(n.chain)}</p><small>${esc(n.boundary)}</small>${n.reference==='03-M'?link('flow','FLOW-M','03-04 M业务基线 →'):`<button class="inline-link" data-view="requirements" data-sub="v1:${n.reference}">引用04-${n.reference} →</button>`}</article>`).join('')}</div><p class="req-m-independence">${esc(C.mToPBoundary)}</p><p class="sub">${esc(C.scheduleBoundary)}</p>`;
    return `<h2>M计划与本次服务</h2>
      ${requirementV1Section('① 需求摘要',`<p class="req-v1-lead">${esc(C.goal)}</p><p>${requirementV1Badge(C.maturity)} <strong>${esc(C.maturityLabel)}</strong> · ${esc(C.reviewStatus)} · ${esc(C.customerApproval)}</p><p class="sub">${esc(C.factBoundary)}</p><button class="inline-link" data-view="requirements" data-sub="v1:03">合同与客户上下文：引用04-03 →</button>`)}
      ${requirementV1Section('② 业务依据',`<p>当前采用Michael会后确认 ${requirementV1Basis(C.basis)} ；CR排程及逐次安排引用 ${sourceRefs(['SOURCE-029','SOURCE-032'])}。不把03示意图或Prototype推断为整体结束算法；不是客户签批。</p><div class="req-v1-links"><button class="inline-link" data-kind="flow" data-id="FLOW-M">03-04合同周期保养 →</button><button class="inline-link" data-view="requirements" data-sub="v1:05">04-05报价接口 →</button><button class="inline-link" data-view="requirements" data-sub="v1:06">04-06 P履约接口 →</button><button class="inline-link" data-view="requirements" data-sub="v1:10">04-10财务需求（结构入口）→</button><button class="inline-link" data-view="overview">02业务全景 →</button><button class="inline-link" data-view="requirements" data-sub="v1:01">04-01对象关系 →</button><button class="inline-link" data-view="requirements" data-sub="v1:02">04-02状态与权限 →</button></div><details class="req-v1-evidence"><summary>原始沟通、Decision及未决依据</summary>${evidence}</details>`)}
      ${requirementV1Section('③ 系统行为',hierarchy+branches+`<h4>可验收系统行为</h4>`+requirementV1Table(['行为','角色／前置','系统结果与边界','依据／验收'],C.behaviors.map(b=>[
        `<strong>${esc(b.id.slice(-1))} · ${esc(b.title)}</strong><p>${esc(b.action)}</p>${clauseRevisions(R,b.id)}`,esc(b.role)+'<p>'+esc(b.precondition)+'</p>',esc(b.result)+'<p>'+esc(b.boundary)+'</p>'+(b.requirementOrigin?'<small>'+esc(b.requirementOrigin)+'</small>':''),requirementV1Basis(b.basis)+(b.sourceRefs?.length?'<br>'+sourceRefs(b.sourceRefs):'')+'<br>'+b.acceptanceIds.map(id=>`<a href="#req-v1-${id}">${esc(id)}</a>`).join(' · ')
      ]))+'<p class="sub">'+esc(C.behaviorNote)+'</p>')}
      ${requirementV1Section('④ 规则与数据',`<h4>对象与交接关系</h4>`+requirementV1Table(['对象关系','基数','已有依据／OPEN'],C.relations.map(r=>[
        esc(r.from)+' → '+esc(r.to),esc(r.cardinality),esc(r.meaning)+'<br>'+requirementV1Basis(r.basis)+(r.openIds.length?'<br>'+requirementV1Questions(r.openIds):'')
      ]))+`<h4>业务节点，不是完整M状态机</h4><p>${esc(C.stateBoundary)}</p><h4>必要数据</h4>`+requirementV1Table(['对象／字段','含义与要求','依据身份'],C.fields.map(f=>[
        '<strong>'+esc(f.object)+'</strong><br>'+esc(f.field),esc(f.meaning)+'<p>'+esc(f.requirement)+'</p>',esc(f.identity)+(f.basis.length?'<br>'+requirementV1Basis(f.basis):'')
      ]))+`<h4>角色 × 动作 × 数据范围</h4>`+requirementV1Table(['角色','动作','边界／OPEN'],C.permissions.map(p=>[
        esc(p.role),esc(p.action)+'<br>'+esc(p.status),esc(p.boundary)+'<br>'+requirementV1Questions(p.openIds)
      ])))}
      ${requirementV1Section('⑤ 未决与异常',`<div class="req-v1-open-list">${C.opens.map(o=>`<article><strong>${esc(o.title)}</strong><p>${esc(o.impact)}</p>${requirementV1Questions(o.ids)}</article>`).join('')}</div><p class="sub">未新增或关闭OPEN。首期、到期补做保留原内部暂定身份；不把M整体完成、计划生成、任务建立及续保接口包装成已确认的自动规则。P的C-04仍按04-06保持BLOCKED，本页不改变。</p>`)}
      ${requirementV1Section('⑥ Prototype映射与验收',`<p class="req-v1-boundary">${esc(C.prototypeBoundary)}</p>`+requirementV1Table(['检查项','只读映射结果','需求对应'],C.prototype.map(p=>[
        '<strong>'+esc(p.capability)+'</strong><br>'+esc(p.status),esc(p.current)+'<small class="req-v1-code">'+esc(p.path)+' · '+esc(p.locator)+'</small>',esc(p.target)
      ]))+`<h4>可测试验收条件</h4><p class="sub">AC-M-01～11全部待执行。AC-M-03只验真实后续服务记录，AC-M-07／08只验业务隔离及引用；未知任务建立仍OPEN。AC-M-10只验M整体不被自动结束，不是整体结束流程验收。</p><div class="req-v1-acceptance">${C.acceptance.map(a=>`<article id="req-v1-${a.id}"><header><strong>${esc(a.id)} ${esc(a.title)}</strong><span>${esc(a.status)}</span></header><dl><dt>Given</dt><dd>${esc(a.given)}</dd><dt>When</dt><dd>${esc(a.when)}</dd><dt>Then</dt><dd>${esc(a.then)}</dd></dl><p class="sub">边界：${esc(a.boundary)}</p></article>`).join('')}</div><h4>旧REQ → 当前M服务需求</h4><p class="sub">保留旧编号、来源和原始状态，只映射M、SR、排程及续保／财务接口相关范围；旧自动建CALL、统一CP、月结及旧分类不因关联而批准。</p>`+requirementV1Table(['旧REQ','当前行为／OPEN','适用范围'],C.legacyMappings.map(m=>[
        link('requirement',m.id),m.targets.map(id=>id.startsWith('C-')?link('question',id):esc(id)).join(' · '),esc(m.note)
      ]))+`<details class="req-v1-evidence"><summary>已检查但本轮不承接的旧REQ范围</summary><ul>${C.reviewedLegacyNotAdopted.map(m=>`<li>${link('requirement',m.id)}：${esc(m.reason)}</li>`).join('')}</ul></details><p><a href="${encodeURI('../'+R.sourcePath)}" target="_blank" rel="noopener">需求维护原文 ↗</a></p>`)}
    `;
  }
  function requirementV1MP(R) {
    const C=R.mpControl;
    const evidence=C.sources.map(s=>`<div class="req-v1-source"><a href="${encodeURI('../'+s.path)}${s.anchor?'#'+s.anchor:''}" target="_blank" rel="noopener">${esc(s.id)} · ${esc(s.title)} ↗</a><small>${esc(s.identity)} ${esc(s.locator||'')}</small></div>`).join('');
    const sourceRefs=ids=>(ids||[]).map(id=>{const t=C.sources.find(s=>s.id===id);return t?`<a href="${encodeURI('../'+t.path)}" target="_blank" rel="noopener">${esc(id)}</a>`:esc(id);}).join(' · ');
    const dual=`<h4>M+P双轨结构</h4><div class="req-mp-model"><div class="req-mp-origin"><strong>${esc(C.dualModel.origin)}</strong><p>${esc(C.dualModel.meaning)}</p></div><div class="req-mp-dual">${C.dualModel.parts.map(n=>`<article data-mp-part="${n.key}"><strong>${esc(n.title)}</strong><span class="req-mp-down" aria-hidden="true">↓</span><button class="inline-link" data-view="requirements" data-sub="v1:${n.reference}">${esc(n.label)} →</button><p>${esc(n.content)}</p><small>${esc(n.boundary)}</small></article>`).join('')}</div><p class="req-mp-summary">${esc(C.dualModel.summary)}</p></div>`;
    const tracks=`<h4>独立推进示意</h4><div class="req-mp-tracks">${C.progressTracks.map(t=>`<article data-mp-track="${t.key}"><strong>${esc(t.label)}</strong><div class="req-mp-track">${t.items.map(x=>`<span>${esc(x)}</span>`).join('')}</div><small>${esc(t.boundary)}</small></article>`).join('')}</div><p class="req-mp-independence">${esc(C.independence)}</p><p class="sub">示意引用范围，不显示虚构的当前进度；不要求两条轨迹同步。</p>`;
    const aggregate=`<div class="req-mp-aggregate" id="req-mp-aggregate"><strong>M+P整体完成规则 · OPEN</strong><ul>${C.aggregateQuestions.map(q=>`<li>${esc(q)}</li>`).join('')}</ul><p>${esc(C.aggregateBoundary)}</p>${requirementV1Questions(['C-02','C-10','C-14'])}</div><p class="req-mp-independence">${esc(C.mToPBoundary)}</p>`;
    return `<h2>M+P组合控制</h2>
      ${requirementV1Section('① 需求摘要',`<p class="req-v1-lead">${esc(C.goal)}</p><p>${requirementV1Badge(C.maturity)} <strong>${esc(C.maturityLabel)}</strong> · ${esc(C.reviewStatus)} · ${esc(C.customerApproval)}</p><p class="sub">${esc(C.factBoundary)}</p><button class="inline-link" data-view="requirements" data-sub="v1:03">合同与客户上下文：引用04-03 →</button>`)}
      ${requirementV1Section('② 业务依据',`<p>当前采用Michael会后确认 ${requirementV1Basis(C.basis)} ；核心模型引用 ${sourceRefs(['SOURCE-033'])}，无固定先后引用 ${sourceRefs(['SOURCE-001'])}。组合视图及保护要求区分业务事实与本轮系统需求，不代表客户签批。</p><div class="req-v1-links"><button class="inline-link" data-view="flows" data-sub="structure:mp">03-05 M+P业务基线 →</button><button class="inline-link" data-view="requirements" data-sub="v1:07">04-07 M部分 →</button><button class="inline-link" data-view="requirements" data-sub="v1:05">04-05报价接口 →</button><button class="inline-link" data-view="requirements" data-sub="v1:06">04-06 P履约接口 →</button><button class="inline-link" data-view="requirements" data-sub="v1:09">04-09材料需求（结构入口）→</button><button class="inline-link" data-view="requirements" data-sub="v1:10">04-10财务需求（结构入口）→</button><button class="inline-link" data-view="overview">02业务全景 →</button><button class="inline-link" data-view="requirements" data-sub="v1:01">04-01对象关系 →</button><button class="inline-link" data-view="requirements" data-sub="v1:02">04-02状态与权限 →</button></div><details class="req-v1-evidence"><summary>原始沟通、Decision及未决依据</summary>${evidence}</details>`)}
      ${requirementV1Section('③ 系统行为',dual+tracks+aggregate+`<h4>可验收系统行为</h4>`+requirementV1Table(['行为','角色／前置','系统结果与边界','依据／验收'],C.behaviors.map(b=>[
        `<strong>${esc(b.id.slice(-1))} · ${esc(b.title)}</strong><p>${esc(b.action)}</p>${clauseRevisions(R,b.id)}`,esc(b.role)+'<p>'+esc(b.precondition)+'</p>',esc(b.result)+'<p>'+esc(b.boundary)+'</p>'+(b.requirementOrigin?'<small>'+esc(b.requirementOrigin)+'</small>':''),requirementV1Basis(b.basis)+(b.sourceRefs?.length?'<br>'+sourceRefs(b.sourceRefs):'')+'<br>'+b.acceptanceIds.map(id=>`<a href="#req-v1-${id}">${esc(id)}</a>`).join(' · ')
      ]))+'<p class="sub">'+esc(C.behaviorNote)+'</p>')}
      ${requirementV1Section('④ 规则与数据',`<h4>对象与交接关系</h4>`+requirementV1Table(['对象关系','基数','已有依据／OPEN'],C.relations.map(r=>[
        esc(r.from)+' → '+esc(r.to),esc(r.cardinality),esc(r.meaning)+'<br>'+requirementV1Basis(r.basis)+(r.openIds.length?'<br>'+requirementV1Questions(r.openIds):'')
      ]))+`<h4>状态边界，不建立完整M+P状态机</h4><p>${esc(C.stateBoundary)}</p><h4>必要数据</h4>`+requirementV1Table(['对象／字段','含义与要求','依据身份'],C.fields.map(f=>[
        '<strong>'+esc(f.object)+'</strong><br>'+esc(f.field),esc(f.meaning)+'<p>'+esc(f.requirement)+'</p>',esc(f.identity)+(f.basis.length?'<br>'+requirementV1Basis(f.basis):'')
      ]))+`<h4>角色 × 动作 × 数据范围</h4>`+requirementV1Table(['角色','动作','边界／OPEN'],C.permissions.map(p=>[
        esc(p.role),esc(p.action)+'<br>'+esc(p.status),esc(p.boundary)+'<br>'+requirementV1Questions(p.openIds)
      ])))}
      ${requirementV1Section('⑤ 未决与异常',`<div class="req-v1-open-list">${C.opens.map(o=>`<article><strong>${esc(o.title)}</strong><p>${esc(o.impact)}</p>${requirementV1Questions(o.ids)}</article>`).join('')}</div><p class="sub">未新增或关闭OPEN。整体完成、复杂金额、子业务数量／记录与编号模型不补答案；C-04只保护相关P阶段材料施工接口，不阻塞全部M或无需该接口的P。</p>`)}
      ${requirementV1Section('⑥ Prototype映射与验收',`<p class="req-v1-boundary">${esc(C.prototypeBoundary)}</p>`+requirementV1Table(['检查项','只读映射结果','需求对应'],C.prototype.map(p=>[
        '<strong>'+esc(p.capability)+'</strong><br>'+esc(p.status),esc(p.current)+'<small class="req-v1-code">'+esc(p.path)+' · '+esc(p.locator)+'</small>',esc(p.target)
      ]))+`<h4>可测试验收条件</h4><p class="sub">AC-MP-01～11全部待执行。整体完成保护不等于批准某种结束算法；权限隔离不代表C-03已确认；C-04保护不构成阶段施工放行验收。</p><div class="req-v1-acceptance">${C.acceptance.map(a=>`<article id="req-v1-${a.id}"><header><strong>${esc(a.id)} ${esc(a.title)}</strong><span>${esc(a.status)}</span></header><dl><dt>Given</dt><dd>${esc(a.given)}</dd><dt>When</dt><dd>${esc(a.when)}</dd><dt>Then</dt><dd>${esc(a.then)}</dd></dl><p class="sub">边界：${esc(a.boundary)}</p></article>`).join('')}</div><h4>旧REQ → 当前M+P需求</h4><p class="sub">保留旧编号、来源和原始状态，仅承接组合分类、子流程引用和票款边界；旧统一CP、编号与金额方案不因映射而批准。</p>`+requirementV1Table(['旧REQ','当前行为／OPEN','适用范围'],C.legacyMappings.map(m=>[
        link('requirement',m.id),m.targets.map(id=>id.startsWith('C-')?link('question',id):esc(id)).join(' · '),esc(m.note)
      ]))+`<details class="req-v1-evidence"><summary>已检查但本轮不承接的旧REQ范围</summary><ul>${C.reviewedLegacyNotAdopted.map(m=>`<li>${link('requirement',m.id)}：${esc(m.reason)}</li>`).join('')}</ul></details><p><a href="${encodeURI('../'+R.sourcePath)}" target="_blank" rel="noopener">需求维护原文 ↗</a></p>`)}
    `;
  }
  function requirementV1MR(R) {
    const C=R.materialSupply;
    const evidence=C.sources.map(s=>`<div class="req-v1-source"><a href="${encodeURI('../'+s.path)}${s.anchor?'#'+s.anchor:''}" target="_blank" rel="noopener">${esc(s.id)} · ${esc(s.title)} ↗</a><small>${esc(s.identity)} ${esc(s.locator||'')}</small></div>`).join('');
    const sourceRefs=ids=>(ids||[]).map(id=>{const t=C.sources.find(s=>s.id===id);return t?`<a href="${encodeURI('../'+t.path)}" target="_blank" rel="noopener">${esc(id)}</a>`:esc(id);}).join(' · ');
    const row=(nodes,key)=>`<div class="req-mr-row" data-mr-row="${key}">${nodes.map((n,i)=>`${i?'<span class="req-mr-arrow" aria-hidden="true">→</span>':''}<div class="req-mr-node"><strong>${esc(n.title)}</strong><small>${esc(n.detail)}</small></div>`).join('')}</div>`;
    const f=C.materialModel;
    const graph=`<h4>普通成交报价至阶段施工：业务关系</h4><div class="req-mr-model">${row(f.upstream,'upstream')}<div class="req-mr-down" aria-hidden="true">↓ 1 MR → N采购PO</div><div class="req-mr-orders">${f.orders.map(n=>`<article><strong>${esc(n.title)}</strong><small>${esc(n.detail)}</small></article>`).join('')}</div><div class="req-mr-down" aria-hidden="true">↓</div><div class="req-mr-batches"><strong>${esc(f.batchTitle)}</strong><p>${esc(f.batchBoundary)}</p></div><div class="req-mr-down" aria-hidden="true">↓</div><div class="req-mr-blocker" id="req-mr-c04">${requirementV1Badge(f.blocker.status)} ${requirementV1Questions(['C-04'])}<strong>${esc(f.blocker.title)}</strong><p>${f.blocker.questions.map(esc).join('　')}</p><small>${esc(f.blocker.boundary)}</small></div><div class="req-mr-down" aria-hidden="true">↓〔待业务确认后承接〕</div><button class="inline-link req-mr-output" data-view="requirements" data-sub="v1:06">${esc(f.output)} →</button><p class="sub">${esc(f.note)}</p></div>`;
    const change=`<div class="req-mr-change" id="req-mr-change"><strong>成交后材料变化 · OPEN / P0</strong><p>${esc(C.changeBoundary)}</p>${link('question','OPEN-10-26-01','OPEN-10-26-01 →')} · ${requirementV1Questions(['C-13'])}</div>`;
    return `<h2>内部一体化仓库</h2>
      ${requirementV1Section('① 需求摘要',`<p class="req-v1-lead">${esc(C.goal)}</p><p>${requirementV1Badge(C.maturity)} <strong>${esc(C.maturityLabel)}</strong> · ${esc(C.reviewStatus)} · ${esc(C.customerApproval)}</p><p class="sub">${esc(C.factBoundary)}</p><p class="req-mr-key-boundary">${requirementV1Questions(['C-04'])} BLOCKED　·　${link('question','OPEN-10-26-01','成交后材料变化 OPEN →')}</p><button class="inline-link" data-view="requirements" data-sub="v1:03">合同与客户上下文：引用04-03 →</button>`)}
      ${requirementV1Section('② 业务依据',`<p>当前采用Michael会后确认 ${requirementV1Basis(C.basis)}。原始会议 ${sourceRefs(['SOURCE-036'])} 中客户分阶段表达与演示／变更提案分开；${sourceRefs(['SOURCE-032','SOURCE-022'])} 只沿有效范围引用，不代表客户签批。</p><div class="req-v1-links"><button class="inline-link" data-kind="flow" data-id="FLOW-MR">03 MR／材料供给基线 →</button><button class="inline-link" data-kind="flow" data-id="FLOW-P">03-01普通报价维修 →</button>${['03','05','06','08','02'].map(id=>`<button class="inline-link" data-view="requirements" data-sub="v1:${id}">引用04-${id} →</button>`).join('')}</div><details class="req-v1-evidence"><summary>原始沟通、Decision及未决依据</summary>${evidence}</details>`)}
      ${requirementV1Section('③ 系统行为',graph+change+`<h4>可验收系统行为</h4>`+requirementV1Table(['行为','角色／前置','系统结果与边界','依据／验收'],C.behaviors.map(b=>[
        `<strong>${esc(b.id.slice(-1))} · ${esc(b.title)}</strong><p>${esc(b.action)}</p>${clauseRevisions(R,b.id)}`,esc(b.role)+'<p>'+esc(b.precondition)+'</p>',esc(b.result)+'<p>'+esc(b.boundary)+'</p>'+(b.requirementOrigin?'<small>'+esc(b.requirementOrigin)+'</small>':''),requirementV1Basis(b.basis)+(b.sourceRefs?.length?'<br>'+sourceRefs(b.sourceRefs):'')+'<br>'+b.acceptanceIds.map(id=>`<a href="#req-v1-${id}">${esc(id)}</a>`).join(' · ')
      ]))+'<p class="sub">'+esc(C.behaviorNote)+'</p>')}
      ${requirementV1Section('④ 对象／状态／权限',`<h4>对象与交接关系</h4>`+requirementV1Table(['对象关系','基数','已有依据／OPEN'],C.relations.map(r=>[
        esc(r.from)+' → '+esc(r.to),esc(r.cardinality),esc(r.meaning)+'<br>'+requirementV1Basis(r.basis)+(r.openIds.length?'<br>'+requirementV1Questions(r.openIds):'')
      ]))+`<h4>状态边界，不建立完整MR／PO／仓库状态机</h4><p>${esc(C.stateBoundary)}</p><h4>必要数据</h4>`+requirementV1Table(['对象／字段','含义与要求','依据身份'],C.fields.map(f=>[
        '<strong>'+esc(f.object)+'</strong><br>'+esc(f.field),esc(f.meaning)+'<p>'+esc(f.requirement)+'</p>',esc(f.identity)+(f.basis.length?'<br>'+requirementV1Basis(f.basis):'')
      ]))+`<h4>角色 × 动作 × 数据范围</h4>`+requirementV1Table(['角色','动作','边界／OPEN'],C.permissions.map(p=>[
        esc(p.role),esc(p.action)+'<br>'+esc(p.status),esc(p.boundary)+'<br>'+requirementV1Questions(p.openIds)
      ])))}
      ${requirementV1Section('⑤ 当前OPEN与范围边界',`<div class="req-v1-open-list">${C.opens.map(o=>`<article><strong>${esc(o.title)}</strong><p>${esc(o.impact)}</p>${requirementV1Questions(o.ids)}${o.ids.includes('C-13')?' · '+link('question','OPEN-10-26-01','成交后材料变化 OPEN／P0 →'):''}</article>`).join('')}</div><p class="sub">未新增或关闭OPEN。C-04与成交后材料变化均未答；不恢复全项目一次齐料，不自动建任务，不从历史手工MR、取消状态诉求或Prototype推导授权及同步规则。</p>`)}
      ${requirementV1Section('⑥ Prototype映射与验收条件／旧REQ追溯',`<p class="req-v1-boundary">${esc(C.prototypeBoundary)}</p>`+requirementV1Table(['检查项','只读映射结果','需求对应'],C.prototype.map(p=>[
        '<strong>'+esc(p.capability)+'</strong><br>'+esc(p.status),esc(p.current)+'<small class="req-v1-code">'+esc(p.path)+' · '+esc(p.locator)+'</small>',esc(p.target)
      ]))+`<h4>可测试验收条件</h4><p class="sub">AC-MR-01～12全部待执行。分阶段表达不等于某批材料已可施工；C-04及成交后材料变化只验未知规则保护，不替代放行／变更流程确认或产品验收。</p><div class="req-v1-acceptance">${C.acceptance.map(a=>`<article id="req-v1-${a.id}"><header><strong>${esc(a.id)} ${esc(a.title)}</strong><span>${esc(a.status)}</span></header><dl><dt>Given</dt><dd>${esc(a.given)}</dd><dt>When</dt><dd>${esc(a.when)}</dd><dt>Then</dt><dd>${esc(a.then)}</dd></dl><p class="sub">边界：${esc(a.boundary)}</p></article>`).join('')}</div><h4>旧REQ → 当前MR／材料接口需求</h4><p class="sub">保留旧编号、来源和原始状态，只承接MR来源、采购引用、供料及未决边界。旧SP、状态枚举、手工MR、自动建任务及采购提醒不因映射而全部批准。</p>`+requirementV1Table(['旧REQ','当前行为／OPEN','适用范围'],C.legacyMappings.map(m=>[
        link('requirement',m.id),m.targets.map(id=>id.startsWith('C-')?link('question',id):esc(id)).join(' · '),esc(m.note)
      ]))+`<details class="req-v1-evidence"><summary>已检查但本轮不承接的旧REQ范围</summary><ul>${C.reviewedLegacyNotAdopted.map(m=>`<li>${link('requirement',m.id)}：${esc(m.reason)}</li>`).join('')}</ul></details><p><a href="${encodeURI('../'+R.sourcePath)}" target="_blank" rel="noopener">需求维护原文 ↗</a></p>`)}
    `;
  }
  function requirementV1Finance(R) {
    const C=R.financeHandoff;
    const evidence=C.sources.map(s=>`<div class="req-v1-source"><a href="${encodeURI('../'+s.path)}${s.anchor?'#'+s.anchor:''}" target="_blank" rel="noopener">${esc(s.id)} · ${esc(s.title)} ↗</a><small>${esc(s.identity)} ${esc(s.locator||'')}</small></div>`).join('');
    const sourceRefs=ids=>(ids||[]).map(id=>{const t=C.sources.find(s=>s.id===id);return t?`<a href="${encodeURI('../'+t.path)}" target="_blank" rel="noopener">${esc(id)}</a>`:esc(id);}).join(' · ');
    const n=C.financeModel;
    const graph=`<h4>业务结果与财务关联：分别记录，不是固定顺序</h4><div class="req-fin-model"><div class="req-fin-origin"><strong>${esc(n.origin)}</strong><p>${esc(n.originBoundary)}</p><div class="req-v1-links">${['06','07','08'].map(id=>`<button class="inline-link" data-view="requirements" data-sub="v1:${id}">引用04-${id} →</button>`).join('')}</div></div><div class="req-fin-down" aria-hidden="true">↓ 同一业务上下文的关联引用</div><div class="req-fin-axes">${n.axes.map(a=>`<article data-fin-axis="${a.key}"><strong>${esc(a.title)}</strong><p>${esc(a.detail)}</p></article>`).join('')}</div><p class="req-fin-context">${esc(n.context)}</p><div class="req-fin-independent">${n.independence.map(t=>`<span>${esc(t)}</span>`).join('')}</div><p class="req-fin-boundary">${esc(n.boundary)}</p></div>`;
    const instant=`<div class="req-fin-instant"><h4>即时维修现场收款例外</h4><div class="req-fin-chain">${C.instantReference.steps.map((t,i)=>`${i?'<span class="req-fin-arrow" aria-hidden="true">→</span>':''}<strong>${esc(t)}</strong>`).join('')}</div><p>${esc(C.instantReference.boundary)}</p><button class="inline-link" data-view="requirements" data-sub="v1:05">04-05后补接口 →</button> · <button class="inline-link" data-view="requirements" data-sub="v1:06">04-06即时P接口 →</button> · ${requirementV1Questions(['C-06'])}</div>`;
    const documents=`<h4>资料依据与适用边界</h4>`+requirementV1Table(['已有资料／信息','来源身份','适用边界'],C.documentEvidence.map(d=>['<strong>'+esc(d.material)+'</strong>',esc(d.status)+'<small class="req-v1-code">'+esc(d.basis)+'</small>',esc(d.boundary)]));
    return `<h2>财务资料与票款状态</h2>
      ${requirementV1Section('① 需求摘要',`<p class="req-v1-lead">${esc(C.goal)}</p><p>${requirementV1Badge(C.maturity)} <strong>${esc(C.maturityLabel)}</strong> · ${esc(C.reviewStatus)} · ${esc(C.customerApproval)}</p><p class="sub">${esc(C.factBoundary)}</p><button class="inline-link" data-view="requirements" data-sub="v1:03">合同与客户上下文：引用04-03 →</button>`)}
      ${requirementV1Section('② 业务依据',`<p>当前采用Michael会后确认 ${requirementV1Basis(C.basis)}，即时维修边界引用 ${sourceRefs(['SOURCE-039'])}。${sourceRefs(['SOURCE-014'])} 保留明确资料／字段诉求与未决适用；${sourceRefs(['SOURCE-004','SOURCE-001'])} 保留历史身份，不等于客户正式签批。</p><div class="req-v1-links"><button class="inline-link" data-kind="flow" data-id="FLOW-FINANCE">03财务处理基线 →</button><button class="inline-link" data-kind="flow" data-id="FLOW-INSTANT">03-02即时维修 →</button>${['03','05','06','07','08','09','02'].map(id=>`<button class="inline-link" data-view="requirements" data-sub="v1:${id}">引用04-${id} →</button>`).join('')}</div><details class="req-v1-evidence"><summary>原始沟通、Decision及未决依据</summary>${evidence}</details>`)}
      ${requirementV1Section('③ 系统行为',graph+instant+documents+`<h4>可验收系统行为</h4>`+requirementV1Table(['行为','角色／前置','系统结果与边界','依据／验收'],C.behaviors.map(b=>[
        `<strong>${esc(b.id.slice(-1))} · ${esc(b.title)}</strong><p>${esc(b.action)}</p>${clauseRevisions(R,b.id)}`,esc(b.role)+'<p>'+esc(b.precondition)+'</p>',esc(b.result)+'<p>'+esc(b.boundary)+'</p>'+(b.requirementOrigin?'<small>'+esc(b.requirementOrigin)+'</small>':''),requirementV1Basis(b.basis)+(b.sourceRefs?.length?'<br>'+sourceRefs(b.sourceRefs):'')+'<br>'+b.acceptanceIds.map(id=>`<a href="#req-v1-${id}">${esc(id)}</a>`).join(' · ')
      ]))+'<p class="sub">'+esc(C.behaviorNote)+'</p>')}
      ${requirementV1Section('④ 对象／状态／权限',`<h4>对象与交接关系</h4>`+requirementV1Table(['对象关系','基数','已有依据／OPEN'],C.relations.map(r=>[
        esc(r.from)+' → '+esc(r.to),esc(r.cardinality),esc(r.meaning)+'<br>'+requirementV1Basis(r.basis)+(r.openIds.length?'<br>'+requirementV1Questions(r.openIds):'')
      ]))+`<h4>独立维度，不建立完整财务状态机</h4><p>${esc(C.stateBoundary)}</p><h4>必要数据</h4>`+requirementV1Table(['对象／字段','含义与要求','依据身份'],C.fields.map(f=>[
        '<strong>'+esc(f.object)+'</strong><br>'+esc(f.field),esc(f.meaning)+'<p>'+esc(f.requirement)+'</p>',esc(f.identity)+(f.basis.length?'<br>'+requirementV1Basis(f.basis):'')
      ]))+`<h4>角色 × 动作 × 数据范围</h4>`+requirementV1Table(['角色','动作','边界／OPEN'],C.permissions.map(p=>[
        esc(p.role),esc(p.action)+'<br>'+esc(p.status),esc(p.boundary)+'<br>'+requirementV1Questions(p.openIds)
      ])))}
      ${requirementV1Section('⑤ OPEN与范围边界',`<div class="req-v1-open-list">${C.opens.map(o=>`<article><strong>${esc(o.title)}</strong><p>${esc(o.impact)}</p>${requirementV1Questions(o.ids)}</article>`).join('')}</div><p class="sub">未新增或关闭OPEN。资料清单、交接及票款规则不补答案，不新增财务状态机；M及M+P整体结束不由财务完成替代。C-04与成交后材料变化仍按04-09保留，本页不解决。</p>`)}
      ${requirementV1Section('⑥ Prototype映射、AC及旧REQ追溯',`<p class="req-v1-boundary">${esc(C.prototypeBoundary)}</p>`+requirementV1Table(['检查项','只读映射结果','需求对应'],C.prototype.map(p=>[
        '<strong>'+esc(p.capability)+'</strong><br>'+esc(p.status),esc(p.current)+'<small class="req-v1-code">'+esc(p.path)+' · '+esc(p.locator)+'</small>',esc(p.target)
      ]))+`<ul class="sub">${C.prototypeNotes.map(t=>`<li>${esc(t)}</li>`).join('')}</ul><h4>可测试验收条件</h4><p class="sub">AC-FIN-01～12全部待执行。只验独立维度、来源及未知规则保护；不把财务交接、部分／分次款、开票准入或交款对账等OPEN包装成已批准的验收规则。</p><div class="req-v1-acceptance">${C.acceptance.map(a=>`<article id="req-v1-${a.id}"><header><strong>${esc(a.id)} ${esc(a.title)}</strong><span>${esc(a.status)}</span></header><dl><dt>Given</dt><dd>${esc(a.given)}</dd><dt>When</dt><dd>${esc(a.when)}</dd><dt>Then</dt><dd>${esc(a.then)}</dd></dl><p class="sub">边界：${esc(a.boundary)}</p></article>`).join('')}</div><h4>旧REQ → 当前财务接口需求</h4><p class="sub">保留旧编号、来源和原始状态，只承接资料与票款接口。原月结、批量开票、重印、收款／收据和外部同步等完整能力不因主题映射全部批准。</p>`+requirementV1Table(['旧REQ','当前行为／OPEN','适用范围'],C.legacyMappings.map(m=>[
        link('requirement',m.id),m.targets.map(id=>id.startsWith('C-')?link('question',id):esc(id)).join(' · '),esc(m.note)
      ]))+`<details class="req-v1-evidence"><summary>已检查但本轮不承接的旧REQ范围</summary><ul>${C.reviewedLegacyNotAdopted.map(m=>`<li>${link('requirement',m.id)}：${esc(m.reason)}</li>`).join('')}</ul></details><p><a href="${encodeURI('../'+R.sourcePath)}" target="_blank" rel="noopener">需求维护原文 ↗</a></p>`)}
    `;
  }
  function requirementV1Partial(R) {
    const C=R.partialScopes;
    const evidence=C.sources.map(s=>`<div class="req-v1-source"><a href="${encodeURI('../'+s.path)}${s.anchor?'#'+s.anchor:''}" target="_blank" rel="noopener">${esc(s.id)} · ${esc(s.title)} ↗</a><small>${esc(s.identity)} ${esc(s.locator||'')}</small></div>`).join('');
    const sourceRefs=ids=>(ids||[]).map(id=>{const t=C.sources.find(s=>s.id===id);return t?`<a href="${encodeURI('../'+t.path)}" target="_blank" rel="noopener">${esc(id)}</a>`:esc(id);}).join(' · ');
    const audit=rows=>requirementV1Table(['核对事项','事实状态','已有依据与未决'],rows.map(a=>[esc(a.title),esc(a.status),esc(a.answer)+'<small class="req-v1-code">'+esc(a.basis)+'</small>']));
    const boundaries=`<p class="req-part-principle">CM ≠ 第四核心业务分类　·　Tender ≠ P／M／M+P　·　来源 ≠ 履约分类</p><div class="req-part-groups">${C.boundaryGroups.map(g=>`<article data-part-group="${g.key}"><header><strong>${esc(g.title)}</strong>${requirementV1Badge(g.maturity)}</header><p>${esc(g.position)}</p><dl><dt>A. 已有明确事实</dt><dd>${esc(g.known)}</dd><dt>B. PARTIAL</dt><dd>${esc(g.partial)}</dd><dt>C. OPEN</dt><dd>${esc(g.open)}</dd></dl>${link('flow',g.reference,'查看既有03流程 →')} ${requirementV1Questions(g.ids)}</article>`).join('')}</div><details class="req-v1-evidence"><summary>CM十项／Tender八项事实核对</summary><h4>CM</h4>${audit(C.cmAudit)}<h4>Tender</h4>${audit(C.tenderAudit)}</details>`;
    const others=`<h4>其他PARTIAL范围：身份与一期边界</h4>`+requirementV1Table(['线索／定位','已知及成熟度','仍不能确定'],C.otherScopes.map(o=>['<strong>'+esc(o.title)+'</strong><br>'+esc(o.kind),esc(o.status)+'<p>'+esc(o.known)+'</p>',esc(o.boundary)+'<br>'+requirementV1Questions(o.openIds)]));
    return `<h2>紧急维修与标书</h2>
      ${requirementV1Section('① 需求摘要',`<p class="req-v1-lead">${esc(C.goal)}</p><p>${requirementV1Badge(C.maturity)} <strong>${esc(C.maturityLabel)}</strong> · ${esc(C.reviewStatus)} · ${esc(C.customerApproval)}</p><p class="sub">${esc(C.factBoundary)}</p><button class="inline-link" data-view="requirements" data-sub="v1:03">合同与客户上下文：引用04-03 →</button>`)}
      ${requirementV1Section('② 业务依据',`<p>模型按 ${sourceRefs(['SOURCE-033'])}；历史CM岗位差异见 ${sourceRefs(['SOURCE-005','SOURCE-001'])}，Tender明确诉求见 ${sourceRefs(['SOURCE-014'])}。10/26 ${requirementV1Basis(C.basis)} 及SOURCE-039只在各自适用范围引用，不扩成CM完整链或客户一期批准。</p><div class="req-v1-links">${['FLOW-CM','FLOW-TENDER'].map(id=>link('flow',id,id==='FLOW-CM'?'03-03 CM →':'03-07 Tender →')).join('')}${['03','04','05','06','07','08','09','10','02'].map(id=>`<button class="inline-link" data-view="requirements" data-sub="v1:${id}">引用04-${id} →</button>`).join('')}</div><details class="req-v1-evidence"><summary>原始沟通、Decision及未决依据</summary>${evidence}</details>`)}
      ${requirementV1Section('③ 系统行为',boundaries+others+`<h4>可验收系统行为</h4>`+requirementV1Table(['行为','角色／前置','系统结果与边界','依据／验收'],C.behaviors.map(b=>[
        `<strong>${esc(b.id.slice(-1))} · ${esc(b.title)}</strong><p>${esc(b.action)}</p>${clauseRevisions(R,b.id)}`,esc(b.role)+'<p>'+esc(b.precondition)+'</p>',esc(b.result)+'<p>'+esc(b.boundary)+'</p>'+(b.requirementOrigin?'<small>'+esc(b.requirementOrigin)+'</small>':''),requirementV1Basis(b.basis)+(b.sourceRefs?.length?'<br>'+sourceRefs(b.sourceRefs):'')+'<br>'+b.acceptanceIds.map(id=>`<a href="#req-v1-${id}">${esc(id)}</a>`).join(' · ')
      ]))+'<p class="sub">'+esc(C.behaviorNote)+'</p>')}
      ${requirementV1Section('④ 对象／状态／权限',`<h4>对象与交接关系</h4>`+requirementV1Table(['对象关系','基数','已有依据／OPEN'],C.relations.map(r=>[
        esc(r.from)+' → '+esc(r.to),esc(r.cardinality),esc(r.meaning)+'<br>'+requirementV1Basis(r.basis)+(r.openIds.length?'<br>'+requirementV1Questions(r.openIds):'')
      ]))+`<h4>来源、归属与处理节点，不是完整状态机</h4><p>${esc(C.stateBoundary)}</p><h4>必要数据</h4>`+requirementV1Table(['对象／字段','含义与要求','依据身份'],C.fields.map(f=>[
        '<strong>'+esc(f.object)+'</strong><br>'+esc(f.field),esc(f.meaning)+'<p>'+esc(f.requirement)+'</p>',esc(f.identity)+(f.basis.length?'<br>'+requirementV1Basis(f.basis):'')
      ]))+`<h4>角色 × 动作 × 数据范围</h4>`+requirementV1Table(['角色','动作','边界／OPEN'],C.permissions.map(p=>[
        esc(p.role),esc(p.action)+'<br>'+esc(p.status),esc(p.boundary)+'<br>'+requirementV1Questions(p.openIds)
      ])))}
      ${requirementV1Section('⑤ OPEN与范围边界',`<div class="req-v1-open-list">${C.opens.map(o=>`<article><strong>${esc(o.title)}</strong><p>${esc(o.impact)}</p>${requirementV1Questions(o.ids)}</article>`).join('')}</div><p class="sub">未新增或关闭OPEN。CM已归P不再重复问归属；Tender／邀请报价不是同义词。来源、公共过程、对象与历史线索分别保留，不从已知存在推定一期已纳入。</p>`)}
      ${requirementV1Section('⑥ Prototype映射、AC及旧REQ追溯',`<p class="req-v1-boundary">${esc(C.prototypeBoundary)}</p>`+requirementV1Table(['检查项','只读映射结果','需求对应'],C.prototype.map(p=>[
        '<strong>'+esc(p.capability)+'</strong><br>'+esc(p.status),esc(p.current)+'<small class="req-v1-code">'+esc(p.path)+' · '+esc(p.locator)+'</small>',esc(p.target)
      ]))+`<h4>可测试验收条件</h4><p class="sub">AC-PART-01～10全部待执行，只验分类、已知片段、引用及未知保护，不是CM／Tender整链、一期批准或产品UAT。</p><div class="req-v1-acceptance">${C.acceptance.map(a=>`<article id="req-v1-${a.id}"><header><strong>${esc(a.id)} ${esc(a.title)}</strong><span>${esc(a.status)}</span></header><dl><dt>Given</dt><dd>${esc(a.given)}</dd><dt>When</dt><dd>${esc(a.when)}</dd><dt>Then</dt><dd>${esc(a.then)}</dd></dl><p class="sub">边界：${esc(a.boundary)}</p></article>`).join('')}</div><h4>旧REQ → 当前PARTIAL范围</h4><p class="sub">保留119条原编号、来源与状态；标书登记、日期及结果名称有原文，完整办理、旧分类映射及历史入口不因本轮引用获一期批准。</p>`+requirementV1Table(['旧REQ','当前行为／OPEN','适用范围'],C.legacyMappings.map(m=>[
        link('requirement',m.id),m.targets.map(id=>id.startsWith('C-')?link('question',id):esc(id)).join(' · '),esc(m.note)
      ]))+`<details class="req-v1-evidence"><summary>已检查但本轮不承接的旧REQ范围</summary><ul>${C.reviewedLegacyNotAdopted.map(m=>`<li>${link('requirement',m.id)}：${esc(m.reason)}</li>`).join('')}</ul></details><p><a href="${encodeURI('../'+R.sourcePath)}" target="_blank" rel="noopener">需求维护原文 ↗</a></p>`)}
    `;
  }
  function requirementV1Common(R) {
    const C=R.commonRules;
    const evidence=C.sources.map(s=>`<div class="req-v1-source"><a href="${encodeURI('../'+s.path)}${s.anchor?'#'+s.anchor:''}" target="_blank" rel="noopener">${esc(s.id)} · ${esc(s.title)} ↗</a><small>${esc(s.identity)} ${esc(s.locator||'')}</small></div>`).join('');
    const sourceRefs=ids=>(ids||[]).map(id=>{const t=C.sources.find(s=>s.id===id);return t?`<a href="${encodeURI('../'+t.path)}" target="_blank" rel="noopener">${esc(id)}</a>`:esc(id);}).join(' · ');
    const graph=`<div class="req-common-map"><section><h4>业务记录追溯关系</h4>${C.contextChain.map((t,i)=>`${i?'<span aria-hidden="true">↓</span>':''}<strong>${esc(t)}</strong>`).join('')}</section><aside><h4>交接与通知分别核对</h4>${C.notificationBoundary.map((t,i)=>`${i?'<span aria-hidden="true">↓</span>':''}<strong>${esc(t)}</strong>`).join('')}<p>公共待办 ≠ 自动通知机制<br>责任归属 ≠ 通知渠道</p><a href="../docs/knowledge/05-pending/OPEN-QUESTIONS.md" target="_blank" rel="noopener">通知原问题 Q-019（原清单） ↗</a></aside></div><p class="sub">${esc(C.graphNote)}</p><p class="req-common-principle">页面Gate PASS ≠ 客户业务签批<br>AC已定义 ≠ 已执行通过<br>Prototype MATCH ≠ 需求正式批准</p>`;
    const references=`<h4>跨域验收原则：只引用原需求及AC</h4>`+requirementV1Table(['公共原则','原需求／AC','边界'],C.acceptanceReferences.map(a=>[esc(a.title),`<button class="inline-link" data-kind="requirements-v1-ac" data-id="${a.reference}|${a.acceptanceId}">04-${a.reference} · ${esc(a.acceptanceId)} →</button>`,esc(a.note)]));
    const numbers=`<h4>编号事实与未决边界</h4>`+requirementV1Table(['对象','已有依据','仍不定义'],C.numberRules.map(n=>[esc(n.object),esc(n.known),esc(n.boundary)]));
    const attachments=`<h4>资料按对象引用</h4>`+requirementV1Table(['业务对象','已有资料依据','边界／引用'],C.attachmentRules.map(a=>[esc(a.object),esc(a.known),esc(a.boundary)+`<br><button class="inline-link" data-view="requirements" data-sub="v1:${a.reference}">04-${a.reference} →</button>`]));
    const handoffs=`<h4>业务交接与通知机制</h4>`+requirementV1Table(['交接','已有依据','未决边界'],C.handoffs.map(h=>[esc(h.title),esc(h.known),esc(h.boundary)]));
    return `<h2>通用规则与验收</h2>
      ${requirementV1Section('① 需求摘要',`<p class="req-v1-lead">${esc(C.goal)}</p><p>${requirementV1Badge(C.maturity)} <strong>${esc(C.maturityLabel)}</strong> · ${esc(C.reviewStatus)} · ${esc(C.customerApproval)}</p><p class="sub">${esc(C.factBoundary)}</p><button class="inline-link" data-view="requirements" data-sub="v1:03">合同与客户上下文：引用04-03 →</button>`)}
      ${requirementV1Section('② 业务依据',`<p>Michael人工确认 ${requirementV1Basis(C.basis)}；纸单编号候选见 ${sourceRefs(['SOURCE-022'])}，采购知会边界见 ${sourceRefs(['SOURCE-032'])}。现有需求及工作记录只作为需求／验收表达依据，不代替客户事实。</p><div class="req-v1-links">${['03','04','05','06','07','08','09','10','11','02'].map(id=>`<button class="inline-link" data-view="requirements" data-sub="v1:${id}">引用04-${id} →</button>`).join('')}</div><details class="req-v1-evidence"><summary>原始沟通、Decision及未决依据</summary>${evidence}</details>`)}
      ${requirementV1Section('③ 系统行为',graph+references+numbers+attachments+handoffs+`<h4>可验收系统行为</h4>`+requirementV1Table(['行为','角色／前置','系统结果与边界','依据／验收'],C.behaviors.map(b=>[
        `<strong>${esc(b.id.slice(-1))} · ${esc(b.title)}</strong><p>${esc(b.action)}</p>${clauseRevisions(R,b.id)}`,esc(b.role)+'<p>'+esc(b.precondition)+'</p>',esc(b.result)+'<p>'+esc(b.boundary)+'</p>'+(b.requirementOrigin?'<small>'+esc(b.requirementOrigin)+'</small>':''),requirementV1Basis(b.basis)+(b.sourceRefs?.length?'<br>'+sourceRefs(b.sourceRefs):'')+'<br>'+b.acceptanceIds.map(id=>`<a href="#req-v1-${id}">${esc(id)}</a>`).join(' · ')
      ]))+'<p class="sub">'+esc(C.behaviorNote)+'</p>')}
      ${requirementV1Section('④ 规则、对象与权限',`<h4>对象与交接关系</h4>`+requirementV1Table(['对象关系','基数','已有依据／OPEN'],C.relations.map(r=>[
        esc(r.from)+' → '+esc(r.to),esc(r.cardinality),esc(r.meaning)+'<br>'+requirementV1Basis(r.basis)+(r.openIds.length?'<br>'+requirementV1Questions(r.openIds):'')
      ]))+`<h4>业务结果、验收与权限分别表达</h4><p>${esc(C.stateBoundary)}</p><h4>必要数据</h4>`+requirementV1Table(['对象／字段','含义与要求','依据身份'],C.fields.map(f=>[
        '<strong>'+esc(f.object)+'</strong><br>'+esc(f.field),esc(f.meaning)+'<p>'+esc(f.requirement)+'</p>',esc(f.identity)+(f.basis.length?'<br>'+requirementV1Basis(f.basis):'')
      ]))+`<h4>角色 × 动作 × 数据范围</h4>`+requirementV1Table(['角色','动作','边界／OPEN'],C.permissions.map(p=>[
        esc(p.role),esc(p.action)+'<br>'+esc(p.status),esc(p.boundary)+'<br>'+requirementV1Questions(p.openIds)
      ])))}
      ${requirementV1Section('⑤ 当前OPEN与范围边界',`<div class="req-v1-open-list">${C.opens.map(o=>`<article><strong>${esc(o.title)}</strong><p>${esc(o.impact)}</p>${requirementV1Questions(o.ids)}</article>`).join('')}</div><p class="sub">未新增或关闭OPEN。Q-019通知问题、C-09编号和既有资料权限问题继续保留；政府编号不移入C-15，普通接受凭据不误归现场款C-06。</p>`)}
      ${requirementV1Section('⑥ Prototype映射、AC及旧REQ追溯',`<p class="req-v1-boundary">${esc(C.prototypeBoundary)}</p>`+requirementV1Table(['检查项','只读映射结果','需求对应'],C.prototype.map(p=>[
        '<strong>'+esc(p.capability)+'</strong><br>'+esc(p.status),esc(p.current)+'<small class="req-v1-code">'+esc(p.path)+' · '+esc(p.locator)+'</small>',esc(p.target)
      ]))+`<h4>可测试验收条件</h4><p class="sub">AC-COM-01～08全部待执行，只验公共引用、识别、分层和未知保护；原87项AC保持待执行，不在本轮执行04整体Gate或产品验收。</p><div class="req-v1-acceptance">${C.acceptance.map(a=>`<article id="req-v1-${a.id}"><header><strong>${esc(a.id)} ${esc(a.title)}</strong><span>${esc(a.status)}</span></header><dl><dt>Given</dt><dd>${esc(a.given)}</dd><dt>When</dt><dd>${esc(a.when)}</dd><dt>Then</dt><dd>${esc(a.then)}</dd></dl><p class="sub">边界：${esc(a.boundary)}</p></article>`).join('')}</div><h4>旧REQ → 当前公共规则</h4><p class="sub">保留119条原编号、来源和状态；旧通知、后缀、附件、存储与归档诉求只作追溯，不批准未知技术策略或统一业务政策。</p>`+requirementV1Table(['旧REQ','当前行为／OPEN','适用范围'],C.legacyMappings.map(m=>[
        link('requirement',m.id),m.targets.map(id=>id.startsWith('C-')?link('question',id):esc(id)).join(' · '),esc(m.note)
      ]))+`<details class="req-v1-evidence"><summary>已检查但本轮不承接的旧REQ范围</summary><ul>${C.reviewedLegacyNotAdopted.map(m=>`<li>${link('requirement',m.id)}：${esc(m.reason)}</li>`).join('')}</ul></details><p><a href="${encodeURI('../'+R.sourcePath)}" target="_blank" rel="noopener">需求维护原文 ↗</a></p>`)}
    `;
  }
  // 2026-12-24 MILESTONE-AB-PRD-INVENTORY-DRAFT.md, Michael's decision log.
  // Keep the decision layer separate from the unmodified V1 source and its review status.
  const prdDecisions = [
    {"id": "D-02", "title": "提交 CP／SR 即完工", "kind": "替代旧条款", "domain": "pFulfillment", "clause": "04-06-H", "field": "result", "after": "以 12/19「师傅提交 CP/SR 即完工、不需主管审批」覆盖旧 PRD 条款"},
    {"id": "D-03", "title": "返修关联与缺签说明", "kind": "新增", "domain": "pFulfillment", "clause": "04-06-H", "field": "boundary", "after": "一期按「可选关联原单 + 缺签必填原因说明」落 PRD，最终随客户签批"},
    {"id": "D-04", "title": "分阶段施工与放行", "kind": "已修订", "domain": "materialSupply", "clause": "04-09-F", "field": "result", "after": "保留 C-04 待客户确认；PRD 先按 3 步写清：批次备齐通知主管 → 主管决定先派第 1 阶段 → 整单保持「进行中」至最终 CP 完工"},
    {"id": "D-05", "title": "标书交接与防重复领料", "kind": "新增", "domain": "partialScopes", "clause": "04-11-F", "field": "result", "after": "一期做「中标一键转交主管/派工池 + 关联报价防重复领料/派单」，岗位人选保留 C-03/15 待客户确认"},
    {"id": "D-06", "title": "财务冲销与回执", "kind": "已修订", "domain": "financeHandoff", "clause": "04-10-H", "field": "boundary", "after": "Michael 跟进黄志刚核实 12/23 回执；一期按「不删原账、人工冲销/红字留痕」落 PRD，细则保留 C-14 待客户确认"}
  ];
  function revisionComparison(R, change) {
    const {id,title,kind,domain,clause,field,after} = change;
    const before = R[domain]?.behaviors.find(b => b.id === clause)?.[field];
    return `<details class="prd-change" open><summary><span data-kind-label="${kind}">${kind}</span> ${id} · ${title} <small>${clause}</small></summary>
      <div><section><strong>改前 · V1 相关原文</strong><p><del>${esc(before || '未找到对应原文')}</del></p></section>
      <section><strong>改后 · 12/24 内部决策原文</strong><p><mark>${esc(after)}</mark></p></section></div></details>`;
  }
  function prdRevisionBar(R) {
    const rounds = (R.roundHistory || []).slice().reverse().map(r => {
      const domain = [R.callIntake,R.quotation,R.pFulfillment,R.mService,R.mpControl,R.materialSupply,R.financeHandoff,R.partialScopes]
        .find(item => item && r.round.startsWith(item.id.slice(0,5)));
      const version = domain?.version || R.version;
      const date = version.match(/(20\d{2})(\d{2})(\d{2})/)?.slice(1).join('-');
      return `<li><strong>${esc(r.round)}</strong><small>版本日期 ${date || '未记录'} · ${esc(version)} · 批准人未具名</small>
        <p>${esc(r.scope.current.join('；'))}</p><small>${esc(r.note)}</small></li>`;
    });
    return `<details class="prd-revisions"><summary>修订记录 <strong>${esc(R.version)}</strong> <span>2026-12-24 · 5 项内部决策</span></summary>
      <p>批准人 Michael · D-02～D-06 为内部决策，尚未写入 V1 正文，客户待确认项保留。</p>
      ${prdDecisions.map(change => revisionComparison(R,change)).join('')}
      <ol>${rounds.join('')}</ol></details>`;
  }
  function clauseChanges(){
    const completion=prdDecisions.find(c=>c.id==='D-02');
    return [...prdDecisions,...completionRefs.map(([clause,domain,field])=>({...completion,clause,domain,field}))];
  }
  function clauseRevisions(R,clause){
    return clauseChanges().filter(c=>c.clause===clause).map(c=>revisionComparison(R,c)).join('');
  }
  function distinguishBaseline(){
    const root=$('.prd-body');
    if(!root?.querySelector('.revision-note'))return;
    const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
    // Mark only superseded wording, preserving adjacent scope and evidence.
    const superseded=/(?:CP提交不能自动等于P完成|(?:最终)?CP提交与主管确认分[开离]|主管按已确认规则完成P|主管(?:核对(?:并|／)?确认(?:本次工作完成|本次工作)?|确认(?:P完成|P完工|本次工作完成|本次工作|本次工单|完成条件|完成|结果|(?=[，。；／及分主]|$)))|交主管核对)/g;
    const nodes=[];
    while(walker.nextNode()){
      const node=walker.currentNode;
      if(!node.parentElement.closest('details,button,a,del,mark,.revision-note,.req-v1-source')&&node.data.search(superseded)!==-1)nodes.push(node);
    }
    for(const node of nodes){
      const fragments=[];
      let start=0;
      for(const match of node.data.matchAll(superseded)){
        const old=document.createElement('del');
        old.className='prior-completion';
        old.title='V1 旧口径，已由 D-02 替代';
        old.textContent=match[0];
        fragments.push(node.data.slice(start,match.index),old);
        start=match.index+match[0].length;
      }
      node.replaceWith(...fragments,node.data.slice(start));
    }
  }
  function requirementsView() {
    const v2 = !state.sub || state.sub.startsWith('v2:');
    return `<div class="prd-tools"><label class="prd-switch">文档版本<select id="prd-version-select" aria-label="文档版本">
      <option value="v2:01"${v2 ? ' selected' : ''}>PRD V2 规格书（Markdown 单源）</option>
      <option value="v1:04"${!v2 ? ' selected' : ''}>旧版 V1（原稿留底）</option>
    </select></label><a class="prd-full" href="./prd-v2.html">完整规格书 ↗</a><button type="button" data-prd-print>打印</button></div>` + (v2 ? specification() : requirementsOriginal());
  }

  let reader, loading;
  function specification() {
    if (!reader) {
      loading ||= import('./prd-markdown.js').then(async module => {
        reader = { chapters: await module.loadChapters(), render: module.prdMarkdown };
        if (state.view === 'requirements' && !state.search) render();
      }).catch(() => {
        loading = null;
        const message = document.querySelector('#prd-loading');
        if (message) message.textContent = '规格书加载失败，请刷新重试';
      });
      return '<p id="prd-loading">正在加载规格书…</p>';
    }
    const chapters = reader.chapters;
    const current = chapters.find(c => state.sub === 'v2:'+c.id) || chapters[0];
    const index = chapters.indexOf(current);
    const label = c => c.id+' '+esc(c.title.split(' / ')[0]);
    const menu = chapters.map(c => `<button data-view="requirements" data-sub="v2:${c.id}"
      ${c===current?'class="selected" aria-current="page"':''}>${label(c)}</button>` +
      (c===current ? c.sections.map(s => `<button data-prd-anchor="${s.anchor}">${esc(s.title.split('（')[0].replace(/\x60/g,''))}</button>`).join('') : '')).join('');
    const step = (c,text) => c ? `<button data-view="requirements" data-sub="v2:${c.id}">${text}</button>` : '';
    const links = `<footer><a href="../${esc(current.sourcePath)}" target="_blank" rel="noopener">查看 Markdown 原文 ↗</a>
      <button data-view="flows">02 业务流程 →</button></footer>`;
    return `<div class="view req-v1 spec" data-requirements-version="v2">
      <label class="req-v1-mobile-nav">章节<select id="requirements-v1-page">${chapters.map(c =>
        `<option value="v2:${c.id}" ${c===current?'selected':''}>${label(c)}</option>`).join('')}</select></label>
      <div class="req-v1-layout"><nav class="req-v1-local-nav" aria-label="规格书章节"><div>${menu}</div>${links}</nav>
      <article><header><h2>${label(current)}</h2><div>${step(chapters[index-1],'← 上一章')}${step(chapters[index+1],'下一章 →')}</div></header>
      <small>${esc(current.sourcePath.split('/').slice(-2).join('/'))}</small>
      ${EN_SOURCE_BANNER}
      ${reader.render(current)}</article></div>${links}</div>`;
  }

  function requirementsOriginal() {
    if (!D.requirementsV1) return legacyRequirementsView();
    const R={...D.requirementsV1,pages:D.requirementsV1.pages.map(p=>({...p,title:pageTitles[p.id]||p.title,
      group:p.id==='11'?'二、业务域需求':p.id==='12'?'三、公共要求':p.group}))};
    const pageId=state.sub.startsWith('v1:')?state.sub.slice(3):'00';
    const legacy=!!state.sub&&!state.sub.startsWith('v1:');
    const current=R.pages.find(p=>p.id===pageId)||R.pages[0];
    const groups=[...new Set(R.pages.map(p=>p.group))];
    const navItem=p=>`<button class="${!legacy&&current.id===p.id?'selected':''}" data-view="requirements" data-sub="v1:${p.id}"${!legacy&&current.id===p.id?' aria-current="page"':''}><span>04-${p.id}</span> ${esc(p.title)}${pageChanges(p.id).length?'<small class="revision-dot">修订</small>':''}</button>`;
    const localNav=`<nav class="req-v1-local-nav" aria-label="系统需求二级目录">${groups.map(g=>`<div><h3>${esc(g)}</h3>${R.pages.filter(p=>p.group===g).map(navItem).join('')}</div>`).join('')}<details><summary>历史追溯（归档）</summary><button data-view="requirements" data-sub="legacy" class="${legacy?'selected':''}">历史REQ／需求追溯（119条）</button><button data-view="requirements" data-sub="本轮要求核对">10/12沟通增量（39项）</button></details></nav>`;
    const mobileNav=`<label class="req-v1-mobile-nav">系统需求目录<select id="requirements-v1-page">${R.pages.map(p=>`<option value="v1:${p.id}"${!legacy&&current.id===p.id?' selected':''}>04-${p.id} ${esc(p.title)}${pageChanges(p.id).length?' · 修订':''}</option>`).join('')}<option value="legacy"${legacy?' selected':''}>历史REQ／需求追溯（119条）</option><option value="本轮要求核对"${state.sub==='本轮要求核对'?' selected':''}>归档 · 10/12 沟通增量</option></select></label>`;
    let body;
    if (legacy) body=`<div class="req-v1-legacy-note"><h2>历史REQ／需求追溯</h2><p>119条原编号、来源和待确认状态保留，不作为已批准开发清单。客户／合同的当前表达见 <button class="inline-link" data-view="requirements" data-sub="v1:03">04-03 →</button>。</p></div>`+legacyRequirementsView();
    else if (current.id==='00') body=requirementV1Overview(R);
    else if (current.id==='01') body=requirementV1Objects(R);
    else if (current.id==='02') body=requirementV1States(R);
    else if (current.id==='03') body=requirementV1Customer(R);
    else if (current.id==='04'&&R.callIntake) body=requirementV1Call(R);
    else if (current.id==='05'&&R.quotation) body=requirementV1Quotation(R);
    else if (current.id==='06'&&R.pFulfillment) body=requirementV1P(R);
    else if (current.id==='07'&&R.mService) body=requirementV1M(R);
    else if (current.id==='08'&&R.mpControl) body=requirementV1MP(R);
    else if (current.id==='09'&&R.materialSupply) body=requirementV1MR(R);
    else if (current.id==='10'&&R.financeHandoff) body=requirementV1Finance(R);
    else if (current.id==='11'&&R.partialScopes) body=requirementV1Partial(R);
    else if (current.id==='12'&&R.commonRules) body=requirementV1Common(R);
    else body=`<h2>04-${current.id} ${esc(current.title)}</h2><p>${requirementV1Badge(current.maturity)} ${esc(current.note)}</p><p class="req-v1-boundary">本轮仅建立结构入口，尚未编写本业务域需求，不代表需求批准或功能完成。</p><button class="inline-link" data-view="requirements" data-sub="v1:03">查看本轮客户／合同需求样板 →</button>`;
    if (!legacy) {
      const changes=pageChanges(current.id);
      const summary=pageSummary[Number(current.id)];
      body=`<section class="prd-brief">${['本页结论','一期边界','待客户项'].map((label,i)=>`<p><strong>${label}</strong>${esc(summary[i])}</p>`).join('')}</section>
        <label class="revision-filter"><input type="checkbox"> 仅看本轮修订项（${changes.length}）</label>
        <div class="revision-only">${changes.map(c=>revisionComparison(R,c)).join('')||'<p>本页没有本轮修订。</p>'}</div>
        <div class="prd-body">${current.id!=='00'&&changes.some(c=>c.id==='D-02')?'<p class="revision-note">D-02 · 师傅提交最终 CP／本次 SR 即完工，无需主管审批。删除线保留旧版对照。</p>':''}${body}</div>`;
    }
    return `<div class="view req-v1" data-requirements-version="${esc(R.version)}">${legacy ? '' : prdRevisionBar(R)}${mobileNav}<div class="req-v1-layout">${localNav}<div class="req-v1-content">${body}</div></div></div>`;
  }
  function legacyRequirementsView() {
    if (state.sub === '本轮要求核对') {
      const rows=D.latestRules||[];
      return `<div class="view">${U?'<p class="sync-inline-note">系统需求确认仍阻塞。下方“本轮”保留原10/12批次身份；10/26知识确认不等于这些REQ已批准。</p>':''}${panel('本轮沟通要求核对', `<p class="sub">${esc(D.preparation?.reviewedAt)} · ${rows.length}项。沟通工作副本逐段核对；明确记录与一期批准分开，细则仍待客户确认。</p><div class="table-wrap"><table><thead><tr><th>要求</th><th>原文内容</th><th>来源和位置</th><th>记录状态</th><th>范围建议</th><th>对应需求</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${esc(r.id)}<br>${esc(r.title)}</td><td>${esc(r.rule)}</td><td>${fileAnchor(r.sourceFileId,r.sourceId)}<br>${esc(r.locator)}<br>${esc(r.sourceLevel)}</td><td>${esc(r.evidenceStatus)}</td><td>${esc(r.scopeProposal)}<br>${esc(r.batch)}</td><td>${link('requirement',r.requirementId)}</td></tr>`).join('')}</tbody></table></div>`, '旧REQ编号保留；新要求以UPD编号关联原文，不默认扩大本期范围。')}</div>`;
    }
    const selectedModule = D.moduleNames.includes(state.sub) ? state.sub : state.module;
    const list = D.requirements.filter(r => !selectedModule || r.module === selectedModule);
    return `<div class="view">${U ? '<p class="sync-inline-note">系统需求确认仍阻塞；现有REQ仅保留原记录，需承接10/26业务确认后逐项核对，本轮未批准或设计新需求。</p>' : ''}${panel('系统需求', `<div class="requirements-intro"><strong>按真实业务模块查看系统如何承接流程。</strong><span>REQ 状态仍保留原确认栏；业务流程关联不等于需求已批准。</span></div>${reqTable(list)}`, selectedModule ? `当前模块：${selectedModule}` : '从业务流程进入需求，或按模块查看承接范围')}</div>`;
  }
  function clarificationPanel() {
    const c=D.userClarifications;
    if(!c)return '';
    return panel('本轮业务核对记录 · 2026-10-16', `<p>${esc(c.note)}</p><div class="file-actions"><a class="btn" href="${encodeURI('../'+c.questionsPath)}">问题清单：C编号及本轮补充</a><a class="btn" href="${encodeURI('../'+c.path)}">17项回答与原话依据</a></div><p>下一项先向用户核实：${esc(D.internalReview?.guidedQuestion || '')}</p>`, '只完成记录和问题同步；客户待决未关闭，原型本轮未改。');
  }
  const signaturePending='内部已定口（待客户签字）', undecided='真正未决（待客户拍板）';
  const decisionRows=[
    ['一期范围','一期纳入哪些业务？','12/19 纳入维修、保养、投标、内部仓库、移动单据、财务与权限统计，直接 PO 暂缓。'],
    ['状态权限','业务对象如何进入和结束？','提交最终 CP／本次 SR 即完工，其他对象的终态仍需逐项核对。'],
    ['状态权限','夜班跨区和特殊操作由谁授权？','12/24 明确中标转交方向，具体接手人和跨区名单待核。'],
    ['内部仓库','分批备料后怎样放行施工？','12/24 按批次备齐通知主管，由主管决定阶段派工，整单至最终 CP 才完成。'],
    ['紧急维修','紧急任务撞期如何改派？','紧急仅为优先级，拒绝、改期与协调权限待定。'],
    ['财务','现场收款后如何交款对账？','现场已收款不重复收费，交款和对账岗位待定。'],
    ['客户服务','后续施工是否沿用原服务记录？','恢复原单或新建关联单的编号规则待定。'],
    ['移动单据','师傅如何完工及补证？','12/19 提交 CP／SR 即完工，无需主管审批。12/24 明确缺签须说明，返修可选关联原单。'],
    ['通用规则','单据前缀和编号如何组合？','待客户提供样张核对编号和关联规则。'],
    ['保养','保养首尾期及改期如何计算？','按合同排期，续保提醒与例外周期待定。'],
    ['移动单据','能否独立创建或修改服务报告？','无来电记录建单及提交后修改权限待定。'],
    ['通用规则','附件如何限量、保留和调阅？','照片数量、原件保留期及调阅授权待定。'],
    ['内部仓库','撤单、重开或改料怎样影响下游？','已采购材料、排程及发票如何联动仍待核。'],
    ['财务','组合单如何分摊及冲销？','12/24 暂按人工冲销留痕，分摊细则及会计回执待核。'],
    ['标书','回标与报价如何交付并留回执？','中标交接需防重复领料和派单，日期映射及回执待核。'],
    ['一期范围','借用与升降设备是否另立需求？','12/19 一期暂缓，后续是否独立立项待定。']
  ];
  function decisionFor(id){
    const row=decisionRows[Number(id.slice(2))-1];
    if(!row||!/^C-\d{2}$/.test(id))return null;
    const [module,title,latest]=row;
    return {id,module,title,latest,status:['C-01','C-04','C-08'].includes(id)?signaturePending:undecided};
  }
  function questionsView() {
    const rows=activeQuestions.map(q=>decisionFor(q.id)).filter(Boolean);
    const options=key=>[...new Set(rows.map(r=>r[key]))].map(x=>`<option>${esc(x)}</option>`).join('');
    return `<div class="view questions-current"><section class="panel"><h2>决策中心</h2>
      <p>内部口径仍待签字。未决事项先由项目组核实，再提交客户。</p>
      <div class="toolbar"><select aria-label="状态" id="decision-status"><option value="">全部状态</option>${options('status')}</select>
      <select aria-label="模块" id="decision-module"><option value="">全部模块</option>${options('module')}</select>
      <a class="file-link" href="${encodeURI('../'+D.workRegister.clientExport.path)}">客户表 v1.0 ↗</a></div>
      <div class="decision-grid">${rows.map(r=>`<button data-kind="question" data-id="${r.id}" data-module="${r.module}" data-status="${r.status}">
        <strong>${r.id} · ${r.module}</strong><small>${r.status}</small><b>${r.title}</b><span>${r.latest}</span></button>`).join('')}</div>
      <div class="log-pages"><button class="btn" id="decision-prev" disabled>上一页</button><span role="status" id="decision-count">1 / ${Math.ceil(rows.length/10)} 页 · 共 ${rows.length} 项</span><button class="btn" id="decision-next">下一页</button></div></section></div>`;
  }
  function filterDecisions(page=1){
    const buttons=[...document.querySelectorAll('.decision-grid button')];
    const rows=buttons.filter(b=>['status','module'].every(k=>!$('#decision-'+k).value||$('#decision-'+k).value===b.dataset[k]));
    const pages=Math.max(1,Math.ceil(rows.length/10));
    buttons.forEach(b=>b.hidden=true);
    rows.slice((page-1)*10,page*10).forEach(b=>b.hidden=false);
    $('#decision-prev').disabled=page===1;
    $('#decision-next').disabled=page===pages;
    $('#decision-count').textContent=`${page} / ${pages} 页 · 共 ${rows.length} 项`;
  }
  document.addEventListener('change',e=>{if(e.target.matches('#decision-module,#decision-status'))filterDecisions()});
  document.addEventListener('click',e=>{if(e.target.matches('#decision-prev,#decision-next'))filterDecisions(e.target.id==='decision-next'?2:1)});
  function evidenceView() {
    const sub = state.sub || 'Source';
    if (sub === 'Source') return `<div class="view">${U?panel('10/26证据身份与追溯',`<p>客户会议原始表达、AI纪要、Codex审计推断、Michael人工确认及OPEN分别记录，不能互相冒充。</p>${U.sources.map(s=>`<div class="sync-source-row"><strong>${esc(s.id)} · ${esc(s.name)}</strong><span>${esc(s.identity)}</span><div>${s.paths.map((p,i)=>`<a class="file-link" href="${encodeURI('../'+p)}" target="_blank" rel="noopener">${esc(s.paths.length>1?'原件'+(i+1):'打开原文')} ↗</a>`).join(' ')}</div></div>`).join('')}${confirmationRef([1,2,7,11,12,14,15,16,19,20])}`):''}${sourceList()}</div>`;
    if (sub === 'Fact') return `<div class="view">${panel('Fact · 事实与规则', `<div class="toolbar"><select id="fact-status-filter"><option value="">全部事实状态</option>${['CONFIRMED', 'PARTIAL', 'OPEN', 'CONFLICT'].map(s => `<option value="${s}" ${state.factStatus === s ? 'selected' : ''}>${s}</option>`).join('')}</select><span class="sub">证据层入口；事实状态不等同于交付状态</span></div>${factTable(D.facts.filter(f => !state.factStatus || f.status === state.factStatus))}`)}</div>`;
    if (sub === 'Decision') return `<div class="view">${decisionView()}</div>`;
    if (sub === 'Change') return `<div class="view">${panel('Change · 已确认变化', D.changes.map(c => `<button class="decision-row" data-kind="change" data-id="${c.id}"><strong>${esc(c.id)} · ${esc(c.title)}</strong>${statusBadge(c.status)}</button>`).join(''), '保留变更前后的可追溯入口')}</div>`;
    return `<div class="view">${traceView()}</div>`;
  }
  function decisionView() {
    const sub = state.sub || 'Decision';
    if (sub === 'Open Question') return `<div class="view">${panel('Open Question', questionsList(activeQuestions), 'PENDING 与 CONFLICT 未被提升为已确认 Decision')}</div>`;
    if (sub === 'Change') return `<div class="view">${panel('已确认变化', D.changes.map(c => `<button class="decision-row" data-kind="change" data-id="${c.id}"><strong>${esc(c.id)} · ${esc(c.title)}</strong>${statusBadge(c.status)}</button>`).join(''), '变化与旧结论均保留可追溯入口')}</div>`;
    return `<div class="view">${U?panel('Michael会后20项人工确认 · 10/26',`<p>项目负责人现场复盘，非客户正式签字；与旧Decision的替代范围见原文，未自动关闭冲突。</p>${confirmationRef(Array.from({length:20},(_,i)=>i+1))}${latestSourceLink()}`):''}${panel('历史 Decision', `<div class="decision-list">${D.decisions.filter(d => d.status === 'CONFIRMED').map(d => `<button class="decision-row" data-kind="decision" data-id="${d.id}"><strong>${esc(d.id)} · ${esc(d.title)}</strong><span>${esc(d.content)}</span>${statusBadge(d.status)}</button>`).join('')}</div>`, '17 条历史讨论结论；原编号及状态保留，需结合最新人工确认的适用边界阅读，不代表当前业务定稿。')}</div>`;
  }
  function traceView() {
    const rows = D.traces.filter(t => !state.module || maps.requirements.get(t.requirementId)?.module === state.module);
    const columns = [ ['sourceFileIds','Fact Source','file'], ['factIds','Fact','fact'], ['decisionIds','Decision','decision'], ['flowIds','Flow','flow'], ['requirementId','Requirement','requirement'], ['prdFileIds','PRD','file'], ['pageIds','Prototype','page'], ['sddFileIds','SDD','file'], ['tddFileIds','TDD','file'], ['testFileIds','Test','file'] ];
    const cell = (t, [key,,kind]) => { const ids = key === 'requirementId' ? [t[key]] : t[key]; return `<td>${ids?.length ? refs(kind, ids) : `<span class="empty-ref">${key === 'sourceFileIds' ? 'MISSING SOURCE' : 'UNLINKED'}</span>`}</td>`; };
    return `<div class="view">${panel('项目追溯矩阵', `<div class="toolbar"><select id="module-filter"><option value="">全部模块</option>${D.moduleNames.map(m => `<option value="${esc(m)}" ${state.module === m ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select><span class="sub">${counts.explicitTraceEdges} 条显式关联边 · ${counts.unlinkedRequirements} 条需求未关联当前场景</span></div><div class="table-wrap"><table class="trace-table"><thead><tr>${columns.map(c => `<th>${c[1]}</th>`).join('')}<th>标记</th></tr></thead><tbody>${rows.map(t => `<tr>${columns.map(c => cell(t,c)).join('')}<td>${t.flags.map(x => `<span class="trace-flag">${esc(x)}</span>`).join('')}</td></tr>`).join('')}</tbody></table></div>`, '从任意 ID 点击可双向反查；缺少的环节保留空缺标记')}</div>`;
  }
  function internalReviewPanel() {
    const r=D.internalReview;
    if(!r)return '';
    const reviewEntry=r.userReviewPath?panel('请你审查：7组已整改的局部流程', `<p>建议先看派工备注和维修完工纸。清单包含入口、演示人员、样例、操作和判断标准；材料回写、打印发号及整链未通过部分单列。</p><div class="file-actions"><a class="btn" href="${encodeURI('../'+r.userReviewPath)}">打开内部审查清单</a></div><p class="sub">用户意见尚未取得，不自动替代客户签收或完整UAT。</p>`):'';
    const guided=(r.guidedQuestion||r.guidedKnown)?panel(r.guidedQuestion?'先向你核实一个交接问题':'交接说明已记录', `${r.guidedKnown?`<p>已按你的说明记录：${esc(r.guidedKnown)}。</p>`:''}${r.guidedSequence?`<p>业务顺序：${esc(r.guidedSequence)}。</p>`:''}${r.guidedQuestion?`<p><strong>${esc(r.guidedQuestion)}</strong></p>`:''}<p>${esc(r.guidedAudience)}</p>${r.guidedInternalNext?`<p class="sub">下一步：${esc(r.guidedInternalNext)}</p>`:''}<div class="file-actions"><a class="btn" href="${encodeURI('../'+(r.srFinanceReviewPath||r.candidatePath))}">查看例子和依据</a></div>`):'';
    return clarificationPanel()+reviewEntry+guided+panel('首批内部核对与整改复测 · '+esc(r.date), `<p>${esc(r.conclusion)}</p><div class="file-actions"><a class="btn" href="${encodeURI('../'+r.baselinePath)}">需求与流程对照</a><a class="btn" href="${encodeURI('../'+r.reviewPath)}">整改前走查</a><a class="btn" href="${encodeURI('../'+r.resultPath)}">首轮整改证据</a><a class="btn" href="${encodeURI('../'+r.quotationReviewPath)}">报价局部整改证据</a><a class="btn" href="${encodeURI('../'+r.materialReviewPath)}">材料交接整改证据</a>${r.srFinanceReviewPath?`<a class="btn" href="${encodeURI('../'+r.srFinanceReviewPath)}">CP/SR及主管完工证据</a>`:''}<a class="btn" href="${encodeURI('../'+r.candidatePath)}">材料断点候选</a></div><p class="sub">${esc(r.note)} 已实现、内部子项通过、客户批准和业务验收分别记录。</p>`);
  }
  function statusView() {
    const p=D.preparation;
    return `<div class="view">${latestNotice()}${U ? '<p class="sync-inline-note">当前阶段：业务流程确认。需求事实与业务流程均进行中；系统需求与原型确认阻塞；开发、测试／UAT、上线未开始。下一步准备第一批整链，当前尚不可认定部门测试就绪。</p><details class="sync-history"><summary>历史检查、旧推进建议与资料统计（非当前进度）</summary>' : ''}${internalReviewPanel()}${panel('当前阶段与范围', `<p>完整业务分批定稿。Codex负责内部核对、整改、复测与三个入口维护，用户确认具体成果及成熟候选。材料断点和未决规则尚需处理，暂不客户定稿。局部检查不代表全链已走通。</p><div class="file-actions"><a class="btn" href="${encodeURI('../'+p.mainPath)}">推进Excel：查看当前批次与责任</a><a class="btn" href="${encodeURI('../'+p.clientPath)}">客户确认表草案</a></div><p class="sub">${esc(p.progressSource)} 正式评审人和日期按实际记录，不预填签批。</p>`)}
      ${panel('准备成果与下一步', `<ul><li>${p.latestRequests}项沟通要求，逐条有原文位置和范围边界。</li><li>${p.clientQuestions}个客户决策主题；先核对内部依据与原型断点，准备成熟后再评审范围和真正未决项。</li><li>${p.draftUatCount}个UAT场景草案，尚未全链执行或客户签收。</li><li>7/7为历史自动回归记录，不代表当前版本。Objective筛选子项已复核，其他问题按复核记录区分已变化/待动态验证。</li></ul>`)}
      ${panel('项目状态摘要', `<div class="overview-metrics"><button class="stat ok" data-view="evidence" data-sub="Decision"><strong>${counts.decisions}</strong><span>历史讨论记录</span></button><button class="stat pending" data-view="questions"><strong>${counts.openQuestions}</strong><span>待确认问题</span></button><button class="stat conflict" data-view="evidence" data-sub="Fact"><strong>${counts.conflicts}</strong><span>资料冲突</span></button><button class="stat base" data-view="requirements"><strong>${counts.requirements}</strong><span>系统需求条目</span></button><button class="stat base" data-view="evidence" data-sub="Traceability"><strong>${counts.sourceToPrototypeCoveragePercent}%</strong><span>主题关联（非验收）</span></button><button class="stat base" data-view="design" data-sub="Prototype"><strong>2.0</strong><span>原型版本</span></button></div>`, '这些是资料和关联概况，不代表业务验收或定版进度')}
      ${panel('交付资料状态', `<div class="delivery-grid">${D.deliverables.map(deliveryCard).join('')}</div>`, '资料存在、范围覆盖与验收状态分别记录')}
      ${panel('知识主题关联', `<div class="module-grid">${D.moduleNames.map(m=>{const rows=D.requirements.filter(r=>r.module===m);return `<div class="module-card"><h3>${esc(m)}</h3><p>${rows.filter(r=>r.flowIds.length).length}/${rows.length}条有业务主题关联</p></div>`}).join('')}</div>`, '这是资料关联，不是需求批准率、原型完成率或项目进度。')}
    ${U?'</details>':''}</div>`;
  }
  function searchView(query) {
    const low = query.toLowerCase(); const hits = [];
    for (const [kind, list, label] of [['fact',D.facts,x=>x.title+' '+x.statement],['decision',D.decisions,x=>x.title+' '+x.content],['flow',D.flows,x=>x.name+' '+x.summary],['requirement',D.requirements,x=>x.title+' '+x.legacyId],['page',D.pages,x=>x.name+' '+x.key],['file',D.files,x=>[x.name,x.projectPath,x.category,x.sourceType,...(x.aliases||[]),...(x.sourceIds||[])].join(' ')]]) {
      for (const item of list) if ((item.id+' '+label(item)).toLowerCase().includes(low)) hits.push({ kind, id:item.id, title:kind==='file'?item.name:item.title||item.name||item.content, note:kind==='file'?item.projectPath:item.status||'' });
    }
    return `<div class="view">${panel('全局搜索', `<p class="sub">“${esc(query)}” · ${hits.length} 条匹配；显示前 100 条</p><div class="search-results">${hits.slice(0,100).map(x => `<button class="search-hit" data-kind="${x.kind}" data-id="${x.id}"><strong>${esc(x.kind.toUpperCase())} · ${x.id}</strong><span>${esc(x.title)}</span><small>${esc(x.note)}</small></button>`).join('') || '<div class="empty-state">没有匹配结果</div>'}</div>`)}</div>`;
  }
  function flowsCombinedView() {
    return state.sub === '业务全景图' ? overview() : flowsView();
  }
  function testManagement() {
    const bugs=window.HUB_HOME?.bugs || [];
    return `<div class="view test-management">
      <div class="rule-switch" role="tablist" aria-label="测试管理">
        <button role="tab" id="cases-tab" aria-controls="cases-pane" aria-selected="true">测试用例</button>
        <button role="tab" id="bugs-tab" aria-controls="bugs-pane" aria-selected="false" tabindex="-1">Bug 列表</button>
      </div>
      <div role="tabpanel" id="cases-pane" aria-labelledby="cases-tab">
        <ec-cases id="v12-root"></ec-cases><details class="qa-history"><summary>历史追溯（归档）</summary><a href="qa.html#overview">v1.1 历史快照 ↗</a></details>
      </div>
      <section role="tabpanel" id="bugs-pane" aria-labelledby="bugs-tab" hidden class="panel home-records">
        <h2>EC 工单系统 · Bug 列表</h2>
        <p class="bug-totals">工单待复测 ${bugs.filter(b=>b.status==='已报告／待同版复测' && b.module!=='Hub').length} 条 · Hub 界面问题 ${bugs.filter(b=>b.module==='Hub').length} 条（单列）</p>
        <div class="log-filter">
          <label>模块<select id="bug-module"><option value="">全部模块</option><option value=":ec">工单系统（不含 Hub）</option>
            ${[...new Set(bugs.map(b=>b.module))].sort().map(m=>`<option>${esc(m)}</option>`).join('')}</select></label>
          <label>搜索<input id="bug-query" type="search" placeholder="编号、问题、状态或来源"></label>
          <button class="btn" id="bug-reset">清空</button>
        </div>
        <p id="bug-count" role="status">显示 ${bugs.length} 条</p>
        ${table('Bug 列表',['编号','模块','问题','状态','截图'],bugs.map(b=>{
          const count=new Set(b.photos.flatMap(p=>p.files.map(f=>f[1]))).size;
          const links=b.photos.reduce((n,p)=>n+p.links.length,0);
          return `<tr data-bug="${esc(b.id)}"><td>${recordButton(b,b.id)}</td><td>${esc(b.module)}</td>
            <td>${esc(b.issue)}</td><td>${esc(b.status)}</td><td>${count ? count+' 张':'无'}${links ? '<small>来源链接 '+links+'</small>':''}</td></tr>`;
        }))}
      </section></div>`;
  }
  function filterBugs(){
    const module=$('#bug-module').value, words=$('#bug-query').value.trim().toLowerCase().split(/\s+/);
    let n=0;
    document.querySelectorAll('#bugs-pane tr[data-bug]').forEach((tr,i)=>{
      const b=window.HUB_HOME.bugs[i];
      const text=[b.id,b.type,b.place,b.module,b.issue,b.status,b.source,b.sourceId,b.version].join(' ').toLowerCase();
      tr.hidden=!!((module===':ec' ? b.module==='Hub' : module && b.module!==module) || !words.every(q=>text.includes(q)));
      if(!tr.hidden)n++;
    });
    $('#bug-count').textContent=n ? `显示 ${n} 条` : module===':ec' && !window.HUB_HOME.bugs.some(b=>b.module!=='Hub')
      ? '暂无已核实并导入的工单缺陷，原始记录待核。' : '没有匹配的问题，请调整筛选条件。';
  }
  document.addEventListener('input',e=>{if(e.target.matches('#bug-module,#bug-query'))filterBugs()});
  document.addEventListener('click',e=>{
    if(e.target.id==='bug-reset'){
      $('#bug-module').value=$('#bug-query').value='';
      filterBugs();
    }
    const row=e.target.closest('#bugs-pane tr[data-bug]');
    if(row && !e.target.closest('button'))row.querySelector('button').click();
  });
  function selectTestTab(target){
    for(const tab of document.querySelectorAll('.test-management [role=tab]')){
      const selected=tab===target;
      tab.setAttribute('aria-selected',String(selected));
      tab.tabIndex=selected ? 0 : -1;
      document.getElementById(tab.getAttribute('aria-controls')).hidden=!selected;
    }
    target.focus({preventScroll:true});
  }
  document.addEventListener('keydown',e=>{
    if(e.target.matches('.test-management [role=tab]') && ['ArrowLeft','ArrowRight'].includes(e.key)){
      e.preventDefault();
      selectTestTab($('.test-management [aria-selected=false]'));
    }
  });

  function bugSource(bug) {
    return bug.source.startsWith('https://alidocs.dingtalk.com/notable/record?') ?
      `<a href="${esc(bug.source)}" target="_blank" rel="noopener noreferrer">查看钉钉原记录 · ${esc(bug.sourceId)}（需原权限）</a>` : '';
  }
  function bugImages(bug) {
    return ['问题截图','复测截图'].map((label,i)=>{
      const {files,links,missing}=bug.photos[i];
      return `<h3>${label}</h3><div class="bug-gallery">${files.map(([alt,path])=>
        `<button data-photo><img src="${esc(path)}" alt="${esc(alt)}"><span>${esc(alt)} · 查看原图</span></button>`
      ).join('') || (i===0 && bug.id==='C-30'?'无图片 · 原记录未附图':'无图片')}</div>
        ${links.map(([label,url])=>`<p><a href="${esc(url)}" rel="noopener noreferrer" target="_blank">受限来源 · ${esc(label)}</a>（未导入图片）</p>`).join('')}
        ${missing.map(name=>`<p>未取得图片 · ${esc(name)}</p>`).join('')}`;
    }).join('');
  }
  let photoOrigin;
  function closePhoto(){
    const viewer=$('#bug-viewer');
    if(!viewer)return;
    viewer.remove();
    $('#record-body').hidden=false;
    modal.scrollTop=photoOrigin.y;
    photoOrigin.button.focus({preventScroll:true});
    photoOrigin=null;
  }
  modal.addEventListener('cancel',e=>{
    if($('#bug-viewer')){e.preventDefault();closePhoto()}
  });
  modal.addEventListener('error',e=>{
    const button=e.target.closest('[data-photo]');
    if(button){button.disabled=true;button.textContent='图片未嵌入或不可用，请按原权限查阅来源'}
  },true);
  document.addEventListener('click',e=>{
    const tab=e.target.closest('.test-management [role=tab]');
    if(tab)return selectTestTab(tab);
    if(e.target.closest('[data-photo-back]'))return closePhoto();
    const button=e.target.closest('[data-photo]');
    if(!button)return;
    const img=button.querySelector('img');
    photoOrigin={button,y:modal.scrollTop};
    $('#record-body').hidden=true;
    modal.insertAdjacentHTML('beforeend',`<div id="bug-viewer">
      <div class="photo-bar"><button class="btn" data-photo-back>← 返回详情</button>
      <button class="btn" data-zoom aria-pressed="false">原始尺寸</button></div>
      <p>${esc(img.alt)}</p><div class="photo-scroll" tabindex="0"><img src="${esc(img.getAttribute('src'))}" alt="${esc(img.alt)}"></div></div>`);
    modal.scrollTop=0;
    $('[data-photo-back]').focus({preventScroll:true});
    $('[data-zoom]').onclick=ev=>{
      const zoom=$('.photo-scroll').classList.toggle('original');
      ev.target.setAttribute('aria-pressed',String(zoom));
      ev.target.textContent=zoom?'适应宽度':'原始尺寸';
    };
  });

  function switchPolicyTab(tab) {
    const panel=$('#policy-text');
    state.sub=tab.dataset.policy;
    for(const item of tab.parentElement.children){
      item.setAttribute('aria-selected',String(item===tab));
      item.tabIndex=item===tab ? 0 : -1;
    }
    panel.setAttribute('aria-labelledby',tab.id);
    panel.innerHTML=governanceView(undefined,true);
    tab.focus({preventScroll:true});
  }
  document.addEventListener('click',event=>{
    const tab=event.target.closest('[data-policy]');
    if(tab)switchPolicyTab(tab);
  });
  document.addEventListener('keydown',event=>{
    if(!event.target.matches('[data-policy]'))return;
    const tabs=Array.from(event.target.parentElement.children);
    const i=tabs.indexOf(event.target);
    const next={ArrowLeft:i-1,ArrowRight:i+1,Home:0,End:tabs.length-1}[event.key];
    if(next===undefined)return;
    event.preventDefault();
    switchPolicyTab(tabs[(next+tabs.length)%tabs.length]);
  });

  const compactMap=matchMedia('(max-width: 1050px)');
  function policyDiagram(){
    const {policyVersion,flow,atlas,gates=[]}=window.HUB_HOME;
    const mobile=compactMap.matches, width=mobile?370:1240;
    const text=(x,y,value,size=16,color='#173746',weight=500)=>
      `<text x="${x}" y="${y}" fill="${color}" font-size="${size}" font-weight="${weight}">${esc(value)}</text>`;
    const box=(x,y,w,h,fill,r=12)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;
    const ruleCount=atlas.rules.length;
    const top=mobile?(ruleCount>5?306:276):(ruleCount>5?172:154), step=mobile?182:306, card=mobile?338:286;
    const foot=top+(mobile?728:222), height=foot+(mobile?265:160);
    let svg=box(0,0,width,height,'#f1f5f7',16)+box(0,0,width,top-16,'#103e40',14);
    svg+=text(18,32,'EC 项目规范一图通  '+policyVersion,mobile?21:26,'white',700);
    svg+=text(mobile?18:960,mobile?59:32,'AGENTS.md  /  '+(gates.length===6?'六条红线':'五条红线'),16,'#a6e7d9',650);
    atlas.rules.forEach((rule,i)=>{
      const x=mobile?18:(ruleCount>5?18+(i%3)*404:18+i*242);
      const y=mobile?88+i*28:(ruleCount>5?66+Math.floor(i/3)*28:74);
      svg+=text(x,y,'0'+(i+1),15,'#85dfca',700)+text(x+29,y,rule,mobile?16:17,'white',650);
    });
    const states=atlas.states.split(' ≠ ');
    if(mobile){
      svg+=text(18,ruleCount>5?260:230,states.slice(0,2).join(' ≠ '),14,'#bdebe3');
      svg+=text(18,ruleCount>5?280:250,'≠ '+states.slice(2).join(' ≠ '),14,'#bdebe3');
    }else svg+=text(18,ruleCount>5?132:113,atlas.states,16,'#bdebe3');
    flow.forEach(([title,body],i)=>{
      const x=16+(mobile?0:i*step),y=top+(mobile?i*step:0),h=mobile?160:200;
      const ink=['#075e54','#29558b','#654596','#8c491b'][i];
      const [who,modules,...actions]=body.split(' · ');
      svg+=box(x,y,card,h,'white')+box(x+14,y+14,34,27,ink,7);
      svg+=text(x+21,y+33,'0'+(i+1),15,'white',700)+text(x+57,y+34,title,19,ink,700);
      svg+=text(x+14,y+65,who,15,ink,650)+text(x+14,y+(mobile?90:99),modules,15,'#334e62',650);
      actions.forEach((v,j)=>{svg+=text(x+14,y+(mobile?119:143)+j*24,v,15)});
      if(i<3)svg+=text(x+(mobile?card/2-8:card),y+(mobile?h+18:105),mobile?'↓':'→',19,'#206c65',700);
    });
    svg+=box(12,foot,width-24,height-foot-12,'#dfeeea')+text(25,foot+27,'四个日常入口',17,'#10564d',700);
    const labels=['查资料','记进度','客户表','验原型'];
    atlas.entries.forEach((v,i)=>{svg+=text(mobile?25:25+i*298,foot+54+(mobile?i*23:0),labels[i]+'  /  '+v,15)});
    [atlas.check,atlas.mock].forEach((cmd,i)=>{
      const y=foot+(mobile?156+i*51:92+i*32);
      svg+=text(25,y,i?'原型演示 · 仅 Mock':'改动前检查 · missing 0',14,'#10564d',700);
      svg+=text(mobile?25:245,y+(mobile?21:0),cmd,mobile?12:16);
    });
    return `<svg class="policy-flow" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="EC 项目规范一图通 ${esc(policyVersion)}">${svg}</svg>`;
  }
  compactMap.addEventListener('change',()=>{
    const svg=$('.policy-flow');
    if(svg)svg.outerHTML=policyDiagram();
  });
  document.addEventListener('click',event=>{
    const opener=event.target.closest('[data-map-open]');
    if(!opener)return;
    const dialog=$('#policy-viewer'),area=dialog.querySelector('section');
    area.append(opener.querySelector('svg'));
    area.scrollTo(0,0);
    dialog.showModal();
    dialog.onclose=()=>{
      opener.append(area.querySelector('svg'));
      area.classList.remove('zoomed');
      opener.focus({preventScroll:true});
    };
    const zoom=dialog.querySelector('[data-map-zoom]');
    zoom.textContent='放大 2×';
    zoom.onclick=()=>{
      const expanded=area.classList.toggle('zoomed');
      zoom.textContent=expanded?'适应宽度':'放大 2×';
      area.scrollTop*=expanded?2:0.5;
      if(!expanded)area.scrollLeft=0;
    };
    area.ondblclick=()=>zoom.click();
  });

  function governanceView(source, panelOnly=false) {
    const docs=window.HUB_HOME?.governance || [];
    const selected=docs.find(d=>d.file===(source || state.sub)) || docs[0];
    if(!selected)return '<p>未加载规范，请运行 node project-hub/scripts/build-v2.js --hub-only</p>';
    const jump=(d,text)=>`<button class="btn" data-view="governance" data-sub="${esc(d.file)}" aria-pressed="${d===selected}">${esc(text)}</button>`;
    const inline=text=>esc(text).replaceAll('\\|','|')
      .replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>').replace(/`([^`]+)`/g,'<code>$1</code>')
      .replace(/\[([^\]]+)\]\(([\w.-]+\.md)\)/g,(raw,label,file)=>{
        const d=docs.find(d=>d.file===file);
        return d ? jump(d,label) : raw;
      });
    const lines=selected.markdown.replace('本草案获批后，','').replace('草案 / 评审中','初稿 / 评审中').split(/\r?\n/);
    const body=[];
    for(let i=0;i<lines.length;i++){
      const s=lines[i].trim();
      if(!s || s==='---')continue;
      if(s.startsWith('|')){
        const cells=line=>line.trim().slice(1,-1).split(/(?<!\\)\|/).map(v=>inline(v.trim()));
        const headings=cells(s), rows=[];
        i++;
        while(lines[i+1]?.startsWith('|'))rows.push('<tr>'+cells(lines[++i]).map(v=>'<td>'+v+'</td>').join('')+'</tr>');
        body.push('<div class="policy-grid">'+table('规范对照',headings,rows)+'</div>');
      }else if(s.startsWith('```')){
        const code=[];
        while(++i<lines.length && !lines[i].trim().startsWith('```'))code.push(lines[i]);
        body.push('<pre>'+esc(code.join('\n'))+'</pre>');
      }else {
        const tag=s.startsWith('# ')?'h2':s.startsWith('## ')?'h3':s.startsWith('### ')?'h4':'p';
        body.push(`<${tag}>${inline(s.replace(/^(?:#+|>)\s*/,''))}</${tag}>`);
      }
    }
    if(source)return `<article class="policy"><small>docs/governance/${esc(selected.file)}</small>${body.join('')}</article>`;
    const panel=`<small>来源 · docs/governance/${esc(selected.file)}</small>
        ${EN_SOURCE_BANNER}
        ${body.join('')}`;
    if(panelOnly)return panel;
    const {gates}=window.HUB_HOME;
    const moduleName=d=>d.markdown.split('\n')[0].replace(/^# /,'');
    return `<div class="view policy">
      <section class="panel policy-map" aria-label="项目规范全景图">
        <button data-map-open aria-label="全屏查看 EC 项目规范一图通" aria-haspopup="dialog">${policyDiagram()}<span>全屏查看 ↗</span></button>
        <dialog id="policy-viewer" aria-label="规范全景图"><form method="dialog"><button class="btn" type="button" data-map-zoom>放大 2×</button><button class="btn" autofocus>关闭</button></form><section tabindex="0"></section></dialog>
        <small>来源 · AGENTS.md、00～07 规范与 HOME.md</small>
        <details class="policy-gates">
          <summary>AGENTS.md · ${gates.length === 6 ? '六条铁律' : '五条铁律'} <span>展开全文</span></summary>
          <ol>${gates.map(line=>`<li>${inline(line)}</li>`).join('')}</ol>
        </details>
        <h3>总纲与七个模块</h3>
        <nav role="tablist" aria-label="项目规范模块">${docs.map((d,i)=>`
          <button class="btn" role="tab" id="policy-tab-${i}" data-policy="${esc(d.file)}" aria-controls="policy-text"
            aria-selected="${d===selected}" tabindex="${d===selected?0:-1}">${i?esc(moduleName(d)):'00 总纲'}</button>`).join('')}</nav>
      </section>
      <article id="policy-text" role="tabpanel" aria-labelledby="policy-tab-${docs.indexOf(selected)}" tabindex="0" class="panel">${panel}</article></div>`;

  }

  function syncFoldButton(article) {
    const btn = article?.querySelector('[data-fold-all]');
    if (!btn) return;
    const folds = [...article.querySelectorAll(':scope > details.md-fold')];
    const anyOpen = folds.some(d => d.open);
    btn.setAttribute('aria-pressed', String(!anyOpen));
    btn.textContent = anyOpen ? '全部折叠' : '全部展开';
  }
  function enableCollapsibleSections(article) {
    if (!article || article.dataset.foldReady === '1') return;
    let headings = [...article.children].filter(el => el.matches('h3[id]'));
    if (!headings.length) headings = [...article.children].filter((el, i) => i > 0 && el.tagName === 'H2');
    if (!headings.length) return;
    article.dataset.foldReady = '1';
    const headingSet = new Set(headings);
    const bar = document.createElement('div');
    bar.className = 'md-fold-bar';
    bar.innerHTML = `<span class="md-fold-meta">共 ${headings.length} 节 · 点击大标题可单节折叠</span><button type="button" class="md-fold-all" data-fold-all aria-pressed="false">全部折叠</button>`;
    let topAnchor = article.querySelector(':scope > header') || article.querySelector(':scope > h2');
    if (topAnchor && topAnchor.nextElementSibling?.tagName === 'SMALL') topAnchor = topAnchor.nextElementSibling;
    if (topAnchor && topAnchor.nextElementSibling?.classList.contains('en-source-banner')) topAnchor = topAnchor.nextElementSibling;
    if (topAnchor) topAnchor.after(bar);
    else article.prepend(bar);
    for (const heading of headings) {
      const details = document.createElement('details');
      details.className = 'md-fold';
      details.open = true;
      if (heading.id) details.id = heading.id;
      const summary = document.createElement('summary');
      summary.className = 'md-fold-summary';
      summary.innerHTML = `<span class="md-fold-title">${heading.innerHTML}</span><span class="md-fold-chevron" aria-hidden="true">▾</span>`;
      const body = document.createElement('div');
      body.className = 'md-fold-body';
      let next = heading.nextSibling;
      while (next && !headingSet.has(next)) {
        const after = next.nextSibling;
        body.append(next);
        next = after;
      }
      details.append(summary, body);
      details.addEventListener('toggle', () => syncFoldButton(article));
      heading.replaceWith(details);
    }
  }

  let devResources;
  function devDocsView() {
    devResources ||= Promise.all([
      import('./prd-markdown.js'),
      fetch('data/dev-docs.json', {cache:'no-cache'}).then(response => {
        if (!response.ok) throw Error(response.status);
        return response.json();
      })
    ]);
    const selected = state.sub;
    devResources.then(([{prdMarkdown}, docs]) => {
      const panel = $('#dev-docs');
      if (!panel || state.sub !== selected) return;
      const doc = docs.find(d => d.id === selected) || docs[0];
      panel.innerHTML = `<div class="dev-tabs">${docs.map(d =>
        `<button class="btn" data-view="dev-docs" data-sub="${esc(d.id)}" aria-pressed="${d === doc}">${esc(d.label)}</button>`
      ).join('')}<a href="../${esc(doc.sourcePath)}" target="_blank" rel="noopener">查看 Markdown 原文 ↗</a></div>
        <article><h2>${esc(doc.title)}</h2>${EN_SOURCE_BANNER}${prdMarkdown(doc)}</article>`;
      enableCollapsibleSections(panel.querySelector('article'));
    }).catch(() => {
      devResources = null;
      const panel = $('#dev-docs');
      if (panel) panel.textContent = '开发设计加载失败，请重新进入。';
    });
    return '<section class="panel" id="dev-docs">正在加载开发设计…</section>';
  }

  const renderers = { 'dev-docs': devDocsView, governance: governanceView, qa: testManagement, harness: harnessView, progress: progressView, overview, flows: flowsCombinedView, requirements: requirementsView, design: requirementsView, questions: questionsView, status: progressView, evidence: evidenceView, facts: factsView, decisions: decisionView, trace: traceView };
  function render() { nav(); $('#content').innerHTML = state.search ? searchView(state.search) : renderers[state.view]();
    if($('.prd-body'))distinguishBaseline();
    const specArticle = $('.spec article');
    if (specArticle) enableCollapsibleSections(specArticle);
    // Keep the diagram at its original scale and expand only the hit area.
    for(const link of document.querySelectorAll('.flows-detail svg .p-quote-open-marker')){
      const box=link.querySelector('rect');
      if(!box)continue;
      const target=box.cloneNode(false);
      target.setAttribute('class','marker-hit');
      target.setAttribute('y',Number(box.getAttribute('y'))+Number(box.getAttribute('height'))/2-32);
      target.setAttribute('height',64);
      link.prepend(target);
    }
    for(const svg of document.querySelectorAll('.flows-detail .single-diagram')){
      const pane=document.createElement('div');
      pane.className='flow-pan';
      pane.setAttribute('aria-label','流程图，可横向滑动');
      pane.tabIndex=0;
      svg.replaceWith(pane);
      pane.append(svg);
    }
    if($('#decision-count'))filterDecisions();
    if($('#v12-root')&&!customElements.get('ec-cases')&&!document.querySelector('#qa-data')){
      for(const [id,src] of [['qa-data','data/qa-v12.js'],['qa-component','assets/qa-v12-switch.js']]){
        const script=document.createElement('script');
        script.id=id;script.async=false;script.src=src;document.head.append(script);
      }
    }
  }
  let drawerOrigin;
  function closeDrawer() {
    const pane=$('#drawer');
    if(!pane.classList.contains('open'))return;
    drawerOrigin?.focus({preventScroll:true});
    if(pane.contains(document.activeElement))document.activeElement.blur();
    pane.classList.remove('open');
    pane.setAttribute('aria-hidden','true');
  }
  function navigate(view, sub = '', flow = '', module = '') {
    if (view === 'overview') { view = 'flows'; sub = '业务全景图'; }
    if (view === 'design' || view === 'status') { view = 'progress'; sub = ''; }
    if (view === 'flows') {
      if (sub === '业务全景图' && !flow) {
        // show panoramic overview diagram
      } else {
        const entry = sub.startsWith('group:') ? flowGroups().find(g => g.key === sub.slice(6))?.entries[0] : null;
        if (entry) { flow = entry.flowId || ''; sub = entry.structure ? 'structure:' + entry.structure : maps.flows.get(flow)?.name || ''; }
        if (!sub && !flow) { sub = '业务全景图'; }
        else if (sub === '各业务流程') { flow = flow || 'FLOW-P'; sub = maps.flows.get(flow)?.name || '各业务流程'; }
      }
    }
    closeDrawer(); state.view = view; state.sub = sub; state.module = module || (view === 'requirements' && D.moduleNames.includes(sub) ? sub : ''); state.factStatus = ''; if (view === 'flows') state.flow = flow || (sub && sub !== '业务全景图' ? D.flows.find(f => f.name === sub)?.id || 'FLOW-P' : 'FLOW-P'); else if (flow) state.flow = flow; state.search = ''; $('#global-search').value = ''; render(); window.scrollTo({top:0,behavior:'instant'});
    if(view==='governance' && sub){
      const article=$('#policy-text');
      article.focus({preventScroll:true});
      article.scrollIntoView({block:'start',behavior:'instant'});
    }
  }

  function drawer(html) {
    const pane=$('#drawer');
    if(!pane.classList.contains('open'))drawerOrigin=document.activeElement;
    $('#drawer-content').innerHTML=html;
    pane.classList.add('open');
    pane.setAttribute('aria-hidden','false');
    pane.scrollTop=0;
    $('#drawer-close').focus({preventScroll:true});
  }
  function detailRow(label, value) { return `<dt>${esc(label)}</dt><dd>${value ?? '<span class="empty-ref">UNLINKED</span>'}</dd>`; }
  function detail(id, kind) {
    if (kind === 'flow-playbook') {
      const pb = (window.__HUB_PLAYBOOKS || {})[id];
      if (!pb) return;
      let checks = {}, savedReviews = {};
      try { checks = JSON.parse(localStorage.getItem('ec_hub_playbook_checks_v1') || '{}'); } catch {}
      try { savedReviews = JSON.parse(localStorage.getItem('ec_hub_flow_review_v1') || '{}'); } catch {}
      const rv = savedReviews[id] || { status: 'pending', reason: '' };
      const done = pb.steps.filter((_, i) => checks[`${id}:${i}`]).length;
      return drawer(`
        <p class="eyebrow">专属端到端核对剧本 · ${esc(pb.duration)}</p>
        <h2>${esc(pb.title)}</h2>
        <div class="pb-meta">
          <div class="pb-meta-row"><strong>测试入口：</strong><span>${esc(pb.env)}</span></div>
          <div class="pb-meta-row"><strong>涉及账号：</strong><span>${esc(pb.accounts)}</span></div>
          <div class="pb-meta-row"><strong>推荐样例：</strong><span>${esc(pb.sample)}</span></div>
          <div class="file-actions" style="margin-top:8px;flex-wrap:wrap">
            <a class="btn primary" href="http://127.0.0.1:18863/" target="_blank" rel="noopener">打开正式原型电脑端 (18863) ↗</a>
            <a class="btn" href="http://127.0.0.1:18863/mobile/" target="_blank" rel="noopener">打开正式原型手机端 (18863) ↗</a>
          </div>
        </div>
        <div class="pb-progress"><span>逐步照做并勾选（自动保存）</span><span>已完成 ${done} / ${pb.steps.length} 步</span></div>
        <ol class="pb-list">
          ${pb.steps.map((s, i) => {
            const key = `${id}:${i}`;
            const checked = Boolean(checks[key]);
            return `<li class="pb-step ${checked ? 'is-checked' : ''}">
              <input type="checkbox" data-pb-check="${esc(key)}" data-pb-flow="${esc(id)}" ${checked ? 'checked' : ''} aria-label="步骤 ${i+1}">
              <div>
                <div class="pb-step-head"><span class="pb-step-num">第 ${i+1} 步</span><span class="pb-step-role">${esc(s.role)}</span></div>
                <div class="pb-step-body"><strong>操作：</strong>${esc(s.action)}</div>
                <div class="pb-step-expect"><strong>过关标准：</strong>${esc(s.expect)}</div>
              </div>
            </li>`;
          }).join('')}
        </ol>
        <div class="pb-footer-box">
          <strong style="display:block;margin-bottom:8px;font-size:13px">本条流程核对结论（与首页总表同步）</strong>
          <div class="review-ctrl">
            <div class="review-btn-group">
              <button type="button" class="rv-btn is-pending ${rv.status === 'pending' ? 'active' : ''}" data-rv-set="${esc(id)}" data-rv-val="pending" data-rv-in-drawer="1">待核对</button>
              <button type="button" class="rv-btn is-pass ${rv.status === 'pass' ? 'active' : ''}" data-rv-set="${esc(id)}" data-rv-val="pass" data-rv-in-drawer="1">标记已核对</button>
              <button type="button" class="rv-btn is-fail ${rv.status === 'fail' ? 'active' : ''}" data-rv-set="${esc(id)}" data-rv-val="fail" data-rv-in-drawer="1">标记不通过</button>
            </div>
            <input type="text" class="rv-reason ${rv.status === 'fail' ? 'is-fail' : ''}" data-rv-reason="${esc(id)}" value="${esc(rv.reason || '')}" placeholder="${rv.status === 'fail' ? '请填写不通过原因…' : '核对备注／问题说明（选填，自动保存）'}">
          </div>
        </div>
      `);
    }
    if (kind === 'big-task') {
      const t = (window.__HUB_BIG_TASKS || []).find(x => x.id === id);
      if (!t) return;
      return drawer(`
        <p class="eyebrow">${esc(t.num)}</p>
        <h2>${esc(t.title)}</h2>
        <div style="margin:8px 0 14px"><span class="badge ${t.tone}">${esc(t.status)}</span></div>
        <h3>过关标准</h3>
        <p>${esc(t.doneWhen)}</p>
        <h3>推进细节与修复记录</h3>
        <ul class="bt-step-list">${t.steps.map(([st, tone, text]) => `<li><span class="mx-pill tone-${tone}">${esc(st)}</span><span>${esc(text)}</span></li>`).join('')}</ul>
        ${t.reviewChecklist?.length ? `
          <h3>需要你复核的地方</h3>
          <div class="bt-review-box"><ul>${t.reviewChecklist.map(item => `<li>${esc(item)}</li>`).join('')}</ul></div>
        ` : ''}
        ${t.walkthrough?.length ? `
          <h3>业务流程操作步骤（手把手）</h3>
          <ol class="bt-flow-steps">${t.walkthrough.map(step => `<li>${step}</li>`).join('')}</ol>
        ` : ''}
        ${t.evidenceNote ? `<h3>验证证据与底账</h3><div class="bt-evidence-note">${esc(t.evidenceNote)}</div>` : ''}
        ${t.links?.length ? `<h3>精准直达入口</h3><div class="file-actions" style="flex-wrap:wrap">${t.links.join('')}</div>` : ''}
      `);
    }
    if (kind === 'requirements-v1-ac') {
      const [page,ac]=String(id).split('|');
      if (!D.requirementsV1?.commonRules?.acceptanceReferences.some(r=>r.reference===page&&r.acceptanceId===ac)) return;
      navigate('requirements','v1:'+page);
      requestAnimationFrame(()=>document.getElementById('req-v1-'+ac)?.scrollIntoView({block:'start'}));
      return;
    }
    if (kind === 'requirements-v1-current') return navigate('requirements',id==='12'?'v1:12':id==='11'?'v1:11':id==='10'?'v1:10':id==='09'?'v1:09':id==='08'?'v1:08':id==='07'?'v1:07':id==='06'?'v1:06':id==='05'?'v1:05':id==='04'?'v1:04':'v1:03');
    if (kind === 'instant-followup') {
      const latest=U?.instantFollowup;if(!latest)return;
      return drawer(`<h2>即时维修：最新已答／未答边界</h2><p class="sync-inline-note">${esc(latest.id)} · ${esc(latest.sourceId)} · ${esc(latest.authority)} · ${esc(latest.date)}</p><h3>已明确</h3><ul>${latest.rules.map(t=>`<li>${esc(t)}</li>`).join('')}</ul><h3>C-06仍PENDING／C-08公共未决保留</h3><ul>${latest.pending.map(t=>`<li>${esc(t)}</li>`).join('')}</ul><p><a class="file-link" href="${encodeURI('../'+latest.sourcePath)}#${esc(latest.anchor)}" target="_blank" rel="noopener">最新确认原文与历史替代边界 ↗</a></p><p><a class="file-link" href="../docs/knowledge/05-pending/OPEN-QUESTIONS.md#instant-followup-c06-20261027" target="_blank" rel="noopener">知识库C-06最新范围 ↗</a></p>`);
    }
    if (kind === 'p-quote-test-chain') return drawer(testChainPanel());
    if (kind === 'current-business-overview') return drawer(progressView({ showOverview: true }));
    if (kind === 'confirmation1026') {
      const c=U?.confirmations.find(c=>c.id===id);if(!c)return;
      return drawer(`<h2>${esc(c.title)}</h2><p class="sync-inline-note">${esc(c.id)} · ${esc(U.authority)} · 2026-10-26</p><div class="sync-confirmation-body">${esc(c.body)}</div>${latestSourceLink('查看确认全文、原始材料及新旧解释')}`);
    }
    if (kind === 'current-node') {
      const original=D.flows.find(f=>f.nodes.some(n=>n.id===id));if(!original)return;
      const f=displayFlow(original), n=f.nodes.find(n=>n.id===id);if(!n?.confirmationIds)return;
      return drawer(`<div class="drawer-kicker">当前节点 · ${esc(flowDisplayName(f))}</div><h2>${esc(n.label)}</h2>${statusBadge('PARTIAL')}<p class="sync-inline-note">Michael会后人工确认用于当前展示；业务整链未通过，描述标签不等于已批准状态机。</p><dl class="detail-grid">${detailRow('负责角色',esc(n.actor))}${detailRow('业务动作',esc(n.action))}${detailRow('处理阶段',esc(n.state))}${detailRow('原节点ID',esc(n.id))}</dl><h3>10/26人工确认依据</h3>${confirmationRef(n.confirmationIds)}${latestSourceLink()}<h3>仍待确认</h3>${questionsList(activeQuestions.filter(q=>q.flowIds?.includes(f.id)&&['OPEN','PENDING','CONFLICT'].includes(q.status)))}<details class="sync-history"><summary>修正前的原节点及原始追溯</summary><p>${esc(n.previousRecord.label)} · ${esc(n.previousRecord.actor)}</p><p>${esc(n.previousRecord.action)}</p>${link('node',id,'查看原节点完整记录')}</details>`);
    }
    if (kind === 'work-task') {
      const t = D.workRegister.workView?.items.find(x => x.id === id) || D.workRegister.tasks.find(x => x.id === id); if (!t) return;
      const dependencies = t.prerequisites?.map(d => `<li><strong>${esc(d.kind)}</strong>：${esc(d.condition)}${refs('work-task', d.itemIds)}</li>`).join('');
      const related = [...new Set([t.parentTaskId, ...(t.referenceTaskIds || [])].filter(x => x && x !== t.id))];
      return drawer(`<h2>${esc(t.displayTitle || t.title)}</h2>${statusBadge(t.viewStatus || t.status, true)}<dl class="detail-grid">${detailRow('编号', esc(t.id))}${detailRow('负责人', esc(t.executionOwner || t.owner))}${detailRow('下一份成果', esc(t.nextDeliverable || '见下一步'))}${detailRow('完成条件', esc(t.doneWhen))}${detailRow('已有进展', esc(t.progressNote || ''))}${detailRow('当前结果', esc(t.result || '尚未记录完成结果'))}${detailRow('未完成／阻塞', esc(t.blocker || '未记录单独阻塞'))}${detailRow('前置与衔接', esc(t.dependencyNote || t.dependencies || '按本批实际条件推进'))}${detailRow('下一步', esc(t.next))}${detailRow('客户确认', esc(t.customerConfirmation))}${detailRow('原型修改', esc(t.prototypeChange))}${detailRow('业务验收', esc(t.businessAcceptance))}</dl>${t.steps?.length ? `<h3>核对清单</h3><ul>${t.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ul>` : ''}${dependencies ? `<h3>相关前置</h3><ul>${dependencies}</ul>` : ''}${t.questionIds?.length ? `<h3>相关待决主题</h3>${refs('question', t.questionIds)}` : ''}${related.length ? `<h3>原任务与相关记录</h3>${refs('work-task', related)}` : ''}<h3>依据与检查记录</h3><p>${esc(t.evidence)}</p><p class="sub">任务完成、客户确认和业务验收分别记录；历史局部检查不代表当前整链通过。</p>`);
    }
    if (kind === 'node') {
      const flow = D.flows.find(f => f.nodes.some(n => n.id === id)); const n = flow?.nodes.find(n => n.id === id); if (!n) return;
      const current = U && displayFlow(flow).nodes.find(x=>x.id===id)?.confirmationIds;
      const relReq = D.requirements.filter(r => r.flowIds.includes(flow.id));
      const nodeIndex = flow.nodes.findIndex(x => x.id === id); const previous = nodeIndex > 0 ? flow.nodes[nodeIndex - 1] : null;
      const factIds = [...new Set([...(n.decisionIds || []).filter(x=>x.startsWith('CONFIRMED-')).map(x => 'FACT-' + x.slice(-3)).filter(x => maps.facts.has(x)),...(n.latestFactIds||[])])];
      const openQuestions = activeQuestions.filter(q => ['OPEN','PENDING','CONFLICT'].includes(q.status) && q.flowIds?.includes(flow.id));
      const decisionRows = (n.decisionIds || []).map(did => { const d = maps.decisions.get(did); return `<div class="knowledge-row">${link('decision', did)}<span>${esc(d?.title || d?.content || '')}</span></div>`; }).join('') || '<span class="empty-ref">当前节点没有单独挂载 Decision</span>';
      return drawer(`<div class="drawer-kicker">${current?'历史节点原记录':'业务节点'} · ${esc(flow.name)}</div><h2>${esc(n.label)}</h2>${current?`<p class="sync-inline-note">此为10/26修正前原文。${link('current-node',id,'查看当前10/26节点解释 →')}</p>`:''}${statusBadge(n.status)}<section class="node-knowledge"><h3>业务说明</h3><dl class="detail-grid">${detailRow('负责角色', esc(n.actor))}${detailRow('前置条件', esc(previous ? `上一节点「${previous.label}」进入${previous.state}` : flow.trigger))}${detailRow('业务动作', esc(n.action))}${detailRow('输出结果', esc(`进入「${n.state}」，下一步由 ${n.nextRole} 承接`))}${detailRow('关键状态', esc(n.state))}</dl><p>${esc(n.description || '当前资料未提供该节点的额外说明。')}</p></section><h3>业务规则 / Decision</h3><div class="knowledge-list">${decisionRows}</div><h3>Fact</h3>${refs('fact', factIds)}<h3>原始依据</h3>${fileRefList(flow.sourceFileIds)}<h3>系统承接 · Requirement</h3>${refs('requirement', relReq.map(r => r.id))}<h3>PRD</h3>${fileRefList([...new Set(relReq.flatMap(r => r.prdFileIds))])}<h3>Prototype</h3>${refs('page', [...new Set(relReq.flatMap(r => r.pageIds))])}<h3>Open Question</h3>${openQuestions.length ? questionsList(openQuestions) : '<span class="empty-ref">当前节点没有已登记的 Open Question</span>'}`);
    }
    if (kind === 'fact') { const f=maps.facts.get(id); if(!f)return; return drawer(`<h2>${esc(f.id)} · ${esc(f.title)}</h2>${statusBadge(f.status)}<p>${esc(f.statement)}</p><p class="sub">${esc(f.evidenceNote)}</p><dl class="detail-grid">${detailRow('原文位置',esc(f.sourceLocator||''))}${detailRow('来源等级',esc(f.sourceLevel||'原记录层级，确认出处需核对'))}${detailRow('证据状态',esc(f.evidenceStatus||'历史工作方案/旧规则'))}${detailRow('一期批准',esc(f.approvalStatus||'以客户确认记录为准'))}</dl><h3>Source</h3>${fileRefList(f.sourceFileIds)}<h3>Decision</h3>${refs('decision',f.decisionIds)}${f.supersededByDecisionId?`<h3>较新结论（覆盖此旧差异）</h3>${refs('decision',[f.supersededByDecisionId])}`:''}<h3>Flow</h3>${refs('flow',f.flowIds)}${f.legacyFlowIds?.length?`<h3>Legacy Flow</h3><span class="sub">${esc(f.legacyFlowIds.join(', '))}</span>`:''}`); }
    if (kind === 'decision') { const d=maps.decisions.get(id); if(!d)return; const reqs=D.requirements.filter(r=>r.decisionIds.includes(d.id)); return drawer(`<h2>${esc(d.id)} · ${esc(d.title)}</h2>${statusBadge(d.status)}<p>${esc(d.content)}</p><dl class="detail-grid">${detailRow('类型',esc(d.type))}${detailRow('时间',esc(d.date))}${detailRow('影响模块',esc(d.impactedModules.join('、')))}</dl><h3>来源</h3>${fileRefList(d.sourceFileIds)}<h3>影响场景</h3>${refs('flow',d.flowIds)}<h3>关联需求</h3>${refs('requirement',reqs.map(r=>r.id))}<h3>关联 PRD / Prototype</h3>${fileRefList([...new Set(reqs.flatMap(r=>[...r.prdFileIds,...r.prototypeFileIds]))])}`); }
    if (kind === 'flow') { const f=maps.flows.get(id);if(!f)return;state.flow=f.id;return navigate('flows',f.name,f.id); }
    if (kind === 'requirement') { const r=maps.requirements.get(id);if(!r)return;const t=D.traces.find(t=>t.requirementId===id);const current=state.view==='requirements'&&D.requirementsV1?.customerContract.legacyMappings.some(m=>m.id===id)?'<p class="req-v1-current-link">本条客户／合同相关范围的当前表达：<button class="inline-link" data-kind="requirements-v1-current">04-03客户与合同识别 →</button>；原记录及其他范围保留。</p>':'';const callCurrent=state.view==='requirements'&&(state.sub==='v1:04'||state.sub==='legacy'||state.sub==='本轮要求核对')&&D.requirementsV1?.callIntake?.legacyMappings.some(m=>m.id===id)?'<p>本条CALL相关范围的当前表达：<button class="inline-link" data-kind="requirements-v1-current" data-id="04">04-04 CALL受理与分流 →</button>；其他旧范围保持。</p>':'';const quoteCurrent=state.view==='requirements'&&(state.sub==='v1:05'||state.sub==='legacy'||state.sub==='本轮要求核对')&&D.requirementsV1?.quotation?.legacyMappings.some(m=>m.id===id)?'<p>本条报价相关范围的当前表达：<button class="inline-link" data-kind="requirements-v1-current" data-id="05">04-05 报价、版本与中单 →</button>；其他旧范围保持。</p>':'';const pCurrent=state.view==='requirements'&&(state.sub==='v1:06'||state.sub==='legacy'||state.sub==='本轮要求核对')&&D.requirementsV1?.pFulfillment?.legacyMappings.some(m=>m.id===id)?'<p>本条P履约相关范围的当前表达：<button class="inline-link" data-kind="requirements-v1-current" data-id="06">04-06 P维修履约 →</button>；未决规则及其他旧范围保留。</p>':'';const mCurrent=state.view==='requirements'&&(state.sub==='v1:07'||state.sub==='legacy'||state.sub==='本轮要求核对')&&D.requirementsV1?.mService?.legacyMappings.some(m=>m.id===id)?'<p>本条M服务相关范围的当前表达：<button class="inline-link" data-kind="requirements-v1-current" data-id="07">04-07 M计划与本次服务 →</button>；整体结束及其他旧范围仍按原记录。</p>':'';const mpCurrent=state.view==='requirements'&&(state.sub==='v1:08'||state.sub==='legacy'||state.sub==='本轮要求核对')&&D.requirementsV1?.mpControl?.legacyMappings.some(m=>m.id===id)?'<p>本条组合控制相关范围的当前表达：<button class="inline-link" data-kind="requirements-v1-current" data-id="08">04-08 M+P组合控制 →</button>；其他旧范围及未决边界保留。</p>':'';const mrCurrent=state.view==='requirements'&&(state.sub==='v1:09'||state.sub==='legacy'||state.sub==='本轮要求核对')&&D.requirementsV1?.materialSupply?.legacyMappings.some(m=>m.id===id)?'<p>本条材料衔接相关范围的当前表达：<button class="inline-link" data-kind="requirements-v1-current" data-id="09">04-09 MR、采购PO与材料衔接 →</button>；原状态及其他范围保留。</p>':'';const finCurrent=state.view==='requirements'&&(state.sub==='v1:10'||state.sub==='legacy'||state.sub==='本轮要求核对')&&D.requirementsV1?.financeHandoff?.legacyMappings.some(m=>m.id===id)?'<p>本条财务接口相关范围的当前表达：<button class="inline-link" data-kind="requirements-v1-current" data-id="10">04-10 财务资料与票款状态 →</button>；原状态及其他范围保留。</p>':'';const partCurrent=state.view==='requirements'&&(state.sub==='v1:11'||state.sub==='legacy'||state.sub==='本轮要求核对')&&D.requirementsV1?.partialScopes?.legacyMappings.some(m=>m.id===id)?'<p>本条PARTIAL范围的当前表达：<button class="inline-link" data-kind="requirements-v1-current" data-id="11">04-11 CM、Tender及其他PARTIAL范围 →</button>；旧来源、状态及冲突保留。</p>':'';const commonCurrent=state.view==='requirements'&&(state.sub==='v1:12'||state.sub==='legacy'||state.sub==='本轮要求核对')&&D.requirementsV1?.commonRules?.legacyMappings.some(m=>m.id===id)?'<p>本条公共规则范围当前表达：<button class="inline-link" data-kind="requirements-v1-current" data-id="12">04-12 编号、附件、通知与验收规则 →</button>；旧编号与原状态保留。</p>':'';return drawer(`<h2>${esc(r.id)} / ${esc(r.legacyId)}</h2>${current}${callCurrent}${quoteCurrent}${pCurrent}${mCurrent}${mpCurrent}${mrCurrent}${finCurrent}${partCurrent}${commonCurrent}${statusBadge(r.status)}<p>${esc(r.title)}</p><dl class="detail-grid">${detailRow('模块',esc(r.module))}${detailRow('原确认栏',esc(r.approvalStatus))}${detailRow('追溯状态',esc(t.flags.join(' · ')))}</dl><h3>直接来源</h3>${fileRefList(r.sourceFileIds)}<h3>当前 Fact → Decision → Flow</h3>${refs('fact',t.factIds)}${refs('decision',t.decisionIds)}${refs('flow',t.flowIds)}<h3>历史规则（仅供反查）</h3>${refs('fact',r.legacyFactIds)}<h3>PRD</h3>${fileRefList(r.prdFileIds)}<h3>Prototype</h3>${refs('page',r.pageIds)}<h3>SDD / TDD / Testing</h3><span class="empty-ref">UNLINKED / MISSING</span><p class="sub">${esc(r.note)}</p>`); }
    if (kind === 'page') { const p=maps.pages.get(id);if(!p)return;const related=p.requirementIds.map(rid=>maps.requirements.get(rid)).filter(Boolean);return drawer(`<h2>${esc(p.id)} · ${esc(p.name)}</h2>${statusBadge(p.status,true)}<p>原型内部页面键：<code>${esc(p.key)}</code></p><h3>当前原型文件</h3>${fileRefList(p.fileId?[p.fileId]:[])}<h3>PRD</h3>${fileRefList([...new Set(related.flatMap(r=>r.prdFileIds))])}<h3>Requirement</h3>${refs('requirement',p.requirementIds)}<h3>Flow</h3>${refs('flow',[...new Set(related.flatMap(r=>r.flowIds))])}<h3>Decision</h3>${refs('decision',[...new Set(related.flatMap(r=>r.decisionIds))])}<h3>Fact</h3>${refs('fact',[...new Set(related.flatMap(r=>r.decisionIds.map(id=>'FACT-'+id.slice(-3))))].filter(id=>maps.facts.has(id)))}<h3>Source</h3>${fileRefList([...new Set(related.flatMap(r=>r.sourceFileIds))])}<p class="sub">${esc(p.evidenceNote)}</p>`); }
    if (kind === 'file') { const f=maps.files.get(id);if(!f)return;return drawer(`<h2>${esc(f.name)}</h2>${statusBadge(f.deliveryStatus,true)}<div class="path">${esc(f.projectPath)}</div><div class="file-actions">${fileAnchor(id,'Open Source')}<button class="btn" data-copy="${esc(f.projectPath)}">Copy Path</button></div><dl class="detail-grid">${detailRow('File ID',esc(f.id))}${detailRow('SOURCE ID',(f.sourceIds||[]).length?esc(f.sourceIds.join('、')):null)}${detailRow('知识层级',f.knowledgeTier?esc(f.knowledgeTier):null)}${detailRow('类别',esc(f.category))}${detailRow('版本',esc(f.version))}${detailRow('类型',esc(f.type))}${detailRow('修改时间',esc(f.lastModified))}</dl><h3>关联事实</h3>${refs('fact',f.relatedFacts)}<h3>关联需求</h3>${refs('requirement',f.relatedRequirements)}<h3>关联流程</h3>${refs('flow',f.relatedFlows)}<h3>关联 Decision</h3>${refs('decision',f.relatedDecisions)}<h3>关联页面</h3>${refs('page',f.relatedPages)}`); }
    if (kind === 'question') { const q=activeQuestions.find(x=>x.id===id);if(!q)return;
      const current=decisionFor(id);
      return drawer(`${current?`<h2>${id} · ${current.title}</h2><strong>${current.status}</strong><p>${current.latest}</p>
        <h3>历史演进与依据</h3>${q.previousRecord?`<p>原记录 · ${esc(q.previousRecord.title)} ${esc(q.previousRecord.reason)}</p>`:''}
        <p>此前问题 · ${esc(q.title)}</p>`:`<h2>${esc(q.id)} · ${esc(q.title)}</h2>`}${statusBadge(q.status)}<p>${esc(q.reason || q.provenance || '')}</p>${q.items?`<ul>${q.items.map(s=>`<li>${esc(s)}？</li>`).join('')}</ul><p>本次没有结论；先由Michael核实，无法确定再问客户。${link('question',q.parentId,'查看所属C-13')}</p>`:''}${q.confirmationSource?`<p>${esc(q.basis||'10/26会后明确保留OPEN，不选择方案')}</p>${latestSourceLink()}<p><a class="file-link" href="${encodeURI('../'+U.questionsPath)}" target="_blank" rel="noopener">当前待确认清单 ↗</a></p>`:''}${(q.clarifications||[]).length?`<details class="sync-history"><summary>历史具体问法（按最新已答边界阅读）</summary>${q.clarifications.map(c=>`<h3>原具体问题</h3><p>${esc(c.title)}</p><p>${esc(c.evidence)}</p><p>${esc(c.audience)}</p>`).join('')}</details>`:''}<h3>Decision</h3>${q.decisionId?refs('decision',[q.decisionId]):'<span class="empty-ref">OPEN</span>'}<dl class="detail-grid">${detailRow('对应批次',esc(q.batch||''))}${detailRow('可选方案',esc(q.options||''))}${detailRow('是否阻塞',esc(q.blocking||''))}</dl><h3>原来源追溯</h3>${q.sourceFileIds?.length?fileRefList(q.sourceFileIds):q.confirmationSource?'<p class="sub">原始会议SOURCE-036及Michael复盘SOURCE-038，见上方确认原文中的来源链接。</p>':fileRefList(q.sourceFileIds)}<h3>影响流程</h3>${(q.flowIds||[]).map(fid=>link('flow',fid,maps.flows.get(fid)?.name||'关联流程')).join(' · ')}`); }
    if (kind === 'conflict') { const c=D.conflicts.find(x=>x.id===id);if(!c)return;return drawer(`<h2>${esc(c.id)} · ${esc(c.title)}</h2>${statusBadge(c.status)}<p>${esc(c.kind)}</p><p class="sub">${esc(c.evidenceNote || '')}</p><h3>证据</h3>${fileRefList(c.sourceFileIds)}<h3>Decision</h3>${refs('decision',c.decisionIds)}<h3>Requirement</h3>${refs('requirement',c.requirementIds)}`); }
    if (kind === 'change') { const c=D.changes.find(x=>x.id===id);if(!c)return;return drawer(`<h2>${esc(c.id)} · ${esc(c.title)}</h2>${statusBadge(c.status)}<h3>Decision</h3>${refs('decision',c.decisionIds)}<h3>来源</h3>${fileRefList(c.sourceFileIds)}`); }
    if (kind === 'role') { const r=D.roles.find(x=>x.id===id);if(!r)return;return drawer(`<h2>${esc(r.id)} · ${esc(r.name)}</h2>${statusBadge(r.status)}<dl class="detail-grid">${detailRow('代码',esc(r.code))}${detailRow('职责',esc(r.responsibility))}${detailRow('权限边界',esc(r.boundary))}</dl><h3>来源</h3>${fileRefList(r.sourceFileIds)}<p class="sub">历史角色审计；具体权限仍以客户确认结果为准。</p>`); }
  }
  function fileIdByPath(p){return D.files.find(f=>f.projectPath===p)?.id}
  document.addEventListener('click', event => {
    if (event.target.closest('[data-prd-print]')) return window.print();
    const foldAllBtn = event.target.closest('[data-fold-all]');
    if (foldAllBtn) {
      const article = foldAllBtn.closest('article');
      if (article) {
        const folds = [...article.querySelectorAll(':scope > details.md-fold')];
        const anyOpen = folds.some(d => d.open);
        folds.forEach(d => { d.open = !anyOpen; });
        syncFoldButton(article);
      }
      return;
    }
    const anchor = event.target.closest('[data-prd-anchor]');
    if (anchor) {
      const target = document.getElementById(anchor.dataset.prdAnchor);
      if (target) {
        if (target.matches('details.md-fold')) target.open = true;
        for (let p = target.parentElement; p; p = p.parentElement) {
          if (p.matches('details')) p.open = true;
        }
        syncFoldButton(target.closest('article'));
        target.scrollIntoView({behavior:'smooth'});
      }
      return;
    }
    const mainToggle = event.target.closest('[data-main-overview-toggle]');
    if (mainToggle) {
      const open = mainToggle.getAttribute('aria-expanded') !== 'true';
      mainToggle.setAttribute('aria-expanded', String(open));
      mainToggle.querySelector('span').textContent = open ? '▾' : '▸';
      $('#main-overview-panel').closest('tr').hidden = !open;
      return;
    }
    const rvBtn = event.target.closest('[data-rv-set]');
    if (rvBtn) {
      const id = rvBtn.dataset.rvSet, val = rvBtn.dataset.rvVal;
      let saved = {};
      try { saved = JSON.parse(localStorage.getItem('ec_hub_flow_review_v1') || '{}'); } catch {}
      saved[id] = { ...(saved[id] || {}), status: val, updatedAt: new Date().toISOString() };
      try { localStorage.setItem('ec_hub_flow_review_v1', JSON.stringify(saved)); } catch {}
      render();
      if (rvBtn.dataset.rvInDrawer) detail(id, 'flow-playbook');
      toast(val === 'pass' ? '已标记为「已核对」' : val === 'fail' ? '已标记为「不通过」，请填写原因' : '已重置为「待核对」');
      return;
    }
    if (event.target.closest('[data-copy-flow-reviews]')) {
      let saved = {};
      try { saved = JSON.parse(localStorage.getItem('ec_hub_flow_review_v1') || '{}'); } catch {}
      const rows = window.__HUB_FLOW_HEALTH || [];
      const labels = { pending: '待核对', pass: '已核对', fail: '不通过' };
      const lines = ['【EC 工单系统 7 条主流程人工核对结果】'];
      rows.forEach(r => {
        const rv = saved[r.id] || { status: 'pending', reason: '' };
        const note = (rv.reason || '').trim();
        lines.push(`- [${labels[rv.status] || '待核对'}] ${r.name}${note ? '｜原因/备注：' + note : ''}`);
      });
      const text = lines.join('\n');
      navigator.clipboard?.writeText(text).then(() => toast('已复制全部核对结果，可直接粘贴发给 AI')).catch(() => {
        window.prompt('请复制以下核对结果发给 AI：', text);
      });
      return;
    }
    const copy=event.target.closest('[data-copy]'); if(copy){navigator.clipboard?.writeText(copy.dataset.copy).then(()=>toast('已复制原文件路径')).catch(()=>toast(copy.dataset.copy));return}
    if(event.target.closest('#drawer-close')){closeDrawer();return}
    const target=event.target.closest('[data-kind],[data-view]'); if(!target)return;
    if(target.dataset.kind){detail(target.dataset.id,target.dataset.kind);return}
    if(target.dataset.view)navigate(target.dataset.view,target.dataset.sub||'',target.dataset.flow||'',target.dataset.module||'');
  });
  document.addEventListener('input', event => {
    const reasonEl = event.target.closest('[data-rv-reason]');
    if (!reasonEl) return;
    const id = reasonEl.dataset.rvReason;
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem('ec_hub_flow_review_v1') || '{}'); } catch {}
    saved[id] = { status: saved[id]?.status || 'pending', reason: reasonEl.value, updatedAt: new Date().toISOString() };
    try { localStorage.setItem('ec_hub_flow_review_v1', JSON.stringify(saved)); } catch {}
  });
  document.addEventListener('change', event => {
    const pbChk = event.target.closest('[data-pb-check]');
    if (pbChk) {
      let checks = {};
      try { checks = JSON.parse(localStorage.getItem('ec_hub_playbook_checks_v1') || '{}'); } catch {}
      checks[pbChk.dataset.pbCheck] = pbChk.checked;
      try { localStorage.setItem('ec_hub_playbook_checks_v1', JSON.stringify(checks)); } catch {}
      render();
      detail(pbChk.dataset.pbFlow, 'flow-playbook');
      return;
    }
    if(event.target.id==='prd-version-select'){navigate('requirements',event.target.value);return}
    if(event.target.id==='requirements-v1-page'){navigate('requirements',event.target.value);return} if(event.target.id==='module-filter'){state.module=event.target.value;render()} if(event.target.id==='fact-status-filter'){state.factStatus=event.target.value;render()} });
  document.addEventListener('keydown', event => {
    if(event.key==='Escape')closeDrawer();
    if ((event.key==='Enter' || event.key===' ') && event.target.matches('.overview-flowchart .fc-action')) {
      event.preventDefault(); event.target.dispatchEvent(new MouseEvent('click', {bubbles:true}));
    }
    if ((event.key==='Enter' || event.key===' ') && event.target.matches('.m-contract-workbench .m-contract-reference')) {
      event.preventDefault(); event.target.dispatchEvent(new MouseEvent('click', {bubbles:true}));
    }
  });
  $('#global-search').addEventListener('input', event => {closeDrawer();state.search=event.target.value.trim();render()});
  function toast(message){const t=$('#toast');t.textContent=message;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),1800)}
  function followHash() {
    if (['#flows', '#qa', '#requirements', '#progress', '#dev-docs', '#questions', '#changelog', '#governance'].includes(location.hash)) {
      navigate(location.hash === '#changelog' ? 'harness' : location.hash.slice(1));
    } else render();
  }
  window.addEventListener('hashchange', followHash);
  followHash();
})();
