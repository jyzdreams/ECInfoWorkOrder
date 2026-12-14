(() => {
  const views = new Map();
  const col = (key,label,required=false,format="text") => ({key,label,required,format});
  const id = label => col("id",label,false,"id");
  const date = (key,label,required=false) => col(key,label,required,"date");
  const money = (key="amount",label="金額（HKD）",required=true) => col(key,label,required,"number");
  const dateNow = () => new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Hong_Kong",dateStyle:"short"}).format(new Date());
  const newId = prefix => prefix + "-CSV-" + crypto.randomUUID().slice(0,12).toUpperCase();
  const keyOf = value => String(value || "").trim().toUpperCase();
  const same = (a,b) => keyOf(a) === keyOf(b);
  const localRows = (key,defaults=[]) => JSON.parse(localStorage.getItem(key) || "null") || defaults;
  const byId = (array,id) => array.find(item => same(item.id,id));
  const noDuplicate = (list,key,value,label) => {
    if (value && list.some(item => same(item[key],value))) throw Error(label + "「" + value + "」已存在");
  };
  const oneOf = (value,choices,label,or) => {
    if (!value && or != null) return or;
    if (!choices.includes(value)) throw Error(label + "請使用 " + choices.join("、"));
    return value;
  };
  function customerRef(row, requireReference=true) {
    const found = row.customerId ? byId(customers,row.customerId) :
      customers.find(item => item.nameZh === row.customerName || item.nameZh === row.customer || item.nameZh === row.client);
    if ((row.customerId || requireReference) && !found) throw Error("找不到客戶，請核對客戶編號");
    return found;
  }
  const enabledStatus = (value, choices) => oneOf(value === "啟用" ? "啓用" : value,choices,"狀態","啓用");
  const paymentMethods = ["現金","FPS","支票","轉賬","銀行轉賬","銀行轉帳","銀行存款","電子轉賬"];
  const categories = ["M","P","M+P"];
  const statuses = ["待報價","報價中","需修訂","已中單","已取消","丟單","待後補歸檔","已後補歸檔"];
  const getContracts = () => localRows("ecinfo_maintenance_contracts",DEFAULT_MAINTENANCE_CONTRACTS);
  const getPending = () => localRows("ecinfo_fin_pending_copies");
  const getAccounts = () => localRows("ecinfo_acct_customers",DEFAULT_ACCT_CUSTOMERS);
  const make = (label, columns, records, prepare, save, project=row=>row) => ({label,columns,records,prepare,save,project});
  const prepend = array => rows => { array().unshift(...rows); saveDataToLocalStorage(); };
  const store = (key, read) => rows => localStorage.setItem(key,JSON.stringify([...rows,...read()]));
  const csFields = [col("customerId","客戶編號",false,"id"),col("customerName","客戶名稱")];

  const whRecords = key => () => window.ecWarehouse.get()[key];
  const whSave = action => rows => window.ecWarehouse.transact(action,{batch:rows}).then(()=>{
    if(action==='item')updateWarehouseProductOptions();
  });
  const quantity = (key,label) => col(key,label,false,"quantity");
  const warehouseItems = make("庫存台賬",[
    col("code","貨品編號",true,"id"),col("name","貨品名稱",true),col("ecType","EC 貨物類型",true),
    col("spec","規格"),col("brand","品牌"),col("origin","產地"),col("unit","單位",true),quantity("opening","期初庫存"),
    quantity("safety","安全庫存"),money("costPrice","成本單價",false),money("salesPrice","銷售價格",false)
  ],whRecords("items"),(row,seen)=>{
    noDuplicate(seen,"code",row.code,"貨品編號");
    return row;
  },whSave("item"));
  warehouseItems.exportColumns=[...warehouseItems.columns,quantity("onHand","總庫存"),quantity("locked","鎖定庫存"),quantity("available","可用庫存")];
  warehouseItems.canImport=()=>window.ecWarehouse.can("item");
  const warehousePrices = make("供應商價目",[
    col("supplierCode","供應商編碼",true,"id"),col("supplierName","供應商名稱",true),
    col("productCode","貨品編號",true,"id"),money("purchasePrice","採購單價")
  ],whRecords("prices"),(row,seen)=>{
    if(!window.ecWarehouse.get().items.some(item=>same(item.code,row.productCode)))throw Error("找不到貨品編號");
    if(seen.some(p=>same(p.supplierCode,row.supplierCode) && same(p.productCode,row.productCode)))throw Error("此供應商已有同一貨品價格");
    if(seen.some(p=>same(p.supplierCode,row.supplierCode) && p.supplierName!==row.supplierName))throw Error("同一供應商編碼須使用同一名稱");
    return row;
  },whSave("price"));
  warehousePrices.exportColumns=[...warehousePrices.columns,col("itemName","貨品名稱"),col("ecType","類型")];
  warehousePrices.canImport=()=>window.ecWarehouse.can("price");
  const datasets = {
    warehouseItems,
    warehousePrices,
    warehouseMr:make("材料需求",[id("MR 編號"),col("createdAt","申料日期"),col("category","類型"),col("site","場地"),
      col("ticketId","關聯工單"),col("listStatus","狀態"),col("completedAt","領料完成日"),money("contractAmount","合約總價",false)]),
    warehousePo:make("採購收貨",[id("採購訂單號"),col("mrId","關聯 MR"),col("supplierCode","供應商編碼"),col("supplierName","供應商"),
      col("orderedBy","下單人"),col("date","訂單日期"),col("expectedDate","需到貨日期"),money("totalAmount","採購總額"),col("status","入庫狀態")]),
    warehouseFlows:make("出入庫流水",[col("ref","單號"),col("type","類型"),col("code","貨品編號"),col("delta","庫存變動"),col("lock","鎖庫變動"),
      col("mrId","關聯 MR"),col("ticketId","關聯工單"),col("actor","操作人"),col("at","時間"),col("remark","備註")]),
    customers: make("客戶管理",[
      id("客戶編號"),col("contractNo","EC 合約編號",true,"id"),col("nameZh","客戶名稱",true),col("nameEn","英文名稱"),
      col("type","客戶類型"),col("businessCategory","業務類別"),col("area","區域"),col("contact","聯絡人"),col("phone","電話"),col("address","地址")
    ],()=>customers,(row,list) => {
      noDuplicate(list,"contractNo",row.contractNo,"EC 合約編號");
      if (row.area) oneOf(row.area,REGIONS,"區域");
      if (!canReadCurrentCRArea(row.area)) throw Error("只能匯入本區客戶");
      const type = oneOf(row.type,["政府","私人"],"客戶類型","私人");
      const businessCategory = oneOf(row.businessCategory,categories,"業務類別",categoryCodeFromContractNo(row.contractNo)||"P");
      return {...row,id:row.id || newId("CUST"),type,businessCategory,level:"普通",createdAt:dateNow(),
        contacts:row.contact || row.phone ? [{name:row.contact,phone:row.phone}] : [],
        addresses:row.area || row.address ? [{area:row.area,addressZh:row.address}] : []};
    },prepend(()=>customers),row=>({...row,area:customerDefaultArea(row),contact:row.contacts?.[0]?.name,phone:row.contacts?.[0]?.phone,address:row.addresses?.[0]?.addressZh})),
    users: make("用戶管理",[
      id("用戶編號"),col("employeeNo","工號",true,"id"),col("name","姓名",true),col("role","角色代碼",true),
      col("area","區域"),col("phone","電話",true),col("email","電郵"),col("status","狀態")
    ],()=>users,(row,list) => {
      noDuplicate(list,"employeeNo",row.employeeNo,"工號");
      oneOf(row.role,USER_ROLES.map(role=>role.code),"角色");
      if (row.area) oneOf(row.area,REGIONS,"區域");
      if (row.email && !/^\S+@[^\s@]+\.\S+$/.test(row.email)) throw Error("電郵格式無效");
      return {...row,id:row.id || newId("U"),status:enabledStatus(row.status,["啓用","禁用","離職"]),
        manager:"",lastLogin:"尚未登入",createdAt:dateNow()};
    },prepend(()=>users)),
    calls: make("CALL 管理",[
      id("CALL 編號"),...csFields,col("type","CALL 類型",true),col("area","區域"),col("contact","聯絡人"),col("phone","電話"),
      col("callCode","Call 代碼"),col("desc","問題描述",true),col("priority","優先級"),col("tl","主管"),col("status","工單狀態"),date("createdAt","建立日期")
    ],()=>tickets,row => {
      const customer = customerRef(row);
      const area = row.area || customerDefaultArea(customer);
      oneOf(area,REGIONS,"區域");
      const matched = (dictData["Call類型"] || []).find(item => isEnabled(item.status) && (item.name === row.type || same(item.code,row.type)));
      const type = matched?.name || (TYPES.includes(row.type) ? row.type : "");
      if (!type) throw Error("CALL 類型不在字典內");
      if (customer.type==="政府" && !callCodes.some(item=>isEnabled(item.status) && same(item.code,row.callCode))) throw Error("政府客戶須填寫有效 Call 代碼");
      const priority = oneOf(row.priority,["普通","緊急","非常緊急"],"優先級",isCmCallType(type)?"緊急":"普通");
      if (row.tl && !getUsersByRole("TL").some(person=>person.name===row.tl)) throw Error("找不到此主管");
      if (!canReadCallRecord({...row,area})) throw Error("只能匯入本區或自己名下的 CALL");
      const status = oneOf(row.status,STATUSES,"工單狀態","待分派");
      return {...row,id:row.id || newId("WO"),customerId:customer.id,customer:customer.nameZh,customerType:customer.type,area,type,priority,status,
        contact:row.contact || customer.contacts?.[0]?.name || "",phone:row.phone || customer.contacts?.[0]?.phone || "",
        channel:"其他",address:customer.addresses?.[0]?.addressZh || "",owner:currentRole().name,master:"",
        urgent:priority!=="普通",createdAt:row.createdAt || dateNow(),updatedAt:dateNow(),tags:[],attachments:[],
        records:[{time:dateNow(),actor:currentRole().name,text:"由 CSV 匯入工單"}]};
    },prepend(()=>tickets),row=>({...row,customerName:row.customer,createdAt:formatCallDateTime(row.createdAt)})),
    quotations: make("報價管理",[
      id("報價編號"),...csFields,col("title","報價標題",true),col("category","類別",true),col("area","區域"),
      col("owner","報價負責人"),col("ticketId","關聯工單",false,"id"),money(),col("status","報價狀態"),date("createdAt","報價日期"),col("remark","備註")
    ],()=>quotations,row => {
      const customer = customerRef(row);
      oneOf(row.category,categories,"報價類別");
      const ticket = row.ticketId && byId(tickets,row.ticketId);
      if (row.ticketId && (!ticket || ticket.customerId!==customer.id || !canReadCallRecord(ticket))) throw Error("關聯工單不存在或與客戶不符");
      const area = row.area || customerDefaultArea(customer) || ticket?.area || "";
      oneOf(area,REGIONS,"區域");
      if (!canReadQuotationRecord({...row,area,preparedBy:currentRole().name})) throw Error("無權匯入這項報價");
      const status = oneOf(row.status,statuses.filter(value=>!value.includes("後補")),"報價狀態","待報價");
      const owner = row.owner || currentRole().name;
      if (!users.some(user=>user.name===owner && isEnabled(user.status))) throw Error("找不到此報價負責人");
      return {...row,id:row.id || newId("QT"),customerId:customer.id,customerName:customer.nameZh,area,owner,status,
        preparedBy:currentRole().name,createdAt:row.createdAt || dateNow(),source:"自主報價",revision:0,ourRef:"001",items:[],revisions:[],
        taxRate:0,discount:0,totalAmount:row.amount,...(status==="已中單" ? {acceptedTotalAmount:row.amount,acceptedItems:[]} : {})};
    },prepend(()=>quotations),row=>({...row,amount:quotationTotalAmount(row)})),
    tender: make("標書管理",[
      id("標書編號"),col("projectName","項目名稱",true),col("client","客戶",true),col("customerId","客戶編號",false,"id"),
      col("tenderRegion","區域"),col("tenderCategory","類別"),money("tenderValue","標書金額（HKD）"),date("tenderDate","接受標書日期",true),
      col("deadline","截止日期時間",true,"datetime"),col("owner","EC 負責人"),col("status","標書狀態"),col("remark","備註")
    ],()=>tenders,row => {
      if (row.deadline.slice(0,10)<row.tenderDate) throw Error("截止日期不得早於接受日期");
      if (row.tenderRegion) oneOf(row.tenderRegion,REGIONS,"區域");
      if (row.tenderCategory) oneOf(row.tenderCategory,categories,"標書類別");
      const customer = customerRef(row,false);
      const status=oneOf(row.status,["待投標","準備中","已投標","已中標","未中標","已取消","不投標"],"標書狀態","待投標");
      return {...row,id:row.id || newId("T"),customerId:customer?.id || "",client:customer?.nameZh || row.client,status,attachments:[],otherDocs:[],history:[]};
    },prepend(()=>tenders)),
    stock: make("備貨管理",[
      id("備貨編號"),col("quotationId","關聯報價編號",false,"id"),col("customerName","客戶名稱"),col("status","備貨狀態"),date("expectedDate","預計到貨日期")
    ],()=>stockPreparations,(row,list) => {
      const quote = row.quotationId && byId(quotations,row.quotationId);
      if (row.quotationId && !quote) throw Error("找不到關聯報價");
      if (row.quotationId) noDuplicate(list,"quotationId",row.quotationId,"關聯報價");
      if (!quote && !row.customerName) throw Error("請填寫客戶名稱或關聯報價");
      return {...row,id:row.id || newId("SP"),customerName:quote?.customerName || row.customerName, ticketId:quote?.ticketId || "",
        status:oneOf(row.status,SP_STATUSES,"備貨狀態","待備貨"),createdAt:dateNow(),createdBy:currentRole().name,
        items:quote?.acceptedItems || quote?.items || []};
    },prepend(()=>stockPreparations)),
    purchase: make("採購單管理",[
      id("採購編號"),col("spId","備貨單編號",true,"id"),col("supplierName","供應商",true),col("customerName","客戶"),
      col("status","採購狀態"),date("orderDate","下單日期"),date("expectedDate","預計到貨日期"),money("totalAmount","採購金額（HKD）"),col("remark","備註")
    ],()=>purchaseOrders,row => {
      const stock = byId(stockPreparations,row.spId);
      if (!stock) throw Error("找不到關聯備貨單");
      return {...row,id:row.id || newId("PO"),spId:stock.id,quotationId:stock.quotationId || "",ticketId:stock.ticketId || "",
        customerName:stock.customerName || row.customerName,status:oneOf(row.status,PURCHASE_STATUSES,"採購狀態","待下單"),items:[]};
    },prepend(()=>purchaseOrders)),
    pending: make("待開票",[
      id("待開票編號"),col("customerName","客戶名稱",true),col("title","描述",true),col("category","類別"),
      money(),date("serviceStart","服務開始日期"),date("serviceEnd","服務結束日期")
    ],getPending,row => {
      if (row.serviceStart && row.serviceEnd && row.serviceEnd < row.serviceStart) throw Error("服務結束日期不得早於開始日期");
      const reference = row.id || newId("PEND");
      if (quotations.some(quote=>same(quote.id,reference)) || getContracts().flatMap(generateContractBillingItems).some(item=>same(item.id,reference))) throw Error("待開票編號已存在");
      return {...row,id:reference,ourRef:reference,tenderAmount:row.amount,category:oneOf(row.category,categories,"類別","P"),createdAt:dateNow()};
    },store("ecinfo_fin_pending_copies",getPending),row=>({...row,amount:pendingInvoiceAmount(row),category:row.category || (row.isMaintenance?"M":"P")})),
    invoices: make("已開票",[
      id("記錄編號"),col("invoiceNo","發票號",true,"id"),col("quotationId","關聯報價編號",false,"id"),col("customerName","客戶名稱",true),
      money(),date("invoiceDate","開票日期",true),date("dueDate","到期日",true),col("status","狀態"),col("jobCode","工作編號"),col("remark","備註")
    ],()=>invoices,(row,list) => {
      if (row.dueDate<row.invoiceDate) throw Error("到期日不得早於開票日期");
      noDuplicate(list,"invoiceNo",row.invoiceNo,"發票號");
      const quote = row.quotationId && byId(quotations,row.quotationId);
      if (row.quotationId && (!quote || quote.status !== "已中單" || quote.isInstantRepair)) throw Error("關聯報價須為可開票的已中單報價");
      const status=oneOf(row.status,["已開具","已收款","已作廢"],"發票狀態","已開具");
      return {...row,id:row.id || newId("INV"),jobCode:row.jobCode || quote?.id || "",customerName:quote?.customerName || row.customerName,
        status,taxRate:0,paymentTerms:"C.O.D.",items:[]};
    },prepend(()=>invoices)),
    payments: make("收款記錄",[
      id("記錄編號"),col("receiptNo","收據號",true,"id"),col("invoiceRef","發票號",true,"id"),col("customerName","客戶名稱"),
      money(),date("paymentDate","收款日期",true),col("paymentMethod","收款方式",true),col("remark","備註")
    ],()=>payments,(row,list) => {
      const invoice = invoices.find(item=>same(item.invoiceNo,row.invoiceRef) || same(item.id,row.invoiceRef));
      if (!invoice || invoice.status!=="已開具" || list.some(item=>item.invoiceId===invoice.id)) throw Error("發票不存在、已作廢或已收款");
      if (row.amount!==Number(invoice.amount)) throw Error("實收金額須與發票金額相同");
      noDuplicate(list,"receiptNo",row.receiptNo,"收據號");
      if (!/^EC\d{8}$/i.test(row.receiptNo)) throw Error("收據號須為 EC 加 8 位數字");
      oneOf(row.paymentMethod,paymentMethods,"收款方式");
      return {...row,id:row.id || newId("PAY"),receiptNo:row.receiptNo.toUpperCase(),invoiceId:invoice.id,quotationId:invoice.quotationId,
        customerName:invoice.customerName,status:"已收款"};
    }, rows => {
      for (const row of rows) {
        const invoice=byId(invoices,row.invoiceId);
        invoice.status="已收款";
        const quote=byId(quotations,row.quotationId);
        if (quote) quote.paymentStatus="已收款";
      }
      prepend(()=>payments)(rows);
    },row=>({...row,invoiceRef:displayedPaymentInvoiceNo(row)||row.invoiceId})),
    contracts: make("保養合約",[
      id("合約記錄編號"),col("jobCode","工作編號",true),col("customer","客戶名稱",true),col("ecContractNo","EC 合約編號"),
      money(),date("startDate","開始日期",true),date("endDate","結束日期",true),col("frequency","開單頻率",true)
    ],getContracts,(row,list) => {
      if (row.amount<0.01 || row.endDate<row.startDate) throw Error("金額須大於零，結束日期不得早於開始日期");
      noDuplicate(list,"jobCode",row.jobCode,"工作編號");
      oneOf(row.frequency,["每月","每季","每半年","每年"],"開單頻率");
      return {...row,id:row.id || newId("MC"),status:"生效中"};
    },store("ecinfo_maintenance_contracts",getContracts)),
    accounts: make("會計客戶檔案",[
      id("會計客戶編號"),col("name","客戶名稱",true),col("billingAddress","帳單地址"),col("contact","聯絡人"),
      col("email","電郵"),col("phone","電話"),col("paymentTerms","付款條款")
    ],getAccounts,(row,list) => {
      noDuplicate(list,"name",row.name,"會計客戶");
      return {...row,id:row.id || newId("AC"),paymentTerms:row.paymentTerms || "30 天"};
    },store("ecinfo_acct_customers",getAccounts))
  };

  function dictionary(context) {
    const {type,items} = context;
    const rows = () => dictData[type] || items;
    const settings = DICT_CONFIG[type];
    const columns = [{key:"id",label:"編號",format:"id"},
      ...settings.fields.map(field=>col(field.key,field.label,field.required)),
      ...settings.tableColumns.filter(field=>field.key!=="id" && !settings.fields.some(item=>item.key===field.key))
        .map(field=>col(field.key,field.label))];
    return make(type+"字典",columns,rows,(row,list) => {
      noDuplicate(list,"code",row.code,"編碼");
      noDuplicate(list,"name",row.name,"名稱");
      return {...row,id:row.id || newId("DICT"),status:enabledStatus(row.status,["啓用","禁用","停用"]),createdAt:row.createdAt || dateNow()};
    }, added => {
      dictData[type]=[...rows(),...added];
      syncDictToLegacy(type);
    });
  }

  function parse(text) {
    const input = text.replace(/^\uFEFF/,"");
    const rows = [];
    let row=[], cell="", quoted=false, endedQuote=false;
    const finishCell = () => { row.push(cell); cell=""; endedQuote=false; };
    const finishRow = () => { finishCell(); if (row.some(value=>value.trim())) rows.push(row); row=[]; };
    for (let i=0;i<input.length;i++) {
      const ch=input[i];
      if (quoted) {
        if (ch==='"' && input[i+1]==='"') { cell+='"'; i++; }
        else if (ch==='"') { quoted=false; endedQuote=true; }
        else cell+=ch;
      } else if (ch===",") finishCell();
      else if (ch==="\r" || ch==="\n") {
        if (ch==="\r" && input[i+1]==="\n") i++;
        finishRow();
      } else if (ch==='"' && !cell && !endedQuote) quoted=true;
      else if (endedQuote || ch==='"') throw Error("CSV 引號格式有誤，請使用本頁範本");
      else cell+=ch;
    }
    if (quoted) throw Error("CSV 內有未結束的引號");
    if (row.length || cell || endedQuote) finishRow();
    if (!rows.length) throw Error("CSV 沒有欄名");
    return rows;
  }

  function encode(columns, rows) {
    const cell = value => {
      let text=String(value ?? "");
      if (/^[\t\r\n]|^\s*[=+@-]/.test(text) && !/^-?\d+(\.\d+)?$/.test(text)) text="'"+text;
      return '"'+text.replace(/"/g,'""')+'"';
    };
    return "\uFEFF"+[columns.map(field=>field.label),...rows.map(row=>columns.map(field=>row[field.key]))]
      .map(row=>row.map(cell).join(",")).join("\r\n")+"\r\n";
  }

  function valueFrom(raw, field) {
    const value=String(raw ?? "").replace(/^'(?=\s*[=+@-]|[\t\r\n])/,"").trim();
    if (!value) {
      if (field.required) throw Error("請填寫"+field.label);
      return "";
    }
    if (/[<>\u0000]/.test(value)) throw Error(field.label+"不可包含角括號或空字元");
    if (field.format==="id" && !/^[\w][\w.+/-]{0,95}$/.test(value)) throw Error(field.label+"只能使用字母、數字或常用編號符號");
    if (field.format==="quantity") {
      if (!/^\d+(\.\d{1,3})?$/.test(value)) throw Error(field.label+"需為非負數，最多三位小數");
      return Number(value);
    }
    if (field.format==="number") {
      const plain=value.replace(/,/g,"");
      if (!/^\d+(\.\d{1,2})?$/.test(plain) || !Number.isFinite(Number(plain))) throw Error(field.label+"需為非負數，最多兩位小數");
      return Number(plain);
    }
    if (field.format==="date" || field.format==="datetime") {
      const form=value.replace("T"," ");
      const day=form.slice(0,10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isFinite(Date.parse(day)) || new Date(day).toISOString().slice(0,10)!==day ||
          (form.length>10 && !/^ (?:[01]\d|2[0-3]):[0-5]\d$/.test(form.slice(10)))) throw Error(field.label+"請使用 YYYY-MM-DD 或 YYYY-MM-DD HH:mm");
      return field.format==="date" ? day : form.replace(" ","T");
    }
    return value;
  }

  function preview(source, schema) {
    const [headers,...rows] = parse(source);
    const columnIndex = new Map(headers.map((header,index)=>[header.trim(),index]));
    if (headers.length!==columnIndex.size) throw Error("CSV 內有重複欄名");
    if (!rows.length) throw Error("請在範本欄名下填寫至少一筆資料");
    const keys = schema.columns.map(field => columnIndex.get(field.label) ?? columnIndex.get(field.key));
    schema.columns.forEach((field,index)=>{ if(field.required && keys[index]==null) throw Error("CSV 缺少欄名「"+field.label+"」"); });
    if(keys.every(index=>index==null))throw Error("CSV 欄名不符合本頁範本");
    const seen=schema.records().slice();
    return rows.map((row,index) => {
      try {
        if (row.length!==headers.length) throw Error("欄數與標題不同");
        const fields=Object.fromEntries(schema.columns.map((field,position)=>[field.key,valueFrom(row[keys[position]],field)]));
        noDuplicate(seen,"id",fields.id,"編號");
        const item=schema.prepare(fields,seen);
        noDuplicate(seen,"id",item.id,"編號");
        seen.push(item);
        return item;
      } catch(error) { throw Error("第 "+(index+2)+" 行　"+error.message); }
    });
  }

  function download(name, data) {
    const url=URL.createObjectURL(new Blob([data],{type:"text/csv;charset=utf-8"}));
    const link=Object.assign(document.createElement("a"),{href:url,download:name});
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }

  const canImport = schema => Boolean(schema?.save && (!schema.canImport || schema.canImport()));
  const actions = name => `<span class="csv-toolbar" data-csv-dataset="${name}">
    ${canImport(views.get(name)?.schema || datasets[name]) ? '<button type="button" class="secondary-btn" data-csv-action="import">匯入</button>' : ''}
    <button type="button" class="secondary-btn" data-csv-action="export">匯出</button></span>`;
  function setRows(name,rows,context={}) {
    views.set(name,{rows,schema:name==="dictionary" ? dictionary(context) : datasets[name]});
  }
  function toolbar(name, rows, context) {
    if (rows) setRows(name,rows,context);
    return actions(name);
  }

  function openImport(schema, trigger) {
    if (document.querySelector("[data-csv-dialog]")) return;
    const modal=Object.assign(document.createElement("div"),{className:"um-modal-overlay"});
    modal.dataset.csvDialog="";
    modal.innerHTML=`<section class="um-modal" style="width:min(840px,92vw);max-width:none;" role="dialog" aria-modal="true" aria-labelledby="csvTitle">
      <div class="um-modal-head"><h2 id="csvTitle">匯入 ${escapeHtml(schema.label)}</h2><button type="button" class="um-modal-close" data-csv-close aria-label="關閉">×</button></div>
      <div class="csv-import-body">
        <div class="csv-import-choices">
          <button type="button" class="secondary-btn" data-csv-template>下載標準 CSV 範本</button>
          <button type="button" class="secondary-btn" data-csv-choose>選擇 CSV 檔案</button>
          <input type="file" accept=".csv,text/csv" hidden data-csv-input>
        </div>
        <p class="muted">必填欄位　${schema.columns.filter(field=>field.required).map(field=>escapeHtml(field.label)).join("、")}</p>
        <p role="alert" class="csv-import-error" data-csv-error></p>
        <div data-csv-preview></div>
      </div>
      <div class="um-modal-actions">
        <span class="csv-import-status" data-csv-summary aria-live="polite">尚未選擇檔案</span>
        <button type="button" class="secondary-btn" data-csv-close>取消</button>
        <button type="button" class="primary-btn" data-csv-confirm disabled>確認匯入</button>
      </div></section>`;
    document.body.append(modal);
    const input=modal.querySelector("[data-csv-input]");
    const message=modal.querySelector("[data-csv-error]");
    const summary=modal.querySelector("[data-csv-summary]");
    const confirmation=modal.querySelector("[data-csv-confirm]");
    const table=modal.querySelector("[data-csv-preview]");
    let source="", attempt=0;
    const close=()=>{ modal.remove(); if(trigger.isConnected) trigger.focus(); };
    modal.querySelectorAll("[data-csv-close]").forEach(button=>button.addEventListener("click",close));
    modal.addEventListener("click",event=>{if(event.target===modal)close();});
    modal.addEventListener("keydown",event=>{if(event.key==="Escape"){event.stopPropagation();close();}});
    modal.querySelector("[data-csv-template]").addEventListener("click",()=>download(schema.label+"-範本.csv",encode(schema.columns,[])));
    modal.querySelector("[data-csv-choose]").addEventListener("click",()=>input.click());
    input.addEventListener("change", async () => {
      const current=++attempt;
      const file=input.files[0];
      confirmation.disabled=true; message.textContent=""; table.replaceChildren(); source="";
      if (!file) {summary.textContent="尚未選擇檔案";return;}
      summary.textContent="正在讀取 "+file.name;
      try {
        if (!/\.csv$/i.test(file.name) || file.size>2*1024*1024) throw Error("請選擇不大於 2 MB 的 CSV 檔案");
        const next=await file.text();
        if (current!==attempt || !modal.isConnected) return;
        const rows=preview(next,schema);
        const columns=schema.columns;
        table.innerHTML=`<p>預覽首 ${Math.min(5,rows.length)} 筆</p><div class="pc-table-wrapper"><table class="pc-table csv-preview">
          <thead><tr>${columns.map(field=>`<th>${escapeHtml(field.label)}</th>`).join("")}</tr></thead>
          <tbody>${rows.slice(0,5).map(row=>`<tr>${columns.map(field=>`<td>${escapeHtml(String(row[field.key] ?? ""))}</td>`).join("")}</tr>`).join("")}</tbody>
          </table></div>`;
        source=next;
        summary.textContent="可匯入 "+rows.length+" 筆";
        confirmation.disabled=false;
      } catch(error) {
        if (current!==attempt) return;
        summary.textContent=file.name;
        message.textContent=error.message;
      } finally { if (current===attempt) input.value=""; }
    });
    confirmation.addEventListener("click",async ()=>{
      confirmation.disabled=true;
      try {
        const rows=preview(source,schema);
        await schema.save(rows);
        close();
        render();
        toast("已匯入 "+rows.length+" 筆","success");
      } catch(error) { message.textContent=error.message; confirmation.disabled=false; }
    });
    modal.querySelector("[data-csv-choose]").focus();
  }

  document.addEventListener("click",event=>{
    const button=event.target.closest("[data-csv-action]");
    if (!button) return;
    const view=views.get(button.closest("[data-csv-dataset]").dataset.csvDataset);
    if (!view?.schema) return;
    if (button.dataset.csvAction==="import") {
      if(canImport(view.schema))openImport(view.schema,button);
    }
    else {
      const {schema,rows}=view;
      download(schema.label+"-"+dateNow()+".csv",encode(schema.exportColumns || schema.columns,rows.map(schema.project)));
      toast("已匯出 "+rows.length+" 筆","success");
    }
  });

  globalThis.ecCsv = {toolbar,setRows};
})();
