"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const http = require("node:http");
const path = require("node:path");
const dir = __dirname;
const html = fs.readFileSync(path.join(dir,"index.html"),"utf8");
const md = fs.readFileSync(path.join(dir,"project-progress.md"),"utf8");
const src = html.match(/<script>([\s\S]+)<\/script>/)[1];
function el(tag) {
  return {tag, txt:"", children:[], attrs:{}, dataset:{},
    append(...children){this.children.push(...children)},
    replaceChildren(...children){this.children=children},
    setAttribute(k,v){this.attrs[k]=v},
    removeAttribute(k){delete this.attrs[k]},
    getAttribute(k){return this.attrs[k]},
    set textContent(t){this.txt=t},
    get textContent(){return [this.txt,...this.children.map(x=>typeof x==="string"?x:x.textContent)].join("\n")}
  };
}
async function run(hash, fetcher) {
  const root=el("main"), loc={hash,protocol:"http:"}, events={};
  const links=["#home","#tasks","#history"].map(h=>{const a=el("a"); a.setAttribute("href",h);return a});
  const doc={createElement:el,createTextNode:x=>x,querySelector:()=>root,querySelectorAll:()=>links};
  const ctx=vm.createContext({document:doc,location:loc,fetch:fetcher,addEventListener:(ev,f)=>events[ev]=f});
  await vm.runInContext(src,ctx);
  return {root,loc,events,links};
}
test("home includes variable child list, checks, only current task detail", async()=>{
  const {root,links}=await run("#home", async()=>({ok:true,text:()=>md}));
  const t=root.textContent;
  for(const s of ["当前大任务","✓","✗","当前子任务：对齐系统需求","已完成","还没完成","下一步","先核对来电和派工规则"]) assert.match(t,new RegExp(s));
  assert.doesNotMatch(t,/系统需求对齐后开始实测/);
  assert.equal(links[0].attrs["aria-current"],"page");
});
test("task management and history open by hash and can return home",async()=>{
  const {root,loc,events,links}=await run("#tasks",async()=>({ok:true,text:()=>md}));
  assert.match(root.textContent,/全部子任务/);
  assert.match(root.textContent,/系统需求对齐后开始实测/);
  assert.equal(links[1].attrs["aria-current"],"page");
  loc.hash="#history";events.hashchange();
  assert.match(root.textContent,/2026-01-15/);
  assert.match(root.textContent,/为什么改/);
  assert.equal(links[2].attrs["aria-current"],"page");
  loc.hash="#home";events.hashchange();
  assert.match(root.textContent,/当前子任务：对齐系统需求/);
});
test("real localhost gets one Markdown source; reload reads changed values",async()=>{
  let payload=md;
  const server=http.createServer((req,res)=>{
    if(req.url==="/index.html"){res.setHeader("Content-Type","text/html");res.end(html);}
    else if(req.url==="/project-progress.md"){res.setHeader("Content-Type","text/markdown");res.end(payload);}
    else{res.writeHead(404);res.end();}
  });
  await new Promise((resolve,reject)=>server.listen(0,"127.0.0.1",resolve).on("error",reject));
  const base="http://127.0.0.1:"+server.address().port;
  try{
    const page=await fetch(base+"/index.html");assert.equal(page.status,200);
    assert.match(await page.text(),/EC Hub/);
    const fetcher=(p,o)=>fetch(new URL(p,base+"/index.html"),o);
    assert.match((await run("#home",fetcher)).root.textContent,/先核对来电和派工规则/);
    payload=payload.replace("先核对来电和派工规则。","刷新后的演示文案。").replace("- [ ] 验证演示原型\n","").replace("- [ ] 整改与定版\n","");
    const updated=(await run("#home",fetcher)).root.textContent;
    assert.match(updated,/刷新后的演示文案/);assert.doesNotMatch(updated,/\n验证演示原型\n|\n整改与定版\n/);
    const fail=await run("#home",async()=>({ok:false}));assert.match(fail.root.textContent,/暂时无法显示进展/);
  } finally{await new Promise(resolve=>server.close(resolve));}
});
