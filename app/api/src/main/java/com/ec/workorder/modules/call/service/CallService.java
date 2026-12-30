package com.ec.workorder.modules.call.service;

import static org.springframework.http.HttpStatus.*;

import com.ec.workorder.common.*;
import com.ec.workorder.modules.auth.AuthMapper;
import com.ec.workorder.modules.call.dto.*;
import com.ec.workorder.modules.call.entity.CallEntity;
import com.ec.workorder.modules.call.mapper.CallMapper;
import java.util.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
@RequiredArgsConstructor
public class CallService {
  private final CallMapper calls;
  private final com.ec.workorder.modules.quotation.service.QuotationService quotes;
  private final AuthMapper auth;
  private final ReplayService replay;
  private final AuditService audit;
  private final com.ec.workorder.modules.registry.mapper.ContractMapper registry;
  private final com.ec.workorder.modules.notice.service.NoticeService notices;

  // [F03] 按实时授权显示写操作。
  private final com.ec.workorder.modules.field.mapper.DispatchMapper roles;

  public boolean canWrite(long actor) {
    return auth.granted(actor, "calls.write") || roles.role(actor, "CR")
        || roles.role(actor, "SUPERVISOR");
  }

  private void requireFollowUp(long actor, long id) {
    if (!canWrite(actor) || calls.visible(actor, id) == null)
      throw new BizException(FORBIDDEN, "FORBIDDEN");
  }

  // [F03] 转义搜索通配符。
  private String term(String q) {
    return "%" + q.strip().replace("!", "!!").replace("%", "!%").replace("_", "!_") + "%";
  }

  // [F04] 跨区仅提供主管名录。
  public List<SupervisorVO> directory(String q) {
    return calls.directory(term(q));
  }

  // [F03] 先过滤数据权限再分页。
  public List<CallEntity> search(
      long actor,
      String status,
      String priority,
      String q,
      long before,
      String callType,
      String regionCode) {
    return calls.search(actor, status, priority, term(q), before, callType, regionCode);
  }

  // [F03] 越区禁止读取详情。
  public CallEntity detail(long actor, long id) {
    var row = calls.visible(actor, id);
    if (row == null) throw new BizException(FORBIDDEN, "FORBIDDEN");
    row.setHistory(calls.history(id));
    row.setQuoteId(notices.quote(id));
    row.setOrderId(notices.downstream(actor, id));
    if (row.getQuoteId() != null) {
      var q = calls.quote(row.getQuoteId());
      row.setQuoteNo(q.getQuoteNo());
      row.setQuoteStatus(q.getQuoteStatus());
    }
    if (row.getOrderId() != null) {
      var o = calls.job(row.getOrderId());
      row.setOrderNo(o.getOrderNo());
      row.setOrderStatus(o.getOrderStatus());
      row.setTechnicianName(o.getTechnicianName());
    }
    return row;
  }

  // [F03] 登记请求可安全重试。
  public Long create(long actor, String key, CallRequest input) {
    return replay.once(actor, "CALL_CREATE", key, input, Long.class, () -> register(actor, input));
  }

  // [门禁1] 只允许选取可见合同，保存受理时快照。
  private long register(long actor, CallRequest input) {
    var row =
        input.contractId() != null && auth.granted(actor, "contracts.read")
            ? calls.snapshot(input.contractId())
            : null;
    if (row == null) throw new BizException(BAD_REQUEST, "CONTRACT_REQUIRED");
    if (Boolean.FALSE.equals(registry.enabled(input.contractId())))
      throw new BizException(CONFLICT, "CUSTOMER_DISABLED");
    row.setContractId(input.contractId());
    row.setCallNo(
        "CALL-"
            + java.time.LocalDate.now(java.time.ZoneId.of("Asia/Hong_Kong"))
                .format(java.time.format.DateTimeFormatter.BASIC_ISO_DATE)
            + "-"
            + UUID.randomUUID().toString().substring(0, 8).toUpperCase(Locale.ROOT));
    row.setCreatedBy(actor);
    row.setStatus("PENDING_ROUTE");
    validateIntake(row, input);
    apply(row, input);
    calls.insert(row);
    link(actor, row.getId(), input.fileIds());
    audit.append(actor, "CREATE", "calls", row.getId(), null, calls.selectById(row.getId()));
    if (input.route() != null) advance(actor, row.getId(), input.route());
    return row.getId();
  }

  private void validateIntake(CallEntity snapshot, CallRequest input) {
    if (input.contactSnap() != null && input.contactSnap().isBlank())
      throw new BizException(BAD_REQUEST, "CONTACT_REQUIRED");
    if ("GOVERNMENT".equals(snapshot.getCustomerType())
        && (input.callCode() == null || !calls.validCode(input.callCode())))
      throw new BizException(BAD_REQUEST, "CALL_CODE_REQUIRED");
  }

  private void apply(CallEntity row, CallRequest input) {
    row.setCallCode(input.callCode());
    row.setJNumber(input.jNumber());
    row.setChannel(input.channel());
    row.setCallType(input.callType());
    row.setStatus("PENDING_ROUTE");
    row.setDescription(input.description().strip());
    row.setPriority(
        "CM".equals(input.callType()) && !"VERY_URGENT".equals(input.priority())
            ? "URGENT"
            : Objects.requireNonNullElse(input.priority(), "NORMAL"));
    if (input.contactSnap() != null) row.setContactSnap(input.contactSnap());
    if (input.addressSnap() != null) row.setAddressSnap(input.addressSnap());
    if (input.phoneSnap() != null) row.setPhoneSnap(input.phoneSnap());
  }

  private CallEntity pending(long id) {
    var row = calls.lock(id);
    if (row == null) throw new BizException(NOT_FOUND, "CALL_NOT_FOUND");
    if (!"PENDING_ROUTE".equals(row.getStatus())) throw new BizException(CONFLICT, "CALL_CLOSED");
    return row;
  }

  private void link(long actor, long id, List<Long> ids) {
    if (ids != null)
      for (long file : new LinkedHashSet<>(ids))
        if (calls.attach(actor, id, file) != 1) throw new BizException(BAD_REQUEST, "INVALID_FILE");
  }

  public CallEntity change(long actor, long id, CallRequest input, String reason) {
    var before = pending(id);
    var patch = new CallEntity();
    patch.setId(id);
    if (input != null) {
      validateIntake(calls.snapshot(before.getContractId()), input);
      apply(patch, input);
      link(actor, id, input.fileIds());
    } else {
      patch.setStatus("CANCELLED");
      patch.setCloseResult(reason.strip());
    }
    calls.updateById(patch);
    var after = calls.selectById(id);
    audit.append(actor, input == null ? "CANCEL" : "UPDATE", "calls", id, before, after);
    return after;
  }

  public Object files(long actor, long id, List<Long> ids) {
    if (calls.visible(actor, id) == null) throw new BizException(FORBIDDEN, "FORBIDDEN");
    if (ids != null) {
      calls.lock(id);
      link(actor, id, ids);
      audit.append(actor, "ATTACH", "calls", id, null, ids);
    }
    return calls.attachments(id);
  }

  // [F04] 重放须优先于终态判断。
  public CallEntity route(long actor, long id, String key, RouteRequest input) {
    if (!auth.granted(actor, "calls.write") && !"QUOTE_POOL".equals(input.routeType()))
      throw new BizException(FORBIDDEN, "FORBIDDEN");
    requireFollowUp(actor, id);
    return replay.once(
        actor,
        "CALL_ROUTE",
        key,
        List.of(id, input),
        CallEntity.class,
        () -> advance(actor, id, input));
  }

  // [门禁2] 锁定后重查，三条路径互斥，紧急单也不跳过分流。
  private CallEntity advance(long actor, long id, RouteRequest input) {
    var before = calls.lock(id);
    if (before == null) throw new BizException(NOT_FOUND, "CALL_NOT_FOUND");
    requireFollowUp(actor, id);
    if (!"PENDING_ROUTE".equals(before.getStatus()))
      throw new BizException(CONFLICT, "CALL_CLOSED");
    var patch = new CallEntity();
    patch.setId(id);
    patch.setRouteType(input.routeType());
    switch (input.routeType()) {
      case "CLOSED_ON_SPOT" -> {
        // [门禁2] 即场关闭必须有实际结果，不创建下游单据。
        if (input.closeResult() == null || input.closeResult().matches("(?U)\\s*"))
          throw new BizException(BAD_REQUEST, "RESULT_REQUIRED");
        patch.setCloseResult(input.closeResult().strip());
        patch.setStatus("CLOSED_ON_SPOT");
      }
      case "QUOTE_POOL" -> {
        quotes.fromCall(actor, calls.visible(actor, id));
        patch.setStatus("ROUTED_QUOTE");
      }
      case "DISPATCH" -> {
        // [F04] 仅落主管及所属区域，不自动派师傅。
        var supervisor =
            input.supervisorId() == null ? null : calls.supervisor(input.supervisorId());
        if (supervisor == null) throw new BizException(BAD_REQUEST, "SUPERVISOR_REQUIRED");
        patch.setSupervisorId(supervisor.id());
        patch.setRegionCode(supervisor.regionCode());
        patch.setStatus("ROUTED_DISPATCH");
      }
      default -> throw new BizException(BAD_REQUEST, "INVALID_ROUTE");
    }
    calls.updateById(patch);
    var after = calls.selectById(id);
    notices.publish("ROUTE", id);
    audit.append(actor, "ROUTE", "calls", id, before, after);
    return after;
  }

  public void note(long actor, long id, String note) {
    calls.lock(id);
    requireFollowUp(actor, id);
    audit.append(actor, "NOTE", "calls", id, null, java.util.Map.of("note", note.strip()));
  }
}
