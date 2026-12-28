package com.ec.workorder.modules.maintenance.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.ec.workorder.modules.maintenance.dto.MaintenanceForms.*;
import com.ec.workorder.modules.maintenance.entity.Plan;
import java.util.List;
import org.apache.ibatis.annotations.*;

@Mapper
public interface PlanMapper extends BaseMapper<Plan> {
  @Select("select * from maintenance_plans where id=#{id} for update")
  Plan lock(long id);

  @Select("select * from maintenance_plans where work_order_id=#{id} for update")
  Plan lockOrder(long id);

  @Select(
      """
SELECT p.id,p.plan_no,c.contract_no,p.work_order_id,o.order_no,p.start_date,p.end_date,p.cycle_description,p.total_visits,
v.k completed_visits,p.group_id,
CASE WHEN v.k=p.total_visits THEN 'COMPLETED' WHEN DATE(UTC_TIMESTAMP() + INTERVAL 8 HOUR)>p.end_date THEN 'EXPIRED_INCOMPLETE' ELSE 'ACTIVE' END status,(select name from customers where id=c.customer_id) customer_name,(select display_name from users where id=p.created_by) operator_name,(select region_code from order_regions where id=o.id) region,(select max(service_report_id) from plan_visits where plan_id=p.id) latest_sr,(select sum(amount) from billing_periods where plan_id=p.id) amount
FROM maintenance_plans p JOIN contracts c ON c.id=p.contract_id JOIN work_orders o ON o.id=p.work_order_id
JOIN (SELECT plan_id,count(service_report_id) k FROM plan_visits GROUP BY plan_id) v ON v.plan_id=p.id
WHERE (#{region} IS NULL OR o.id IN (SELECT id FROM order_regions WHERE region_code=#{region})) AND (#{id} IS NULL OR p.id=#{id}) ORDER BY p.id DESC
""")
  List<Row> rows(Long id, String region);

  @Select(
      """
SELECT v.id,v.visit_no,v.scheduled_date,v.status,v.dispatch_id,d.status dispatch_status,u.display_name technician_name,d.start_at,
v.service_report_id,s.submitted_at,(select min(quote_no) from quotations where source_sr_id=s.id) quote_no,(select id from quotations where source_sr_id=s.id order by quote_no limit 1) quote_id,s.missing_signature
FROM plan_visits v LEFT JOIN dispatches d ON d.id=v.dispatch_id LEFT JOIN users u ON u.id=d.technician_id
LEFT JOIN service_reports s ON s.id=v.service_report_id WHERE v.plan_id=#{id} ORDER BY v.visit_no
""")
  List<Period> periods(long id);

  @Select(
      """
SELECT m.id mr_id,m.mr_no,m.status mr_status,o.order_no,o.status order_status,p.id paper_id,o.id order_id
FROM work_orders o JOIN material_requests m ON m.id=o.mr_id LEFT JOIN completion_papers p ON p.order_id=o.id
WHERE o.group_id=#{groupId} AND o.order_type='P_NORMAL' AND o.parent_order_id IS NULL
""")
  Repair repair(String groupId);

  @Select(
      """
SELECT m.id,m.mr_no FROM material_requests m LEFT JOIN quotations q ON q.id=m.quotation_id
LEFT JOIN tenders t ON t.id=m.tender_id LEFT JOIN work_orders o ON o.mr_id=m.id AND o.parent_order_id IS NULL
WHERE coalesce(t.contract_id,q.contract_id)=#{contract} AND o.group_id IS NULL
AND (#{region} IS NULL OR o.id IS NULL OR o.id IN (SELECT id FROM order_regions WHERE region_code=#{region})) AND (q.status='WON' OR t.status='WON') ORDER BY m.id DESC
""")
  List<Option> options(long contract, String region);

  @Select("select id from work_orders where mr_id=#{id} and parent_order_id is null for update")
  Long mainOrder(long id);

  @Select("select region_code from users where id=#{actor}")
  String region(long actor);
}
