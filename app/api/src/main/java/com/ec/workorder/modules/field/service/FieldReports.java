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
select r.id,r.entity,o.id orderId,o.order_no orderNo,k.contract_no contractNo,c.name,u.display_name technician,
date_format(r.submitted_at,'%Y-%m-%d %H:%i') submittedAt,r.missing_reason reason,r.missing_signature missingSignature,sr.payment_amount paymentAmount,sr.payment_method paymentMethod,sr.payment_note paymentNote,sr.quote_items_json quoteItems,cast(r.content_json as char) content,
(select json_arrayagg(json_object('id',f.id,'name',f.original_name,'category',l.category)) from file_links l join files f on f.id=l.file_id
where l.entity_type=r.entity and l.entity_id=r.id and l.category in ('PHOTO','ORIGINAL','SIGNATURE')) attachments
"""
            + SOURCE
            + (unsignedSr ? " and r.entity='service_reports' and r.missing_signature=1" : "")
            + " order by r.submitted_at desc",
        scope(actor));
  }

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
