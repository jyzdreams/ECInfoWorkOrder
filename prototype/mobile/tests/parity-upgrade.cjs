const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {chromium}=require('/Users/xiaoxiangruanjian/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const base=process.env.EC_PARITY_BASE||'http://127.0.0.1:18889';
const assets=path.resolve(__dirname,'../samples');
const errors=[];
const pass=message=>console.log('PASS '+message);
const sr='WO-QA-PARITY-SR', cp='WO-QA-PARITY-CP', dispatch='WO-QA-PARITY-DISPATCH';
const mod=page=>page.locator('.sheet-layer:not([hidden]) .bottom-sheet');
const button=(page,name)=>page.getByRole('button',{name,exact:true});
const go=(page,route)=>page.goto(base+'/mobile/#/'+route);
const step=(page,n)=>page.locator('[data-wizard-step="'+n+'"]').click();
const read=(page,key)=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)||'null'),key);
const pcRow=async(page,id)=>(await read(page,'ecinfo_tickets')).find(t=>t.id===id);
const localRow=async(page,id)=>(await read(page,'ecinfo_mobile_review_v1')).tickets.find(t=>t.id===id);
const chip=(page,name,value)=>page.locator('label:has(input[name="'+name+'"][value="'+value+'"])');
const choose=(page,name,value)=>page.locator('[name='+name+']').selectOption(value,{force:true});
const currentPath=page=>page.evaluate(()=>location.hash);
const snap=async(page,name)=>{
  if(!process.env.EC_PARITY_SHOTS)return;
  await fs.mkdir(process.env.EC_PARITY_SHOTS,{recursive:true});
  await page.screenshot({path:path.join(process.env.EC_PARITY_SHOTS,name+'.png')});
};
async function role(page,code,person){
  await page.locator('header + .review-strip [data-ui=roles]').click();
  await page.locator('[data-choice][data-value="'+code+'"]').click();
  await page.locator('[data-choice][data-value="'+code+'::'+person+'"]').click();
  await page.locator('.home-hero h1').filter({hasText:person}).waitFor();
}
async function kpi(page){
  const stats=await page.locator('.home-stat b').evaluateAll(nodes=>nodes.map(n=>Number(n.textContent)));
  const [done,total]=(await page.locator('.home-progress span').textContent()).split('/').map(Number);
  assert.equal(stats.reduce((sum,n)=>sum+n,0),total);assert.equal(stats[2],done);
}
async function sign(page){
  const canvas=page.locator('#signature');await canvas.scrollIntoViewIfNeeded();
  const r=await canvas.boundingBox();
  await page.mouse.move(r.x+18,r.y+18);await page.mouse.down();
  await page.mouse.move(r.x+97,r.y+64,{steps:6});await page.mouse.up();
}
async function checkDialog(page){
  await mod(page).getByRole('button',{name:'確認',exact:true}).click();
}
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
  try{
    const ctx=await browser.newContext({viewport:{width:390,height:844},timezoneId:'Asia/Hong_Kong',reducedMotion:'reduce'});
    const pc=await ctx.newPage(), mobile=await ctx.newPage();
    for(const page of [pc,mobile]){
      page.setDefaultTimeout(9000);
      page.on('pageerror',error=>errors.push('pageerror '+error.stack));
      page.on('console',message=>{if(message.type()==='error')errors.push('console.error '+message.text()+' '+message.location().url);});
      page.on('dialog',dialog=>{errors.push('native dialog '+dialog.message());return dialog.dismiss();});
    }
    await pc.goto(base+'/');
    await pc.evaluate(({sr,cp,dispatch})=>{
      localStorage.setItem('ecinfo_mobile_link','1');
      const tickets=JSON.parse(localStorage.getItem('ecinfo_tickets'));
      const source=tickets.find(t=>t.id==='WO-20260615-002');
      const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Hong_Kong',dateStyle:'short'}).format(new Date());
      const task={...source,area:'2區',customer:'車資與單據回歸客戶',tl:'李組長',master:'周師傅',records:[],
        completedAt:'',cpNo:'',serviceReportNo:'',submitted:false,cpSourceImage:'',phaseReady:true,
        scheduleDate:today+'T10:30',plannedDate:today,plannedTime:'10:30'};
      tickets.unshift({...task,id:sr,type:'M（保養）',category:'M',status:'待處理'},
        {...task,id:cp,type:'P（工程）',category:'P',status:'待確認',quotationId:''},
        {...task,id:dispatch,type:'P（工程）',category:'P',master:'',status:'待分派',scheduleDate:'',plannedDate:'',plannedTime:''});
      localStorage.setItem('ecinfo_tickets',JSON.stringify(tickets));
    },{sr,cp,dispatch});

    await go(mobile,'home');await role(mobile,'MASTER','周師傅');await kpi(mobile);
    assert.deepEqual(await mobile.locator('.home-quick button').allTextContents(),['車資報銷','草稿單據','材料記錄']);
    for(const route of ['transport','reports','materials']){
      await mobile.locator('[data-home-preview='+route+']').click();
      await mod(mobile).getByRole('link',{name:'查看全部'}).waitFor();
      assert.equal(await currentPath(mobile),'#/home');
      await mod(mobile).getByRole('button',{name:'關閉彈框'}).click();
    }
    await mobile.locator('nav a[href="#/me"]').click();
    await mobile.getByRole('link',{name:'車資報銷',exact:true}).click();
    await mobile.locator('.transport-totals').waitFor();
    const initialCount=await mobile.locator('.transport-card').count();
    assert.equal(await mobile.locator(`.transport-card[href$="/${sr}"]`).count(),1);
    assert.equal(await mobile.locator(`.transport-card[href$="/${cp}"]`).count(),0);
    assert.match(await mobile.locator('.transport-totals').innerText(),/本月已提交 HKD 0.00/);
    const checkSingle=async(id)=>{
      await go(mobile,'transport');
      await mobile.locator('.transport-totals').waitFor();
      const urls=await mobile.locator('.transport-card').evaluateAll(nodes=>nodes.map(node=>node.getAttribute('href')));
      assert.equal(new Set(urls).size,urls.length);
      assert.equal(await mobile.locator(`.transport-card[href$="/${id}"]`).count(),1);
    };
    await go(mobile,'tasks/'+sr);
    await button(mobile,'記錄到場').click();await checkDialog(mobile);
    const detailUrl=await currentPath(mobile);
    await mobile.evaluate(()=>{window.sheetIdentity=document.querySelector('.bottom-sheet');});
    const fill=()=>mod(mobile).getByRole('link',{name:'填寫 SR 現場記錄',exact:true}).click();
    await fill();await mod(mobile).locator('#reportForm').waitFor();
    assert.equal(await currentPath(mobile),detailUrl);
    assert(await mobile.evaluate(()=>document.querySelector('.bottom-sheet')===window.sheetIdentity));
    await mod(mobile).getByRole('button',{name:'返回詳情',exact:true}).click();
    await mod(mobile).locator('.detail-heading').waitFor();assert.equal(await currentPath(mobile),detailUrl);
    await fill();await button(mobile,'試用示例 SR 識別').click();
    assert.equal(await mobile.locator('[name=serviceReportNo]').inputValue(),'310889');
    assert.equal(await mobile.locator('[name=srSystems]:checked').count(),2);
    assert(await mobile.locator('[name=srObjectives][value="Routine Check"]').isChecked());
    assert.match(await mobile.locator('[name=completedWork]').inputValue(),/門禁例行檢查/);
    assert.match(await mobile.locator('[name=faultResult]').inputValue(),/設備運作正常/);
    await mobile.locator('#srOcrImage').setInputFiles(path.join(assets,'signed.png'));
    await mod(mobile).locator('[data-ocr-result]').waitFor();
    const nativePdf=Buffer.from('%PDF-1.4\n1 0 obj <<>> endobj\n%%EOF\n');
    await mobile.locator('#srOcrImage').setInputFiles({name:'sr-test.pdf',mimeType:'application/pdf',buffer:nativePdf});
    await step(mobile,1);
    await mobile.locator('[data-kind="SR正本"] a[download="sr-test.pdf"]').waitFor();
    await step(mobile,0);
    await mobile.locator('#srOcrImage').setInputFiles(path.join(assets,'signed.png'));
    await step(mobile,1);
    await mobile.locator('[data-kind="SR正本"] img').waitFor();
    await button(mobile,'加入示例照片').click();
    await step(mobile,0);
    await mobile.locator('[name=serviceReportNo]').fill('310891');
    assert.deepEqual(await mobile.locator('[name=srSystems]').evaluateAll(nodes=>nodes.map(input=>input.value)),['Access Control','CCTV','Alarm','SMATV','IT','Car Park','Doorphone','Others']);
    for(const [name,field] of [['srSystems','srSystemOther'],['srObjectives','srObjectiveOther']]){
      assert(!(await mobile.locator('[name='+field+']').isVisible()));
      await chip(mobile,name,'Others').click();
      await mobile.locator('[name='+field+']').fill(field==='srSystemOther'?'訪客對講':'追加巡查');
      await chip(mobile,name,'Others').click();
      assert(!(await mobile.locator('[name='+field+']').isVisible()));
      await chip(mobile,name,'Others').click();
    }
    await mobile.locator('[name=completedWork]').fill('人工核對後確認測試完成');
    await mobile.locator('[data-dictate=completedWork]').click();
    await mobile.locator('[data-dictate=faultResult]').click();
    assert.match(await mobile.locator('[name=completedWork]').inputValue(),/人工核對後確認測試完成\n已檢查設備/);
    assert.match(await mobile.locator('[name=faultResult]').inputValue(),/下次巡檢時/);
    await mobile.evaluate(()=>{
      Object.defineProperty(navigator,'webdriver',{configurable:true,value:false});
      window.SpeechRecognition=class {
        start(){
          window.utteranceLang=this.lang;
          queueMicrotask(()=>{this.onresult({results:[[{transcript:'已覆核警報訊號。'}]]});this.onend();});
        }
      };
    });
    await mobile.locator('[data-dictate=faultResult]').click();
    assert.match(await mobile.locator('[name=faultResult]').inputValue(),/已覆核警報訊號/);
    assert.equal(await mobile.evaluate(()=>window.utteranceLang),'zh-HK');
    await mobile.evaluate(()=>{delete navigator.webdriver;delete window.SpeechRecognition;});
    await snap(mobile,'01-sr-recognition');
    await step(mobile,2);
    assert.equal(await mobile.locator('#reportForm [name=transportMode]').count(),0);
    assert.equal(await mobile.locator('#reportForm [name=customerSatisfaction]').count(),4);
    await chip(mobile,'customerSatisfaction','非常滿意').click();
    await choose(mobile,'needQuote','no');
    await mobile.locator('[name=signedBy]').fill('現場簽認人');await sign(mobile);
    await button(mobile,'提交 SR').click();
    const success=mod(mobile).locator('[data-report-success]');
    await success.waitFor();
    assert.equal(await currentPath(mobile),detailUrl);
    assert(await mobile.evaluate(()=>document.querySelector('.bottom-sheet')===window.sheetIdentity));
    assert.equal(await mod(mobile).locator('#sheet-title').textContent(),'提交成功');
    assert.match(await success.innerText(),/✓.*WO-QA-PARITY-SR.*SR-310891.*車資報銷/s);
    await snap(mobile,'02-report-success');
    const saved=await pcRow(pc,sr);
    assert.equal(saved.status,'已完成');assert.equal(saved.customerSatisfaction,'非常滿意');
    assert.equal(saved.srSystemOther,'訪客對講');assert.equal(saved.srObjectiveOther,'追加巡查');
    assert.deepEqual(saved.srSystems,['Access Control','CCTV','Others']);
    assert((await localRow(mobile,sr)).report.photos.some(p=>p.kind==='SR正本'));
    pass('同一底部彈框／同一 hash 進出 SR 表單並顯示提交成功；示例、圖檔及 PDF 模擬識別、人工修改、語音後備、8 芯片與兩個 Others、滿意度與 PC 回寫均通過');

    await mod(mobile).getByRole('link',{name:'填報本次車資'}).click();
    await mod(mobile).locator('#transportForm').waitFor();
    assert.equal(await currentPath(mobile),'#/transport/'+sr);
    await choose(mobile,'transportMode','公共交通');
    assert(!(await button(mobile,'上傳收據').isVisible()));
    await choose(mobile,'transportMode','Taxi');
    assert(await button(mobile,'上傳收據').isVisible());
    await mobile.locator('[name=transportFee]').fill('86.50');
    await button(mobile,'提交報銷').click();
    assert.match(await mod(mobile).locator('[data-transport-error]').innerText(),/必須附上收據/);
    await button(mobile,'加入示例收據').click();
    await mod(mobile).getByAltText('的士收據').evaluate(image=>image.decode());
    await snap(mobile,'03-transport-form');
    const chooser=mobile.waitForEvent('filechooser');
    await button(mobile,'上傳收據').click();
    await (await chooser).setFiles(path.join(assets,'taxi-receipt.png'));
    await mod(mobile).getByText('taxi-receipt.png',{exact:true}).waitFor();
    await button(mobile,'提交報銷').click();
    await mod(mobile).getByText('86.50',{exact:true}).waitFor();
    assert.match(await mod(mobile).innerText(),/已提交/);
    const reimbursed=await pcRow(pc,sr);
    assert.equal(reimbursed.transportFee,86.5);assert.equal(reimbursed.transportMode,'Taxi');
    assert.equal(reimbursed.transportReceipt.name,'taxi-receipt.png');
    assert.equal(reimbursed.completedAt,saved.completedAt);
    await mod(mobile).getByRole('button',{name:'關閉彈框'}).click();
    await mobile.locator('[data-mobile-status="已提交"]').click();
    assert.equal(await mobile.locator('.transport-card').count(),1);
    assert.match(await mobile.locator('.transport-totals').innerText(),/86.50/);
    await mobile.locator('[data-mobile-status="待填報"]').click();
    assert.equal(await mobile.locator('.transport-card').count(),initialCount-1);
    await mobile.locator('[data-mobile-status="全部"]').click();
    await checkSingle(sr);
    pass('車資自動按工單一筆，的士缺收據攔截、示例及實際上傳、三狀態數字、本月 HKD 86.50、PC 金額／方式／收據與重開後保留均通過');

    await go(mobile,'tasks/'+sr);
    await button(mobile,'編輯報告').click();
    await mod(mobile).locator('#reportForm').waitFor();
    assert.equal(await mobile.locator('[name=serviceReportNo]').inputValue(),'310891');
    assert.match(await mobile.locator('[name=completedWork]').inputValue(),/人工核對/);
    await mobile.locator('[name=completedWork]').fill('修正後的服務紀錄和測試結果');
    await step(mobile,1);
    await mod(mobile).locator('[data-kind=After] [data-remove-photo]').first().click();
    await mod(mobile).locator('[data-kind=After] input[type=file]').first().setInputFiles(path.join(assets,'after.png'));
    await mod(mobile).locator('[data-kind=After] img').waitFor();
    await step(mobile,2);
    await chip(mobile,'customerSatisfaction','一般').click();
    await button(mobile,'儲存報告').click();
    await mod(mobile).getByText('報告已更新',{exact:true}).first().waitFor();
    await button(mobile,'返回任務').click();
    const updated=await pcRow(pc,sr);
    assert.equal(updated.status,'已完成');assert.equal(updated.completedAt,saved.completedAt);
    assert.equal(updated.transportFee,86.5);assert.equal(updated.customerSatisfaction,'一般');
    assert.match(await mod(mobile).locator('.report-summary').innerText(),/修正後的服務紀錄.*一般.*的士/s);
    pass('已完工 D7 原彈框預填並修正報告、照片與滿意度，保留完工狀態、原時間及已提交車資');

    await go(mobile,'tasks/'+cp);
    await button(mobile,'確認接單').click();await checkDialog(mobile);
    await checkSingle(cp);
    await go(mobile,'tasks/'+cp);await button(mobile,'記錄到場').click();await checkDialog(mobile);
    await mod(mobile).getByRole('link',{name:'填寫 CP 現場記錄'}).click();
    assert.equal(await currentPath(mobile),'#/tasks/'+cp);
    await mobile.locator('[name=cpNo]').fill('CP-QA-PARITY');
    await chip(mobile,'srSystems','CCTV').click();
    await chip(mobile,'srObjectives','Fault Report').click();
    await mobile.locator('[name=completedWork]').fill('完成機件更換');
    await mobile.locator('[name=faultResult]').fill('無');
    await step(mobile,1);
    await button(mobile,'實體完工紙').click();
    await button(mobile,'加入示例照片').click();
    await step(mobile,2);await choose(mobile,'needQuote','no');
    await button(mobile,'提交 CP').click();
    await success.filter({hasText:'CP-QA-PARITY'}).waitFor();
    await button(mobile,'返回任務').click();
    assert.match(await mod(mobile).locator('.report-summary').innerText(),/CP-QA-PARITY/);
    await go(mobile,'edit/'+cp);
    await mobile.locator('main #reportForm').waitFor();
    assert.equal(await mobile.locator('[name=cpNo]').inputValue(),'CP-QA-PARITY');
    pass('CP 接單立即帶出唯一車資、到場後在同一彈框完成及查看確認；既有 #/edit 直開仍可使用');

    await go(mobile,'home');await role(mobile,'TL','李組長');await kpi(mobile);
    await go(mobile,'dispatch/'+dispatch);
    const roster=mod(mobile).locator('[data-assignment]');
    await roster.locator('.assignment-card').first().waitFor();
    assert.match(await roster.locator('.assignment-card').first().innerText(),/今日 \d+ 單/);
    const search=roster.locator('[data-assignment-search]');
    await search.fill('周師傅');
    assert.equal(await roster.locator('.assignment-card:visible').count(),1);
    await search.fill('2區');
    assert((await roster.locator('.assignment-card:visible').count())>0);
    await search.fill('');
    await roster.getByRole('button',{name:'可接單',exact:true}).click();
    assert.equal(await roster.locator('.assignment-card[data-master-status=忙碌]:visible').count(),0);
    await roster.getByRole('button',{name:'忙碌',exact:true}).click();
    assert.equal(await roster.locator('.assignment-card[data-master-status=可接單]:visible').count(),0);
    await roster.getByRole('button',{name:'全部',exact:true}).click();
    await roster.locator('[data-assignment-choice="周師傅"]').click();
    assert.equal(await roster.locator('[data-assignment-choice="周師傅"]').getAttribute('aria-pressed'),'true');
    await roster.locator('[data-assignment-time]').fill('2026-12-03T09:45');
    await roster.locator('[data-assignment-note]').fill('先到大堂登記及取匙');
    await snap(mobile,'04-assignment');
    await roster.getByRole('button',{name:'確認派工',exact:true}).click();await checkDialog(mobile);
    await roster.waitFor({state:'hidden'});
    const assigned=await pcRow(pc,dispatch);
    assert.equal(assigned.master,'周師傅');assert.equal(assigned.dispatchNote,'先到大堂登記及取匙');
    assert.equal(assigned.plannedTime,'09:45');assert.equal(assigned.status,'待確認');
    pass('主管卡片按區域／姓名搜尋及可接單／忙碌篩選，選中高亮，師傅、日期時間、派工備註及狀態回寫 PC');

    await go(mobile,'home');await role(mobile,'CR','何關係');await kpi(mobile);
    await go(mobile,'reports/'+sr);
    await button(mobile,'列印預覽').click();
    const preview=mod(mobile).locator('[data-print-report]');
    assert.match(await preview.innerText(),/ECInfo.*服務紀錄.*SR-310891.*工單編號.*合約編號.*客戶滿意度.*一般.*簽認.*修正後的服務紀錄/s);
    assert(await preview.getByAltText('施工前',{exact:true}).count());
    assert(await preview.getByAltText('施工後',{exact:true}).count());
    assert(await preview.getByAltText('客戶手寫簽名',{exact:true}).count());
    await snap(mobile,'05-print-preview');
    await mod(mobile).getByRole('button',{name:'返回詳情'}).click();
    await button(mobile,'發送客戶（Email / WhatsApp）').waitFor();
    assert.equal(await currentPath(mobile),'#/reports/'+sr);
    await go(mobile,'reports/'+cp);
    await button(mobile,'列印預覽').click();
    assert.match(await preview.innerText(),/工程完工報告.*CP-QA-PARITY.*完成機件更換/s);
    await mod(mobile).getByRole('button',{name:'返回詳情'}).click();
    pass('CR SR／CP 列印預覽含抬頭、合約、內容、滿意度、前後相與簽認，返回同一單據及保留發送入口');
    assert.deepEqual(errors,[]);
    pass('手機升級全部專項 pageerror = 0，console.error = 0');
  }finally{await browser.close();}
})().catch(error=>{console.error('CAPTURED ERRORS',errors);console.error(error);process.exitCode=1;});
