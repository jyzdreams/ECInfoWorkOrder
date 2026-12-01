import{db,roles,access,visible,linkMode,storageProblem,taskStatus}from'../store.js';
import{esc,icon,tag,empty,categoryLabel,heading,link,note}from'../components/ui.js';
const isDone=t=>['已完成','已取消'].includes(t.status);
export function home({query='',tab='today'}={}){
  const ts=access[db.role].includes('tasks')?visible():[];
  const open=ts.filter(t=>!isDone(t));
  const done=ts.filter(isDone);
  const keyword=String(query||'').trim().toLowerCase();
  const matches=t=>!keyword||`${t.id} ${t.customer} ${t.contractNo||''} ${t.desc||''}`.toLowerCase().includes(keyword);
  const base=tab==='done'?done:tab==='todo'?open:[...open,...done];
  const rows=base.filter(matches);
  const total=ts.length;
  const pct=total?Math.round(done.length/total*100):0;
  const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Hong_Kong',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  const canReports=access[db.role].includes('reports');
  const canMaterials=access[db.role].includes('materials');
  const quick=[
    ['現場任務','tasks','task'],
    [canReports?'SR / CP':'單據',canReports?'reports':'messages','file'],
    [canMaterials?'材料記錄':'我的',canMaterials?'materials':'me','box']
  ];
  const clock=t=>{const raw=String(t.schedule||t.createdAt||'');const hit=raw.match(/(\d{1,2}:\d{2})/);return hit?hit[1]:'—';};
  const row=t=>`<a class="task-card home-task" href="#/tasks/${encodeURIComponent(t.id)}">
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
    <div class="hero-line"><span class="home-brand">EC INFOTECH</span><span class="hero-label">${linkMode?'PC 聯調':'本機演示'}</span></div>
    <p class="home-date">${esc(today)}</p>
    <h1>${esc(roles[db.role][1])}，今天 ${open.length} 項工作</h1>
    <div class="home-stats">
      <span class="home-stat"><b>${open.filter(t=>t.status==='待確認').length}</b>待接單</span>
      <span class="home-stat"><b>${open.filter(t=>['待處理','處理中'].includes(t.status)).length}</b>進行中</span>
      <span class="home-stat"><b>${done.length}</b>已完成</span>
    </div>
    <div class="home-progress"><span>今日進度</span><div class="track"><i style="width:${pct}%"></i></div><span>${done.length} / ${total}</span></div>
  </section>
  <div class="home-tools">
    <label class="home-search">${icon('search')}<input id="homeSearch" type="search" placeholder="搜尋工單、客戶或合約" value="${esc(query)}" aria-label="搜尋工單、客戶或合約"></label>
    <div class="home-quick">${quick.map(([label,path,name])=>`<a href="#/${path}">${icon(name)}${label}</a>`).join('')}</div>
    <div class="home-tabs">
      <button type="button" data-home-tab="today" class="${tab==='today'?'on':''}">今日<span class="count">${total}</span></button>
      <button type="button" data-home-tab="todo" class="${tab==='todo'?'on':''}">待辦<span class="count">${open.length}</span></button>
      <button type="button" data-home-tab="done" class="${tab==='done'?'on':''}">已完成<span class="count">${done.length}</span></button>
      <a class="more" href="#/${access[db.role][0]}">全部 →</a>
    </div>
  </div>
  </div>
  <div class="home-list">
    <div class="home-day"><span>${tab==='done'?'已完成':tab==='todo'?'待辦':'今日工作'}</span><span>${rows.length} 項</span></div>
    ${rows.length?rows.map(row).join(''):empty('目前沒有符合的工作')}
  </div>`;
}
export function profile(){return `${storageProblem?`<div class="notice">${esc(storageProblem)}</div>`:''}<section class="profile"><div class="avatar">${esc(roles[db.role][1].slice(0,1))}</div><h1>${esc(roles[db.role][1])}</h1><p>${esc(roles[db.role][0])} · EC InfoTech</p></section>${heading('評審身份')}<p class="muted">角色切換僅用於原型演示，不是正式登入。</p><button type="button" class="secondary role-select-trigger" data-ui="roles" role="combobox" aria-label="切換評審身份" aria-expanded="false" aria-haspopup="listbox">切換評審身份</button>${heading('PC 聯調')}<section class="panel"><p>${linkMode?'目前：聯調模式。工單讀寫 PC 演示資料（需同一瀏覽器開啟 PC 原型）。照片、簽名及草稿仍保存在手機端。':'目前：隔離模式。只使用手機演示資料，不影響 PC。'}</p><button class="secondary" data-action="toggle-link">${linkMode?'關閉聯調，回到隔離模式':'開啟聯調（讀寫 PC 工單）'}</button><p class="muted">聯調會同步工單狀態、分派師傅、SR／CP 編號與跟進記錄；PC 與手機互相刷新可見。</p></section>${heading('本機演示資料')}<section class="panel"><p>${linkMode?'操作會同時寫回 PC 的演示工單；照片與簽名不會傳送。':'操作只儲存在此瀏覽器，與 PC、倉庫通及其他裝置分開。照片與簽名不會傳送。'}</p>${link('查看消息記錄','messages','row-link')}<button class="danger" data-action="reset">重設手機演示資料</button><p class="muted">${linkMode?'會清除手機端草稿與消息記錄並重新讀取 PC 工單；PC 工單內容不受影響。':'會清除本手機原型的草稿、照片與操作記錄，PC 資料不受影響。'}</p></section>${note('待確認：C-04 階段供料、C-08 缺簽及交付、C-10 整體保養、C-14 組合完成；即時維修後補不重新接受／中單／收款。')}`;}
export function messages(){return `${heading('消息與操作記錄')}<p class="muted">僅顯示本瀏覽器演示操作，沒有對外發送通知。</p>${db.messages.length?db.messages.map((m,i)=>`<button class="message ${m.read?'read':''}" data-message="${i}">${icon('bell')}<span>${esc(m.text)}<small>${m.read?'已讀':'點擊查看消息'}</small></span></button>`).join(''):empty('暫無新的演示消息')}`;}
