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
}
