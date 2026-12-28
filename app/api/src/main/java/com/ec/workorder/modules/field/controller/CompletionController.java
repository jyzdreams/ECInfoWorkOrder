package com.ec.workorder.modules.field.controller;

import com.ec.workorder.common.*;
import com.ec.workorder.modules.field.dto.CompletionForms.*;
import com.ec.workorder.modules.field.service.CompletionService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1")
@lombok.RequiredArgsConstructor
public class CompletionController {
  private final CompletionService service;

  // [F16~F18/门禁7/门禁8] 提交服务单
  @PostMapping("/dispatches/{id}/sr")
  @Permission("field.execute")
  public Result<Long> report(
      @RequestAttribute long actor,
      @PathVariable long id,
      @Valid @RequestBody Document f,
      @RequestHeader(value = "X-Idempotency-Key", required = false) String key) {
    return Result.ok(service.report(actor, id, f, key));
  }

  // [F16~F18/门禁7/门禁8] 提交完工纸
  @PostMapping("/work-orders/{id}/completion-paper")
  @Permission("field.execute")
  public Result<Long> paper(
      @RequestAttribute long actor,
      @PathVariable long id,
      @Valid @RequestBody Document f,
      @RequestHeader(value = "X-Idempotency-Key", required = false) String key) {
    return Result.ok(service.paper(actor, id, f, key));
  }

  // [F16~F18/门禁7/门禁8] 追加车资
  @GetMapping("/travel-expenses/mine")
  @Permission("field.execute")
  public Result<Travel> travel(@RequestAttribute long actor) {
    return Result.ok(service.travel(actor));
  }

  @PostMapping("/work-orders/{id}/travel-expenses")
  @Permission("field.execute")
  public Result<Long> expense(
      @RequestAttribute long actor,
      @PathVariable long id,
      @Valid @RequestBody Expense f,
      @RequestHeader(value = "X-Idempotency-Key", required = false) String key) {
    return Result.ok(service.expense(actor, id, f, key));
  }

  // [F16~F18/门禁7/门禁8] 创建返修单
  @PostMapping("/work-orders/{id}/rework")
  @Permission("dispatch.write")
  public Result<Long> rework(
      @RequestAttribute long actor,
      @PathVariable long id,
      @Valid @RequestBody Rework f,
      @RequestHeader(value = "X-Idempotency-Key", required = false) String key) {
    return Result.ok(service.rework(actor, id, f, key));
  }

  // [F16~F18] 按工单权限查完工详情
  @GetMapping("/work-orders/{id}/summary")
  @Permission("session")
  public Result<Summary> summary(@RequestAttribute long actor, @PathVariable long id) {
    return Result.ok(service.summary(actor, id));
  }
}
