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
class QuotationTest {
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

  long upload(String name) throws Exception {
    return data(multipart(API + "/files/upload")
            .file(
                new org.springframework.mock.web.MockMultipartFile(
                    "file", name, "application/pdf", "%PDF-1.5".getBytes()))
            .session(session)
            .header("X-EC-Request", "1"))
        .required("id")
        .asLong();
  }

  @Test
  @org.springframework.transaction.annotation.Transactional
  void lifecycle() throws Exception {
    login("cs");
    long customer = create("/customers", Map.of("name", "报价测试", "region", "HK"));
    long contract = create("/contracts", Map.of("customer_id", customer, "contract_no", "PR03"));
    long call = create("/calls", Map.of("contractId", contract, "description", "维修"));
    data(write("/calls/" + call + "/route", Map.of("routeType", "QUOTE_POOL")));
    var pool = data(get(API + "/quotations?scope=pool&q=PR03").session(session)).get(0);
    assertEquals(call, pool.required("sourceCallId").asLong());
    long id = pool.required("id").asLong();
    String path = "/quotations/" + id;
    mvc.perform(write(path + "/claim", Map.of())).andExpect(status().isForbidden());
    login("quoter1");
    var one = session;
    assertEquals(
        contract,
        data(get(API + "/quotations/contracts?q=PR03").session(session)).get(0).get("id").asLong());
    mvc.perform(
            multipart(API + "/files/upload")
                .file(
                    new org.springframework.mock.web.MockMultipartFile(
                        "file", "fake.pdf", "application/pdf", "bad".getBytes()))
                .session(session)
                .header("X-EC-Request", "1"))
        .andExpect(status().isBadRequest());
    long draft = upload("draft.pdf");
    data(write(path + "/claim", Map.of()));
    var items = java.util.List.of(Map.of("model", "M1", "qty", 2, "unitPrice", 50));
    var first = data(write(path + "/versions", Map.of("items", items)));
    long a = upload("a.pdf"), b = upload("b.pdf");
    var second =
        data(
            write(
                path + "/versions",
                Map.of(
                    "items", items, "discount", 5, "attachmentFileIds", java.util.List.of(a, b))));
    assertEquals(2, second.get("versionNo").asInt());
    assertEquals(95, second.get("totalAmount").asInt());
    var history = data(get(API + path).session(session)).required("versions");
    assertEquals(0, history.get(0).required("attachments").size());
    assertEquals(2, history.get(1).required("attachments").size());
    long accepted = second.get("id").asLong();
    data(write(path + "/accept", Map.of("versionId", accepted)));
    var body = Map.of("versionId", accepted, "stages", java.util.List.of("拆除", "安装"));
    login("quoter2");
    mvc.perform(get(API + "/files/" + draft).session(session)).andExpect(status().isNotFound());
    mvc.perform(get(API + "/files/" + a).session(session)).andExpect(status().isOk());
    mvc.perform(keyed(path + "/win", body, "win"))
        .andExpect(status().isForbidden())
        .andExpect(jsonPath("$.code").value("OWNER_ONLY"));
    session = one;
    mvc.perform(
            write(
                path + "/win",
                Map.of("versionId", first.get("id"), "stages", java.util.List.of("施工"))))
        .andExpect(status().isConflict());
    var won = data(keyed(path + "/win", body, "win"));
    assertEquals(won, data(keyed(path + "/win", body, "win")));
    mvc.perform(
            keyed(
                path + "/win",
                Map.of("versionId", accepted, "stages", java.util.List.of("变更")),
                "win"))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("IDEMPOTENCY_CONFLICT"));
    var detail = data(get(API + path).session(session));
    assertEquals(won.get("mrNo"), detail.required("mrNo"));
    assertEquals(json.valueToTree(body.get("stages")), detail.required("stages"));
    assertEquals(
        1,
        db.queryForObject(
            "select count(*) from material_requests where quotation_id=?", Integer.class, id));
    assertEquals(
        2,
        db.queryForObject(
            "select count(*) from work_stages where mr_id=?",
            Integer.class,
            won.get("mrId").asLong()));
    assertEquals(
        1,
        db.queryForObject(
            "select count(*) from audit_logs where entity='quotations' and entity_id=? and"
                + " action='WIN'",
            Integer.class,
            id));
    long mrId = won.get("mrId").asLong();
    login("sup_hk");
    long workOrder = db.queryForObject(
        "select id from work_orders where quotation_id=? and contract_id=? and mr_id=?"
            + " and status='SCHEDULED' and region_code='HK' and order_type='P_NORMAL'",
        Long.class, id, contract, mrId);
    assertTrue(data(get(API + "/work-orders").session(session)).findValuesAsText("id")
        .contains(String.valueOf(workOrder)));
    assertEquals(
        1,
        db.queryForObject(
            "select count(*) from work_orders where id=? and mr_id=?",
            Integer.class,
            workOrder,
            mrId));
    login("finance1");
    var pending = data(get(API + "/finance/pending").session(session));
    assertTrue(
        java.util.stream.StreamSupport.stream(pending.spliterator(), false)
            .anyMatch(row -> row.path("quotationId").asLong() == id));
    login("quoter1");
    long lost = data(write("/quotations", Map.of("contractId", contract))).get("id").asLong();
    data(write("/quotations/" + lost + "/claim", Map.of()));
    assertEquals(
        "LOST_CLOSED",
        data(write("/quotations/" + lost + "/reject", Map.of("reason", "预算")))
            .get("status")
            .asText());
    assertEquals(
        0,
        db.queryForObject(
            "select count(*) from material_requests where quotation_id=?", Integer.class, lost));
  }

  @Test
  void concurrentClaim() throws Exception {
    // [F05] 抢单需两个独立已提交事务，仅清理本例创建的测试数据。
    String tag = java.util.UUID.randomUUID().toString();
    db.update("insert into customers(name) values(?)", tag);
    db.update(
        "insert into contracts(customer_id,contract_no) select id,? from customers where name=?",
        tag,
        tag);
    db.update(
        "insert into quotations(quote_no,contract_id,source_type) select ?,id,'DIRECT' from"
            + " contracts where contract_no=?",
        tag,
        tag);
    long id = db.queryForObject("select id from quotations where quote_no=?", Long.class, tag);
    try (var executor = java.util.concurrent.Executors.newVirtualThreadPerTaskExecutor()) {
      login("quoter1");
      var one = write("/quotations/" + id + "/claim", Map.of());
      login("quoter2");
      var two = write("/quotations/" + id + "/claim", Map.of());
      var gate = new java.util.concurrent.CyclicBarrier(2);
      var x =
          executor.submit(
              () -> {
                gate.await();
                return mvc.perform(one).andReturn().getResponse();
              });
      var y =
          executor.submit(
              () -> {
                gate.await();
                return mvc.perform(two).andReturn().getResponse();
              });
      assertEquals(
          java.util.Set.of(200, 409), java.util.Set.of(x.get().getStatus(), y.get().getStatus()));
      assertTrue(
          (x.get().getStatus() == 409 ? x : y)
              .get()
              .getContentAsString()
              .contains("QUOTE_ALREADY_CLAIMED"));
    } finally {
      db.update("delete from audit_logs where entity='quotations' and entity_id=?", id);
      db.update("delete from quotations where id=?", id);
      db.update("delete from contracts where contract_no=?", tag);
      db.update("delete from customers where name=?", tag);
    }
  }

  @Test
  void serviceOnly() throws Exception {
    login("cs");
    long c = create("/customers", Map.of("name", "PR24客户"));
    long k = create("/contracts", Map.of("customer_id", c, "contract_no", "P24-" + c));
    login("quoter1");
    long id =
        data(write("/quotations", Map.of("contractId", k, "title", "PR24服务"))).get("id").asLong();
    String p = "/quotations/" + id;
    assertEquals(
        "PR24客户",
        data(get(API + "/quotations?q=PR24客户").session(session))
            .get(0)
            .path("customerName")
            .asText());
    assertEquals(
        "月结",
        data(put(API + p)
                .session(session)
                .header("X-EC-Request", "1")
                .contentType("application/json")
                .content("{\"paymentTerms\":\"月结\"}"))
            .path("paymentTerms")
            .asText());
    data(write(p + "/claim", Map.of()));
    long version =
        data(write(
                p + "/versions",
                Map.of(
                    "items",
                    java.util.List.of(
                        Map.of(
                            "itemName", "工时", "itemType", "SERVICE", "qty", 1, "unitPrice", 55)))))
            .get("id")
            .asLong();
    data(write(p + "/accept", Map.of("versionId", version)));
    long file = upload("win.pdf");
    assertTrue(
        data(write(
                p + "/win",
                Map.of("versionId", version, "confirmFileIds", java.util.List.of(file))))
            .path("mrId")
            .isNull());
    var detail = data(get(API + p).session(session));
    assertEquals("WON", detail.path("status").asText());
    assertEquals(1, db.queryForObject("select count(*) from work_orders where quotation_id=? and mr_id is null", Integer.class, id));
    db.update("update work_orders set status='COMPLETED' where quotation_id=?", id);
    login("finance1");
    var pending = data(get(API + "/finance/pending").session(session));
    assertEquals(1, java.util.stream.StreamSupport.stream(pending.spliterator(), false)
        .filter(x -> x.path("contractId").asLong() == k).count());
    assertEquals(file, detail.at("/versions/0/attachments/0/id").asLong());
    assertEquals(
        0,
        db.queryForObject(
            "select count(*) from material_requests where quotation_id=?", Integer.class, id));
  }
}
