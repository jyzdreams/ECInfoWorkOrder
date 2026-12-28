package com.ec.workorder.modules.governance.service;

import static org.springframework.http.HttpStatus.*;

import com.ec.workorder.common.*;
import com.ec.workorder.modules.auth.AuthMapper;
import com.ec.workorder.modules.call.service.ReplayService;
import com.ec.workorder.modules.field.mapper.DispatchMapper;
import com.ec.workorder.modules.finance.service.FinanceService;
import com.ec.workorder.modules.governance.dto.GovernanceForms.*;
import com.ec.workorder.modules.governance.entity.ChangeRequest;
import com.ec.workorder.modules.governance.mapper.*;
import java.time.*;
import java.util.*;
import org.springframework.transaction.annotation.*;

@org.springframework.stereotype.Service
@lombok.RequiredArgsConstructor
@Transactional(isolation = Isolation.READ_COMMITTED)
public class GovernanceService {
  private final ChangeMapper changes;
  private final ReportsMapper reports;
  private final DispatchMapper jobs;
  private final FinanceService finance;
  private final AuthMapper auth;
  private final AuditService audit;
  private final com.ec.workorder.modules.notice.service.NoticeService notices;
  private final ReplayService replay;
  private final com.fasterxml.jackson.databind.ObjectMapper json;

  private boolean admin(long a) {
    return jobs.role(a, "ADMIN") || jobs.role(a, "BOSS");
  }

  private boolean supervisor(long a) {
    return jobs.role(a, "SUPERVISOR");
  }

  // [F33] 财务只能关联发票，报价员仅可关联本人中单，主管仅可关联本区工单。
  public List<Source> sources(long a) {
    boolean all = admin(a);
    return changes.sources(
        a,
        all,
        jobs.role(a, "QUOTER"),
        all || jobs.role(a, "WAREHOUSE"),
        supervisor(a),
        jobs.scope(a),
        auth.granted(a, "finance.read"));
  }

  public List<ChangeRequest> list(long a) {
    return changes.visible(a, admin(a), supervisor(a), jobs.scope(a));
  }

  private boolean matches(Long supplied, Long actual) {
    return supplied == null || supplied.equals(actual);
  }

  private String detail(String text) {
    return json.createObjectNode().put("description", text == null ? "" : text.strip()).toString();
  }

  // [F33/C-13] 只新增关联记录，不修改任何上游单据。
  public long create(long a, Create f, String key) {
    return replay.once(
        a,
        "CHANGE_REQUEST",
        key,
        f,
        Long.class,
        () -> {
          if (f.invoiceId() == null
              && f.workOrderId() == null
              && f.poId() == null
              && f.mrId() == null
              && f.quotationId() == null) throw new BizException(BAD_REQUEST, "SOURCE_REQUIRED");
          if ("REFUND".equals(f.changeType()) != (f.invoiceId() != null))
            throw new BizException(BAD_REQUEST, "REFUND_INVOICE_REQUIRED");
          var s =
              sources(a).stream()
                  .filter(
                      x ->
                          matches(f.quotationId(), x.quotationId())
                              && matches(f.mrId(), x.mrId())
                              && matches(f.poId(), x.poId())
                              && matches(f.workOrderId(), x.workOrderId())
                              && matches(f.invoiceId(), x.invoiceId())
                              && switch (x.kind()) {
                                case "invoiceId" -> f.invoiceId() != null;
                                case "workOrderId" -> f.workOrderId() != null;
                                case "poId" -> f.poId() != null;
                                case "mrId" -> f.mrId() != null;
                                default -> f.quotationId() != null;
                              })
                  .findFirst()
                  .orElseThrow(() -> new BizException(FORBIDDEN, "SOURCE_FORBIDDEN"));
          var c = new ChangeRequest();
          c.setRequestNo(
              "CR-" + UUID.randomUUID().toString().substring(0, 18).toUpperCase(Locale.ROOT));
          c.setQuotationId(s.quotationId());
          c.setMrId(s.mrId());
          c.setPoId(s.poId());
          c.setWorkOrderId(s.workOrderId());
          c.setInvoiceId(s.invoiceId());
          c.setChangeType(f.changeType());
          c.setSummary(f.summary().strip());
          c.setDetailJson(detail(f.detail()));
          c.setRequestedBy(a);
          c.setStatus("PENDING");
          changes.insert(c);
          notices.publish("CHANGE_REQUEST", c.getId());
          audit.append(a, "CHANGE_REQUEST", "change_requests", c.getId(), null, c);
          return c.getId();
        });
  }

  // [F33] 先审后结，审批只留处理结论，退款另行走门禁9。
  public long review(long a, long id, Review f, String key) {
    return replay.once(
        a,
        "CHANGE_REVIEW",
        key,
        List.of(id, f),
        Long.class,
        () -> {
          var old = changes.lock(id);
          if (old == null) throw new BizException(NOT_FOUND, "CHANGE_NOT_FOUND");
          if (!admin(a)
              && (old.getWorkOrderId() == null
                  || old.getInvoiceId() != null
                  || !jobs.visible(a, old.getWorkOrderId())))
            throw new BizException(FORBIDDEN, "REGION_FORBIDDEN");
          if (!("PENDING".equals(old.getStatus()) && !"CLOSED".equals(f.status())
              || "APPROVED".equals(old.getStatus()) && "CLOSED".equals(f.status())))
            throw new BizException(CONFLICT, "CHANGE_FINAL");
          var patch = new ChangeRequest();
          patch.setId(id);
          patch.setStatus(f.status());
          patch.setResolutionNote(f.resolutionNote().strip());
          patch.setReviewedBy(a);
          patch.setReviewedAt(LocalDateTime.now(ZoneId.of("Asia/Hong_Kong")));
          changes.updateById(patch);
          audit.append(a, "CHANGE_REVIEW", "change_requests", id, old, changes.selectById(id));
          return id;
        });
  }

  public List<Audit> recent() {
    return reports.audit();
  }

  // [F35] 未授权板块返回 null，票款直接复用财务台账的精确净额。
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public Overview overview(long a) {
    boolean all = admin(a), sup = supervisor(a);
    if (jobs.role(a, "TECHNICIAN"))
      return new Overview(null, null, null, reports.personal(a), null, null, null);
    Finance money = null;
    if (auth.granted(a, "finance.read")) {
      var l = finance.ledger();
      money = new Finance(l.invoiced(), l.received(), l.outstanding(), l.reversals().size());
    }
    return new Overview(
        all || jobs.role(a, "CS") || jobs.role(a, "CR") ? reports.calls() : null,
        all || jobs.role(a, "TENDER") ? reports.tenders() : null,
        all || jobs.role(a, "QUOTER") ? reports.quotes(a, all) : null,
        all || sup ? reports.field(all, jobs.scope(a)) : null,
        all || jobs.role(a, "WAREHOUSE") || jobs.role(a, "PUR") || jobs.role(a, "CR")
            ? reports.warehouse()
            : null,
        money,
        auth.granted(a, "changes.read") ? changes.counts(a, all, sup, jobs.scope(a)) : null);
  }

  public java.util.Map<String, Object> insights(long a) {
    boolean all = admin(a), field = all || supervisor(a), cs = all || jobs.role(a, "CS");
    String region = jobs.scope(a);
    return java.util.Map.of(
        "areas",
        reports.areas(),
        "tickets",
        field ? reports.tickets(all, region) : List.of(),
        "trend",
        field || cs ? reports.trend(cs, field, all, region) : List.of(),
        "distribution",
        field ? reports.distribution(all, region) : List.of(),
        "alerts",
        field ? reports.alerts(all, region) : List.of(),
        "conversion",
        all || jobs.role(a, "QUOTER") ? reports.conversion(all, a) : List.of(),
        "pending",
        auth.granted(a, "finance.read") ? finance.pending() : List.of());
  }
}
