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
class NotificationAndNavigationTest {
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
    long customer = create("/customers", Map.of("name", "反查客户"));
    contract =
        create("/contracts", Map.of("customer_id", customer, "contract_no", "PR13-" + customer));
    supervisor = db.queryForObject("select id from users where login='sup_hk'", Long.class);
    tech = db.queryForObject("select id from users where login='tech1'", Long.class);
  }

  com.fasterxml.jackson.databind.JsonNode read(String path) throws Exception {
    return data(get(API + path).session(session));
  }

  @Test
  @org.springframework.transaction.annotation.Transactional
  void navigation() throws Exception {
    long id = lookup("select customer_id from contracts where id=?", contract);
    var call = create("/calls", Map.of("contractId", contract, "description", "检查"));
    var form = Map.of("routeType", "QUOTE_POOL");
    for (int i = 0; i < 2; i++)
      data(write("/calls/" + call + "/route", form).header("X-Idempotency-Key", "nav-" + call));
    long quote = lookup("select id from quotations where source_call_id=?", call);
    assertEquals(quote, read("/calls/" + call).get("quoteId").asLong());
    for (var u :
        java.util.List.of("tender1", "quoter1", "sup_hk", "warehouse1", "finance1", "admin1")) {
      login(u);
      assertTrue(read("/customers").size() > 0);
      assertTrue(read("/contracts/search?q=PR13").size() > 0);
      assertEquals(u.equals("sup_hk") ? 1 : 2, read("/customers/" + id + "/related").size());
      assertTrue(read("/auth/profile").hasNonNull("displayName"));
      assertFalse(read("/quotations/access").get("registry").asBoolean());
      mvc.perform(write("/customers", Map.of("name", "越权"))).andExpect(status().isForbidden());
    }
    login("tech1");
    mvc.perform(get(API + "/customers").session(session)).andExpect(status().isForbidden());
    login("quoter1");
    long n = read("/notifications").at("/items/0/id").asLong();
    assertEquals(quote, read("/notifications").at("/items/0/targetId").asLong());
    assertEquals(
        2,
        lookup(
            "select count(*) from notifications where event_type='CALL_QUOTE' and target_id=?",
            quote));
    data(write("/notifications/" + n + "/read", Map.of()));
    assertTrue(read("/notifications").at("/items/0/isRead").asBoolean());
    login("quoter2");
    assertFalse(read("/notifications").at("/items/0/isRead").asBoolean());
    data(write("/notifications/read-all", Map.of()));
    assertEquals(0, read("/notifications").get("unreadCount").asInt());
  }

  @Test
  @org.springframework.transaction.annotation.Transactional
  void assigned() throws Exception {
    long call = create("/calls", Map.of("contractId", contract, "description", "派工"));
    data(
        write(
            "/calls/" + call + "/route",
            Map.of("routeType", "DISPATCH", "supervisorId", supervisor)));
    login("sup_hk");
    assertEquals(call, read("/notifications").at("/items/0/targetId").asLong());
    long order = create("/work-orders", Map.of("callId", call));
    var row = read("/work-orders").get(0);
    assertEquals(order, row.get("id").asLong());
    assertEquals("反查客户", row.get("customerName").asText());
    assertEquals("陈主管", row.get("operatorName").asText());
    long cr =
        create(
            "/change-requests",
            Map.of("workOrderId", order, "changeType", "CANCEL_ORDER", "summary", "变更申请"));
    login("admin1");
    assertEquals(cr, read("/notifications").at("/items/0/targetId").asLong());
    assertEquals("陈主管", read("/change-requests").at("/0/requesterName").asText());
  }
}
