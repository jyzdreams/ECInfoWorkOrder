package ec;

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
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.Map;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {"DB_PORT=${TEST_DB_PORT}", "DB_PASSWORD=${TEST_DB_PASSWORD}"})
@ActiveProfiles("local")
@AutoConfigureMockMvc
class RegistryTest {
    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate db;
    @Autowired ObjectMapper json;
    @Value("${LOCAL_PASSWORD}") String password;
    MockHttpSession session = new MockHttpSession();
    static final String API = "/api/v1";

    MockHttpServletRequestBuilder write(String path, Object data) throws Exception {
        return post(API + path).session(session).header("X-EC-Request","1")
                .contentType("application/json").content(json.writeValueAsBytes(data));
    }

    long create(String path, Object data) throws Exception {
        return Long.parseLong(mvc.perform(write(path, data)).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString());
    }

    @Test
    void lifecycle() throws Exception {
        mvc.perform(get(API+"/customers")).andExpect(status().isUnauthorized());
        session = (MockHttpSession) mvc.perform(write("/auth/login", Map.of("login","cs","password",password)))
                .andExpect(status().isOk()).andReturn().getRequest().getSession();
        var customer = Map.of("name","九龍中心","address","旺角");
        long a = create("/customers",customer);
        long b = create("/customers",customer);
        assertNotEquals(a,b);
        long id = create("/contracts",Map.of("customer_id",a,"contract_no","HK-501",
                "eca_code","ECB-821","legacy_no","001234"));
        create("/contracts",Map.of("customer_id",a,"contract_no","HK-502"));
        for (String term : new String[]{"501","龍中","B-82","%"}) {
            mvc.perform(get(API+"/contracts/search").param("q",term).session(session))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.length()").value(term.equals("%") ? 0 : term.equals("龍中") ? 2 : 1));
        }
        mvc.perform(get(API+"/contracts/search?q=501").session(session))
                .andExpect(jsonPath("$[0].legacy_no").value("001234"));
        mvc.perform(delete(API+"/customers/"+a).session(session)).andExpect(status().isForbidden());
        mvc.perform(delete(API+"/customers/"+a).session(session).header("X-EC-Request","1"))
                .andExpect(status().isConflict());
        assertEquals(4,db.queryForObject("SELECT COUNT(*) FROM audit_logs",Integer.class));
        assertEquals("001234",db.queryForObject("""
            SELECT after_data->>'$.legacy_no' FROM audit_logs WHERE entity='contracts' AND entity_id=?
            """,String.class,id));
        db.execute("CREATE TABLE test_calls (contract_id BIGINT, FOREIGN KEY(contract_id) REFERENCES contracts(id)) ENGINE=InnoDB");
        db.update("INSERT INTO test_calls VALUES(?)", id);
        mvc.perform(delete(API+"/contracts/"+id).session(session).header("X-EC-Request","1"))
                .andExpect(status().isConflict());
        mvc.perform(put(API+"/customers/"+a).session(session).header("X-EC-Request","1")
                .contentType("application/json").content(json.writeValueAsBytes(Map.of("name","九龍中心","address","觀塘"))))
                .andExpect(status().isOk());
        assertEquals("旺角",db.queryForObject("SELECT before_data->>'$.address' FROM audit_logs WHERE action='UPDATE'",String.class));
        mvc.perform(delete(API+"/customers/"+b).session(session).header("X-EC-Request","1"))
                .andExpect(status().isOk());
        assertEquals(1,db.queryForObject("SELECT COUNT(*) FROM audit_logs WHERE action='DELETE'",Integer.class));
    }
}
