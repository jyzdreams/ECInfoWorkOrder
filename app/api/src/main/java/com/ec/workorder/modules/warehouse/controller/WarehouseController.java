package com.ec.workorder.modules.warehouse.controller;

import com.ec.workorder.common.*;
import com.ec.workorder.modules.warehouse.dto.Forms.*;
import com.ec.workorder.modules.warehouse.entity.StockLot;
import com.ec.workorder.modules.warehouse.service.WarehouseService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1")
@lombok.RequiredArgsConstructor
public class WarehouseController {
  private final WarehouseService service;

  @PutMapping("/stock/{id}")
  @Permission("warehouse.write")
  public Result<?> edit(
      @RequestAttribute long actor, @PathVariable long id, @Valid @RequestBody Profile body) {
    service.edit(actor, id, body);
    return Result.ok();
  }

  @PutMapping("/stock/prices/{id}")
  @Permission("warehouse.write")
  public Result<?> price(
      @RequestAttribute long actor, @PathVariable long id, @Valid @RequestBody Price body) {
    service.changePrice(actor, id, body);
    return Result.ok();
  }

  @DeleteMapping("/stock/prices/{id}")
  @Permission("warehouse.write")
  public Result<?> deletePrice(@RequestAttribute long actor, @PathVariable long id) {
    service.changePrice(actor, id, null);
    return Result.ok();
  }

  @GetMapping("/warehouse/pos")
  @Permission("warehouse.read")
  public Result<?> pos(
      @RequestParam(defaultValue = "") String status,
      @RequestParam(defaultValue = "") String supplier,
      @RequestParam(defaultValue = "") String q) {
    return Result.ok(service.pos(status, supplier, q));
  }

  // [F09] 按 SKU、库位和可用状态查询库存批次。
  @GetMapping("/warehouse/lots")
  @Permission("warehouse.read")
  public Result<List<StockLot>> lots(
      @RequestParam(defaultValue = "") String sku,
      @RequestParam(defaultValue = "") String location,
      @RequestParam(defaultValue = "false") boolean onlyAvailable) {
    return Result.ok(service.lots(sku, location, onlyAvailable));
  }

  // [F10] 独立创建常规补货 PO，并将幂等键用于防止重复建单。
  @PostMapping("/warehouse/pos")
  @Permission("warehouse.write")
  public Result<Long> standaloneOrder(
      @RequestAttribute long actor,
      @Valid @RequestBody StandaloneOrder form,
      @RequestHeader(value = "X-Idempotency-Key", required = false) String key) {
    return Result.ok(service.standaloneOrder(actor, form, key));
  }

  @GetMapping("/warehouse/kitting")
  @Permission("warehouse.read")
  public Result<?> kitting() {
    return Result.ok(service.kitting());
  }

  @PostMapping("/mrs")
  @Permission("warehouse.manual")
  public Result<Long> manual(
      @RequestAttribute long actor,
      @Valid @RequestBody Manual f,
      @RequestHeader(value = "X-Idempotency-Key", required = false) String key) {
    return Result.ok(service.manual(actor, f, key));
  }

  @PostMapping("/mrs/{mr}/lines/{line}/pair")
  @Permission("warehouse.write")
  public Result<Void> pair(
      @RequestAttribute long actor,
      @PathVariable long mr,
      @PathVariable long line,
      @Valid @RequestBody Pair f) {
    service.pair(actor, mr, line, f);
    return Result.ok();
  }

  @GetMapping("/stock/prices")
  @Permission("warehouse.write")
  public Result<List<java.util.Map<String, Object>>> prices() {
    return Result.ok(service.prices());
  }

  @PostMapping("/stock/prices")
  @Permission("warehouse.write")
  public Result<Void> price(@RequestAttribute long actor, @Valid @RequestBody Price f) {
    service.price(actor, f);
    return Result.ok();
  }

  @GetMapping("/stock/movements")
  @Permission("warehouse.read")
  public Result<List<Movement>> movements() {
    return Result.ok(service.movements());
  }

  @GetMapping("/stock/incoming")
  @Permission("warehouse.read")
  public Result<List<Incoming>> incoming() {
    return Result.ok(service.incoming());
  }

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
  public Result<List<java.util.Map<String, Object>>> search(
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
  @GetMapping({"/releases/recipients", "/warehouse/recipients"})
  @Permission("warehouse.issue")
  public Result<List<Recipient>> recipients(
      @RequestParam(required = false) Long mrId,
      @RequestParam(required = false) Long stageId) {
    return Result.ok(releases.recipients(mrId, stageId));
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
