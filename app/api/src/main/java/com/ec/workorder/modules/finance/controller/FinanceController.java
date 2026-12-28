package com.ec.workorder.modules.finance.controller;

import com.ec.workorder.common.*;
import com.ec.workorder.modules.finance.dto.FinanceForms.*;
import com.ec.workorder.modules.finance.service.FinanceService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1")
@lombok.RequiredArgsConstructor
public class FinanceController {
  private final FinanceService service;

  @GetMapping("/finance/ledger")
  @Permission("finance.read")
  public Result<Ledger> ledger() {
    return Result.ok(service.ledger());
  }

  @GetMapping("/finance/contracts")
  @Permission("finance.read")
  public Result<List<Option>> contracts() {
    return Result.ok(service.contracts());
  }

  @GetMapping("/finance/orders")
  @Permission("finance.read")
  public Result<List<Option>> orders(@RequestParam long contractId) {
    return Result.ok(service.orders(contractId));
  }

  @GetMapping("/finance/quotes")
  @Permission("finance.read")
  public Result<List<Option>> quotes(@RequestParam long contractId) {
    return Result.ok(service.quotes(contractId));
  }

  @GetMapping("/finance/documents")
  @Permission("finance.read")
  public Result<Docs> documents(
      @RequestParam long contractId, @RequestParam(required = false) Long orderId) {
    return Result.ok(service.docs(contractId, orderId));
  }

  @GetMapping("/finance/pending")
  @Permission("finance.read")
  public Result<List<Pending>> pending() {
    return Result.ok(service.pending());
  }

  @PostMapping("/invoices/{id}/print")
  @Permission("finance.write")
  public Result<Integer> print(@RequestAttribute long actor, @PathVariable long id) {
    return Result.ok(service.printed(actor, id));
  }

  @PostMapping("/invoices")
  @Permission("finance.write")
  public Result<Long> issue(
      @RequestAttribute long actor,
      @Valid @RequestBody Issue f,
      @RequestHeader(value = "X-Idempotency-Key", required = false) String key) {
    return Result.ok(service.issue(actor, f, key));
  }

  public record Batch(
      @jakarta.validation.constraints.NotEmpty @jakarta.validation.constraints.Size(max = 100)
          List<@Valid @jakarta.validation.constraints.NotNull Issue> rows) {}

  @PostMapping("/invoices/batch")
  @Permission("finance.write")
  public Result<List<Long>> batch(
      @RequestAttribute long actor,
      @Valid @RequestBody Batch body,
      @RequestHeader("X-Idempotency-Key") String key) {
    return Result.ok(service.batch(actor, body.rows(), key));
  }

  @PostMapping("/payments")
  @Permission("finance.write")
  public Result<Long> payment(
      @RequestAttribute long actor,
      @Valid @RequestBody Receipt f,
      @RequestHeader(value = "X-Idempotency-Key", required = false) String key) {
    return Result.ok(service.receive(actor, f, key));
  }

  @PostMapping("/finance/allocations")
  @Permission("finance.write")
  public Result<Long> allocate(
      @RequestAttribute long actor,
      @Valid @RequestBody Split f,
      @RequestHeader(value = "X-Idempotency-Key", required = false) String key) {
    return Result.ok(service.allocate(actor, f, key));
  }

  @PostMapping("/finance/reversals")
  @Permission("finance.write")
  public Result<Long> reverse(
      @RequestAttribute long actor,
      @Valid @RequestBody Red f,
      @RequestHeader(value = "X-Idempotency-Key", required = false) String key) {
    return Result.ok(service.reverse(actor, f, key));
  }

  // [门禁9] 显式告知人工红冲路径，无改删原账逻辑。
  @DeleteMapping({"/invoices/{id}", "/payments/{id}", "/finance/allocations/{id}"})
  @Permission("finance.read")
  @ResponseStatus(org.springframework.http.HttpStatus.CONFLICT)
  public Result<String> immutable() {
    return new Result<>("LEDGER_IMMUTABLE", "请走人工红冲");
  }
}
