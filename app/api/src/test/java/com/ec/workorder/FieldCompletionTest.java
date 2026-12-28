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
class FieldCompletionTest {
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
  void completion() throws Exception {
    login("cs");
    long customer = create("/customers", Map.of("name", "现场客户", "phone", "12345678"));
    long contract = create("/contracts", Map.of("customer_id", customer, "contract_no", "PR07"));
    long supervisor = db.queryForObject("select id from users where login='sup_hk'", Long.class);
    long tech = db.queryForObject("select id from users where login='tech1'", Long.class);
    long call = create("/calls", Map.of("contractId", contract, "description", "检修"));
    data(
        write(
            "/calls/" + call + "/route",
            Map.of("routeType", "DISPATCH", "supervisorId", supervisor)));
    login("sup_hk");
    long inspection = create("/work-orders", Map.of("callId", call));
    long independent =
        data(write(
                    "/work-orders/direct",
                    Map.of(
                        "contractId",
                        contract,
                        "region",
                        "HK",
                        "priority",
                        "URGENT",
                        "problem",
                        "緊急測試"))
                .header("X-Idempotency-Key", "mobile-direct"))
            .asLong();
    login("tech1");
    data(write("/mobile/claims/" + independent, Map.of()));
    login("sup_hk");
    long claim = lookup("select id from mobile_order_claims where order_id=?", independent);
    data(
        write(
            "/mobile/claims/" + claim + "/review",
            Map.of("approve", true, "startAt", "2027-02-04T10:00", "endAt", "2027-02-04T11:00")));
    assertEquals(1, lookup("select count(*) from dispatches where order_id=?", independent));
    long visit =
        create(
            "/work-orders/" + inspection + "/dispatches",
            Map.of(
                "technicianId", tech, "startAt", "2026-12-26T07:00", "endAt", "2026-12-26T08:00"));
    login("tech1");
    String mobile = "/mobile/tasks/" + visit;
    error(mobile + "/arrive", Map.of(), 409, "CONFIRM_FIRST");
    data(write(mobile + "/confirm", Map.of()));
    data(write(mobile + "/arrive", Map.of()));
    assertTrue(
        data(get(API + "/mobile/desk").session(session)).at("/times/0/arrivedAt").isTextual());
    var scan =
        new org.springframework.mock.web.MockMultipartFile(
            "file", "SR-1234_CCTV.jpg", "image/jpeg", new byte[] {1, 2});
    assertEquals(
        "SR-1234",
        data(multipart(API + "/mobile/ocr").file(scan).session(session).header("X-EC-Request", "1"))
            .path("paperNo")
            .asText());
    try (var document = new org.apache.pdfbox.pdmodel.PDDocument();
        var bytes = new java.io.ByteArrayOutputStream()) {
      var page = new org.apache.pdfbox.pdmodel.PDPage();
      document.addPage(page);
      try (var stream = new org.apache.pdfbox.pdmodel.PDPageContentStream(document, page)) {
        stream.beginText();
        stream.setFont(
            new org.apache.pdfbox.pdmodel.font.PDType1Font(
                org.apache.pdfbox.pdmodel.font.Standard14Fonts.FontName.HELVETICA),
            12);
        stream.newLineAtOffset(50, 500);
        stream.showText("SR-7689 2026-12-28 CCTV Work: repaired reader");
        stream.endText();
      }
      document.save(bytes);
      var textPdf =
          new org.springframework.mock.web.MockMultipartFile(
              "file", "paper.pdf", "application/pdf", bytes.toByteArray());
      var extracted =
          data(
              multipart(API + "/mobile/ocr")
                  .file(textPdf)
                  .session(session)
                  .header("X-EC-Request", "1"));
      assertEquals("SR-7689", extracted.path("paperNo").asText());
      assertEquals("2026-12-28", extracted.path("day").asText());
      assertEquals("CCTV", extracted.at("/systems/0").asText());
      assertEquals("repaired reader", extracted.path("work").asText().trim());
    }
    long unsignedId =
        create(
            "/dispatches/" + visit + "/sr",
            Map.of("content", "已检修", "missingSignature", true, "missingReason", "现场无人"));
    assertEquals(
        1,
        lookup("select count(*) from work_orders where status='COMPLETED' and id=?", inspection));
    data(write("/mobile/reports/service_reports/" + unsignedId, Map.of("work", "已复核")));
    assertEquals(
        "已复核", data(get(API + "/mobile/desk").session(session)).at("/documents/0/work").asText());
    login("cr1");
    assertEquals("CR", data(get(API + "/mobile/desk").session(session)).path("role").asText());
    login("sup_hk");
    assertEquals("TL", data(get(API + "/mobile/desk").session(session)).path("role").asText());
    assertTrue(
        data(get(API + "/field-reports?unsignedSr=true").session(session))
            .toString()
            .contains("现场无人"));
    String logs = "/field-reports/service_reports/" + unsignedId + "/logs";
    assertEquals(
        "EMAIL",
        data(write(logs, Map.of("channel", "EMAIL", "recipient", "qa@example.org")))
            .get(0)
            .get("channel")
            .asText());
    assertEquals(1, data(get(API + logs).session(session)).size());
    login("tech1");
    mvc.perform(get(API + logs).session(session)).andExpect(status().isForbidden());
    var pdf =
        new org.springframework.mock.web.MockMultipartFile(
            "file", "signed.pdf", "application/pdf", "%PDF-1.4 test".getBytes());
    long file =
        data(multipart(API + "/files/upload")
                .file(pdf)
                .session(session)
                .header("X-EC-Request", "1"))
            .get("id")
            .asLong();
    String supplement = "/field-reports/SR/" + unsignedId + "/supplement";
    login("tech2");
    mvc.perform(write(supplement, Map.of("fileId", file))).andExpect(status().isForbidden());
    login("tech1");
    mvc.perform(write(supplement, Map.of("fileId", file))).andExpect(status().isOk());
    assertEquals(0, lookup("select missing_signature from service_reports where id=?", unsignedId));
    assertEquals(
        1, lookup("select count(*) from file_links where category='ORIGINAL' and file_id=?", file));
    assertEquals(
        1,
        lookup(
            "select count(*) from audit_logs where action='SUPPLEMENT_SIGNATURE' and entity_id=?",
            unsignedId));
    login("sup_hk");
    db.update(
        "insert into quotations(quote_no,contract_id,source_type,status)"
            + " values('Q-PR07',?,'DIRECT','WON')",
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
            + " values('MR-PR07',?,?,?)",
        q,
        v,
        supervisor);
    long mr = lookup("select id from material_requests where quotation_id=?", q);
    db.update("insert into work_stages(mr_id,seq,name) values(?,1,'安装')", mr);
    db.update("insert into work_stages(mr_id,seq,name) values(?,2,'测试')", mr);
    long order = create("/work-orders", Map.of("mrId", mr));
    String base = "/work-orders/" + order;
    String paper = base + "/completion-paper";
    var missing = Map.of("content", "完成", "missingSignature", true, "missingReason", " 客户离场 ");
    for (long stage :
        db.queryForList("select id from work_stages where mr_id=? order by seq", Long.class, mr)) {
      login("sup_hk");
      batches.release(stage);
      long dispatch =
          create(
              base + "/dispatches",
              Map.of(
                  "stageId",
                  stage,
                  "technicianId",
                  tech,
                  "startAt",
                  "2026-12-26T09:00",
                  "endAt",
                  "2026-12-26T10:00"));
      String path = "/dispatches/" + dispatch;
      login("tech1");
      data(write(path + "/start", Map.of()));
      error(paper, missing, 409, "STAGES_OPEN");
      long sign = image();
      error(
          path + "/sr",
          Map.of("content", "测试", "signatureFileId", sign, "missingSignature", true),
          400,
          "SIGN_REQUIRED");
      var signed =
          Map.of(
              "content",
              "施工记录",
              "photoFileIds",
              java.util.List.of(image(), image()),
              "signatureFileId",
              sign,
              "needQuote",
              true,
              "quoteItems",
              java.util.List.of(
                  Map.of("name", "阀", "model", "A", "location", "门口"), Map.of("name", "泵")));
      long sr = create(path + "/sr", signed);
      assertEquals(
          1,
          lookup(
              "select count(*) from quotations where source_type='SR' and owner_id is null and"
                  + " status='OPEN_POOL' and source_sr_id=?",
              sr));
      error(path + "/sr", signed, 409, "SR_EXISTS");
      login("tech2");
      mvc.perform(get(API + "/files/" + sign).session(session)).andExpect(status().isNotFound());
      mvc.perform(get(API + base + "/summary").session(session)).andExpect(status().isForbidden());
      login("sup_hk");
      mvc.perform(get(API + "/files/" + sign).session(session)).andExpect(status().isOk());
    }
    login("tech1");
    error(paper, Map.of("content", "完成"), 400, "SIGN_REQUIRED");
    error(
        paper,
        Map.of("content", "完成", "missingSignature", true, "missingReason", " 　"),
        400,
        "REASON_REQUIRED");
    var withPhotos = new java.util.HashMap<String, Object>(missing);
    withPhotos.put("photoFileIds", java.util.List.of(image(), image()));
    long cp = create(paper, withPhotos);
    error(paper, missing, 409, "CP_EXISTS");
    String travel = base + "/travel-expenses";
    error(travel, Map.of("transportMode", "TAXI", "amount", 20), 400, "RECEIPT_REQUIRED");
    var taxi = Map.of("transportMode", "TAXI", "amount", 20, "receiptFileId", image());
    long first = data(write(travel, taxi).header("X-Idempotency-Key", "taxi")).asLong();
    assertEquals(first, data(write(travel, taxi).header("X-Idempotency-Key", "taxi")).asLong());
    var revision = Map.of("transportMode", "BUS", "amount", 10, "prevId", first);
    create(travel, revision);
    error(travel, revision, 409, "INVALID_REVISION");
    login("sup_hk");
    long child = create(base + "/rework", Map.of("reason", "漏水", "stageSummary", "复查"));
    assertEquals(order, lookup("select parent_order_id from work_orders where id=?", child));
    var summary = data(get(API + base + "/summary").session(session));
    var center = data(get(API + "/field-reports").session(session));
    assertTrue(center.toString().contains("completion_papers"));
    var unsigned = data(get(API + "/field-reports?unsignedSr=true").session(session));
    assertFalse(unsigned.toString().contains("现场无人"));
    assertFalse(unsigned.toString().contains("completion_papers"));
    login("tech1");
    mvc.perform(get(API + "/field-reports").session(session)).andExpect(status().isForbidden());
    login("sup_hk");
    assertEquals("COMPLETED", summary.at("/order/status").asText());
    assertEquals(2, summary.get("serviceReports").size());
    assertEquals(9, summary.get("files").size());
    assertEquals(first, summary.at("/travelExpenses/1/prevId").asLong());
    assertEquals(child, summary.at("/reworks/0/id").asLong());
    assertEquals("客户离场", summary.at("/completionPaper/missingReason").asText());
    assertEquals("完成", json.readTree(summary.at("/completionPaper/contentJson").asText()).asText());
    assertEquals(
        1,
        lookup("select count(*) from audit_logs where action='PAPER_SUBMIT' and entity_id=?", cp));
  }

  long image() throws Exception {
    return data(multipart(API + "/files/upload")
            .file(
                new org.springframework.mock.web.MockMultipartFile(
                    "file",
                    "photo.png",
                    "image/png",
                    java.util.HexFormat.of().parseHex("89504e470d0a1a0a")))
            .session(session)
            .header("X-EC-Request", "1"))
        .get("id")
        .asLong();
  }

  void error(String path, Object body, int status, String code) throws Exception {
    mvc.perform(write(path, body))
        .andExpect(status().is(status))
        .andExpect(jsonPath("$.code").value(code));
  }
}
