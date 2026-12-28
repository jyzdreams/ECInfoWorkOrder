package com.ec.workorder.modules.field.service;

import static com.baomidou.mybatisplus.core.toolkit.Wrappers.lambdaQuery;
import static org.springframework.http.HttpStatus.*;

import com.ec.workorder.common.*;
import com.ec.workorder.modules.auth.AuthMapper;
import com.ec.workorder.modules.call.service.ReplayService;
import com.ec.workorder.modules.field.dto.FieldForms.*;
import com.ec.workorder.modules.field.entity.*;
import com.ec.workorder.modules.field.mapper.*;
import java.time.*;
import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;

@Service
@lombok.RequiredArgsConstructor
@Transactional(isolation = Isolation.READ_COMMITTED)
public class FieldService {
  private final WorkOrderMapper orders;
  private final DispatchMapper jobs;
  private final AuthMapper auth;
  private final AuditService audit;
  private final com.ec.workorder.modules.field.service.Scheduling scheduling;
  private final org.springframework.jdbc.core.JdbcTemplate db;
  private final ReplayService replay;

  public record Direct(
      @jakarta.validation.constraints.Positive long contractId,
      @jakarta.validation.constraints.NotBlank @jakarta.validation.constraints.Size(max = 40)
          String region,
      @jakarta.validation.constraints.NotBlank @jakarta.validation.constraints.Size(max = 1000)
          String problem,
      @jakarta.validation.constraints.NotNull
          @jakarta.validation.constraints.Pattern(regexp = "NORMAL|HIGH|URGENT")
          String priority) {}

  public Long direct(long actor, Direct f, String key) {
    return replay.once(
        actor,
        "DIRECT_INSPECTION",
        key,
        f,
        Long.class,
        () -> {
          String scope = jobs.scope(actor);
          if (scope != null && !scope.equals(f.region()))
            throw new BizException(FORBIDDEN, "FORBIDDEN");
          if (db.queryForList("select id from contracts where id=?", Long.class, f.contractId())
              .isEmpty()) throw new BizException(NOT_FOUND, "CONTRACT_NOT_FOUND");
          var o = new WorkOrder();
          o.setContractId(f.contractId());
          o.setCreatedBy(actor);
          o.setProblem(f.problem());
          o.setUrgent("URGENT".equals(f.priority()));
          o.setRegionCode(f.region());
          o.setOrderType("INSPECTION");
          o.setStatus("SCHEDULED");
          o.setOrderNo("WO-" + UUID.randomUUID());
          orders.insert(o);
          o.setOrderNo("WO-D-" + o.getId());
          orders.updateById(o);
          db.update("update work_orders set direct_priority=? where id=?", f.priority(), o.getId());
          audit.append(actor, "DIRECT_INSPECTION", "work_orders", o.getId(), null, f);
          return o.getId();
        });
  }

  // [F14~F15/门禁5] 只列仍可建主单的来源。
  public List<Option> sources(long actor) {
    return orders.sources(jobs.scope(actor));
  }

  // [F14~F15/门禁5] 每阶段一项，检修工单不带阶段。
  public List<OrderView> orders(long actor) {
    return orders.orders(jobs.scope(actor));
  }

  // [F14~F15/门禁5] 限定师傅角色。
  public List<Technician> technicians(String q) {
    return jobs.technicians(q);
  }

  // [F14~F15/门禁5] 师傅的查询条件由服务端覆盖，兼任其他角色也不放宽。
  public List<Task> tasks(long actor, Long tech, LocalDate from, LocalDate to) {
    if (jobs.role(actor, "TECHNICIAN")) tech = actor;
    else if (!auth.granted(actor, "dispatch.read")) throw new BizException(FORBIDDEN, "FORBIDDEN");
    return jobs.tasks(null, tech, from, to, jobs.scope(actor));
  }

  // [F14~F15/门禁5] 锁定来源后检查原始主单，返修单独立。
  public Long create(long actor, Source f, String key) {
    return replay.once(
        actor,
        "ORDER_CREATE",
        key,
        f,
        Long.class,
        () -> {
          boolean call = f.callId() != null;
          if (call == (f.mrId() != null)) throw new BizException(BAD_REQUEST, "INVALID_SOURCE");
          var origin = call ? orders.call(f.callId()) : orders.mr(f.mrId());
          if (origin == null) throw new BizException(CONFLICT, "INVALID_SOURCE");
          String region = jobs.scope(actor);
          if (call && region != null && !region.equals(origin.regionCode()))
            throw new BizException(FORBIDDEN, "REGION_FORBIDDEN");
          if (orders.selectCount(
                  lambdaQuery(WorkOrder.class)
                      .isNull(WorkOrder::getParentOrderId)
                      .eq(call, WorkOrder::getCallId, f.callId())
                      .eq(!call, WorkOrder::getMrId, f.mrId()))
              > 0) throw new BizException(CONFLICT, "ORDER_EXISTS");
          var o = new WorkOrder();
          o.setContractId(origin.contractId());
          o.setRegionCode(call ? origin.regionCode() : region);
          o.setCreatedBy(actor);
          o.setCallId(f.callId());
          o.setMrId(f.mrId());
          o.setOrderType(call ? "INSPECTION" : "P_NORMAL");
          o.setStatus("SCHEDULED");
          // [F14~F15/门禁5] 事务内以自增主键生成唯一短号。
          o.setOrderNo(UUID.randomUUID().toString());
          orders.insert(o);
          o.setOrderNo(
              "WO-"
                  + LocalDate.now(ZoneId.of("Asia/Hong_Kong"))
                      .format(java.time.format.DateTimeFormatter.BASIC_ISO_DATE)
                  + "-"
                  + String.format(Locale.ROOT, "%04d", o.getId()));
          orders.updateById(o);
          audit.append(actor, "ORDER_CREATE", "work_orders", o.getId(), null, o);
          return o.getId();
        });
  }

  // [F14~F15/门禁5] 阶段先于工单加锁，禁止跳过材料单阶段。
  private WorkOrder lock(long id, Phase phase) {
    var o = orders.lock(id);
    if (o == null) throw new BizException(NOT_FOUND, "ORDER_NOT_FOUND");
    if ("COMPLETED".equals(o.getStatus())
        || !Objects.equals(o.getMrId(), phase == null ? null : Long.valueOf(phase.mrId())))
      throw new BizException(CONFLICT, "INVALID_STAGE");
    return o;
  }

  // [F14~F15/门禁5] 指定的阶段必须存在。
  private Phase phase(Long id) {
    if (id == null) return null;
    var p = orders.phase(id);
    if (p == null) throw new BizException(CONFLICT, "INVALID_STAGE");
    return p;
  }

  // [F14~F15/门禁5] 预排允许未放行，回排新增记录。
  public Long schedule(long actor, long id, Schedule f, String key) {
    return replay.once(
        actor,
        "DISPATCH",
        key,
        List.of(id, f),
        Long.class,
        () -> {
          if (!f.endAt().isAfter(f.startAt()) || !jobs.role(f.technicianId(), "TECHNICIAN"))
            throw new BizException(BAD_REQUEST, "INVALID_SCHEDULE");
          // [F24] 与 CM 共享师傅排程锁，普通派工不能绕过 CM 撞期确认。
          String technicianRegion = jobs.lockTechnician(f.technicianId());
          String region = jobs.scope(actor);
          if (region != null && (!region.equals(technicianRegion) || !jobs.visible(actor, id)))
            throw new BizException(FORBIDDEN, "REGION_FORBIDDEN");
          var p = phase(f.stageId());
          var o = lock(id, p);
          // [F25] 保养必须按期次派工，保留历史无计划 M 工单。
          if ("M".equals(o.getOrderType()) && orders.planned(id))
            throw new BizException(CONFLICT, "VISIT_REQUIRED");
          if ("CM".equals(o.getOrderType())) throw new BizException(CONFLICT, "CM_DIRECT_REQUIRED");
          if (p != null && "DONE".equals(p.status()))
            throw new BizException(CONFLICT, "INVALID_STAGE");
          // [F14~F15/门禁5] 同工单锁内串行检查有效派工，包含无阶段检修。
          if (jobs.selectCount(
                  lambdaQuery(Dispatch.class)
                      .eq(Dispatch::getOrderId, id)
                      .eq(Dispatch::getTechnicianId, f.technicianId())
                      .eq(p != null, Dispatch::getStageId, f.stageId())
                      .isNull(p == null, Dispatch::getStageId)
                      .in(Dispatch::getStatus, "ASSIGNED", "STARTED"))
              > 0) throw new BizException(CONFLICT, "DISPATCH_EXISTS");
          scheduling.check(f.technicianId(), f.startAt(), f.endAt(), null, f.confirmConflict());
          var d = new Dispatch();
          d.setOrderId(id);
          d.setStageId(f.stageId());
          d.setSupervisorId(actor);
          d.setTechnicianId(f.technicianId());
          d.setStartAt(f.startAt());
          d.setEndAt(f.endAt());
          d.setStatus("ASSIGNED");
          jobs.insert(d);
          if ("BLOCKED_REQUEUE".equals(o.getStatus())) {
            o.setStatus("SCHEDULED");
            orders.updateById(o);
          }
          audit.append(actor, "DISPATCH", "dispatches", d.getId(), null, d);
          return d.getId();
        });
  }

  public Map<String, Boolean> access(long actor) {
    boolean execute = technician(actor);
    return Map.of("execute", execute, "read", execute || auth.granted(actor, "dispatch.read"));
  }

  private boolean technician(long actor) {
    return jobs.role(actor, "TECHNICIAN");
  }

  public void change(long actor, long id, Schedule f) {
    var ref = jobs.selectById(id);
    if (ref == null) throw new BizException(NOT_FOUND, "DISPATCH_NOT_FOUND");
    if (!jobs.visible(actor, ref.getOrderId()))
      throw new BizException(FORBIDDEN, "REGION_FORBIDDEN");
    if (f != null) {
      if (!f.endAt().isAfter(f.startAt()) || !technician(f.technicianId()))
        throw new BizException(BAD_REQUEST, "INVALID_SCHEDULE");
      String region = jobs.scope(actor), target = jobs.lockTechnician(f.technicianId());
      if (region != null && !region.equals(target))
        throw new BizException(FORBIDDEN, "REGION_FORBIDDEN");
    }
    if (ref.getVisitId() != null)
      db.queryForObject(
          "select id from plan_visits where id=? for update", Long.class, ref.getVisitId());
    var o = orders.lock(ref.getOrderId());
    var d = jobs.lock(id);
    if (!"ASSIGNED".equals(d.getStatus()) || "COMPLETED".equals(o.getStatus()))
      throw new BizException(CONFLICT, "DISPATCH_LOCKED");
    var before = jobs.selectById(id);
    if (f == null) {
      d.setStatus("CANCELLED");
      if (d.getVisitId() != null)
        db.update(
            "update plan_visits set status='PLANNED',dispatch_id=null where id=? and dispatch_id=?",
            d.getVisitId(),
            id);
      if ("CM".equals(o.getOrderType())) {
        o.setStatus("BLOCKED_REQUEUE");
        orders.updateById(o);
      }
    } else {
      if (jobs.selectCount(
              lambdaQuery(Dispatch.class)
                  .ne(Dispatch::getId, id)
                  .eq(Dispatch::getOrderId, d.getOrderId())
                  .eq(Dispatch::getTechnicianId, f.technicianId())
                  .eq(d.getStageId() != null, Dispatch::getStageId, d.getStageId())
                  .isNull(d.getStageId() == null, Dispatch::getStageId)
                  .isNull(Dispatch::getVisitId)
                  .in(Dispatch::getStatus, "ASSIGNED", "STARTED"))
          > 0) throw new BizException(CONFLICT, "DISPATCH_EXISTS");
      scheduling.check(f.technicianId(), f.startAt(), f.endAt(), id, f.confirmConflict());
      if (!java.util.Objects.equals(d.getTechnicianId(), f.technicianId()))
        db.update("update dispatches set confirmed_at=null,arrived_at=null where id=?", id);
      d.setTechnicianId(f.technicianId());
      d.setStartAt(f.startAt());
      d.setEndAt(f.endAt());
    }
    jobs.updateById(d);
    audit.append(
        actor, f == null ? "DISPATCH_CANCEL" : "DISPATCH_UPDATE", "dispatches", id, before, d);
  }

  // [F14~F15/门禁5] 先读不可变关联，再按阶段、工单、派工锁序重查。
  public Task execute(long actor, long id, boolean start, String reason) {
    var ref = jobs.selectById(id);
    if (ref == null) throw new BizException(NOT_FOUND, "DISPATCH_NOT_FOUND");
    var p = phase(ref.getStageId());
    var o = lock(ref.getOrderId(), p);
    var d = jobs.lock(id);
    // [F14~F15/门禁5] 管理员仅能代开工，受阻必须本人申报。
    if (actor != d.getTechnicianId() && !(start && jobs.role(actor, "ADMIN")))
      throw new BizException(FORBIDDEN, "FORBIDDEN");
    if (!"ASSIGNED".equals(d.getStatus()) && (start || !"STARTED".equals(d.getStatus())))
      throw new BizException(CONFLICT, "INVALID_STATUS");
    var before = jobs.tasks(id, null, null, null, null).getFirst();
    if (start) {
      // [F14~F15/门禁5] 已开工阶段允许其他师傅或回排师傅继续作业。
      if (p != null && !Set.of("RELEASED", "IN_PROGRESS").contains(p.status()))
        throw new BizException(CONFLICT, "NOT_RELEASED");
      if (p != null) orders.begin(d.getStageId());
      d.setStatus("STARTED");
      o.setStatus("IN_PROGRESS");
    } else {
      // [F14~F15/门禁5] 保留现场原始受阻原因。
      if (reason == null || reason.isBlank())
        throw new BizException(BAD_REQUEST, "REASON_REQUIRED");
      d.setBlockedReason(reason.strip());
      d.setStatus("BLOCKED_REQUEUE");
      o.setStatus("BLOCKED_REQUEUE");
    }
    jobs.updateById(d);
    if (d.getVisitId() != null) o.setStatus(jobs.maintenanceStatus(o.getId()));
    orders.updateById(o);
    var after = jobs.tasks(id, null, null, null, null).getFirst();
    audit.append(actor, start ? "START" : "BLOCK", "dispatches", id, before, after);
    return after;
  }
}
