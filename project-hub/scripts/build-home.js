// Only refresh the home copy, leaving the embedded ledger and all other views intact.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const lines = fs.readFileSync(path.join(root,'HOME.md'),'utf8').split(/\r?\n/).map(s=>s.trim());
const field = prefix => lines.find(s=>s.startsWith(prefix))?.slice(prefix.length).trim() || '';
const rows = lines.filter(s=>/^\|\s*[A-D] /.test(s)).map(s=>s.split('|').slice(1,-1).map(v=>v.trim()));
if (rows.length!==4 || rows.some((r,i)=>r.length!==4 || !r[0].startsWith('ABCD'[i]+' '))) {
  throw Error('请检查 HOME.md 的 A–D 四行和四列，未覆盖首页。');
}
// Private Markdown projection. Never fetch a source link or treat its filename as an image.
function attachment(cell,id) {
  const files=[], links=[], missing=[];
  const rest=cell.replace(/(!?)\[([^\]]+)\]\(([^)]+)\)/g,(_,image,label,src)=>{
    if(image && ['C-27','C-41'].includes(id) && src==='private-evidence/'+id+'.png'){
      files.push([label,src]);
      return '';
    }
    if(image && /^assets\/hub-evidence\/[\w.-]+\.(png|jpe?g|webp)$/i.test(src)){
      const file=path.join(root,src);
      if(fs.existsSync(file) && fs.realpathSync(file)===path.join(fs.realpathSync(root),src) && fs.statSync(file).isFile()){
        const head=fs.readFileSync(file).subarray(0,12);
        if(head.toString('hex').startsWith('89504e470d0a1a0a') || head.toString('hex').startsWith('ffd8ff') ||
          (head.toString('ascii',0,4)==='RIFF' && head.toString('ascii',8)==='WEBP')) {
          files.push([label,src]);
          return '';
        }
      }
    } else if(!image && /^https:\/\/alidocs\.dingtalk\.com\/i\/nodes\/[\w-]+(?:\?corpId=[\w-]+)?$/.test(src)){
      links.push([label,src]);
      return '';
    }
    missing.push(label);
    return '';
  }).trim();
  if(rest && rest!=='无')missing.push(rest);
  return {files,links,missing};
}
const ids=new Set(),sources=new Set();
const bugs=fs.readFileSync(path.join(root,'HUB-BUGS.md'),'utf8').split(/\r?\n/)
  .filter(line=>line.startsWith('|') && !/^\|\s*(编号|---)/.test(line))
  .map(line=>{
    const cells=line.split('|').slice(1,-1).map(v=>v.trim());
    const [id,type,place,issue,expected,status,version,retest,original,verified,module,source,sourceId,review]=cells;
    const record=/^https:\/\/alidocs\.dingtalk\.com\/notable\/record\?dentryUuid=[\w-]+&rowId=([\w-]+)&sheetId=[\w-]+&viewId=[\w-]+$/.exec(source);
    const key=record ? record[1] : source+'#'+sourceId;
    if(cells.length!==14 || cells.some(v=>!v) || !/^[A-Z][A-Z0-9-]*-\d+$/.test(id) ||
       ids.has(id) || sources.has(key) || (module==='Hub')!==id.startsWith('HUB-'))
      throw Error('编号、来源、模块或字段异常：'+id);
    ids.add(id);sources.add(key);
    const photos=[attachment(original,id),attachment(verified)];
    if(record){
      if(id!==sourceId || review!=='Dot 已核原记录' || status!=='已报告／待同版复测' || verified!=='无' || retest!=='未复测')
        throw Error('原始报告状态或编号异常：'+id);
    } else if(review==='PM 实测登记'){
      if([source,sourceId,version,status].some(v=>/^(无|未记录|待核)$/.test(v)))
        throw Error('PM 实测登记缺陷字段不完整：'+id);
    } else
    if(module!=='Hub' && (review!=='已核证并去重' || [source,sourceId,version,status].some(v=>/^(无|未记录|待核)$/.test(v)) ||
      !photos.some(p=>p.files.length || p.links.length))) throw Error('工单缺陷尚缺核证、去重或附件依据：'+id);
    return {id,type,place,issue,expected,status,version,retest,module,source,sourceId,review,photos};
  });
const directory=path.resolve(root,'../docs/governance');
const governance=fs.readdirSync(directory).filter(f=>/^0[0-7]-[A-Z][A-Z-]*\.md$/.test(f)).sort()
  .map(file=>({file,markdown:fs.readFileSync(path.join(directory,file),'utf8')}));
if(governance.length!==8 || governance.some((d,i)=>!d.file.startsWith('0'+i+'-') || !d.markdown.startsWith('# ')))
  throw Error('缺少总纲或规范模块，未覆盖首页');
const agents=fs.readFileSync(path.resolve(root,'../AGENTS.md'),'utf8');
const gates=agents.split(/^## /m)[1].split(/\r?\n/).filter(s=>/^\d+\. /.test(s)).map(s=>s.slice(3));
const roles={};
for(const [,name] of governance[1].markdown.matchAll(/^\| \*\*`EC([^`]+)`/gm)){
  const parts=name.replaceAll('\\|','|').split('|').slice(-2);
  roles[parts[0]]=parts.join('|');
}
if(gates.length!==6 || !gates[4].includes('规范修改门禁') || !gates[5].includes('新增规范源同步判定铁律') ||
   !['T團隊','Win-QA','Mac-QA','PM','Hub'].every(k=>roles[k])) throw Error('请核对 AGENTS.md 门禁及 01 角色表');
const versions=[agents,...governance.map(d=>d.markdown)].map(md=>
  md.match(/^> \*\*规范版本\*\*：`(v\d+\.\d+\.\d+)`/m)?.[1]);
// Unchanged modules retain their own last approved version.
if(versions.some(v=>!v) || versions[0]!==versions[1])
  throw Error('规范版本缺失或 AGENTS.md 与 00-INDEX.md 版本不一致');
const pipelineTitle=governance[1].markdown.split('\n').find(line=>line.startsWith('## 五、'))?.slice(3);
const flow=lines.slice(lines.indexOf('## 07 项目规范全景图 · 协作闭环')+1)
  .filter(s=>/^[1-4]\. /.test(s))
  .map((line,i)=>{
    const match=line.match(/^(\d)\. \*\*(.+?)\*\* (.+)$/);
    if(!match || Number(match[1])!==i+1)throw Error('请检查全景图顺序');
    return [match[2],match[3].replace(/\{([^}]+)\}/g,(_,key)=>{
      if(!Object.hasOwn(roles,key))throw Error('全景图未找到角色 '+key);
      return roles[key];
    })];
  });
if(flow.length!==4)throw Error('全景图须包含四环');
const atlas={rules:field('红线摘要：').split(' · '),states:field('状态区分：'),
  entries:field('日常入口：').split(' · '),check:field('检查命令：'),mock:field('演示命令：')};
if(atlas.rules.length!==6 || atlas.entries.length!==4 || !atlas.states || !atlas.check || !atlas.mock ||
   flow.some(([,body])=>body.split(' · ').length!==4))throw Error('请检查 HOME.md 全景图字段');
const home={pipelineTitle,atlas,flow,policyVersion:versions[0],gates,roles,governance,bugs,title:field('# '),goal:field('目标：'),deliverable:field('交付结果：'),rows,action:field('当前动作：'),blocker:field('卡点：'),source:field('依据：')};
if(rows.filter(r=>r[1]==='当前').length!==1) console.warn('当前标记缺失或重复，首页将提示核实。');
const file=path.join(root,'index.html');
const html=fs.readFileSync(file,'utf8');
const target=/(?:<script>window\.HUB_HOME=.*?<\/script>)?(?=<script src="assets\/app-v2\.js)/;
if(!target.test(html)) throw Error('未找到原 Hub 入口');
const next=html.replace('<a href="README.md">维护说明 ↗</a>','').replaceAll('20261221-overview','20261225-b1').replace(target,()=>'<script>window.HUB_HOME='+JSON.stringify(home).replaceAll('<','\\u003c')+';</script>');
if(next!==html) fs.writeFileSync(file,next);
