package com.ec.workorder;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

@SpringBootTest(properties = {"DB_PORT=${TEST_DB_PORT}", "DB_PASSWORD=${TEST_DB_PASSWORD}"})
@ActiveProfiles("local")
@AutoConfigureMockMvc
class FinanceTest {
  @Autowired MockMvc mvc;
  @Autowired JdbcTemplate db;
  @Autowired ObjectMapper json;

  @Value("${LOCAL_PASSWORD}")
  String password;

  MockHttpSession session = new MockHttpSession();
  static final String API = "/api/v1";

  MockHttpServletRequestBuilder write(String path, Object data) throws Exception {
    return post(API + path)
        .session(session)
        .header("X-EC-Request", "1")
        .contentType("application/json")
        .content(json.writeValueAsBytes(data));
  }

  long create(String path, Object data) throws Exception {
    return json.readTree(
            mvc.perform(write(path, data))
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getContentAsString())
        .required("data")
        .longValue();
  }

  void login(String login) throws Exception {
    session = new MockHttpSession();
    session =
        (MockHttpSession)
            mvc.perform(write("/auth/login", Map.of("login", login, "password", password)))
                .andExpect(status().isOk())
                .andReturn()
                .getRequest()
                .getSession();
  }

  com.fasterxml.jackson.databind.JsonNode data(MockHttpServletRequestBuilder request)
      throws Exception {
    return json.readTree(
            mvc.perform(request)
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getContentAsByteArray())
        .required("data");
  }

  long lookup(String sql, long id) {
    return db.queryForObject(sql, Long.class, id);
  }

  long contract, tech, supervisor;

  @org.junit.jupiter.api.BeforeEach
  void setup() throws Exception {
    login("cs");
    long customer = create("/customers", Map.of("name", "财务客户"));
    contract =
        create("/contracts", Map.of("customer_id", customer, "contract_no", "PR11-" + customer));
    supervisor = db.queryForObject("select id from users where login='sup_hk'", Long.class);
    tech = db.queryForObject("select id from users where login='tech1'", Long.class);
  }

  long order;

  void prepare() throws Exception {
    db.update(
        "insert into work_orders(order_no,contract_id,created_by,order_type,status)"
            + " values(?,?,?,'P_INSTANT','SCHEDULED')",
        "WO-" + contract,
        contract,
        supervisor);
    order = lookup("select id from work_orders where contract_id=?", contract);
    login("finance1");
  }

  Object bill(String no, int amount, String reason) {
    return Map.of(
        "invoiceNo",
        no + "-" + contract,
        "amount",
        amount,
        "contractId",
        contract,
        "orderId",
        order,
        "dueDate",
        "2027-01-30",
        "missingDocs",
        true,
        "missingDescription",
        "PO",
        "waiverReason",
        reason);
  }

  Object receipt(String no, int amount) {
    return Map.of(
        "channel",
        "HSBC",
        "referenceNo",
        no + contract,
        "amount",
        amount,
        "receivedAt",
        "2026-12-26T08:00",
        "sourceType",
        "BANK",
        "handoverStatus",
        "RECEIVED");
  }

  Object line(long id, int amount) {
    return Map.of("invoiceId", id, "amount", amount);
  }

  Object split(long p, Object... lines) {
    return Map.of("paymentId", p, "allocations", java.util.List.of(lines));
  }

  Object red(String type, long id, String amount, String reason) {
    return Map.of("targetType", type, "targetId", id, "amount", amount, "reason", reason);
  }

  String alloc = "/finance/allocations", rev = "/finance/reversals";

  void reject(MockHttpServletRequestBuilder req, int http, String code) throws Exception {
    mvc.perform(req).andExpect(status().is(http)).andExpect(jsonPath("$.code").value(code));
  }

  com.fasterxml.jackson.databind.JsonNode ledger() throws Exception {
    return data(get(API + "/finance/ledger").session(session));
  }

  @Test
  @org.springframework.transaction.annotation.Transactional
  void sharedTransfer() throws Exception {
    prepare();
    reject(write("/invoices", bill("A", 30000, "  ")), 400, "WAIVER_REQUIRED");
    long a = create("/invoices", bill("A", 30000, "批准先开"));
    assertEquals(
        1, lookup("select count(*) from work_orders where status='SCHEDULED' and id=?", order));
    db.update("update work_orders set status='COMPLETED' where id=?", order);
    long b = create("/invoices", bill("B", 20000, "待补"));
    long p = create("/payments", receipt("BANK", 50000));
    reject(write("/payments", receipt("BANK", 50000)), 409, "PAYMENT_DUP");
    reject(write(alloc, split(p, line(a, 30001))), 409, "ALLOC_LIMIT");
    var batch = split(p, line(b, 20000), line(a, 30000));
    for (int i = 0; i < 2; i++)
      assertEquals(
          p, data(write(alloc, batch).header("X-Idempotency-Key", "batch-" + contract)).asLong());
    reject(write(alloc, batch), 409, "ALLOC_DUP");
    assertEquals("PAID", ledger().at("/invoices/0/totals/status").asText());
    assertEquals("0.00", ledger().at("/payments/0/totals/balance").asText());
    reject(write(rev, red("PAYMENT", p, "1", "错账")), 409, "REVERSAL_LIMIT");
    long link = lookup("select id from payment_allocations where invoice_id=?", b);
    reject(write(rev, red("ALLOCATION", link, "10", "  ")), 400, "REASON_REQUIRED");
    create(rev, red("ALLOCATION", link, "10.01", "修正"));
    assertEquals("10.01", ledger().at("/payments/0/totals/balance").asText());
    assertEquals("10.01", ledger().at("/invoices/0/totals/balance").asText());
    assertEquals("PARTIAL", ledger().at("/invoices/0/totals/status").asText());
    create(rev, red("PAYMENT", p, "10.01", "退回"));
    create(rev, red("INVOICE", b, "0.01", "尾差"));
    long second = create("/payments", receipt("CASH", 11));
    reject(write(alloc, split(second, line(b, 11))), 409, "ALLOC_LIMIT");
    create(alloc, split(second, line(b, 10)));
    assertEquals("PAID", ledger().at("/invoices/0/totals/status").asText());
    assertEquals(20000, lookup("select amount from invoices where id=?", b));
    assertEquals(
        1,
        lookup("select count(*) from audit_logs where action='INVOICE_CREATE' and entity_id=?", a));
    for (String path : java.util.List.of("/invoices/" + a, "/payments/" + p))
      reject(
          delete(API + path).session(session).header("X-EC-Request", "1"), 409, "LEDGER_IMMUTABLE");
    assertEquals(
        1, lookup("select count(*) from work_orders where status='COMPLETED' and id=?", order));
  }

  @Test
  @org.springframework.transaction.annotation.Transactional
  void fieldAndReadOnly() throws Exception {
    prepare();
    db.update(
        "insert into dispatches(order_id,technician_id,supervisor_id,start_at,end_at,status)"
            + " values(?,?,?,now(),now()+interval 1 hour,'SUBMITTED')",
        order,
        tech,
        supervisor);
    db.update(
        "insert into"
            + " service_reports(dispatch_id,report_type,content_json,submitted_by,submitted_at,paid_on_site,payment_amount,payment_method)"
            + " select id,'P_INSTANT','{}',?,now(),1,100,'CASH' from dispatches where order_id=?",
        tech,
        order);
    assertTrue(
        data(get(API + "/finance/documents?contractId=" + contract + "&orderId=" + order)
                .session(session))
            .get("fieldPaidExempt")
            .asBoolean());
    long a = create("/invoices", bill("F", 100, "先开"));
    assertTrue(ledger().at("/invoices/0/original/fieldPaidExempt").asBoolean());
    long p = create("/payments", receipt("TEST", 100));
    reject(write(alloc, split(p, line(a, 1))), 409, "ALLOC_LIMIT");
    create(rev, red("INVOICE", a, "100", "错开"));
    assertEquals("REVERSED", ledger().at("/invoices/0/totals/status").asText());
    reject(write(rev, red("INVOICE", a, "0.01", "超冲")), 409, "REVERSAL_LIMIT");
    db.update("insert into user_roles select ?,id from roles where code='ADMIN'", supervisor);
    db.update("insert into user_roles select ?,id from roles where code='FINANCE'", supervisor);
    login("sup_hk");
    ledger();
    reject(write("/invoices", bill("Z", 10, "补件")), 403, "ACCESS_DENIED");
    reject(write("/payments", receipt("ADMIN", 10)), 403, "ACCESS_DENIED");
    reject(write(rev, red("INVOICE", a, "1", "ADMIN 尝试红冲")), 403, "ACCESS_DENIED");
    reject(write(rev, red("PAYMENT", p, "1", "ADMIN 尝试红冲")), 403, "ACCESS_DENIED");
  }

  @Test
  @org.springframework.transaction.annotation.Transactional
  void fullInvoiceReversalRestoresPendingSourceForCorrectedReissue() throws Exception {
    prepare();
    db.update("update work_orders set status='COMPLETED' where id=?", order);
    assertTrue(
        data(get(API + "/finance/pending").session(session))
            .findValuesAsText("orderId")
            .contains("" + order));

    long original = create("/invoices", bill("REOPEN-OLD", 100, "原金额有误"));
    assertFalse(
        data(get(API + "/finance/pending").session(session))
            .findValuesAsText("orderId")
            .contains("" + order));
    create(rev, red("INVOICE", original, "100", "全额红冲后更正重开"));
    assertEquals("REVERSED", ledger().at("/invoices/0/totals/status").asText());
    assertTrue(
        data(get(API + "/finance/pending").session(session))
            .findValuesAsText("orderId")
            .contains("" + order));

    long corrected = create("/invoices", bill("REOPEN-NEW", 90, "更正后重新开票"));
    assertEquals(90, lookup("select amount from invoices where id=?", corrected));
    assertFalse(
        data(get(API + "/finance/pending").session(session))
            .findValuesAsText("orderId")
            .contains("" + order));
  }

  @Test
  void concurrentPayments() throws Exception {
    prepare();
    long a = create("/invoices", bill("RACE-A", 100, "已批"));
    long b = create("/invoices", bill("RACE-B", 100, "已批"));
    long first = create("/payments", receipt("RACE-A", 200));
    long second = create("/payments", receipt("RACE-B", 200));
    var barrier = new java.util.concurrent.CyclicBarrier(2);
    try (var pool = java.util.concurrent.Executors.newFixedThreadPool(2)) {
      var futures =
          java.util.List.of(first, second).stream()
              .map(
                  p ->
                      pool.submit(
                          () -> {
                            var f =
                                p == first
                                    ? split(p, line(a, 60), line(b, 60))
                                    : split(p, line(b, 60), line(a, 60));
                            barrier.await(5, java.util.concurrent.TimeUnit.SECONDS);
                            var response = mvc.perform(write(alloc, f)).andReturn().getResponse();
                            return json.readTree(response.getContentAsByteArray())
                                .get("code")
                                .asText();
                          }))
              .toList();
      var codes = new java.util.HashSet<String>();
      for (var future : futures) codes.add(future.get(10, java.util.concurrent.TimeUnit.SECONDS));
      assertEquals(java.util.Set.of("OK", "ALLOC_LIMIT"), codes);
    }
    for (long id : java.util.List.of(a, b))
      assertEquals(
          60, lookup("select sum(amount) from payment_allocations where invoice_id=?", id));
  }

  @Test
  @org.springframework.transaction.annotation.Transactional
  void pendingAndPrint() throws Exception {
    prepare();
    db.update("update work_orders set status='COMPLETED' where id=?", order);
    var rows = data(get(API + "/finance/pending").session(session));
    assertTrue(rows.findValuesAsText("orderId").contains("" + order));
    var form = new java.util.HashMap<String, Object>();
    form.put("contractId", contract);
    form.put("orderId", order);
    form.put("invoiceNo", "PRINT-" + order);
    form.put("invoiceDate", "2026-12-27");
    form.put("dueDate", "2027-01-26");
    form.put("billTo", "客户");
    form.put("paymentTerms", "30 天");
    form.put("items", java.util.List.of(Map.of("name", "门禁", "unitPrice", "12.35", "qty", "2")));
    form.put("amount", "24.71");
    reject(write("/invoices", form), 400, "INVALID_AMOUNT");
    form.put("amount", "24.70");
    long id = create("/invoices", form);
    for (int n = 1; n <= 2; n++)
      assertEquals(n, data(write("/invoices/" + id + "/print", Map.of())).asInt());
    assertEquals(2470, lookup("select amount*100 from invoices where id=?", id));
    assertEquals(2, lookup("select print_count from invoices where id=?", id));
    assertFalse(
        data(get(API + "/finance/pending").session(session))
            .findValuesAsText("orderId")
            .contains("" + order));
  }

  @Test
  @org.springframework.transaction.annotation.Transactional
  void pendingQuote() throws Exception {
    login("quoter1");
    long quote = data(write("/quotations", Map.of("contractId", contract))).get("id").asLong();
    String path = "/quotations/" + quote;
    data(write(path + "/claim", Map.of()));
    var items =
        java.util.List.of(
            Map.of("itemName", "服务", "itemType", "SERVICE", "unitPrice", 100, "qty", 3));
    long version = data(write(path + "/versions", Map.of("items", items))).get("id").asLong();
    data(write(path + "/accept", Map.of("versionId", version)));
    data(write(path + "/win", Map.of("versionId", version, "stages", java.util.List.of("施工"))));
    login("finance1");
    var form = new java.util.HashMap<String, Object>();
    form.put("contractId", contract);
    form.put("quotationId", quote);
    form.put("invoiceNo", "Q-" + quote);
    form.put("fromPending", true);
    form.put("amount", "120");
    form.put("dueDate", "2027-01-26");
    reject(write("/invoices", form), 400, "WAIVER_REQUIRED");
    form.put("missingDocs", true);
    form.put("waiverReason", "提前开票");
    create("/invoices", form);
    var rows = data(get(API + "/finance/pending").session(session));
    var row =
        java.util.stream.StreamSupport.stream(rows.spliterator(), false)
            .filter(e -> e.path("quotationId").asLong() == quote)
            .findFirst()
            .orElseThrow();
    assertEquals("180.00", row.get("remaining").asText());
    form.put("invoiceNo", "Q2-" + quote);
    form.put("amount", "181");
    reject(write("/invoices", form), 409, "INVOICE_LIMIT");
    form.put("amount", "90");
    var second = new java.util.HashMap<>(form);
    second.put("invoiceNo", "Q3-" + quote);
    var ids =
        data(
            write("/invoices/batch", Map.of("rows", java.util.List.of(form, second)))
                .header("X-Idempotency-Key", "batch-" + quote));
    assertEquals(2, ids.size());
    assertEquals(300, lookup("select sum(amount) from invoices where quotation_id=?", quote));
  }
}
