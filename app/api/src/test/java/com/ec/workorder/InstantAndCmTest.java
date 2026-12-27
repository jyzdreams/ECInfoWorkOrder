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
class InstantAndCmTest {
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
    long customer = create("/customers", Map.of("name", "即时客户"));
    contract =
        create("/contracts", Map.of("customer_id", customer, "contract_no", "PR09-" + customer));
    supervisor = db.queryForObject("select id from users where login='sup_hk'", Long.class);
    tech = db.queryForObject("select id from users where login='tech1'", Long.class);
  }

  Object document() {
    return Map.of("content", "已修复", "missingSignature", true, "missingReason", "客户离场");
  }

  Object direct(String date, boolean confirmed) {
    return Map.of(
        "contractId",
        contract,
        "technicianId",
        tech,
        "problem",
        "门禁损坏",
        "urgent",
        true,
        "startAt",
        date + "T13:00",
        "endAt",
        date + "T14:00",
        "confirmConflict",
        confirmed);
  }

  String cm = "/work-orders/cm";

  @Test
  @org.springframework.transaction.annotation.Transactional
  void instant() throws Exception {
    long call = create("/calls", Map.of("contractId", contract, "description", "故障"));
    data(
        write(
            "/calls/" + call + "/route",
            Map.of("routeType", "DISPATCH", "supervisorId", supervisor)));
    login("sup_hk");
    long order = create("/work-orders", Map.of("callId", call));
    long visit =
        create(
            "/work-orders/" + order + "/dispatches",
            Map.of(
                "technicianId", tech, "startAt", "2028-01-02T08:00", "endAt", "2028-01-02T09:00"));
    login("tech1");
    String p = "/dispatches/" + visit;
    data(write(p + "/start", Map.of()));
    mvc.perform(
            write(p + "/sr", Map.of("content", "修复", "instantRepair", true, "paidOnSite", true)))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("SIGN_REQUIRED"));
    mvc.perform(
            write(
                p + "/sr",
                Map.of(
                    "content",
                    "修复",
                    "missingSignature",
                    true,
                    "missingReason",
                    "无人",
                    "instantRepair",
                    true,
                    "paidOnSite",
                    true)))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("PAYMENT_REQUIRED"));
    long file =
        data(multipart(API + "/files/upload")
                .file(
                    new org.springframework.mock.web.MockMultipartFile(
                        "file", "receipt.pdf", "application/pdf", "%PDF-1.5".getBytes()))
                .session(session)
                .header("X-EC-Request", "1"))
            .get("id")
            .asLong();
    var form =
        Map.of(
            "content",
            Map.of("work", "已修复", "systemTypes", java.util.List.of("CCTV"), "signerName", "陈先生"),
            "missingSignature",
            true,
            "missingReason",
            "客户离场",
            "instantRepair",
            true,
            "paidOnSite",
            true,
            "paymentAmount",
            128.50,
            "paymentMethod",
            "FPS",
            "paymentNote",
            "已到账",
            "paymentFileId",
            file);
    long sr = data(write(p + "/sr", form).header("X-Idempotency-Key", "sr-" + visit)).asLong();
    assertEquals(
        sr, data(write(p + "/sr", form).header("X-Idempotency-Key", "sr-" + visit)).asLong());
    var summary = data(get(API + "/work-orders/" + order + "/summary").session(session));
    assertEquals("COMPLETED", summary.at("/order/status").asText());
    assertEquals("P_INSTANT", summary.at("/order/orderType").asText());
    assertEquals("FPS", summary.at("/serviceReports/0/paymentMethod").asText());
    assertEquals(
        "CCTV",
        json.readTree(summary.at("/serviceReports/0/contentJson").asText())
            .at("/systemTypes/0")
            .asText());
    assertEquals(128.5, summary.at("/serviceReports/0/paymentAmount").asDouble());
    assertEquals("PAYMENT", summary.at("/files/0/category").asText());
    String path = "/instant-repairs/" + sr + "/quote";
    var archive = Map.of("amount", 128.5, "description", "门禁修理");
    mvc.perform(write(path, archive)).andExpect(status().isForbidden());
    login("quoter1");
    assertTrue(
        data(get(API
                    + "/instant-repairs?q=PR09-"
                    + (lookup("select customer_id from contracts where id=?", contract)))
                .session(session))
            .at("/0/paidOnSite")
            .asBoolean());
    var row = data(write(path, archive).header("X-Idempotency-Key", "iq-" + sr));
    login("quoter2");
    assertEquals(row.get("id"), data(write(path, archive)).get("id"));
    mvc.perform(
            write(
                "/quotations",
                Map.of("contractId", contract, "sourceType", "SR", "sourceSrId", sr)))
        .andExpect(status().isBadRequest());
    assertEquals(0, lookup("select count(*) from quotations where source_sr_id=?", sr));
    assertEquals(
        0,
        lookup(
            "select count(*) from material_requests m join quotations q on m.quotation_id=q.id"
                + " where q.contract_id=?",
            contract));
    assertEquals(
        1,
        lookup(
            "select count(*) from audit_logs where action='INSTANT_ARCHIVE' and entity_id=?",
            row.get("id").asLong()));
  }

  @Test
  void clash() throws Exception {
    String date = "2028-03-11";
    var f = direct(date, false);
    mvc.perform(write(cm, f)).andExpect(status().isForbidden());
    login("sup_kln");
    mvc.perform(write(cm, f)).andExpect(status().isForbidden());
    login("sup_hk");
    db.update(
        "insert into work_orders(order_no,contract_id,created_by,order_type,status)"
            + " values(?,?,?,'M','SCHEDULED')",
        "PM-" + contract,
        contract,
        supervisor);
    long pm = lookup("select id from work_orders where contract_id=?", contract);
    long existing =
        create(
            "/work-orders/" + pm + "/dispatches",
            Map.of("technicianId", tech, "startAt", date + "T08:00", "endAt", date + "T09:00"));
    mvc.perform(write(cm, f).header("X-Idempotency-Key", "warn-" + pm))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("CM_CONFLICT"))
        .andExpect(jsonPath("$.data.conflicts[0].orderNo").value("PM-" + contract))
        .andExpect(jsonPath("$.data.conflicts[0].orderType").value("M"));
    assertEquals(1, lookup("select count(*) from work_orders where contract_id=?", contract));
    assertTrue(
        lookup("select count(*) from audit_logs where action='CM_CONFLICT' and entity_id=?", tech)
            > 0);
    var stale = json.valueToTree(direct(date, true));
    ((com.fasterxml.jackson.databind.node.ObjectNode) stale).putArray("confirmedConflicts");
    mvc.perform(write(cm, stale)).andExpect(status().isConflict());
    var result = data(write(cm, direct(date, true)).header("X-Idempotency-Key", "warn-" + pm));
    assertEquals(
        result, data(write(cm, direct(date, true)).header("X-Idempotency-Key", "warn-" + pm)));
    long id = result.get("orderId").asLong();
    assertEquals(
        1,
        lookup(
            "select count(*) from work_orders where id=? and call_id is null and mr_id is null and"
                + " urgent=1 and order_type='CM'",
            id));
    assertEquals(
        1,
        lookup(
            "select count(*) from dispatches where id=? and status='ASSIGNED' and"
                + " start_at='2028-03-11 08:00' and end_at='2028-03-11 09:00'",
            existing));
    assertEquals(
        1, lookup("select count(*) from audit_logs where action='CM_CONFIRM' and entity_id=?", id));
    mvc.perform(
            write(
                "/work-orders/" + id + "/dispatches",
                Map.of("technicianId", tech, "startAt", date + "T16:00", "endAt", date + "T17:00")))
        .andExpect(status().isConflict());
  }

  @Test
  void exclusive() throws Exception {
    for (int i = 1; i <= 2; i++) {
      login("sup_hk");
      var result = data(write(cm, direct("2028-04-0" + i, false)));
      long id = result.get("orderId").asLong();
      String d = "/dispatches/" + result.get("dispatchId").asLong();
      String paper = "/work-orders/" + id + "/completion-paper";
      login("tech1");
      var task = data(write(d + "/start", Map.of()));
      assertEquals("URGENT", task.get("priority").asText());
      assertEquals("门禁损坏", task.get("problem").asText());
      mvc.perform(write(paper, Map.of("content", "修复", "missingSignature", true)))
          .andExpect(status().isBadRequest());
      create(i == 1 ? paper : d + "/sr", document());
      mvc.perform(write(i == 1 ? d + "/sr" : paper, document())).andExpect(status().isConflict());
      assertEquals(
          1, lookup("select count(*) from work_orders where id=? and status='COMPLETED'", id));
      assertEquals(
          1, lookup("select count(*) from dispatches where order_id=? and status='SUBMITTED'", id));
    }
  }

  @Test
  void concurrentDocuments() throws Exception {
    login("sup_hk");
    var result = data(write(cm, direct("2028-05-01", false)));
    long id = result.get("orderId").asLong();
    String d = "/dispatches/" + result.get("dispatchId").asLong();
    login("tech1");
    data(write(d + "/start", Map.of()));
    var barrier = new java.util.concurrent.CyclicBarrier(2);
    try (var pool = java.util.concurrent.Executors.newFixedThreadPool(2)) {
      var calls =
          java.util.List.of(d + "/sr", "/work-orders/" + id + "/completion-paper").stream()
              .map(
                  path ->
                      pool.submit(
                          () -> {
                            barrier.await(5, java.util.concurrent.TimeUnit.SECONDS);
                            return mvc.perform(write(path, document()))
                                .andReturn()
                                .getResponse()
                                .getStatus();
                          }))
              .toList();
      assertEquals(
          java.util.Set.of(200, 409),
          java.util.Set.of(
              calls.get(0).get(10, java.util.concurrent.TimeUnit.SECONDS),
              calls.get(1).get(10, java.util.concurrent.TimeUnit.SECONDS)));
    }
    assertEquals(
        1,
        lookup("select count(*) from completion_papers where order_id=?", id)
            + lookup(
                "select count(*) from service_reports s join dispatches d on s.dispatch_id=d.id"
                    + " where d.order_id=?",
                id));
  }

  long image() throws Exception {
    return data(multipart(API + "/files/upload")
            .file(
                new org.springframework.mock.web.MockMultipartFile(
                    "file",
                    "photo.png",
                    "image/png",
                    java.util.HexFormat.of().parseHex("89504e470d0a1a0a")))
            .session(session)
            .header("X-EC-Request", "1"))
        .get("id")
        .asLong();
  }

  @Test
  @org.springframework.transaction.annotation.Transactional
  void originalAndExpense() throws Exception {
    login("sup_hk");
    var result = data(write(cm, direct("2028-08-15", false)));
    var base = "/work-orders/" + result.get("orderId").asLong();
    login("tech1");
    data(write("/dispatches/" + result.get("dispatchId").asLong() + "/start", Map.of()));
    var content = Map.of("paperMode", "PHYSICAL", "paperNo", "PR15", "work", "修复");
    mvc.perform(write(base + "/completion-paper", Map.of("content", content)))
        .andExpect(status().isBadRequest());
    create(base + "/completion-paper", Map.of("content", content, "originalFileId", image()));
    var summary = data(get(API + base + "/summary").session(session));
    assertEquals(
        "PR15",
        json.readTree(summary.at("/completionPaper/contentJson").asText()).get("paperNo").asText());
    var before = data(get(API + "/travel-expenses/mine").session(session)).get("total").asDouble();
    var first = create(base + "/travel-expenses", Map.of("transportMode", "BUS", "amount", 20));
    create(
        base + "/travel-expenses", Map.of("transportMode", "BUS", "amount", 12, "prevId", first));
    assertEquals(
        before + 12,
        data(get(API + "/travel-expenses/mine").session(session)).get("total").asDouble(),
        0.001);
  }

  @Test
  @org.springframework.transaction.annotation.Transactional
  void physicalPdf() throws Exception {
    login("sup_hk");
    var result = data(write(cm, direct("2028-08-16", false)));
    var base = "/work-orders/" + result.get("orderId").asLong();
    login("tech1");
    data(write("/dispatches/" + result.get("dispatchId").asLong() + "/start", Map.of()));
    long file =
        data(multipart(API + "/files/upload")
                .file(
                    new org.springframework.mock.web.MockMultipartFile(
                        "file", "receipt.pdf", "application/pdf", "%PDF-1.5".getBytes()))
                .session(session)
                .header("X-EC-Request", "1"))
            .get("id")
            .asLong();

    create(
        base + "/completion-paper",
        Map.of("content", Map.of("paperMode", "PHYSICAL", "work", "维修"), "originalFileId", file));
    assertEquals(
        "ORIGINAL",
        data(get(API + base + "/summary").session(session)).at("/files/0/category").asText());
  }
}
