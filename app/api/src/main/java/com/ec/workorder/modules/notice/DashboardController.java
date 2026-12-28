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
    boolean boss = dispatch.role(actor, "BOSS"),
        cr = dispatch.role(actor, "CR"),
        pur = dispatch.role(actor, "PUR");
    String calls =
        "id,call_no as number,status,customer_name_snap title,contact_snap contact,phone_snap"
            + " phone,description,priority,created_at createdAt";
    if ((boss || cr || auth.granted(actor, "calls.write")) && auth.granted(actor, "calls.read")) {
      task(f, "calls:open", calls, "calls where status not in ('CLOSED_ON_SPOT','CANCELLED')");
      for (String code : List.of("ROUTED_DISPATCH", "ROUTED_QUOTE", "CLOSED_ON_SPOT"))
        task(f, "calls:" + code, calls, "calls where status=?", code);
      task(
          f,
          "calls:urgent",
          calls,
          "calls where priority in ('URGENT','VERY_URGENT') and status='PENDING_ROUTE'");
      task(
          f,
          "calls:today",
          calls,
          "calls where date(created_at)=date(utc_timestamp()+interval 8 hour)");
      task(f, "calls", calls, "calls where status='PENDING_ROUTE'");
      task(f, "calls:recent", calls, "calls");
      source(f, "calls", "calls", "call_no", "true");
    }
    if (auth.granted(actor, "dispatch.write")
        || ((boss || cr) && auth.granted(actor, "dispatch.read"))) {
      String region = dispatch.scope(actor);
      String scope =
          region == null
              ? "true"
              : "region_code=(select region_code from users where id=" + actor + ")";
      String visible =
          region == null ? "true" : "id in (select id from order_regions where " + scope + ")";
      task(
          f,
          "dispatch:team",
          "id,order_no number,status,problem title",
          "work_orders where status!='COMPLETED' and " + visible);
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
    if (auth.granted(actor, "quotes.write")
        || ((cr || boss) && auth.granted(actor, "quotes.read"))) {
      if (auth.granted(actor, "quotes.write"))
        task(
            f,
            "quotes:instant",
            "id,concat('SR-',id) number,submitted_at createdAt",
            "service_reports where report_type='P_INSTANT' and not exists(select 1 from"
                + " instant_quotes iq where iq.report_id=service_reports.id)");
      source(f, "quotes", "quotations", "quote_no", "true");
      task(
          f,
          "quotes",
          "id,quote_no as number,status,category,created_at createdAt,(select contract_no from"
              + " contracts where id=quotations.contract_id) contractNo",
          "quotations where status='OPEN_POOL'");
      task(
          f,
          "quotes:following",
          "id,quote_no as number,status,category,created_at createdAt,(select contract_no from"
              + " contracts where id=quotations.contract_id) contractNo",
          "quotations where status in ('IN_PROGRESS','CLIENT_ACCEPTED') and owner_id=?",
          actor);
    }
    if (auth.granted(actor, "tenders.write") || boss && auth.granted(actor, "tenders.read")) {
      source(f, "tenders", "tenders", "tender_no", "true");
      for (String state : List.of("PENDING_BID", "SUBMITTED", "WON"))
        task(
            f,
            state.equals("PENDING_BID") ? "tenders" : "tenders:" + state.toLowerCase(Locale.ROOT),
            "id,tender_no as number,status,title,deadline_at deadline",
            "tenders where status=?",
            state);
    }
    if (auth.granted(actor, "warehouse.write")
        || (boss || pur || cr) && auth.granted(actor, "warehouse.read")) {
      String today = "stock_movements where date(created_at)=date(utc_timestamp()+interval 8 hour)";
      task(f, "warehouse:in", "id,sku_code number,qty", today + " and qty>0");
      task(f, "warehouse:out", "id,sku_code number,qty", today + " and qty<0");
      task(
          f,
          "warehouse:flow",
          "id,sku_code number,qty,location,kind status,created_at createdAt",
          "stock_movements");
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
      task(
          f,
          "finance:recent",
          "id,reference_no number,channel title,amount,received_at createdAt",
          "payments");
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
select a.id eventId,s.code,s.entity,s.id,s.ref as number,u.display_name actor,a.action,a.created_at createdAt
from audit_logs a join users u on u.id=a.user_id join (
"""
                    + String.join(" union all ", f.sources)
                    + ") s on s.entity=a.entity and s.id=a.entity_id order by a.id desc limit 10"));
    return Result.ok(out);
  }
}
