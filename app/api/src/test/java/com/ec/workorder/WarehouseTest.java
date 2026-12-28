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
class WarehouseTest {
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

  @Test
  void reserveSplitAndReceive() throws Exception {
    login("warehouse1");
    String number = "MR-" + java.util.UUID.randomUUID();
    db.update(
        "INSERT INTO material_requests(mr_no,created_by) SELECT ?,id FROM users WHERE"
            + " login='warehouse1'",
        number);
    long id =
        db.queryForObject("SELECT id FROM material_requests WHERE mr_no=?", Long.class, number);
    assertEquals(
        id,
        data(get(API + "/mrs").param("q", number).param("status", "PENDING_CHECK").session(session))
            .get(0)
            .required("id")
            .asLong());
    assertTrue(data(get(API + "/mrs").param("q", "%").session(session)).isEmpty());
    db.update("INSERT INTO work_stages(mr_id,seq,name) VALUES(?,1,'安装')", id);
    long stage = db.queryForObject("SELECT id FROM work_stages WHERE mr_id=?", Long.class, id);
    String path = "/mrs/" + id;
    String sku = "SKU-" + id;
    long b =
        create(
            "/stock",
            Map.of("warehouseCode", "HK", "skuCode", sku, "itemName", "管", "onHandQty", 2));
    long l =
        create(
            path + "/lines",
            Map.of("stageId", stage, "skuCode", sku, "itemName", "管", "requiredQty", 10));
    long other =
        create(
            path + "/lines",
            Map.of("stageId", stage, "skuCode", "B", "itemName", "接头", "requiredQty", 2));
    var reserve =
        Map.of("items", java.util.List.of(Map.of("balanceId", b, "mrLineId", l, "qty", 2)));
    assertEquals(1, data(write(path + "/reserve", reserve)).path("reservations").size());
    mvc.perform(write(path + "/reserve", reserve))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("STOCK_INSUFFICIENT"));
    var first =
        Map.of(
            "supplierName",
            "甲",
            "lines",
            java.util.List.of(
                Map.of("mrLineId", l, "orderedQty", 3),
                Map.of("mrLineId", other, "orderedQty", 2)));
    long p = data(write(path + "/pos", first).header("X-Idempotency-Key", "po-" + id)).asLong();
    assertEquals(
        p, data(write(path + "/pos", first).header("X-Idempotency-Key", "po-" + id)).asLong());
    long second =
        create(
            path + "/pos",
            Map.of(
                "supplierName",
                "乙",
                "lines",
                java.util.List.of(Map.of("mrLineId", l, "orderedQty", 5))));
    mvc.perform(write(path + "/pos", first))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("DEMAND_OVERFLOW"));
    assertEquals(
        0,
        data(get(API + "/stock").session(session))
            .get(0)
            .required("availableQty")
            .decimalValue()
            .signum());
    assertTrue(
        data(get(API + "/stock").param("before", String.valueOf(b)).session(session)).isEmpty());
    var pos = data(get(API + path).session(session)).required("pos");
    assertEquals(2, pos.size());
    var partial = receive(p, pos.get(0).path("lines").get(0).required("id").asLong(), 3);
    assertEquals("PARTIAL_LOCKED", partial.required("status").asText());
    assertEquals("3/5", partial.required("progress").asText());
    long line = pos.get(1).path("lines").get(0).required("id").asLong();
    assertEquals("COMPLETED", receive(second, line, 5).required("status").asText());
    mvc.perform(write("/pos/" + second + "/receipts", arrival(line, 1)))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("RECEIPT_OVERFLOW"));
    var detail = data(get(API + path).session(session));
    assertEquals("PREPARING", detail.required("status").asText());
    assertTrue(detail.required("releases").isEmpty());
    assertTrue(detail.path("pos").get(0).required("locked").asBoolean());
    assertEquals(
        2,
        db.queryForObject(
            "SELECT count(*) FROM audit_logs WHERE entity='purchase_orders' AND entity_id=? AND"
                + " action IN ('CREATE_PO','RECEIVE')",
            Integer.class,
            second));
    login("quoter1");
    data(get(API + "/stock").session(session));
    mvc.perform(write(path + "/reserve", reserve)).andExpect(status().isForbidden());
  }

  Object arrival(long line, int qty) {
    return Map.of("lines", java.util.List.of(Map.of("poLineId", line, "receivedQty", qty)));
  }

  com.fasterxml.jackson.databind.JsonNode receive(long po, long line, int qty) throws Exception {
    return data(write("/pos/" + po + "/receipts", arrival(line, qty)));
  }

  @Test
  @org.springframework.transaction.annotation.Transactional
  void warehouseLedger() throws Exception {
    login("cs");
    long customer = create("/customers", Map.of("name", "PR25客户"));
    long k = create("/contracts", Map.of("customer_id", customer, "contract_no", "PR25-C"));
    login("warehouse1");
    String sku = "PR25-SKU";
    long b =
        create(
            "/stock",
            Map.of(
                "warehouseCode",
                "A",
                "skuCode",
                sku,
                "itemName",
                "甲",
                "onHandQty",
                0,
                "method",
                "COUNT"));
    mvc.perform(
            put(API + "/stock/" + b)
                .session(session)
                .header("X-EC-Request", "1")
                .contentType("application/json")
                .content("{\"itemName\":\"乙\",\"salesPrice\":35,\"origin\":\"HK\"}"))
        .andExpect(status().isOk());
    assertEquals(
        0,
        db.queryForObject(
            "select count(*) from stock_movements where sku_code=?", Integer.class, sku));
    assertEquals(
        35,
        db.queryForObject("select sales_price from stock_balances where id=?", Integer.class, b));
    mvc.perform(write("/stock/prices", Map.of("name", "A25", "skuCode", sku, "unitPrice", 4)))
        .andExpect(status().isOk());
    long price =
        db.queryForObject("select id from supplier_prices where sku_code=?", Long.class, sku);
    mvc.perform(
            put(API + "/stock/prices/" + price)
                .session(session)
                .header("X-EC-Request", "1")
                .contentType("application/json")
                .content(
                    json.writeValueAsBytes(Map.of("name", "B25", "skuCode", sku, "unitPrice", 7))))
        .andExpect(status().isOk());
    assertEquals(
        7,
        db.queryForObject(
            "select unit_price from supplier_prices where id=?", Integer.class, price));
    var item = Map.of("stage", 1, "itemName", "乙", "qty", 2, "skuCode", sku);
    long mr =
        create(
            "/mrs",
            Map.of(
                "contractId",
                k,
                "type",
                "P",
                "stages",
                java.util.List.of("安装"),
                "items",
                java.util.List.of(item, item)));
    String path = "/mrs/" + mr;
    var lines = data(get(API + path).session(session)).get("mrLines");
    assertEquals(sku, lines.get(0).path("skuCode").asText());
    var order = new java.util.ArrayList<Object>();
    for (var l : lines) order.add(Map.of("mrLineId", l.get("id"), "orderedQty", 2, "unitPrice", 8));
    long po = create(path + "/pos", Map.of("supplierName", "B25", "lines", order));
    var arrival =
        db.queryForList("select id from po_lines where po_id=?", Long.class, po).stream()
            .map(i -> Map.of("poLineId", i, "receivedQty", 2))
            .toList();
    data(
        write(
            "/pos/" + po + "/receipts",
            Map.of("lines", arrival, "grn", "GRN-25", "remark", "无破损")));
    mvc.perform(delete(API + "/stock/prices/" + price).session(session).header("X-EC-Request", "1"))
        .andExpect(status().isOk());
    var row =
        data(get(API + "/warehouse/pos")
                .param("supplier", "B25")
                .param("status", "COMPLETED")
                .session(session))
            .get(0);
    assertEquals(32, row.get("totalAmount").asInt());
    assertEquals(2, row.get("receipts").size());
    assertEquals("无破损", row.at("/receipts/0/remark").asText());
    assertEquals(
        mr,
        data(get(API + "/mrs").param("q", "PR25客户").session(session)).get(0).path("id").asLong());
    assertEquals(
        0,
        db.queryForObject("select count(*) from supplier_prices where id=?", Integer.class, price));
  }
}
