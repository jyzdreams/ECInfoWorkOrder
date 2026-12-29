(() => {
  const data=window.QA_V12_DATA;
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const result=c=>c.reqRef==='DEFERRED'?'一期暂缓':'待测';
  const simplify=window.OpenCC?.Converter({from:'hk',to:'cn'}) || (text=>text);
  const normalize=text=>simplify(text.toLowerCase());
  const tone=value=>({'PASS':'confirmed','FAIL':'conflict','BLOCKED':'conflict','待客户确认':'archive','一期暂缓':'archive'})[value]||'pending';
  const all=data.pages.flatMap(p=>p.cases);
  const metrics=['待测','一期暂缓','PASS','FAIL'];
  const defaults=()=>({env:'',status:'',review:'',query:'',page:'',offset:0,collapsed:false});
  class Cases extends HTMLElement {
    connectedCallback(){
      this.state=defaults();
      this.route=()=>{
        const hash=location.hash.slice(1);
        const archive=document.getElementById('qa-archive');
        if(archive && /^(overview|pages|issues|case|issue)(\/|$)/.test(hash)){
          archive.open=true;
          requestAnimationFrame(()=>archive.scrollIntoView());
        }
        if(/^v12-PAGE-\d+$/.test(hash))this.state={...defaults(),page:hash.slice(4)};
        this.render();
      };
      this.onclick=e=>{
        const b=e.target.closest('button');
        if(!b)return;
        const s=this.state;
        if(b.id==='qa-reset')this.state=defaults();
        else if(b.dataset.metric)Object.assign(s,defaults(),{status:s.status===b.dataset.metric?'':b.dataset.metric});
        else if(b.dataset.pid)Object.assign(s,{page:b.dataset.pid,offset:0});
        else if(b.dataset.delta)s.offset+=Number(b.dataset.delta);
        else if(b.id==='v12-toggle-pages')s.collapsed=!s.collapsed;
        else return;
        this.render();
        if(b.dataset.pid||b.dataset.delta)this.querySelector('.case-results').scrollIntoView({block:'start'});
      };
      this.onchange=e=>{
        if(!e.target.dataset.filter)return;
        Object.assign(this.state,{[e.target.dataset.filter]:e.target.value,offset:0});
        this.render();
      };
      this.oninput=e=>{
        if(e.target.id!=='v12-q'||e.isComposing)return;
        const caret=e.target.selectionStart;
        Object.assign(this.state,{query:e.target.value,offset:0});
        this.render();
        const input=this.querySelector('#v12-q');
        input.focus({preventScroll:true});input.setSelectionRange(caret,caret);
      };
      window.addEventListener('hashchange',this.route);
      this.route();
    }
    disconnectedCallback(){window.removeEventListener('hashchange',this.route)}
    render(){
      const s=this.state;
      const query=normalize(s.query.trim());
      const pages=data.pages.filter(p=>!s.env||s.env===p.env).map(p=>({...p,cases:p.cases.filter(c=>
        (!s.status||result(c)===s.status)&&(!s.review||c.reviewStatus.startsWith(s.review))&&
        normalize([p.name,c.id,c.title,c.category,c.steps,c.expected,c.precondition,c.reqRef,c.reviewStatus].join(' ')).includes(query)
      )})).filter(p=>p.cases.length);
      const active=pages.find(p=>p.id===s.page)||pages[0];
      s.page=active?.id||'';
      const cases=active?.cases||[], count=Math.max(1,Math.ceil(cases.length/10));
      const select=(id,key,label,options)=>`<select id="${id}" data-filter="${key}" aria-label="${label}"><option value="">全部${label}</option>${options.map(o=>`<option value="${esc(o)}" ${s[key]===o?'selected':''}>${esc(o)}</option>`).join('')}</select>`;
      this.innerHTML=`<div class="case-baseline"><strong>${esc(data.version)} · PRD 02 来源 ${esc(data.baselineSha)}</strong> ${data.pageCount} 页 · ${all.length} 条
        </div>
        <details class="qa-history"><summary>历史快照（v1.3 · 12/02）</summary>
          <p>812464e · 81 PASS / 182 待人工抽查 / 7 待客户确认。仅供追溯，不计入本版。</p>
          <a class="file-link" href="${encodeURI('../'+data.source)}">历史 Excel 复核版 ↗</a>
          ${Object.entries(data.history).map(([id,records])=>`<p>${esc(id)} · ${Object.entries(records).map(([date,value])=>esc(date+' · '+value)).join('<br>')}</p>`).join('')}
        </details>
        <div class="case-metrics">${metrics.map(m=>`<button class="${tone(m)}" data-metric="${m}" aria-pressed="${s.status===m}"><strong>${all.filter(c=>result(c)===m).length}</strong>${m}</button>`).join('')}</div>
        <div class="toolbar">
          <button class="btn" id="v12-toggle-pages">${s.collapsed?'展开':'收起'}目录（${pages.length}）</button>
          ${select('v12-env','env','端',[...new Set(data.pages.map(p=>p.env))])}
          ${select('v12-st','review','修订状态',['新增','修订','保留','待确认','一期暂缓'])}
          ${select('qa-result','status','实测结果',metrics)}
          <input type="search" id="v12-q" placeholder="搜索全部用例" value="${esc(s.query)}">
          <button class="btn" id="qa-reset">一键重置</button>
        </div>
        <label class="case-picker">测试页面<select id="case-picker" data-filter="page" ${pages.length?'':'disabled'}>
          ${pages.map(p=>`<option value="${p.id}" ${p===active?'selected':''}>${p.id.slice(5)} · ${esc(p.name)}（${p.cases.length}）</option>`).join('')}
        </select></label>
        <div class="case-layout ${s.collapsed?'collapsed':''}">
          <nav class="case-nav" aria-label="测试页面列表">${pages.map(p=>`<button class="v12-page-btn" data-pid="${p.id}" aria-current="${p===active?'page':'false'}">${p.id.slice(5)} · ${esc(p.name)}（${p.cases.length}）</button>`).join('')}</nav>
          <section class="case-results"><h2>${active?esc(active.name)+' · '+esc(active.env):'没有匹配的用例'}</h2>
          ${active?`<p>${esc(active.entryNote)}</p>`:''}
          ${count>1?`<div class="log-pages"><button class="btn" data-delta="-1" ${s.offset?'':'disabled'}>上一页</button>${s.offset+1} / ${count}<button class="btn" data-delta="1" ${s.offset+1===count?'disabled':''}>下一页</button></div>`:''}
          ${cases.slice(s.offset*10,s.offset*10+10).map(c=>this.card(c)).join('')}</section>
        </div>`;
    }
    card(c){
      const label=result(c);

      return `<article class="case-card"><header><strong>${esc(c.id)} · ${esc(c.title)}</strong>
        <span class="badge ${tone(label)}">${esc(label)}</span></header>
        <small>${[c.reviewStatus,c.priority,c.category,c.reqRef].filter(Boolean).map(esc).join(' · ')}</small>
        ${c.precondition?`<p>前置条件 · ${esc(c.precondition)}</p>`:''}
        <div class="case-pair"><div><b>操作步骤</b>${esc(c.steps)}</div><div><b>预期结果</b>${esc(c.expected)}</div></div>
        </article>`;
    }
  }
  customElements.define('ec-cases',Cases);
  const sidebar=document.getElementById('btn-toggle-sidebar');
  if(sidebar)sidebar.onclick=()=>{
    const collapsed=document.body.classList.toggle('sidebar-collapsed');
    sidebar.textContent=collapsed?'展开导航栏':'收起导航栏';
  };
})();
