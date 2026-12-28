package com.ec.workorder.modules.maintenance.service;

import static org.springframework.http.HttpStatus.*;

import com.ec.workorder.common.*;
import com.ec.workorder.modules.call.service.ReplayService;
import com.ec.workorder.modules.field.entity.*;
import com.ec.workorder.modules.field.mapper.*;
import com.ec.workorder.modules.maintenance.dto.MaintenanceForms.*;
import com.ec.workorder.modules.maintenance.entity.*;
import com.ec.workorder.modules.maintenance.mapper.*;
import com.ec.workorder.modules.quotation.mapper.QuotationMapper;
import com.ec.workorder.modules.quotation.service.QuotationService;
import java.time.*;
import java.util.*;
import org.springframework.transaction.annotation.*;

@org.springframework.stereotype.Service
@lombok.RequiredArgsConstructor
@Transactional(isolation = Isolation.READ_COMMITTED)
public class MaintenanceService {
  private final PlanMapper plans;
  private final VisitMapper visits;
  private final DispatchMapper jobs;
  private final WorkOrderMapper orders;
  private final QuotationMapper contracts;
  private final QuotationService quotes;
  private final ReplayService replay;
  private final AuditService audit;
  private final com.ec.workorder.modules.field.service.Scheduling scheduling;
  private final org.springframework.jdbc.core.JdbcTemplate db;

  public void schedule(long actor, long id, LocalDate date) {
    var initial = visits.selectById(id);
    if (initial == null) throw new BizException(NOT_FOUND, "VISIT_NOT_FOUND");
    var plan = plans.lock(initial.getPlanId());
    if (!jobs.visible(actor, plan.getWorkOrderId()))
      throw new BizException(NOT_FOUND, "VISIT_NOT_FOUND");
    var v = visits.lock(id);
    if (!"PLANNED".equals(v.getStatus())
        || v.getDispatchId() != null
        || v.getServiceReportId() != null) throw new BizException(CONFLICT, "VISIT_LOCKED");
    if (date.isBefore(plan.getStartDate())
        || (date.isAfter(plan.getEndDate())
            && !LocalDate.now(ZoneId.of("Asia/Hong_Kong")).isAfter(plan.getEndDate())))
      throw new BizException(BAD_REQUEST, "DATE_RANGE");
    var before = v.getScheduledDate();
    v.setScheduledDate(date);
    visits.updateById(v);
    audit.append(actor, "RESCHEDULE", "plan_visits", id, before, date);
  }

  // [F26] 读取按香港业务日即时判定，跨日无需定时任务。
  public List<Row> list(long actor) {
    return plans.rows(null, jobs.scope(actor));
  }

  // [F28] 同一快照分别读取保养与维修进度。
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public Detail detail(long actor, long id) {
    var row =
        plans.rows(id, jobs.scope(actor)).stream()
            .findFirst()
            .orElseThrow(() -> new BizException(NOT_FOUND, "PLAN_NOT_FOUND"));
    return new Detail(
        row,
        plans.periods(id),
        row.groupId() == null ? null : plans.repair(row.groupId()),
        db.queryForList(
            "select b.seq,b.start_date startDate,b.end_date endDate,b.due_date"
                + " dueDate,b.amount,i.invoice_no invoiceNo from billing_periods b left join"
                + " active_period_invoices i on i.period_id=b.id where b.plan_id=? order by b.seq",
            id),
        db.queryForList(
            "select a.action,a.created_at time,u.display_name operator from audit_logs a join users"
                + " u on u.id=a.user_id where (a.entity='maintenance_plans' and a.entity_id=?) or"
                + " (a.entity='plan_visits' and a.entity_id in(select id from plan_visits where"
                + " plan_id=?)) or (a.entity='dispatches' and a.entity_id in(select d.id from"
                + " dispatches d join plan_visits v on d.visit_id=v.id where v.plan_id=?)) order by"
                + " a.id desc",
            id,
            id,
            id));
  }

  // [F28] 仅列同合同未组合的中单或中标材料单。
  public List<Option> options(long actor, long contract) {
    return plans.options(contract, jobs.scope(actor));
  }

  // [F25] 香港日期超过截止日仍保留未做期次。
  private String status(Plan p, int k) {
    return k == p.getTotalVisits()
        ? "COMPLETED"
        : LocalDate.now(ZoneId.of("Asia/Hong_Kong")).isAfter(p.getEndDate())
            ? "EXPIRED_INCOMPLETE"
            : "ACTIVE";
  }

  // [F25/F28] M 与 P 各自持有工单，不共用完工状态。
  private WorkOrder order(long actor, long contract, String group, Long mr) {
    var o = new WorkOrder();
    o.setContractId(contract);
    o.setCreatedBy(actor);
    o.setRegionCode(jobs.region(actor));
    o.setGroupId(group);
    o.setMrId(mr);
    o.setOrderType(mr == null ? "M" : "P_NORMAL");
    o.setOrderNo(
        (mr == null ? "M-" : "P-")
            + UUID.randomUUID().toString().substring(0, 12).toUpperCase(Locale.ROOT));
    o.setStatus("SCHEDULED");
    orders.insert(o);
    audit.append(actor, "ORDER_CREATE", "work_orders", o.getId(), null, o);
    return o;
  }

  // [F28] 可直接建维修 MR，或沿用同一合同的标书/报价 MR 及已有主工单。
  private void repair(long actor, Create f, String group) {
    Long mr = f.mrId();
    if (mr == null) {
      mr = quotes.material(actor, null, null, null, List.of("维修")).mrId();
      db.update("update material_requests set manual_contract_id=? where id=?", f.contractId(), mr);
    } else {
      var origin = orders.mr(mr);
      if (origin == null || origin.contractId() != f.contractId())
        throw new BizException(CONFLICT, "INVALID_MR");
      var id = plans.mainOrder(mr);
      if (id != null) {
        if (!jobs.visible(actor, id)) throw new BizException(FORBIDDEN, "REGION_FORBIDDEN");
        var original = orders.lock(id);
        if (original.getGroupId() != null || !"P_NORMAL".equals(original.getOrderType()))
          throw new BizException(CONFLICT, "MR_GROUPED");
        var patch = new WorkOrder();
        patch.setId(id);
        patch.setGroupId(group);
        orders.updateById(patch);
        audit.append(actor, "MP_LINK", "work_orders", id, original, orders.selectById(id));
        return;
      }
    }
    order(actor, f.contractId(), group, mr);
  }

  // [F25] 每期计划日期独立输入，补做时不改写原计划。
  public Plan create(long actor, Create f, String key) {
    return replay.once(
        actor,
        "PLAN_CREATE",
        key,
        f,
        Plan.class,
        () -> {
          if (contracts.contract(f.contractId()) == null)
            throw new BizException(BAD_REQUEST, "CONTRACT_REQUIRED");
          if (f.totalVisits() != f.scheduledDates().size()
              || f.scheduledDates().stream()
                  .anyMatch(d -> d.isBefore(f.startDate()) || d.isAfter(f.endDate()))
              || !f.combined() && f.mrId() != null)
            throw new BizException(BAD_REQUEST, "INVALID_PLAN");
          String group = f.combined() ? UUID.randomUUID().toString() : null;
          if (group != null) repair(actor, f, group);
          var o = order(actor, f.contractId(), group, null);
          var p = new Plan();
          p.setPlanNo("PLAN" + o.getOrderNo().substring(1));
          p.setWorkOrderId(o.getId());
          p.setContractId(f.contractId());
          p.setGroupId(group);
          p.setStartDate(f.startDate());
          p.setEndDate(f.endDate());
          p.setTotalVisits(f.totalVisits());
          p.setCycleDescription(f.cycleDescription().strip());
          p.setCreatedBy(actor);
          p.setStatus(status(p, 0));
          plans.insert(p);
          int seq = 0;
          for (var day : f.scheduledDates()) {
            var v = new Visit();
            v.setPlanId(p.getId());
            v.setWorkOrderId(o.getId());
            v.setVisitNo(++seq);
            v.setScheduledDate(day);
            v.setStatus("PLANNED");
            visits.insert(v);
          }
          audit.append(actor, "PLAN_CREATE", "maintenance_plans", p.getId(), null, f);
          return p;
        });
  }

  // [F25/F26] 与 CM 共用师傅锁；仅未派或已受阻期次可另派。
  public Dispatch assign(long actor, long id, long visit, Assign f, String key) {
    return replay.once(
        actor,
        "PLAN_ASSIGN",
        key,
        List.of(id, visit, f),
        Dispatch.class,
        () -> {
          if (!f.endAt().isAfter(f.startAt()) || !jobs.role(f.technicianId(), "TECHNICIAN"))
            throw new BizException(BAD_REQUEST, "INVALID_SCHEDULE");
          String region = jobs.lockTechnician(f.technicianId());
          if (!jobs.role(actor, "ADMIN") && (region == null || !region.equals(plans.region(actor))))
            throw new BizException(FORBIDDEN, "REGION_FORBIDDEN");
          var p = plans.lock(id);
          var v = visits.lock(visit);
          if (p == null || v == null || v.getPlanId() != id)
            throw new BizException(NOT_FOUND, "VISIT_NOT_FOUND");
          if (!jobs.visible(actor, p.getWorkOrderId()))
            throw new BizException(FORBIDDEN, "REGION_FORBIDDEN");
          var o = orders.lock(p.getWorkOrderId());
          if (v.getServiceReportId() != null
              || v.getDispatchId() != null
                  && !"BLOCKED_REQUEUE".equals(jobs.lock(v.getDispatchId()).getStatus()))
            throw new BizException(CONFLICT, "VISIT_ASSIGNED");
          scheduling.check(f.technicianId(), f.startAt(), f.endAt(), null, f.confirmConflict());
          var d = new Dispatch();
          d.setOrderId(o.getId());
          d.setVisitId(visit);
          d.setSupervisorId(actor);
          d.setTechnicianId(f.technicianId());
          d.setStartAt(f.startAt());
          d.setEndAt(f.endAt());
          d.setStatus("ASSIGNED");
          jobs.insert(d);
          v.setDispatchId(d.getId());
          v.setStatus("DISPATCHED");
          visits.updateById(v);
          p.setStatus(status(p, visits.completed(id)));
          plans.updateById(p);
          o.setStatus(jobs.maintenanceStatus(o.getId()));
          orders.updateById(o);
          audit.append(actor, "VISIT_ASSIGN", "dispatches", d.getId(), null, d);
          return d;
        });
  }

  // [F26] 交单与派工共用计划、期次、工单、派工锁序。
  public Plan lockVisit(Dispatch d) {
    var p = plans.lockOrder(d.getOrderId());
    var v = visits.lock(d.getVisitId());
    if (p == null
        || v == null
        || !p.getId().equals(v.getPlanId())
        || !d.getId().equals(v.getDispatchId())
        || v.getServiceReportId() != null) throw new BizException(CONFLICT, "VISIT_CLOSED");
    return p;
  }

  // [F26/F27] 服务单只结本期，最后一期才结 M，独立报价和 P 不受影响。
  public void finish(long actor, Plan p, ServiceReport sr, WorkOrder o) {
    var v = visits.lock(sr.getVisitId());
    v.setServiceReportId(sr.getId());
    v.setStatus("DONE");
    visits.updateById(v);
    int k = visits.completed(p.getId());
    p.setStatus(status(p, k));
    plans.updateById(p);
    o.setStatus(k == p.getTotalVisits() ? "COMPLETED" : jobs.maintenanceStatus(o.getId()));
    orders.updateById(o);
    audit.append(actor, "VISIT_DONE", "plan_visits", v.getId(), null, v);
  }
}
