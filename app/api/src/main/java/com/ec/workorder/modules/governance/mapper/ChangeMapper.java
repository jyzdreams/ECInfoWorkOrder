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
UNION ALL SELECT 'poId',p.id,p.po_no,m.quotation_id,m.id,p.id,NULL,NULL FROM purchase_orders p JOIN material_requests m ON m.id=p.mr_id WHERE #{warehouse}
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

  @Select("select c.* from change_requests c where " + SCOPE + " order by c.id desc")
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
