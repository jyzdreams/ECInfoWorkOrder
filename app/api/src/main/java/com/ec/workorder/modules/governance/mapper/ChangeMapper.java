package com.ec.workorder.modules.governance.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.ec.workorder.modules.governance.dto.GovernanceForms.*;
import com.ec.workorder.modules.governance.entity.ChangeRequest;
import java.util.List;
import org.apache.ibatis.annotations.*;

@Mapper
public interface ChangeMapper extends BaseMapper<ChangeRequest> {
  // [F33] 只从有权的原单向上追溯，不能由请求体拼接无关外键。
  @Select(
      """
SELECT 'quotationId' kind,q.id,q.quote_no number,q.id quotation_id,NULL mr_id,NULL po_id,NULL work_order_id,NULL invoice_id
FROM quotations q WHERE q.status='WON' AND (#{admin} OR (#{quoter} AND q.owner_id=#{actor}))
UNION ALL SELECT 'mrId',m.id,m.mr_no,m.quotation_id,m.id,NULL,NULL,NULL FROM material_requests m WHERE #{warehouse}
UNION ALL SELECT 'poId',p.id,p.po_no,m.quotation_id,m.id,p.id,NULL,NULL FROM purchase_orders p LEFT JOIN material_requests m ON m.id=p.mr_id WHERE #{warehouse}
UNION ALL SELECT 'workOrderId',o.id,o.order_no,m.quotation_id,o.mr_id,NULL,o.id,NULL FROM work_orders o
JOIN order_regions g ON g.id=o.id LEFT JOIN material_requests m ON m.id=o.mr_id
WHERE #{admin} OR (#{supervisor} AND g.region_code=#{region})
UNION ALL SELECT 'invoiceId',i.id,i.invoice_no,i.quotation_id,NULL,NULL,i.order_id,i.id FROM invoices i WHERE #{finance}
ORDER BY number
""")
  List<Source> sources(
      long actor,
      boolean admin,
      boolean quoter,
      boolean warehouse,
      boolean supervisor,
      String region,
      boolean finance);

  String SCOPE =
      """
 (#{admin} OR c.requested_by=#{actor} OR (#{supervisor} AND c.invoice_id IS NULL AND c.change_type<>'REFUND'
 AND c.work_order_id IN (SELECT id FROM order_regions WHERE region_code=#{region})))
""";

  @Select(
      "select c.*,q.quote_no quotation_no,m.mr_no,(select po_no from purchase_orders where"
          + " id=c.po_id) po_no,o.order_no work_order_no,i.invoice_no,  (select"
          + " json_arrayagg(json_object('time',l.created_at,'operator',usr.display_name,'status',l.after_data->>'$.status','note',l.after_data->>'$.resolutionNote'))"
          + " from audit_logs l join users usr on usr.id=l.user_id where l.entity='change_requests'"
          + " and l.entity_id=c.id) review_history,u.display_name requester_name,v.display_name"
          + " reviewer_name,a.name customer_name from change_requests c join users u on"
          + " u.id=c.requested_by left join users v on v.id=c.reviewed_by left join invoices i on"
          + " i.id=c.invoice_id left join work_orders o on o.id=c.work_order_id left join"
          + " quotations q on q.id=c.quotation_id left join material_requests m on m.id=c.mr_id"
          + " left join tenders t on t.id=m.tender_id left join contracts k on"
          + " k.id=coalesce(i.contract_id,o.contract_id,q.contract_id,t.contract_id) left join"
          + " customers a on a.id=k.customer_id where "
          + SCOPE
          + " order by c.id desc")
  List<ChangeRequest> visible(long actor, boolean admin, boolean supervisor, String region);

  @Select(
      "select count(case when c.status in ('PENDING','APPROVED') then 1 end) pending,count(case"
          + " when c.status in ('REJECTED','CLOSED') then 1 end) closed from change_requests c"
          + " where "
          + SCOPE)
  Changes counts(long actor, boolean admin, boolean supervisor, String region);

  @Select("select * from change_requests where id=#{id} for update")
  ChangeRequest lock(long id);
}
