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
class WarehouseReleaseTest {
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

  Object release(long line, long po, int qty) {
    return Map.of(
        "items",
        java.util.List.of(
            Map.of("sourceType", "PO", "sourceId", po, "mrLineId", line, "qty", qty)));
  }

  void conflict(String path, Object input, String code) throws Exception {
    mvc.perform(write(path, input))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value(code));
  }

  void invalid(String path, Object input, String code) throws Exception {
    mvc.perform(write(path, input))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value(code));
  }

  long assign(long mr, long stage, long technician, long supervisor) {
    long contract = db.queryForObject("SELECT id FROM contracts ORDER BY id LIMIT 1", Long.class);
    String orderNo = "WO-" + java.util.UUID.randomUUID();
    db.update(
        "INSERT INTO work_orders(order_no,contract_id,mr_id,order_type,created_by,status)"
            + " VALUES(?,?,?,'M',?,'SCHEDULED')",
        orderNo,
        contract,
        mr,
        supervisor);
    long order = db.queryForObject("SELECT id FROM work_orders WHERE order_no=?", Long.class, orderNo);
    db.update(
        "INSERT INTO dispatches(order_id,stage_id,technician_id,supervisor_id,start_at,end_at,status)"
            + " VALUES(?,?,?,?,?,'2027-01-01 10:00:00','ASSIGNED')",
        order,
        stage,
        technician,
        supervisor,
        "2027-01-01 09:00:00");
    return order;
  }

  @Test
  void independentStages() throws Exception {
    login("warehouse1");
    long user = db.queryForObject("SELECT id FROM users WHERE login='sup_hk'", Long.class);
    long tech1 = db.queryForObject("SELECT id FROM users WHERE login='tech1'", Long.class);
    long tech2 = db.queryForObject("SELECT id FROM users WHERE login='tech2'", Long.class);
    String no = "MR-" + java.util.UUID.randomUUID();
    db.update("INSERT INTO material_requests(mr_no,created_by) VALUES(?,?)", no, user);
    long id = db.queryForObject("SELECT id FROM material_requests WHERE mr_no=?", Long.class, no);
    String path = "/mrs/" + id;
    long[] stages = new long[2], lines = new long[2], pos = new long[2], rows = new long[2];
    for (int k = 0; k < 2; k++) {
      db.update("INSERT INTO work_stages(mr_id,seq,name) VALUES(?,?,?)", id, k + 1, "安装" + k);
      stages[k] = lookup("SELECT id FROM work_stages WHERE seq=" + (k + 1) + " AND mr_id=?", id);
      lines[k] =
          create(
              path + "/lines",
              Map.of("stageId", stages[k], "skuCode", no + k, "itemName", "管", "requiredQty", 5));
      pos[k] =
          create(
              path + "/pos",
              Map.of(
                  "supplierName",
                  "乙",
                  "lines",
                  java.util.List.of(Map.of("mrLineId", lines[k], "orderedQty", 5))));
      rows[k] = lookup("SELECT id FROM po_lines WHERE po_id=?", pos[k]);
      receive(pos[k], rows[k], k == 0 ? 3 : 5);
      assign(id, stages[k], k == 0 ? tech1 : tech2, user);
    }
    var stageRecipients =
        data(
            get(API + "/warehouse/recipients?mrId=" + id + "&stageId=" + stages[1])
                .session(session));
    assertEquals(
        1,
        java.util.stream.StreamSupport.stream(stageRecipients.spliterator(), false)
            .filter(row -> row.path("assigned").asBoolean())
            .count());
    assertEquals(tech2, stageRecipients.get(0).path("id").asLong());
    String first = "/stages/" + stages[0] + "/releases",
        second = "/stages/" + stages[1] + "/releases";
    conflict(first, release(lines[0], pos[0], 3), "PO_INCOMPLETE");
    var body = release(lines[1], pos[1], 5);
    long batch = data(write(second, body).header("X-Idempotency-Key", no)).asLong();
    assertTrue(
        db.queryForObject(
                "select count(*) from notifications where event_type='RELEASE' and"
                    + " recipient_user_id=? and target_id=?",
                Integer.class,
                user,
                id)
            > 0);
    assertEquals(batch, data(write(second, body).header("X-Idempotency-Key", no)).asLong());
    conflict(second, body, "RELEASE_LIMIT");
    login("sup_hk");
    assertEquals(
        batch,
        data(get(API + "/releases/notices").session(session)).get(0).path("releaseId").asLong());
    mvc.perform(write(second, body)).andExpect(status().isForbidden());
    login("warehouse1");
    var detail = data(get(API + path).session(session));
    assertEquals("PARTIAL_RELEASED", detail.path("status").asText());
    long line = detail.path("releases").get(0).path("lines").get(0).path("id").asLong();
    String pick = "/releases/" + batch + "/issues";
    invalid(
        pick,
        Map.of("issuedTo", tech1, "items", java.util.List.of(Map.of("releaseLineId", line, "qty", 1))),
        "INVALID_RECIPIENT");
    db.update(
        "UPDATE dispatches SET status='BLOCKED_REQUEUE' WHERE stage_id=? AND technician_id=?"
            + " AND status='ASSIGNED'",
        stages[1],
        tech2);
    assign(id, stages[1], tech1, user);
    invalid(
        pick,
        Map.of("issuedTo", tech2, "items", java.util.List.of(Map.of("releaseLineId", line, "qty", 1))),
        "INVALID_RECIPIENT");
    var request =
        Map.of(
            "issuedTo", tech1, "items", java.util.List.of(Map.of("releaseLineId", line, "qty", 4)));
    var gate = new java.util.concurrent.CyclicBarrier(2);
    try (var pool = java.util.concurrent.Executors.newFixedThreadPool(2)) {
      java.util.concurrent.Callable<String> attempt =
          () -> {
            gate.await(5, java.util.concurrent.TimeUnit.SECONDS);
            var response = mvc.perform(write(pick, request)).andReturn().getResponse();
            if (response.getStatus() == 200) return "OK";
            assertEquals(409, response.getStatus());
            return json.readTree(response.getContentAsByteArray()).path("code").asText();
          };
      var a = pool.submit(attempt);
      var b = pool.submit(attempt);
      assertEquals(java.util.Set.of("OK", "ISSUE_LIMIT"), java.util.Set.of(a.get(), b.get()));
    }
    long issue = lookup("SELECT id FROM material_issues WHERE release_line_id=?", line);
    String refund = "/issues/" + issue + "/returns";
    long ret = create(refund, Map.of("qty", 2));
    conflict(refund, Map.of("qty", 3), "RETURN_LIMIT");
    conflict(pick, request, "ISSUE_LIMIT");
    assertEquals(
        2,
        db.queryForObject(
            "SELECT on_hand_qty FROM stock_balances WHERE sku_code=? AND warehouse_code='RETURN'",
            Integer.class,
            no + 1));
    var released =
        data(get(API + path).session(session)).path("releases").get(0).path("lines").get(0);
    assertEquals(1, released.path("remainingQty").asInt());
    assertEquals(ret, released.path("issues").get(0).path("returns").get(0).path("id").asLong());
    receive(pos[0], rows[0], 2);
    create(first, release(lines[0], pos[0], 5));
    assertEquals("ALL_RELEASED", data(get(API + path).session(session)).path("status").asText());
    assertEquals(
        3,
        db.queryForObject(
            "SELECT count(*) FROM audit_logs WHERE (action='RELEASE' AND entity_id=?) OR"
                + " (action='ISSUE' AND entity_id=?) OR (action='RETURN' AND entity_id=?)",
            Integer.class,
            batch,
            issue,
            ret));
  }

  Object arrival(long line, int qty) {
    return Map.of("lines", java.util.List.of(Map.of("poLineId", line, "receivedQty", qty)));
  }

  com.fasterxml.jackson.databind.JsonNode receive(long po, long line, int qty) throws Exception {
    return data(write("/pos/" + po + "/receipts", arrival(line, qty)));
  }

  @Test
  void stockBatchesAndReplay() throws Exception {
    login("warehouse1");
    long user = db.queryForObject("SELECT id FROM users WHERE login='sup_hk'", Long.class);
    long tech = db.queryForObject("SELECT id FROM users WHERE login='tech1'", Long.class);
    String no = "MR-" + java.util.UUID.randomUUID();
    db.update("INSERT INTO material_requests(mr_no,created_by) VALUES(?,?)", no, user);
    long id = db.queryForObject("SELECT id FROM material_requests WHERE mr_no=?", Long.class, no);
    db.update("INSERT INTO work_stages(mr_id,seq,name) VALUES(?,1,'维修')", id);
    long stage = lookup("SELECT id FROM work_stages WHERE mr_id=?", id);
    assign(id, stage, tech, user);
    String path = "/mrs/" + id;
    long balance =
        create(
            "/stock",
            Map.of("warehouseCode", "HK", "skuCode", no, "itemName", "线", "onHandQty", 3));
    long demand =
        create(
            path + "/lines",
            Map.of("stageId", stage, "skuCode", no, "itemName", "线", "requiredQty", 2));
    var detail =
        data(
            write(
                path + "/reserve",
                Map.of(
                    "items",
                    java.util.List.of(
                        Map.of("mrLineId", demand, "balanceId", balance, "qty", 2)))));
    long source = detail.path("reservations").get(0).required("id").asLong();
    for (int k = 1; k <= 2; k++) {
      long batch =
          create(
              "/stages/" + stage + "/releases",
              Map.of(
                  "items",
                  java.util.List.of(
                      Map.of(
                          "mrLineId",
                          demand,
                          "sourceType",
                          "STOCK",
                          "sourceId",
                          source,
                          "qty",
                          1))));
      assertEquals(k, lookup("SELECT batch_no FROM material_releases WHERE id=?", batch));
      long line = lookup("SELECT id FROM release_lines WHERE release_id=?", batch);
      String pick = "/releases/" + batch + "/issues";
      var body =
          Map.of(
              "issuedTo",
              tech,
              "items",
              java.util.List.of(Map.of("releaseLineId", line, "qty", 1)));
      var result = data(write(pick, body).header("X-Idempotency-Key", no + k));
      assertEquals(result, data(write(pick, body).header("X-Idempotency-Key", no + k)));
      assertEquals(2 - k, lookup("SELECT reserved_qty FROM stock_balances WHERE id=?", balance));
      assertEquals(3 - k, lookup("SELECT on_hand_qty FROM stock_balances WHERE id=?", balance));
      if (k == 2) {
        create("/issues/" + result.get(0).asLong() + "/returns", Map.of("qty", 1));
        assertEquals(2, lookup("SELECT on_hand_qty FROM stock_balances WHERE id=?", balance));
        conflict(pick, body, "ISSUE_LIMIT");
      }
    }
    assertEquals("FULLY_ISSUED", data(get(API + path).session(session)).path("status").asText());
  }
}
