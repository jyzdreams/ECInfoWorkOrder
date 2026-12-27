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
class GovernanceReportsTest {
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
    long customer = create("/customers", Map.of("name", "治理客户"));
    contract =
        create("/contracts", Map.of("customer_id", customer, "contract_no", "PR12-" + customer));
    supervisor = db.queryForObject("select id from users where login='sup_hk'", Long.class);
    tech = db.queryForObject("select id from users where login='tech1'", Long.class);
  }

  String changes = "/change-requests", overview = "/reports/overview";

  com.fasterxml.jackson.databind.JsonNode read(String path) throws Exception {
    return data(get(API + path).session(session));
  }

  long user(String login) {
    return db.queryForObject("select id from users where login=?", Long.class, login);
  }

  long quote() {
    db.update(
        "insert into quotations(quote_no,contract_id,source_type,status,owner_id)"
            + " values(?,?,'DIRECT','WON',?)",
        "Q-" + contract,
        contract,
        user("quoter1"));
    long id = lookup("select id from quotations where contract_id=?", contract);
    db.update(
        "insert into"
            + " quotation_versions(quotation_id,version_no,items_json,subtotal,discount,total_amount,created_by)"
            + " values(?,1,'[]',100,0,100,?)",
        id,
        user("quoter1"));
    db.update(
        "update quotations set won_version_id=(select id from quotation_versions where"
            + " quotation_id=?) where id=?",
        id,
        id);
    return id;
  }

  long job() {
    db.update(
        "insert into work_orders(order_no,contract_id,created_by,order_type,status)"
            + " values(?,?,?,'P_NORMAL','IN_PROGRESS')",
        "WO-" + contract,
        contract,
        supervisor);
    long id = lookup("select id from work_orders where contract_id=?", contract);
    db.update(
        "insert into dispatches(order_id,technician_id,supervisor_id,start_at,end_at,status)"
            + " values(?,?,?,now(),now()+interval 1 hour,'STARTED')",
        id,
        tech,
        supervisor);
    return id;
  }

  @Test
  @org.springframework.transaction.annotation.Transactional
  void lifecycle() throws Exception {
    long q = quote(), wo = job();
    long ver = lookup("select won_version_id from quotations where id=?", q);
    db.update(
        "insert into material_requests(mr_no,quotation_id,won_version_id,created_by)"
            + " values(?,?,?,?)",
        "MR-" + q,
        q,
        ver,
        supervisor);
    long mr = lookup("select id from material_requests where quotation_id=?", q);
    db.update(
        "insert into purchase_orders(po_no,mr_id,supplier_name,status,created_by)"
            + " values(?,?,'设备商','PARTIAL_LOCKED',?)",
        "PO-" + mr,
        mr,
        supervisor);
    long po = lookup("select id from purchase_orders where mr_id=?", mr);
    login("finance1");
    long bill =
        create(
            "/invoices",
            Map.of(
                "invoiceNo",
                "INV-" + contract,
                "orderId",
                wo,
                "amount",
                100,
                "contractId",
                contract,
                "dueDate",
                "2027-02-01"));
    long refund =
        create(changes, Map.of("changeType", "REFUND", "invoiceId", bill, "summary", "退款核对"));
    login("warehouse1");
    long material =
        create(changes, Map.of("changeType", "MATERIAL_CHANGE", "poId", po, "summary", "型号错误"));
    assertEquals(mr, read(changes).at("/0/mrId").asLong());
    assertEquals(
        db.queryForObject(
                "select count(*) from purchase_orders where status='PARTIAL_LOCKED'", Long.class)
            .longValue(),
        read(overview).at("/warehouse/partial").asLong());
    login("quoter1");
    long cancel =
        create(changes, Map.of("changeType", "CANCEL_ORDER", "quotationId", q, "summary", "撤单"));
    login("sup_hk");
    mvc.perform(
            write(
                changes + "/" + refund + "/review",
                Map.of("status", "APPROVED", "resolutionNote", "同意")))
        .andExpect(status().isForbidden());
    var form = Map.of("changeType", "CANCEL_ORDER", "workOrderId", wo, "summary", "排期变更");
    long local = data(write(changes, form).header("X-Idempotency-Key", "request")).asLong();
    assertEquals(local, data(write(changes, form).header("X-Idempotency-Key", "request")).asLong());
    login("sup_kln");
    mvc.perform(
            write(
                changes + "/" + local + "/review",
                Map.of("status", "REJECTED", "resolutionNote", "拒绝")))
        .andExpect(status().isForbidden());
    login("sup_hk");
    create(changes + "/" + local + "/review", Map.of("status", "REJECTED", "resolutionNote", "保留"));
    login("admin1");
    for (long id : java.util.List.of(cancel, material, refund)) {
      var path = changes + "/" + id + "/review";
      create(path, Map.of("status", "APPROVED", "resolutionNote", "同意"));
      create(path, Map.of("status", "CLOSED", "resolutionNote", "已记录"));
      mvc.perform(write(path, Map.of("status", "REJECTED", "resolutionNote", "重复")))
          .andExpect(status().isConflict());
      assertEquals(
          2,
          lookup(
              "select count(*) from audit_logs where entity='change_requests' and"
                  + " action='CHANGE_REVIEW' and entity_id=?",
              id));
    }
    assertEquals(4, read(overview).at("/changes/closed").asInt());
    assertEquals(2, read(changes + "?quotationId=" + q).size());
    assertEquals(1, read(changes + "?poId=" + po).size());
    assertEquals(
        read("/finance/ledger").get("outstanding"), read(overview).at("/finance/outstanding"));
    assertEquals(ver, lookup("select won_version_id from quotations where id=?", q));
    assertEquals(100, lookup("select total_amount from quotation_versions where id=?", ver));
    assertEquals(
        1,
        lookup("select count(*) from purchase_orders where status='PARTIAL_LOCKED' and id=?", po));
    assertEquals(100, lookup("select amount from invoices where id=?", bill));
    assertEquals(
        0,
        lookup(
            "select count(*) from finance_reversals where target_type='INVOICE' and target_id=?",
            bill));
    assertEquals(
        1, lookup("select count(*) from work_orders where status='IN_PROGRESS' and id=?", wo));
    assertTrue(read("/quotations/access").get("changesWrite").asBoolean());
    var audit = read("/audit-logs");
    assertTrue(audit.get(0).hasNonNull("beforeData") && audit.get(0).hasNonNull("afterData"));
    long log = read("/audit-logs").at("/0/id").asLong();
    assertTrue(log > 0);
    mvc.perform(delete(API + "/audit-logs/" + log).session(session).header("X-EC-Request", "1"))
        .andExpect(status().is4xxClientError());
    assertEquals(1, lookup("select count(*) from audit_logs where id=?", log));
  }

  @Test
  @org.springframework.transaction.annotation.Transactional
  void matrix() throws Exception {
    mvc.perform(get(API + overview)).andExpect(status().isUnauthorized());
    long id = job(), q = quote();
    assertTrue(read("/supervisors?q=KLN").size() > 0);
    mvc.perform(get(API + "/work-orders").session(session)).andExpect(status().isForbidden());
    mvc.perform(get(API + "/dispatches").session(session)).andExpect(status().isForbidden());
    long call =
        create("/calls", Map.of("contractId", contract, "description", "漏水", "priority", "URGENT"));
    data(
        write(
            "/calls/" + call + "/route",
            Map.of("routeType", "DISPATCH", "supervisorId", supervisor)));
    var roles =
        Map.of(
            "cs",
            "calls",
            "tender1",
            "tenders",
            "quoter1",
            "quotes",
            "sup_hk",
            "field",
            "warehouse1",
            "warehouse",
            "tech1",
            "field",
            "finance1",
            "finance",
            "admin1",
            "all");
    for (var entry : roles.entrySet()) {
      login(entry.getKey());
      var stats = read(overview);
      boolean all = entry.getValue().equals("all");
      for (String section :
          java.util.List.of("calls", "tenders", "quotes", "field", "warehouse", "finance"))
        assertEquals(
            all || entry.getValue().equals(section),
            stats.hasNonNull(section),
            entry.getKey() + section);
      if (!all)
        mvc.perform(get(API + "/audit-logs").session(session)).andExpect(status().isForbidden());
      if (entry.getKey().equals("quoter1")) assertEquals(1, stats.at("/quotes/won").asInt());
      if (entry.getKey().equals("cs"))
        assertEquals(
            db.queryForObject("select count(*) from calls where priority='URGENT'", Integer.class)
                .intValue(),
            stats.at("/calls/urgent").asInt());
    }
    login("admin1");
    mvc.perform(write("/payments", Map.of())).andExpect(status().isForbidden());
    login("quoter2");
    mvc.perform(
            write(
                "/quotations/" + q + "/win",
                Map.of("versionId", 1, "stages", java.util.List.of("施工"))))
        .andExpect(status().isForbidden())
        .andExpect(jsonPath("$.code").value("OWNER_ONLY"));
    login("sup_kln");
    mvc.perform(write("/work-orders", Map.of("callId", call))).andExpect(status().isForbidden());
    mvc.perform(get(API + "/work-orders/" + id + "/summary").session(session))
        .andExpect(status().isForbidden());
    assertEquals(0, read(overview).at("/field/active").asInt());
    mvc.perform(
            write(
                "/work-orders/" + id + "/dispatches",
                Map.of(
                    "technicianId",
                    user("tech2"),
                    "startAt",
                    "2027-01-01T09:00",
                    "endAt",
                    "2027-01-01T10:00")))
        .andExpect(status().isForbidden());
    for (var row : read("/work-orders")) assertNotEquals(id, row.get("id").asLong());
    for (var row : read("/dispatches")) assertNotEquals(id, row.get("orderId").asLong());
    login("tech2");
    for (var row : read("/dispatches?technicianId=" + tech))
      assertEquals(user("tech2"), row.get("technicianId").asLong());
    mvc.perform(get(API + changes).session(session)).andExpect(status().isForbidden());
  }
}
