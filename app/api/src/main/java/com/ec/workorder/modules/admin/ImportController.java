package com.ec.workorder.modules.admin;

import static org.springframework.http.HttpStatus.*;

import com.ec.workorder.common.*;
import com.ec.workorder.modules.registry.dto.*;
import com.ec.workorder.modules.registry.service.*;
import com.ec.workorder.modules.warehouse.dto.Forms.*;
import com.ec.workorder.modules.warehouse.service.WarehouseService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/admin/import")
@lombok.RequiredArgsConstructor
public class ImportController {
  private final JdbcTemplate db;
  private final AuditService audit;
  private final CustomerService customers;
  private final ContractService contracts;
  private final WarehouseService warehouse;
  private static final List<String> CUSTOMER =
      List.of("客户名称", "联系人", "电话", "地址", "合同号", "政府号", "历史纸单号");
  private static final List<String> STOCK = List.of("库位", "SKU", "品名", "数量", "安全库存", "供应商", "单价");

  public record Batch(
      @NotNull @Pattern(regexp = "customers|stock") String type,
      @NotNull List<String> header,
      @NotEmpty @Size(max = 2000)
          List<@NotNull @Size(max = 50) List<@NotNull @Size(max = 1000) String>> rows) {}

  public record Check(int line, String error) {}

  private String check(boolean customer, List<String> r, Set<List<String>> keys) {
    if (r.size() != 7) return "列数错误";
    int[] limits =
        customer
            ? new int[] {160, 100, 40, 500, 128, 128, 128}
            : new int[] {80, 80, 200, 19, 19, 200, 19};
    for (int i = 0; i < 7; i++) {
      if (r.get(i).length() > limits[i]) return (customer ? CUSTOMER : STOCK).get(i) + "过长";
      if (r.get(i).isBlank() && (!customer || i == 0 || i == 4))
        return (customer ? CUSTOMER : STOCK).get(i) + "必填";
    }
    if (!customer) {
      for (int i : new int[] {3, 4, 6})
        if (!r.get(i)
            .matches(i == 6 ? "[0-9]{1,16}([.][0-9]{1,2})?" : "[0-9]{1,15}([.][0-9]{1,3})?"))
          return STOCK.get(i) + "格式错误";
    }
    var key = customer ? List.of(r.get(4)) : List.of(r.get(0), r.get(1));
    if (!keys.add(key.stream().map(x -> x.toUpperCase(Locale.ROOT)).toList())) return "文件内重复";
    if (customer
        ? !db.queryForList("select id from contracts where contract_no=? limit 1", r.get(4))
            .isEmpty()
        : !db.queryForList(
                "select id from stock_balances where warehouse_code=? and sku_code=?",
                r.get(0),
                r.get(1))
            .isEmpty()) return customer ? "合同号已存在" : "库位和 SKU 已存在";
    return "";
  }

  @PostMapping
  @Permission("admin.manage")
  @Transactional
  public Result<List<Check>> process(
      @RequestAttribute long actor,
      @RequestBody @Valid Batch f,
      @RequestParam(defaultValue = "false") boolean confirm) {
    boolean customer = f.type().equals("customers");
    if (!(customer ? CUSTOMER : STOCK).equals(f.header()))
      throw new BizException(BAD_REQUEST, "HEADER_INVALID");
    if (confirm) db.queryForList("select id from roles where code='ADMIN' for update");
    var rows = f.rows().stream().map(r -> r.stream().map(String::strip).toList()).toList();
    var checks = new ArrayList<Check>();
    var keys = new HashSet<List<String>>();
    for (var r : rows) checks.add(new Check(checks.size() + 2, check(customer, r, keys)));
    if (confirm) {
      if (checks.stream().anyMatch(c -> !c.error().isEmpty()))
        throw new BizException(CONFLICT, "IMPORT_INVALID");
      var created = new HashMap<List<String>, Long>();
      for (var r : rows) {
        if (customer) {
          long id =
              created.computeIfAbsent(
                  r.subList(0, 4),
                  x ->
                      customers.create(
                          actor,
                          new CustomerRequest(
                              x.get(0), x.get(1), x.get(2), x.get(3), null, null, null, null, true,
                              null, null, null, null)));
          contracts.create(actor, new ContractRequest(id, r.get(4), r.get(5), r.get(6)));
        } else {
          warehouse.save(
              actor,
              new Stock(
                  r.get(0),
                  r.get(1),
                  r.get(2),
                  new BigDecimal(r.get(3)),
                  null,
                  null,
                  null,
                  null,
                  new BigDecimal(r.get(4)),
                  null,
                  null,
                  null));
          warehouse.price(
              actor, new Price(r.get(5), null, null, r.get(1), new BigDecimal(r.get(6))));
        }
      }
      audit.append(actor, "BATCH_IMPORT", f.type(), actor, null, Map.of("rows", rows.size()));
    }
    return Result.ok(checks);
  }
}
