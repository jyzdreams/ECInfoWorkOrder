package com.ec.workorder.modules.field.controller;

import static org.springframework.http.HttpStatus.*;

import com.ec.workorder.common.*;
import com.ec.workorder.modules.field.mapper.DispatchMapper;
import com.ec.workorder.modules.field.service.*;
import java.util.*;
import java.util.regex.Pattern;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/mobile")
@lombok.RequiredArgsConstructor
public class MobileController {
  private final JdbcTemplate db;
  private final DispatchMapper jobs;
  private final FieldService field;
  private final FieldReports reports;
  private final AuditService audit;

  private static final String AVAILABLE =
      " from work_orders o join order_regions g on g.id=o.id where o.status='SCHEDULED' and"
          + " o.order_type='INSPECTION' and g.region_code=? and not exists(select 1 from dispatches"
          + " d where d.order_id=o.id and d.status<>'CANCELLED')";

  @PostMapping("/claims/{order}")
  @Permission("field.execute")
  @Transactional
  public Result<Void> claim(@RequestAttribute long actor, @PathVariable long order) {
    if (db.update(
            "insert into mobile_order_claims(order_id,technician_id) select o.id,? "
                + AVAILABLE
                + " and o.id=? and not exists(select 1 from mobile_order_claims where"
                + " technician_id=? and order_id=o.id)",
            actor,
            jobs.region(actor),
            order,
            actor)
        != 1) throw new BizException(CONFLICT, "INVALID_STATUS");
    return Result.ok(null);
  }

  public record Review(
      boolean approve,
      @jakarta.validation.constraints.Size(max = 400) String reason,
      java.time.LocalDateTime startAt,
      java.time.LocalDateTime endAt,
      boolean confirmConflict) {}

  @PostMapping("/claims/{id}/review")
  @Permission("dispatch.write")
  @Transactional
  public Result<Void> review(
      @RequestAttribute long actor,
      @PathVariable long id,
      @jakarta.validation.Valid @RequestBody Review f) {
    var list =
        db.queryForList(
            "select order_id,technician_id from mobile_order_claims where id=? and"
                + " decision='PENDING' for update",
            id);
    if (list.isEmpty()) throw new BizException(CONFLICT, "INVALID_STATUS");
    var row = list.getFirst();
    long order = ((Number) row.get("order_id")).longValue(),
        tech = ((Number) row.get("technician_id")).longValue();
    if (!jobs.visible(actor, order)) throw new BizException(FORBIDDEN, "FORBIDDEN");
    if (f.approve()) {
      if (f.startAt() == null || f.endAt() == null)
        throw new BizException(BAD_REQUEST, "INVALID_SCHEDULE");
      if (db.queryForList(
              "select o.id " + AVAILABLE + " and o.id=? for update",
              Long.class,
              jobs.region(tech),
              order)
          .isEmpty()) throw new BizException(CONFLICT, "INVALID_STATUS");
      field.schedule(
          actor,
          order,
          new com.ec.workorder.modules.field.dto.FieldForms.Schedule(
              null, tech, f.startAt(), f.endAt(), f.confirmConflict()),
          "claim-" + id);
    } else if (f.reason() == null || f.reason().isBlank())
      throw new BizException(BAD_REQUEST, "REASON_REQUIRED");
    db.update(
        "update mobile_order_claims set decision=?,reason=?,reviewed_by=? where id=?",
        f.approve() ? "APPROVED" : "REJECTED",
        f.reason(),
        actor,
        id);
    audit.append(actor, "CLAIM_REVIEW", "mobile_order_claims", id, row, f);
    return Result.ok(null);
  }

  @GetMapping("/desk")
  @Permission("session")
  public Result<Map<String, Object>> desk(@RequestAttribute long actor) {
    var data = new HashMap<String, Object>();
    data.put(
        "profile",
        db.queryForMap(
            "select id,display_name name,phone,email,region_code region from users where id=?",
            actor));
    if (jobs.role(actor, "TECHNICIAN")) {
      data.put("role", "TECH");
      data.put(
          "branches",
          db.queryForList(
              "select distinct o.id,o.group_id groupId from work_orders o join dispatches d on"
                  + " d.order_id=o.id where o.group_id is not null and d.technician_id=? and"
                  + " d.status<>'CANCELLED'",
              actor));
      data.put(
          "available",
          db.queryForList(
              "select o.id,o.order_no orderNo,o.urgent "
                  + AVAILABLE
                  + " and not exists(select 1 from mobile_order_claims where technician_id=? and"
                  + " order_id=o.id)",
              jobs.region(actor),
              actor));
      data.put(
          "claims",
          db.queryForList(
              "select o.order_no orderNo,c.decision,c.reason from mobile_order_claims c join"
                  + " work_orders o on o.id=c.order_id where c.technician_id=? order by c.id desc"
                  + " limit 30",
              actor));
      data.put(
          "times",
          db.queryForList(
              "select id,confirmed_at confirmedAt,arrived_at arrivedAt from dispatches where"
                  + " technician_id=? and confirmed_at is not null",
              actor));
      data.put(
          "documents",
          db.queryForList(
              "select r.id,r.entity,o.order_no orderNo,r.submitted_at"
                  + " submittedAt,coalesce(json_unquote(json_extract(content_json,'$.work')),json_unquote(content_json))"
                  + " work from field_documents r join work_orders o on o.id=r.order_id where"
                  + " r.submitted_by=? order by submitted_at desc",
              actor));
    } else if (jobs.role(actor, "SUPERVISOR")) {
      data.put("role", "TL");
      data.put(
          "claims",
          db.queryForList(
              "select c.id,o.order_no orderNo,u.display_name name from mobile_order_claims c join"
                  + " work_orders o on o.id=c.order_id join order_regions g on g.id=o.id join users"
                  + " u on u.id=c.technician_id where c.decision='PENDING' and g.region_code=? and"
                  + " not exists(select 1 from dispatches d where d.order_id=o.id and"
                  + " d.status<>'CANCELLED')",
              jobs.scope(actor)));
      data.put("documents", reports.list(actor, false));
      data.put("sources", field.sources(actor));
      data.put("orders", field.orders(actor));
      data.put("techs", field.technicians(""));
    } else if (jobs.role(actor, "CR")) {
      data.put("role", "CR");
      data.put(
          "calls",
          db.queryForList(
              "select call_no callNo,customer_name_snap customer,description,status from calls"
                  + " order by id desc limit 50"));
      data.put(
          "documents",
          reports.list(actor, false).stream()
              .map(
                  row -> {
                    var item = new HashMap<String, Object>();
                    for (String k :
                        List.of("id", "entity", "orderNo", "orderStatus", "name", "submittedAt"))
                      item.put(k, row.get(k));
                    return item;
                  })
              .toList());
    } else data.put("role", "VIEW");
    return Result.ok(data);
  }

  @PostMapping("/tasks/{id}/confirm")
  @Permission("field.execute")
  @Transactional
  public Result<Void> confirm(@RequestAttribute long actor, @PathVariable long id) {
    if (db.update(
            "update dispatches set confirmed_at=coalesce(confirmed_at,utc_timestamp(3)+interval 8"
                + " hour) where id=? and technician_id=? and status='ASSIGNED'",
            id,
            actor)
        != 1) throw new BizException(CONFLICT, "INVALID_STATUS");
    return Result.ok(null);
  }

  @PostMapping("/tasks/{id}/arrive")
  @Permission("field.execute")
  @Transactional
  public Result<Void> arrive(@RequestAttribute long actor, @PathVariable long id) {
    if (db.queryForList(
            "select id from dispatches where id=? and technician_id=? and confirmed_at is not null",
            Long.class,
            id,
            actor)
        .isEmpty()) throw new BizException(CONFLICT, "CONFIRM_FIRST");
    field.execute(actor, id, true, null);
    db.update("update dispatches set arrived_at=utc_timestamp(3)+interval 8 hour where id=?", id);
    return Result.ok(null);
  }

  public record Revision(
      @jakarta.validation.constraints.NotBlank @jakarta.validation.constraints.Size(max = 4000)
          String work) {}

  @PostMapping("/reports/{entity}/{id}")
  @Permission("field.execute")
  @Transactional
  public Result<Void> revise(
      @RequestAttribute long actor,
      @PathVariable String entity,
      @PathVariable long id,
      @jakarta.validation.Valid @RequestBody Revision body) {
    if (!Set.of("completion_papers", "service_reports").contains(entity))
      throw new BizException(BAD_REQUEST, "INVALID_REPORT");
    var rows =
        db.queryForList(
            "select cast(content_json as char) from "
                + entity
                + " where id=? and submitted_by=? for update",
            String.class,
            id,
            actor);
    if (rows.isEmpty()) throw new BizException(NOT_FOUND, "REPORT_NOT_FOUND");
    db.update(
        "update "
            + entity
            + " set content_json=json_set(if(json_type(content_json)='OBJECT',content_json,json_object()),'$.work',?)"
            + " where id=?",
        body.work(),
        id);
    audit.append(actor, "REPORT_REVISION", entity, id, rows.getFirst(), body);
    return Result.ok(null);
  }

  @PostMapping("/ocr")
  @Permission("field.execute")
  public Result<Map<String, Object>> ocr(
      @RequestParam org.springframework.web.multipart.MultipartFile file)
      throws java.io.IOException {
    if (file.isEmpty() || file.getSize() > 10485760)
      throw new BizException(BAD_REQUEST, "INVALID_FILE");
    String text =
        Objects.toString(file.getOriginalFilename(), "")
            .replaceFirst("(?i)[.](pdf|png|jpg|jpeg)$", "");
    String url = System.getenv("OCR_API_URL");
    String source = "filename";
    if (url != null && !url.isBlank()) {
      var factory = new org.springframework.http.client.SimpleClientHttpRequestFactory();
      factory.setConnectTimeout(4000);
      factory.setReadTimeout(15000);
      var form = new org.springframework.util.LinkedMultiValueMap<String, Object>();
      form.add("file", file.getResource());
      var request =
          org.springframework.web.client.RestClient.builder()
              .requestFactory(factory)
              .build()
              .post()
              .uri(url);
      String token = System.getenv("OCR_API_TOKEN");
      if (token != null && !token.isBlank()) request.headers(h -> h.setBearerAuth(token));
      var result =
          request.body(form).retrieve().body(com.fasterxml.jackson.databind.JsonNode.class);
      if (result != null) {
        text += "\n" + result.path("text").asText("");
        source = "ocr";
      }
    } else if ("application/pdf".equals(file.getContentType())) {
      try (var doc = org.apache.pdfbox.Loader.loadPDF(file.getBytes())) {
        var reader = new org.apache.pdfbox.text.PDFTextStripper();
        reader.setEndPage(3);
        text += "\n" + reader.getText(doc);
        source = "pdf";
      } catch (java.io.IOException ex) {
        throw new BizException(BAD_REQUEST, "INVALID_FILE");
      }
    }
    Map<String, Object> out = new HashMap<>();
    out.put("source", source);
    for (var e :
        Map.of(
                "paperNo",
                "(?i)SR[- ]?[0-9]{3,20}",
                "day",
                "20[0-9]{2}-[0-9]{2}-[0-9]{2}",
                "work",
                "(?im)(?:工作內容|工作内容|Work)[:： ]+(.+)")
            .entrySet()) {
      var match = Pattern.compile(e.getValue()).matcher(text);
      if (match.find()) out.put(e.getKey(), match.group(match.groupCount()));
    }
    var systems = new ArrayList<String>();
    for (String name :
        List.of(
            "CCTV",
            "Access Control",
            "Intercom",
            "PA",
            "Alarm",
            "SMATV",
            "IT",
            "Car Park",
            "Doorphone"))
      if (Pattern.compile("(?i)(?<![a-z])" + name + "(?![a-z])").matcher(text).find())
        systems.add(name);
    out.put("systems", systems);
    return Result.ok(out);
  }
}
