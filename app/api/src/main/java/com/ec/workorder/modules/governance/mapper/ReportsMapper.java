package com.ec.workorder.modules.governance.mapper;

import com.ec.workorder.modules.governance.dto.GovernanceForms.*;
import java.util.List;
import org.apache.ibatis.annotations.*;

@Mapper
public interface ReportsMapper {
  // [F35] 统计直接使用岗位范围，不能接受客户端的用户、区域或角色。
  @Select(
      """
SELECT count(*) total,count(if(status='PENDING_ROUTE',1,null)) pending,count(if(status='CLOSED_ON_SPOT',1,null)) closed,
count(if(status='ROUTED_QUOTE',1,null)) quoted,count(if(status='ROUTED_DISPATCH',1,null)) dispatched,count(if(priority='URGENT',1,null)) urgent
FROM calls
""")
  Calls calls();

  @Select(
      """
SELECT count(if(status='PENDING_BID',1,null)) pending,count(if(status='SUBMITTED',1,null)) submitted,count(if(status='WON',1,null)) won,
count(if(status='LOST',1,null)) lost,count(if(status='CANCELLED',1,null)) cancelled,count(if(status='NO_BID',1,null)) no_bid FROM tenders
""")
  Tender tenders();

  @Select(
      """
SELECT count(if(status='OPEN_POOL',1,null)) pool,count(if(status in ('IN_PROGRESS','CLIENT_ACCEPTED'),1,null)) following,
count(if(status='WON',1,null)) won,count(if(status='LOST_CLOSED',1,null)) lost,
coalesce(round(100*count(if(status='WON',1,null))/nullif(count(if(status in ('WON','LOST_CLOSED'),1,null)),0),2),0) conversion
FROM quotations WHERE #{admin} OR owner_id=#{actor} OR (owner_id is null and status='OPEN_POOL')
""")
  Quotes quotes(long actor, boolean admin);

  @Select(
      """
SELECT count(if(o.status='IN_PROGRESS',1,null)) active,count(if(o.status='BLOCKED_REQUEUE',1,null)) blocked,
count(if(o.status='COMPLETED',1,null)) completed,
count(if(p.status<>'COMPLETED' and p.end_date>=date(utc_timestamp()+interval 8 hour),1,null)) maintaining,
count(if(p.status<>'COMPLETED' and p.end_date<date(utc_timestamp()+interval 8 hour),1,null)) expired
FROM work_orders o JOIN order_regions g ON g.id=o.id LEFT JOIN maintenance_plans p ON p.work_order_id=o.id
WHERE #{admin} OR g.region_code=#{region}
""")
  Field field(boolean admin, String region);

  @Select(
      """
SELECT count(if(status='STARTED',1,null)) active,count(if(status='BLOCKED_REQUEUE',1,null)) blocked,
count(if(status='SUBMITTED',1,null)) completed,0 maintaining,0 expired FROM dispatches WHERE technician_id=#{actor}
""")
  Field personal(long actor);

  @Select(
      """
SELECT (select count(*) from material_requests where status='PENDING_CHECK') pending,
(select count(*) from material_requests where status='PREPARING') preparing,
(select count(*) from purchase_orders where status='PARTIAL_LOCKED') partial,
(select count(distinct l.release_id) from release_lines l where l.released_qty>coalesce((select sum(i.issued_qty) from material_issues i where i.release_line_id=l.id),0)) awaiting_issue,
(select count(*) from material_returns) return_count
""")
  Warehouse warehouse();

  // [F34] 仅提供只读动作索引和变更结论，不暴露整份业务快照。
  @Select(
      """
SELECT a.id,u.display_name,a.action,a.entity,a.entity_id,a.created_at,
case when a.entity='change_requests' then coalesce(a.after_data->>'$.resolutionNote',a.after_data->>'$.summary') end note
FROM audit_logs a JOIN users u on u.id=a.user_id ORDER BY a.id DESC LIMIT 100
""")
  List<Audit> audit();
}
