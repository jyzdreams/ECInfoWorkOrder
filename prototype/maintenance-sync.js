// Both review entry points share the same locally stored visit records.
(() => {
  const key = "ecinfo_maintenance_plans";
  function read() {
    try {
      const plans = JSON.parse(localStorage.getItem(key) || "[]");
      return Array.isArray(plans) ? plans : [];
    } catch { return []; }
  }

  function syncVisits(plans, tickets) {
    let changed = false;
    const byTicketId = new Map(tickets.map(ticket => [ticket.id, ticket]));
    const byVisitId = new Map(tickets.filter(ticket => ticket.maintenancePlanId && ticket.maintenanceVisitId)
      .map(ticket => [`${ticket.maintenancePlanId}/${ticket.maintenanceVisitId}`, ticket]));
    for (const plan of plans) {
      for (const visit of plan.visits || []) {
        const ticket = byTicketId.get(visit.ticketId) || byVisitId.get(`${plan.id}/${visit.id}`);
        if (!ticket?.status) continue;
        const branch = ticket.workBranches?.M;
        const patch = { ticketId: ticket.id, status: ticket.status === "已取消" ? ticket.status : branch?.status || ticket.status };
        if (ticket.maintenanceVisitNo && ticket.scheduleDate) {
          patch.dateTime = String(ticket.scheduleDate).replace(" ", "T");
          patch.dueDate = patch.dateTime.slice(0, 10);
          if (ticket.master) patch.master = ticket.master;
        }
        if (patch.status === "已完成") {
          const srNo = branch ? branch.reportNo : ticket.serviceReportNo;
          if (srNo) patch.serviceReportNo = srNo;
          const completedAt = branch ? branch.completedAt : (ticket.completedAt || ticket.mobileCompletionEvidence?.submittedAt || ticket.confirmedAt || ticket.updatedAt);
          if (completedAt) patch.completedAt = completedAt;
        }
        if (Object.entries(patch).some(([field, value]) => visit[field] !== value)) {
          Object.assign(visit, patch);
          changed = true;
        }
      }
    }
    return changed;
  }

  function refresh(tickets) {
    const plans = read();
    if (syncVisits(plans, tickets)) localStorage.setItem(key, JSON.stringify(plans));
    return plans;
  }
  globalThis.ecMaintenanceSync = { read, syncVisits, refresh };
})();
