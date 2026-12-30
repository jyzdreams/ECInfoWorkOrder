package com.ec.workorder.modules.field.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.ec.workorder.modules.field.dto.FieldForms.*;
import com.ec.workorder.modules.field.entity.WorkOrder;
import java.util.List;
import org.apache.ibatis.annotations.*;

@Mapper
public interface WorkOrderMapper extends BaseMapper<WorkOrder> {
  @Select("select c.region from contracts k join customers c on c.id=k.customer_id where k.id=#{id}")
  String contractRegion(long id);

  @Select("select exists(select 1 from maintenance_plans where work_order_id=#{id})")
  boolean planned(long id);

  @Select(
      """
SELECT c.id call_id,NULL mr_id,c.call_no source_no,k.contract_no FROM calls c JOIN contracts k ON k.id=c.contract_id
WHERE (#{region} IS NULL OR c.region_code=#{region}) AND c.status='ROUTED_DISPATCH' AND c.supervisor_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM work_orders WHERE call_id=c.id AND parent_order_id IS NULL)
UNION ALL
SELECT NULL,m.id,m.mr_no,k.contract_no FROM material_requests m LEFT JOIN quotations q ON q.id=m.quotation_id AND q.won_version_id=m.won_version_id
LEFT JOIN tenders t ON t.id=m.tender_id AND t.status='WON'
JOIN contracts k ON k.id=coalesce(t.contract_id,q.contract_id,m.manual_contract_id) WHERE (q.status='WON' OR t.id IS NOT NULL OR m.manual_contract_id is not null) AND NOT EXISTS(SELECT 1 FROM work_orders WHERE mr_id=m.id AND parent_order_id IS NULL)
""")
  List<Option> sources(String region);

  @Select(
      "SELECT contract_id,region_code FROM calls WHERE id=#{id} AND status='ROUTED_DISPATCH' AND"
          + " supervisor_id IS NOT NULL FOR UPDATE")
  Origin call(long id);

  @Select(
      """
SELECT coalesce(t.contract_id,q.contract_id,m.manual_contract_id) contract_id,NULL region_code FROM material_requests m
LEFT JOIN tenders t ON t.id=m.tender_id AND t.status='WON'
LEFT JOIN quotations q ON m.quotation_id=q.id AND m.won_version_id=q.won_version_id
WHERE m.id=#{id} AND (t.contract_id IS NOT NULL OR q.status='WON' OR m.manual_contract_id is not null) FOR UPDATE OF m
""")
  Origin mr(long id);

  @Select(
      """
SELECT o.id,o.order_no,k.contract_no,o.status,s.id stage_id,s.name stage_name,s.status stage_status,o.order_type,(select mp.id from maintenance_plans mp where mp.work_order_id=o.id) plan_id,(select name from customers where id=k.customer_id) customer_name,(select display_name from users where id=o.created_by) operator_name,o.call_id,o.mr_id,o.parent_order_id,coalesce(o.problem,ca.description),g.region_code,
 (select max(a.reason) from json_table(c.addresses_json,'$[*]' columns(addr varchar(500) path '$.address',en varchar(500) path '$.addressEn',blocked boolean path '$.noPhoto',reason varchar(500) path '$.reason')) a
 where a.blocked=1 and trim(coalesce(ca.address_snap,c.address)) in (trim(a.addr),nullif(trim(a.en),''))) photo_warning
FROM work_orders o JOIN contracts k ON k.id=o.contract_id JOIN customers c on c.id=k.customer_id LEFT JOIN calls ca ON ca.id=o.call_id LEFT JOIN order_regions g on g.id=o.id LEFT JOIN work_stages s ON s.mr_id=o.mr_id
WHERE (#{region} IS NULL OR o.id IN (SELECT id FROM order_regions WHERE region_code=#{region})) ORDER BY o.id DESC,s.seq
""")
  List<OrderView> orders(String region);

  @Select("SELECT * FROM work_orders WHERE id=#{id} FOR UPDATE")
  WorkOrder lock(long id);

  @Select(
      "select o.*,c.name customer_name,u.display_name operator_name from work_orders o join"
          + " contracts k on k.id=o.contract_id join customers c on c.id=k.customer_id join users u"
          + " on u.id=o.created_by where o.id=#{id}")
  WorkOrder named(long id);

  @Select("SELECT mr_id,status FROM work_stages WHERE id=#{id} FOR UPDATE")
  Phase phase(long id);

  @Update("UPDATE work_stages SET status='IN_PROGRESS' WHERE id=#{id}")
  void begin(long id);
}
