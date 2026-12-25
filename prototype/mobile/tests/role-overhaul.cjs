const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs/promises');
const {chromium}=require('/Users/xiaoxiangruanjian/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const base=process.env.EC_OVERHAUL_BASE||'http://127.0.0.1:18889';
const root=base+'/mobile/';
const evidence=[];
const pass=message=>console.log('PASS '+message);
const assets=path.resolve(__dirname,'../samples');
const options={viewport:{width:390,height:844},timezoneId:'Asia/Hong_Kong',reducedMotion:'reduce'};
function watch(page){
  page.setDefaultTimeout(7800);
  page.on('pageerror',error=>evidence.push('pageerror '+error.stack));
  page.on('console',msg=>{if(msg.type()==='error')evidence.push('console.error '+msg.text());});
  page.on('dialog',dialog=>{evidence.push('原生彈窗 '+dialog.message());return dialog.dismiss();});
}
const ready=page=>page.locator('header .mobile-wordmark').waitFor();
const go=(page,route)=>page.goto(root+'#/'+route);
const modal=page=>page.locator('.sheet-layer:not([hidden]) .bottom-sheet');
const data=(page,key)=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)||'null'),key);
const local=page=>data(page,'ecinfo_mobile_review_v1');
const pcTicket=async(page,id)=>(await data(page,'ecinfo_tickets')).find(t=>t.id===id);
const button=(page,n)=>page.getByRole('button',{name:n,exact:true});
const choose=async(page,name,value)=>page.locator('[name='+name+']').selectOption(value,{force:true});
const step=(page,n)=>page.locator('[data-wizard-step="'+n+'"]').click();
const chip=(page,name,value)=>page.locator('label:has(input[name='+name+'][value="'+value+'"])').click();
const visibleStep=page=>page.locator('[data-wizard-page]:visible').getAttribute('data-wizard-page');
const shot=async(page,name)=>{
  if(!process.env.EC_OVERHAUL_SHOTS)return;
  await fs.mkdir(process.env.EC_OVERHAUL_SHOTS,{recursive:true});
  await page.screenshot({path:path.join(process.env.EC_OVERHAUL_SHOTS,name+'.png')});
};
async function role(page,code,name){
  await ready(page);
  await page.locator('header + .review-strip [data-ui=roles]').click();
  await page.locator('[data-choice][data-value="'+code+'"]').click();
  await page.locator('[data-choice][data-value="'+code+'::'+name+'"]').click();
  await page.locator('.home-hero h1').filter({hasText:name}).waitFor();
}
async function dialogConfirm(page){
  await page.locator('[data-sheet-answer=leave]').click();
}
async function drawing(page){
  const canvas=page.locator('#signature');
  await canvas.scrollIntoViewIfNeeded();
  const box=await canvas.boundingBox();
  await page.mouse.move(box.x+20,box.y+20);
  await page.mouse.down();await page.mouse.move(box.x+101,box.y+64,{steps:6});await page.mouse.up();
}
async function fillWork(page,id,number){
  await go(page,'edit/'+id);
  await page.locator('#reportForm').waitFor();
  assert.equal(await visibleStep(page),'0');
  assert.equal(await page.locator('nav').count(),0);
  await page.locator('[name=cpNo]').fill(number);
  for(const value of ['CCTV','Access Control'])await chip(page,'srSystems',value);
  for(const value of ['Fault Report','Routine Check'])await chip(page,'srObjectives',value);
  await page.locator('[name=completedWork]').fill('更換控制器並完成測試');
  await page.locator('[name=faultResult]').fill('無');
  await page.locator('[name=materialUse]').fill('控制器 1 件');
}

async function verifyKpis(page,labels){
  const hero=page.locator('.home-hero');
  const rows=await hero.locator('.home-stat').evaluateAll(nodes=>nodes.map(n=>[Number(n.firstElementChild.textContent),n.lastChild.textContent.trim()]));
  const progress=(await hero.locator('.home-progress span').textContent()).split('/').map(value=>Number(value.trim()));
  assert.deepEqual(rows.map(row=>row[1]),labels);
  assert.equal(rows.reduce((sum,[n])=>sum+n,0),progress[1]);
  assert.equal(rows.at(-1)[0],progress[0]);
  assert(await hero.evaluate(el=>el.getBoundingClientRect().height<=109));
  assert.equal(await page.locator('.home-list .home-task').count(),progress[1]);
  return rows.map(row=>row[0]);
}
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
  try{
    const solo=await browser.newContext(options);
    const master=await solo.newPage();watch(master);
    await go(master,'home');
    await master.locator('.home-hero').waitFor();
    await verifyKpis(master,['待接單','進行中','已完成']);
    assert.equal(await master.locator('header img').count(),0);
    assert.equal(await master.locator('header .mobile-brand-mark').textContent(),'EC');
    for(const route of ['tasks','reports','materials']){
      await master.locator('[data-home-preview='+route+']').click();
      await modal(master).getByRole('link',{name:'查看全部'}).waitFor();
      assert.equal(await master.evaluate(()=>location.hash),'#/home');
      await modal(master).getByRole('button',{name:'關閉彈框'}).click();
    }
    await master.locator('nav a[href="#/tasks"]').click();
    await master.locator('[data-mobile-status="待確認"]').click();
    assert(await master.locator('#results .task-card').count());
    assert.equal(await master.locator('main select').count(),0);
    await master.locator('[data-ui=filters]').click();
    await modal(master).getByRole('combobox',{name:'類別'}).waitFor();
    await modal(master).getByRole('button',{name:'關閉彈框'}).click();
    pass('手機上一輪五項仍可用：緊湊 Hero、EC 徽標、三個首頁預覽、任務狀態及底部篩選');
    await go(master,'reports');
    await master.locator('.report-list-card').first().waitFor();
    assert.deepEqual(await master.locator('[data-mobile-status]').evaluateAll(nodes=>nodes.map(n=>n.dataset.mobileStatus)),['全部','草稿','已提交','待補件']);
    const sample=master.locator('.report-list-card').filter({hasText:'SR-310104'});
    await sample.getByRole('link',{name:'查看完整報告'}).click();
    const service=modal(master).locator('[data-report-summary=SR]');
    assert.match(await service.innerText(),/CCTV 定期巡檢/);
    assert.match(await service.innerText(),/何小姐/);
    for(const image of await service.locator('img').all()){
      await image.scrollIntoViewIfNeeded();
      await image.evaluate(img=>img.decode());
    }
    await go(master,'tasks/WO-DEMO-FIN-MP-001');
    for(const [key,reportNo] of [['M','SR-310103'],['P','CP-DEMO-MP-001']]){
      const branch=modal(master).locator('[data-mobile-branch='+key+'] .report-summary');
      assert.match(await branch.innerText(),new RegExp(reportNo));
      assert.match(await branch.innerText(),/完工時間|已完成工作/);
      assert.equal(await branch.locator('.report-photos img').count(),3);
    }
    pass('單據首次開啟已有 SR-310104，已提交報告可查看及解碼附件；M+P 歷史保養及工程各自顯示報告、三組照片與完工時間');

    await master.evaluate(async()=>{
      const {db,save}=await import('./store.js');
      const existing=db.tickets.find(t=>t.id==='WO-20260612-011');
      const cp={...existing,status:'處理中'};
      Object.assign(existing,cp);
      db.tickets.push({...cp,id:'WO-QA-ELECTRONIC',status:'處理中',records:[]});
      db.tickets.push({...cp,id:'WO-QA-LEGACY-MISSING',status:'已完成',cpNo:'LEGACY-42',completedAt:'2026-11-30 17:05',
        completedWork:'已核對接線及系統狀態',faultResult:'無',submitted:true});
      save();
    });
    await go(master,'reports');
    await master.locator('[data-mobile-status="待補件"]').click();
    const pending=master.locator('.report-list-card').filter({hasText:'CP-LEGACY-42'});
    await pending.getByRole('link',{name:'補傳正本'}).click();
    assert.match(await modal(master).locator('.report-summary').innerText(),/待補簽名正本|已核對接線/);
    const chooser=master.waitForEvent('filechooser');
    await button(master,'檢視／補傳單據').click();
    await (await chooser).setFiles(path.join(assets,'signed.png'));
    await modal(master).getByText('已簽署正本',{exact:true}).waitFor();
    assert.match(await modal(master).locator('.report-summary').innerText(),/已提交/);
    await go(master,'reports');
    await master.locator('[data-mobile-status="待補件"]').click();
    await master.getByText('目前尚無此類單據',{exact:true}).waitFor();
    await master.locator('#search').fill('無結果測試');
    await master.getByText('篩選無結果',{exact:true}).waitFor();
    pass('舊 CP 補件可用實際檔案選擇器補傳正本，轉入已提交；無單據與篩選無結果分別顯示');

    const physical='WO-20260612-011';
    await fillWork(master,physical,'CP-PHYSICAL-42');
    assert.equal(await master.locator('.wizard-context summary').count(),1);
    assert.doesNotMatch(await master.locator('#reportForm').innerText(),/客戶資訊|工單資訊|C-06|C-08|原型評審用途/);
    assert.equal(await master.locator('[name=serviceDate]').count(),1);
    assert.equal(await master.locator('.wizard-chips input:checked').count(),4);
    await shot(master,'01-wizard-work');
    await button(master,'下一步').click();
    assert.equal(await visibleStep(master),'1');
    assert.equal(await master.locator('.ba-slots').count(),3);
    assert.equal(await master.locator('.cp-photos').count(),0);
    await button(master,'實體完工紙').click();
    await button(master,'加入示例照片').click();
    await master.locator('[data-kind="CP正本"] [data-remove-photo]').click();
    await shot(master,'02-wizard-documents');
    await button(master,'下一步').click();
    assert.equal(await visibleStep(master),'2');
    assert(await master.locator('[data-physical-sign]').isVisible());
    assert(!(await master.locator('#signature').isVisible()));
    assert(!(await button(master,'上傳收據').isVisible()));
    await choose(master,'transportMode','Taxi');
    assert(await button(master,'上傳收據').isVisible());
    await choose(master,'transportMode','公共交通');
    assert(!(await button(master,'上傳收據').isVisible()));
    await choose(master,'needQuote','yes');
    assert(await button(master,'新增項目').isVisible());
    await button(master,'新增項目').click();
    assert(await master.locator('[data-key=name]').isVisible());
    await choose(master,'needQuote','no');
    assert(!(await button(master,'新增項目').isVisible()));
    await shot(master,'03-wizard-submit');
    await button(master,'提交 CP').click();
    assert.equal(await visibleStep(master),'1');
    assert.match(await master.locator('#formError').innerText(),/實體完工紙正本/);
    await master.locator('[data-kind="CP正本"] input[type=file]').setInputFiles(path.join(assets,'signed.png'));
    await master.locator('[data-kind="CP正本"] img').waitFor();
    await step(master,2);
    await button(master,'提交 CP').click();
    await modal(master).locator('.report-summary').waitFor();
    assert.match(await modal(master).locator('.report-summary').innerText(),/CP-PHYSICAL-42.*實體完工紙/s);
    const savedPhysical=(await local(master)).tickets.find(t=>t.id===physical);
    assert.equal(savedPhysical.status,'已完成');
    assert.equal(savedPhysical.report.signature,'');
    assert.deepEqual(savedPhysical.report.srSystems,['CCTV','Access Control']);
    assert.deepEqual(savedPhysical.report.srObjectives,['Routine Check','Fault Report']);
    pass('三步 CP 實體完工：多選陣列、無重複欄位／照片區，只有的士顯示收據，報價明細按需開啟；缺正本攔截，補正本後免手寫簽名可提交');

    const electronic='WO-QA-ELECTRONIC';
    await fillWork(master,electronic,'CP-ELECTRONIC-42');
    await step(master,1);
    assert.equal(await button(master,'電子完工紙').getAttribute('aria-pressed'),'true');
    await button(master,'加入示例照片').click();
    await step(master,2);
    await choose(master,'needQuote','no');
    await button(master,'提交 CP').click();
    assert.match(await master.locator('#formError').innerText(),/手寫簽名/);
    await master.locator('[name=signaturePending]').check();
    await button(master,'提交 CP').click();
    assert.match(await master.locator('#formError').innerText(),/缺簽原因/);
    await button(master,'儲存草稿').click();
    assert.equal((await local(master)).drafts[electronic].wizardStep,2);
    await go(master,'reports');
    await master.locator('[data-mobile-status="草稿"]').click();
    await master.locator('.report-list-card').filter({hasText:'CP-ELECTRONIC-42'}).getByRole('link',{name:'繼續編輯'}).click();
    assert.equal(await visibleStep(master),'2');
    await master.locator('[name=signaturePending]').uncheck();
    await master.locator('[name=signedBy]').fill('測試客戶');
    await drawing(master);
    await button(master,'提交 CP').click();
    const completed=modal(master).locator('.report-summary');
    await completed.waitFor();
    assert.match(await completed.innerText(),/CP-ELECTRONIC-42|測試客戶/);
    assert(await completed.getByAltText('客戶手寫簽名').isVisible());
    assert(!(await local(master)).drafts[electronic]);
    pass('電子 CP 缺手寫簽名攔截，未能簽署可存草稿；草稿 Tab 可續編並恢復步驟，手寫簽名後提交及查看報告');

    const linked=await browser.newContext(options);
    const pc=await linked.newPage();watch(pc);await pc.goto(base+'/');
    await pc.evaluate(()=>{
      localStorage.setItem('ecinfo_mobile_link','1');
      const tickets=JSON.parse(localStorage.getItem('ecinfo_tickets'));
      const original=tickets.find(t=>t.id==='WO-20260615-002');
      const fresh={...original,master:'',status:'待分派',area:'2區',tl:'李組長',records:[]};
      tickets.unshift({...fresh,id:'WO-QA-TL-HOME'},{...fresh,id:'WO-QA-TL-DISPATCH'},
        {...fresh,id:'WO-QA-CR-SR',status:'已完成',master:'周師傅',category:'M',type:'M（保養）',
          serviceReportNo:'640102',completedAt:'2026-12-01 12:30',submitted:true,completedWork:'完成機櫃巡檢及測試',
          mobileCompletionEvidence:{kind:'SR',submittedAt:'2026-12-01T04:30:00Z',hasDocument:true}});
      localStorage.setItem('ecinfo_tickets',JSON.stringify(tickets));
      const quotes=JSON.parse(localStorage.getItem('ecinfo_quotations'));
      quotes.unshift({...quotes[0],id:'QT-QA-CR-AREA',area:'2區',customerName:'客戶報價確認測試'});
      localStorage.setItem('ecinfo_quotations',JSON.stringify(quotes));
    });
    const mobile=await linked.newPage();watch(mobile);
    await go(mobile,'home');
    await role(mobile,'TL','李組長');
    assert.deepEqual(await mobile.locator('nav a').allTextContents(),['工作台','派工','業務','我的']);
    const kpis=await verifyKpis(mobile,['待分派','跟進中','已完成']);
    await mobile.locator('[data-home-preview=dispatch]').click();
    assert.equal(await mobile.evaluate(()=>location.hash),'#/home');
    assert(await modal(mobile).getByRole('link',{name:'查看全部'}).isVisible());
    assert.equal(await modal(mobile).locator('.quick-preview-row:not(:has(.tag))').count(),0);
    await modal(mobile).getByRole('button',{name:'關閉彈框'}).click();
    const assign=async(id)=>{
      const form=modal(mobile).locator('[data-assignment]');
      await form.waitFor();
      await form.locator('select').selectOption('周師傅',{force:true});
      await form.locator('input[type=datetime-local]').fill('2026-12-03T10:30');
      await form.getByRole('button',{name:'安排師傅及時間'}).click();
      await dialogConfirm(mobile);
      await form.waitFor({state:'hidden'});
      const record=await pcTicket(pc,id);
      assert.equal(record.master,'周師傅');assert.equal(record.status,'待確認');
      assert.equal(record.plannedDate,'2026-12-03');assert.equal(record.plannedTime,'10:30');
    };
    await mobile.locator('.home-task[href$="/WO-QA-TL-HOME"]').click();
    await assign('WO-QA-TL-HOME');
    await go(mobile,'home');
    await mobile.locator('nav a[href="#/dispatch"]').click();
    await mobile.locator('#results a[href$="/WO-QA-TL-DISPATCH"]').click();
    await assign('WO-QA-TL-DISPATCH');
    await go(mobile,'home');
    const changed=await verifyKpis(mobile,['待分派','跟進中','已完成']);
    assert.deepEqual(changed,[kpis[0]-2,kpis[1]+2,kpis[2]]);
    await shot(mobile,'04-tl');
    pass('李組長首頁 KPI 與清單數一致，派工導航可達；工作台工單與派工列表各實派一張，同步 PC 師傅、日期、時間及狀態');

    await role(mobile,'CR','何關係');
    assert.deepEqual(await mobile.locator('nav a').allTextContents(),['工作台','業務','單據','我的']);
    assert.deepEqual(await mobile.locator('.home-quick button').allTextContents(),['待分派','報價單','客戶單據']);
    const mine=await verifyKpis(mobile,['待分派','跟進中','已完成']);
    const pcRows=await data(pc,'ecinfo_tickets');
    for(const href of await mobile.locator('.home-task').evaluateAll(rows=>rows.map(row=>row.getAttribute('href')))){
      assert.equal(pcRows.find(t=>t.id===decodeURIComponent(href.split('/').at(-1))).area,'2區');
    }
    await mobile.locator('[data-ui=filters]').click();
    await modal(mobile).getByRole('combobox',{name:'區域範圍'}).click();
    await mobile.locator('[data-value=all]').click();
    await button(mobile,'套用').click();
    const all=await verifyKpis(mobile,['待分派','跟進中','已完成']);
    assert(all.reduce((a,b)=>a+b)>mine.reduce((a,b)=>a+b));
    await mobile.locator('[data-ui=filters]').click();
    await button(mobile,'清除篩選').click();
    assert.deepEqual(await verifyKpis(mobile,['待分派','跟進中','已完成']),mine);
    await mobile.locator('[data-home-preview=quotes]').click();
    await modal(mobile).getByRole('link',{name:/客戶報價確認測試/}).click();
    assert.match(await modal(mobile).innerText(),/QT-QA-CR-AREA/);
    await go(mobile,'reports');
    await mobile.locator('.report-list-card').filter({hasText:'SR-640102'}).getByRole('link',{name:'查看完整報告'}).click();
    const report=modal(mobile).locator('.report-summary');
    await report.waitFor();
    for(const channel of ['Email','WhatsApp']){
      await button(mobile,'發送客戶（Email / WhatsApp）').click();
      await modal(mobile).getByRole('button',{name:channel,exact:true}).click();
      await report.locator('[data-report-delivery]').filter({hasText:channel+' 已模擬發送'}).waitFor();
      assert.equal((await local(mobile)).reportDeliveries['WO-QA-CR-SR'].channel,channel);
    }
    await go(mobile,'home');
    await shot(mobile,'05-cr');
    pass('何關係預設 2 區，本區／全部可切換且 KPI 一致；可開啟本區報價與客戶單據，Email／WhatsApp 各自可模擬發送並記錄');

    assert.deepEqual(evidence,[]);
    pass('手機三角色回歸 pageerror = 0，console.error = 0');
  }finally{await browser.close();}
})().catch(error=>{console.error('CAPTURED ERRORS',evidence);console.error(error);process.exitCode=1;});
