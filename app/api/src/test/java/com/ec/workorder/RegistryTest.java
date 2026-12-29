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
class RegistryTest {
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

  @Test
  void prototypeCustomer() throws Exception {
    session =
        (MockHttpSession)
            mvc.perform(write("/auth/login", Map.of("login", "admin1", "password", password)))
                .andExpect(status().isOk())
                .andReturn()
                .getRequest()
                .getSession();
    var data =
        json.readTree(
                mvc.perform(
                        write(
                            "/customers",
                            Map.of(
                                "name",
                                "PR21",
                                "region",
                                "1區",
                                "business_category",
                                "M+P",
                                "gov_prefix",
                                "ECP")))
                    .andExpect(status().isOk())
                    .andReturn()
                    .getResponse()
                    .getContentAsString())
            .get("data");
    long id = data.get("id").asLong();
    String number = data.get("contract_no").asText();
    assertTrue(number.matches("1P[0-9]{7}"));
    create("/contracts", Map.of("customer_id", id, "contract_no", "PR21-second"));
    assertEquals(
        2,
        db.queryForObject("select count(*) from contracts where customer_id=?", Integer.class, id));
    mvc.perform(delete(API + "/customers/" + id).session(session).header("X-EC-Request", "1"))
        .andExpect(status().isOk());
    mvc.perform(get(API + "/customers/finance-contacts").session(session))
        .andExpect(status().isOk());
    mvc.perform(
            write(
                "/customers",
                Map.of(
                    "name",
                    "Custom",
                    "region",
                    "Other",
                    "business_category",
                    "M",
                    "contract_area_code",
                    " ab - 1 ")))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.contract_no").value(org.hamcrest.Matchers.startsWith("AB-1M")));
  }

  @Test
  void contractAlignment() throws Exception {
    session =
        (MockHttpSession)
            mvc.perform(write("/auth/login", Map.of("login", "admin1", "password", password)))
                .andReturn()
                .getRequest()
                .getSession();
    mvc.perform(get(API + "/dicts/active").session(session))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.REGION[0].nameHk").value("1區"));
    mvc.perform(
            write(
                "/admin/users",
                Map.of(
                    "login",
                    "pr22tech",
                    "role",
                    "TECHNICIAN",
                    "displayName",
                    "PR22",
                    "enabled",
                    true,
                    "regionCode",
                    "1區",
                    "password",
                    password)))
        .andExpect(status().isOk());
    long c = create("/customers", Map.of("name", "Disabled", "enabled", false));
    var body = Map.of("customer_id", c, "contract_no", "PR22");
    long k = create("/contracts", body);
    mvc.perform(write("/contracts", body))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("DUPLICATE_CONTRACT_NO"));
    mvc.perform(
            put(API + "/contracts/" + k)
                .session(session)
                .header("X-EC-Request", "1")
                .contentType("application/json")
                .content("{\"contract_no\":\"PR22B\"}"))
        .andExpect(status().isOk());
    mvc.perform(
            write("/calls", Map.of("contractId", k, "description", "test"))
                .header("X-Idempotency-Key", "pr22-disabled"))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("CUSTOMER_DISABLED"));
    mvc.perform(
            write("/quotations", Map.of("contractId", k)).header("X-Idempotency-Key", "pr22-quote"))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("CUSTOMER_DISABLED"));
    long other = create("/contracts", body);
    mvc.perform(
            put(API + "/contracts/" + other)
                .session(session)
                .header("X-EC-Request", "1")
                .contentType("application/json")
                .content("{\"contract_no\":\"PR22B\"}"))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("DUPLICATE_CONTRACT_NO"));
    mvc.perform(delete(API + "/customers/" + c).session(session).header("X-EC-Request", "1"))
        .andExpect(status().isOk());
    assertEquals(
        0, db.queryForObject("select count(*) from contracts where id=?", Integer.class, k));
  }

  @Test
  void lifecycle() throws Exception {
    mvc.perform(get(API + "/customers")).andExpect(status().isUnauthorized());
    mvc.perform(post(API + "/auth/login").contentType("application/json").content("{}"))
        .andExpect(status().isForbidden())
        .andExpect(jsonPath("$.code").value("WRITE_HEADER_REQUIRED"));
    session =
        (MockHttpSession)
            mvc.perform(write("/auth/login", Map.of("login", "cs", "password", password)))
                .andExpect(status().isOk())
                .andReturn()
                .getRequest()
                .getSession();
    mvc.perform(write("/auth/dingtalk", Map.of("authCode", "test")))
        .andExpect(status().isNotImplemented());
    var denied = new MockHttpSession();
    denied.setAttribute("uid", -1L);
    mvc.perform(get(API + "/customers").session(denied))
        .andExpect(status().isForbidden())
        .andExpect(jsonPath("$.code").value("ACCESS_DENIED"));
    mvc.perform(write("/customers", Map.of("name", " ")))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("HTTP_400"));
    // 并发分摊测试使用真实提交，按本用例新增量校验，避免依赖测试类执行顺序。
    int existingCustomers = db.queryForObject("SELECT COUNT(*) FROM customers", Integer.class);
    int existingLogs = db.queryForObject("SELECT COUNT(*) FROM audit_logs", Integer.class);
    var customer = Map.of("name", "九龍中心", "address", "旺角", "contact", "测试");
    long a = create("/customers", customer);
    long b = create("/customers", customer);
    assertNotEquals(a, b);
    mvc.perform(get(API + "/customers").session(session))
        .andExpect(jsonPath("$.data.length()").value(existingCustomers + 2));
    long id =
        create(
            "/contracts",
            Map.of(
                "customer_id",
                a,
                "contract_no",
                "HK-501",
                "eca_code",
                "ECB-821",
                "legacy_no",
                "001234"));
    create("/contracts", Map.of("customer_id", a, "contract_no", "HK-502"));
    mvc.perform(get(API + "/customers/picker?q=HK-50").session(session))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.length()").value(2));
    mvc.perform(get(API + "/customers/picker?q=HK-502").session(session))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.length()").value(1))
        .andExpect(jsonPath("$.data[0].contract_no").value("HK-502"));
    for (String term : new String[] {"501", "龍中", "B-82", "%", "_", "!"}) {
      mvc.perform(get(API + "/contracts/search").param("q", term).session(session))
          .andExpect(status().isOk())
          .andExpect(
              jsonPath("$.data.length()")
                  .value(term.length() == 1 ? 0 : term.equals("龍中") ? 2 : 1));
    }
    mvc.perform(get(API + "/contracts/search?q=001234").session(session))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.length()").value(1))
        .andExpect(jsonPath("$.data[0].contract_no").value("HK-501"));
    mvc.perform(get(API + "/contracts/search?q=501").session(session))
        .andExpect(jsonPath("$.data[0].legacy_no").value("001234"));
    db.execute(
        "CREATE TABLE test_calls (contract_id BIGINT, FOREIGN KEY(contract_id) REFERENCES"
            + " contracts(id)) ENGINE=InnoDB");
    db.update("INSERT INTO test_calls VALUES(?)", id);
    mvc.perform(delete(API + "/customers/" + a).session(session)).andExpect(status().isForbidden());
    mvc.perform(delete(API + "/customers/" + a).session(session).header("X-EC-Request", "1"))
        .andExpect(status().isConflict());
    assertEquals(
        existingLogs + 4, db.queryForObject("SELECT COUNT(*) FROM audit_logs", Integer.class));
    assertEquals(
        "001234",
        db.queryForObject(
            """
SELECT after_data->>'$.legacy_no' FROM audit_logs WHERE entity='contracts' AND entity_id=?
""",
            String.class,
            id));
    create("/contracts", Map.of("customer_id", a, "contract_no", "HK-50!_%"));
    mvc.perform(get(API + "/contracts/search").param("q", "!_%").session(session))
        .andExpect(jsonPath("$.data.length()").value(1))
        .andExpect(jsonPath("$.data[0].contract_no").value("HK-50!_%"));
    mvc.perform(delete(API + "/contracts/" + id).session(session).header("X-EC-Request", "1"))
        .andExpect(status().isConflict());
    mvc.perform(
            put(API + "/customers/" + a)
                .session(session)
                .header("X-EC-Request", "1")
                .contentType("application/json")
                .content(json.writeValueAsBytes(Map.of("name", "九龍中心", "address", "觀塘"))))
        .andExpect(status().isOk());
    assertNull(db.queryForObject("SELECT contact FROM customers WHERE id=?", String.class, a));
    assertEquals(
        "觀塘",
        db.queryForObject(
            "SELECT after_data->>'$.address' FROM audit_logs WHERE action='UPDATE' AND"
                + " entity='customers' AND entity_id=?",
            String.class,
            a));
    assertEquals(
        "旺角",
        db.queryForObject(
            "SELECT before_data->>'$.address' FROM audit_logs WHERE action='UPDATE' AND"
                + " entity='customers' AND entity_id=?",
            String.class,
            a));
    mvc.perform(delete(API + "/customers/" + b).session(session).header("X-EC-Request", "1"))
        .andExpect(status().isOk());
    assertEquals(
        1,
        db.queryForObject(
            "SELECT COUNT(*) FROM audit_logs WHERE action='DELETE' AND entity='customers' AND"
                + " entity_id=?",
            Integer.class,
            b));
  }

  @Test
  @org.springframework.transaction.annotation.Transactional
  void customerContactLibraryAndContractBinding() throws Exception {
    session =
        (MockHttpSession)
            mvc.perform(write("/auth/login", Map.of("login", "admin1", "password", password)))
                .andExpect(status().isOk())
                .andReturn()
                .getRequest()
                .getSession();
    String token = java.util.UUID.randomUUID().toString().substring(0, 8);
    long customer =
        create(
            "/customers",
            Map.of(
                "name", "Contact " + token,
                "contact", "Default " + token,
                "phone", "+852 1000"));
    var directory =
        json.readTree(
            mvc.perform(get(API + "/customers").session(session))
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getContentAsString());
    var defaultContact =
        directory.path("data").findValue("contacts_json").get(0);
    assertTrue(defaultContact.path("primary").asBoolean());
    assertEquals("Default " + token, defaultContact.path("name").asText());

    long contact =
        create(
            "/customers/" + customer + "/contacts",
            Map.of(
                "name", "Contract contact " + token,
                "phone", "+852 2000",
                "position", "Manager",
                "notes", "Prefer WhatsApp",
                "default_contact", false));
    String contractNo = "CONTACT-" + token;
    long contract =
        create(
            "/contracts",
            Map.of("customer_id", customer, "contract_no", contractNo, "contact_id", contact));
    mvc.perform(get(API + "/contracts/search?q=" + contractNo).session(session))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data[0].contact").value("Contract contact " + token))
        .andExpect(jsonPath("$.data[0].phone").value("+852 2000"))
        .andExpect(jsonPath("$.data[0].contact_id").value(contact));

    String inlineNo = "INLINE-" + token;
    long inlineContract =
        create(
            "/contracts",
            Map.of(
                "customer_id",
                customer,
                "contract_no",
                inlineNo,
                "new_contact",
                Map.of("name", "Inline " + token, "phone", "+852 3000")));
    mvc.perform(get(API + "/contracts/search?q=" + inlineNo).session(session))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data[0].contact").value("Inline " + token))
        .andExpect(jsonPath("$.data[0].phone").value("+852 3000"));

    long call = create("/calls", Map.of("contractId", inlineContract, "description", "Contact snapshot"));
    mvc.perform(get(API + "/calls/" + call).session(session))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.contactSnap").value("Inline " + token))
        .andExpect(jsonPath("$.data.phoneSnap").value("+852 3000"));

    mvc.perform(
            put(API + "/contracts/" + contract)
                .session(session)
                .header("X-EC-Request", "1")
                .contentType("application/json")
                .content(
                    json.writeValueAsBytes(
                        Map.of(
                            "contract_no", contractNo,
                            "use_default_contact", true))))
        .andExpect(status().isOk());
    mvc.perform(get(API + "/contracts/search?q=" + contractNo).session(session))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data[0].contact").value("Default " + token))
        .andExpect(jsonPath("$.data[0].phone").value("+852 1000"));
  }
}
