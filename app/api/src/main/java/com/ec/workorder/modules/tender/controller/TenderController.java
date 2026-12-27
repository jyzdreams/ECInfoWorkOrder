package com.ec.workorder.modules.tender.controller;

import com.ec.workorder.common.*;
import com.ec.workorder.modules.quotation.dto.Forms.Won;
import com.ec.workorder.modules.quotation.entity.Quotation;
import com.ec.workorder.modules.tender.dto.TenderForms.*;
import com.ec.workorder.modules.tender.entity.Tender;
import com.ec.workorder.modules.tender.service.TenderService;
import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/tenders")
@RequiredArgsConstructor
public class TenderController {
  private final TenderService service;

  @GetMapping("/owners")
  @Permission("tenders.write")
  public Result<List<Option>> owners() {
    return Result.ok(service.owners());
  }

  // [F19] 客户与合同候选。
  @GetMapping("/options")
  @Permission("tenders.write")
  public Result<List<Option>> options(
      @RequestParam(required = false) Long customer, @RequestParam(defaultValue = "") String q) {
    return Result.ok(service.options(customer, q));
  }

  // [F19] 列表筛选。
  @GetMapping
  @Permission("tenders.read")
  public Result<List<Tender>> list(
      @RequestParam(defaultValue = "") String status,
      @RequestParam(defaultValue = "") String q,
      @RequestParam(defaultValue = "9223372036854775807") long before) {
    return Result.ok(service.list(status, q, before));
  }

  // [F19] 标书详情。
  @GetMapping("/{id}")
  @Permission("tenders.read")
  public Result<Detail> detail(@PathVariable long id) {
    return Result.ok(service.detail(id));
  }

  // [F19] 新建立项。
  @PostMapping
  @Permission("tenders.write")
  public Result<Tender> create(@RequestAttribute long actor, @Valid @RequestBody Create f) {
    return Result.ok(service.create(actor, f));
  }

  // [F19] 修改与补绑合同。
  @PutMapping("/{id}")
  @Permission("tenders.write")
  public Result<Tender> edit(
      @RequestAttribute long actor, @PathVariable long id, @Valid @RequestBody Edit f) {
    return Result.ok(service.edit(actor, id, f));
  }

  // [F20] 提交投标。
  @PostMapping("/{id}/submit")
  @Permission("tenders.write")
  public Result<Tender> submit(
      @RequestAttribute long actor,
      @PathVariable long id,
      @Valid @RequestBody(required = false) Submission body) {
    return Result.ok(service.submit(actor, id, body));
  }

  // [F20] 登记结果。
  @PostMapping("/{id}/decide")
  @Permission("tenders.write")
  public Result<Tender> decide(
      @RequestAttribute long actor, @PathVariable long id, @Valid @RequestBody Decision f) {
    return Result.ok(service.decide(actor, id, f));
  }

  // [F21/门禁4] 直申或复用。
  @PostMapping("/{id}/mr")
  @Permission("tenders.write")
  public Result<Won> mr(
      @RequestAttribute long actor,
      @PathVariable long id,
      @RequestHeader(value = "X-Idempotency-Key", required = false) String key,
      @Valid @RequestBody(required = false) Plan f) {
    return Result.ok(service.mr(actor, id, key, f));
  }

  // [F21] 关联报价。
  @PostMapping("/{id}/quote")
  @Permission("tenders.write")
  public Result<Quotation> quote(@RequestAttribute long actor, @PathVariable long id) {
    return Result.ok(service.quote(actor, id));
  }
}
