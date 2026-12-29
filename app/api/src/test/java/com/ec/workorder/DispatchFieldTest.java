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
class DispatchFieldTest {
  @Autowired MockMvc mvc;
  @Autowired JdbcTemplate db;
  @Autowired com.ec.workorder.modules.warehouse.mapper.BatchMapper batches;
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

  @Test
  @org.springframework.transaction.annotation.Transactional
  void execution() throws Exception {
    login("cs");
    long customer = create("/customers", Map.of("name", "现场客户", "phone", "12345678"));
    long contract = create("/contracts", Map.of("customer_id", customer, "contract_no", "PR06"));
    long supervisor = db.queryForObject("select id from users where login='sup_hk'", Long.class);
    long tech = db.queryForObject("select id from users where login='tech1'", Long.class);
    long call = create("/calls", Map.of("contractId", contract, "description", "检修"));
    data(
        write(
            "/calls/" + call + "/route",
            Map.of("routeType", "DISPATCH", "supervisorId", supervisor)));
    login("sup_hk");
    long inspection = create("/work-orders", Map.of("callId", call));
    assertTrue(inspection > 0);
    db.update(
        "insert into quotations(quote_no,contract_id,source_type,status)"
            + " values('Q-PR06',?,'DIRECT','WON')",
        contract);
    long q = lookup("select id from quotations where contract_id=?", contract);
    db.update(
        "insert into"
            + " quotation_versions(quotation_id,version_no,items_json,subtotal,discount,total_amount,created_by)"
            + " values(?,1,'[]',1,0,1,?)",
        q,
        supervisor);
    long v = lookup("select id from quotation_versions where quotation_id=?", q);
    db.update("update quotations set won_version_id=? where id=?", v, q);
    db.update(
        "insert into material_requests(mr_no,quotation_id,won_version_id,created_by)"
            + " values('MR-PR06',?,?,?)",
        q,
        v,
        supervisor);
    long mr = lookup("select id from material_requests where quotation_id=?", q);
    db.update("insert into work_stages(mr_id,seq,name) values(?,1,'安装')", mr);
    long stage = lookup("select id from work_stages where mr_id=?", mr);
    assertTrue(data(get(API + "/work-orders/sources").session(session)).size() > 0);
    long order = create("/work-orders", Map.of("mrId", mr));
    conflict("/work-orders", Map.of("mrId", mr), "ORDER_EXISTS");
    assertTrue(data(get(API + "/work-orders").session(session)).size() > 0);
    assertTrue(data(get(API + "/technicians").session(session)).size() >= 2);
    String path = "/work-orders/" + order + "/dispatches";
    var f =
        Map.of(
            "stageId",
            stage,
            "technicianId",
            tech,
            "startAt",
            "2026-12-26T09:00",
            "endAt",
            "2026-12-26T12:00");
    conflict(
        path,
        Map.of("technicianId", tech, "startAt", "2026-12-26T09:00", "endAt", "2026-12-26T10:00"),
        "INVALID_STAGE");
    long id = data(write(path, f).header("X-Idempotency-Key", "schedule")).asLong();
    assertEquals(id, data(write(path, f).header("X-Idempotency-Key", "schedule")).asLong());
    conflict(path, f, "DISPATCH_EXISTS");
    String another = "/work-orders/" + inspection + "/dispatches";
    var same =
        Map.of("technicianId", tech, "startAt", "2026-12-26T09:30", "endAt", "2026-12-26T10:00");
    mvc.perform(write(another, same))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("SCHEDULE_CONFLICT"))
        .andExpect(jsonPath("$.data.conflicts[0].orderNo").exists());
    assertEquals(0, lookup("select count(*) from dispatches where order_id=?", inspection));
    var confirmed = new java.util.HashMap<String, Object>(same);
    confirmed.put("confirmConflict", true);
    long confirmedId = create(another, confirmed);
    String change = "/dispatches/" + confirmedId;
    assertEquals(tech, lookup("select technician_id from dispatches where id=?", confirmedId));
    assertEquals(
        "ASSIGNED",
        db.queryForObject(
            "select status from dispatches where id=?", String.class, confirmedId));
    assertEquals(1, lookup("select count(*) from dispatches where order_id=?", inspection));
    login("admin1");
    long other = db.queryForObject("select id from users where login='tech2'", Long.class);
    var move =
        Map.of("technicianId", other, "startAt", "2026-12-26T14:00", "endAt", "2026-12-26T15:00");
    mvc.perform(
            put(API + change)
                .session(session)
                .header("X-EC-Request", "1")
                .contentType("application/json")
                .content(json.writeValueAsBytes(move)))
        .andExpect(status().isOk());
    assertEquals(
        other, lookup("select technician_id from dispatches where order_id=?", inspection));
    mvc.perform(write(change + "/cancel", Map.of())).andExpect(status().isOk());
    conflict(change + "/cancel", Map.of(), "DISPATCH_LOCKED");
    assertEquals(
        1,
        lookup(
            "select count(*) from dispatches where status='CANCELLED' and order_id=?", inspection));
    String job = "/dispatches/" + id;
    login("tech1");
    assertTrue(data(get(API + "/contracts/search?q=PR06").session(session)).size() > 0);
    mvc.perform(get(API + "/customers").session(session)).andExpect(status().isForbidden());
    assertEquals(
        id,
        data(get(API + "/dispatches?dateFrom=2026-12-26&dateTo=2026-12-26").session(session))
            .get(0)
            .required("id")
            .asLong());
    conflict(job + "/start", Map.of(), "NOT_RELEASED");
    batches.release(stage);
    login("tech2");
    assertEquals(0, data(get(API + "/dispatches?technicianId=" + tech).session(session)).size());
    for (String action : java.util.List.of("/start", "/block"))
      mvc.perform(write(job + action, Map.of("reason", "测试")))
          .andExpect(status().isForbidden())
          .andExpect(jsonPath("$.code").value("FORBIDDEN"));
    login("tech1");
    var started = data(write(job + "/start", Map.of()));
    assertEquals("STARTED", started.required("status").asText());
    assertEquals("IN_PROGRESS", started.required("stageStatus").asText());
    mvc.perform(write(job + "/block", Map.of("reason", "  ")))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("REASON_REQUIRED"));
    assertEquals(
        "BLOCKED_REQUEUE",
        data(write(job + "/block", Map.of("reason", "  无法入内 "))).required("status").asText());
    login("sup_hk");
    long replacement = create(path, f);
    assertNotEquals(id, replacement);
    assertEquals(
        "无法入内",
        db.queryForObject("select blocked_reason from dispatches where id=?", String.class, id));
    assertEquals(
        3, lookup("select count(*) from audit_logs where entity='dispatches' and entity_id=?", id));
    login("tech1");
    assertEquals(
        "STARTED",
        data(write("/dispatches/" + replacement + "/start", Map.of())).required("status").asText());
  }

  void conflict(String path, Object input, String code) throws Exception {
    mvc.perform(write(path, input))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value(code));
  }
}
