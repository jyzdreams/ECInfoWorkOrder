package com.ec.workorder.modules.maintenance.controller;

import com.ec.workorder.common.*;
import com.ec.workorder.modules.field.entity.Dispatch;
import com.ec.workorder.modules.maintenance.dto.MaintenanceForms.*;
import com.ec.workorder.modules.maintenance.entity.Plan;
import com.ec.workorder.modules.maintenance.service.MaintenanceService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/maintenance-plans")
@lombok.RequiredArgsConstructor
public class MaintenanceController {
  private final MaintenanceService service;

  // [F25] 计划列表。
  @GetMapping
  @Permission("maintenance.read")
  public Result<List<Row>> list(@RequestAttribute long actor) {
    return Result.ok(service.list(actor));
  }

  // [F28] 双轨详情。
  @GetMapping("/{id}")
  @Permission("maintenance.read")
  public Result<Detail> detail(@RequestAttribute long actor, @PathVariable long id) {
    return Result.ok(service.detail(actor, id));
  }

  // [F28] 既有材料单候选。
  @GetMapping("/mrs")
  @Permission("maintenance.write")
  public Result<List<Option>> options(@RequestAttribute long actor, @RequestParam long contractId) {
    return Result.ok(service.options(actor, contractId));
  }

  // [F25] 新建周期计划。
  @PostMapping
  @Permission("maintenance.write")
  public Result<Plan> create(
      @RequestAttribute long actor,
      @Valid @RequestBody Create f,
      @RequestHeader(value = "X-Idempotency-Key", required = false) String key) {
    return Result.ok(service.create(actor, f, key));
  }

  // [F26] 单期派工与补做。
  @PostMapping("/{id}/visits/{visit}/dispatch")
  @Permission("maintenance.write")
  public Result<Dispatch> assign(
      @RequestAttribute long actor,
      @PathVariable long id,
      @PathVariable long visit,
      @Valid @RequestBody Assign f,
      @RequestHeader(value = "X-Idempotency-Key", required = false) String key) {
    return Result.ok(service.assign(actor, id, visit, f, key));
  }
}
