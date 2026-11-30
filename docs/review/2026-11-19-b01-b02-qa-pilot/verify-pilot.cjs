const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require(process.env.EC_PW);

const root = path.resolve('prototype');
const origin = 'http://ec-qa-pilot.invalid';
const shotDir = process.env.EC_QA_SHOTS;
const quoteId = 'QT-20261119-901';
const fixtureCall = 'WO-20260615-001';
const mockPath = '/api/warehouse-tong/material-requests';
const cases = [];

async function login(page, role, name) {
  await page.locator(`[data-login-role="${role}"]`).click();
  const people = page.locator(`[data-login-userrole="${role}"]`);
  await (name ? people.filter({hasText:name}).first() : people.first()).click();
  return page.evaluate(() => currentRole().name);
}

async function nav(page, key) {
  await page.locator(`.nav-item[data-page="${key}"]:visible`).first().click();
}

async function snap(locator, name) {
  if (!shotDir) return;
  fs.mkdirSync(shotDir, {recursive:true});
  await locator.screenshot({path:path.join(shotDir, `${name}.png`), animations:'disabled'});
}

async function callForm(page) {
  await nav(page, 'workorder');
  await page.locator('[data-wo-create]:visible').first().click();
  return page.locator('#workOrderForm');
}

async function seedQuote(page, good = false) {
  return page.evaluate(({quoteId, fixtureCall, good}) => {
    const team = users.filter(user => user.role === 'QUO' && isEnabled(user.status));
    const owner = team.at(-1).name;
    const ticket = tickets.find(t => t.id === fixtureCall);
    const old = {name:'QA 門禁讀卡器',qty:2,unit:'件',unitPrice:100,amount:200,itemType:'物料'};
    const next = {...old,qty:9,amount:900};
    quotations.unshift({id:quoteId, status:'已發出', category:'P', sourceType:'CALL', ticketId:ticket.id,
      sourceTicketId:ticket.id, customerId:ticket.customerId, customerName:ticket.customer, title:'QA 首批樣例',
      owner, contact:ticket.contact, phone:ticket.phone, address:ticket.address, createdAt:'2026-11-19',
      revision:good ? 0 : 1, items:[good ? old : next], totalAmount:good ? 200 : 900,
      revisions:good ? [] : [{rev:0,items:[old],totalAmount:200}], history:[]});
    return {owner, other:team[0].name, ticketId:ticket.id, customerId:ticket.customerId};
  }, {quoteId, fixtureCall, good});
}

async function quoteDetails(page) {
  await nav(page, 'quotations');
  await page.locator('[data-qm-keyword]').fill(quoteId);
  await page.locator(`[data-view-quotation="${quoteId}"]:visible`).first().click();
}

async function wonForm(page) {
  await quoteDetails(page);
  await page.locator(`[data-mark-won="${quoteId}"]:visible`).first().click();
  return page.locator(`[data-rem-won-form="${quoteId}"]`);
}

async function formSubmit(form, screenshotName) {
  await form.locator('[name=acceptanceNote]').fill('QA 隔離樣例：客戶已接受 R0，物料 2 件。');
  await form.locator('[name=customerConfirmationFile]').setInputFiles({
    name:'QA-R0-acceptance.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4 QA Test Fixture')
  });
  if (screenshotName) await snap(form.locator('..'), screenshotName);
  await form.getByRole('button',{name:'確認中單',exact:true}).click();
}

async function getQuoteState(page) {
  return page.evaluate(id => {
    const q = quotations.find(row => row.id === id);
    const mrs = ecRemediation.materialRequests.filter(m => m.quotationId === id);
    const acceptedHistory = q.revisions?.find(rev => rev.rev === 0);
    return { actor:currentRole().name, owner:q.owner, acceptedBy:q.acceptedByQuotationTeam,
      status:q.status, acceptedRevision:q.acceptedRevision, acceptedQuantity:q.acceptedItems?.[0]?.qty,
      historyR0Quantity:acceptedHistory?.items?.[0]?.qty, mrCount:mrs.length,
      mr:mrs.map(m=>({id:m.id,spId:m.spId,ticketId:m.ticketId,status:m.status,revision:m.acceptedRevision,
        quantity:m.lines[0]?.qty,syncStatus:m.warehouseSync?.status,receipt:m.warehouseSync?.externalRecordId,
        idempotencyKey:m.warehouseSync?.idempotencyKey})),
      successfulLogs:ecRemediation.warehouseSyncLogs.filter(log => log.quotationId === id && log.status === '已同步').length};
  }, quoteId);
}

async function syncIs(page, status) {
  await page.waitForFunction(({quoteId,status})=>ecRemediation.materialRequests.some(m=>m.quotationId===quoteId && m.warehouseSync?.status===status), {quoteId,status});
}

async function test(browser, ids, work, {failFirst = false} = {}) {
  const context = await browser.newContext({viewport:{width:1440,height:920}, timezoneId:'Asia/Hong_Kong'});
  const page = await context.newPage();
  page.setDefaultTimeout(4500);
  const puts = [];
  const blockedNetwork = [];
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await context.route('**/*', route => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.origin === origin && url.pathname === mockPath && req.method() === 'POST') {
      const body = req.postDataJSON();
      const fail = failFirst && puts.length === 0;
      puts.push({result:fail ? 503 : 200, idempotencyKey:body.idempotencyKey, quotationId:body.quotationId,
        revision:body.quotationRevision, quantity:body.materials?.[0]?.quantity});
      return route.fulfill({ status:fail ? 503 : 200, json:fail ? {message:'QA MOCK 503'} : {
        mock:true,success:true,formInstId:'MOCK-20261119-901',mrId:'MR-MOCK-20261119-901',
        status:'申請已完成（演示）',verifiedMaterialCount:body.materials?.length,workbenchUrl:'#qa-mock'
      }});
    }
    if (url.origin === origin && req.method() === 'GET') {
      if (url.pathname === '/api/warehouse-tong/products') return route.fulfill({json:{success:true,mock:true,products:[]}});
      const file = path.resolve(root, `.${url.pathname === '/' ? '/index.html' : url.pathname}`);
      if (file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()) return route.fulfill({path:file});
      return route.fulfill({status:404,body:''});
    }
    blockedNetwork.push({origin:url.origin,method:req.method()});
    return route.abort();
  });
  try {
    await page.goto(origin);
    const results = await work(page,puts);
    for (const result of results) cases.push({...result, browserErrors:errors, blockedNetwork});
  } catch (error) {
    for (const id of ids) cases.push({id,status:'BLOCKED',reason:'Pilot execution interrupted; see runner error and failed step.', runnerError:String(error), browserErrors:errors,blockedNetwork});
  } finally { await context.close(); }
}

(async () => {
  const browser = await chromium.launch({executablePath:process.env.EC_CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
  try {
    await test(browser,['PAGE-003_TC-014'],async page=>{
      const actor = await login(page,'CS');
      const f = await callForm(page);
      await f.locator('[name=customerId]').selectOption('CUST-0001',{force:true});
      await f.locator('[name=handlingMethod]').selectOption('分派主管',{force:true});
      await f.locator('[name=tl]').selectOption({index:1},{force:true});
      await f.locator('[name=desc]').fill('QA valid control');
      const validControl = await f.evaluate(el=>el.checkValidity());
      assert(validControl,'other CALL requirements must be valid');
      const before = await page.evaluate(()=>[tickets.length,callLogs.length]);
      await f.locator('[name=desc]').fill('   ');
      await f.locator('[data-wo-save]').click();
      const errorVisible = await f.locator('#callDescriptionError').isVisible();
      const focused = await f.locator('[name=desc]').evaluate(el=>el===document.activeElement);
      await page.locator('button.qf-close[data-wo-modal-close]:visible').click();
      const after = await page.evaluate(()=>[tickets.length,callLogs.length]);
      return [{id:'PAGE-003_TC-014',status:errorVisible && focused && String(before)===String(after)?'PASS':'FAIL',actor,validControl,errorVisible,focused,before,after}];
    });
    await test(browser,['PAGE-004_TC-008'],async page=>{
      const actor = await login(page,'CS');
      const f = await callForm(page);
      const read = () => f.evaluate(el=>({customer:el.elements.customerId.value,address:el.elements.address.value,addressRegion:el.elements.addressRegion.value,orgArea:el.elements.area.value}));
      await f.locator('[name=customerId]').selectOption('CUST-0001',{force:true});
      const first = await read();
      await f.locator('[name=customerId]').selectOption('CUST-0002',{force:true});
      const second = await read();
      await f.locator('[name=address]').fill('QA-NO-ADDRESS-20261119');
      const noMatch = await f.locator('#workOrderAddressOptions').innerText();
      await f.locator('[name=customerId]').selectOption('CUST-0001',{force:true});
      await f.locator('[name=customerId]').selectOption('CUST-0002',{force:true});
      await f.locator('[name=handlingMethod]').selectOption('分派主管',{force:true});
      await f.locator('[name=tl]').selectOption({index:1},{force:true});
      await f.locator('[name=desc]').fill('QA-PILOT-004');
      assert(await f.evaluate(el=>el.checkValidity()));
      await f.locator('[data-wo-save]').click();
      await f.waitFor({state:'hidden'});
      await page.reload();
      const persisted = await page.evaluate(()=>{
        const ticket = tickets.find(t=>t.desc==='QA-PILOT-004');
        return ticket && {id:ticket.id,customerId:ticket.customerId,address:ticket.address,area:ticket.area};
      });
      const pass = first.addressRegion==='港島' && first.address==='中環德輔道中88號' && second.addressRegion==='九龍' &&
        second.address==='尖沙咀彌敦道123號' && /無|手動|輸入/.test(noMatch) && persisted?.customerId==='CUST-0002' && persisted.address===second.address;
      return [{id:'PAGE-004_TC-008',status:pass?'PASS':'FAIL',actor,first,second,noMatch,persisted}];
    });
    for (const roleCase of ['PAGE-007_TC-017','PAGE-007_TC-018']) {
      await test(browser,[roleCase],async (page,puts)=>{
        const fixture = await seedQuote(page);
        const actor = await login(page,'QUO',roleCase==='PAGE-007_TC-017'?fixture.owner:fixture.other);
        const f = await wonForm(page);
        const visibleVersion = await f.locator('.rem-note strong').first().innerText();
        const versionSelectors = await f.locator('select').evaluateAll(els=>els.map(el=>el.dataset.finalItemType===undefined?el.name:'material-type'));
        await formSubmit(f, roleCase);
        const now = await getQuoteState(page);
        if (now.mrCount) await syncIs(page,'已同步');
        const state = await getQuoteState(page);
        const pass = roleCase==='PAGE-007_TC-017'
          ? state.acceptedRevision===0 && state.acceptedQuantity===2 && state.mr[0]?.quantity===2
          : state.status!=='已中單' && state.mrCount===0;
        return [{id:roleCase,status:pass?'PASS':'FAIL',actor,fixture,visibleVersion,versionSelectors,state,mockRequests:puts}];
      });
    }
    await test(browser,['PAGE-009_TC-005','PAGE-009_TC-008','PAGE-009_TC-009'],async(page,puts)=>{
      const fixture = await seedQuote(page,true);
      await login(page,'QUO',fixture.owner);
      await formSubmit(await wonForm(page));
      await syncIs(page,'同步失敗');
      const failed = await getQuoteState(page);
      await quoteDetails(page);
      await page.locator(`[data-rem-resync="${failed.mr[0].id}"]:visible`).click();
      await syncIs(page,'已同步');
      const retried = await getQuoteState(page);
      await quoteDetails(page);
      await page.locator(`[data-rem-resync="${retried.mr[0].id}"]:visible`).click();
      await syncIs(page,'已同步');
      const repeated = await getQuoteState(page);
      const sameKey = new Set(puts.map(x=>x.idempotencyKey)).size===1 && puts.length===3;
      const onlyOne = [failed,retried,repeated].every(x=>x.mrCount===1 && x.mr[0]?.id===failed.mr[0].id);
      const retryPass = sameKey && onlyOne && repeated.successfulLogs===1 && repeated.mr[0]?.status==='待備貨';
      const retryCase = {id:'PAGE-009_TC-009',status:retryPass?'BLOCKED':'FAIL',failed,retried,repeated,mockRequests:puts,
        partial:'503, manual retry, repeated sync with same key, one MR, material not released',
        missing:'No asynchronous callback entry for out-of-order replay in this Mock or prototype.'};
      const poIds = ['PO-QA-FIRST','PO-QA-SECOND'];
      await page.evaluate(({spId,quoteId,poIds})=>{
        for (const id of poIds) purchaseOrders.unshift({id,spId,quotationId:quoteId,status:'已下單',supplierName:'QA 供應商',items:[{name:'QA 門禁讀卡器',qty:1,unit:'件',unitPrice:100,amount:100}],totalAmount:100});
        saveDataToLocalStorage();
      },{spId:repeated.mr[0].spId,quoteId,poIds});
      const returnCases = [retryCase];
      try {
        const purchasePage = page;
        const closeQuote = purchasePage.locator('[data-qm-close]:visible').first();
        if (await closeQuote.count()) await closeQuote.click();
        await purchasePage.locator('#userMenuBtn').click();
        await purchasePage.locator('[data-user-action="switchRole"]').click();
        await purchasePage.locator('[data-rsp-role="PUR"]').click();
        await purchasePage.locator('[data-rsp-userrole="PUR"]').first().click();
        const actor = await purchasePage.evaluate(()=>currentRole().name);
        await nav(purchasePage,'procurement');
        const spId = repeated.mr[0].spId;
        await purchasePage.locator(`[data-sp-view="${spId}"]:visible`).first().click();
        const drawer = purchasePage.getByLabel('備貨單詳情');
        const linkedPO = await drawer.locator('[data-sp-view-po]:visible').evaluateAll(els=>els.map(el=>el.dataset.spViewPo));
        await drawer.locator(`[data-jump-quotation="${quoteId}"]:visible`).click();
        const dialog = purchasePage.getByRole('dialog',{name:'關聯報價詳情'});
        const cells = await dialog.locator('tbody tr').first().locator('td').allTextContents();
        const hasEdits = await dialog.locator('input,select,textarea,[contenteditable=true]').count();
        await snap(dialog,'PAGE-009_TC-005');
        await dialog.locator('footer button[data-sp-quotation-close]').click();
        const back = await drawer.locator(`[data-jump-quotation="${quoteId}"]:visible`).isVisible();
        returnCases.push({id:'PAGE-009_TC-005',status:cells[0]==='QA 門禁讀卡器'&&cells[2]==='2'&&hasEdits===0&&back?'PASS':'FAIL',actor,quoteId,spId,cells,hasEdits,back});
        returnCases.push({id:'PAGE-009_TC-008',status:onlyOne&&sameKey&&poIds.every(x=>linkedPO.includes(x))?'BLOCKED':'FAIL',actor,spId,linkedPO,
          partial:'One retained MR across retries, two fixture POs visible on its stock preparation document.',missing:'POs were inserted as local fixtures. Mock MR response has no procurement PO receipt ingestion.'});
      } catch (error) {
        returnCases.push(...['PAGE-009_TC-005','PAGE-009_TC-008'].map(id=>({id,status:'BLOCKED',runnerError:String(error),partial:retryCase.partial})));
      }
      return returnCases;
    },{failFirst:true});
    await test(browser,['PAGE-010_TC-001'],async page=>{
      const actor = await login(page,'FIN');
      await nav(page,'finance');
      await page.locator('[data-fin-tab="payments"]').click();
      await page.locator('[data-fin-tab="pending"]').click();
      const pending = page.locator('[data-fin-tab="pending"]');
      const active = (await pending.getAttribute('class')).includes('active');
      const rowCount = await page.locator('[data-fin-pending-detail]:visible').count();
      const actions = await page.locator('[data-fin-batch-invoice]:visible').count();
      return [{id:'PAGE-010_TC-001',status:active&&rowCount>0&&actions>0?'PASS':'FAIL',actor,label:await pending.innerText(),active,rowCount,actions}];
    });
    console.log(JSON.stringify({baseline:process.env.EC_QA_BASELINE,origin,engine:browser.version(),cases},null,2));
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
