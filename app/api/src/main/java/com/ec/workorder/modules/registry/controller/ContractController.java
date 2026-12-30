package com.ec.workorder.modules.registry.controller;

import com.ec.workorder.common.*;
import com.ec.workorder.modules.registry.dto.*;
import com.ec.workorder.modules.registry.service.ContractService;
import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/contracts")
@RequiredArgsConstructor
public class ContractController {
  private final ContractService service;

  // [F02] 单输入框检索，按编号翻页。
  @GetMapping("/search")
  @Permission("contracts.search")
  public Result<List<ContractVO>> search(
      @RequestParam(defaultValue = "") String q,
      @RequestParam(defaultValue = "9223372036854775807") long before,
      @RequestParam(defaultValue = "false") boolean includeDisabled) {
    return Result.ok(service.search(q, before, includeDisabled));
  }

  // [F02] 只读返回合同审计记录，供合同详情查看。
  @GetMapping("/{id}/history")
  @Permission("contracts.read")
  public Result<List<OperationHistoryVO>> history(@PathVariable long id) {
    return Result.ok(service.history(id));
  }

  // [F02] 校验建档字段，返回合同编号。
  @PostMapping
  @Permission("contracts.write")
  public Result<Long> create(
      @RequestAttribute long actor, @Valid @RequestBody ContractRequest input) {
    return Result.ok(service.create(actor, input));
  }

  @PutMapping("/{id}")
  @Permission("contracts.write")
  public Result<Void> update(
      @RequestAttribute long actor,
      @PathVariable long id,
      @Valid @RequestBody ContractRequest.Edit input) {
    service.update(actor, id, input);
    return Result.ok();
  }

  // [F02] 按编号删除合同。
  @DeleteMapping("/{id}")
  @Permission("contracts.write")
  public Result<Void> delete(@RequestAttribute long actor, @PathVariable long id) {
    service.delete(actor, id);
    return Result.ok();
  }
}
