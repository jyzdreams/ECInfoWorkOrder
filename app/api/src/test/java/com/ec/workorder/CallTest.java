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
@org.springframework.transaction.annotation.Transactional
class CallTest {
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
    session =
        (MockHttpSession)
            mvc.perform(write("/auth/login", Map.of("login", login, "password", password)))
                .andExpect(status().isOk())
                .andReturn()
                .getRequest()
                .getSession();
  }

  MockHttpServletRequestBuilder keyed(String path, Object data, String key) throws Exception {
    return write(path, data).header("X-Idempotency-Key", key);
  }

  @Test
  void threeRoutes() throws Exception {
    login("cs");
    mvc.perform(get(API + "/calls/can-write").session(session))
        .andExpect(jsonPath("$.data").value(true));
    long customer = create("/customers", Map.of("name", "测试中心", "phone", "00123"));
    long contract = create("/contracts", Map.of("customer_id", customer, "contract_no", "HK-02"));
    for (long id : new long[] {0, -99}) {
      mvc.perform(
              write(
                  "/calls",
                  id == 0
                      ? Map.of("description", "维修")
                      : Map.of("description", "维修", "contractId", id)))
          .andExpect(status().isBadRequest())
          .andExpect(jsonPath("$.code").value("CONTRACT_REQUIRED"));
    }
    var data = Map.of("contractId", contract, "description", "维修", "priority", "URGENT");
    long a =
        json.readTree(
                mvc.perform(keyed("/calls", data, "a"))
                    .andExpect(status().isOk())
                    .andReturn()
                    .getResponse()
                    .getContentAsByteArray())
            .get("data")
            .asLong();
    mvc.perform(keyed("/calls", data, "a")).andExpect(jsonPath("$.data").value(a));
    mvc.perform(keyed("/calls", Map.of("contractId", contract, "description", "改"), "a"))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("IDEMPOTENCY_CONFLICT"));
    long b = create("/calls", data), c = create("/calls", data);
    mvc.perform(
            get(API + "/calls?status=PENDING_ROUTE&priority=URGENT&before=" + c).session(session))
        .andExpect(jsonPath("$.data.length()").value(2))
        .andExpect(jsonPath("$.data[0].phoneSnap").value("00123"));
    String path = "/calls/" + a + "/route";
    mvc.perform(write(path, Map.of("routeType", "CLOSED_ON_SPOT", "closeResult", "　 ")))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("RESULT_REQUIRED"));
    var close = Map.of("routeType", "CLOSED_ON_SPOT", "closeResult", "已解决");
    for (int i = 0; i < 2; i++)
      mvc.perform(keyed(path, close, "close"))
          .andExpect(status().isOk())
          .andExpect(jsonPath("$.data.status").value("CLOSED_ON_SPOT"))
          .andExpect(jsonPath("$.data.supervisorId").isEmpty());
    var quote = Map.of("routeType", "QUOTE_POOL");
    mvc.perform(write(path, quote))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("CALL_CLOSED"));
    mvc.perform(write("/calls/" + b + "/route", quote))
        .andExpect(jsonPath("$.data.status").value("ROUTED_QUOTE"));
    long hk = db.queryForObject("SELECT id FROM users WHERE login='sup_hk'", Long.class);
    String dispatch = "/calls/" + c + "/route";
    mvc.perform(write(dispatch, Map.of("routeType", "DISPATCH", "supervisorId", -1)))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("SUPERVISOR_REQUIRED"));
    mvc.perform(write(dispatch, Map.of("routeType", "DISPATCH", "supervisorId", hk)))
        .andExpect(jsonPath("$.data.status").value("ROUTED_DISPATCH"))
        .andExpect(jsonPath("$.data.regionCode").value("HK"))
        .andExpect(jsonPath("$.data.supervisorId").value(hk))
        .andExpect(jsonPath("$.data.technicianId").doesNotExist());
    assertEquals(
        6,
        db.queryForObject("SELECT COUNT(*) FROM audit_logs WHERE entity='calls'", Integer.class));
    assertEquals(
        2,
        db.queryForObject(
            "SELECT COUNT(*) FROM audit_logs WHERE entity_id=? AND entity='calls'",
            Integer.class,
            a));
    login("sup_kln");
    mvc.perform(get(API + "/calls/can-write").session(session))
        .andExpect(jsonPath("$.data").value(false));
    mvc.perform(get(API + "/supervisors?q=HK").session(session))
        .andExpect(jsonPath("$.data[0].id").value(hk))
        .andExpect(jsonPath("$.data[0].length()").value(3));
    mvc.perform(get(API + "/calls/" + c).session(session))
        .andExpect(status().isForbidden())
        .andExpect(jsonPath("$.code").value("FORBIDDEN"));
    mvc.perform(get(API + "/calls").session(session))
        .andExpect(jsonPath("$.data.length()").value(0));
    mvc.perform(write("/calls", data)).andExpect(status().isForbidden());
    login("sup_hk");
    mvc.perform(get(API + "/calls/" + c).session(session)).andExpect(status().isOk());
    login("quoter1");
    mvc.perform(get(API + "/calls").session(session)).andExpect(status().isForbidden());
  }
}
