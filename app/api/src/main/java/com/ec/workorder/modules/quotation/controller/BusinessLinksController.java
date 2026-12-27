package com.ec.workorder.modules.quotation.controller;

import com.ec.workorder.common.*;
import com.ec.workorder.modules.auth.AuthMapper;
import com.ec.workorder.modules.field.mapper.DispatchMapper;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

@RestController
@lombok.RequiredArgsConstructor
public class BusinessLinksController {
  private final JdbcTemplate db;
  private final AuthMapper auth;
  private final DispatchMapper jobs;

  @GetMapping("/api/v1/quotations/{id}/links")
  @Permission("quotes.read")
  public Result<?> quotation(@RequestAttribute long actor, @PathVariable long id) {
    return links(actor, id, false);
  }

  @GetMapping("/api/v1/tenders/{id}/links")
  @Permission("tenders.read")
  public Result<?> tender(@RequestAttribute long actor, @PathVariable long id) {
    return links(actor, id, true);
  }

  private Result<?> links(long actor, long id, boolean tender) {
    var out = new HashMap<String, Object>();
    String entity = tender ? "tenders" : "quotations";
    out.put(
        "history",
        db.queryForList(
            "select a.id,a.action,a.created_at createdAt,u.display_name actor from audit_logs a"
                + " join users u on u.id=a.user_id where (a.entity=? and a.entity_id=?) or"
                + " (?='quotations' and a.entity='quotation_versions' and a.entity_id in (select id"
                + " from quotation_versions where quotation_id=?)) order by a.id desc",
            entity,
            id,
            entity,
            id));
    if (tender)
      out.put(
          "files",
          db.queryForList(
              "select f.id,f.original_name originalName from files f join file_links l on"
                  + " l.file_id=f.id where l.entity_type='tenders' and l.entity_id=?",
              id));
    if (auth.granted(actor, "dispatch.read")) {
      var region = jobs.scope(actor);
      out.put(
          "orders",
          db.queryForList(
              "select o.id,o.order_no number,o.status from work_orders o join material_requests m"
                  + " on m.id=o.mr_id where m."
                  + (tender ? "tender_id" : "quotation_id")
                  + "=? and (? is null or o.id in(select id from order_regions where"
                  + " region_code=?))",
              id,
              region,
              region));
    }
    if (!tender && auth.granted(actor, "finance.read"))
      out.put(
          "invoices",
          db.queryForList(
              "select id,invoice_no number,amount,status from invoices where quotation_id=?", id));
    return Result.ok(out);
  }
}
