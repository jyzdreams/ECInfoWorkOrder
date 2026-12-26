// Offline OpenCC-js 1.4.2 plus EC terminology. Keep application data unchanged.
(() => {
  const key = 'ec-hub-lang';
  const toggle = document.querySelector('#hub-lang');
  const originals = new WeakMap();
  const roots = new WeakSet();
  const simplify = OpenCC.Converter({from:'hk', to:'cn'});
  let traditional;
  let lang;
  function convert(value) {
    if (!/[\u3400-\u9fff]/.test(value)) return value;
    if (lang === 'zh-CN') {
      return simplify(value.replaceAll('於','于').replaceAll('列印','打印').replaceAll('覆核','复核').replaceAll('介面','界面'));
    }
    traditional ||= OpenCC.Converter({from:'cn', to:'hk'});
    return traditional(value).replaceAll('户','戶').replaceAll('籤批','簽批')
      .replaceAll('打印','列印').replaceAll('複核','覆核')
      .replaceAll('發佈','發布').replaceAll('界面','介面');
  }
  function translate(node, name, current) {
    let fields = originals.get(node);
    if (!fields) originals.set(node, fields = new Map());
    const prior = fields.get(name);
    const raw = prior?.shown === current ? prior.raw : current;
    const shown = convert(raw);
    fields.set(name, {raw, shown});
    if (shown === current) return;
    if (name) node.setAttribute(name, shown);
    else node.data = shown;
  }
  const attrs = ['title','placeholder','aria-label','alt'];
  const skip = 'script,style,textarea,.prd-v2-source pre,#hub-lang,[contenteditable=true]';
  function visit(node) {
    if (node.nodeType === Node.TEXT_NODE) {
      if (node.data.trim()) translate(node, '', node.data);
      return;
    }
    if (node.nodeType === Node.ELEMENT_NODE) {
      if (node.matches(skip)) return;
      for (const attr of attrs) {
        if (node.hasAttribute(attr)) translate(node, attr, node.getAttribute(attr));
      }
      if (node.matches('input')) return;
      if (node.matches('option:not([value])')) node.value = node.text;
      if (node.shadowRoot) watch(node.shadowRoot);
    }
    for (const child of node.childNodes) visit(child);
  }
  // MutationObserver batches synchronous renders. Only visit changed subtrees.
  const observer = new MutationObserver(records => {
    const dirty = new Set();
    for (const r of records) {
      if (r.type === 'childList') r.addedNodes.forEach(n => dirty.add(n));
      else dirty.add(r.target);
    }
    for (const node of dirty) {
      if (!node.isConnected || node.parentElement?.closest(skip)) continue;
      visit(node);
    }
  });
  function watch(root) {
    if (!roots.has(root)) {
      roots.add(root);
      observer.observe(root, {childList:true, subtree:true, characterData:true,
        attributes:true, attributeFilter:attrs});
    }
    visit(root);
  }
  function apply(value) {
    lang = value === 'zh-HK' ? value : 'zh-CN';
    document.documentElement.lang = lang;
    toggle.setAttribute('aria-pressed', String(lang === 'zh-HK'));
    toggle.title = lang === 'zh-HK' ? '切換至簡體' : '切换至繁体';
    watch(document.documentElement);
  }
  toggle.addEventListener('click', () => {
    apply(lang === 'zh-HK' ? 'zh-CN' : 'zh-HK');
    try { localStorage.setItem(key, lang); } catch {}
  });
  window.addEventListener('storage', e => {
    if (e.key === key || e.key === null) apply(e.newValue);
  });
  function restore() {
    let saved;
    try { saved = localStorage.getItem(key); } catch {}
    apply(saved);
  }
  window.addEventListener('pageshow', e => { if (e.persisted) restore(); });
  restore();
})();
