package com.ec.workorder.modules.registry.controller;

import com.ec.workorder.common.Permission;
import com.ec.workorder.common.Result;
import com.ec.workorder.modules.registry.dto.CustomerContactRequest;
import com.ec.workorder.modules.registry.dto.CustomerContactVO;
import com.ec.workorder.modules.registry.service.CustomerContactService;
import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/customers/{customerId}/contacts")
@RequiredArgsConstructor
public class CustomerContactController {
  private final CustomerContactService service;

  @GetMapping
  @Permission("contracts.read")
  public Result<List<CustomerContactVO>> list(@PathVariable long customerId) {
    return Result.ok(service.list(customerId));
  }

  @PostMapping
  @Permission("contracts.write")
  public Result<Long> create(
      @RequestAttribute long actor,
      @PathVariable long customerId,
      @Valid @RequestBody CustomerContactRequest input) {
    return Result.ok(service.create(actor, customerId, input));
  }

  @PutMapping("/{id}")
  @Permission("contracts.write")
  public Result<Void> update(
      @RequestAttribute long actor,
      @PathVariable long customerId,
      @PathVariable long id,
      @Valid @RequestBody CustomerContactRequest input) {
    service.update(actor, customerId, id, input);
    return Result.ok();
  }

  @DeleteMapping("/{id}")
  @Permission("contracts.write")
  public Result<Void> delete(
      @RequestAttribute long actor, @PathVariable long customerId, @PathVariable long id) {
    service.delete(actor, customerId, id);
    return Result.ok();
  }
}
