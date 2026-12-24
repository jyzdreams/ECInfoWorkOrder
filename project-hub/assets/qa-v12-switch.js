(() => {
  const V12 = window.QA_V12_DATA;
  if (!V12) return;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const root = document.getElementById('v12-root');
  const v11Root = document.getElementById('v11-root');
  const btn12 = document.getElementById('btn-mode-v12');
  const btn11 = document.getElementById('btn-mode-v11');
  const note = document.getElementById('qa-mode-note');
  const currentNote = note.textContent;

  let state = { env: '全部', status: '全部', q: '', pageId: V12.pages[0]?.id || 'PAGE-001' };

  const narrow = window.matchMedia('(max-width: 600px)');
  function adaptCaseLayout() {
    // Move existing nodes so filters, evidence and links keep their handlers.
    if (!narrow.matches) {
      root.querySelectorAll('details[data-mobile-qa]').forEach(d => d.replaceWith(...Array.from(d.children).slice(1)));
      return;
    }
    function fold(container, label) {
      if (!container || container.querySelector('details[data-mobile-qa]')) return;
      const details = document.createElement('details');
      details.dataset.mobileQa = '';
      const summary = document.createElement('summary');
      summary.textContent = label;
      details.append(summary, ...container.children);
      container.replaceChildren(details);
    }
    fold(root.querySelector('.panel-head'), '基线说明、历史统计与 Excel');
    root.querySelectorAll('.v12-table tbody tr').forEach(row => {
      if (row.cells.length === 3) fold(row.cells[1], '前置条件、操作步骤与预期结果');
    });
  }
  narrow.addEventListener('change', adaptCaseLayout);

  function parseHash() {
    const h = location.hash || '';
    const m = h.match(/^#v12-(PAGE-\d{3})$/);
    if (m && V12.pages.some(p => p.id === m[1])) {
      state.pageId = m[1];
      setMode('v12');
      renderV12();
    } else if (['#overview', '#pages', '#issues'].includes(h)) {
      setMode('v11');
    }
  }

  function setMode(mode) {
    const is12 = mode === 'v12';
    btn12.classList.toggle('active', is12);
    btn11.classList.toggle('active', !is12);
    btn12.setAttribute('aria-selected', String(is12));
    btn11.setAttribute('aria-selected', String(!is12));
    root.classList.toggle('v12-hidden', !is12);
    v11Root.classList.toggle('v12-hidden', is12);
    note.textContent = is12
      ? currentNote
      : '当前展示：11/06 v1.1 历史执行快照（供对比追溯）';
  }

  function badgeClass(st) {
    if (st === '保留' || st === '新增') return 'confirmed';
    if (st === '修訂' || st === '待確認') return 'pending';
    return 'archive';
  }

  function pilotTag(pilot) {
    const entries = Object.entries(pilot || {});
    if (!entries.length) return '<span class="badge archive">未在本批试跑</span>';
    return entries.map(([k, v]) => {
      const cls = /PASS|通过/i.test(v) ? 'confirmed' : /FAIL|失败/i.test(v) ? 'conflict' : 'pending';
      return `<span class="badge ${cls}" title="${esc(k)}">${esc(k)}：${esc(v)}</span>`;
    }).join(' ');
  }

  function renderV12() {
    const pages = V12.pages.filter(p => state.env === '全部' || p.env === state.env);
    if (!pages.some(p => p.id === state.pageId) && pages.length) state.pageId = pages[0].id;
    const active = pages.find(p => p.id === state.pageId) || pages[0];
    const qLow = state.q.trim().toLowerCase();
    const cases = (active?.cases || []).filter(c => {
      const rs = c.reviewStatus || '';
      if (state.status !== '全部') {
        const match = rs === state.status || (state.status === '新增' && rs.startsWith('新增')) || ((state.status === '保留' && rs.startsWith('保留')) || (state.status === '修訂' && rs.startsWith('修訂')));
        if (!match) return false;
      }
      if (qLow && !(c.id + ' ' + c.title + ' ' + (c.category || '') + ' ' + (active?.name || '') + ' ' + c.steps + ' ' + c.expected).toLowerCase().includes(qLow)) return false;
      return true;
    });
    const sc = V12.reviewStatusCounts || {};
    const pcPageCount = V12.pages.filter(p => p.env !== '独立 Mobile').length;
    const mobilePageCount = V12.pages.filter(p => p.env === '独立 Mobile').length;
    const totalNewCount = Object.entries(sc).filter(([k]) => k.startsWith('新增')).reduce((a, [, v]) => a + v, 0);
    root.innerHTML = `
      <section class="stats">
        <div class="stat base"><strong>${V12.pageCount}</strong><span>页面分组（PC ${pcPageCount} + 独立 Mobile ${mobilePageCount}）</span></div>
        <div class="stat ok"><strong>${V12.caseCount}</strong><span>v1.3 活跃用例总条数</span></div>
        <div class="stat pending"><strong>${(sc['修訂'] || 0) + totalNewCount}</strong><span>修订 (${sc['修訂'] || 0}) ＋ 新增 (${totalNewCount})</span></div>
        <div class="stat conflict"><strong>${sc['待確認'] || 0}</strong><span>待确认规则用例</span></div>
      </section>
      <section class="panel">
        <div class="panel-head">
          <div>
            <h2>${esc(V12.version)}</h2>
            <p class="sub">${esc(V12.pilotSummary)}</p>
          </div>
          <a class="btn" href="${encodeURI('../' + V12.source)}" target="_blank" rel="noopener">打开 Excel 复核版 ↗</a>
        </div>
        <div class="toolbar">
          <button type="button" class="qa-collapse-btn ${state.pagesCollapsed ? 'active' : ''}" id="v12-toggle-pages">${state.pagesCollapsed ? '▶ 展开页面列表 (' + pages.length + ')' : '◀ 收起页面列表'}</button>
          <select id="v12-env">
            ${['全部', 'PC 端', '独立 Mobile'].map(e => `<option value="${e}" ${state.env === e ? 'selected' : ''}>端：${e}</option>`).join('')}
          </select>
          <select id="v12-st">
            ${['全部', '新增（v1.3全量对齐）', '新增（12/02 PC+移动对齐）', '新增（12/01流程对齐）', '新增', '修訂（v1.3對齊）', '修訂', '保留', '待確認'].map(s => `<option value="${s}" ${state.status === s ? 'selected' : ''}>评审状态：${s}</option>`).join('')}
          </select>
          <input id="v12-q" type="search" value="${esc(state.q)}" placeholder="搜索当前页用例编号、标题或步骤…">
        </div>
        <div class="v12-layout ${state.pagesCollapsed ? 'pages-collapsed' : ''}">
          <div class="v12-pages" aria-label="测试页面列表">
            ${pages.map(p => `<button type="button" class="v12-page-btn ${p.id === active?.id ? 'active' : ''}" data-pid="${esc(p.id)}">
              <span>${esc(p.id.replace('PAGE-', ''))} · ${esc(p.name)}</span>
              <small>${p.cases.length} 条</small>
            </button>`).join('')}
          </div>
          <div style="min-width:0">
            ${active ? `<p class="sub" style="margin-bottom:8px"><strong>${esc(active.id)} · ${esc(active.name)}</strong>（${esc(active.env)}）— ${esc(active.entryNote || '')}</p>` : ''}
            <div class="table-wrap">
              <table class="v12-table" style="min-width:760px;width:100%">
                <thead>
                  <tr>
                    <th style="width:220px">用例编号与测试项</th>
                    <th>前置入口 · 操作步骤（左）與预期结果（右）</th>
                    <th style="width:185px">实测记录</th>
                  </tr>
                </thead>
                <tbody>
                  ${cases.length ? cases.map(c => `<tr>
                    <td>
                      <strong>${esc(c.id)}</strong>
                      <div style="font-weight:600;color:#101828;margin-top:2px;line-height:1.35">${esc(c.title)}</div>
                      <div class="v12-case-meta">
                        <span class="badge ${badgeClass(c.reviewStatus)}">${esc(c.reviewStatus || '—')}</span>
                        ${c.priority ? `<span class="mx-sub">${esc(c.priority)}</span>` : ''}
                        ${c.category ? `<span class="mx-sub">· ${esc(c.category)}</span>` : ''}
                      </div>
                      ${c.reqRef && c.reqRef !== '—' ? `<div class="mx-sub" style="margin-top:3px">${esc(c.reqRef)}</div>` : ''}
                    </td>
                    <td>
                      ${c.precondition ? `<div class="v12-pre"><strong>入口／前置：</strong>${esc(String(c.precondition).replace(/\n+/g, ' ｜ '))}</div>` : ''}
                      <div class="v12-split">
                        <div class="v12-col-box"><strong>操作步骤</strong>${esc(c.steps)}</div>
                        <div class="v12-col-box"><strong>预期结果</strong>${esc(c.expected)}</div>
                      </div>
                    </td>
                    <td>${pilotTag(c.pilot)}</td>
                  </tr>`).join('') : '<tr><td colspan="3" class="empty-state">当前筛选下无匹配用例</td></tr>'}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>
    `;

    adaptCaseLayout();
    root.querySelector('#v12-toggle-pages').addEventListener('click', () => {
      state.pagesCollapsed = !state.pagesCollapsed;
      try { localStorage.setItem('ec_qa_pages_collapsed', state.pagesCollapsed ? '1' : '0'); } catch {}
      renderV12();
    });
    root.querySelector('#v12-env').addEventListener('change', e => { state.env = e.target.value; renderV12(); });
    root.querySelector('#v12-st').addEventListener('change', e => { state.status = e.target.value; renderV12(); });
    root.querySelector('#v12-q').addEventListener('input', e => {
      if (narrow.matches && e.isComposing) return;
      const caret = e.target.selectionStart;
      state.q = e.target.value;
      renderV12();
      if (narrow.matches) {
        const search = root.querySelector('#v12-q');
        search.focus({ preventScroll: true });
        search.setSelectionRange(caret, caret);
      }
    });
    root.querySelectorAll('.v12-page-btn').forEach(b => b.addEventListener('click', () => {
      state.pageId = b.dataset.pid;
      renderV12();
    }));
  }

  // Restore & wire left main sidebar collapse toggle
  const sidebarBtn = document.getElementById('btn-toggle-sidebar');
  function applySidebar(collapsed) {
    document.body.classList.toggle('sidebar-collapsed', collapsed);
    if (sidebarBtn) {
      sidebarBtn.classList.toggle('active', collapsed);
      sidebarBtn.textContent = collapsed ? '▶ 展开导航栏' : '◀ 收起导航栏';
    }
  }
  try {
    state.pagesCollapsed = localStorage.getItem('ec_qa_pages_collapsed') === '1';
    applySidebar(localStorage.getItem('ec_qa_sidebar_collapsed') === '1');
  } catch {}
  if (sidebarBtn) {
    sidebarBtn.addEventListener('click', () => {
      const next = !document.body.classList.contains('sidebar-collapsed');
      applySidebar(next);
      try { localStorage.setItem('ec_qa_sidebar_collapsed', next ? '1' : '0'); } catch {}
    });
  }

  btn12.addEventListener('click', () => setMode('v12'));
  btn11.addEventListener('click', () => setMode('v11'));
  window.addEventListener('hashchange', parseHash);

  renderV12();
  parseHash();
})();
