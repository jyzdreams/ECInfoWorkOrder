package com.ec.workorder.modules.quotation.controller;

import com.ec.workorder.common.*;
import com.ec.workorder.modules.quotation.dto.Forms.*;
import com.ec.workorder.modules.quotation.entity.*;
import com.ec.workorder.modules.quotation.service.*;
import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class QuotationController {
  private final QuotationService service;
  private final AttachmentService attachments;

  // [F05] 登录后按权限显示模块。
  @GetMapping("/quotations/access")
  @Permission("session")
  public Result<Access> access(@RequestAttribute long actor) {
    return Result.ok(service.access(actor));
  }

  // [F05] 报价员仅查询合同候选项。
  @GetMapping("/quotations/contracts")
  @Permission("quotes.write")
  public Result<List<ContractOption>> options(@RequestParam(defaultValue = "") String q) {
    return Result.ok(service.options(q));
  }

  // [F05] 游标检索报价。
  @GetMapping("/quotations")
  @Permission("quotes.read")
  public Result<List<Quotation>> search(
      @RequestAttribute long actor,
      @RequestParam(defaultValue = "all") String scope,
      @RequestParam(defaultValue = "") String status,
      @RequestParam(defaultValue = "") String q,
      @RequestParam(defaultValue = "9223372036854775807") long before) {
    return Result.ok(service.search(actor, scope, status, q, before));
  }

  // [F06] 历史明细。
  @GetMapping("/quotations/{id}")
  @Permission("quotes.read")
  public Result<Detail> detail(@PathVariable long id) {
    return Result.ok(service.detail(id));
  }

  private final com.ec.workorder.modules.registry.service.CustomerService customers;

  @GetMapping("/quotations/finance-contacts")
  @Permission("quotes.write")
  public Result<?> financeContacts() {
    return Result.ok(customers.finance());
  }

  @PostMapping("/quotations/customers")
  @Permission("quotes.write")
  public Result<?> customer(
      @RequestAttribute long actor,
      @Valid @RequestBody com.ec.workorder.modules.registry.dto.CustomerRequest body) {
    return Result.ok(customers.createWithContract(actor, body));
  }

  @PutMapping("/quotations/{id}")
  @Permission("quotes.write")
  public Result<?> edit(
      @RequestAttribute long actor, @PathVariable long id, @Valid @RequestBody Terms terms) {
    return Result.ok(service.edit(actor, id, terms));
  }

  // [F05~F08/门禁3] 认领
  @PostMapping("/quotations/{id}/claim")
  @Permission("quotes.write")
  public Result<Quotation> claim(@RequestAttribute long actor, @PathVariable long id) {
    return Result.ok(service.claim(actor, id));
  }

  // [F05~F08/门禁3] 追加版本
  @PostMapping("/quotations/{id}/versions")
  @Permission("quotes.write")
  public Result<Revision> add(
      @RequestAttribute long actor, @PathVariable long id, @Valid @RequestBody Add input) {
    return Result.ok(service.add(actor, id, input));
  }

  // [F05~F08/门禁3] 客户接受
  @PostMapping("/quotations/{id}/accept")
  @Permission("quotes.write")
  public Result<Quotation> accept(
      @RequestAttribute long actor, @PathVariable long id, @Valid @RequestBody Accept input) {
    return Result.ok(service.accept(actor, id, input));
  }

  // [F05~F08/门禁3] 本人中单
  @PostMapping("/quotations/{id}/win")
  @Permission("quotes.write")
  public Result<Won> win(
      @RequestAttribute long actor,
      @PathVariable long id,
      @RequestHeader(value = "X-Idempotency-Key", required = false) String key,
      @Valid @RequestBody Win input) {
    return Result.ok(service.win(actor, id, key, input));
  }

  // [F05~F08/门禁3] 拒绝归档
  @PostMapping("/quotations/{id}/reject")
  @Permission("quotes.write")
  public Result<Quotation> reject(
      @RequestAttribute long actor, @PathVariable long id, @Valid @RequestBody Reject input) {
    return Result.ok(service.reject(actor, id, input));
  }

  // [F05~F08/门禁3] 新建入池
  @PostMapping("/quotations")
  @Permission("quotes.write")
  public Result<Quotation> create(
      @RequestAttribute long actor,
      @RequestHeader(value = "X-Idempotency-Key", required = false) String key,
      @Valid @RequestBody Create input) {
    return Result.ok(service.create(actor, key, input));
  }

  // [F06] 上传确认件。
  @PostMapping("/files/upload")
  @Permission("session")
  public Result<Attachment> upload(@RequestAttribute long actor, @RequestParam MultipartFile file)
      throws java.io.IOException {
    return Result.ok(attachments.upload(actor, file));
  }

  // [F06] 下载确认件。
  @GetMapping("/files/{id}")
  @Permission("session")
  public ResponseEntity<byte[]> download(@RequestAttribute long actor, @PathVariable long id) {
    return attachments.download(actor, id);
  }

  private final org.springframework.jdbc.core.JdbcTemplate db;

  @GetMapping("/quotations/stock")
  @Permission("quotes.write")
  public Result<?> stock(@RequestParam String q) {
    return Result.ok(
        db.queryForList(
            "select sku_code skuCode,max(item_name) itemName,max(sales_price)"
                + " price,sum(on_hand_qty-reserved_qty) available from stock_balances where"
                + " instr(sku_code,?) or instr(item_name,?) group by sku_code order by sku_code"
                + " limit 30",
            q,
            q));
  }

  @PostMapping("/quotations/complete")
  @Permission("quotes.write")
  public Result<?> complete(
      @RequestAttribute long actor,
      @RequestHeader(value = "X-Idempotency-Key", required = false) String key,
      @Valid @RequestBody Complete f) {
    return Result.ok(service.complete(actor, key, f));
  }

  @PostMapping("/quotations/{id}/confirm")
  @Permission("quotes.write")
  public Result<?> confirm(
      @RequestAttribute long actor,
      @PathVariable long id,
      @RequestHeader(value = "X-Idempotency-Key", required = false) String key,
      @Valid @RequestBody Win f) {
    return Result.ok(service.confirm(actor, id, key, f));
  }

  @PostMapping("/quotations/{id}/send")
  @Permission("quotes.write")
  public Result<?> send(
      @RequestAttribute long actor, @PathVariable long id, @Valid @RequestBody Send f) {
    service.send(actor, id, f);
    return logs(id);
  }

  @GetMapping("/quotations/{id}/send")
  @Permission("quotes.read")
  public Result<?> logs(@PathVariable long id) {
    return Result.ok(
        db.queryForList(
            "select v.version_no versionNo,l.channel,l.recipient,l.created_at"
                + " createdAt,u.display_name sender from quotation_send_logs l join users u on"
                + " u.id=l.sender_id join quotation_versions v on v.id=l.version_id where"
                + " l.quotation_id=? order by l.id desc",
            id));
  }
}
