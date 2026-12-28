package com.ec.workorder.modules.admin;

import static org.springframework.http.HttpStatus.*;

import com.ec.workorder.common.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/admin")
@lombok.RequiredArgsConstructor
public class SettingsController {
  private final JdbcTemplate db;
  private final AuditService audit;
  private final BCryptPasswordEncoder encoder;

  public record Dict(
      Long id,
      @NotNull
          @Pattern(
              regexp =
                  "REGION|CUSTOMER|CHANNEL|CALL_TYPE|SYSTEM|PURPOSE|TRANSPORT|TERMS|PAYMENT|CALL_CODE|QUOTE_CATEGORY|TENDER_SOURCE|TENDER_STATUS|REPLY_METHOD|STATUS_DESC|NOTIFY_RULE")
          String category,
      @NotNull @Pattern(regexp = "[A-Za-z0-9_+-]{1,60}") String itemCode,
      @NotBlank @Size(max = 100) String nameCn,
      @NotBlank @Size(max = 100) String nameHk,
      int sortOrder,
      boolean enabled,
      @Size(max = 500) String description,
      @Size(max = 80) String channel) {}

  public record User(
      Long id,
      @NotBlank @Size(max = 80) String login,
      @NotBlank @Size(max = 80) String displayName,
      @NotBlank String role,
      @Size(max = 40) String regionCode,
      boolean enabled,
      String password,
      @Size(max = 40) String employeeNo,
      @Size(max = 40) String phone,
      @Email @Size(max = 160) String email,
      Long managerId,
      @Pattern(regexp = "ACTIVE|DISABLED|RESIGNED") String employmentStatus) {}

  public record Grants(@NotNull Set<@NotBlank String> permissions) {}

  private static final String USERS =
      """
select u.id,u.login,u.display_name displayName,u.region_code regionCode,u.enabled,u.employee_no employeeNo,u.phone,u.email,u.manager_id managerId,u.last_login_at lastLoginAt,u.employment_status employmentStatus,r.code role
from users u join user_roles ur on ur.user_id=u.id join roles r on r.id=ur.role_id
""";
  private static final String DICTS =
      "select id,category,item_code itemCode,name_cn nameCn,name_hk nameHk,sort_order"
          + " sortOrder,enabled,description,channel,created_at createdAt from sys_dicts ";

  @GetMapping
  @Permission("admin.manage")
  public Result<Map<String, Object>> list() {
    return Result.ok(
        Map.of(
            "imports",
            db.queryForList(
                "select a.created_at createdAt,u.display_name operatorName,a.entity"
                    + " kind,a.after_data->>'$.rows' rowCount from audit_logs a join users u on"
                    + " u.id=a.user_id where a.action='BATCH_IMPORT' order by a.id desc limit 20"),
            "dicts",
            db.queryForList(DICTS + "order by category,sort_order,id"),
            "users",
            db.queryForList(USERS + "order by u.id"),
            "permissions",
            db.queryForList(
                "select permission from permission_catalog order by permission", String.class),
            "roles",
            db.queryForList("select code from roles order by id", String.class),
            "grants",
            db.queryForList(
                "select code,permission from roles join role_permissions on"
                    + " roles.id=role_id")));
  }

  @PostMapping("/dicts")
  @Permission("admin.manage")
  @Transactional
  public Result<Long> dict(@RequestAttribute long actor, @Valid @RequestBody Dict f) {
    Long id = f.id();
    Object before = null;
    try {
      if (id == null) {
        db.update(
            "insert into"
                + " sys_dicts(category,item_code,name_cn,name_hk,sort_order,enabled,description,channel)"
                + " values(?,?,?,?,?,?,?,?)",
            f.category(),
            f.itemCode(),
            f.nameCn(),
            f.nameHk(),
            f.sortOrder(),
            f.enabled(),
            f.description(),
            f.channel());
        id = db.queryForObject("select last_insert_id()", Long.class);
      } else {
        var old =
            db.queryForList(
                DICTS + "where id=? and category=? and item_code=? for update",
                id,
                f.category(),
                f.itemCode());
        if (old.isEmpty()) throw new BizException(NOT_FOUND, "DICT_NOT_FOUND");
        before = old.get(0);
        db.update(
            "update sys_dicts set"
                + " name_cn=?,name_hk=?,sort_order=?,enabled=?,description=?,channel=? where id=?",
            f.nameCn(),
            f.nameHk(),
            f.sortOrder(),
            f.enabled(),
            f.description(),
            f.channel(),
            id);
      }
    } catch (org.springframework.dao.DuplicateKeyException e) {
      throw new BizException(CONFLICT, "DUPLICATE_CODE");
    }
    audit.append(actor, "DICT_SAVE", "sys_dicts", id, before, f);
    return Result.ok(id);
  }

  private long role(String code) {
    var ids =
        db.queryForList("select id from roles where binary code=? for update", Long.class, code);
    if (ids.isEmpty()) throw new BizException(BAD_REQUEST, "INVALID_ROLE");
    return ids.get(0);
  }

  @GetMapping("/users/{id}/stats")
  @Permission("admin.manage")
  public Result<Map<String, Object>> stats(@PathVariable long id) {
    return Result.ok(
        db.queryForMap(
            """
select count(distinct if(o.status='COMPLETED' and o.updated_at>=date_format(utc_timestamp()+interval 8 hour,'%Y-%m-01'),o.id,null)) completed,
count(distinct if(o.status!='COMPLETED' and d.status='STARTED',o.id,null)) processing,
count(distinct if(o.status!='COMPLETED' and d.status in ('ASSIGNED','STARTED') and d.end_at<utc_timestamp()+interval 8 hour,o.id,null)) overdue,
round(100*avg(case when s.submitted_at>=date_format(utc_timestamp()+interval 8 hour,'%Y-%m-01') and s.content_json->>'$.satisfaction' in ('满意','滿意','一般','不满意','不滿意') then s.content_json->>'$.satisfaction' in ('满意','滿意') end),1) satisfaction
from dispatches d join work_orders o on o.id=d.order_id left join service_reports s on s.dispatch_id=d.id where d.status!='CANCELLED' and (d.technician_id=? or d.supervisor_id=?)
""",
            id, id));
  }

  @PostMapping("/users")
  @Permission("admin.manage")
  @Transactional
  public Result<Long> user(@RequestAttribute long actor, @Valid @RequestBody User f) {
    Long id = f.id();
    String status =
        f.employmentStatus() == null ? (f.enabled() ? "ACTIVE" : "DISABLED") : f.employmentStatus();
    boolean enabled = status.equals("ACTIVE");
    if (f.managerId() != null
        && (f.managerId().equals(id)
            || db.queryForList("select id from users where id=? and enabled", f.managerId())
                .isEmpty())) throw new BizException(BAD_REQUEST, "INVALID_MANAGER");
    long role = role(f.role());
    String region = f.regionCode() == null || f.regionCode().isEmpty() ? null : f.regionCode();
    if (region != null
        && !Set.of("HK", "KLN", "NT").contains(region)
        && db.queryForObject(
                "select count(*) from sys_dicts where category='REGION' and enabled=1 and ? in"
                    + " (item_code,name_hk,name_cn)",
                Integer.class,
                region)
            == 0) throw new BizException(BAD_REQUEST, "INVALID_REGION");
    if (region == null && Set.of("SUPERVISOR", "TECHNICIAN").contains(f.role()))
      throw new BizException(BAD_REQUEST, "REGION_REQUIRED");
    boolean reset = f.password() != null && !f.password().isEmpty();
    if ((id == null && !reset)
        || reset
            && (f.password().isBlank()
                || f.password().length() < 12
                || f.password().getBytes(java.nio.charset.StandardCharsets.UTF_8).length > 72))
      throw new BizException(BAD_REQUEST, "PASSWORD_LENGTH");
    Object before = null;
    if (id == null) {
      try {
        db.update(
            "insert into users(login,display_name,region_code,enabled,password_hash)"
                + " values(?,?,?,?,?)",
            f.login().strip(),
            f.displayName(),
            region,
            enabled,
            encoder.encode(f.password()));
      } catch (org.springframework.dao.DuplicateKeyException e) {
        throw new BizException(CONFLICT, "LOGIN_EXISTS");
      }
      id = db.queryForObject("select last_insert_id()", Long.class);
    } else {
      var old = db.queryForList(USERS + "where u.id=? and u.login=? for update", id, f.login());
      if (old.size() != 1) throw new BizException(CONFLICT, "USER_CONFLICT");
      before = old.get(0);
      if ("ADMIN".equals(old.get(0).get("role"))
          && (!enabled || !"ADMIN".equals(f.role()))
          && (id == actor
              || db.queryForList(
                      USERS + "where r.code='ADMIN' and u.enabled and u.id<>? for update", id)
                  .isEmpty())) throw new BizException(CONFLICT, "SELF_LOCK");
      db.update(
          "update users set display_name=?,region_code=?,enabled=?,auth_version=auth_version+?"
              + " where id=?",
          f.displayName(),
          region,
          enabled,
          reset || !enabled || !f.role().equals(old.get(0).get("role")) ? 1 : 0,
          id);
      if (reset)
        db.update("update users set password_hash=? where id=?", encoder.encode(f.password()), id);
      db.update("delete from user_roles where user_id=?", id);
    }
    db.update(
        "update users set employee_no=?,phone=?,email=?,manager_id=?,employment_status=? where"
            + " id=?",
        f.employeeNo(),
        f.phone(),
        f.email(),
        f.managerId(),
        status,
        id);
    db.update("insert into user_roles values(?,?)", id, role);
    audit.append(
        actor,
        reset && before != null ? "PASSWORD_RESET" : "USER_SAVE",
        "users",
        id,
        before,
        db.queryForMap(USERS + "where u.id=?", id));
    return Result.ok(id);
  }

  @PutMapping("/roles/{code}")
  @Permission("admin.manage")
  @Transactional
  public Result<Void> grants(
      @RequestAttribute long actor, @PathVariable String code, @Valid @RequestBody Grants f) {
    long role = role(code);
    if (f.permissions().contains("admin.manage") != code.equals("ADMIN")
        || code.equals("ADMIN") && f.permissions().contains("finance.write")
        || !db.queryForList("select permission from permission_catalog", String.class)
            .containsAll(f.permissions())) throw new BizException(CONFLICT, "PROTECTED_PERMISSION");
    var old =
        db.queryForList(
            "select permission from role_permissions where role_id=?", String.class, role);
    db.update("delete from role_permissions where role_id=?", role);
    for (var p : f.permissions()) db.update("insert into role_permissions values(?,?)", role, p);
    audit.append(actor, "PERMISSIONS", "roles", role, old, f.permissions());
    return Result.ok();
  }
}
