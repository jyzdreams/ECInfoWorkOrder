package com.ec.workorder.modules.instant.controller;

import com.ec.workorder.common.*;
import com.ec.workorder.modules.instant.dto.InstantForms.*;
import com.ec.workorder.modules.instant.entity.InstantQuote;
import com.ec.workorder.modules.instant.service.InstantService;
import com.ec.workorder.modules.quotation.dto.Forms.ContractOption;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1")
@lombok.RequiredArgsConstructor
public class InstantController {
  private final InstantService service;
  private final com.ec.workorder.modules.auth.AuthMapper auth;

  // [F22] 异步补录列表。
  @GetMapping("/instant-repairs")
  @Permission("session")
  public Result<List<Entry>> list(
      @RequestAttribute long actor,
      @RequestParam(defaultValue = "9223372036854775807") long before,
      @RequestParam(defaultValue = "") String q) {
    if (!auth.granted(actor, "finance.read") && !auth.granted(actor, "quotes.write"))
      throw new BizException(org.springframework.http.HttpStatus.FORBIDDEN, "FORBIDDEN");
    return Result.ok(service.list(before, q));
  }

  // [F22] 独立归档。
  @PostMapping("/instant-repairs/{id}/quote")
  @Permission("quotes.write")
  public Result<InstantQuote> archive(
      @RequestAttribute long actor,
      @PathVariable long id,
      @Valid @RequestBody Archive f,
      @RequestHeader(value = "X-Idempotency-Key", required = false) String key) {
    return Result.ok(service.archive(actor, id, f, key));
  }

  // [F23] 直派选约。
  @GetMapping("/work-orders/cm/contracts")
  @Permission("dispatch.write")
  public Result<List<ContractOption>> options(@RequestParam(defaultValue = "") String q) {
    return Result.ok(service.options(q));
  }

  // [F24] 未确认时以 409 携带冲突明细，服务事务已保存预警。
  @PostMapping("/work-orders/cm")
  @Permission("dispatch.write")
  public ResponseEntity<Result<Outcome>> direct(
      @RequestAttribute long actor,
      @Valid @RequestBody Direct f,
      @RequestHeader(value = "X-Idempotency-Key", required = false) String key) {
    var result = service.direct(actor, f, key);
    return result.dispatchId() == null
        ? ResponseEntity.status(409).body(new Result<>("CM_CONFLICT", result))
        : ResponseEntity.ok(Result.ok(result));
  }
}
