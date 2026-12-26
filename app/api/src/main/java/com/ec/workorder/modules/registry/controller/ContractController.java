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
      @RequestParam(defaultValue = "9223372036854775807") long before) {
    return Result.ok(service.search(q, before));
  }

  // [F02] 校验建档字段，返回合同编号。
  @PostMapping
  @Permission("contracts.write")
  public Result<Long> create(
      @RequestAttribute long actor, @Valid @RequestBody ContractRequest input) {
    return Result.ok(service.create(actor, input));
  }

  // [F02] 按编号删除合同。
  @DeleteMapping("/{id}")
  @Permission("contracts.write")
  public Result<Void> delete(@RequestAttribute long actor, @PathVariable long id) {
    service.delete(actor, id);
    return Result.ok();
  }
}
