/* Integrated warehouse candidate. Only the isolated browser ledger owns stock movements. */
(() => {
  const key = 'ecinfo_integrated_warehouse_v1';
  const read = (name,fallback) => {
    try { return JSON.parse(localStorage.getItem(name)) ?? fallback; } catch { return fallback; }
  };
  const categories = ['門禁設備','閉路電視','網絡設備','安裝耗材'];
  const types = {M:'M 保養',P:'P 工程',I:'I 內部自用'};
  const sources = ['無報價','保固換料','倉管自主新增'];
  const dateFormat = new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Hong_Kong',dateStyle:'short'});
  const date = () => dateFormat.format(new Date());
  const time = () => new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Hong_Kong',dateStyle:'short',timeStyle:'medium',hourCycle:'h23'}).format(new Date());
  const rounded = n => Math.round(n * 1000) / 1000;
  const currency = n => Math.round(n * 100) / 100;
  const total = values => rounded(values.reduce((sum,n)=>sum+n,0));
  const fail = message => { throw Error(message); };
  const text = (value,max=200) => String(value ?? '').trim().slice(0,max);
  const token = value => text(value,48).toUpperCase();
  const amount = (value, label, {positive=false,places=3,optional=false}={}) => {
    const raw = text(value,30);
    if (optional && !raw) return 0;
    const n = Number(raw);
    if (!new RegExp('^\\d+(?:\\.\\d{1,'+places+'})?$').test(raw) || !Number.isFinite(n) || n>999999999 || (positive && !n)) {
      fail(label+'須填寫有效數值'+(positive?'，並大於零':''));
    }
    return n;
  };
  const makeId = (db,prefix) => {
    db.sequence++;
    return prefix+'-'+date().replaceAll('-','')+'-'+String(db.sequence).padStart(3,'0');
  };
  const seed = () => {
    const rows = [
      ['EC-AC-018','門禁讀卡器','門禁設備','13.56 MHz','EC Access','件',9,4,135,280],
      ['EC-AC-024','電磁門鎖','門禁設備','280 kg／12 V','SecureLock','套',2,4,210,380],
      ['EC-CCTV-008','半球網絡攝影機','閉路電視','4 MP／PoE','Vision','件',16,5,420,790],
      ['EC-CCTV-015','網絡錄影機','閉路電視','8 通道','Vision','部',3,3,840,1380],
      ['EC-IT-012','PoE 網絡交換器','網絡設備','8 連接埠','NetLink','部',6,2,310,545],
      ['EC-IT-020','網絡線','安裝耗材','Cat 6／灰色','NetLink','米',74,30,3.8,8],
      ['EC-MT-009','防水接線盒','安裝耗材','100 × 100 mm','FieldBox','件',26,8,12.5,28],
      ['EC-MT-014','電源轉接器','安裝耗材','12 V／3 A','EC Access','件',5,8,47,92]
    ];
    const items=rows.map(([code,name,ecType,spec,brand,unit,opening,safety,costPrice,salesPrice],i)=>({code,name,ecType,spec,brand,unit,opening,safety,costPrice,salesPrice,origin:['中國','中國','台灣','日本','台灣','中國','中國','台灣'][i],productNo:'PRD-'+String(i+1).padStart(4,'0')}));
    const prices=items.flatMap((p,i)=>[{id:'VP-'+(i+1),supplierCode:'SUP-001',supplierName:'九龍弱電器材',productCode:p.code,purchasePrice:p.costPrice},
      ...((i<4||[4,7].includes(i))?[{id:'VP-ALT-'+i,supplierCode:'SUP-002',supplierName:'港島工程配件',productCode:p.code,purchasePrice:currency(p.costPrice*1.05)}]:[])]);
    const manual = [];
    const alloc = {};
    const moves = [];
    const orders = [];
    const receipts = [];
    const seedMr = (id,category,projectDesc,ticketId,lines,extra={}) => {
      const t = ticketId && work(ticketId);
      const mr = {id,category,projectDesc,ticketId,site:t?.address || '九龍倉庫',customerName:t?.customer || 'EC InfoTech',
        source:category==='I'?'倉管自主新增':'無報價',applicant:'林倉管',createdAt:id.includes('20261129')?'2026-11-29 09:00:00':'2026-12-01 09:00:00',
        lines:lines.map(([code,qty,name],i) => ({id:String(i+1),code,qty,name:name || items.find(p=>p.code===code).name})),...extra};
      manual.push(mr);
      return mr;
    };
    const record = (mr,line,ref,type,at,delta=0,lock=0,party='',remark='') => {
      moves.unshift({id:'TX-DEMO-'+String(moves.length+1).padStart(3,'0'),ref,type,code:line.code,delta,lock,
        mrId:mr.id,ticketId:mr.ticketId,lineId:line.id,actor:'林倉管',at,party,remark});
    };
    const assign = (mr,mode,confirmedAt,lastRef,remark,lines) => {
      alloc[mr.id]={mode,confirmedAt,lastRef,remark,confirmedBy:'林倉管',lines:Object.fromEntries(lines.map(([line,reserved,released,issued=0,returned=0]) =>
        [line.id,{code:line.code,reserved,released,issued,returned}]))};
    };
    const closed=seedMr('MR-20261129-005','I','倉庫測試台佈線','',[['EC-IT-020',20]],{completedAt:'2026-11-29 11:30:00'});
    const [cable]=closed.lines;
    record(closed,cable,'KIT-20261129-001','鎖庫備料','2026-11-29 10:00:00',0,20);
    record(closed,cable,'KIT-20261129-002','全部備齊','2026-11-29 10:30:00');
    record(closed,cable,'OUT-20261129-001','領料出庫',closed.completedAt,-20,-20,'黃師傅');
    record(closed,cable,'RET-20261129-001','餘料退庫','2026-11-29 16:00:00',4,0,'黃師傅','測試台佈線後退回餘料');
    assign(closed,'full','2026-11-29 10:30:00','KIT-20261129-002','倉庫測試台佈線',[[cable,0,20,20,4]]);
    seedMr('MR-20261201-001','P','大堂攝影機更換','WO-20260615-001',
      [['EC-CCTV-008',3],['',2,'4MP 紅外防水半球（客戶指定）']]);
    seedMr('MR-20261201-002','M','維修備用電源與網絡線','',[['EC-MT-014',10],['EC-IT-020',20]]);
    const stage=seedMr('MR-20261201-003','P','首階段 CCTV 錄影及網絡設備','WO-20260615-004',
      [['EC-CCTV-015',9],['EC-IT-012',9]],{contractAmount:24800});
    const [nvr,switcher]=stage.lines;
    const seedPo = (id,line,supplierCode,qty,received) => {
      const price=prices.find(p=>p.supplierCode===supplierCode&&p.productCode===line.code);
      const product=items.find(p=>p.code===line.code);
      orders.push({id,mrId:stage.id,ticketId:stage.ticketId,supplierCode,supplierName:price.supplierName,orderedBy:'林倉管',
        date:'2026-12-01',expectedDate:'2026-12-04',remark:'分批交貨',
        lines:[{id:'1',mrLineId:line.id,code:line.code,name:product.name,spec:product.spec,unit:product.unit,qty,received,unitPrice:price.purchasePrice,priceId:price.id}]});
    };
    seedPo('PO-20261201-001',nvr,'SUP-001',6,2);
    seedPo('PO-20261201-002',switcher,'SUP-002',3,0);
    receipts.push({id:'GRN-20261201-001',poId:orders[0].id,at:'2026-12-01 11:00:00',actor:'林倉管',lines:[{code:nvr.code,qty:2}]});
    record(stage,nvr,receipts[0].id,'採購入庫',receipts[0].at,2);
    record(stage,nvr,'KIT-20261201-001','鎖庫備料','2026-12-01 11:30:00',0,5);
    record(stage,switcher,'KIT-20261201-001','鎖庫備料','2026-12-01 11:30:00',0,6);
    record(stage,nvr,'KIT-20261201-002','階段備齊','2026-12-01 13:00:00',0,0,'','先更換首批錄影設備');
    assign(stage,'stage','2026-12-01 13:00:00','KIT-20261201-002','先更換首批錄影設備',[[nvr,5,5],[switcher,6,0]]);
    const full=seedMr('MR-20261201-004','M','門禁讀卡器保養換件','WO-20260615-005',[['EC-AC-018',4]]);
    const [reader]=full.lines;
    const latest = [date(),'2026-12-01'].sort().at(-1);
    record(full,reader,'KIT-DEMO-004','鎖庫備料',latest+' 00:00:00',0,4);
    record(full,reader,'KIT-DEMO-005','全部備齊',latest+' 00:00:01');
    assign(full,'full',latest+' 00:00:01','KIT-DEMO-005','全數讀卡器可領用',[[reader,4,4]]);
    moves.sort((a,b)=>b.at.localeCompare(a.at));
    return {sequence:0,items,prices,manual,alloc,orders,moves,receipts};
  };
  const get = () => read(key,null) || structuredClone(initial || seed());
  const listData = (name,fallback) => read('ecinfo_'+name,fallback);
  const work = id => listData('tickets',tickets).find(t=>t.id===id);
  const quote = id => listData('quotations',quotations).find(q=>q.id===id);
  const existingLedger = read(key,null);
  const initial = existingLedger ? null : seed();
  const item = (db,code) => db.items.find(p=>p.code===code);
  const inventory = (db,code) => {
    const onHand=rounded((item(db,code)?.opening || 0)+total(db.moves.filter(row=>row.code===code).map(row=>row.delta)));
    const locked=total(Object.values(db.alloc).flatMap(mr=>Object.values(mr.lines)).filter(line=>line.code===code).map(line=>line.reserved));
    return {onHand,locked,available:rounded(onHand-locked)};
  };
  const allocation = (db,id) => db.alloc[id] || {mode:'',lines:{}};
  const position=(db,id,line)=>allocation(db,id).lines[line.id] || {code:line.code,reserved:0,released:0,issued:0,returned:0};
  const relatedWork = row => {
    const q=quote(row.quotationId);
    return work(q?.generatedTicketId) || work(row.ticketId) || work(q?.ticketId) || work(q?.sourceTicketId) ||
      (q ? tickets.find(t=>t.sourceQuotationId===q.id&&t.status!=='已取消') : null);
  };
  const requestBase = db => [...db.manual,...listData('material_requests',window.ecRemediation?.materialRequests || [])];
  const normalize = (db,mr) => {
    const q=quote(mr.quotationId);
    const t=relatedWork(mr);
    const sp=stockPreparations.find(p=>p.id===mr.spId||p.mrId===mr.id||(mr.quotationId&&p.quotationId===mr.quotationId));
    return {...mr,ticketId:t?.id||mr.ticketId||'',spId:sp?.id||mr.spId||'',site:mr.site||t?.address||mr.customerName||'',
      quoteRef:mr.quoteRef||q?.ourRef||'',
      contractAmount:mr.contractAmount ?? mr.contractTotal ?? (q ? Number(q.acceptedTotalAmount ?? q.totalAmount ?? q.amount ?? 0) : null),
      completedAt:mr.completedAt || db.alloc[mr.id]?.completedAt || db.moves.find(row=>row.mrId===mr.id && row.type==='領料出庫' &&
        (mr.lines||[]).every((line,index)=>(db.alloc[mr.id]?.lines[String(line.id??index+1)]?.issued||0)>=Number(line.qty)))?.at || '',
      category:mr.category||(q?.category==='M'?'M':'P'),
      source:mr.source || (mr.quotationId?'成交報價':'無報價申料'),
      applicant:mr.applicant||mr.createdBy||q?.acceptedByQuotationTeam||q?.owner||'',
      projectDesc:mr.projectDesc||mr.projectName||q?.title||t?.desc||'',
      lines:(mr.lines||[]).map((line,index)=>{
        const id=String(line.id??index+1);
        const sku=allocation(db,mr.id).lines[id]?.code;
        const code=sku || token(line.code||line.materialCode||line.name);
        const product=item(db,code) || (!sku&&db.items.filter(p=>p.name===line.name).length===1?db.items.find(p=>p.name===line.name):null);
        return {...line,id,code:product?.code||'',name:product?.name||line.name||'未配對物料',qty:Number(line.qty)||0,unit:product?.unit||line.unit||'件',
          spec:product?.spec||line.spec||'',brand:product?.brand||line.brand||'',salesRemark:line.salesRemark||line.remark||'',unitPrice:Number(line.unitPrice)||0};
      })};
  };
  function within(row) {
    if (['ADMIN','WAREHOUSE','PUR','BOSS'].includes(state.role)) return true;
    const t=work(row.ticketId);
    if (state.role==='MASTER') return t && (t.master===currentRole().name || Object.values(t.workBranches||{}).some(branch=>branch.master===currentRole().name));
    if (state.role==='CR' && row.sourceTenderId && hasPagePermission(state.role,'procurement'))return true;
    if (['TL','CR'].includes(state.role)) return t && canReadCallRecord(t);
    if (state.role==='QUO') return row.quotationId && [quote(row.quotationId)?.owner,quote(row.quotationId)?.preparedBy].includes(currentRole().name);
    return false;
  }
  const requests = db => requestBase(db).map(row=>normalize(db,row)).filter(within);
  const can = action => ({
    item:['WAREHOUSE','ADMIN'],editItem:['WAREHOUSE','ADMIN'],adjust:['WAREHOUSE','ADMIN'],deletePrice:['WAREHOUSE','PUR','ADMIN'],price:['WAREHOUSE','PUR','ADMIN'],request:['WAREHOUSE','PUR','ADMIN'],
    po:['WAREHOUSE','PUR','ADMIN'],receive:['WAREHOUSE','PUR','ADMIN'],allocate:['WAREHOUSE','ADMIN'],confirm:['WAREHOUSE','ADMIN'],move:['WAREHOUSE','ADMIN'],
    cost:['WAREHOUSE','PUR','ADMIN','BOSS','QUO'],inventory:['WAREHOUSE','PUR','ADMIN','BOSS'],suppliers:['WAREHOUSE','PUR','ADMIN','BOSS'],orders:['WAREHOUSE','PUR','ADMIN','BOSS']
  })[action]?.includes(state.role) || false;
  const openOrders=(db,id,lineId)=>db.orders.filter(po=>po.mrId===id).flatMap(po=>po.lines.filter(line=>line.mrLineId===lineId));
  function pendingPo(db,id) {
    return db.orders.find(po=>po.mrId===id && po.lines.some(line=>line.received<line.qty));
  }
  function issueLock(db,id) {
    const po=pendingPo(db,id);
    if(!po || allocation(db,id).mode==='stage')return '';
    return po.id+' 未齊套，已鎖定領料。請待全單到齊，或拆分施工階段並確認本批備齊放行。';
  }
  function metrics(db,mr) {
    const remainingFree = new Map();
    return mr.lines.map(line=>{
      const p=position(db,mr.id,line);
      const stock=inventory(db,line.code);
      const need=Math.max(0,rounded(line.qty-p.reserved-p.issued));
      const orders=openOrders(db,mr.id,line.id);
      const incoming=total(orders.map(po=>po.qty-po.received));
      if(!remainingFree.has(line.code))remainingFree.set(line.code,stock.available);
      // Existing in-flight orders offset shortage. Allocate available stock across repeated SKUs in row order.
      const cover=Math.min(remainingFree.get(line.code),Math.max(0,rounded(need-incoming)));
      remainingFree.set(line.code,rounded(remainingFree.get(line.code)-cover));
      return {...line,...p,code:line.code,needed:need,available:stock.available,incoming,
        shortage:rounded(Math.max(0,need-incoming-cover)),received:total(orders.map(po=>po.received)),
        actual:currency(orders.reduce((sum,po)=>sum+po.received*po.unitPrice,0))};
    });
  }
  const status = (db,mr) => {
    const a=allocation(db,mr.id), rows=metrics(db,mr);
    if(['已取消','取消','cancelled'].includes(mr.status) || mr.requestStatus==='已取消')return '已取消';
    if(rows.length&&rows.every(line=>line.issued>=line.qty))return '已領料';
    if(a.mode==='full')return '已確認全部備齊';
    if(a.mode==='stage')return '已確認階段備齊';
    if(rows.some(line=>!line.code))return '待配對物料';
    if(rows.some(line=>line.shortage>0))return '有缺料';
    if(rows.some(line=>line.incoming>0))return '待到貨';
    if(rows.some(line=>line.reserved>0))return '備料中';
    return '待備料';
  };
  const inbound = po => po.lines.every(line=>line.received===line.qty)?'已入庫':po.lines.some(line=>line.received>0)?'部分入庫':'待入庫';
  const activeRecord=(db,id)=>{
    const mr=requests(db).find(req=>req.id===id);
    if(!mr)fail('找不到可操作的材料需求單');
    if(status(db,mr)==='已取消')fail('材料需求單已取消');
    return mr;
  };
  function mutable(db,mr,line){
    db.alloc[mr.id] ||= {mode:'',lines:{}};
    return db.alloc[mr.id].lines[line.id] ||= position(db,mr.id,line);
  }
  function movement(db,{ref,type,mr,code,delta=0,lock=0,party='',remark=''}) {
    db.moves.unshift({id:makeId(db,'TX'),ref,type,code,delta,lock,mrId:mr?.id||'',ticketId:mr?.ticketId||'',actor:currentRole().name,at:time(),party,remark});
  }
  function lockAvailable(db,mr) {
    const ref=makeId(db,'KIT');
    let count=0;
    for(const line of mr.lines){
      if(!line.code)continue;
      const p=mutable(db,mr,line);
      const qty=rounded(Math.min(inventory(db,line.code).available,Math.max(0,line.qty-p.reserved-p.issued)));
      if(!qty)continue;
      p.reserved=rounded(p.reserved+qty);count+=qty;
      movement(db,{ref,type:'鎖庫備料',mr,code:line.code,lock:qty});
    }
    return count;
  }
  const itemFields = f => {
    const name=text(f.name), unit=text(f.unit,20), ecType=text(f.ecType);
    if(!name||!unit||!ecType)fail('請填寫貨品名稱、類型及單位');
    return {name,unit,ecType,spec:text(f.spec),brand:text(f.brand),origin:text(f.origin),
      safety:amount(f.safety,'安全庫存',{optional:true}),
      costPrice:amount(f.costPrice,'成本單價',{places:2,optional:true}),
      salesPrice:amount(f.salesPrice,'銷售價',{places:2,optional:true})};
  };
  const grnSuggestion = db => {
    const prefix='GRN-'+date().replaceAll('-','')+'-';
    const used=new Set(db.receipts.map(row=>row.id));
    let n=1;
    while(used.has(prefix+String(n).padStart(3,'0')))n++;
    return prefix+String(n).padStart(3,'0');
  };
  const acts={
    item(db,{fields:f}){
      const code=token(f.code);
      if(!/^[A-Z0-9][A-Z0-9._/-]*$/.test(code)||item(db,code))fail('請填寫未使用的貨品編號');
      const opening=amount(f.opening,'期初數量',{optional:true});
      const p={...itemFields(f),code,opening:0,productNo:makeId(db,'PRD')};
      db.items.push(p);
      if(opening)movement(db,{ref:p.productNo,type:'期初入庫',code,delta:opening});
      return p.code;
    },
    editItem(db,{id,fields:f}){
      const p=item(db,id);
      if(!p)fail('找不到貨品');
      Object.assign(p,itemFields(f));
      return id;
    },
    adjust(db,{id,fields:f}){
      if(!item(db,id))fail('找不到貨品');
      const reason=text(f.remark,500);
      if(!reason)fail('請填寫盤點調整原因');
      const stock=inventory(db,id);
      if(!['count','gain','loss'].includes(f.adjustMode))fail('請選擇盤點方式');
      const qty=amount(f.qty,f.adjustMode==='count'?'實盤數量':'調整數量',{positive:f.adjustMode!=='count'});
      const delta=rounded(f.adjustMode==='count'?qty-stock.onHand:f.adjustMode==='gain'?qty:-qty);
      if(!delta)fail('盤點數量與目前總庫存相同');
      if(rounded(stock.onHand+delta)<stock.locked)fail('調整後總庫存不可低於已鎖定數量');
      movement(db,{ref:makeId(db,'ADJ'),type:'盤點調整',code:id,delta,remark:reason});
      return id;
    },
    deletePrice(db,{id}){
      if(!db.prices.some(row=>row.id===id))fail('找不到供應商價格');
      // PO lines retain their own supplier and unit-price snapshot.
      db.prices=db.prices.filter(row=>row.id!==id);
      return id;
    },
    price(db,{id,fields:f}){
      const productCode=token(f.productCode), supplierCode=token(f.supplierCode),supplierName=text(f.supplierName);
      if(!item(db,productCode)||!supplierCode||!supplierName)fail('請選擇貨品並填寫供應商編碼及名稱');
      const old=id&&db.prices.find(p=>p.id===id);
      if(id&&!old)fail('找不到供應商價格');
      if(db.prices.some(p=>p.id!==id&&p.supplierCode===supplierCode&&p.productCode===productCode))fail('此供應商已有同一貨品價格');
      if(db.prices.some(p=>p.id!==id&&p.supplierCode===supplierCode&&p.supplierName!==supplierName))fail('同一供應商編碼須使用同一名稱');
      const row={id:id||makeId(db,'VP'),productCode,supplierCode,supplierName,purchasePrice:amount(f.purchasePrice,'採購單價',{places:2})};
      if(old)Object.assign(old,row);
      else db.prices.push(row);
      return row.id;
    },
    request(db,{fields:f,rows}){
      const source=text(f.source),category=f.category;
      if(!sources.includes(source)||!types[category])fail('請選擇申料來源與類型');
      if(source==='倉管自主新增'&&state.role==='PUR')fail('請由倉管登記自主申料');
      const t=work(f.ticketId);
      if(f.ticketId&&(!t||t.status==='已取消'))fail('請選擇有效工單');
      const direct=t && requestBase(db).find(m=>m.sourceTenderId && (m.id===t.sourceMRId || m.ticketId===t.id || (m.quotationId && m.quotationId===t.sourceQuotationId)));
      if(direct)fail('此工單已由標書申料，請沿用 '+direct.id+' 的領料記錄');
      const site=text(f.site)||t?.address||t?.customer;
      if(!site)fail('請填寫場地或關聯工單');
      const projectDesc=text(f.projectDesc,500);
      if(!projectDesc)fail('請填寫工程項目或申料原因');
      const lines=rows.map(({code,qty,unitPrice},i)=>{
        const p=item(db,token(code));
        if(!p)fail('請為第 '+(i+1)+' 行選擇貨品');
        return {id:String(i+1),code:p.code,name:p.name,unit:p.unit,spec:p.spec,brand:p.brand,
          qty:amount(qty,'需求數量',{positive:true}),unitPrice:amount(unitPrice,'預算單價',{places:2,optional:true})};
      });
      if(!lines.length)fail('請至少新增一項物料');
      const id=makeId(db,'MR');
      db.manual.unshift({id,category,source,site,projectDesc,lines,ticketId:t?.id||'',
        customerName:t?.customer||site,applicant:currentRole().name,createdAt:time(),spId:t?'SP-'+id:''});
      return id;
    },
    allocate(db,{id,productCodes}){
      const mr=activeRecord(db,id);
      if(productCodes) {
        for (const line of mr.lines) {
          const code=token(productCodes[line.id]);
          if(!code||code===line.code)continue;
          if(!item(db,code))fail('找不到選定貨品');
          const p=mutable(db,mr,line);
          if(p.reserved||p.issued||openOrders(db,id,line.id).length)fail('已有鎖庫或採購的物料不能重新配對');
          p.code=code;
        }
      }else if(!lockAvailable(db,mr))fail('沒有可供鎖庫的庫存');
      return id;
    },
    po(db,{id,fields:f,rows}){
      const mr=activeRecord(db,id);
      if(mr.lines.some(line=>!line.code))fail('請先完成物料配對');
      const pricing=db.prices.filter(p=>p.supplierCode===f.supplierCode);
      if(!pricing.length)fail('請選擇供應商');
      if(!/^\d{4}-\d{2}-\d{2}$/.test(f.expectedDate)||f.expectedDate<date())fail('請填寫有效的需到貨日期，不可早於今日');
      const view=metrics(db,mr);
      const po={id:makeId(db,'PO'),mrId:id,ticketId:mr.ticketId,supplierCode:f.supplierCode,supplierName:pricing[0].supplierName,
        date:date(),orderedBy:currentRole().name,expectedDate:f.expectedDate,remark:text(f.remark,500),lines:[]};
      const seen=new Set();
      for(const row of rows){
        const line=view.find(l=>l.id===row.id);
        const qty=amount(row.qty,'採購數量',{optional:true});
        if(!qty)continue;
        if(!line||qty>line.shortage||seen.has(line.id))fail('採購數量不可超過尚未下單的缺料量，請重新核對');
        seen.add(line.id);
        const price=pricing.find(p=>p.productCode===line.code);
        const unitPrice=amount(row.unitPrice===''?price?.purchasePrice:row.unitPrice,'採購單價',{places:2});
        po.lines.push({id:String(po.lines.length+1),mrLineId:line.id,code:line.code,name:line.name,spec:line.spec,unit:line.unit,qty,unitPrice,received:0,priceId:price?.id||''});
      }
      if(!po.lines.length)fail('請填寫至少一項採購數量');
      db.orders.unshift(po);
      return po.id;
    },
    receive(db,{id,fields:f,rows}){
      const po=db.orders.find(row=>row.id===id);
      if(!po)fail('找不到採購訂單');
      const mr=activeRecord(db,po.mrId);
      const grn=token(f.grn);
      if(!grn||db.receipts.some(r=>r.id===grn))fail('請填寫未使用的入庫單號');
      const batch={id:grn,poId:id,at:time(),actor:currentRole().name,lines:[]};
      const seen=new Set();
      for(const row of rows){
        const line=po.lines.find(l=>l.id===row.id);
        const qty=amount(row.qty,'本次入庫數量',{optional:true});
        if(!qty)continue;
        if(!line||seen.has(row.id)||qty>rounded(line.qty-line.received))fail('本次入庫不可超過未收貨數量');
        seen.add(row.id);
        line.received=rounded(line.received+qty);
        batch.lines.push({code:line.code,qty});
        movement(db,{ref:grn,type:'採購入庫',mr,code:line.code,delta:qty,remark:text(f.remark,500)});
      }
      if(!batch.lines.length)fail('請填寫至少一項入庫數量');
      db.receipts.unshift(batch);
      return {id,arrival:mr.id,ref:grn};
    },
    confirm(db,{id,mode,rows,fields:f}){
      const mr=activeRecord(db,id);
      if(!mr.lines.length||mr.lines.some(line=>!line.code))fail('請先配對及鎖定物料');
      const a=db.alloc[id];
      if(!['stage','full'].includes(mode))fail('請選擇備齊類型');
      const stage=mode==='stage';
      if(!stage&&pendingPo(db,id))fail('PO 未齊套，不可確認全部備齊');
      if(stage&&f.release!=='yes')fail('請確認本階段物料已齊套並放行');
      if(stage&&!text(f.remark))fail('請說明本次可安排的施工範圍');
      if(!a||a.mode==='full')fail('請先鎖庫，已確認全部備齊的工單無須再確認');
      const quantities=new Map(rows.map(row=>[row.id,row.qty]));
      const ref=makeId(db,'KIT');
      let count=0;
      for(const line of mr.lines){
        const p=mutable(db,mr,line);
        const remaining=rounded(p.reserved+p.issued-p.released);
        const qty=stage?amount(quantities.get(line.id),'本階段數量',{optional:true}):rounded(line.qty-p.released);
        if(qty>remaining||(!stage&&p.reserved+p.issued<line.qty))fail('備齊確認不可超過已鎖定及已領用的數量');
        if(!qty)continue;
        p.released=rounded(p.released+qty);count+=qty;
        movement(db,{ref,type:stage?'階段備齊':'全部備齊',mr,code:line.code,remark:text(f.remark,500)});
      }
      if(!count&&stage)fail('請填寫本階段確認數量');
      if(!count)movement(db,{ref,type:'全部備齊',mr,code:mr.lines[0].code,remark:text(f.remark,500)});
      Object.assign(a,{mode,confirmedAt:time(),confirmedBy:currentRole().name,lastRef:ref,remark:text(f.remark,500)});
      return {id,confirmed:true};
    },
    move(db,{id,mode,rows,fields:f}){
      const mr=activeRecord(db,id);
      if(!['issue','return'].includes(mode))fail('請選擇出入庫類型');
      const isIssue=mode==='issue';
      if(isIssue&&issueLock(db,id))fail(issueLock(db,id));
      const allowed=recipients(db,mr,mode);
      if(!allowed.includes(f.party))fail('請選擇此工單的領料或退料人員');
      const ref=token(f.ref)||makeId(db,isIssue?'OUT':'RET');
      if(db.moves.some(row=>row.ref===ref))fail('此出入庫單號已使用');
      const seen=new Set();
      let count=0;
      for(const row of rows) {
        const line=mr.lines.find(l=>l.id===row.id);
        const qty=amount(row.qty,isIssue?'領料數量':'退庫數量',{optional:true});
        if(!qty)continue;
        if(!line?.code||seen.has(row.id))fail('請核對物料明細');
        seen.add(row.id);
        const p=mutable(db,mr,line);
        const max=isIssue?Math.min(p.reserved,rounded(p.released-p.issued)):returnable(db,mr.id,line.id,f.party);
        if(qty>max)fail(isIssue?'領料不可超過已確認且已鎖定的數量':'退庫不可超過該人員此行已領未退數量');
        if(isIssue){p.reserved=rounded(p.reserved-qty);p.issued=rounded(p.issued+qty);}
        else p.returned=rounded(p.returned+qty);
        movement(db,{ref,type:isIssue?'領料出庫':'餘料退庫',mr,code:line.code,delta:isIssue?-qty:qty,lock:isIssue?-qty:0,party:f.party,remark:text(f.remark,500)});
        db.moves[0].lineId=line.id;
        count+=qty;
      }
      if(!count)fail('請填寫至少一項數量');
      if(isIssue && mr.lines.every(line=>position(db,id,line).issued>=line.qty)){
        const completedAt=time();
        db.alloc[id].completedAt=completedAt;
        const manual=db.manual.find(row=>row.id===id);
        if(manual)manual.completedAt=completedAt;
      }
      return {id};
    }
  };
  function recipients(db,mr,mode) {
    if(mode==='return')return [...new Set(db.moves.filter(row=>row.mrId===mr.id&&row.type==='領料出庫').map(row=>row.party))];
    const t=work(mr.ticketId);
    if(t&&['待分派','已取消'].includes(t.status))return [];
    if(t)return [...new Set([t.master,...Object.values(t.workBranches||{}).map(b=>b.master)].filter(Boolean))];
    return getUsersByRole('MASTER').map(user=>user.name);
  }
  function returnable(db,id,lineId,party) {
    return rounded(-total(db.moves.filter(row=>row.mrId===id&&row.lineId===lineId&&row.party===party&&['領料出庫','餘料退庫'].includes(row.type)).map(row=>row.delta)));
  }

  function progress(db, raw) {
    const mr=normalize(db,raw);
    const allocationState=allocation(db,mr.id);
    const orders=db.orders.filter(po=>po.mrId===mr.id);
    const lines=Object.values(allocationState.lines);
    if(!raw.warehouseManaged && !orders.length && !lines.some(line=>line.reserved || line.issued) && !allocationState.mode)return null;
    const lastReceipt=db.receipts.find(receipt=>orders.some(po=>po.id===receipt.poId));
    const issued=lines.some(line=>line.issued>0);
    const allIssued=issued && mr.lines.every(line=>position(db,mr.id,line).issued>=line.qty);
    const materialStatus=allIssued?'已領料':issued?'部分領料':
      allocationState.mode==='full'?'全部備齊':allocationState.mode==='stage'?'階段備齊':
      lines.some(line=>line.reserved)?'備料中':
      orders.length&&orders.every(po=>inbound(po)==='已入庫')?'已入庫':
      lastReceipt?'部分入庫':orders.length?'待入庫':'待備貨';
    return {status:materialStatus,orders,mr,allocationState,inboundAt:lastReceipt?.at||'',inboundRef:lastReceipt?.id||''};
  }
  function stockProgress(sp, db=get()) {
    if(!sp)return null;
    const raw=requestBase(db).find(mr=>mr.id===(sp.warehouseMrId||sp.mrId)||mr.spId===sp.id||
      (sp.quotationId && mr.quotationId===sp.quotationId));
    return raw ? progress(db,raw) : null;
  }
  function materialStatus(id, db=get()) {
    const raw=requestBase(db).find(mr=>mr.id===id);
    return raw ? progress(db,raw)?.status : undefined;
  }
  function forTicket(t,db=get()) {
    const matched=requestBase(db).filter(mr=>relatedWork(mr)?.id===t?.id||mr.ticketId===t?.id);
    const active=matched.filter(row=>row.warehouseManaged || db.alloc[row.id] ||
      db.orders.some(po=>po.mrId===row.id) || db.manual.some(mr=>mr.id===row.id));
    if(!active.length)return null;
    const modes=matched.map(row=>allocation(db,row.id).mode || (!active.includes(row) && ['材料就緒','分批已到貨（已通知主管）'].includes(row.status) ? 'stage' : ''));
    return {ready:modes.every(Boolean),label:modes.every(mode=>mode==='full')?'全部備齊 · 可安排施工':
      modes.every(Boolean)?'階段備齊 · 可安排首階段':'待倉庫確認備齊'};
  }

  function project(db, raw) {
    const current=progress(db,raw);
    if(!current)return;
    const {mr,allocationState:a,orders}=current;
    const t=tickets.find(row=>row.id===mr.ticketId);
    let sp=stockPreparations.find(row=>row.id===mr.spId||row.mrId===mr.id);
    if(!sp && mr.spId) {
      sp={id:mr.spId,mrId:mr.id,quotationId:mr.quotationId||'',customerName:mr.customerName,items:[],createdAt:time()};
      stockPreparations.unshift(sp);
    }
    const readiness={warehouseReadiness:a.mode,materialReadyAt:a.confirmedAt||'',warehouseEvidence:a.lastRef||''};
    if(sp)Object.assign(sp,readiness,{ticketId:mr.ticketId,status:current.status,warehouseMrId:mr.id,warehousePoCount:orders.length,
      warehouseInboundAt:current.inboundAt,warehouseInboundRef:current.inboundRef});
    if(t)Object.assign(t,readiness,{sourceMRId:t.sourceMRId||mr.id,warehouseMaterialStatus:current.status});
    const q=quotations.find(row=>row.id===mr.quotationId);
    if(q)Object.assign(q,{procurementStatus:current.status,materialReadiness:current.status});
    return {t,mr,a};
  }
  const saveProjections = () => {
    localStorage.setItem('ecinfo_tickets',JSON.stringify(tickets));
    localStorage.setItem('ecinfo_stock_preparations',JSON.stringify(stockPreparations));
    localStorage.setItem('ecinfo_quotations',JSON.stringify(quotations));
  };
  function updateLegacy(db,mrId,result) {
    const raw=requestBase(db).find(row=>row.id===mrId);
    if(!raw)return;
    tickets=listData('tickets',tickets);
    stockPreparations=listData('stock_preparations',stockPreparations);
    quotations=listData('quotations',quotations);
    const projected=project(db,raw);
    if(!projected)return;
    const {t,mr,a}=projected;
    if(t&&(result.confirmed||result.arrival)){
      t.records ||= [];
      const message=result.confirmed?(a.mode==='full'?'倉管確認全部備齊':'倉管確認階段備齊')+' · '+a.lastRef+' · 由主管安排施工':
        '採購物料已分批登記入庫 · '+result.ref+' · 主管可檢視到貨及備料進度';
      t.records.unshift({time:time(),actor:currentRole().name,text:message});
      const supervisors=getUsersByRole('TL');
      const supervisor=supervisors.find(user=>user.name===t.tl) || supervisors.find(user=>user.area&&user.area===t.area);
      createNotification({module:'ticket',level:'action',title:message.split(' · ')[0],content:t.id,subContent:mr.site,
        targetPage:'dispatch',targetId:t.id,receiverRole:'TEAM_LEADER',receiverId:supervisor?.id||'ALL'});
    }
    saveProjections();
  }
  async function transact(action,payload) {
    const run=()=>{
      if(!can(action))fail('目前身份沒有執行此操作的權限');
      const db=get();
      const result=payload.batch
        ? payload.batch.map(fields=>acts[action](db,{fields}))
        : acts[action](db,payload);
      localStorage.setItem(key,JSON.stringify(db));
      if(Array.isArray(result))return result;
      const record=typeof result==='string'?{id:result}:result;
      const mrId=record.arrival || (['po','allocate','confirm','move'].includes(action) ? payload.id : '');
      if(mrId)updateLegacy(db,mrId,record);
      return record.id;
    };
    return navigator.locks?.request ? navigator.locks.request(key,run) : run();
  }
  window.ecWarehouse={key,get,date,time,categories,types,sources,inventory,requests,pendingPo,issueLock,metrics,status,inbound,allocation,forTicket,
    can,transact,recipients,returnable,stockProgress,materialStatus,grnSuggestion,catalog:()=>get().items};

  // 重新載入舊候選資料時，從倉庫單據補齊狀態投影。
  if(existingLedger){
    const db=get();
    const before=JSON.stringify([tickets,stockPreparations,quotations]);
    let linkedHistoricalRows=false;
    for(const raw of requestBase(db)){
      const linked=project(db,raw);
      if(!raw.warehouseManaged || !linked?.t)continue;
      for(const row of [...db.orders,...db.moves]){
        if(row.mrId===raw.id && !row.ticketId){
          row.ticketId=linked.t.id;
          linkedHistoricalRows=true;
        }
      }
    }
    if(linkedHistoricalRows)localStorage.setItem(key,JSON.stringify(db));
    if(before!==JSON.stringify([tickets,stockPreparations,quotations]))saveProjections();
  }

  window.addEventListener('storage',event=>{
    if(event.key!=='ecinfo_stock_preparations')return;
    stockPreparations=listData('stock_preparations',stockPreparations);
    if(state.view!=='pc')return;
    if(state.page==='procurement'){
      document.querySelectorAll('[data-sp-row]').forEach(row=>refreshSpList(row.dataset.spRow));
      const drawer=document.querySelector('#spDrawerOverlay [data-wh-sp-detail]');
      if(drawer && stockProgress(stockPreparations.find(sp=>sp.id===drawer.dataset.whSpDetail)))refreshSpDrawer(drawer.dataset.whSpDetail);
    }
    if(state.page==='quotations'){
      document.querySelectorAll('[data-wh-quote-material]').forEach(node=>{
        const value=materialStatus(node.dataset.whQuoteMaterial);
        if(value)node.textContent=value;
      });
      document.querySelectorAll('[data-wh-quote-stock]').forEach(node=>{
        const value=getQuotationProcStatus(node.dataset.whQuoteStock);
        if(value){node.textContent=value;node.className='tag '+spStatusClass(value);}
      });
    }
  });
})();
