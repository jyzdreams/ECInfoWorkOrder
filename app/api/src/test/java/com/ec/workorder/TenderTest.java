package com.ec.workorder;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.List;
import java.util.Map;
import java.util.concurrent.*;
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
class TenderTest {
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

  long customer, contract;

  @org.junit.jupiter.api.BeforeEach
  void setup() throws Exception {
    login("cs");
    customer = create("/customers", Map.of("name", "标书客户", "region", "HK"));
    contract =
        create("/contracts", Map.of("customer_id", customer, "contract_no", "TD" + customer));
    mvc.perform(write("/tenders", form())).andExpect(status().isForbidden());
    data(get(API + "/tenders").session(session));
    login("tender1");
  }

  Object form() {
    return Map.of("customerId", customer, "title", "设备安装", "deadlineAt", "2027-01-01T17:00:00");
  }

  String start() throws Exception {
    var row = data(write("/tenders", form()));
    assertEquals("PENDING_BID", row.get("status").asText());
    return "/tenders/" + row.get("id").asLong();
  }

  void conflict(String path, Object f, String code) throws Exception {
    mvc.perform(write(path, f))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value(code));
  }

  JsonNode view(String path) throws Exception {
    return data(get(API + path).session(session));
  }

  @Test
  void revealAndCompetition() throws Exception {
    var created = data(write("/tenders", Map.of("customerId", customer, "title", "Test",
        "deadlineAt", "2027-01-01T17:00:00", "revealDate", "2027-02-01", "competitorCount", 0)));
    String path = "/tenders/" + created.get("id").asLong();
    assertEquals("2027-02-01", view(path).required("revealDate").asText());
    assertTrue(view(path).required("competitorCount").isInt());
    assertEquals(0, view(path).required("competitorCount").intValue());
    mvc.perform(put(API + path).session(session).header("X-EC-Request", "1")
        .contentType("application/json").content("{\"competitorCount\":-1}"))
        .andExpect(status().isBadRequest());
    data(put(API + path).session(session).header("X-EC-Request", "1")
        .contentType("application/json").content("{\"clearRevealDate\":true,\"clearCompetitorCount\":true}"));
    assertTrue(view(path).path("competitorCount").isNull());
    assertTrue(view(path).path("revealDate").isNull());
  }

  @Test
  void archive() throws Exception {
    for (String result : List.of("LOST", "CANCELLED", "NO_BID")) {
      String path = start();
      if (result.equals("LOST")) data(write(path + "/submit", Map.of()));
      data(write(path + "/decide", Map.of("status", result, "closeReason", "归档")));
      conflict(path + "/mr", Map.of("stages", List.of("安装")), "TENDER_NOT_WON");
      conflict(path + "/quote", Map.of(), "TENDER_NOT_WON");
      conflict(path + "/submit", Map.of(), "TENDER_STATE");
      var detail = view(path);
      assertEquals(result, detail.get("status").asText());
      assertTrue(detail.get("quotations").isEmpty());
      assertTrue(detail.path("mrId").isNull());
      assertEquals(
          0,
          db.queryForObject(
              "select count(*) from work_orders o join material_requests m on o.mr_id=m.id where"
                  + " tender_id=?",
              Integer.class,
              detail.get("id").asLong()));
    }
  }

  String win() throws Exception {
    String p = start();
    var submitted = data(write(p + "/submit", Map.of("submittedAmount", 123, "receiptNo", "R24")));
    assertEquals(123, submitted.path("submittedAmount").asInt());
    assertEquals("R24", submitted.path("receiptNo").asText());
    assertEquals("SUBMITTED", submitted.get("status").asText());
    assertTrue(submitted.hasNonNull("submittedAt"));
    mvc.perform(write(p + "/decide", Map.of("status", "WON"))).andExpect(status().isBadRequest());
    data(write(p + "/decide", Map.of("status", "WON", "winCategory", "MP")));
    assertTrue(
        db.queryForObject(
                "select count(*) from notifications where event_type='TENDER_WON' and target_id=?",
                Integer.class,
                view(p).get("id").asLong())
            > 0);
    mvc.perform(write(p + "/mr", Map.of())).andExpect(status().isBadRequest());
    conflict(p + "/quote", Map.of(), "CONTRACT_REQUIRED");
    data(
        put(API + p)
            .session(session)
            .header("X-EC-Request", "1")
            .contentType("application/json")
            .content(json.writeValueAsBytes(Map.of("contractId", contract))));
    assertEquals("WON", view(p).get("status").asText());
    return p;
  }

  List<JsonNode> race(String path, Object body, String key) throws Exception {
    try (var pool = Executors.newFixedThreadPool(2)) {
      var barrier = new CyclicBarrier(2);
      Callable<JsonNode> task =
          () -> {
            barrier.await(5, TimeUnit.SECONDS);
            return data(key == null ? write(path, body) : keyed(path, body, key));
          };
      var a = pool.submit(task);
      var b = pool.submit(task);
      return List.of(a.get(15, TimeUnit.SECONDS), b.get(15, TimeUnit.SECONDS));
    }
  }

  @Test
  void directAndBackfill() throws Exception {
    String p = win();
    var plan =
        Map.of("items", List.of(Map.of("itemName", "设备", "qty", 1)), "stages", List.of("布线", "安装"));
    var direct = race(p + "/mr", plan, null);
    assertNotEquals(direct.get(0).get("reused"), direct.get(1).get("reused"));
    long mr = direct.get(0).get("mrId").asLong();
    assertEquals(mr, direct.get(1).get("mrId").asLong());
    assertEquals(data(keyed(p + "/mr", plan, "direct")), data(keyed(p + "/mr", plan, "direct")));
    long id = view(p).get("id").asLong();
    var accepted = acceptQuote(p, id);
    String q = accepted.path();
    long v = accepted.version();
    for (var result :
        race(q + "/win", Map.of("versionId", v, "stages", List.of("不覆盖")), "win-08")) {
      assertTrue(result.get("reused").asBoolean());
      assertEquals(mr, result.get("mrId").asLong());
    }
    assertEquals(
        1,
        db.queryForObject(
            "select count(*) from material_requests where tender_id=?", Integer.class, id));
    assertEquals(
        v,
        db.queryForObject(
            "select won_version_id from material_requests where id=? and quotation_id=?",
            Long.class,
            mr,
            accepted.id()));
    assertTrue(
        db.queryForObject(
                "select count(*) from audit_logs where entity='tenders' and entity_id=?",
                Integer.class,
                id)
            >= 4);
    var detail = view(p);
    assertTrue(detail.get("reused").asBoolean());
    assertEquals(2, detail.get("stages").size());
    assertEquals("布线", detail.get("stages").get(0).get("name").asText());
    login("sup_hk");
    var src = Map.of("mrId", mr);
    long order = db.queryForObject("select id from work_orders where mr_id=?", Long.class, mr);
    conflict("/work-orders", src, "ORDER_EXISTS");
    var dispatch =
        Map.of(
            "stageId",
            detail.get("stages").get(0).get("id").asLong(),
            "technicianId",
            db.queryForObject("select id from users where login='tech1'", Long.class),
            "startAt",
            "2027-02-01T09:00",
            "endAt",
            "2027-02-01T10:00");
    String path = "/work-orders/" + order + "/dispatches";
    data(write(path, dispatch));
    conflict(path, dispatch, "DISPATCH_EXISTS");
  }

  @Test
  void noQuoteOrder() throws Exception {
    String p = win();
    long mr =
        data(write(p + "/mr", Map.of("items", List.of(Map.of("itemName", "设备", "qty", 1)))))
            .get("mrId")
            .asLong();
    login("sup_hk");
    assertTrue(create("/work-orders", Map.of("mrId", mr)) > 0);
  }

  record Accepted(String path, long id, long version) {}

  Accepted acceptQuote(String p, long id) throws Exception {
    var quote = data(write(p + "/quote", Map.of()));
    view("/quotations/" + quote.get("id").asLong());
    assertEquals("TENDER", quote.get("sourceType").asText());
    assertEquals(id, quote.get("sourceTenderId").asLong());
    login("quoter1");
    mvc.perform(
            write(
                "/quotations",
                Map.of("sourceType", "TENDER", "contractId", contract, "sourceTenderId", id)))
        .andExpect(status().isBadRequest());
    String q = "/quotations/" + quote.get("id").asLong();
    data(write(q + "/claim", Map.of()));
    long v =
        data(write(
                q + "/versions",
                Map.of("items", List.of(Map.of("model", "M", "qty", 1, "unitPrice", 1)))))
            .get("id")
            .asLong();
    data(write(q + "/accept", Map.of("versionId", v)));

    return new Accepted(q, quote.get("id").asLong(), v);
  }

  @Test
  void quoteFirst() throws Exception {
    String p = win();
    var row = view(p);
    assertFalse(row.get("isGovernment").asBoolean());
    assertEquals(contract, view("/tenders/options?customer=" + customer).get(0).get("id").asLong());
    assertEquals(
        row.get("id"),
        view("/tenders?status=WON&q=" + row.get("tenderNo").asText()).get(0).get("id"));
    var accepted = acceptQuote(p, row.get("id").asLong());
    var won =
        data(
            write(
                accepted.path() + "/win",
                Map.of("versionId", accepted.version(), "stages", List.of("调试"))));
    assertFalse(won.get("reused").asBoolean());
    login("tender1");
    var again =
        data(write(p + "/mr", Map.of("items", List.of(Map.of("itemName", "设备", "qty", 1)))));
    assertTrue(again.get("reused").asBoolean());
    assertEquals(won.get("mrId"), again.get("mrId"));
    assertEquals("调试", view(p).get("stages").get(0).get("name").asText());
  }
}
