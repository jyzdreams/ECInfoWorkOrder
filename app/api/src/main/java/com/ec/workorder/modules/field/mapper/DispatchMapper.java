package com.ec.workorder.modules.field.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.ec.workorder.modules.field.dto.FieldForms.*;
import com.ec.workorder.modules.field.entity.Dispatch;
import java.time.LocalDate;
import java.util.List;
import org.apache.ibatis.annotations.*;

@Mapper
public interface DispatchMapper extends BaseMapper<Dispatch> {
  // [F34] 空区域主管默认拒绝；全局授权或非主管由各自权限另行校验。
  @Select("select region_code from users where id=#{id}")
  String region(long id);

  @Select("select count(*) from order_regions where id=#{id} and region_code=#{region}")
  int inRegion(long id, String region);

  default String scope(long actor) {
    if (!role(actor, "SUPERVISOR") || role(actor, "ADMIN")) return null;
    String value = region(actor);
    if (value == null || value.isBlank())
      throw new com.ec.workorder.common.BizException(
          org.springframework.http.HttpStatus.FORBIDDEN, "REGION_FORBIDDEN");
    return value;
  }

  default boolean visible(long actor, long id) {
    String region = scope(actor);
    return region == null || inRegion(id, region) > 0;
  }

  // [F26] 只汇总当前期次有效派工，旧受阻记录不覆盖补派。
  @Select(
      """
select case when sum(d.status='BLOCKED_REQUEUE')>0 then 'BLOCKED_REQUEUE'
when sum(d.status='STARTED')>0 then 'IN_PROGRESS' else 'SCHEDULED' end
from plan_visits v join dispatches d on d.id=v.dispatch_id where v.work_order_id=#{id}
""")
  String maintenanceStatus(long id);

  @Select("select region_code from users where id=#{id} for update")
  String lockTechnician(long id);

  @Select(
      "SELECT EXISTS(SELECT 1 FROM user_roles ur JOIN roles r ON r.id=ur.role_id WHERE"
          + " ur.user_id=#{id} AND r.code=#{role} AND exists(select 1 from users where id=#{id} and"
          + " enabled))")
  boolean role(long id, String role);

  @Select(
      """
SELECT u.id,u.display_name,u.region_code,(select count(*) from dispatches d where d.technician_id=u.id and d.status<>'CANCELLED' and date(d.start_at)=date(utc_timestamp()+interval 8 hour)) today_count,u.technician_skills,u.phone,u.email,ifnull(u.leave_until>=date(utc_timestamp()+interval 8 hour),false) on_leave FROM users u JOIN user_roles ur ON ur.user_id=u.id JOIN roles r ON r.id=ur.role_id
WHERE u.enabled AND r.code='TECHNICIAN' AND u.display_name LIKE CONCAT('%',#{q},'%') ORDER BY u.id
""")
  List<Technician> technicians(String q);

  @Select("SELECT * FROM dispatches WHERE id=#{id} FOR UPDATE")
  Dispatch lock(long id);

  @Select(
      """
SELECT d.id,d.order_id,d.stage_id,d.technician_id,u.display_name technician_name,k.contract_no,c.name customer_name,coalesce(ca.contact_snap,c.contact),coalesce(ca.phone_snap,c.phone),coalesce(ca.address_snap,c.address),
o.order_no,s.name stage_name,s.status stage_status,d.start_at,d.end_at,d.status,d.blocked_reason,o.order_type,o.status order_status,coalesce(o.problem,ca.description),if(o.urgent,'URGENT','NORMAL') priority,coalesce(sr.paid_on_site,0) paid_on_site,o.parent_order_id,d.visit_id,v.visit_no,p.total_visits,
(select count(*) from plan_visits pv where pv.plan_id=p.id and pv.service_report_id is not null) completed_visits,p.plan_no,v.scheduled_date,(select display_name from users where id=d.supervisor_id) operator_name,
 (select max(a.reason) from json_table(c.addresses_json,'$[*]' columns(addr varchar(500) path '$.address',en varchar(500) path '$.addressEn',blocked boolean path '$.noPhoto',reason varchar(500) path '$.reason')) a
 where a.blocked=1 and trim(coalesce(ca.address_snap,c.address)) in (trim(a.addr),nullif(trim(a.en),''))) photo_warning
FROM dispatches d JOIN work_orders o ON o.id=d.order_id JOIN contracts k ON k.id=o.contract_id JOIN customers c ON c.id=k.customer_id
LEFT JOIN calls ca ON ca.id=o.call_id JOIN users u ON u.id=d.technician_id LEFT JOIN work_stages s ON s.id=d.stage_id
LEFT JOIN plan_visits v ON v.id=d.visit_id LEFT JOIN maintenance_plans p ON p.id=v.plan_id
LEFT JOIN service_reports sr ON sr.dispatch_id=d.id
WHERE d.status<>'CANCELLED' AND (#{region} IS NULL OR o.id IN (SELECT id FROM order_regions WHERE region_code=#{region})) AND (#{id} IS NULL OR d.id=#{id}) AND (#{tech} IS NULL OR d.technician_id=#{tech})
AND (#{dateFrom} IS NULL OR d.start_at>=#{dateFrom}) AND (#{dateTo} IS NULL OR d.start_at<DATE_ADD(#{dateTo},INTERVAL 1 DAY))
ORDER BY d.start_at,d.id
""")
  List<Task> tasks(Long id, Long tech, LocalDate dateFrom, LocalDate dateTo, String region);
}
