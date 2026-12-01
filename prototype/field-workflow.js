// Shared linked-prototype rules for combined work and on-site repair records.
(() => {
  const branches = { M: { name: "保養支線", reportKind: "SR" }, P: { name: "工程支線", reportKind: "CP" } };
  const comboNote = "組合單整單結案與款項分配待客戶確認 C-14";
  const instantNote = "先修後補細則待客戶確認 C-06／C-08";
  const instantLabel = "現場先修後補";
  const paymentMethods = ["現金", "FPS", "支票", "轉賬"];
  const isComboCode = value => /M\s*[+＋]\s*P|保[養养].*工程|工程.*保[養养]/i.test(String(value || ""));
  const isCombo = (ticket, quote) => Boolean(ticket && !ticket.maintenanceVisitNo
    && (ticket.workBranches || [ticket.category, ticket.dispatchTaskType, ticket.type, quote?.category].some(isComboCode)));

  function comboBranches(ticket) {
    const master = ticket.master || "";
    const defaultStatus = ticket.status === "已完成" || ticket.status === "待完工確認"
      ? "待確認" : ticket.status || "待分派";
    const historical = ticket.status === "已完成" || ticket.status === "待完工確認";
    const completedAt = ticket.completedAt || ticket.confirmedAt || ticket.updatedAt || "";
    const engineering = ticket.dispatchEngineering || {};
    const legacy = {
      M: {
        master: ticket.scheduleMaster || master, scheduleDate: ticket.scheduleDate || "",
        reportNo: ticket.serviceReportNo || "", completedAt,
        done: Boolean(ticket.serviceReportNo && (historical || ticket.mobileCompletionEvidence?.kind === "SR"))
      },
      P: {
        master: engineering.master || ticket.engineeringMaster || master,
        scheduleDate: engineering.dateTime || ticket.engineeringDateTime || "",
        reportNo: ticket.cpNo || "", completedAt: ticket.cpSubmittedAt || completedAt,
        done: Boolean(ticket.cpNo && (historical || ticket.cpSubmittedAt || ticket.mobileCompletionEvidence?.kind === "CP"))
      }
    };
    return Object.fromEntries(Object.keys(branches).map(key => {
      const prior = legacy[key];
      return [key, {
        master: prior.master, scheduleDate: prior.scheduleDate,
        status: prior.done ? "已完成" : (prior.master ? defaultStatus : "待分派"),
        reportNo: prior.done ? prior.reportNo : "",
        completedAt: prior.done ? prior.completedAt : "",
        ...ticket.workBranches?.[key]
      }];
    }));
  }

  const comboDone = state => Object.values(state).every(branch => branch.status === "已完成");
  function applyComboStatus(ticket) {
    if (ticket.status === "已取消") return;
    const state = ticket.workBranches;
    if (comboDone(state)) {
      ticket.status = "已完成";
      ticket.completedAt = [state.M.completedAt, state.P.completedAt].filter(Boolean).sort().at(-1) || "";
    } else {
      delete ticket.completedAt;
      const statuses = Object.values(state).map(branch => branch.status);
      if (statuses.some(status => ["已完成", "處理中"].includes(status))) ticket.status = "處理中";
      else if (statuses.includes("待處理")) ticket.status = "待處理";
      else if (statuses.includes("待確認")) ticket.status = "待確認";
      else if (statuses.includes("待審批")) ticket.status = "待審批";
      else ticket.status = "待分派";
    }
  }

  const instantQuoteId = ticketId => `Q-INSTANT-${ticketId}`;
  function ensureInstantQuotes(quotes, tickets) {
    let changed = false;
    for (const ticket of tickets) {
      const request = ticket.instantRepair;
      if (!request?.quoteId || !ticket.fieldPayment || quotes.some(q => q.id === request.quoteId || q.sourceInstantTicketId === ticket.id)) continue;
      quotes.unshift({
        id: request.quoteId, title: `${ticket.customer || ""} · 現場先修後補`,
        customerId: ticket.customerId || "", customerName: ticket.customer || "", category: "P", area: ticket.area || "",
        ticketId: ticket.id, sourceTicketId: ticket.id, sourceInstantTicketId: ticket.id,
        source: instantLabel, isInstantRepair: true, isSupplementary: true,
        status: "待後補歸檔", revision: 0, owner: "", amount: 0, totalAmount: 0,
        fieldPayment: { ...ticket.fieldPayment }, createdAt: request.createdAt,
        items: request.lines.map(line => ({
          name: line.name, spec: line.model, location: line.location, qty: 1, unit: "項", unitPrice: 0, amount: 0
        })),
        remark: ticket.completedWork || "", history: [{
          action: "現場提交後補記錄", time: request.createdAt, actor: ticket.fieldPayment.recordedBy,
          changes: `關聯工單 ${ticket.id}`
        }]
      });
      changed = true;
    }
    return changed;
  }

  globalThis.ecFieldWorkflow = {
    branches, comboNote, instantNote, instantLabel, paymentMethods, isCombo, comboBranches, comboDone, applyComboStatus,
    instantQuoteId, ensureInstantQuotes
  };
})();
