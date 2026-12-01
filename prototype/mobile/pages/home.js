import{db,roles,access,visible,currentArea,linkMode,storageProblem,taskStatus}from'../store.js';
import{esc,icon,tag,empty,categoryLabel,heading,link,note}from'../components/ui.js';
const followUp=new Set(['待確認','待處理','處理中','待審批']);
const quickActions={
  MASTER:[['車資報銷','transport','file'],['草稿單據','reports','task','draft'],['材料記錄','materials','box']],
  TL:[['待分派工單','dispatch','calendar',true],['SR / CP 單據','reports','file'],['區域工單','calls','task']],
  CR:[['待分派','dispatch','calendar',true],['報價單','quotes','file'],['客戶單據','reports','task']]
};
export function home({query='',tab='today',scope='mine'}={}){
  const master=db.role==='MASTER';
  const ts=visible(scope).filter(t=>master?t.status!=='已取消':t.status==='待分派'||t.status==='已完成'||followUp.has(t.status));
  const open=ts.filter(t=>t.status!=='已完成');
  const done=ts.filter(t=>t.status==='已完成');
  const waiting=open.filter(t=>t.status===(master?'待確認':'待分派')).length;
  const keyword=String(query||'').trim().toLowerCase();
  const matches=t=>!keyword||`${t.id} ${t.customer} ${t.contractNo||''} ${t.desc||''}`.toLowerCase().includes(keyword);
  const base=tab==='done'?done:tab==='todo'?open:[...open,...done];
  const rows=base.filter(matches);
  const total=ts.length;
  const pct=total?Math.round(done.length/total*100):0;
  const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Hong_Kong',dateStyle:'short'}).format(new Date());
  const quick=quickActions[db.role];
  const clock=t=>{const raw=String(t.schedule||t.createdAt||'');const hit=raw.match(/(\d{1,2}:\d{2})/);return hit?hit[1]:'—';};
  const row=t=>`<a class="task-card home-task" href="#/${master?'tasks':'calls'}/${encodeURIComponent(t.id)}">
    <time>${esc(clock(t))}</time>
    <div class="main">
      <h3>${esc(t.customer)}</h3>
      <div class="meta"><span class="serial">${esc(t.id)}</span><span class="category">${esc(categoryLabel(t.category))}</span></div>
      <p class="description">${esc(t.desc||'')}</p>
    </div>
    ${tag(taskStatus(t))}
    <span class="chev">${icon('arrow')}</span>
  </a>`;
  return `<div class="home-fixed"><section class="hero home-hero">
    <div class="hero-line"><h1>${esc(roles[db.role][1])}<span aria-hidden="true"> · </span><time datetime="${today}">${today}</time></h1><span class="hero-label">${linkMode?'PC 聯調':'本機演示'}</span></div>
    <div class="home-overview">
      <div class="home-stats">
        <span class="home-stat"><b>${waiting}</b>${master?'待接單':'待分派'}</span>
        <span class="home-stat"><b>${open.length-waiting}</b>${master?'進行中':'跟進中'}</span>
        <span class="home-stat"><b>${done.length}</b>已完成</span>
      </div>
      <div class="home-progress" aria-label="工作進度 ${done.length} / ${total}"><span>${done.length} / ${total}</span><div class="track"><i style="width:${pct}%"></i></div></div>
    </div>
  </section>
  <div class="home-tools">
    <div class="home-search-row"><label class="home-search">${icon('search')}<input id="homeSearch" type="search" placeholder="搜尋工單、客戶或合約" value="${esc(query)}" aria-label="搜尋工單、客戶或合約"></label>
      ${db.role==='CR'?`<button type="button" class="list-filter-button" data-ui="filters" aria-haspopup="dialog">${icon('filter')} 篩選${scope==='all'?'<span class="list-filter-count">1</span>':''}</button>`:''}</div>
    <div class="home-quick">${quick.map(([label,path,name,pending])=>`<button type="button" data-home-preview="${path}" ${pending==='draft'?'data-preview-drafts':pending?'data-preview-pending':''} aria-haspopup="dialog">${icon(name)}${label}</button>`).join('')}</div>
    <div class="home-tabs">
      <button type="button" data-home-tab="today" class="${tab==='today'?'on':''}">今日<span class="count">${total}</span></button>
      <button type="button" data-home-tab="todo" class="${tab==='todo'?'on':''}">待辦<span class="count">${open.length}</span></button>
      <button type="button" data-home-tab="done" class="${tab==='done'?'on':''}">已完成<span class="count">${done.length}</span></button>
      <a class="more" href="#/${access[db.role][0]}">全部 →</a>
    </div>
  </div>
  </div>
  <div class="home-list">
    <div class="home-day"><span>${tab==='done'?'已完成':tab==='todo'?'待辦':'今日工作'}</span><span>${db.role==='CR'?esc(scope==='all'?'全部區域':currentArea()||'本區')+' · ':''}${rows.length} 項</span></div>
    ${rows.length?rows.map(row).join(''):empty('目前沒有符合的工作')}
  </div>`;
}
export function profile(){return `${storageProblem?`<div class="notice">${esc(storageProblem)}</div>`:''}<section class="profile"><div class="avatar">${esc(roles[db.role][1].slice(0,1))}</div><h1>${esc(roles[db.role][1])}</h1><p>${esc(roles[db.role][0])} · EC InfoTech</p></section>${heading('評審身份')}<p class="muted">角色切換僅用於原型演示，不是正式登入。</p><button type="button" class="secondary role-select-trigger" data-ui="roles" role="combobox" aria-label="切換評審身份" aria-expanded="false" aria-haspopup="listbox">切換評審身份</button>${heading('PC 聯調')}<section class="panel"><p>${linkMode?'目前：聯調模式。工單讀寫 PC 演示資料（需同一瀏覽器開啟 PC 原型）。照片、簽名及草稿仍保存在手機端。':'目前：隔離模式。只使用手機演示資料，不影響 PC。'}</p><button class="secondary" data-action="toggle-link">${linkMode?'關閉聯調，回到隔離模式':'開啟聯調（讀寫 PC 工單）'}</button><p class="muted">聯調會同步工單狀態、分派師傅、SR／CP 編號與跟進記錄；PC 與手機互相刷新可見。</p></section>${heading('本機演示資料')}<section class="panel"><p>${linkMode?'操作會同時寫回 PC 的演示工單；照片與簽名不會傳送。':'操作只儲存在此瀏覽器，與 PC、倉庫通及其他裝置分開。照片與簽名不會傳送。'}</p>${db.role==='MASTER'?link('車資報銷','transport','row-link'):''}${link('查看消息記錄','messages','row-link')}<button class="danger" data-action="reset">重設手機演示資料</button><p class="muted">${linkMode?'會清除手機端草稿與消息記錄並重新讀取 PC 工單；PC 工單內容不受影響。':'會清除本手機原型的草稿、照片與操作記錄，PC 資料不受影響。'}</p></section>${note('待確認：C-04 階段供料、C-08 缺簽及交付、C-10 整體保養、C-14 組合完成；即時維修後補不重新接受／中單／收款。')}`;}
