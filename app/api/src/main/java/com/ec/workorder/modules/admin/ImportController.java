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
  private final com.ec.workorder.modules.auth.AuthMapper auth;
  private final com.ec.workorder.modules.finance.service.FinanceService finance;
  private final com.fasterxml.jackson.databind.ObjectMapper json;
  private static final Map<String, List<String>> HEADERS =
      Map.of(
          "customer",
          List.of(
              "客戶編號",
              "中文名稱",
              "英文名稱",
              "類型(政府/私人)",
              "等級(普通/VIP/重要)",
              "聯繫人",
              "電話",
              "郵箱",
              "區域",
              "地址",
              "Peachtree ID"),
          "workorder",
          List.of("工單編號", "客戶編號", "工單類型", "區域", "地址", "負責人", "創建日期", "預約日期", "描述", "狀態"),
          "quotation",
          List.of("報價單號", "客戶編號", "客戶名稱", "報價金額", "類別(M/P/M+P)", "創建日期", "截止日期", "來源", "負責人", "狀態"),
          "invoice",
          List.of("發票編號", "報價單號", "客戶名稱", "金額", "開票日期", "到期日", "狀態"),
          "payment",
          List.of("收據編號", "發票編號", "客戶名稱", "金額", "收款日期", "收款方式", "備註"));
  private final JdbcTemplate db;
  private final AuditService audit;
  private final CustomerService customers;
  private final ContractService contracts;
  private final WarehouseService warehouse;
  private static final List<String> CUSTOMER =
      List.of("客户名称", "联系人", "电话", "地址", "合同号", "政府号", "历史纸单号");
  private static final List<String> STOCK = List.of("库位", "SKU", "品名", "数量", "安全库存", "供应商", "单价");

  public record Batch(
      @NotNull @Pattern(regexp = "customers|stock|customer|workorder|quotation|invoice|payment")
          String type,
      @Size(max = 255) String filename,
      boolean skipInvalid,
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

  private boolean moneyAllowed(long actor) {
    return auth.granted(actor, "finance.write");
  }

  @GetMapping("/history")
  @Permission("session")
  public Result<List<Map<String, Object>>> history(@RequestAttribute long actor) {
    boolean admin = auth.granted(actor, "admin.manage");
    if (!admin && !moneyAllowed(actor)) throw new BizException(FORBIDDEN, "ACCESS_DENIED");
    return Result.ok(
        db.queryForList(
            """
select a.created_at createdAt,u.display_name operatorName,a.entity kind,a.after_data->>'$.filename' filename,a.after_data->>'$.rows' rowCount,a.after_data->>'$.success' success,a.after_data->>'$.failed' failed from audit_logs a join users u on u.id=a.user_id where a.action='BATCH_IMPORT' and (? or a.entity in ('invoice','payment')) order by a.id desc limit 50
""",
            admin));
  }

  @PostMapping
  @Permission("session")
  @Transactional
  public Result<List<Check>> process(
      @RequestAttribute long actor,
      @RequestBody @Valid Batch f,
      @RequestParam(defaultValue = "false") boolean confirm) {
    boolean financial = Set.of("invoice", "payment").contains(f.type());
    if (!(financial && moneyAllowed(actor))
        && (!auth.granted(actor, "admin.manage") || financial && confirm))
      throw new BizException(FORBIDDEN, "ACCESS_DENIED");
    boolean customer = f.type().equals("customers");
    if (!HEADERS.getOrDefault(f.type(), customer ? CUSTOMER : STOCK).equals(f.header()))
      throw new BizException(BAD_REQUEST, "HEADER_INVALID");
    if (confirm) db.queryForList("select id from roles where code='ADMIN' for update");
    var rows = f.rows().stream().map(r -> r.stream().map(String::strip).toList()).toList();
    var checks = new ArrayList<Check>();
    var keys = new HashSet<List<String>>();
    for (var r : rows)
      checks.add(
          new Check(
              checks.size() + 2,
              HEADERS.containsKey(f.type())
                  ? validateRow(f.type(), r, keys)
                  : check(customer, r, keys)));
    if (confirm) {
      if (checks.stream().noneMatch(c -> c.error().isEmpty())
          || !f.skipInvalid() && checks.stream().anyMatch(c -> !c.error().isEmpty()))
        throw new BizException(CONFLICT, "IMPORT_INVALID");
      var created = new HashMap<List<String>, Long>();
      int success = 0;
      for (int i = 0; i < rows.size(); i++) {
        if (!checks.get(i).error().isEmpty()) continue;
        var r = rows.get(i);
        success++;
        if (HEADERS.containsKey(f.type())) {
          persist(actor, f.type(), r);
          continue;
        }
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
      audit.append(
          actor,
          "BATCH_IMPORT",
          f.type(),
          actor,
          null,
          Map.of(
              "rows",
              rows.size(),
              "success",
              success,
              "failed",
              rows.size() - success,
              "filename",
              Objects.toString(f.filename(), "")));
    }
    return Result.ok(checks);
  }

  private long contract(String code) {
    var ids =
        db.queryForList(
            "select k.id from contracts k join customers c on c.id=k.customer_id where"
                + " c.import_code=? or (c.import_code is null and"
                + " concat('CUST-',lpad(c.id,greatest(4,length(c.id)),'0'))=?)",
            Long.class,
            code,
            code);
    return ids.size() == 1 ? ids.getFirst() : 0;
  }

  private String validateRow(String type, List<String> r, Set<List<String>> keys) {
    if (r.size() != HEADERS.get(type).size()) return "列数错误";
    if (r.getFirst().isBlank() || r.getFirst().length() > 80 || r.get(1).isBlank())
      return "编号及关联资料必填";
    int[] limits =
        switch (type) {
          case "customer" -> new int[] {80, 160, 200, 12, 12, 100, 40, 160, 32, 500, 64};
          case "workorder" -> new int[] {80, 80, 24, 40, 500, 100, 10, 10, 1000, 32};
          default -> new int[] {80, 128, 160, 19, 20, 64, 500, 100, 100, 32};
        };
    for (int i = 0; i < r.size(); i++)
      if (r.get(i).length() > limits[i]) return HEADERS.get(type).get(i) + "过长";
    String query =
        switch (type) {
          case "customer" -> "select id from customers where import_code=?";
          case "workorder" -> "select id from work_orders where order_no=?";
          case "quotation" -> "select id from quotations where quote_no=?";
          case "invoice" -> "select id from invoices where invoice_no=?";
          default -> "select id from payments where reference_no=?";
        };
    if (!db.queryForList(query, r.get(0)).isEmpty()) return "编号已存在";
    if (type.equals("customer")) {
      if (!Set.of("政府", "私人").contains(r.get(3)) || !Set.of("普通", "VIP", "重要").contains(r.get(4)))
        return "类型或等级错误";
      if (!r.get(7).isBlank() && !r.get(7).matches("[^@ ]+@[^@ ]+[.][^@ ]+")) return "邮箱格式错误";
    } else {
      boolean order = type.equals("workorder"), quote = type.equals("quotation");
      if ((order || quote) && contract(r.get(1)) == 0) return "客户须有唯一关联合同";
      if (!order
          && (!r.get(3).matches("[0-9]{1,16}([.][0-9]{1,2})?")
              || new BigDecimal(r.get(3)).signum() <= 0)) return "金额错误";
      try {
        int i = order ? 6 : quote ? 5 : 4;
        var day = java.time.LocalDate.parse(r.get(i));
        if (!type.equals("payment")
            && (!r.get(i + 1).isBlank() || type.equals("invoice"))
            && java.time.LocalDate.parse(r.get(i + 1)).isBefore(day)) return "日期顺序错误";
      } catch (java.time.DateTimeException ex) {
        return "日期格式 YYYY-MM-DD";
      }
      if (order
          && (!Set.of("保養", "維修", "檢修", "工程", "M", "P").contains(r.get(2))
              || !Set.of("待處理", "待分派").contains(r.get(9)))) return "仅接受待处理或待分派工单";
      if (quote
          && (!Set.of("M", "P", "M+P").contains(r.get(4))
              || !Set.of("待報價", "跟進中").contains(r.get(9)))) return "仅接受待报价或跟进中的报价";
      if (quote
          && db.queryForList(
                  "select k.id from contracts k join customers c on k.customer_id=c.id where k.id=?"
                      + " and c.name=?",
                  contract(r.get(1)),
                  r.get(2))
              .isEmpty()) return "客户名称不匹配";
      if (type.equals("invoice")
          && (!Set.of("已開具", "已開票", "未收").contains(r.get(6))
              || db.queryForList(
                      "select q.id from quotations q join contracts k on k.id=q.contract_id join"
                          + " customers c on c.id=k.customer_id where q.quote_no=? and c.name=?",
                      r.get(1),
                      r.get(2))
                  .isEmpty())) return "报价、客户或开票状态不匹配";
      if (type.equals("payment")
          && (r.get(5).isBlank()
              || db.queryForList(
                      "select i.id from invoices i join contracts k on k.id=i.contract_id join"
                          + " customers c on c.id=k.customer_id where i.invoice_no=? and c.name=?"
                          + " and not i.field_paid_exempt",
                      r.get(1),
                      r.get(2))
                  .isEmpty())) return "发票、客户或方式错误";
    }
    return keys.add(List.of(r.getFirst().toUpperCase(Locale.ROOT))) ? "" : "文件内重复";
  }

  private void persist(long actor, String type, List<String> r) {
    long id;
    switch (type) {
      case "customer" -> {
        db.update(
            "insert into"
                + " customers(import_code,name,name_en,customer_type,grade,contact,phone,email,region,address,peachtree_id,created_by)"
                + " values(?,?,?,?,?,?,?,?,?,?,?,?)",
            r.get(0),
            r.get(1),
            r.get(2),
            r.get(3).equals("政府") ? "GOVERNMENT" : "PRIVATE",
            r.get(4),
            r.get(5),
            r.get(6),
            r.get(7),
            r.get(8),
            r.get(9),
            r.get(10),
            actor);
        id = db.queryForObject("select last_insert_id()", Long.class);
      }
      case "workorder" -> {
        db.update(
            "insert into"
                + " work_orders(order_no,contract_id,order_type,region_code,created_at,problem,status,created_by)"
                + " values(?,?,?,?,?,?,'SCHEDULED',?)",
            r.get(0),
            contract(r.get(1)),
            Set.of("M", "保養").contains(r.get(2)) ? "M" : "INSPECTION",
            r.get(3),
            r.get(6),
            r.get(8),
            actor);
        id = db.queryForObject("select last_insert_id()", Long.class);
      }
      case "quotation" -> {
        db.update(
            "insert into"
                + " quotations(quote_no,contract_id,source_type,category,quote_date,reply_due,created_at)"
                + " values(?,?,'DIRECT',?,?,nullif(?,''),?)",
            r.get(0),
            contract(r.get(1)),
            r.get(4).replace("+", ""),
            r.get(5),
            r.get(6),
            r.get(5));
        id = db.queryForObject("select last_insert_id()", Long.class);
        db.update(
            "insert into"
                + " quotation_versions(quotation_id,version_no,items_json,subtotal,discount,total_amount,created_by)"
                + " values(?,1,json_array(json_object('itemName',?,'qty',1,'unitPrice',?)),?,0,?,?)",
            id,
            r.get(0),
            new BigDecimal(r.get(3)),
            r.get(3),
            r.get(3),
            actor);
      }
      case "invoice" -> {
        var q = db.queryForMap("select id,contract_id from quotations where quote_no=?", r.get(1));
        id =
            finance.issue(
                actor,
                new com.ec.workorder.modules.finance.dto.FinanceForms.Issue(
                    r.get(0),
                    ((Number) q.get("contract_id")).longValue(),
                    ((Number) q.get("id")).longValue(),
                    null,
                    new BigDecimal(r.get(3)),
                    java.time.LocalDate.parse(r.get(5)),
                    false,
                    null,
                    null,
                    java.time.LocalDate.parse(r.get(4)),
                    r.get(2),
                    false,
                    null,
                    null,
                    null,
                    null,
                    null,
                    null,
                    null,
                    null,
                    null),
                null);
      }
      default -> {
        long invoice =
            db.queryForObject("select id from invoices where invoice_no=?", Long.class, r.get(1));
        id =
            finance.receive(
                actor,
                new com.ec.workorder.modules.finance.dto.FinanceForms.Receipt(
                    r.get(5),
                    r.get(0),
                    new BigDecimal(r.get(3)),
                    java.time.LocalDate.parse(r.get(4)).atStartOfDay(),
                    switch (r.get(5).toUpperCase(java.util.Locale.ROOT)) {
                      case "支票", "CHEQUE" -> "CHEQUE";
                      case "現金", "现金", "CASH" -> "CASH";
                      default -> "BANK";
                    },
                    "RECEIVED",
                    r.get(6),
                    invoice),
                null);
      }
    }
    try {
      db.update(
          "insert into imported_documents(kind,record_id,source_data,actor) values(?,?,?,?)",
          type,
          id,
          json.writeValueAsString(r),
          actor);
    } catch (com.fasterxml.jackson.core.JsonProcessingException e) {
      throw new IllegalArgumentException(e);
    }
  }
}
