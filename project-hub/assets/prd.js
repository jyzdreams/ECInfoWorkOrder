import { esc, loadChapters, prdMarkdown } from "./prd-markdown.js";
const $ = (s) => document.querySelector(s),
  all = (s) => [...document.querySelectorAll(s)];
const main = $("main"),
  header = $("header");
const short = (t) => esc(t.split(" / ")[0].replaceAll("`", ""));
const link = (url, title) => `<a href="${url}">${title}</a>`;
loadChapters()
  .then((chapters) => {
    if (document.body.classList.contains("prd-v2-source")) source(chapters);
    else book(chapters);
  })
  .catch((e) => {
    main.textContent = "读取规格书失败，请刷新重试。";
    console.error(e);
  });

function source(chapters) {
  document.title += " · Markdown 原文";
  header.insertAdjacentHTML("beforeend", link("./prd-v2.html", "← 返回规格书"));
  main.innerHTML =
    "<h1>Markdown 原文</h1><nav>" +
    chapters
      .map((c) => link("#" + c.id, c.id + " " + short(c.title)))
      .join("") +
    '</nav><p><button>复制原文</button> <a id="file"></a></p><pre></pre>';
  function select() {
    const c =
      chapters.find((x) => x.id === location.hash.slice(1)) || chapters[0];
    $("pre").textContent = c.markdown;
    $("#file").href = "../" + c.sourcePath;
    $("#file").textContent = c.sourcePath.split("/").pop() + " ↗";
    all("nav a").forEach((a) =>
      a.classList.toggle("active", a.hash === "#" + c.id),
    );
    $("button").textContent = "复制原文";
    $("button").onclick = async (e) => {
      const button = e.currentTarget;
      try {
        await navigator.clipboard.writeText(c.markdown);
        button.textContent = "已复制";
      } catch {
        getSelection().selectAllChildren($("pre"));
        button.textContent = "已全选，请手动复制";
      }
    };
  }
  addEventListener("hashchange", select);
  select();
}
function overview(chapters) {
  const scope = chapters[1].markdown;
  const batches = [...scope.matchAll(/^### (第 \d 批) · (.+?)（(\d+ 项)）/gm)];
  const features = [
    ...scope.matchAll(/^\| [✓○] \| \*\*(F\d+)\*\* \| ([^|]+)/gm),
  ];
  const names = Object.fromEntries(
    features.map(([, id, name]) => [id, esc(name.trim())]),
  );
  const groups = [
    ["F01", "F04", "F07", "F10", "F15"],
    ["F20", "F22", "F24", "F25", "F28"],
    ["F30", "F31", "F32", "F33", "F34", "F35"],
  ];
  const pending = new Set(
    chapters[6].markdown
      .split("\n")
      .filter((l) => l.startsWith("|"))
      .flatMap((l) => l.split("|")[1].match(/C-\d+/g) || []),
  ).size;
  const modules = chapters[3].sections.length;
  const gates =
    chapters[2].markdown
      .split("## 3.2")[1]
      .split("## 3.3")[0]
      .split("\n")
      .filter((l) => l.startsWith("|")).length - 2;
  const count = batches.length + " 批共 " + features.length + " 项功能";
  const cards = [
    ["./index.html", "项目推进看板", "主任务进度与待审"],
    ["#chapter-2", "V1.0 范围", count],
    ["#chapter-4", modules + " 大功能模块", "人话 / 例子 / 折叠 AC"],
    ["#prd-03-2", gates + " 道系统门禁", "硬防呆阻断条件"],
    ["#chapter-7", pending + " 项待客签批", "集中管理不扰正文"],
  ];
  const basis = scope
    .split("\n")
    .find((l) => l.startsWith(">"))
    .split("·")
    .slice(-2)
    .join(" · ")
    .split("。")[0]
    .replaceAll("`", "");
  return {
    hero: `<div class="hero"><span>内部定版</span> <time>${basis.match(/\d{4}-\d{2}-\d{2}/g)?.slice(-1)?.[0] || ""}</time>
 <h1>EC 工单系统产品需求规格书 V2.0</h1><div lang="en">EC Work Order Product Requirements</div>
 <p>${esc(basis)}<br>${count}，待客户签批事项集中见第 7 章。</p>
 <div class="cards">${cards.map(([url, title, desc]) => link(url, "<strong>" + title + "</strong><small>" + desc + "</small>")).join("")}</div></div>`,
    summary: `<div class="scope"><strong>交付范围一览</strong>${batches.map(([, batch, title, n], i) => `<div><span>${batch}</span><div><strong>${esc(title)}</strong><small>${groups[i].map((id) => names[id]).join("、")}</small></div><b>${n}</b></div>`).join("")}
 <footer>${link("#prd-02-2", "逐项核对功能清单")}${link("#prd-03-2", "看 " + gates + " 道系统门禁")}${link("#chapter-7", "看待客签批")}</footer></div>`,
  };
}
function book(chapters) {
  const { hero, summary } = overview(chapters);
  header.insertAdjacentHTML(
    "beforeend",
    '<button id="menu">目录</button><div class="search"><input type="search" aria-label="全文搜索" placeholder="搜索全文　 /"><div id="matches" hidden><output></output><button aria-label="上一条">↑</button><button aria-label="下一条">↓</button><button aria-label="清空搜索">×</button></div><div id="results" hidden></div></div><button id="theme">深色</button><button id="print">列印</button>' +
      link("./index.html", "返回 Project Hub ↗"),
  );
  header.insertAdjacentHTML(
    "afterend",
    "<aside><strong>章节目录</strong><nav>" +
      chapters
        .map(
          (c) =>
            `<details><summary>${link("#chapter-" + Number(c.id), c.id + "　" + short(c.title))}</summary>${c.sections.map((s) => link("#" + s.anchor, short(s.title))).join("")}</details>`,
        )
        .join("") +
      "</nav><footer>" +
      link("./index.html", "项目推进看板") +
      link("./index.html#flows", "10 条业务流程图") +
      link("./index.html#qa", "走查与测试用例") +
      link("./prd-v2-source.html", "查看 Markdown 原文 ↗") +
      "</footer></aside>",
  );
  main.innerHTML =
    hero +
    chapters
      .map(
        (c, i) =>
          `<section><h2 id="chapter-${i + 1}"><button aria-expanded="true">${i + 1}. ${esc(c.title)}</button></h2><article>${i === 1 ? summary : ""}${prdMarkdown(c)}</article></section>`,
      )
      .join("");
  $("#menu").onclick = () => $("aside").classList.toggle("show");
  $("#theme").onclick = (e) =>
    (e.target.textContent = document.body.classList.toggle("dark")
      ? "浅色"
      : "深色");
  $("#print").onclick = () => print();
  function expand(h, open) {
    h.nextElementSibling.hidden = !open;
    h.firstChild.setAttribute("aria-expanded", open);
  }
  all("h2").forEach(
    (h) => (h.onclick = () => expand(h, h.nextElementSibling.hidden)),
  );
  const chaptersNav = all("nav details");
  function selectChapter(target) {
    chaptersNav.forEach((d) => (d.open = d === target));
  }
  let jumpTimer;
  function finishJump() {
    clearTimeout(jumpTimer);
    jumpTimer = undefined;
    current = undefined;
    spy();
  }
  function jump(el) {
    if (!el) return;
    const h = el.closest("section")?.querySelector("h2");
    if (h) {
      expand(h, true);
      selectChapter($(`nav a[href="#${h.id}"]`).closest("details"));
    }
    const detail = el.closest("details");
    if (detail) detail.open = true;
    $("aside").classList.remove("show");
    clearTimeout(jumpTimer);
    jumpTimer = setTimeout(finishJump, 150);
    el.scrollIntoView({
      behavior: "smooth",
      block: el.matches("mark") ? "center" : "start",
    });
  }
  document.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (a) {
      e.preventDefault();
      history.pushState(null, "", a.hash);
      jump(document.getElementById(a.hash.slice(1)));
    }
    if (!e.target.closest("aside,#menu")) $("aside").classList.remove("show");
  });
  const headings = all("h2,h3"),
    links = all("nav a");
  let current;
  function spy() {
    const h =
      headings
        .filter((x) => x.offsetHeight && x.getBoundingClientRect().top <= 125)
        .pop() || headings[0];
    if (h === current) return;
    current = h;
    const a = links.find((a) => a.hash === "#" + h.id);
    links.forEach((l) => l.classList.toggle("active", l === a));
    selectChapter(a.closest("details"));
    const nav = $("nav"),
      rect = a.getBoundingClientRect();
    if (
      rect.bottom > nav.getBoundingClientRect().bottom ||
      rect.top < nav.getBoundingClientRect().top
    )
      nav.scrollTop += rect.top - nav.getBoundingClientRect().top - 60;
  }
  addEventListener("scroll", () => {
    if (!jumpTimer) return spy();
    // Keep the destination open while smooth scrolling passes other chapters.
    clearTimeout(jumpTimer);
    jumpTimer = setTimeout(finishJump, 150);
  });
  spy();
  const follow = () => jump(document.getElementById(location.hash.slice(1)));
  addEventListener("hashchange", follow);
  follow();
  let closed = [];
  addEventListener("beforeprint", () => {
    closed = all("main details:not([open])");
    closed.forEach((d) => (d.open = true));
  });
  addEventListener("afterprint", () => closed.forEach((d) => (d.open = false)));
  search(jump);
}
function search(jump) {
  const input = $("input"),
    results = $("#results"),
    controls = $("#matches"),
    count = controls.querySelector("output");
  const [prev, next, clear] = all("#matches button");
  let marks = [], index = -1;
  function updateCount() {
    count.textContent = (index + 1) + " / " + marks.length;
  }
  function go(i) {
    if (!marks.length) return;
    marks[index]?.classList.remove("current");
    index = (i + marks.length) % marks.length;
    marks[index].classList.add("current");
    updateCount();
    results.hidden = true;
    jump(marks[index]);
  }
  prev.onclick = () => go(index < 0 ? -1 : index - 1);
  next.onclick = () => go(index + 1);
  clear.onclick = () => {
    input.value = "";
    input.oninput();
    input.focus();
  };
  document.addEventListener("keydown", (e) => {
    if (e.key === "/" && e.target !== input) {
      e.preventDefault();
      input.focus();
      input.select();
    }
    if (e.key === "Escape") {
      clear.click();
      input.blur();
    }
    if (e.key === "Enter" && e.target === input && !e.isComposing) {
      e.preventDefault();
      (e.shiftKey ? prev : next).click();
    }
  });
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".search")) results.hidden = true;
  });
  input.onfocus = () => (results.hidden = !input.value.trim());
  input.oninput = () => {
    all("mark").forEach((m) => m.replaceWith(m.textContent));
    main.normalize();
    const q = input.value.trim().toLowerCase();
    results.replaceChildren();
    results.hidden = controls.hidden = !q;
    index = -1;
    marks = [];
    if (!q) return;
    const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    const hits = new Set();
    for (const node of nodes) {
      const text = node.data.toLowerCase();
      let i = text.indexOf(q);
      if (i < 0) continue;
      const el =
        node.parentElement.closest(
          "h1,h2,h3,h4,p,li,tr,blockquote,summary,pre,strong,small",
        ) || node.parentElement;
      hits.add(el);
      let rest = node,
        start = 0;
      while (i !== -1) {
        const part = rest.splitText(i - start);
        rest = part.splitText(q.length);
        const mark = document.createElement("mark");
        part.replaceWith(mark);
        mark.append(part);
        start = i + q.length;
        i = text.indexOf(q, start);
      }
    }
    marks = all("main mark");
    prev.disabled = next.disabled = !marks.length;
    updateCount();
    results.textContent = marks.length + " 处匹配";
    hits.forEach((el) => {
      const b = document.createElement("button");
      const text = el.textContent.trim(),
        start = Math.max(0, text.toLowerCase().indexOf(q) - 15);
      b.textContent = (start ? "…" : "") + text.slice(start, start + 75);
      b.onclick = () => {
        input.focus();
        go(marks.indexOf(el.querySelector("mark")));
      };
      results.append(b);
    });
  };
}
