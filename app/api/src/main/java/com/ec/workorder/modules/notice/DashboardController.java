package com.ec.workorder.modules.notice;

import com.ec.workorder.common.*;
import com.ec.workorder.modules.auth.AuthMapper;
import com.ec.workorder.modules.field.mapper.DispatchMapper;
import com.ec.workorder.modules.finance.service.FinanceService;
import com.ec.workorder.modules.maintenance.service.MaintenanceService;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

@RestController
@lombok.RequiredArgsConstructor
public class DashboardController {
  private final JdbcTemplate db;
  private final AuthMapper auth;
  private final DispatchMapper dispatch;
  private final FinanceService finance;
  private final MaintenanceService maintenance;

  private record Feed(Map<String, Long> counts, Map<String, Object> tasks, List<String> sources) {
    Feed() {
      this(new LinkedHashMap<>(), new LinkedHashMap<>(), new ArrayList<>());
    }
  }

  private void derived(Feed f, String key, List<?> rows) {
    f.counts.put(key, (long) rows.size());
    f.tasks.put(key, rows.stream().limit(10).toList());
  }

  private void task(Feed f, String key, String fields, String from, Object... args) {
    f.counts.put(key, db.queryForObject("select count(*) from " + from, Long.class, args));
    f.tasks.put(
        key,
        db.queryForList(
            "select "
                + fields
                + " from "
                + from
                + (key.equals("tenders") ? " order by deadline_at" : " order by id desc")
                + " limit 10",
            args));
  }

  private void source(Feed f, String key, String entity, String number, String scope) {
    f.sources.add(
        "select '"
            + key
            + "' code,'"
            + entity
            + "' entity,id,"
            + number
            + " as ref from "
            + entity
            + " where "
            + scope);
  }

  @GetMapping("/api/v1/dashboard")
  @Permission("session")
  @org.springframework.transaction.annotation.Transactional(readOnly = true)
  public Result<?> dashboard(@RequestAttribute long actor) {
    var f = new Feed();
    var out = new HashMap<String, Object>();
    out.put("counts", f.counts);
    out.put("tasks", f.tasks);
    String calls = "id,call_no as number,status,customer_name_snap title";
    if (auth.granted(actor, "calls.write")) {
      task(f, "calls", calls, "calls where status='PENDING_ROUTE'");
      task(f, "calls:recent", calls, "calls");
      source(f, "calls", "calls", "call_no", "true");
    }
    if (auth.granted(actor, "dispatch.write")) {
      String region = dispatch.scope(actor);
      String scope =
          region == null
              ? "true"
              : "region_code=(select region_code from users where id=" + actor + ")";
      String visible =
          region == null ? "true" : "id in (select id from order_regions where " + scope + ")";
      String assigned = "(" + scope + " or supervisor_id=" + actor + ")";
      task(
          f,
          "dispatch:create",
          calls,
          "calls where status='ROUTED_DISPATCH' and "
              + assigned
              + " and not exists(select 1 from work_orders w where w.call_id=calls.id)");
      if (!auth.granted(actor, "calls.write") && auth.granted(actor, "calls.read"))
        source(f, "calls", "calls", "call_no", assigned);
      source(f, "dispatch", "work_orders", "order_no", visible);
      task(
          f,
          "dispatch",
          "id,order_no as number,status",
          "work_orders where status='BLOCKED_REQUEUE' and " + visible);
      task(
          f,
          "dispatch:pending",
          "id,order_no as number,status",
          "work_orders where status='SCHEDULED' and "
              + visible
              + " and not exists(select 1 from dispatches d where d.order_id=work_orders.id and"
              + " d.status='ASSIGNED')");
    }
    if (auth.granted(actor, "quotes.write")) {
      source(f, "quotes", "quotations", "quote_no", "true");
      task(f, "quotes", "id,quote_no as number,status", "quotations where status='OPEN_POOL'");
      task(
          f,
          "quotes:following",
          "id,quote_no as number,status",
          "quotations where status in ('IN_PROGRESS','CLIENT_ACCEPTED') and owner_id=?",
          actor);
    }
    if (auth.granted(actor, "tenders.write")) {
      source(f, "tenders", "tenders", "tender_no", "true");
      for (String state : List.of("PENDING_BID", "SUBMITTED", "WON"))
        task(
            f,
            state.equals("PENDING_BID") ? "tenders" : "tenders:" + state.toLowerCase(Locale.ROOT),
            "id,tender_no as number,status,title,deadline_at deadline",
            "tenders where status=?",
            state);
    }
    if (auth.granted(actor, "warehouse.write")) {
      source(f, "warehouse", "material_requests", "mr_no", "true");
      task(
          f,
          "warehouse",
          "id,mr_no as number,status",
          "material_requests where status='PENDING_CHECK'");
      task(
          f,
          "warehouse:low",
          "0 id,sku_code as number,item_name title",
          "stock_balances where on_hand_qty-reserved_qty<safety_qty");
      task(
          f,
          "warehouse:incoming",
          "mr_id id,po_no as number,status",
          "purchase_orders where status!='COMPLETED'");
    }
    if (auth.granted(actor, "maintenance.read"))
      derived(
          f,
          "maintenance",
          maintenance.list(actor).stream()
              .filter(r -> "EXPIRED_INCOMPLETE".equals(r.status()))
              .toList());
    if (auth.granted(actor, "finance.read")) {
      var ledger = finance.ledger();
      out.put("outstanding", ledger.outstanding());
      derived(f, "finance:pending", finance.pending());
      derived(
          f,
          "finance",
          ledger.invoices().stream()
              .filter(i -> i.totals().balance().signum() > 0)
              .map(
                  i ->
                      Map.of(
                          "id",
                          i.original().getId(),
                          "number",
                          i.original().getInvoiceNo(),
                          "title",
                          "HK$ " + i.totals().balance().toPlainString()))
              .toList());
      derived(
          f,
          "finance:handover",
          ledger.payments().stream()
              .filter(i -> "PENDING".equals(i.original().getHandoverStatus()))
              .map(
                  i ->
                      Map.of(
                          "id",
                          i.original().getId(),
                          "number",
                          i.original().getReferenceNo(),
                          "title",
                          Objects.toString(i.original().getCustomerName(), "")))
              .toList());
      source(f, "finance:handover", "payments", "reference_no", "true");
      source(f, "finance", "invoices", "invoice_no", "true");
    }
    out.put(
        "activity",
        f.sources.isEmpty()
            ? List.of()
            : db.queryForList(
                """
select a.id eventId,s.code,s.entity,s.id,s.ref as number,u.display_name actor,a.action,a.created_at createdAt,
case a.action when 'INVOICE_CREATE' then '开票' when 'PAYMENT_CREATE' then '收款' when 'PRINT' then '打印' when 'CREATE' then '新增' when 'UPDATE' then '修改' when 'CANCEL' then '取消' when 'ROUTE' then '分流' when 'CLAIM' then '认领' when 'ATTACH' then '添加附件' else concat('操作 · ',a.action) end label
from audit_logs a join users u on u.id=a.user_id join (
"""
                    + String.join(" union all ", f.sources)
                    + ") s on s.entity=a.entity and s.id=a.entity_id order by a.id desc limit 10"));
    return Result.ok(out);
  }
}
