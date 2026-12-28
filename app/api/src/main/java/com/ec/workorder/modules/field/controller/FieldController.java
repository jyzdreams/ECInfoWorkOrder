package com.ec.workorder.modules.field.controller;

import com.ec.workorder.common.*;
import com.ec.workorder.modules.field.dto.FieldForms.*;
import com.ec.workorder.modules.field.service.FieldService;
import jakarta.validation.Valid;
import java.time.LocalDate;
import java.util.List;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1")
@lombok.RequiredArgsConstructor
public class FieldController {
  private final FieldService service;

  @PostMapping("/work-orders/direct")
  @Permission("dispatch.write")
  public Result<Long> direct(
      @RequestAttribute long actor,
      @Valid @RequestBody FieldService.Direct form,
      @RequestHeader("X-Idempotency-Key") String key) {
    return Result.ok(service.direct(actor, form, key));
  }

  // [F14~F15/门禁5] 可建单来源。
  @GetMapping("/work-orders/sources")
  @Permission("dispatch.write")
  public Result<List<Option>> sources(@RequestAttribute long actor) {
    return Result.ok(service.sources(actor));
  }

  // [F14~F15/门禁5] 工单阶段列表。
  @GetMapping("/work-orders")
  @Permission("dispatch.read")
  public Result<List<OrderView>> orders(@RequestAttribute long actor) {
    return Result.ok(service.orders(actor));
  }

  @GetMapping("/dispatches/access")
  @Permission("session")
  public Result<java.util.Map<String, Boolean>> access(@RequestAttribute long actor) {
    return Result.ok(service.access(actor));
  }

  @PutMapping("/dispatches/{id}")
  @Permission("dispatch.write")
  public Result<Void> update(
      @RequestAttribute long actor, @PathVariable long id, @Valid @RequestBody Schedule f) {
    service.change(actor, id, f);
    return Result.ok(null);
  }

  @PostMapping("/dispatches/{id}/cancel")
  @Permission("dispatch.write")
  public Result<Void> cancel(@RequestAttribute long actor, @PathVariable long id) {
    service.change(actor, id, null);
    return Result.ok(null);
  }

  @GetMapping({"/technicians", "/work-orders/technicians"})
  @Permission("dispatch.write")
  public Result<List<Technician>> technicians(@RequestParam(defaultValue = "") String q) {
    return Result.ok(service.technicians(q));
  }

  // [F14~F15/门禁5] 按身份筛选派工。
  @GetMapping("/dispatches")
  @Permission("session")
  public Result<List<Task>> tasks(
      @RequestAttribute long actor,
      @RequestParam(required = false) Long technicianId,
      @RequestParam(required = false) LocalDate dateFrom,
      @RequestParam(required = false) LocalDate dateTo) {
    return Result.ok(service.tasks(actor, technicianId, dateFrom, dateTo));
  }

  // [F14~F15/门禁5] 创建工单。
  @PostMapping("/work-orders")
  @Permission("dispatch.write")
  public Result<Long> create(
      @RequestAttribute long actor,
      @Valid @RequestBody Source f,
      @RequestHeader(value = "X-Idempotency-Key", required = false) String key) {
    return Result.ok(service.create(actor, f, key));
  }

  // [F14~F15/门禁5] 预排或回排。
  @PostMapping("/work-orders/{id}/dispatches")
  @Permission("dispatch.write")
  public Result<Long> schedule(
      @RequestAttribute long actor,
      @PathVariable long id,
      @Valid @RequestBody Schedule f,
      @RequestHeader(value = "X-Idempotency-Key", required = false) String key) {
    return Result.ok(service.schedule(actor, id, f, key));
  }

  // [F14~F15/门禁5] 放行后开工。
  @PostMapping("/dispatches/{id}/start")
  @Permission("field.execute")
  public Result<Task> start(@RequestAttribute long actor, @PathVariable long id) {
    return Result.ok(service.execute(actor, id, true, null));
  }

  // [F14~F15/门禁5] 现场受阻。
  @PostMapping("/dispatches/{id}/block")
  @Permission("field.execute")
  public Result<Task> block(
      @RequestAttribute long actor, @PathVariable long id, @Valid @RequestBody Block f) {
    return Result.ok(service.execute(actor, id, false, f.reason()));
  }
}
