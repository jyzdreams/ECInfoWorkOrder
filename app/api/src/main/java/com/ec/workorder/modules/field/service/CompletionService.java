package com.ec.workorder.modules.field.service;

import static com.baomidou.mybatisplus.core.toolkit.Wrappers.lambdaQuery;
import static org.springframework.http.HttpStatus.*;

import com.ec.workorder.common.*;
import com.ec.workorder.modules.call.service.ReplayService;
import com.ec.workorder.modules.field.dto.CompletionForms.*;
import com.ec.workorder.modules.field.entity.*;
import com.ec.workorder.modules.field.mapper.*;
import com.ec.workorder.modules.quotation.dto.Forms.Create;
import com.ec.workorder.modules.quotation.entity.FileLink;
import com.ec.workorder.modules.quotation.mapper.*;
import com.ec.workorder.modules.quotation.service.QuotationService;
import java.time.*;
import java.util.*;
import org.springframework.transaction.annotation.*;

@org.springframework.stereotype.Service
@lombok.RequiredArgsConstructor
@Transactional(isolation = Isolation.READ_COMMITTED)
public class CompletionService {
  private final WorkOrderMapper orders;
  private final org.springframework.jdbc.core.JdbcTemplate db;
  private final com.ec.workorder.modules.auth.AuthMapper auth;

  public void supplement(long actor, long id, long file) {
    var rows =
        db.queryForList(
            "select d.order_id from service_reports s join dispatches d on d.id=s.dispatch_id where"
                + " s.id=? for update",
            Long.class,
            id);
    if (rows.isEmpty()) throw new BizException(NOT_FOUND, "REPORT_NOT_FOUND");
    var sr = reports.selectById(id);
    if (!(jobs.role(actor, "ADMIN")
        || auth.granted(actor, "dispatch.write") && jobs.visible(actor, rows.get(0))
        || jobs.role(actor, "TECHNICIAN") && sr.getSubmittedBy() == actor))
      throw new BizException(FORBIDDEN, "FORBIDDEN");
    if (!Boolean.TRUE.equals(sr.getMissingSignature()))
      throw new BizException(CONFLICT, "ALREADY_SIGNED");
    verify(actor, file, false);
    link("service_reports", id, "ORIGINAL", file);
    db.update(
        "update service_reports set missing_signature=false,missing_reason=null where id=?", id);
    audit.append(actor, "SUPPLEMENT_SIGNATURE", "service_reports", id, sr, Map.of("fileId", file));
  }

  public void supplementPaper(long actor, long id, long file) {
    var rows =
        db.queryForList(
            "select s.order_id from completion_papers s where" + " s.id=? for update",
            Long.class,
            id);
    if (rows.isEmpty()) throw new BizException(NOT_FOUND, "REPORT_NOT_FOUND");
    var sr = papers.selectById(id);
    if (!(jobs.role(actor, "ADMIN")
        || auth.granted(actor, "dispatch.write") && jobs.visible(actor, rows.get(0))
        || jobs.role(actor, "TECHNICIAN") && sr.getSubmittedBy() == actor))
      throw new BizException(FORBIDDEN, "FORBIDDEN");
    if (!Boolean.TRUE.equals(sr.getMissingSignature()))
      throw new BizException(CONFLICT, "ALREADY_SIGNED");
    verify(actor, file, false);
    link("completion_papers", id, "ORIGINAL", file);
    db.update(
        "update completion_papers set missing_signature=false,missing_reason=null where id=?", id);
    audit.append(
        actor, "SUPPLEMENT_SIGNATURE", "completion_papers", id, sr, Map.of("fileId", file));
  }

  private final com.ec.workorder.modules.maintenance.service.MaintenanceService maintenance;
  private final DispatchMapper jobs;
  private final ServiceReportMapper reports;
  private final CompletionPaperMapper papers;
  private final TravelExpenseMapper expenses;
  private final CompletionMapper detail;
  private final OrderAccess access;
  private final ReplayService replay;
  private final AuditService audit;
  private final com.ec.workorder.modules.notice.service.NoticeService notices;
  private final QuotationService quotes;
  private final StoredFileMapper files;
  private final FileLinkMapper links;
  private final com.fasterxml.jackson.databind.ObjectMapper json;

  // [F16~F18] 统一处理未知工单
  private WorkOrder order(long id, boolean lock) {
    var o = lock ? orders.lock(id) : orders.selectById(id);
    if (o == null) throw new BizException(NOT_FOUND, "ORDER_NOT_FOUND");
    return o;
  }

  // [F16~F18] 仅本人已参与工单或管理员
  private void check(long actor, long id) {
    if (!jobs.role(actor, "ADMIN") && !access.assigned(actor, id))
      throw new BizException(FORBIDDEN, "FORBIDDEN");
  }

  // [门禁8] 签字与缺签严格互斥
  private String reason(Document f) {
    if (f.content().isObject()
        && (f.content().has("paperMode") || f.content().has("work"))
        && f.content().path("work").asText().isBlank())
      throw new BizException(BAD_REQUEST, "CONTENT_REQUIRED");
    if ("PHYSICAL".equals(f.content().path("paperMode").asText())) {
      if (f.originalFileId() == null || f.missingSignature() || f.signatureFileId() != null)
        throw new BizException(BAD_REQUEST, "ORIGINAL_REQUIRED");
      return null;
    }
    if (f.originalFileId() != null && !f.content().path("srOriginal").asBoolean())
      throw new BizException(BAD_REQUEST, "INVALID_FILE");
    if (f.missingSignature() == (f.signatureFileId() != null))
      throw new BizException(BAD_REQUEST, "SIGN_REQUIRED");
    if (f.missingSignature() && (f.missingReason() == null || f.missingReason().isBlank()))
      throw new BizException(BAD_REQUEST, "REASON_REQUIRED");
    if (f.content().isNull() || f.content().isTextual() && f.content().asText().isBlank())
      throw new BizException(BAD_REQUEST, "CONTENT_REQUIRED");
    return f.missingSignature() ? f.missingReason().strip() : null;
  }

  // [F16~F18] 校验上传人和用途，避免跨人引用附件
  private void verify(long actor, Long id, boolean image) {
    if (id == null) return;
    var file = files.selectById(id);
    if (file == null
        || file.getUploadedBy() != actor
        || image && !file.getMimeType().startsWith("image/"))
      throw new BizException(BAD_REQUEST, "INVALID_FILE");
  }

  // [F16~F18] 记录文件所属单据
  private void link(String type, long id, String category, Long file) {
    if (file == null) return;
    var l = new FileLink();
    l.setEntityType(type);
    l.setEntityId(id);
    l.setCategory(category);
    l.setFileId(file);
    links.insert(l);
  }

  // [F16~F17] 多图去重，签字独立展示
  private void bind(long actor, String type, long id, Document f) {
    link(type, id, "SIGNATURE", f.signatureFileId());
    if (f.photoFileIds() != null)
      for (Long file : new LinkedHashSet<>(f.photoFileIds())) {
        verify(actor, file, true);
        if (!file.equals(f.signatureFileId())) link(type, id, "PHOTO", file);
      }
  }

  // [F21] 即时维修限无材料阶段的检修或即时单，返修保留原签交流程。
  private boolean instant(long actor, WorkOrder o, Document f, ServiceReport r) {
    boolean eligible =
        o.getParentOrderId() == null
            && o.getMrId() == null
            && Set.of("INSPECTION", "P_INSTANT").contains(o.getOrderType());
    boolean instant = eligible && (f.instantRepair() || "P_INSTANT".equals(o.getOrderType()));
    if (f.instantRepair() && !eligible || instant && f.needQuote() || f.paidOnSite() && !instant)
      throw new BizException(BAD_REQUEST, "INVALID_INSTANT");
    if (f.paidOnSite()) {
      if (f.paymentAmount() == null || f.paymentMethod() == null)
        throw new BizException(BAD_REQUEST, "PAYMENT_REQUIRED");
      verify(actor, f.paymentFileId(), false);
      if (f.paymentFileId() != null
          && (f.paymentFileId().equals(f.signatureFileId())
              || f.photoFileIds() != null && f.photoFileIds().contains(f.paymentFileId())))
        throw new BizException(BAD_REQUEST, "INVALID_FILE");
      r.setPaymentAmount(f.paymentAmount());
      r.setPaymentMethod(f.paymentMethod());
      r.setPaymentNote(f.paymentNote());
      r.setPaymentFileId(f.paymentFileId());
    } else if (f.paymentAmount() != null
        || f.paymentMethod() != null
        || f.paymentNote() != null
        || f.paymentFileId() != null) throw new BizException(BAD_REQUEST, "INVALID_INSTANT");
    r.setPaidOnSite(f.paidOnSite());
    if (instant) o.setOrderType("P_INSTANT");
    return instant;
  }

  // [F16] 服务单、报价和阶段推进同事务提交
  public Long report(long actor, long id, Document f, String key) {
    return replay.once(
        actor,
        "SR_SUBMIT",
        key,
        List.of(id, f),
        Long.class,
        () -> {
          var ref = jobs.selectById(id);
          if (ref == null) throw new BizException(NOT_FOUND, "DISPATCH_NOT_FOUND");
          // [F26] 从派工取期次，不接受前端伪造期号。
          var plan = ref.getVisitId() == null ? null : maintenance.lockVisit(ref);
          if (ref.getStageId() != null) orders.phase(ref.getStageId());
          var o = order(ref.getOrderId(), true);
          var d = jobs.lock(id);
          if (actor != d.getTechnicianId() && !jobs.role(actor, "ADMIN"))
            throw new BizException(FORBIDDEN, "FORBIDDEN");
          if ("SUBMITTED".equals(d.getStatus())
              || reports.selectCount(
                      lambdaQuery(ServiceReport.class).eq(ServiceReport::getDispatchId, id))
                  > 0) throw new BizException(CONFLICT, "SR_EXISTS");
          if (!"STARTED".equals(d.getStatus())) throw new BizException(CONFLICT, "INVALID_STATUS");
          var r = new ServiceReport();
          verify(actor, f.originalFileId(), false);
          if ("PHYSICAL".equals(f.content().path("paperMode").asText()))
            throw new BizException(BAD_REQUEST, "INVALID_FILE");
          r.setMissingReason(reason(f));
          r.setMissingSignature(f.missingSignature());
          verify(actor, f.signatureFileId(), true);
          r.setSignatureFileId(f.signatureFileId());
          r.setDispatchId(id);
          r.setVisitId(d.getVisitId());
          // [F23] 工单锁下复核，完工纸和服务单只接受首份。
          if ("COMPLETED".equals(o.getStatus()))
            throw new BizException(CONFLICT, "DOCUMENT_EXISTS");
          boolean immediate = instant(actor, o, f, r);
          r.setReportType(o.getOrderType());
          r.setContentJson(f.content().toString());
          r.setSubmittedBy(actor);
          r.setSubmittedAt(LocalDateTime.now(ZoneId.of("Asia/Hong_Kong")));
          r.setNeedQuote(f.needQuote());
          if (f.needQuote()) {
            if (f.quoteItems() == null || f.quoteItems().isEmpty())
              throw new BizException(BAD_REQUEST, "ITEMS_REQUIRED");
            r.setQuoteItemsJson(json.valueToTree(f.quoteItems()).toString());
          }
          reports.insert(r);
          link("service_reports", r.getId(), "PAYMENT", r.getPaymentFileId());
          bind(actor, "service_reports", r.getId(), f);
          link("service_reports", r.getId(), "ORIGINAL", f.originalFileId());
          if (f.needQuote())
            quotes.create(
                actor, null, new Create(o.getContractId(), "SR", null, r.getId(), null, "P"));
          d.setStatus("SUBMITTED");
          jobs.updateById(d);
          if (d.getStageId() != null) detail.done(d.getStageId());
          if (plan != null) maintenance.finish(actor, plan, r, o);
          else if (immediate
              || "CM".equals(o.getOrderType())
              || "INSPECTION".equals(o.getOrderType())) {
            o.setStatus("COMPLETED");
            orders.updateById(o);
          }
          notices.completed("SR_SUBMIT", o.getId());
          audit.append(actor, "SR_SUBMIT", "service_reports", r.getId(), null, r);
          return r.getId();
        });
  }

  // [F17/门禁7] 先锁全部阶段再锁工单，普通维修不能空计划完工
  public Long paper(long actor, long id, Document f, String key) {
    return replay.once(
        actor,
        "PAPER_SUBMIT",
        key,
        List.of(id, f),
        Long.class,
        () -> {
          var mr = order(id, false).getMrId();
          var stages = mr == null ? List.<Stage>of() : detail.lockStages(mr);
          var o = order(id, true);
          check(actor, id);
          // [F26] 周期保养只认按次服务单。
          if ("M".equals(o.getOrderType())) throw new BizException(CONFLICT, "SR_REQUIRED");
          if (papers.selectCount(
                  lambdaQuery(CompletionPaper.class).eq(CompletionPaper::getOrderId, id))
              > 0) throw new BizException(CONFLICT, "CP_EXISTS");
          Dispatch cmDispatch = null;
          // [F23] 锁工单后只允许已开工 CM 交一张单据。
          if ("CM".equals(o.getOrderType())) {
            if ("COMPLETED".equals(o.getStatus()))
              throw new BizException(CONFLICT, "DOCUMENT_EXISTS");
            var current =
                jobs.selectOne(
                    lambdaQuery(Dispatch.class)
                        .eq(Dispatch::getOrderId, id)
                        .eq(Dispatch::getStatus, "STARTED")
                        .last("FOR UPDATE"));
            if (current == null || actor != current.getTechnicianId() && !jobs.role(actor, "ADMIN"))
              throw new BizException(CONFLICT, "INVALID_STATUS");
            cmDispatch = current;
          }
          if (f.instantRepair()
              || f.paidOnSite()
              || "P_INSTANT".equals(o.getOrderType()) && o.getParentOrderId() == null)
            throw new BizException(BAD_REQUEST, "INVALID_INSTANT");
          if ("P_NORMAL".equals(o.getOrderType())
              && (stages.isEmpty() || stages.stream().anyMatch(s -> !"DONE".equals(s.status()))))
            throw new BizException(CONFLICT, "STAGES_OPEN");
          if ("INSPECTION".equals(o.getOrderType()))
            throw new BizException(CONFLICT, "INVALID_STATUS");
          // [F18] 无原材料阶段的返修须先提交本次服务单
          if (o.getParentOrderId() != null
              && jobs.selectCount(
                      lambdaQuery(Dispatch.class)
                          .eq(Dispatch::getOrderId, id)
                          .eq(Dispatch::getStatus, "SUBMITTED"))
                  == 0) throw new BizException(CONFLICT, "STAGES_OPEN");
          if (f.content().path("srOriginal").asBoolean())
            throw new BizException(BAD_REQUEST, "INVALID_FILE");
          var p = new CompletionPaper();
          p.setMissingReason(reason(f));
          verify(actor, f.originalFileId(), false);
          p.setMissingSignature(f.missingSignature());
          verify(actor, f.signatureFileId(), true);
          p.setSignatureFileId(f.signatureFileId());
          p.setOrderId(id);
          p.setContentJson(f.content().toString());
          p.setSubmittedBy(actor);
          p.setSubmittedAt(LocalDateTime.now(ZoneId.of("Asia/Hong_Kong")));
          if (cmDispatch != null) {
            cmDispatch.setStatus("SUBMITTED");
            jobs.updateById(cmDispatch);
          }
          papers.insert(p);
          bind(actor, "completion_papers", p.getId(), f);
          link("completion_papers", p.getId(), "ORIGINAL", f.originalFileId());
          o.setStatus("COMPLETED");
          orders.updateById(o);
          notices.completed("PAPER_SUBMIT", o.getId());
          audit.append(actor, "PAPER_SUBMIT", "completion_papers", p.getId(), null, p);
          return p.getId();
        });
  }

  public Travel travel(long actor) {
    var rows = detail.expenses(actor);
    var replaced = new HashSet<Long>();
    rows.forEach(row -> replaced.add(row.getPrevId()));
    var month = YearMonth.now(ZoneId.of("Asia/Hong_Kong"));
    var total =
        rows.stream()
            .filter(
                row ->
                    !replaced.contains(row.getId())
                        && month.equals(YearMonth.from(row.getCreatedAt())))
            .map(TravelExpense::getAmount)
            .reduce(java.math.BigDecimal.ZERO, java.math.BigDecimal::add);
    return new Travel(total, rows);
  }

  // [F18] 仅允许在本单本人车资末端追加修订
  public Long expense(long actor, long id, Expense f, String key) {
    return replay.once(
        actor,
        "TRAVEL",
        key,
        List.of(id, f),
        Long.class,
        () -> {
          order(id, true);
          check(actor, id);
          if ("TAXI".equals(f.transportMode()) && f.receiptFileId() == null)
            throw new BizException(BAD_REQUEST, "RECEIPT_REQUIRED");
          verify(actor, f.receiptFileId(), false);
          if (f.prevId() != null) {
            var prev = expenses.selectById(f.prevId());
            if (prev == null
                || prev.getOrderId() != id
                || prev.getCreatedBy() != actor
                || expenses.selectCount(
                        lambdaQuery(TravelExpense.class).eq(TravelExpense::getPrevId, f.prevId()))
                    > 0) throw new BizException(CONFLICT, "INVALID_REVISION");
          }
          var e = new TravelExpense();
          e.setPrevId(f.prevId());
          e.setOrderId(id);
          e.setTransportMode(f.transportMode());
          e.setAmount(f.amount());
          e.setReceiptFileId(f.receiptFileId());
          e.setRemark(f.remark());
          e.setCreatedBy(actor);
          expenses.insert(e);
          link("travel_expenses", e.getId(), "RECEIPT", f.receiptFileId());
          audit.append(actor, "TRAVEL", "travel_expenses", e.getId(), null, e);
          return e.getId();
        });
  }

  // [F18] 不复用原单已完工阶段，返修说明留在创建审计中
  public Long rework(long actor, long id, Rework f, String key) {
    return replay.once(
        actor,
        "REWORK",
        key,
        List.of(id, f),
        Long.class,
        () -> {
          if (!jobs.visible(actor, id)) throw new BizException(FORBIDDEN, "REGION_FORBIDDEN");
          var parent = order(id, true);
          if (!"COMPLETED".equals(parent.getStatus()))
            throw new BizException(CONFLICT, "INVALID_STATUS");
          var o = new WorkOrder();
          o.setParentOrderId(id);
          o.setContractId(parent.getContractId());
          o.setRegionCode(parent.getRegionCode());
          o.setCreatedBy(actor);
          o.setOrderNo("RW-" + UUID.randomUUID());
          o.setOrderType("P_INSTANT");
          o.setStatus("SCHEDULED");
          orders.insert(o);
          audit.append(actor, "REWORK", "work_orders", o.getId(), null, new ReworkAudit(o, f));
          return o.getId();
        });
  }

  private record ReworkAudit(WorkOrder order, Rework request) {}

  // [F16~F18] 一致性快照读取完工记录与修订链
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public Summary summary(long actor, long id) {
    if (!access.readable(actor, id)) throw new BizException(FORBIDDEN, "FORBIDDEN");
    var o = order(id, false);
    return new Summary(
        orders.named(id),
        detail.stages(o.getMrId()),
        detail.reports(id),
        papers.selectOne(lambdaQuery(CompletionPaper.class).eq(CompletionPaper::getOrderId, id)),
        expenses.selectList(
            lambdaQuery(TravelExpense.class)
                .eq(TravelExpense::getOrderId, id)
                .orderByAsc(TravelExpense::getId)),
        detail.attachments(id),
        o.getMrId() == null ? List.of() : detail.materials(o.getMrId()),
        orders.selectList(lambdaQuery(WorkOrder.class).eq(WorkOrder::getParentOrderId, id)).stream()
            .filter(child -> access.readable(actor, child.getId()))
            .toList(),
        db.queryForList(
            """
select a.action,a.created_at time,u.display_name operator from audit_logs a join users u on u.id=a.user_id
where (a.entity='work_orders' and a.entity_id=?) or (a.entity='dispatches' and a.entity_id in(select id from dispatches where order_id=?))
or (a.entity='service_reports' and a.entity_id in(select s.id from service_reports s join dispatches d on d.id=s.dispatch_id where d.order_id=?))
or (a.entity='completion_papers' and a.entity_id in(select id from completion_papers where order_id=?))
or (a.entity='travel_expenses' and a.entity_id in(select id from travel_expenses where order_id=?)) order by a.id desc
""",
            id,
            id,
            id,
            id,
            id));
  }
}
