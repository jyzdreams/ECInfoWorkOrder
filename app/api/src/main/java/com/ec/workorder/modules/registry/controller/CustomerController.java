package com.ec.workorder.modules.registry.controller;

import com.ec.workorder.common.*;
import com.ec.workorder.modules.registry.dto.*;
import com.ec.workorder.modules.registry.service.CustomerService;
import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/customers")
@RequiredArgsConstructor
public class CustomerController {
  private final CustomerService service;
  private final com.ec.workorder.modules.call.mapper.CallMapper calls;

  @GetMapping("/supervisors")
  @Permission("contracts.read")
  public Result<?> supervisors() {
    return Result.ok(calls.directory("%").stream().map(x -> x.displayName()).distinct().toList());
  }

  // [F01] 读取可选客户。
  @GetMapping
  @Permission("contracts.read")
  public Result<List<CustomerVO>> list() {
    return Result.ok(service.list());
  }

  @GetMapping("/picker")
  @Permission("contracts.search")
  public Result<List<CustomerPickerVO>> picker(
      @RequestParam(defaultValue = "") String q) {
    return Result.ok(service.picker(q));
  }

  // [F01] 按编号修改客户。
  @PutMapping("/{id}")
  @Permission("contracts.write")
  public Result<Void> update(
      @RequestAttribute long actor,
      @PathVariable long id,
      @Valid @RequestBody CustomerRequest input) {
    service.update(actor, id, input);
    return Result.ok();
  }

  // [F01] 校验建档字段，返回客户编号。
  @PostMapping
  @Permission("contracts.write")
  public Result<?> create(@RequestAttribute long actor, @Valid @RequestBody CustomerRequest input) {
    if (Boolean.TRUE.equals(input.autoContract())
        || input.businessCategory() != null && input.region() != null && !input.region().isBlank())
      return Result.ok(service.createWithContract(actor, input));
    return Result.ok(service.create(actor, input));
  }

  @GetMapping("/finance-contacts")
  @Permission("contracts.write")
  public Result<List<String>> finance() {
    return Result.ok(service.finance());
  }

  @GetMapping("/regions")
  @Permission("contracts.read")
  public Result<List<String>> regions() {
    return Result.ok(service.regions());
  }

  // [F01] 只读返回客户审计记录，供客户详情查看。
  @GetMapping("/{id}/history")
  @Permission("contracts.read")
  public Result<List<OperationHistoryVO>> history(@PathVariable long id) {
    return Result.ok(service.history(id));
  }

  // [F01] 按编号删除客户。
  @DeleteMapping("/{id}")
  @Permission("contracts.write")
  public Result<Void> delete(@RequestAttribute long actor, @PathVariable long id) {
    service.delete(actor, id);
    return Result.ok();
  }
}
