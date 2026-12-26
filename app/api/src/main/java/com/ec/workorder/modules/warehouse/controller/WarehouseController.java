package com.ec.workorder.modules.warehouse.controller;

import com.ec.workorder.common.*;
import com.ec.workorder.modules.warehouse.dto.Forms.*;
import com.ec.workorder.modules.warehouse.service.WarehouseService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1")
@lombok.RequiredArgsConstructor
public class WarehouseController {
  private final WarehouseService service;

  // [F09] 库存台账。
  @GetMapping("/stock")
  @Permission("warehouse.read")
  public Result<List<Inventory>> stock(
      @RequestParam(defaultValue = "9223372036854775807") long before) {
    return Result.ok(service.stock(before));
  }

  // [F09] 调整旧货实存。
  @PostMapping("/stock")
  @Permission("warehouse.write")
  public Result<Long> save(@RequestAttribute long actor, @Valid @RequestBody Stock form) {
    return Result.ok(service.save(actor, form));
  }

  // [F09] 申请单检索。
  @GetMapping("/mrs")
  @Permission("warehouse.read")
  public Result<List<Mr>> search(
      @RequestParam(defaultValue = "") String status,
      @RequestParam(defaultValue = "") String q,
      @RequestParam(defaultValue = "9223372036854775807") long before) {
    return Result.ok(service.search(status, q, before));
  }

  // [F09] 申请详情。
  @GetMapping("/mrs/{id}")
  @Permission("warehouse.read")
  public Result<Detail> detail(@PathVariable long id) {
    return Result.ok(service.detail(id));
  }

  // [F09] 登记需求。
  @PostMapping("/mrs/{id}/lines")
  @Permission("warehouse.write")
  public Result<Long> add(
      @RequestAttribute long actor, @PathVariable long id, @Valid @RequestBody Demand form) {
    return Result.ok(service.add(actor, id, form));
  }

  // [F09] 预留旧货。
  @PostMapping("/mrs/{id}/reserve")
  @Permission("warehouse.write")
  public Result<Detail> reserve(
      @RequestAttribute long actor, @PathVariable long id, @Valid @RequestBody Reserve form) {
    return Result.ok(service.reserve(actor, id, form));
  }

  // [F10] 按缺口采购。
  @PostMapping("/mrs/{id}/pos")
  @Permission("warehouse.write")
  public Result<Long> order(
      @RequestAttribute long actor,
      @PathVariable long id,
      @Valid @RequestBody Order form,
      @RequestHeader(value = "X-Idempotency-Key", required = false) String key) {
    return Result.ok(service.order(actor, id, form, key));
  }

  // [F11/门禁5] 追加收货。
  @PostMapping("/pos/{id}/receipts")
  @Permission("warehouse.write")
  public Result<PoView> receive(
      @RequestAttribute long actor, @PathVariable long id, @Valid @RequestBody Receive form) {
    return Result.ok(service.receive(actor, id, form));
  }

  private final com.ec.workorder.modules.warehouse.service.ReleaseService releases;

  // [F12] 主管只读通知。
  @GetMapping("/releases/notices")
  @Permission("warehouse.read")
  public Result<List<Notice>> notices() {
    return Result.ok(releases.notices());
  }

  // [F13] 仓管登记领料人。
  @GetMapping("/releases/recipients")
  @Permission("warehouse.issue")
  public Result<List<Recipient>> recipients() {
    return Result.ok(releases.recipients());
  }

  // [F12/门禁5] 显式按阶段放行。
  @PostMapping("/stages/{stageId}/releases")
  @Permission("warehouse.release")
  public Result<Long> release(
      @RequestAttribute long actor,
      @PathVariable long stageId,
      @Valid @RequestBody ReleaseForm form,
      @RequestHeader(value = "X-Idempotency-Key", required = false) String key) {
    return Result.ok(releases.release(actor, stageId, form, key));
  }

  // [F13/门禁6] 按批次登记领料。
  @PostMapping("/releases/{releaseId}/issues")
  @Permission("warehouse.issue")
  public Result<Long[]> issue(
      @RequestAttribute long actor,
      @PathVariable long releaseId,
      @Valid @RequestBody IssueForm form,
      @RequestHeader(value = "X-Idempotency-Key", required = false) String key) {
    return Result.ok(releases.issue(actor, releaseId, form, key));
  }

  // [F13] 余料退仓。
  @PostMapping("/issues/{issueId}/returns")
  @Permission("warehouse.issue")
  public Result<Long> refund(
      @RequestAttribute long actor,
      @PathVariable long issueId,
      @Valid @RequestBody ReturnForm form) {
    return Result.ok(releases.refund(actor, issueId, form));
  }
}
