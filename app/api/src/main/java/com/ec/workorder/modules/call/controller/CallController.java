package com.ec.workorder.modules.call.controller;

import com.ec.workorder.common.*;
import com.ec.workorder.modules.call.dto.*;
import com.ec.workorder.modules.call.entity.CallEntity;
import com.ec.workorder.modules.call.service.CallService;
import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class CallController {
  private final CallService service;

  // [F03] 仅控制页面入口，写接口独立鉴权。
  @GetMapping("/calls/can-write")
  @Permission("calls.read")
  public Result<Boolean> canWrite(@RequestAttribute long actor) {
    return Result.ok(service.canWrite(actor));
  }

  // [F04] 跨区查找主管。
  @GetMapping("/supervisors")
  @Permission("calls.read")
  public Result<List<SupervisorVO>> supervisors(@RequestParam(defaultValue = "") String q) {
    return Result.ok(service.directory(q));
  }

  // [F03] 按编号游标筛选。
  @GetMapping("/calls")
  @Permission("calls.read")
  public Result<List<CallEntity>> search(
      @RequestAttribute long actor,
      @RequestParam(defaultValue = "") String status,
      @RequestParam(defaultValue = "") String priority,
      @RequestParam(defaultValue = "") String q,
      @RequestParam(defaultValue = "9223372036854775807") long before) {
    return Result.ok(service.search(actor, status, priority, q, before));
  }

  // [F03] 按数据范围查单。
  @GetMapping("/calls/{id}")
  @Permission("calls.read")
  public Result<CallEntity> detail(@RequestAttribute long actor, @PathVariable long id) {
    return Result.ok(service.detail(actor, id));
  }

  // [门禁1] 登记合同来电。
  @PostMapping("/calls")
  @Permission("calls.write")
  public Result<Long> create(
      @RequestAttribute long actor,
      @RequestHeader(value = "X-Idempotency-Key", required = false) String key,
      @Valid @RequestBody CallRequest input) {
    return Result.ok(service.create(actor, key, input));
  }

  // [门禁2] 三向分流。
  @PostMapping("/calls/{id}/route")
  @Permission("calls.write")
  public Result<CallEntity> route(
      @RequestAttribute long actor,
      @PathVariable long id,
      @RequestHeader(value = "X-Idempotency-Key", required = false) String key,
      @Valid @RequestBody RouteRequest input) {
    return Result.ok(service.route(actor, id, key, input));
  }
}
