package com.ec.workorder.modules.instant.service;

import static com.baomidou.mybatisplus.core.toolkit.Wrappers.lambdaQuery;
import static org.springframework.http.HttpStatus.*;

import com.ec.workorder.common.*;
import com.ec.workorder.modules.call.service.ReplayService;
import com.ec.workorder.modules.field.entity.*;
import com.ec.workorder.modules.field.mapper.*;
import com.ec.workorder.modules.instant.dto.InstantForms.*;
import com.ec.workorder.modules.instant.entity.InstantQuote;
import com.ec.workorder.modules.instant.mapper.InstantMapper;
import com.ec.workorder.modules.quotation.dto.Forms.ContractOption;
import com.ec.workorder.modules.quotation.mapper.QuotationMapper;
import java.util.*;
import org.springframework.transaction.annotation.*;

@org.springframework.stereotype.Service
@lombok.RequiredArgsConstructor
@Transactional(isolation = Isolation.READ_COMMITTED)
public class InstantService {
  private final InstantMapper mapper;
  private final QuotationMapper contracts;
  private final WorkOrderMapper orders;
  private final DispatchMapper jobs;
  private final AuditService audit;
  private final ReplayService replay;

  // [F22] 仅列已完工即时维修，排除旧返修单。
  public List<Entry> list(long before, String q) {
    return mapper.list(before, q.strip());
  }

  // [F22] 锁定已签交服务单，同单只允许一份归档。
  public InstantQuote archive(long actor, long id, Archive f, String key) {
    return replay.once(
        actor,
        "INSTANT_QUOTE",
        key,
        List.of(id, f),
        InstantQuote.class,
        () -> {
          if (mapper.lockReport(id) == null) throw new BizException(CONFLICT, "NOT_INSTANT");
          var old =
              mapper.selectOne(lambdaQuery(InstantQuote.class).eq(InstantQuote::getReportId, id));
          if (old != null) {
            if (old.getAmount().compareTo(f.amount()) != 0
                || !old.getDescription().equals(f.description().strip()))
              throw new BizException(CONFLICT, "ARCHIVE_EXISTS");
            return old;
          }
          var row = new InstantQuote();
          row.setReportId(id);
          row.setQuoteNo("IQ-" + id);
          row.setCreatedBy(actor);
          row.setAmount(f.amount());
          row.setDescription(f.description().strip());
          mapper.insert(row);
          audit.append(actor, "INSTANT_ARCHIVE", "instant_quotes", row.getId(), null, row);
          return row;
        });
  }

  // [F23] 仅提供选约所需信息。
  public List<ContractOption> options(String q) {
    return contracts.options(
        "%" + q.strip().replace("!", "!!").replace("%", "!%").replace("_", "!_") + "%");
  }

  // [F23~F24] 撞期先提交预警审计，主管确认请求重新核对当日排程。
  public Outcome direct(long actor, Direct f, String key) {
    return replay.once(
        actor,
        f.confirmConflict() ? "CM_CONFIRM" : "CM_DIRECT",
        key,
        f,
        Outcome.class,
        () -> {
          if (!f.endAt().isAfter(f.startAt()) || !jobs.role(f.technicianId(), "TECHNICIAN"))
            throw new BizException(BAD_REQUEST, "INVALID_SCHEDULE");
          boolean create = f.orderId() == null;
          if (create
              && (f.contractId() == null
                  || f.problem() == null
                  || f.problem().isBlank()
                  || contracts.contract(f.contractId()) == null))
            throw new BizException(BAD_REQUEST, "INVALID_CM");
          String region = jobs.lockTechnician(f.technicianId());
          var o = create ? new WorkOrder() : orders.lock(f.orderId());
          // [F23] 回排只能针对受阻的 CM，非管理员不得跨区。
          if (!create
              && (o == null
                  || !"CM".equals(o.getOrderType())
                  || !"BLOCKED_REQUEUE".equals(o.getStatus())))
            throw new BizException(CONFLICT, "INVALID_STATUS");
          if (!jobs.role(actor, "ADMIN")
              && (region == null
                  || !region.equals(mapper.region(actor))
                  || !create && !region.equals(o.getRegionCode())))
            throw new BizException(FORBIDDEN, "REGION_FORBIDDEN");
          // [F24] 香港本地时间，跨日覆盖每个占用日期，零点结束不占次日。
          var conflicts =
              mapper.clashes(
                  f.technicianId(),
                  f.startAt().toLocalDate().atStartOfDay(),
                  f.endAt().minusNanos(1).toLocalDate().plusDays(1).atStartOfDay());
          // [F24] 确认期间有新增或变更的冲突时，必须重新提示。
          if (!conflicts.isEmpty()
              && (!f.confirmConflict()
                  || f.confirmedConflicts() != null
                      && !f.confirmedConflicts().containsAll(conflicts))) {
            audit.append(actor, "CM_CONFLICT", "users", f.technicianId(), f, conflicts);
            return new Outcome(null, null, conflicts);
          }
          if (create) {
            o.setOrderType("CM");
            o.setContractId(f.contractId());
            o.setProblem(f.problem().strip());
            o.setUrgent(f.urgent());
            o.setRegionCode(region);
            o.setCreatedBy(actor);
            o.setOrderNo(
                "CM-" + UUID.randomUUID().toString().substring(0, 12).toUpperCase(Locale.ROOT));
          }
          o.setStatus("SCHEDULED");
          if (create) orders.insert(o);
          else orders.updateById(o);
          var d = new Dispatch();
          d.setOrderId(o.getId());
          d.setTechnicianId(f.technicianId());
          d.setSupervisorId(actor);
          d.setStartAt(f.startAt());
          d.setEndAt(f.endAt());
          d.setStatus("ASSIGNED");
          jobs.insert(d);
          audit.append(
              actor,
              f.confirmConflict() ? "CM_CONFIRM" : "CM_DIRECT",
              "work_orders",
              o.getId(),
              conflicts,
              f);
          audit.append(actor, "DISPATCH", "dispatches", d.getId(), null, d);
          return new Outcome(o.getId(), d.getId(), conflicts);
        });
  }
}
