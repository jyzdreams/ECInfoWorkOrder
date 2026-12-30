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

  @Test
  void scopedFollowUp() throws Exception {
    login("cs");
    long customer = create("/customers", Map.of("name", "Follow", "region", "HK"));
    long contract = create("/contracts", Map.of("customer_id", customer, "contract_no", "FOLLOW"));
    for (String actor : java.util.List.of("cr1", "sup_hk")) {
      login("cs");
      long id = create("/calls", Map.of("contractId", contract, "description", "Follow"));
      String path = "/calls/" + id;
      var note = Map.of("note", "Follow up");
      var route = Map.of("routeType", "QUOTE_POOL");
      login("sup_kln");
      mvc.perform(write(path + "/notes", note)).andExpect(status().isForbidden());
      mvc.perform(write(path + "/route", route)).andExpect(status().isForbidden());
      login(actor);
      data(write(path + "/notes", note));
      mvc.perform(write(path + "/cancel", Map.of("reason", "no"))).andExpect(status().isForbidden());
      mvc.perform(write(path + "/route", Map.of("routeType", "CLOSED_ON_SPOT", "closeResult", "no")))
          .andExpect(status().isForbidden());
      data(write(path + "/route", route));
      assertEquals(1, db.queryForObject("select count(*) from quotations where source_call_id=?", Integer.class, id));
    }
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
        .andExpect(jsonPath("$.data").value(true));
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

  @Test
  void callSnapshotPrefersContractBoundSecondaryContact() throws Exception {
    login("cs");
    String token = java.util.UUID.randomUUID().toString().substring(0, 8);
    long customer =
        create(
            "/customers",
            Map.of(
                "name", "Contact snapshot " + token,
                "contact", "Primary " + token,
                "phone", "+852 1000"));
    long secondary =
        create(
            "/customers/" + customer + "/contacts",
            Map.of(
                "name", "Contract contact " + token,
                "phone", "+852 2000",
                "position", "Manager",
                "default_contact", false));
    String contractNo = "CONTACT-CALL-" + token;
    long contract =
        create(
            "/contracts",
            Map.of("customer_id", customer, "contract_no", contractNo, "contact_id", secondary));

    mvc.perform(get(API + "/contracts/search?q=" + contractNo).session(session))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data[0].contact_id").value(secondary))
        .andExpect(jsonPath("$.data[0].contact").value("Contract contact " + token))
        .andExpect(jsonPath("$.data[0].phone").value("+852 2000"));

    long call = create("/calls", Map.of("contractId", contract, "description", "Bound contact"));
    var detail = data(get(API + "/calls/" + call).session(session));
    assertEquals("Contract contact " + token, detail.path("contactSnap").asText());
    assertEquals("+852 2000", detail.path("phoneSnap").asText());
  }

  @Test
  void editCancelAttachAndDashboard() throws Exception {
    login("cs");
    long customer = create("/customers", Map.of("name", "PR23"));
    long contract = create("/contracts", Map.of("customer_id", customer, "contract_no", "PR23-C"));
    var body = Map.of("contractId", contract, "description", "original");
    long id = create("/calls", body);
    String path = "/calls/" + id;
    var file =
        json.readTree(
                mvc.perform(
                        multipart(API + "/files/upload")
                            .file(
                                new org.springframework.mock.web.MockMultipartFile(
                                    "file", "call.pdf", "application/pdf", "%PDF-1.5".getBytes()))
                            .session(session)
                            .header("X-EC-Request", "1"))
                    .andExpect(status().isOk())
                    .andReturn()
                    .getResponse()
                    .getContentAsString())
            .at("/data/id")
            .asLong();
    mvc.perform(write(path + "/attachments", Map.of("fileIds", java.util.List.of(file))))
        .andExpect(jsonPath("$.data[0].id").value(file));
    mvc.perform(
            put(API + path)
                .session(session)
                .header("X-EC-Request", "1")
                .contentType("application/json")
                .content(
                    json.writeValueAsBytes(
                        Map.of("description", "edited", "callType", "M+P", "callCode", "G"))))
        .andExpect(jsonPath("$.data.callCode").value("G"));
    mvc.perform(write(path + "/route", Map.of("routeType", "QUOTE_POOL")))
        .andExpect(status().isOk());
    assertEquals(
        "MP:edited",
        db.queryForObject(
            "select concat(category,':',call_summary) from quotations where source_call_id=?",
            String.class,
            id));
    mvc.perform(write(path + "/cancel", Map.of("reason", "x"))).andExpect(status().isConflict());
    mvc.perform(
            put(API + path)
                .session(session)
                .header("X-EC-Request", "1")
                .contentType("application/json")
                .content(json.writeValueAsBytes(body)))
        .andExpect(status().isConflict());
    long cancel = create("/calls", body);
    mvc.perform(write("/calls/" + cancel + "/cancel", Map.of("reason", " ")))
        .andExpect(status().isBadRequest());
    mvc.perform(write("/calls/" + cancel + "/cancel", Map.of("reason", "duplicate")))
        .andExpect(jsonPath("$.data.status").value("CANCELLED"));
    long job = create("/calls", body);
    long hk = db.queryForObject("select id from users where login='sup_hk'", Long.class);
    mvc.perform(
            write("/calls/" + job + "/route", Map.of("routeType", "DISPATCH", "supervisorId", hk)))
        .andExpect(status().isOk());
    for (int i = 0; i < 51; i++)
      db.update(
          "insert into calls(call_no,contract_id,customer_name_snap,description,created_by)"
              + " values(?,?,'PR23','test',?)",
          "PR23-" + i,
          contract,
          hk);
    login("admin1");
    mvc.perform(get(API + "/dashboard").session(session))
        .andExpect(status().isOk())
        .andExpect(
            jsonPath("$.data.counts.calls")
                .value(
                    db.queryForObject(
                        "select count(*) from calls where status='PENDING_ROUTE'", Integer.class)));
    login("sup_hk");
    mvc.perform(get(API + "/dashboard").session(session))
        .andExpect(status().isOk())
        .andExpect(
            jsonPath("$.data.counts['dispatch:create']")
                .value(org.hamcrest.Matchers.greaterThan(0)))
        .andExpect(jsonPath("$.data.activity[0].action").value("ROUTE"))
        .andExpect(jsonPath("$.data.activity[0].label").doesNotExist())
        .andExpect(jsonPath("$.data.activity[0].actor").isNotEmpty());
    login("sup_kln");
    mvc.perform(get(API + path + "/attachments").session(session))
        .andExpect(status().isForbidden());
    mvc.perform(get(API + "/files/" + file).session(session)).andExpect(status().isNotFound());
  }
}
