/* 2026-09-28 Prototype 演示：报价中单后可把演示 MR 写入真实宜搭仓库通。 */
(() => {
  const read = (key, fallback) => {
    try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch { return fallback; }
  };
  const clone = value => JSON.parse(JSON.stringify(value));
  const today = () => {
    const now = new Date();
    return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  };
  const safe = value => escapeHtml(String(value ?? ""));
  let materialRequests = read("ecinfo_material_requests", []);
  let maintenancePlans = ecMaintenanceSync.refresh(tickets);
  let warehouseSyncLogs = read("ecinfo_warehouse_sync_logs", []);
  const WAREHOUSE_APP = "倉庫通（宜搭）";
  const WAREHOUSE_SYNC_MODE = "REAL · 宜搭線上";
  const originalSave = saveDataToLocalStorage;
  saveDataToLocalStorage = function () {
    originalSave();
    localStorage.setItem("ecinfo_material_requests", JSON.stringify(materialRequests));
    localStorage.setItem("ecinfo_maintenance_plans", JSON.stringify(maintenancePlans));
    localStorage.setItem("ecinfo_warehouse_sync_logs", JSON.stringify(warehouseSyncLogs));
  };
  const findQuote = id => quotations.find(q => q.id === id);
  const findMr = id => materialRequests.find(m => m.id === id);
  const findPlan = id => maintenancePlans.find(p => p.id === id);
  const quoteMr = q => materialRequests.find(m => m.quotationId === q.id);
  const quotePlan = q => maintenancePlans.find(p => p.quotationId === q.id);
  const quoteForTicket = t => {
    if (!t) return null;
    return quotations.find(q => q.id === t.quotationId || q.id === t.sourceQuotationId)
      || quotations.find(q => (q.generatedTicketId === t.id || q.ticketId === t.id || q.sourceTicketId === t.id) && q.status === "已中單")
      || null;
  };
  const quoteVersion = q => `R${Number(q.revision || 0)}`;
  const isM = q => q.category === "M" || q.category === "M+P";
  const isP = q => q.category === "P" || q.category === "M+P";
  const isOrdinaryCallP = q => {
    if (!q || q.category !== "P" || q.isSupplementary || q.sourceSrNo || q.sourceTenderId || q.tenderNo || q.isInviteTender) return false;
    const source = String(q.source || q.sourceType || "").trim();
    if (/^(SR|手動|自主報價|自主新增|報價組自主新增|報價自主新增|投標|邀標|Tender)$/i.test(source)) return false;
    return Boolean(q.sourceCallId || (q.sourceType === "CALL" && (q.sourceTicketId || q.ticketId)) ||
      (["CS指派", "主管指派", "主管分派", "分派任務轉入", "CS請求", "CALL轉入", "工單轉入", "CALL", "工單", "電話", "WhatsApp", "Email", "客戶主動", "其他"].includes(source) && (q.sourceTicketId || q.ticketId)));
  };
  const revisionSnapshot = (q, revision) => {
    if (!/^(0|[1-9]\d*)$/.test(String(revision ?? ""))) return null;
    const target = Number(revision);
    const current = Number(q.revision || 0) === target ? q : null;
    const old = (Array.isArray(q.revisions) ? q.revisions : []).find(r => {
      const raw = r.rev ?? r.revision ?? r.version ?? (typeof r.id === "string" && /^R\d+$/.test(r.id) ? r.id.slice(1) : null);
      return raw !== null && raw !== undefined && /^(0|[1-9]\d*)$/.test(String(raw)) && Number(raw) === target;
    });
    const snapshot = current || old;
    return snapshot && Array.isArray(snapshot.items) ? snapshot : null;
  };
  const datePlusMonths = (date, months) => {
    const d = new Date(`${date}T12:00:00`);
    const originalDay = d.getDate();
    d.setDate(1);
    d.setMonth(d.getMonth() + months);
    const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(originalDay, last));
    return d.toISOString().slice(0, 10);
  };
  const materialLines = q => (q.acceptedItems || q.items || []).filter(item => item.itemType === "物料" && Number(item.qty) > 0);

  function warehousePayload(mr) {
    const remoteMrId = mr.remoteMrId || `MR-DEMO-${mr.quotationId}-${today().replaceAll("-", "")}`;
    return {
      sourceSystem: "EC 工單原型",
      sourceRecordId: remoteMrId,
      idempotencyKey: `EC-MR:${mr.id}`,
      quotationId: mr.quotationId,
      quotationRevision: mr.acceptedRevision,
      ticketId: mr.ticketId || "",
      stockPreparationId: mr.spId || "",
      customerName: mr.customerName || "",
      contractTotal: Number(mr.contractTotal || 0),
      requestStatus: mr.status,
      requestedAt: mr.createdAt,
      materials: mr.lines.map(line => ({
        lineNo: line.id,
        name: line.name,
        specification: line.spec,
        unit: line.unit,
        quantity: line.qty,
        code: warehouseProducts.find(p => String(p.code) === String(line.name))?.code || line.code || `DEMO-${mr.quotationId}-${line.id}`,
        category: line.category || "演示材料",
        brand: line.brand || "Demo",
        unitPrice: Number(line.unitPrice || 0),
        amount: Number(line.amount || (Number(line.qty) * Number(line.unitPrice || 0)))
      }))
    };
  }

  /*
   * 仓库通适配层通过同源本地代理写入真实宜搭 MR 表单。
   * 代理只写入 MR-DEMO 演示记录，并在创建前按 MR 号码回查去重。
   */
  async function syncMaterialRequestToWarehouseTong(mr, options = {}) {
    if (!mr) return null;
    if (mr.warehouseSync?.status === "已同步" && !options.force) return mr.warehouseSync;
    const payload = warehousePayload(mr);
    const startedAt = new Date().toLocaleString("zh-HK");
    mr.remoteMrId = payload.sourceRecordId;
    mr.warehouseSync = {
      ...(mr.warehouseSync || {}),
      targetApp: WAREHOUSE_APP,
      mode: WAREHOUSE_SYNC_MODE,
      status: "同步中",
      idempotencyKey: payload.idempotencyKey,
      lastAttemptAt: startedAt,
      payload
    };
    saveDataToLocalStorage();
    render();
    try {
      const response = await fetch("/api/warehouse-tong/material-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const receipt = await response.json().catch(() => ({}));
      if (!response.ok || !receipt.success || !receipt.formInstId) {
        throw new Error(receipt.message || `宜搭接口返回 ${response.status}`);
      }
      const syncedAt = new Date().toLocaleString("zh-HK");
      mr.warehouseSync = {
        ...mr.warehouseSync,
        status: "已同步",
        externalRecordId: receipt.formInstId,
        remoteMrId: receipt.mrId,
        remoteStatus: receipt.status,
        verifiedMaterialCount: receipt.verifiedMaterialCount,
        workbenchUrl: receipt.workbenchUrl,
        syncedAt,
        errorMessage: ""
      };
      if (!warehouseSyncLogs.some(log => log.idempotencyKey === payload.idempotencyKey && log.status === "已同步")) {
        warehouseSyncLogs.unshift({
          id: `WS-${Date.now()}-${warehouseSyncLogs.length + 1}`,
          mrId: mr.id,
          remoteMrId: receipt.mrId,
          quotationId: mr.quotationId,
          targetApp: WAREHOUSE_APP,
          mode: WAREHOUSE_SYNC_MODE,
          status: "已同步",
          idempotencyKey: payload.idempotencyKey,
          externalRecordId: receipt.formInstId,
          syncedAt
        });
      }
      saveDataToLocalStorage();
      render();
      toast(`已寫入真實倉庫通：${receipt.formInstId}`, "success");
      return mr.warehouseSync;
    } catch (error) {
      mr.warehouseSync = {
        ...mr.warehouseSync,
        status: "同步失敗",
        errorMessage: error.message || String(error)
      };
      saveDataToLocalStorage();
      render();
      toast(`倉庫通同步失敗：${mr.warehouseSync.errorMessage}`, "error");
      return mr.warehouseSync;
    }
  }
  // SOURCE-022最新说明按服务阶段分流，不以物料数量或存在报价本身判定。
  resolvePaperTypeByMaterial = function (ticket) {
    return requiresCompletionPaper(ticket)
      ? {type:"完工單",reason:"關聯報價已中單，交完工紙CP，先交主管核對"}
      : {type:"服務報告",reason:"無成交報價，交Service Report"};
  };

  function createMr(q, options = {}) {
    if (quoteMr(q)) {
      const existing = quoteMr(q);
      if (options.sync !== false && existing.warehouseSync?.status !== "已同步") syncMaterialRequestToWarehouseTong(existing);
      return existing;
    }
    const lines = materialLines(q);
    if (!lines.length) return null;
    const mr = {
      id: `MR-${q.id}`,
      quotationId: q.id,
      acceptedRevision: q.acceptedRevision,
      ticketId: q.ticketId || q.sourceTicketId || "",
      customerName: q.customerName || "",
      contractTotal: Number(q.acceptedTotalAmount ?? (q.totalAmount || q.amount || 0)),
      // SOURCE-022 用户2026-10-14允许演示申请直接完成；旧status仍是材料状态，不据此放行施工。
      requestStatus: "已完成",
      requestStatusMode: "DEMO",
      status: "待備貨",
      createdAt: new Date().toLocaleString("zh-HK"),
      lines: lines.map((item, index) => ({
        id: index + 1, name: item.name || "", spec: item.spec || "", unit: item.unit || "件",
        qty: Number(item.qty), unitPrice: Number(item.unitPrice || 0), amount: Number(item.amount || 0), preparedQty: 0
      }))
    };
    materialRequests.unshift(mr);
    q.mrId = mr.id;
    const sp = createSpFromQuotation(q.id);
    if (sp) { sp.mrId = mr.id; mr.spId = sp.id; }
    saveDataToLocalStorage();
    if (options.sync !== false) syncMaterialRequestToWarehouseTong(mr);
    return mr;
  }

  function planContractLink(ticket, quote, plan) {
    const customerId = ticket?.customerId || quote?.customerId || plan?.customerId;
    const customer = customers.find(item => item.id === customerId);
    return {
      contractId: ticket?.contractId || quote?.contractId || plan?.contractId || "",
      contractNo: ticket?.ecContractNo || ticket?.contractNo || quote?.ecContractNo || quote?.contractNo
        || plan?.contractNo || customer?.contractNo || ""
    };
  }

  function maintenanceContractProgress(contract) {
    const name = value => String(value || "").trim().toLowerCase();
    const contractNo = normalizeContractNo(contract.ecContractNo || contract.contractNo || contract.jobCode);
    const matches = maintenancePlans.filter(plan => {
      const q = findQuote(plan.quotationId);
      const ticket = (plan.visits || []).map(visit => ticketById(visit.ticketId)).find(Boolean);
      const link = planContractLink(ticket, q, plan);
      if (link.contractId) return String(link.contractId) === String(contract.id);
      if (!contractNo || normalizeContractNo(link.contractNo) !== contractNo) return false;
      const customerId = plan.customerId || ticket?.customerId || q?.customerId;
      const customerName = plan.customerName || ticket?.customer || q?.customerName;
      const customer = customerId && customers.find(item => item.id === customerId);
      return contract.customerId && customerId ? String(contract.customerId) === String(customerId)
        : Boolean(name(contract.customer)) && [customerName, customer?.nameZh, customer?.nameEn].some(value => name(value) === name(contract.customer));
    });
    const visits = matches.flatMap(plan => plan.visits || []);
    const completed = visits.filter(visit => visit.status === "已完成");
    const visitTime = visit => Date.parse(visit.completedAt) || Date.parse(visit.confirmedAt)
      || Date.parse(visit.dateTime) || Date.parse(visit.dueDate) || 0;
    const latest = completed.filter(visit => visit.serviceReportNo).sort((a, b) => visitTime(b) - visitTime(a))[0];
    return {
      total: visits.length,
      completed: completed.length,
      latestSR: latest ? `SR-${String(latest.serviceReportNo).replace(/^SR-/i, "")}` : "",
      planIds: matches.map(plan => plan.id)
    };
  }

  function refreshMaintenancePlanVisits(syncTickets = true) {
    const next = syncTickets ? ecMaintenanceSync.refresh(tickets) : ecMaintenanceSync.read();
    const changed = JSON.stringify(maintenancePlans) !== JSON.stringify(next);
    maintenancePlans = next;
    return changed;
  }

  function createMaintenancePlan(q) {
    if (quotePlan(q)) return quotePlan(q);
    const every = Number(q.acceptedServiceEveryMonths || q.serviceEveryMonths);
    const contractStart = q.acceptedContractStart || q.contractStart;
    const contractEnd = q.acceptedContractEnd || q.contractEnd;
    if (!Number.isInteger(every) || every < 1 || !contractStart || !contractEnd || contractEnd < contractStart) return null;
    const visits = [];
    for (let date = contractStart, i = 1; date <= contractEnd && i <= 120; date = datePlusMonths(contractStart, every * i), i++) {
      visits.push({ id: `${q.id}-M-${String(i).padStart(2, "0")}`, dueDate: date, status: "待排期", ticketId: "" });
    }
    const plan = {
      id: `MP-${q.id}`, quotationId: q.id, acceptedRevision: q.acceptedRevision,
      customerId: q.customerId || "", customerName: q.customerName || "", area: q.area || "",
      serviceEveryMonths: every, contractStart, contractEnd,
      ...planContractLink(null, q),
      createdAt: today(), visits
    };
    maintenancePlans.unshift(plan);
    q.maintenancePlanId = plan.id;
    saveDataToLocalStorage();
    return plan;
  }

  // 主管多期排程確認後，把排程結果寫入／更新整期保養計劃
  function recordMaintenanceSchedule(ticket, rows, intervalMonths) {
    const q = findQuote(ticket.quotationId) || (ticket.sourceQuotationId ? findQuote(ticket.sourceQuotationId) : null);
    const baseId = q ? q.id : ticket.id;
    const planId = `MP-${baseId}`;
    let plan = maintenancePlans.find(p => p.id === planId) || (q ? quotePlan(q) : null);
    const visits = rows.map((r, i) => ({
      id: `${baseId}-M-${String(i + 1).padStart(2, "0")}`,
      no: i + 1,
      dueDate: String(r.dateTime || "").slice(0, 10),
      dateTime: r.dateTime || "",
      master: r.master || "",
      status: i === 0 ? (ticket.status || "待確認") : "待排期",
      ticketId: i === 0 ? ticket.id : ""
    }));
    if (plan) {
      Object.assign(plan, {
        quotationId: q ? q.id : plan.quotationId || "",
        acceptedRevision: ticket.acceptedRevision ?? plan.acceptedRevision,
        customerId: ticket.customerId || plan.customerId || "",
        customerName: ticket.customer || plan.customerName || "",
        area: ticket.area || plan.area || "",
        serviceEveryMonths: intervalMonths,
        contractStart: visits[0]?.dueDate || "",
        contractEnd: visits[visits.length - 1]?.dueDate || "",
        visits,
        updatedAt: today()
      });
    } else {
      plan = {
        id: planId,
        quotationId: q ? q.id : "",
        acceptedRevision: ticket.acceptedRevision ?? 0,
        customerId: ticket.customerId || "",
        customerName: ticket.customer || "",
        area: ticket.area || "",
        serviceEveryMonths: intervalMonths,
        contractStart: visits[0]?.dueDate || "",
        contractEnd: visits[visits.length - 1]?.dueDate || "",
        createdAt: today(),
        visits,
        source: "多期排程"
      };
      maintenancePlans.unshift(plan);
    }
    Object.assign(plan, planContractLink(ticket, q, plan));
    ticket.maintenancePlanId = plan.id;
    ticket.maintenanceVisitId = visits[0]?.id || "";
    if (q) q.maintenancePlanId = plan.id;
    // 期次 id 回寫到 maintenanceVisits，方便到期建單時同步計劃狀態
    if (Array.isArray(ticket.maintenanceVisits)) {
      ticket.maintenanceVisits.forEach((visit, i) => {
        if (visits[i + 1]) visit.planVisitId = visits[i + 1].id;
      });
    }
    saveDataToLocalStorage();
    return plan;
  }

  function confirmWon(q, form) {
    if (q.isInstantRepair) return false;
    if (state.role !== "QUO" && state.role !== "ADMIN") { toast("由報價組確認中單", "error"); return false; }
    if (isOrdinaryCallP(q) && (state.role !== "QUO" || !q.owner || currentRole().name !== q.owner)) { toast("只有此報價負責人可確認 CALL 報價中單", "error"); return false; }
    if (q.status === "已中單" && q.customerAcceptedAt) { toast("此成交版本已確認，沒有重複生成", "error"); return false; }
    if (!["M", "P", "M+P"].includes(q.category)) { toast("請先在報價階段設定 M／P／M+P 類別", "error"); return false; }
    if (q.status === "待報價") { toast("請先完成報價內容並保存後再標記中單", "error"); return false; }
    if (q.status !== "報價中") { toast("只有報價中的報價可標記中單", "error"); return false; }
    const acceptedAt = form.elements.customerAcceptedAt.value;
    const acceptanceNote = form.elements.acceptanceNote.value.trim();
    if (!acceptedAt || !acceptanceNote) { toast("請記錄客戶接受日期及依據", "error"); return false; }
    const confirmationFiles = Array.from(form.elements.customerConfirmationFile?.files || []);
    if (isM(q) && (!Number.isInteger(Number(q.serviceEveryMonths)) || Number(q.serviceEveryMonths) < 1 || !q.contractStart || !q.contractEnd || q.contractEnd < q.contractStart)) {
      toast("M 報價須先設定服務週期及合約期間", "error"); return false;
    }
    const gated = isOrdinaryCallP(q);
    const revisionInput = form.elements.acceptedRevision;
    const snapshot = gated ? revisionSnapshot(q, revisionInput?.value) : q;
    if (gated && !snapshot) { toast("請選擇有效的客戶接受報價版本", "error"); return false; }
    const selectedTotal = snapshot ? (snapshot.totalAmount ?? snapshot.amount) : undefined;
    if (gated && (selectedTotal === null || !["number", "string"].includes(typeof selectedTotal) || String(selectedTotal).trim() === "" || !Number.isFinite(Number(selectedTotal)))) { toast("所選報價版本總額無效，暫不能確認", "error"); return false; }
    const acceptedItems = clone(snapshot.items || []);
    const selectors = [...form.querySelectorAll("[data-final-item-type]")];
    if (selectors.some(select => !select.value) || (gated && selectors.length !== acceptedItems.length)) { toast("請逐項區分報價物料與服務", "error"); return false; }
    selectors.forEach(select => { const item = acceptedItems[Number(select.dataset.finalItemType)]; if (item) item.itemType = select.value; });
    if (!gated) selectors.forEach(select => { const item = q.items[Number(select.dataset.finalItemType)]; if (item) item.itemType = select.value; });
    q.customerAcceptedAt = acceptedAt;
    q.acceptanceNote = acceptanceNote;
    q.acceptedRevision = gated ? Number(revisionInput.value) : Number(q.revision || 0);
    q.acceptedItems = acceptedItems;
    if (gated) {
      q.acceptedTotalAmount = Number(selectedTotal);
    }
    if (isM(q)) {
      q.acceptedServiceEveryMonths = Number(q.serviceEveryMonths);
      q.acceptedContractStart = q.contractStart;
      q.acceptedContractEnd = q.contractEnd;
    }
    q.acceptedByQuotationTeam = currentRole().name;
    q.wonAt = new Date().toLocaleString("zh-HK");
    q.customerOrder = form.elements.customerOrder.value.trim();
    if (confirmationFiles.length) {
      const uploadedAt = new Date().toLocaleString("zh-HK");
      q.customerConfirmationFiles = confirmationFiles.map(file => ({
        name: file.name,
        size: file.size,
        type: file.type || "",
        uploadedAt
      }));
      // 兼容既有單檔欄位
      q.customerConfirmationFile = q.customerConfirmationFiles[0];
    }
    if (q.sourceTenderId || q.tenderNo) q.bidStatus = "已中標";
    q.status = "已中單";
    if (materialLines(q).length) createMr(q);
    else q.materialReadiness = "無需物料";
    // 整期保養計劃不再於中單時自動生成；改由主管多期排程確認時記錄
    if (!q.history) q.history = [];
    q.history.push({ action: "客戶接受並中單", time: q.wonAt, actor: currentRole().name,
      changes: `R${q.acceptedRevision} · ${q.category} · ${acceptanceNote}` });
    notifyFinForWonQuotation(q);
    notifyQuotationCategory(q, "已確認中單");
    saveDataToLocalStorage();
    const mr = q.mrId ? findMr(q.mrId) : null;
    const syncText = mr ? `，正在同步${WAREHOUSE_APP}` : "";
    toast(`已確認 R${q.acceptedRevision} 中單${q.mrId ? `，MR ${q.mrId}` : ""}${syncText}`, "success");
    render();
    return true;
  }

  markQuotationWon = function (id) {
    const q = findQuote(id);
    if (!q || q.isInstantRepair) return;
    if (isOrdinaryCallP(q) && (state.role !== "QUO" || !q.owner || currentRole().name !== q.owner)) { toast("只有此報價負責人可確認 CALL 報價中單", "error"); return; }
    const tender = q.sourceTenderId ? tenders.find(t => t.id === q.sourceTenderId) : null;
    const gated = isOrdinaryCallP(q);
    const versionOptions = (() => {
      const versions = [...(Array.isArray(q.revisions) ? q.revisions : []).map(r => r.rev ?? r.revision ?? r.version ?? (typeof r.id === "string" && /^R\d+$/.test(r.id) ? r.id.slice(1) : null)), q.revision ?? 0]
        .filter(v => v !== null && v !== undefined && /^(0|[1-9]\d*)$/.test(String(v)));
      return [...new Set(versions.map(Number))].sort((a, b) => a - b);
    })();
    const renderItems = items => (items || []).map((item, i) => `<div class="rem-item"><div class="rem-item-copy"><strong>${safe(item.name || `明細 ${i+1}`)}</strong><span>數量：${safe(item.qty || 1)}${item.unit ? ` · ${safe(item.unit)}` : ""}</span></div><label class="rem-item-select"><span>類型</span><select data-final-item-type="${i}"><option value="">請選擇類型</option><option value="物料" ${item.itemType === "物料" ? "selected" : ""}>物料</option><option value="服務" ${item.itemType === "服務" ? "selected" : ""}>服務／工時</option></select></label></div>`).join("") || '<p class="muted rem-empty-items">此報價無明細，不生成 MR。</p>';
    const modal = document.createElement("div");
    modal.className = "um-modal-overlay";
    modal.innerHTML = `<div class="um-modal rem-won-modal"><div class="um-modal-head"><div><h2>客戶接受最終報價</h2><p class="rem-modal-sub">${safe(id)} · 請記錄客戶確認資料</p></div><button class="um-modal-close" data-rem-close aria-label="關閉">×</button></div>
      <form data-rem-won-form="${safe(id)}" class="rem-won-form">
        <div class="rem-won-scroll">
        <div class="rem-note"><span>成交版本</span><strong data-accepted-version-label>${gated ? "請選擇客戶接受版本" : safe(generateOurRef(Number(q.revision || 0)))}</strong><span>類別</span><strong>${safe(q.category || "未設定")}</strong>${tender ? `<span>標書</span><strong>${safe(tender.id)}</strong>` : ""}</div>
        ${gated ? `<label class="rem-won-field rem-won-field-full"><span>客戶接受報價版本 <span style="color:var(--danger);">*</span></span><select name="acceptedRevision" required><option value="">請選擇客戶接受版本</option>${versionOptions.map(v => `<option value="${v}">R${v}</option>`).join("")}</select></label>` : ""}
        <div class="rem-won-field-grid">
          <label class="rem-won-field"><span>客戶接受日期 <span style="color:var(--danger);">*</span></span><input type="date" name="customerAcceptedAt" value="${today()}" required></label>
          <label class="rem-won-field"><span>客戶訂單號（如有）</span><input name="customerOrder" value="${safe(q.customerOrder || "")}" placeholder="可選填"></label>
        </div>
        <div class="rem-won-field rem-won-field-full">
          <span id="remWonConfirmationLabel" class="rem-file-label">客戶確認文件（選填，支援多檔）</span>
          <div class="rem-file-control">
            <input id="remWonConfirmationFile" type="file" name="customerConfirmationFile" accept="image/*,.pdf" multiple hidden>
            <button type="button" class="secondary-btn" data-rem-choose-file aria-describedby="remWonConfirmationLabel">選擇檔案</button>
            <button type="button" class="secondary-btn" data-rem-clear-file disabled>清除文件</button>
          </div>
          <small class="muted" data-rem-file-status aria-live="polite"></small>
          <ul class="rem-file-list" data-rem-file-list hidden></ul>
        </div>
        <label class="rem-won-field rem-won-field-full"><span>客戶接受依據／回覆紀錄 <span style="color:var(--danger);">*</span></span><textarea name="acceptanceNote" required placeholder="記錄郵件、訂單或確認方式；原型不代替真實憑證"></textarea></label>
        <section class="rem-final-section">
          <div class="rem-final-head"><div><h3>最終成交版明細</h3><p>請逐項標記材料或服務；只有材料行會生成 MR。</p></div><span class="rem-final-badge" data-final-item-count>${gated ? "0" : (q.items || []).length} 項</span></div>
          <div class="rem-final-list" data-final-item-list>${gated ? "" : renderItems(q.items || [])}</div>
        </section>
        </div>
        <div class="rem-won-footer">
        <div class="rem-won-error" data-rem-won-error style="display:none;color:var(--danger);font-size:12px;margin:8px 0 0;"></div>
        <div class="rem-actions"><button type="submit" class="primary-btn">確認中單</button></div>
        </div>
      </form></div>`;
    document.body.appendChild(modal);
    modal.querySelectorAll("[data-rem-close]").forEach(button => button.addEventListener("click", () => modal.remove()));
    const wonForm = modal.querySelector("form");
    if (gated) wonForm.elements.acceptedRevision.addEventListener("change", () => {
      const revision = wonForm.elements.acceptedRevision.value;
      const snapshot = revisionSnapshot(q, revision);
      wonForm.querySelector("[data-final-item-list]").innerHTML = snapshot ? renderItems(snapshot.items) : "";
      wonForm.querySelector("[data-final-item-count]").textContent = `${snapshot?.items?.length || 0} 項`;
      wonForm.querySelector("[data-accepted-version-label]").textContent = snapshot ? `R${revision}` : "請選擇客戶接受版本";
    });
    const confirmationFileInput = wonForm.elements.customerConfirmationFile;
    const clearFileButton = wonForm.querySelector("[data-rem-clear-file]");
    wonForm.querySelector("[data-rem-choose-file]").addEventListener("click", () => confirmationFileInput.click());
    const fileList = wonForm.querySelector("[data-rem-file-list]");
    const fileStatus = wonForm.querySelector("[data-rem-file-status]");
    const savedFiles = Array.isArray(q.customerConfirmationFiles) && q.customerConfirmationFiles.length
      ? q.customerConfirmationFiles
      : (q.customerConfirmationFile?.name ? [q.customerConfirmationFile] : []);
    const fileHelpText = "上傳客戶確認郵件、PO 或簽回文件；原型只記錄檔名";
    // 同一彈窗內多次選擇時累積檔案，避免後一次選擇覆蓋前一次
    let pendingFiles = [];
    const updateConfirmationFileStatus = () => {
      const files = pendingFiles.length ? pendingFiles : savedFiles;
      fileStatus.textContent = pendingFiles.length
        ? `已選擇 ${pendingFiles.length} 個檔案`
        : savedFiles.length ? `已上傳 ${savedFiles.length} 個檔案（可重新選擇替換）` : fileHelpText;
      fileList.replaceChildren(...files.map(file => {
        const item = document.createElement("li");
        item.textContent = file.name;
        return item;
      }));
      fileList.hidden = !files.length;
      clearFileButton.disabled = pendingFiles.length === 0;
    };
    updateConfirmationFileStatus();
    confirmationFileInput.addEventListener("change", () => {
      Array.from(confirmationFileInput.files || []).forEach(file => {
        const exists = pendingFiles.some(item => item.name === file.name && item.size === file.size && item.lastModified === file.lastModified);
        if (!exists) pendingFiles.push(file);
      });
      const transfer = new DataTransfer();
      pendingFiles.forEach(file => transfer.items.add(file));
      confirmationFileInput.files = transfer.files;
      updateConfirmationFileStatus();
    });
    clearFileButton.addEventListener("click", () => {
      pendingFiles = [];
      confirmationFileInput.value = "";
      updateConfirmationFileStatus();
    });
    wonForm.addEventListener("submit", event => {
      event.preventDefault();
      if (confirmWon(q, event.currentTarget)) {
        modal.remove();
        return;
      }
      const errorEl = wonForm.querySelector("[data-rem-won-error]");
      if (errorEl) {
        const message = document.querySelector("#toast")?.textContent || "未能確認中單，請檢查必填欄位";
        errorEl.style.display = "block";
        errorEl.textContent = message;
      }
    });
    // 原生必填驗證未通過時不會觸發 submit 事件，補上明確提示與聚焦，
    // 否則按下「確認中單」會看似完全無反應（狀態不會有任何變化）
    const wonSubmitBtn = wonForm.querySelector('button[type="submit"]');
    if (wonSubmitBtn) {
      wonSubmitBtn.addEventListener("click", () => {
        if (wonForm.checkValidity()) return;
        const invalid = wonForm.querySelector(":invalid");
        const labelText = invalid
          ? (invalid.closest("label")?.querySelector("span")?.textContent || invalid.getAttribute("name") || "")
          : "";
        const message = labelText ? `請先完成必填欄位：${labelText}` : "請先完成必填欄位";
        toast(message, "error");
        const errorEl = wonForm.querySelector("[data-rem-won-error]");
        if (errorEl) { errorEl.style.display = "block"; errorEl.textContent = message; }
        if (invalid && typeof invalid.focus === "function") invalid.focus();
      });
      // 補齊必填後即時清除行內錯誤
      wonForm.addEventListener("input", () => {
        if (!wonForm.checkValidity()) return;
        const errorEl = wonForm.querySelector("[data-rem-won-error]");
        if (errorEl) { errorEl.style.display = "none"; errorEl.textContent = ""; }
      });
    }
  };
  const originalUpdateQuoteStatus = updateQuotationStatus;
  updateQuotationStatus = function (form, id) {
    if (findQuote(id)?.isInstantRepair) return;
    if (form.get("newStatus") === "已中單") { markQuotationWon(id); return; }
    originalUpdateQuoteStatus(form, id);
  };

  /* 已中标 Tender 只建立/关联后续报价任务；不能代替客户接受及 QUO 中单。 */
  const originalTenderStatus = updateTenderStatus;
  updateTenderStatus = async function (id, newStatus) {
    if (newStatus !== "已中標") return originalTenderStatus(id, newStatus);
    const t = tenders.find(item => item.id === id);
    if (!t || t.status === newStatus || !(await confirmTenderWin(t)) || !tenders.includes(t)) return;
    t.status = "已中標";
    t.resultDate ||= today();
    const existing = tenderLinkedQuotation(t);
    if (existing) {
      t.relatedQuotationId = existing.id;
      existing.sourceTenderId ||= id;
      existing.category ||= t.tenderCategory || "";
      existing.tenderNo ||= id;
    } else {
      // 透過「新建標書」建立的標書可能尚未關聯報價：先彈窗詢問是否立即創建報價
      const wantCreate = await showConfirmDialog({
        title: "創建報價",
        message: `標書「${t.projectName || t.id}」尚未關聯報價。是否立即創建報價？選擇「否」則可稍後在報價管理中手動創建並關聯。`,
        confirmText: "是，創建報價",
        cancelText: "否，稍後手動創建"
      });
      if (wantCreate) createQuotationFromTender(t);
    }
    notifyTenderWon(t);
    saveDataToLocalStorage();
    state.selectedTenderId = null;
    toast("標書已中標；請由報價組完成客戶接受及中單確認", "success");
    render();
  };

  window.addEventListener("storage", event => {
    if (event.key !== "ecinfo_material_requests") return;
    materialRequests = read("ecinfo_material_requests", []);
    if (state.view === "pc" && state.page === "procurement"
      && !document.querySelector(".um-modal-overlay, .dispatch-modal-overlay, .wo-drawer")) render();
  });

  const TENDER_MR_SOURCE = "標書中標無報價申料（細則待客戶 C-02 確認）";

  function showTenderMaterialRequest(mr) {
    openFinDetailModal({
      title: "標書物料申請",
      body: `<p><strong>${safe(mr.id)}</strong> · ${safe(mr.sourceTenderId)}</p>
        <p>${safe(mr.projectName)} · ${safe(mr.customerName)}</p><p>${safe(TENDER_MR_SOURCE)}</p>
        <div class="pc-table-wrapper"><table class="pc-table"><thead><tr><th>物料</th><th>數量</th></tr></thead>
          <tbody>${mr.lines.map(line => `<tr><td>${safe(line.name)}</td><td>${safe(line.qty)}</td></tr>`).join("")}</tbody>
        </table></div>`
    });
  }

  function openTenderMaterialRequest(tender) {
    const existing = materialRequests.find(mr => mr.sourceTenderId === tender.id && mr.source === TENDER_MR_SOURCE);
    if (existing) { showTenderMaterialRequest(existing); return; }
    const modal = document.createElement("div");
    modal.className = "um-modal-overlay";
    modal.innerHTML = `
      <section class="um-modal" role="dialog" aria-modal="true" aria-label="無報價申料（MR）">
        <div class="um-modal-head"><h2>無報價申料（MR）</h2><button type="button" class="um-modal-close" data-mr-cancel aria-label="關閉">×</button></div>
        <p>${safe(tender.id)} · ${safe(tender.projectName || "")}</p>
        <p class="muted">${safe(TENDER_MR_SOURCE)}</p>
        <form data-tender-mr-form>
          <div data-mr-lines></div>
          <button type="button" class="secondary-btn" data-mr-add>新增物料</button>
          <div class="um-modal-actions"><button type="button" class="secondary-btn" data-mr-cancel>取消</button><button type="submit" class="primary-btn">提交申料</button></div>
        </form>
      </section>`;
    const list = modal.querySelector("[data-mr-lines]");
    const addLine = () => {
      const row = document.createElement("div");
      row.className = "um-form-grid";
      row.innerHTML = `<label class="field">物料<input name="material" required></label>
        <label class="field">數量<input name="quantity" type="number" min="0.01" step="0.01" value="1" required></label>
        <div><button type="button" class="secondary-btn" data-mr-remove>移除物料</button></div>`;
      list.appendChild(row);
      row.querySelector("[data-mr-remove]").addEventListener("click", () => {
        if (list.children.length === 1) return;
        row.remove();
      });
    };
    addLine();
    modal.querySelector("[data-mr-add]").addEventListener("click", addLine);
    modal.querySelectorAll("[data-mr-cancel]").forEach(button => button.addEventListener("click", () => modal.remove()));
    modal.addEventListener("click", event => { if (event.target === modal) modal.remove(); });
    modal.querySelector("form").addEventListener("submit", event => {
      event.preventDefault();
      if (tender.status !== "已中標" || !["TENDER", "ADMIN"].includes(state.role)) return;
      const fields = new FormData(event.target);
      const quantities = fields.getAll("quantity");
      const lines = fields.getAll("material").map((value, index) => ({
        id: index + 1, name: String(value).trim(), qty: Number(quantities[index]), unit: "件", preparedQty: 0
      }));
      if (!lines.length || lines.some(line => !line.name || !Number.isFinite(line.qty) || line.qty <= 0)) {
        toast("請填寫物料名稱及有效數量", "error");
        return;
      }
      const latest = read("ecinfo_material_requests", materialRequests);
      const duplicate = latest.find(mr => mr.sourceTenderId === tender.id && mr.source === TENDER_MR_SOURCE);
      if (duplicate) { modal.remove(); showTenderMaterialRequest(duplicate); return; }
      const mr = {
        id: `MR-TENDER-${tender.id}`, source: TENDER_MR_SOURCE, sourceTenderId: tender.id,
        projectName: tender.projectName || "", customerId: tender.customerId || "", customerName: tender.client || "",
        requestStatus: "待採購跟進", requestStatusMode: "LOCAL", status: "待採購跟進",
        createdAt: new Date().toISOString(), createdBy: currentRole().name, lines
      };
      materialRequests = [mr, ...latest];
      tender.materialRequestId = mr.id;
      saveDataToLocalStorage();
      modal.remove();
      toast(`已建立物料申請 ${mr.id}`, "success");
    });
    document.body.appendChild(modal);
  }

  function renderTenderMaterialRequests() {
    const rows = materialRequests.filter(mr => mr.source === TENDER_MR_SOURCE);
    if (!rows.length) return "";
    return `<section class="pc-section" aria-label="物料申請"><h2>物料申請</h2>
      <div class="pc-table-wrapper"><table class="pc-table"><thead><tr><th>MR 編號</th><th>來源標書</th><th>客戶</th><th>來源</th><th>狀態</th></tr></thead>
        <tbody>${rows.map(mr => `<tr><td><button type="button" class="link-btn" data-tender-mr-view="${safe(mr.id)}">${safe(mr.id)}</button></td><td>${safe(mr.sourceTenderId)}</td><td>${safe(mr.customerName)}</td><td>${safe(mr.source)}</td><td>${safe(mr.status)}</td></tr>`).join("")}</tbody>
      </table></div></section>`;
  }

  document.addEventListener("click", event => {
    const button = event.target.closest("[data-tender-create-quote],[data-tender-linked-quotation],[data-tender-material-request],[data-tender-mr-view]");
    if (!button) return;
    if (button.dataset.tenderMrView) {
      const mr = findMr(button.dataset.tenderMrView);
      if (mr?.source === TENDER_MR_SOURCE && hasPagePermission(state.role, "procurement")) showTenderMaterialRequest(mr);
      return;
    }
    if (!["TENDER", "ADMIN"].includes(state.role)) return;
    if (button.dataset.tenderLinkedQuotation) {
      state.page = "quotations";
      quotationState.editMode = false;
      quotationState.revisionMode = false;
      openQuotationDrawer(button.dataset.tenderLinkedQuotation);
      return;
    }
    const tender = tenders.find(item => item.id === (button.dataset.tenderCreateQuote || button.dataset.tenderMaterialRequest));
    if (tender?.status !== "已中標") return;
    if (button.dataset.tenderCreateQuote) {
      createQuotationFromTender(tender);
      render();
    } else {
      openTenderMaterialRequest(tender);
    }
  });

  window.ecRemediation = { get materialRequests() { return materialRequests; }, get maintenancePlans() { return maintenancePlans; },
    maintenanceContractProgress, refreshMaintenancePlanVisits, renderTenderMaterialRequests,
    get warehouseSyncLogs() { return warehouseSyncLogs; },
    createMr, createMaintenancePlan, recordMaintenanceSchedule, findMr, findPlan, warehousePayload, syncMaterialRequestToWarehouseTong };

  /* 报价阶段维护服务周期；Billing Cycle 仍归财务模块，二者互不读取。 */
  const cycleFields = q => `<div class="wo-detail-section" data-maintenance-schedule-fields>
    <div class="wo-detail-card"><h4>保養合約期／頻次</h4><div class="wo-detail-grid">
      ${renderMaintenanceScheduleInputs(q, "width:100%;height:34px;padding:0 10px;border:1px solid var(--line);border-radius:6px;background:var(--panel);color:var(--text);")}
    </div><p class="muted">這是合約期與保養頻次，不是派工排程；實際師傅與日期由主管安排。</p></div></div>`;
  const originalQuoteEditForm = renderQuotationEditForm;
  renderQuotationEditForm = function (q) {
    return originalQuoteEditForm(q).replace('<div class="qm-detail-tab-panel active" role="tabpanel" data-qm-detail-panel="quote">', `<div class="qm-detail-tab-panel active" role="tabpanel" data-qm-detail-panel="quote">${cycleFields(q)}`);
  };
  function copyCycle(q, form) {
    if (!q || !form.has("serviceEveryMonths")) return;
    q.serviceEveryMonths = Number(form.get("serviceEveryMonths")) || null;
    q.contractStart = form.get("contractStart") || "";
    q.contractEnd = form.get("contractEnd") || "";
    saveDataToLocalStorage();
  }
  const originalSaveQuote = saveQuotation;
  saveQuotation = function (form, isEdit = false, id = null) {
    const result = originalSaveQuote(form, isEdit, id);
    if (result === false) return false;
    copyCycle(findQuote(id || form.get("id")), form);
    render();
    return result;
  };
  const originalSaveQuoteEdit = saveQuotationEdit;
  saveQuotationEdit = function (form, id, isRevision) {
    if (originalSaveQuoteEdit(form, id, isRevision) === false) return false;
    copyCycle(findQuote(id), form);
    render();
  };

  const originalQuoteDrawer = renderQuotationDrawer;
  renderQuotationDrawer = function (q) {
    const html = originalQuoteDrawer(q);
    if (!q || q.isInstantRepair || quotationState.editMode) return html;
    const mr = quoteMr(q);
    const materialPanel = mr ? `<div class="wo-detail-section"><div class="wo-detail-card">
      <h4>材料申請與備齊</h4><div class="wo-detail-grid">
        <div class="wo-detail-item"><span class="wo-detail-label">材料申請單</span><span class="wo-detail-value">${safe(mr.id)}</span></div>
        <div class="wo-detail-item"><span class="wo-detail-label">MR 申請狀態</span><span class="wo-detail-value">${safe(mr.requestStatus || "未記錄審批結果")}${mr.requestStatusMode === "DEMO" ? "（演示）" : ""}</span></div>
        <div class="wo-detail-item"><span class="wo-detail-label">材料狀態</span><span class="wo-detail-value">${safe(mr.status || "未記錄")}</span></div>
      </div>
    </div></div>` : "";
    const customerPanel = `<div class="wo-detail-section"><div class="wo-detail-card"><h4>客戶信息</h4><div class="wo-detail-grid">
      <div class="wo-detail-item"><span class="wo-detail-label">客戶名稱</span><span class="wo-detail-value">${safe(q.customerName || "未設定")}</span></div>
      <div class="wo-detail-item"><span class="wo-detail-label">客戶編號</span><span class="wo-detail-value" style="color:var(--primary);font-weight:600;">${safe(q.customerId || "未設定")}</span></div>
    </div></div></div>`;
    // 上次同步失敗時顯示具體原因，方便手動重試
    const warehouseError = mr && mr.warehouseSync?.errorMessage
      ? `<p class="rem-warning">上次同步失敗：${safe(mr.warehouseSync.errorMessage)}</p>` : "";
    const warehousePanel = mr ? `<div class="wo-detail-section"><div class="wo-detail-card rem-card rem-warehouse-card">
      <div class="wo-detail-card-heading"><h4>倉庫通同步</h4><span class="tag ${mr.warehouseSync?.status === "已同步" ? "success" : "warning"}">${safe(mr.warehouseSync?.status || "待同步")}</span></div>
      <div class="rem-grid">
        <div><span class="rem-label">材料申請單</span><strong>${safe(mr.id)}</strong></div>
        <div><span class="rem-label">倉庫通記錄</span><strong>${safe(mr.warehouseSync?.externalRecordId || "尚未取得")}</strong></div>
        <div><span class="rem-label">同步模式</span><strong>${safe(mr.warehouseSync?.mode || WAREHOUSE_SYNC_MODE)}</strong></div>
        <div><span class="rem-label">同步時間</span><strong>${safe(mr.warehouseSync?.syncedAt || "待同步")}</strong></div>
      </div>
      ${warehouseError}
      ${["QUO", "ADMIN"].includes(state.role) ? `<div class="rem-actions"><button class="secondary-btn" type="button" data-rem-resync="${safe(mr.id)}" ${mr.warehouseSync?.status === "同步中" ? "disabled" : ""}>重新同步</button></div>` : ""}
      <p class="muted">此示範會寫入宜搭正式「MR 表單」，所有遠端單號均以 MR-DEMO 開頭。</p>
    </div></div>` : "";
    return html
      .replace('<div class="qm-detail-tab-panel active" role="tabpanel" data-qm-detail-panel="quote">', `<div class="qm-detail-tab-panel active" role="tabpanel" data-qm-detail-panel="quote">${customerPanel}${warehousePanel}`)
      .replace('<div class="qm-detail-tab-panel" role="tabpanel" data-qm-detail-panel="delivery">', `<div class="qm-detail-tab-panel" role="tabpanel" data-qm-detail-panel="delivery">${q.status === "已中單" ? materialPanel : ""}`);
  };

  // 手動重新同步：報價詳情「倉庫通同步」卡片上的按鈕，供同步失敗或需重試時補救
  document.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-rem-resync]");
    if (!button) return;
    const mr = findMr(button.dataset.remResync);
    if (!mr || !["QUO", "ADMIN"].includes(state.role) || mr.warehouseSync?.status === "同步中") return;
    const label = button.textContent;
    button.disabled = true;
    button.textContent = "同步中…";
    const result = await syncMaterialRequestToWarehouseTong(mr, { force: true });
    // 同步函式會自行 toast 並 render()；若成功再補一則明確提示
    if (result && result.status === "已同步") toast("已重新同步倉庫通", "success");
    else { button.disabled = false; button.textContent = label; }
  });

  if (!PAGES.some(p => p.key === "maintenance")) PAGES.splice(3, 0, { key: "maintenance", label: "保養計劃", icon: "calendar", sub: "成交 M 報價的整期上門計劃" });
  ["CR", "TL", "QUO"].forEach(role => { if (Array.isArray(ROLE_PAGES[role]) && !ROLE_PAGES[role].includes("maintenance")) ROLE_PAGES[role].push("maintenance"); });
  const originalPc = renderPc;
  renderPc = function () {
    if (state.page === "maintenance") {
      document.querySelector("#pcPages").innerHTML = renderMaintenancePage();
      return;
    }
    originalPc();
  };
  function renderMaintenancePage() {
    return `<section class="page active"><div class="pc-container"><div class="pc-header"><h1>整期保養計劃</h1></div>
      <p class="muted">此頁記錄主管在分派時安排的多期保養排程；到期自動建立 CALL，不再於中單時自動生成。</p>
      ${maintenancePlans.map(plan => `<div class="rem-card"><h3>${safe(plan.id)} · ${safe(plan.customerName)}</h3>
        <p>成交報價 ${safe(plan.quotationId)} R${safe(plan.acceptedRevision)} · 每 ${safe(plan.serviceEveryMonths)} 個月 · ${safe(plan.contractStart)} 至 ${safe(plan.contractEnd)}</p>
        <div class="pc-table-wrapper"><table class="pc-table"><thead><tr><th>期次</th><th>排程時間</th><th>師傅</th><th>CALL</th><th>狀態</th><th>SR 編號</th><th>操作</th></tr></thead><tbody>
        ${plan.visits.map(v => { const t = tickets.find(t => t.id === v.ticketId); return `<tr><td>${safe(v.id)}</td><td>${safe(v.dateTime || v.dueDate || "未排程")}</td><td>${safe(v.master || "-")}</td><td>${safe(v.ticketId || "未建")}</td><td>${safe(v.status || t?.status)}</td><td>${(v.serviceReportNo || t?.serviceReportNo) ? safe(`SR-${String(v.serviceReportNo || t?.serviceReportNo).replace(/^SR-/i, "")}`) : "—"}</td><td>${v.ticketId ? `<button class="wo-view-btn" data-rem-call="${safe(v.ticketId)}">查看 CALL</button>` : '<span class="muted">待排程</span>'}</td></tr>`; }).join("")}</tbody></table></div></div>`).join("") || '<div class="rem-card">尚無保養排程記錄。</div>'}
      </div></section>`;
  }

  const originalUpdateTicket = updateTicket;
  updateTicket = function (id, patch, note) {
    originalUpdateTicket(id, patch, note);
    const ticket = ticketById(id);
    if (ticket && ecMaintenanceSync.syncVisits(maintenancePlans, [ticket])) saveDataToLocalStorage();
    // 工單狀態反寫回報價（含完工時間與確認人）
    if (ticket) {
      const relatedQuote = quotations.find(q => q.id === ticket.quotationId || q.id === ticket.sourceQuotationId)
        || quotations.find(q => q.ticketId === ticket.id || q.generatedTicketId === ticket.id || q.sourceTicketId === ticket.id);
      if (relatedQuote) {
        relatedQuote.workOrderStatus = ticket.status;
        if (!relatedQuote.generatedTicketId) relatedQuote.generatedTicketId = ticket.id;
        if (ticket.status === "已完成") {
          relatedQuote.workOrderCompletedAt = ticket.confirmedAt || ticket.updatedAt || "";
          relatedQuote.workOrderCompletedBy = ticket.confirmedBy || "";
        }
        saveDataToLocalStorage();
      }
    }
  };

  document.head.insertAdjacentHTML("beforeend", `<style>
    .rem-card{background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:16px;margin:12px 0;color:var(--text)}
    .rem-card h3,.rem-card h4{margin:0 0 10px}.rem-card p{margin:8px 0}.rem-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
    .rem-grid>div{background:var(--panel-soft);border-radius:8px;padding:10px;min-width:0;overflow-wrap:anywhere;word-break:break-word}.rem-grid>div strong,.rem-grid>div span{overflow-wrap:anywhere;word-break:break-word}.rem-label{display:block;color:var(--muted);font-size:11px;margin-bottom:4px}.rem-actions{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:12px}.rem-actions label{font-size:12px;color:var(--muted)}.rem-warning{font-size:12px;color:var(--muted)}
    .rem-tabs{display:flex;gap:8px;margin:12px 0}.rem-tabs button{border:1px solid var(--line);background:var(--panel);color:var(--text);border-radius:7px;padding:8px 16px;cursor:pointer}
    .rem-tabs button.active{background:var(--primary);color:white}.rem-toolbar{display:flex;gap:16px;margin:12px 0}.rem-toolbar label,.rem-card label{display:flex;gap:8px;align-items:center}
    .rem-card input,.rem-card select,.rem-toolbar input,.rem-toolbar select{border:1px solid var(--line);border-radius:6px;padding:7px;background:var(--panel);color:var(--text)}
    .rem-item{display:flex;justify-content:space-between;padding:7px;border-bottom:1px solid var(--line)}.rem-note{padding:10px;background:var(--primary-soft);border-radius:7px}
    .rem-won-modal{width:min(680px,calc(100vw - 32px));max-height:min(88vh,760px);padding:0;overflow:hidden;display:flex;flex-direction:column}
    .rem-won-modal .um-modal-head{margin:0;padding:22px 26px 16px;flex:0 0 auto}
    .rem-won-modal .um-modal-head h2{font-size:20px}
    .rem-modal-sub{margin:5px 0 0;color:var(--muted);font-size:12px}
    .rem-won-form{display:flex;flex:1 1 auto;flex-direction:column;gap:0;min-height:0;overflow:hidden;padding:0}
    .rem-won-scroll{display:grid;flex:1 1 auto;align-content:start;gap:18px;min-height:0;overflow-y:auto;padding:20px 26px}
    .rem-won-footer{flex:0 0 auto;padding:12px 26px 20px;background:var(--panel);border-top:1px solid var(--line)}
    .rem-won-form .rem-note{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:12px 14px;border:1px solid var(--line);background:var(--primary-soft);color:var(--muted);font-size:13px}
    .rem-won-form .rem-note strong{color:var(--text);font-size:13px}
    .rem-won-field-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
    .rem-won-field{display:grid!important;align-items:stretch!important;gap:7px!important;color:var(--text)!important;font-size:13px!important}
    .rem-won-field>span,.rem-file-label{color:var(--muted);font-size:12px;font-weight:600}
    .rem-file-label{display:block}
    .rem-won-field input,.rem-won-field textarea{width:100%;box-sizing:border-box;min-height:40px;border:1px solid var(--line);border-radius:8px;background:var(--panel);color:var(--text);font:inherit;font-size:13px;padding:9px 11px}
    .rem-file-control{display:flex;align-items:center;gap:8px;min-width:0}
    .rem-file-list{margin:0;padding-inline-start:20px;font-size:12px;overflow-wrap:anywhere}
    .rem-file-control button{flex:0 0 auto;min-width:88px;height:40px}
    .rem-file-control button:disabled{opacity:.5;cursor:not-allowed}
    .rem-won-field input:focus,.rem-won-field textarea:focus{outline:2px solid rgba(30,107,255,.16);border-color:var(--primary)}
    .rem-won-field textarea{min-height:92px;resize:vertical;line-height:1.5}
    .rem-final-section{padding:16px;border:1px solid var(--line);border-radius:10px;background:var(--panel-soft)}
    .rem-final-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:8px}
    .rem-final-head h3{margin:0;color:var(--text);font-size:15px}
    .rem-final-head p{margin:5px 0 0;color:var(--muted);font-size:12px;line-height:1.45}
    .rem-final-badge{flex:0 0 auto;padding:4px 8px;border-radius:999px;background:var(--panel);color:var(--muted);font-size:11px}
    .rem-final-list{border-top:1px solid var(--line)}
    .rem-final-list .rem-item{display:grid;grid-template-columns:minmax(0,1fr) 160px;align-items:center;gap:14px;padding:12px 0;border-bottom:1px solid var(--line)}
    .rem-final-list .rem-item:last-child{border-bottom:0}
    .rem-item-copy{display:grid;gap:4px;min-width:0}
    .rem-item-copy strong{overflow:hidden;color:var(--text);font-size:13px;text-overflow:ellipsis;white-space:nowrap}
    .rem-item-copy span{color:var(--muted);font-size:11px}
    .rem-item-select{display:grid!important;gap:5px!important;align-items:stretch!important;color:var(--muted)!important;font-size:11px!important}
    .rem-item-select select{width:100%;box-sizing:border-box;min-height:34px;border:1px solid var(--line);border-radius:7px;background:var(--panel);color:var(--text);font:inherit;font-size:12px;padding:0 8px}
    .rem-empty-items{margin:12px 0 0;color:var(--muted);font-size:12px;line-height:1.45}
    .rem-won-form .rem-actions{justify-content:flex-end;margin-top:0;padding-top:0;border-top:0}
    .rem-won-form .rem-actions button{min-width:104px;height:40px}
    .rem-warehouse-card{margin:0}
    button[data-dispatch-confirm]:disabled,button[data-md-submit]:disabled{background:var(--line);color:var(--muted);border-color:var(--line);cursor:not-allowed}
    @media(max-width:760px){.rem-grid{grid-template-columns:1fr}.rem-toolbar{flex-direction:column}.rem-won-modal{width:calc(100vw - 20px)}.rem-won-modal .um-modal-head{padding:18px 18px 14px}.rem-won-scroll{padding:16px 18px}.rem-won-footer{padding:12px 18px max(12px,env(safe-area-inset-bottom))}.rem-won-field-grid{grid-template-columns:1fr}.rem-final-list .rem-item{grid-template-columns:1fr;gap:9px}}
  </style>`);

  document.addEventListener("click", async event => {
    const spNotifyBtn = event.target.closest("[data-sp-notify-arrival]");
    if (spNotifyBtn) {
      if (!["PUR", "ADMIN"].includes(state.role)) { toast("請由採購角色確認本批到貨並通知主管", "error"); return; }
      const spId = spNotifyBtn.dataset.spNotifyArrival;
      const sp = stockPreparations.find(item => item.id === spId);
      if (!sp) return;
      const noteInput = document.querySelector(`[data-sp-arrival-note="${CSS.escape(spId)}"]`);
      const arrivalNote = (noteInput?.value || "").trim();
      const now = new Date().toLocaleString("zh-HK");
      sp.batchArrivalNotified = true;
      sp.batchArrivalAt = now;
      sp.batchArrivalBy = currentRole().name;
      sp.batchArrivalNote = arrivalNote;
      if (["待備貨", "待下單", "已下單", "已發貨"].includes(sp.status)) sp.status = "已到貨";
      const mr = materialRequests.find(m => (sp.mrId && m.id === sp.mrId) || (sp.quotationId && m.quotationId === sp.quotationId));
      if (mr) {
        mr.status = "分批已到貨（已通知主管）";
        mr.readyAt = now;
        mr.readyBy = currentRole().name;
        mr.arrivalNote = arrivalNote;
      }
      const q = sp.quotationId ? findQuote(sp.quotationId) : null;
      const ticketId = sp.ticketId || (q && (q.generatedTicketId || q.ticketId || q.sourceTicketId));
      const t = tickets.find(item => item.id === ticketId);
      if (t) {
        t.materialReadyAt = now;
        t.batchArrivalNotified = true;
        if (mr) t.sourceMRId = mr.id;
        t.records = t.records || [];
        t.records.unshift({
          time: now,
          actor: currentRole().name,
          text: `採購確認本批材料已到貨並通知主管，主管可自行決定是否先派第一階段施工。${arrivalNote ? "備註：" + arrivalNote : ""}`
        });
      }
      if (t) notifyAreaSupervisor(t,"分批到貨，請確認派工","arrival:"+sp.id+":"+now,"dispatch");
      else createNotification({module:"procurement",level:"action",title:"採購分批到貨",content:sp.id,targetPage:"procurement",
        targetId:sp.id,receiverRole:"TL",eventKey:"arrival:"+sp.id+":"+now});
      saveDataToLocalStorage();
      toast("已確認本批到貨並通知主管，主管現可於分派中心決定第一階段派工", "success");
      render();
      if (typeof refreshSpDrawer === "function") refreshSpDrawer(spId);
      return;
    }
    const target = event.target.closest("[data-rem-call],[data-rem-confirm],[data-rem-return],[data-rem-formal-save],[data-rem-mr],[data-rem-mr-save],[data-rem-mr-ready],[data-rem-warehouse-sync],[data-rem-plan-page],[data-rem-create-visit]");
    if (!target) return;
    if (target.dataset.remCall) { showWorkOrderDrawer(target.dataset.remCall); return; }
    if (target.dataset.remConfirm) { performAction("confirmClose", target.dataset.remConfirm); render(); return; }
    if (target.dataset.remReturn) { performAction("returnWork", target.dataset.remReturn); render(); return; }
    if (target.dataset.remFormalSave) {
      const t = ticketById(target.dataset.remFormalSave), q = quoteForTicket(t), mr = q && quoteMr(q);
      if (!["CR", "TL"].includes(state.role) || !q || q.status !== "已中單" || !hasReadyMaterialsForTicket(t)) return;
      const input = document.querySelector(`[data-rem-formal-date="${CSS.escape(t.id)}"]`);
      if (!input?.value) { toast("請選擇已與客戶確認的正式施工日期", "error"); return; }
      updateTicket(t.id, { formalAppointmentAt: input.value, formalConfirmedBy: currentRole().name, formalConfirmedAt: new Date().toLocaleString("zh-HK") }, "CR／主管與客戶確認正式施工時間。");
      hideWorkOrderDrawer(); showWorkOrderDrawer(t.id); toast("正式施工時間已記錄", "success"); return;
    }
    if (target.dataset.remMr) { window.ecRemediation.selectedMrId = target.dataset.remMr; state.page = "procurement"; state.view = "pc"; render(); return; }
    if (target.dataset.remWarehouseSync) {
      const mr = findMr(target.dataset.remWarehouseSync);
      if (!mr) return;
      target.disabled = true;
      await syncMaterialRequestToWarehouseTong(mr, { force: true });
      return;
    }
    if (target.dataset.remMrSave || target.dataset.remMrReady) {
      const id = target.dataset.remMrSave || target.dataset.remMrReady, m = findMr(id);
      if (!m || !["PUR", "ADMIN"].includes(state.role)) { toast("由倉管記錄 MR 交接", "error"); return; }
      document.querySelectorAll(`[data-rem-prepared="${CSS.escape(id)}"]`).forEach(input => {
        const line = m.lines.find(line => line.id === Number(input.dataset.line));
        if (line) line.preparedQty = Math.min(line.qty, Math.max(0, Number(input.value) || 0));
      });
      if (target.dataset.remMrReady && m.lines.every(line => line.preparedQty >= line.qty)) {
        m.status = "材料就緒"; m.readyAt = new Date().toLocaleString("zh-HK"); m.readyBy = currentRole().name;
        const q = findQuote(m.quotationId), t = q && tickets.find(item => item.id === (q.ticketId || q.sourceTicketId));
        if (t) { t.materialReadyAt = m.readyAt; t.sourceMRId = m.id; }
        toast("已記錄材料就緒，CR／主管可確認正式時間", "success");
      } else if (target.dataset.remMrReady) { toast("仍有缺料，不能標記就緒", "error"); }
      else { m.status = "備貨中"; toast("MR 備貨交接已保存", "success"); }
      saveDataToLocalStorage(); render(); return;
    }
    if (target.hasAttribute("data-rem-plan-page")) { state.page = "maintenance"; state.view = "pc"; render(); return; }
    if (target.dataset.remCreateVisit) {
      if (!["CR", "TL"].includes(state.role)) return;
      const plan = findPlan(target.dataset.remCreateVisit), visit = plan?.visits.find(v => v.id === target.dataset.visit);
      if (!visit || visit.ticketId) return;
      const q = findQuote(plan.quotationId), customer = customers.find(c => c.id === plan.customerId) || customers.find(c => c.nameZh === plan.customerName);
      const id = generateWorkOrderId(customer);
      const ticket = { id, customerId: plan.customerId, customer: plan.customerName, type: "DLP 保養維修", contact: "", phone: "", channel: "保養計劃",
        area: plan.area, address: "", status: "待分派", owner: currentRole().name, tl: state.role === "TL" ? currentRole().name : "", master: "",
        quotationId: q.id, maintenancePlanId: plan.id, maintenanceVisitId: visit.id, scheduleDate: visit.dueDate,
        createdAt: new Date().toLocaleString("zh-HK"), updatedAt: new Date().toLocaleString("zh-HK"), desc: `整期保養計劃 ${plan.id} · ${visit.id}`,
        records: [{ time: new Date().toLocaleString("zh-HK"), actor: currentRole().name, text: "由保養計劃建立本期 CALL" }], attachments: [], tags: ["M保養"], urgent: false };
      tickets.unshift(ticket); visit.ticketId = id; visit.status = "待分派";
      saveDataToLocalStorage(); toast(`已建立本期 CALL ${id}`, "success"); render(); return;
    }
  });
  // 內置合約的演示服務期次，以合約 ID 關聯，獨立於發票帳期。
  if (!localStorage.getItem("ecinfo_default_contract_visit_seed_v1")) {
    const progress = { "MC-001": [1, 4, 310100], "MC-002": [1, 5, 310200], "MC-003": [3, 3, 310300] };
    const savedContracts = read("ecinfo_maintenance_contracts", DEFAULT_MAINTENANCE_CONTRACTS);
    let changed = false;
    for (const contract of DEFAULT_MAINTENANCE_CONTRACTS) {
      if (!savedContracts.some(item => item.id === contract.id && item.jobCode === contract.jobCode
        && item.customer === contract.customer && item.startDate === contract.startDate && item.endDate === contract.endDate)
        || maintenanceContractProgress(contract).planIds.length) continue;
      const [interval, completed, startSr] = progress[contract.id];
      const visits = [];
      for (let i = 0, dueDate = contract.startDate; dueDate <= contract.endDate;
           i++, dueDate = datePlusMonths(contract.startDate, i * interval)) {
        const dateTime = dueDate + "T10:00";
        visits.push({
          id: `${contract.id}-M-${String(i + 1).padStart(2, "0")}`, no: i + 1, dueDate, dateTime, ticketId: "",
          ...(i < completed ? { status: "已完成", serviceReportNo: String(startSr + i + 1), completedAt: dateTime }
            : { status: "待排期" })
        });
      }
      maintenancePlans.push({
        id: `MP-${contract.jobCode}`, contractId: contract.id, contractNo: contract.jobCode,
        customerName: contract.customer, contractStart: contract.startDate, contractEnd: contract.endDate,
        serviceEveryMonths: interval, source: "演示合約", visits
      });
      changed = true;
    }
    if (changed) localStorage.setItem("ecinfo_maintenance_plans", JSON.stringify(maintenancePlans));
    localStorage.setItem("ecinfo_default_contract_visit_seed_v1", "true");
  }

  /* R-15：只在原始种子数据的浏览器环境加入可走查样例；不覆盖已有用户数据。 */
  const freshSeed = !localStorage.getItem("ecinfo_remediation_demo_seed_v1") &&
    quotations.length === DEFAULT_QUOTATIONS.length &&
    DEFAULT_QUOTATIONS.every(q => quotations.some(item => item.id === q.id)) &&
    !quotations.some(q => q.id.startsWith("QT-DEMO-"));
  if (freshSeed) {
    const baseQuote = (id, ticketId, category, status, items) => ({
      id, ourRef: id, revision: 0, title: `2026-09-27 ${category} 業務走查樣例`, ticketId,
      customerId: "CUST-0002", customerName: "九龍國際廣場", area: "2區", amount: items.reduce((sum, i) => sum + i.amount, 0),
      taxRate: 0, totalAmount: items.reduce((sum, i) => sum + i.amount, 0),
      status, bidStatus: status === "已中單" ? "已中標" : "待確認", owner: "張報價", srNo: "", category,
      createdAt: "2026-09-27", validUntil: "2026-11-30", source: "工單", sourceTicketId: ticketId,
      customerOrder: "", tenderNo: "", tenderAmount: 0, items: clone(items), revisions: [], history: [{ action: "演示樣例", time: "2026-09-27", actor: "Prototype", changes: "按已確認流程建立" }]
    });
    const material = { name: "門禁讀卡器", spec: "標準型", qty: 2, unit: "件", unitPrice: 620, amount: 1240, itemType: "物料" };
    const service = { name: "現場安裝服務", spec: "上門服務", qty: 1, unit: "項", unitPrice: 1800, amount: 1800, itemType: "服務" };
    const p = baseQuote("QT-DEMO-P", "WO-DEMO-P", "P", "報價中", [material, service]);
    const m = baseQuote("QT-DEMO-M", "WO-DEMO-M-01", "M", "已中單", [{ name: "季度保養服務", spec: "整期合約", qty: 1, unit: "項", unitPrice: 12000, amount: 12000, itemType: "服務" }]);
    Object.assign(m, { revision: 2, customerAcceptedAt: "2026-09-27", acceptanceNote: "演示：客戶確認 R2", acceptedRevision: 2,
      acceptedItems: clone(m.items), acceptedByQuotationTeam: "張報價", wonAt: "2026-09-27", serviceEveryMonths: 3, acceptedServiceEveryMonths: 3,
      acceptedContractStart: "2026-10-01", acceptedContractEnd: "2027-09-30",
      contractStart: "2026-10-01", contractEnd: "2027-09-30", revisions: [
        { rev: 0, date: "2026-09-10", amount: 10000, totalAmount: 10000, items: [{ ...m.items[0], unitPrice: 10000, amount: 10000 }], remark: "初版" },
        { rev: 1, date: "2026-09-20", amount: 11000, totalAmount: 11000, items: [{ ...m.items[0], unitPrice: 11000, amount: 11000 }], remark: "修訂版" }
      ] });
    const mp = baseQuote("QT-DEMO-MP", "WO-DEMO-MP-P", "M+P", "已中單", [material, service]);
    Object.assign(mp, { revision: 1, customerAcceptedAt: "2026-09-27", acceptanceNote: "演示：客戶確認 R1", acceptedRevision: 1,
      acceptedItems: clone(mp.items), acceptedByQuotationTeam: "張報價", wonAt: "2026-09-27", serviceEveryMonths: 6, acceptedServiceEveryMonths: 6,
      acceptedContractStart: "2026-10-01", acceptedContractEnd: "2027-09-30",
      contractStart: "2026-10-01", contractEnd: "2027-09-30" });
    quotations.unshift(p, m, mp);
    const baseTicket = (id, type, status, quoteId, master) => ({ id, customerId: "CUST-0002", customer: "九龍國際廣場", type,
      contact: "陳先生", phone: "+852 9000 0000", channel: "電話", area: "2區", address: "九龍國際廣場", status,
      owner: master || "李組長", tl: "李組長", master: master || "", quotationId: quoteId || "",
      createdAt: "09-27 09:00", updatedAt: "09-27 09:00", desc: `整改走查 ${type}`,
      records: [{ time: "09:00", actor: "Prototype", text: "整改走查樣例" }], attachments: [], tags: ["整改走查"], urgent: false });
    tickets.unshift(baseTicket("WO-DEMO-P", "工程維修", "待分派", p.id, ""));
    tickets.unshift(baseTicket("WO-DEMO-M-01", "DLP 保養維修", "待處理", m.id, "周師傅"));
    tickets.unshift(baseTicket("WO-DEMO-MP-P", "工程維修", "待分派", mp.id, ""));
    tickets.unshift(baseTicket("WO-DEMO-INSTANT", "工程維修", "處理中", "", "周師傅"));
    tickets.unshift(baseTicket("WO-DEMO-CM", "糾正維修", "待分派", "", ""));
    createMaintenancePlan(m);
    createMaintenancePlan(mp);
    const firstVisit = quotePlan(m).visits[0];
    firstVisit.ticketId = "WO-DEMO-M-01";
    firstVisit.status = "待處理";
    Object.assign(tickets.find(t => t.id === "WO-DEMO-M-01"), { maintenancePlanId: quotePlan(m).id, maintenanceVisitId: firstVisit.id });
    createMr(mp, { sync: false });
    tenders.unshift({ id: "TD-DEMO-2026", projectName: "政府門禁工程走查", client: "香港政府大樓", customerId: "CUST-0004", tenderRegion: "2區",
      tenderCategory: "P", tenderValue: 36000, tenderDate: "2026-09-27", deadline: "2026-10-30", status: "待投標",
      relatedQuotationId: "", owner: "李組長", remark: "整改走查：中標後應進 P 報價鏈，不直接中單", history: [] });
    tenders.unshift({ id: "TD-DEMO-M", projectName: "政府保養項目走查", client: "香港政府大樓", customerId: "CUST-0004", tenderRegion: "2區",
      tenderCategory: "M", tenderValue: 48000, tenderDate: "2026-09-27", deadline: "2026-10-30", status: "待投標",
      relatedQuotationId: "", owner: "李組長", remark: "整改走查：M 支線", history: [] });
    tenders.unshift({ id: "TD-DEMO-MP", projectName: "政府保養及工程走查", client: "香港政府大樓", customerId: "CUST-0004", tenderRegion: "2區",
      tenderCategory: "M+P", tenderValue: 84000, tenderDate: "2026-09-27", deadline: "2026-10-30", status: "待投標",
      relatedQuotationId: "", owner: "李組長", remark: "整改走查：M/P 獨立支線", history: [] });
    localStorage.setItem("ecinfo_remediation_demo_seed_v1", "true");
    saveDataToLocalStorage();
  }
  // 旧版浏览器缓存中的模拟回执不能冒充真实宜搭记录；改为待人工点击重试。
  let migratedDemoReceipt = false;
  materialRequests.forEach(mr => {
    if (mr.warehouseSync?.mode === "DEMO" || String(mr.warehouseSync?.externalRecordId || "").startsWith("CKT-")) {
      mr.warehouseSync = {
        targetApp: WAREHOUSE_APP,
        mode: WAREHOUSE_SYNC_MODE,
        status: "待同步",
        idempotencyKey: `EC-MR:${mr.id}`,
        errorMessage: "舊版模擬回執已清除，請重試寫入正式倉庫通。"
      };
      migratedDemoReceipt = true;
    }
  });
  let revisedFieldRecords = ecFieldWorkflow.ensureInstantQuotes(quotations, tickets);
  for (const ticket of tickets) {
    if (!isComboTicket(ticket) || ticket.workBranches) continue;
    ticket.workBranches = ecFieldWorkflow.comboBranches(ticket);
    ecFieldWorkflow.applyComboStatus(ticket);
    revisedFieldRecords = true;
  }
  if (revisedFieldRecords) ecMaintenanceSync.syncVisits(maintenancePlans, tickets);
  if (migratedDemoReceipt || revisedFieldRecords) saveDataToLocalStorage();
  render();
})();
