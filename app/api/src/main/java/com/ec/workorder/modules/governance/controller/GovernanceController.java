package com.ec.workorder.modules.governance.controller;

import com.ec.workorder.common.*;
import com.ec.workorder.modules.governance.dto.GovernanceForms.*;
import com.ec.workorder.modules.governance.entity.ChangeRequest;
import com.ec.workorder.modules.governance.service.GovernanceService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1")
@lombok.RequiredArgsConstructor
public class GovernanceController {
  private final GovernanceService service;

  @GetMapping("/reports/overview")
  @Permission("reports.read")
  public Result<Overview> overview(@RequestAttribute long actor) {
    return Result.ok(service.overview(actor));
  }

  @GetMapping("/audit-logs")
  @Permission("audit.read")
  public Result<List<Audit>> audit() {
    return Result.ok(service.recent());
  }

  @GetMapping("/change-requests/sources")
  @Permission("changes.write")
  public Result<List<Source>> sources(@RequestAttribute long actor) {
    return Result.ok(service.sources(actor));
  }

  @GetMapping("/change-requests")
  @Permission("changes.read")
  public Result<List<ChangeRequest>> list(
      @RequestAttribute long actor,
      @RequestParam(required = false) Long quotationId,
      @RequestParam(required = false) Long mrId,
      @RequestParam(required = false) Long poId,
      @RequestParam(required = false) Long workOrderId,
      @RequestParam(required = false) Long invoiceId) {
    return Result.ok(
        service.list(actor).stream()
            .filter(
                c ->
                    (quotationId == null || quotationId.equals(c.getQuotationId()))
                        && (mrId == null || mrId.equals(c.getMrId()))
                        && (poId == null || poId.equals(c.getPoId()))
                        && (workOrderId == null || workOrderId.equals(c.getWorkOrderId()))
                        && (invoiceId == null || invoiceId.equals(c.getInvoiceId())))
            .toList());
  }

  @PostMapping("/change-requests")
  @Permission("changes.write")
  public Result<Long> create(
      @RequestAttribute long actor,
      @Valid @RequestBody Create f,
      @RequestHeader(value = "X-Idempotency-Key", required = false) String key) {
    return Result.ok(service.create(actor, f, key));
  }

  @PostMapping("/change-requests/{id}/review")
  @Permission("changes.review")
  public Result<Long> review(
      @RequestAttribute long actor,
      @PathVariable long id,
      @Valid @RequestBody Review f,
      @RequestHeader(value = "X-Idempotency-Key", required = false) String key) {
    return Result.ok(service.review(actor, id, f, key));
  }

  @GetMapping("/reports/insights")
  @Permission("reports.read")
  public Result<java.util.Map<String, Object>> insights(@RequestAttribute long actor) {
    return Result.ok(service.insights(actor));
  }
}
