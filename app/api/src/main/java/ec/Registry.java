package ec;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.*;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.*;

@RestController
@RequestMapping("/api/v1")
@Transactional
class Registry {
    private final JdbcTemplate db;
    private final ObjectMapper json;

    Registry(JdbcTemplate db, ObjectMapper json) {
        this.db = db;
        this.json = json;
    }

    // Same-origin only. A cross-origin form cannot set the custom write header.
    @ModelAttribute("actor")
    long authorize(HttpServletRequest request) {
        var session = request.getSession(false);
        if (session == null || !(session.getAttribute("uid") instanceof Long actor))
            throw new ResponseStatusException(UNAUTHORIZED);
        boolean read = Set.of("GET", "HEAD").contains(request.getMethod());
        if (!read && !"1".equals(request.getHeader("X-EC-Request")))
            throw new ResponseStatusException(FORBIDDEN);
        int grants = db.queryForObject("""
            SELECT COUNT(*) FROM user_roles u JOIN role_permissions p ON u.role_id=p.role_id
            WHERE user_id=? AND permission=?
            """, Integer.class, actor, read ? "contracts.read" : "contracts.write");
        if (grants == 0) throw new ResponseStatusException(FORBIDDEN);
        return actor;
    }

    record Customer(@NotBlank @Size(max=160) String name, @Size(max=100) String contact,
                    @Size(max=40) String phone, @Size(max=500) String address) {}
    record Contract(@Positive long customer_id, @NotBlank @Size(max=128) String contract_no,
                    @Size(max=128) String eca_code, @Size(max=128) String legacy_no) {}

    @GetMapping("/customers")
    List<Map<String,Object>> customers() {
        return db.queryForList("SELECT * FROM customers ORDER BY id DESC");
    }

    @GetMapping("/contracts/search")
    List<Map<String,Object>> search(@RequestParam(defaultValue="") String q,
                                    @RequestParam(defaultValue="9223372036854775807") long before) {
        String term = "%" + q.strip().replace("!", "!!").replace("%", "!%").replace("_", "!_") + "%";
        return db.queryForList("""
            SELECT c.*, u.name, u.contact, u.phone, u.address
            FROM contracts c JOIN customers u ON c.customer_id=u.id
            WHERE c.id < ? AND (c.contract_no LIKE ? ESCAPE '!' OR u.name LIKE ? ESCAPE '!'
                OR c.eca_code LIKE ? ESCAPE '!')
            ORDER BY c.id DESC LIMIT 50
            """, before, term, term, term);
    }

    @PostMapping("/customers")
    long createCustomer(@Valid @RequestBody Customer c, @ModelAttribute("actor") long actor) {
        db.update("INSERT INTO customers(name,contact,phone,address) VALUES(?,?,?,?)",
                c.name(), c.contact(), c.phone(), c.address());
        return created(actor, "customers");
    }

    @PutMapping("/customers/{id}")
    void updateCustomer(@PathVariable long id, @Valid @RequestBody Customer c,
                        @ModelAttribute("actor") long actor) {
        var old = lock("customers", id);
        db.update("UPDATE customers SET name=?,contact=?,phone=?,address=? WHERE id=?",
                c.name(), c.contact(), c.phone(), c.address(), id);
        audit(actor, "UPDATE", "customers", id, old, c);
    }

    @PostMapping("/contracts")
    long createContract(@Valid @RequestBody Contract c, @ModelAttribute("actor") long actor) {
        lock("customers", c.customer_id());
        db.update("INSERT INTO contracts(customer_id,contract_no,eca_code,legacy_no) VALUES(?,?,?,?)",
                c.customer_id(), c.contract_no(), c.eca_code(), c.legacy_no());
        return created(actor, "contracts");
    }

    @DeleteMapping("/{table:customers|contracts}/{id}")
    void delete(@PathVariable String table, @PathVariable long id, @ModelAttribute("actor") long actor) {
        var old = lock(table, id);
        try {
            db.update("DELETE FROM " + table + " WHERE id=?", id);
        } catch (DataIntegrityViolationException ex) {
            throw new ResponseStatusException(CONFLICT, "Linked records", ex);
        }
        audit(actor, "DELETE", table, id, old, null);
    }

    private Map<String,Object> lock(String table, long id) {
        return db.queryForList("SELECT * FROM " + table + " WHERE id=? FOR UPDATE", id)
                .stream().findFirst().orElseThrow(() -> new ResponseStatusException(NOT_FOUND));
    }

    private long created(long actor, String table) {
        long id = db.queryForObject("SELECT LAST_INSERT_ID()", Long.class);
        audit(actor, "CREATE", table, id, null, lock(table, id));
        return id;
    }

    private void audit(long actor, String action, String table, long id, Object before, Object after) {
        try {
            db.update("""
                INSERT INTO audit_logs(user_id,action,entity,entity_id,before_data,after_data)
                VALUES(?,?,?,?,?,?)
                """, actor, action, table, id, json.writeValueAsString(before), json.writeValueAsString(after));
        } catch (JsonProcessingException ex) {
            throw new IllegalStateException(ex);
        }
    }
}
