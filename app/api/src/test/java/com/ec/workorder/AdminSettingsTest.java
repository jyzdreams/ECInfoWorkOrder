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
class AdminSettingsTest {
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

  MockHttpServletRequestBuilder grants(String role, String... permissions) throws Exception {
    return put(API + "/admin/roles/" + role)
        .session(session)
        .header("X-EC-Request", "1")
        .contentType("application/json")
        .content(json.writeValueAsBytes(Map.of("permissions", permissions)));
  }

  @Test
  @org.springframework.transaction.annotation.Transactional
  void settings() throws Exception {
    var dict =
        Map.of(
            "category",
            "SYSTEM",
            "itemCode",
            "TEST18",
            "nameCn",
            "测试",
            "nameHk",
            "測試",
            "enabled",
            true);
    login("cs");
    mvc.perform(write("/admin/dicts", dict)).andExpect(status().isForbidden());
    login("admin1");
    long id = create("/admin/dicts", dict);
    mvc.perform(write("/admin/dicts", dict)).andExpect(status().isConflict());
    var edit = new java.util.HashMap<String, Object>(dict);
    edit.put("id", id);
    edit.put("enabled", false);
    edit.put("nameCn", "修改");
    create("/admin/dicts", edit);
    assertTrue(data(get(API + "/admin").session(session)).toString().contains("修改"));
    mvc.perform(grants("ADMIN", "audit.read")).andExpect(status().isConflict());
    mvc.perform(grants("CS", "admin.manage")).andExpect(status().isConflict());
    mvc.perform(grants("CS", "contracts.read")).andExpect(status().isOk());
    assertEquals(
        1,
        lookup(
            "select count(*) from audit_logs where action='PERMISSIONS' and entity_id=(select id"
                + " from roles where code='CS') and ?>0",
            id));
    var user =
        new java.util.HashMap<String, Object>(
            Map.of(
                "login",
                "pr18",
                "displayName",
                "新用户",
                "role",
                "CS",
                "password",
                password,
                "enabled",
                true));
    long uid = create("/admin/users", user);
    assertFalse(
        db.queryForObject("select password_hash from users where id=?", String.class, uid)
            .equals(password));
    login("pr18");
    var old = session;
    mvc.perform(get(API + "/calls").session(old)).andExpect(status().isForbidden());
    login("admin1");
    user.put("id", uid);
    String changed = "Reset-" + java.util.UUID.randomUUID();
    user.put("password", changed);
    user.put("displayName", "更新用户");
    create("/admin/users", user);
    mvc.perform(write("/auth/login", Map.of("login", "pr18", "password", password)))
        .andExpect(status().isUnauthorized());
    var oldLogin =
        write("/auth/login", Map.of("login", "pr18", "password", changed))
            .session(new MockHttpSession());
    var current =
        (MockHttpSession)
            mvc.perform(oldLogin).andExpect(status().isOk()).andReturn().getRequest().getSession();
    user.remove("password");
    user.put("enabled", false);
    create("/admin/users", user);
    mvc.perform(get(API + "/customers").session(current)).andExpect(status().isForbidden());
    mvc.perform(get(API + "/customers").session(old)).andExpect(status().isForbidden());
    mvc.perform(write("/auth/login", Map.of("login", "pr18", "password", password)))
        .andExpect(status().isUnauthorized());
    mvc.perform(write("/auth/login", Map.of("login", "pr18", "password", changed)))
        .andExpect(status().isUnauthorized());
    assertEquals(
        0,
        lookup(
            "select count(*) from audit_logs where entity='users' and entity_id=? and"
                + " cast(after_data as char) like '%password%'",
            uid));
  }

  @Test
  @org.springframework.transaction.annotation.Transactional
  void imports() throws Exception {
    login("admin1");
    String path = "/admin/import";
    var batch = new java.util.HashMap<String, Object>();
    batch.put("type", "customers");
    batch.put("header", java.util.List.of("错表头"));
    batch.put(
        "rows",
        java.util.List.of(java.util.List.of("公司", "张", "0023", "港岛", "PR18-A", "", "001234")));
    mvc.perform(write(path + "?confirm=true", batch)).andExpect(status().isBadRequest());
    batch.put("header", java.util.List.of("客户名称", "联系人", "电话", "地址", "合同号", "政府号", "历史纸单号"));
    assertEquals("", data(write(path, batch)).at("/0/error").asText());
    assertEquals(
        0,
        db.queryForObject(
            "select count(*) from contracts where contract_no='PR18-A'", Integer.class));
    data(write(path + "?confirm=true", batch));
    assertEquals(
        "001234",
        db.queryForObject(
            "select legacy_no from contracts where contract_no='PR18-A'", String.class));
    mvc.perform(write(path + "?confirm=true", batch)).andExpect(status().isConflict());
    batch.put("type", "stock");
    batch.put("header", java.util.List.of("库位", "SKU", "品名", "数量", "安全库存", "供应商", "单价"));
    batch.put(
        "rows",
        java.util.List.of(java.util.List.of("A1", "PR18-L", "锁", "3", "1", "五金店", "13.50")));
    data(write(path + "?confirm=true", batch));
    assertEquals(
        1,
        db.queryForObject(
            "select count(*) from supplier_prices where sku_code='PR18-L'", Integer.class));
  }

  @Test
  @org.springframework.transaction.annotation.Transactional
  void prototypeSettings() throws Exception {
    login("admin1");
    var admin = data(get(API + "/admin").session(session));
    assertEquals(11, admin.required("roles").size());
    for (String role : new String[] {"CR", "BOSS", "PUR"}) {
      var permissions =
          db.queryForList(
              "select permission from role_permissions p join roles r on p.role_id=r.id where"
                  + " r.code=?",
              String.class,
              role);
      assertTrue(permissions.containsAll(java.util.List.of("warehouse.read", "reports.read")));
      assertEquals(role.equals("BOSS"), permissions.contains("changes.review"));
      assertEquals(!role.equals("PUR"), permissions.contains("calls.read"));
      assertTrue(
          permissions.stream().noneMatch(x -> x.endsWith(".write") || x.equals("admin.manage")));
    }
    var dict = data(get(API + "/dicts/active").session(session));
    assertEquals(28, dict.required("REGION").size());
    assertEquals(4, dict.required("CALL_TYPE").size());
    for (String k :
        "CALL_CODE QUOTE_CATEGORY TENDER_SOURCE TENDER_STATUS REPLY_METHOD STATUS_DESC NOTIFY_RULE"
            .split(" ")) assertFalse(dict.required(k).isEmpty());
    long id =
        create(
            "/admin/users",
            Map.of(
                "login",
                "former28",
                "password",
                password,
                "displayName",
                "Former",
                "employeeNo",
                "E28",
                "role",
                "CR",
                "employmentStatus",
                "RESIGNED",
                "enabled",
                true));
    assertEquals(
        "E28",
        db.queryForObject(
            "select employee_no from users where id=? and not enabled", String.class, id));
    assertEquals(
        0,
        data(get(API + "/admin/users/" + id + "/stats").session(session))
            .required("completed")
            .asInt());
    mvc.perform(write("/auth/login", Map.of("login", "former28", "password", password)))
        .andExpect(status().isUnauthorized());
    for (String role : new String[] {"cr1", "pur1", "boss1"}) {
      login(role);
      var dash = data(get(API + "/dashboard").session(session));
      assertTrue(dash.required("counts").has("warehouse"));
      assertEquals(!role.equals("pur1"), dash.required("counts").has("calls"));
      for (var e : dash.required("activity")) {
        assertTrue(e.has("action"));
        assertFalse(e.has("label"));
      }
    }
  }

  long contract29() throws Exception {
    login("admin1");
    long c = create("/customers", Map.of("name", "PR29", "phone", "12345678", "contact", "Lee"));
    return create("/contracts", Map.of("customer_id", c, "contract_no", "PR29-" + c));
  }

  @Test
  @org.springframework.transaction.annotation.Transactional
  void followUp() throws Exception {
    long k = contract29();
    data(write("/calls/codes", Map.of("itemCode", "CALL-029", "name", "測試")));
    for (String p : new String[] {"NORMAL", "URGENT", "VERY_URGENT"}) {
      long id =
          create(
              "/calls",
              Map.of(
                  "contractId",
                  k,
                  "description",
                  "test",
                  "priority",
                  p,
                  "callCode",
                  "CALL-029",
                  "route",
                  Map.of("routeType", "CLOSED_ON_SPOT", "closeResult", "ok")));
      data(write("/calls/" + id + "/notes", Map.of("note", "follow")));
      var call = data(get(API + "/calls/" + id).session(session));
      assertEquals(p, call.path("priority").asText());
      assertTrue(call.path("history").toString().contains("follow"));
      assertEquals("CLOSED_ON_SPOT", call.path("status").asText());
    }
  }

  @Test
  @org.springframework.transaction.annotation.Transactional
  void tenderSchedule() throws Exception {
    long k = contract29();
    long customer =
        db.queryForObject("select customer_id from contracts where id=?", Long.class, k);
    var form =
        Map.of(
            "customerId",
            customer,
            "contractId",
            k,
            "title",
            "test",
            "deadlineAt",
            "2028-04-05T17:00:00",
            "regionCode",
            "HK",
            "tenderCategory",
            "MP",
            "bidDate",
            "2028-03-01");
    String path = "/tenders/" + data(write("/tenders", form)).required("id").asLong();
    var tech =
        data(get(API + path + "/technicians").session(session)).get(0).required("id").asLong();
    data(
        write(
            path + "/schedule",
            Map.of(
                "firstDate",
                "2028-03-01",
                "endDate",
                "2028-03-31",
                "frequency",
                "WEEKLY",
                "technicianId",
                tech)));
    assertEquals(1, data(get(API + path + "/schedule").session(session)).size());
    data(write(path + "/submit", Map.of("replyDate", "2028-03-01")));
    assertEquals(
        "MP",
        data(write(path + "/decide", Map.of("status", "WON"))).required("winCategory").asText());
  }

  @Test
  void extractTender() throws Exception {
    login("admin1");
    try (var doc = new org.apache.pdfbox.pdmodel.PDDocument();
        var bytes = new java.io.ByteArrayOutputStream()) {
      var page = new org.apache.pdfbox.pdmodel.PDPage();
      doc.addPage(page);
      try (var stream = new org.apache.pdfbox.pdmodel.PDPageContentStream(doc, page)) {
        stream.beginText();
        stream.setFont(
            new org.apache.pdfbox.pdmodel.font.PDType1Font(
                org.apache.pdfbox.pdmodel.font.Standard14Fonts.FontName.HELVETICA),
            12);
        stream.newLineAtOffset(20, 700);
        stream.showText("HKD 12,345.67  Deadline: 2028-03-12  M+P");
        stream.endText();
      }
      doc.save(bytes);
      var fields =
          data(
              multipart(API + "/ocr/tender")
                  .file(
                      new org.springframework.mock.web.MockMultipartFile(
                          "file", "Tower.pdf", "application/pdf", bytes.toByteArray()))
                  .session(session)
                  .header("X-EC-Request", "1"));
      assertEquals("12345.67", fields.path("tenderAmount").asText());
      assertEquals("2028-03-12", fields.path("deadlineAt").asText());
      assertEquals("MP", fields.path("tenderCategory").asText());
    }
  }

  @Test
  @org.springframework.transaction.annotation.Transactional
  void directQuote() throws Exception {
    long k = contract29();
    login("quoter1");
    for (boolean invite : new boolean[] {true, false}) {
      var body =
          Map.of(
              "quote",
              Map.of("contractId", k, "title", "Q29", "category", "P"),
              "version",
              Map.of(
                  "items",
                  java.util.List.of(
                      Map.of(
                          "itemName",
                          "Panel",
                          "qty",
                          2,
                          "unitPrice",
                          40,
                          "discountPercent",
                          12.5,
                          "location",
                          "G/F"))),
              "quoteDate",
              "2028-01-01",
              "replyDue",
              "2028-02-01",
              "inviteTender",
              invite,
              "generateTender",
              invite);
      var row = data(write("/quotations/complete", body));
      assertEquals("IN_PROGRESS", row.path("status").asText());
      String path = "/quotations/" + row.required("id").asLong();
      var version = data(get(API + path).session(session)).required("versions").get(0);
      assertEquals(70, version.path("totalAmount").asInt());
      long id = version.required("id").asLong();
      data(write(path + "/send", Map.of("channel", "PDF", "recipient", "Lee", "versionId", id)));
      assertEquals(1, data(get(API + path + "/send").session(session)).size());
      var confirm =
          Map.of("versionId", id, "customerAcceptedAt", "2028-01-05", "acceptanceNote", "PO");
      if (invite) {
        assertTrue(row.path("projectJobNo").asText().startsWith("PJ"));
        mvc.perform(write(path + "/confirm", confirm)).andExpect(status().isConflict());
      } else {
        data(write(path + "/confirm", confirm));
        assertEquals("WON", data(get(API + path).session(session)).required("status").asText());
      }
    }
  }

  @Test
  void importBusiness() throws Exception {
    login("admin1");
    assertEquals(28, data(get(API + "/reports/insights").session(session)).get("areas").size());
    String path = "/admin/import?confirm=true";
    var customer =
        Map.of(
            "type",
            "customer",
            "header",
            java.util.List.of(
                "客戶編號",
                "中文名稱",
                "英文名稱",
                "類型(政府/私人)",
                "等級(普通/VIP/重要)",
                "聯繫人",
                "電話",
                "郵箱",
                "區域",
                "地址",
                "Peachtree ID"),
            "rows",
            java.util.List.of(
                java.util.List.of(
                    "CUST-32",
                    "測試大廈",
                    "Test",
                    "私人",
                    "普通",
                    "林",
                    "0123",
                    "x@example.com",
                    "7A區",
                    "中環",
                    "PT-32")));
    assertEquals("", data(write(path, customer)).at("/0/error").asText());
    db.update(
        "insert into contracts(customer_id,contract_no) select id,'IMPORT-32' from customers where"
            + " import_code='CUST-32'");
    var workorder =
        Map.of(
            "type",
            "workorder",
            "header",
            java.util.List.of(
                "工單編號", "客戶編號", "工單類型", "區域", "地址", "負責人", "創建日期", "預約日期", "描述", "狀態"),
            "rows",
            java.util.List.of(
                java.util.List.of(
                    "WO-32",
                    "CUST-32",
                    "保養",
                    "7A區",
                    "中環",
                    "主管",
                    "2027-01-01",
                    "2027-01-15",
                    "檢查",
                    "待處理")));
    assertEquals("", data(write(path, workorder)).at("/0/error").asText());
    var quotation =
        Map.of(
            "type",
            "quotation",
            "header",
            java.util.List.of(
                "報價單號", "客戶編號", "客戶名稱", "報價金額", "類別(M/P/M+P)", "創建日期", "截止日期", "來源", "負責人", "狀態"),
            "rows",
            java.util.List.of(
                java.util.List.of(
                    "QT-32",
                    "CUST-32",
                    "測試大廈",
                    "300",
                    "P",
                    "2027-01-01",
                    "2027-01-15",
                    "電話",
                    "負責人",
                    "待報價")));
    assertEquals("", data(write(path, quotation)).at("/0/error").asText());
    var invoice =
        Map.of(
            "type",
            "invoice",
            "header",
            java.util.List.of("發票編號", "報價單號", "客戶名稱", "金額", "開票日期", "到期日", "狀態"),
            "rows",
            java.util.List.of(
                java.util.List.of(
                    "I-32", "QT-32", "測試大廈", "300", "2027-01-01", "2027-01-15", "已開具")));
    mvc.perform(write(path, invoice)).andExpect(status().isForbidden());
    login("finance1");
    assertEquals("", data(write(path, invoice)).at("/0/error").asText());
    var payment =
        Map.of(
            "type",
            "payment",
            "header",
            java.util.List.of("收據編號", "發票編號", "客戶名稱", "金額", "收款日期", "收款方式", "備註"),
            "rows",
            java.util.List.of(
                java.util.List.of("REF-32", "I-32", "測試大廈", "300", "2027-01-01", "信用卡", "已確認")));
    assertEquals("", data(write(path, payment)).at("/0/error").asText());
    assertTrue(
        db.queryForObject(
                "select receipt_no from receipt_numbers n join payments p on p.id=n.payment_id"
                    + " where p.reference_no='REF-32'",
                String.class)
            .matches("EC202701[0-9]{4}"));
    assertEquals(
        1,
        db.queryForObject(
            "select count(*) from payment_allocations a join invoices i on i.id=a.invoice_id where"
                + " invoice_no='I-32'",
            Integer.class));
  }
}
