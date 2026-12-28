package com.ec.workorder.modules.field.service;

import com.ec.workorder.modules.field.mapper.DispatchMapper;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;

@org.springframework.stereotype.Service
@lombok.RequiredArgsConstructor
public class FieldReports {
  private final DispatchMapper jobs;
  private final JdbcTemplate db;
  private static final String SOURCE =
      """
from field_documents r join work_orders o on o.id=r.order_id join order_regions g on g.id=o.id
left join service_reports sr on r.entity='service_reports' and sr.id=r.id join contracts k on k.id=o.contract_id join customers c on c.id=k.customer_id join users u on u.id=r.submitted_by
where (? or g.region_code=? or exists(select 1 from calls ca where ca.id=o.call_id and ca.created_by=?)
or exists(select 1 from quotations q where q.owner_id=? and
((r.entity='service_reports' and q.source_sr_id=r.id) or q.source_call_id=o.call_id or q.id=(select quotation_id from material_requests where id=o.mr_id))))
""";

  private Object[] scope(long actor) {
    return new Object[] {
      jobs.role(actor, "CR")
          || jobs.role(actor, "BOSS")
          || jobs.role(actor, "ADMIN")
          || jobs.role(actor, "FINANCE"),
      jobs.role(actor, "SUPERVISOR") ? jobs.scope(actor) : null,
      jobs.role(actor, "CS") ? actor : null,
      jobs.role(actor, "QUOTER") ? actor : null
    };
  }

  public List<Map<String, Object>> list(long actor, boolean unsignedSr) {
    return db.queryForList(
        """
select r.id,r.entity,o.id orderId,o.order_no orderNo,g.region_code region,o.status orderStatus,o.order_type orderType,c.contact,c.phone,c.address,k.contract_no contractNo,c.name,u.display_name technician,
date_format(r.submitted_at,'%Y-%m-%d %H:%i') submittedAt,r.missing_reason reason,r.missing_signature missingSignature,sr.payment_amount paymentAmount,sr.payment_method paymentMethod,sr.payment_note paymentNote,sr.quote_items_json quoteItems,cast(r.content_json as char) content,
(select json_arrayagg(json_object('id',f.id,'name',f.original_name,'category',l.category)) from file_links l join files f on f.id=l.file_id
where l.entity_type=r.entity and l.entity_id=r.id and l.category in ('PHOTO','ORIGINAL','SIGNATURE')) attachments
"""
            + SOURCE
            + (unsignedSr ? " and r.entity='service_reports' and r.missing_signature=1" : "")
            + " order by r.submitted_at desc",
        scope(actor));
  }

  public List<Map<String, Object>> logs(long actor, String entity, long id, Delivery delivery) {
    var args = Arrays.copyOf(scope(actor), 6);
    args[4] = entity;
    args[5] = id;
    var customer =
        db.queryForList(
            "select c.name " + SOURCE + " and r.entity=? and r.id=?", String.class, args);
    if (customer.isEmpty())
      throw new com.ec.workorder.common.BizException(
          org.springframework.http.HttpStatus.NOT_FOUND, "REPORT_NOT_FOUND");
    if (delivery != null)
      db.update(
          "insert into field_report_send_logs(entity,report_id,channel,recipient,actor,remark)"
              + " values(?,?,?,?,?,?)",
          entity,
          id,
          delivery.channel(),
          delivery.recipient().trim(),
          actor,
          delivery.remark());
    return db.queryForList(
        "select l.id,? customer,l.channel,l.recipient,u.display_name operatorName,l.sent_at"
            + " sentAt,l.remark from field_report_send_logs l join users u on u.id=l.actor where"
            + " entity=? and report_id=? order by l.id desc",
        customer.getFirst(),
        entity,
        id);
  }

  public record Delivery(
      @jakarta.validation.constraints.NotNull
          @jakarta.validation.constraints.Pattern(regexp = "EMAIL|WHATSAPP")
          String channel,
      @jakarta.validation.constraints.NotBlank @jakarta.validation.constraints.Size(max = 254)
          String recipient,
      @jakarta.validation.constraints.Size(max = 500) String remark) {}

  public boolean attachment(long actor, long file) {
    var args = Arrays.copyOf(scope(actor), 5);
    args[4] = file;
    return !db.queryForList(
            "select 1 "
                + SOURCE
                + " and exists(select 1 from file_links l where l.entity_type=r.entity and"
                + " l.entity_id=r.id and l.file_id=? and l.category in"
                + " ('PHOTO','ORIGINAL','SIGNATURE')) limit 1",
            args)
        .isEmpty();
  }
}
