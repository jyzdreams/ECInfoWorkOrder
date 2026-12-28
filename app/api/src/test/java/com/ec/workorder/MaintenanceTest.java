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
class MaintenanceTest {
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
    long customer = create("/customers", Map.of("name", "保养客户"));
    contract =
        create("/contracts", Map.of("customer_id", customer, "contract_no", "PR10-" + customer));
    supervisor = db.queryForObject("select id from users where login='sup_hk'", Long.class);
    tech = db.queryForObject("select id from users where login='tech1'", Long.class);
  }

  Object document() {
    return Map.of("content", "已修复", "missingSignature", true, "missingReason", "客户离场");
  }

  @Autowired org.apache.ibatis.session.SqlSession sqlSession;
  String root = "/maintenance-plans";
  java.time.LocalDate now = java.time.LocalDate.now(java.time.ZoneId.of("Asia/Hong_Kong"));

  long plan(boolean combined) throws Exception {
    login("sup_hk");
    var start = now.minusMonths(11);
    var form =
        Map.of(
            "contractId",
            contract,
            "startDate",
            start.toString(),
            "endDate",
            start.plusYears(1).toString(),
            "cycleDescription",
            "季度自定",
            "totalVisits",
            4,
            "scheduledDates",
            java.util.List.of(
                start.toString(),
                start.plusMonths(3).toString(),
                start.plusMonths(6).plusDays(2).toString(),
                start.plusMonths(9).toString()),
            "combined",
            combined);
    var res = data(write(root, form).header("X-Idempotency-Key", "plan-" + contract));
    assertEquals(res, data(write(root, form).header("X-Idempotency-Key", "plan-" + contract)));
    return res.get("id").asLong();
  }

  com.fasterxml.jackson.databind.JsonNode detail(long id) throws Exception {
    return data(get(API + root + "/" + id).session(session));
  }

  void complete(long id, int i) throws Exception {
    var visit = detail(id).get("visits").get(i).get("id").asLong();
    String path = root + "/" + id + "/visits/" + visit + "/dispatch";
    var job = Map.of("technicianId", tech, "startAt", now + "T09:00", "endAt", now + "T10:00");
    String d = "/dispatches/" + data(write(path, job)).get("id").asLong();
    mvc.perform(write(path, job)).andExpect(status().isConflict());
    login("tech1");
    data(write(d + "/start", Map.of()));
    Object doc =
        i == 0
            ? Map.of(
                "content",
                "检查",
                "missingSignature",
                true,
                "missingReason",
                "离场",
                "needQuote",
                true,
                "quoteItems",
                java.util.List.of(
                    Map.of("name", "泵", "model", "ABC", "location", "门口"), Map.of("name", "阀")))
            : document();
    long sr = data(write(d + "/sr", doc).header("X-Idempotency-Key", "sr-" + visit)).asLong();
    assertEquals(
        sr, data(write(d + "/sr", doc).header("X-Idempotency-Key", "sr-" + visit)).asLong());
    mvc.perform(write(d + "/sr", doc)).andExpect(status().isConflict());
    assertEquals(1, lookup("select count(*) from service_reports where visit_id=?", visit));
    if (i == 0)
      assertEquals(
          1,
          lookup(
              "select count(*) from quotations where status='OPEN_POOL' and owner_id is null and"
                  + " source_sr_id=?",
              sr));
    login("sup_hk");
    assertEquals(i + 1, detail(id).at("/plan/completedVisits").asInt());
  }

  @Test
  @org.springframework.transaction.annotation.Transactional
  void overdue() throws Exception {
    mvc.perform(get(API + root).session(session)).andExpect(status().isForbidden());
    long id = plan(false);
    for (int i = 0; i < 3; i++) complete(id, i);
    db.update("update maintenance_plans set end_date=? where id=?", now.minusDays(1), id);
    sqlSession.clearCache();
    assertEquals("EXPIRED_INCOMPLETE", detail(id).at("/plan/status").asText());
    assertEquals("PLANNED", detail(id).at("/visits/3/status").asText());
    long overdueVisit = detail(id).at("/visits/3/id").asLong();
    mvc.perform(
            update(
                "/maintenance/visits/" + overdueVisit + "/schedule",
                Map.of("scheduledDate", now.plusDays(1))))
        .andExpect(status().isOk());
    assertEquals(now.plusDays(1).toString(), detail(id).at("/visits/3/scheduledDate").asText());
    complete(id, 3);
    assertEquals("COMPLETED", detail(id).at("/plan/status").asText());
    assertEquals(
        1,
        lookup(
            "select count(*) from work_orders where order_type='M' and group_id is null and id=?",
            detail(id).at("/plan/workOrderId").asLong()));
    assertEquals(
        1,
        lookup("select count(*) from audit_logs where action='PLAN_CREATE' and entity_id=?", id));
  }

  @Test
  @org.springframework.transaction.annotation.Transactional
  void combined() throws Exception {
    long id = plan(true);
    assertEquals(
        2,
        lookup(
            "select count(*) from work_orders where group_id=(select group_id from"
                + " maintenance_plans where id=?)",
            id));
    var repair = detail(id).get("repair");
    assertTrue(repair.hasNonNull("mrNo"));
    for (int i = 0; i < 4; i++) complete(id, i);
    assertEquals(repair, detail(id).get("repair"));
  }

  @Test
  @org.springframework.transaction.annotation.Transactional
  void paperFirst() throws Exception {
    long id = plan(true);
    long mr = detail(id).at("/repair/mrId").asLong();
    assertEquals(
        contract, lookup("select manual_contract_id from material_requests where id=?", mr));
    long order = lookup("select id from work_orders where mr_id=?", mr);
    db.update("update work_stages set status='DONE' where mr_id=?", mr);
    db.update(
        "insert into dispatches(order_id,technician_id,supervisor_id,start_at,end_at,status)"
            + " values(?,?,?,now(),now()+interval 1 hour,'SUBMITTED')",
        order,
        tech,
        supervisor);
    login("tech1");
    long paper = create("/work-orders/" + order + "/completion-paper", document());
    login("sup_hk");
    assertEquals(paper, detail(id).at("/repair/paperId").asLong());
    assertEquals("ACTIVE", detail(id).at("/plan/status").asText());
    assertEquals(0, detail(id).at("/plan/completedVisits").asInt());
  }

  @Test
  @org.springframework.transaction.annotation.Transactional
  void tenderMp() throws Exception {
    login("sup_hk");
    db.update(
        "insert into"
            + " tenders(tender_no,customer_id,contract_id,title,deadline_at,status,win_category,created_by)"
            + " select concat('MP-',id),customer_id,id,'维修保养',now(),'WON','MP',? from contracts"
            + " where id=?",
        supervisor,
        contract);
    db.update(
        "insert into material_requests(mr_no,tender_id,created_by) select concat('MP-MR-',id),id,?"
            + " from tenders where contract_id=?",
        supervisor,
        contract);
    long mr =
        lookup(
            "select m.id from material_requests m join tenders t on t.id=m.tender_id where"
                + " t.contract_id=?",
            contract);
    String options = API + root + "/mrs?contractId=" + contract;
    assertEquals(mr, data(get(options).session(session)).at("/0/id").asLong());
    var f =
        Map.of(
            "contractId",
            contract,
            "startDate",
            now.toString(),
            "endDate",
            now.plusMonths(1).toString(),
            "cycleDescription",
            "月检",
            "totalVisits",
            1,
            "scheduledDates",
            java.util.List.of(now.toString()),
            "combined",
            true,
            "mrId",
            mr);
    long id = data(write(root, f)).get("id").asLong();
    assertEquals(mr, detail(id).at("/repair/mrId").asLong());
    assertTrue(data(get(options).session(session)).isEmpty());
    mvc.perform(write(root, f)).andExpect(status().isConflict());
  }

  MockHttpServletRequestBuilder update(String path, Object body) throws Exception {
    return put(API + path)
        .session(session)
        .header("X-EC-Request", "1")
        .contentType("application/json")
        .content(json.writeValueAsBytes(body));
  }

  @Test
  @org.springframework.transaction.annotation.Transactional
  void scheduleAndBilling() throws Exception {
    long plan = plan(false), visit = detail(plan).at("/visits/0/id").asLong();
    String schedule = "/maintenance/visits/" + visit + "/schedule";
    mvc.perform(update(schedule, Map.of("scheduledDate", now))).andExpect(status().isOk());
    assertEquals(now.toString(), detail(plan).at("/visits/0/scheduledDate").asText());
    mvc.perform(update(schedule, Map.of("scheduledDate", now.plusYears(3))))
        .andExpect(status().isBadRequest());
    complete(plan, 0);
    login("sup_hk");
    mvc.perform(update(schedule, Map.of("scheduledDate", now))).andExpect(status().isConflict());
    long customer = lookup("select customer_id from contracts where id=?", contract);
    String profile = "/finance/billing/" + customer;
    var input =
        Map.of(
            "billTo",
            "测试抬头",
            "paymentTerms",
            "COD",
            "billingAddress",
            "九龙",
            "recipient",
            "陈小姐",
            "deliveryMethod",
            "邮寄");
    login("admin1");
    mvc.perform(update(profile, input)).andExpect(status().isForbidden());
    login("finance1");
    mvc.perform(update(profile, input)).andExpect(status().isOk());
    assertTrue(data(get(API + "/finance/billing").session(session)).toString().contains("测试抬头"));
    var profiles = data(get(API + "/finance/billing").session(session)).toString();
    assertTrue(profiles.contains("九龙") && profiles.contains("陈小姐") && profiles.contains("邮寄"));
    mvc.perform(get(API + "/instant-repairs").session(session)).andExpect(status().isOk());
    mvc.perform(write("/instant-repairs/1/quote", Map.of("amount", 12, "description", "test")))
        .andExpect(status().isForbidden());
    String cycles = "/finance/periods/" + plan;
    var body = Map.of("months", 3, "amount", 120);
    mvc.perform(write(cycles, body)).andExpect(status().isOk());
    mvc.perform(write(cycles, body)).andExpect(status().isConflict());
    long period = lookup("select id from billing_periods where plan_id=? and seq=1", plan);
    assertTrue(data(get(API + "/finance/pending").session(session)).toString().contains("PERIOD"));
    var bill =
        Map.of(
            "contractId",
            contract,
            "invoiceNo",
            "BILL-" + period,
            "amount",
            120,
            "periodId",
            period,
            "dueDate",
            now,
            "fromPending",
            true);
    long invoice =
        data(write("/invoices", bill).header("X-Idempotency-Key", "bill-" + period)).asLong();
    assertEquals(
        invoice,
        lookup(
            "select id from invoices where bill_to='测试抬头' and payment_terms='COD' and period_id=?",
            period));
    mvc.perform(write("/invoices", bill).header("X-Idempotency-Key", "again-" + period))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("PERIOD_INVOICED"));
    mvc.perform(update("/finance/periods/" + period, Map.of("dueDate", now, "amount", 100)))
        .andExpect(status().isConflict());
    assertTrue(
        data(get(API + "/finance/periods").session(session)).toString().contains("BILL-" + period));
    for (int n = 1; n <= 2; n++) {
      mvc.perform(
              write(
                      "/finance/reversals",
                      Map.of(
                          "targetType",
                          "INVOICE",
                          "targetId",
                          invoice,
                          "amount",
                          60,
                          "reason",
                          "测试冲销"))
                  .header("X-Idempotency-Key", "period-red-" + period + "-" + n))
          .andExpect(status().isOk());
      var pending = data(get(API + "/finance/pending").session(session));
      assertEquals(
          n == 2, pending.findValues("periodId").stream().anyMatch(p -> p.asLong() == period));
      mvc.perform(update("/finance/periods/" + period, Map.of("dueDate", now, "amount", 100)))
          .andExpect(n == 1 ? status().isConflict() : status().isOk());
    }
    var reissue = new java.util.HashMap<String, Object>(bill);
    reissue.put("invoiceNo", "NEW-" + period);
    reissue.put("amount", 100);
    assertTrue(
        data(write("/invoices", reissue).header("X-Idempotency-Key", "reissue-" + period)).asLong()
            > invoice);
    assertEquals(2, lookup("select count(*) from invoices where period_id=?", period));
  }

  @Test
  @org.springframework.transaction.annotation.Transactional
  void conflictingVisitsAndCancellation() throws Exception {
    long id = plan(false);
    var visits = detail(id).get("visits");
    String first = root + "/" + id + "/visits/" + visits.get(0).get("id").asLong() + "/dispatch";
    String second = root + "/" + id + "/visits/" + visits.get(1).get("id").asLong() + "/dispatch";
    var job = Map.of("technicianId", tech, "startAt", now + "T11:00", "endAt", now + "T12:00");
    long d = data(write(first, job)).get("id").asLong();
    mvc.perform(write(second, job))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("SCHEDULE_CONFLICT"));
    mvc.perform(write("/dispatches/" + d + "/cancel", Map.of())).andExpect(status().isOk());
    assertEquals("PLANNED", detail(id).at("/visits/0/status").asText());
    assertTrue(data(write(second, job)).get("id").asLong() > 0);
  }
}
