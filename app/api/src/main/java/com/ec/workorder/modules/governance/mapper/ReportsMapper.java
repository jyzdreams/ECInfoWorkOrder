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

  // [F34] 审计快照仅向 audit.read 开放。
  @Select(
      """
SELECT a.id,u.display_name,a.action,a.entity,a.entity_id,a.created_at,
case when a.entity='change_requests' then coalesce(a.after_data->>'$.resolutionNote',a.after_data->>'$.summary') end note,cast(a.before_data as char) before_data,cast(a.after_data as char) after_data
FROM audit_logs a JOIN users u on u.id=a.user_id ORDER BY a.id DESC LIMIT 100
""")
  List<Audit> audit();

  @Select(
      """
WITH RECURSIVE days AS (SELECT date(utc_timestamp()+interval 8 hour)-interval 6 day dt,0 n UNION ALL SELECT dt+interval 1 day,n+1 FROM days WHERE n<6)
SELECT cast(dt as char) dt,
(select count(*) from calls where #{cs} and created_at>=dt and created_at<dt+interval 1 day) calls,
(select count(*) from work_orders o join order_regions g on g.id=o.id where #{field} and (#{all} or g.region_code=#{region}) and o.created_at>=dt and o.created_at<dt+interval 1 day) orders from days order by dt
""")
  List<java.util.Map<String, Object>> trend(boolean cs, boolean field, boolean all, String region);

  @Select(
      """
WITH scoped AS (select o.id,o.status,o.order_type,g.region_code from work_orders o join order_regions g on g.id=o.id where #{all} or g.region_code=#{region})
select '状态' kind,status label,count(*) total from scoped group by status
union all select '类型',order_type,count(*) from scoped group by order_type
union all select '区域',regions.code,count(s.id) from (
 select coalesce(region_code,'—') code from scoped union select region_code from users where enabled and region_code is not null and (#{all} or region_code=#{region})
) regions left join scoped s on coalesce(s.region_code,'—')=regions.code group by regions.code
""")
  List<java.util.Map<String, Object>> distribution(boolean all, String region);

  @Select(
      """
select distinct o.id,o.order_no number,o.status,exists(select 1 from dispatches d join service_reports s on s.dispatch_id=d.id where d.order_id=o.id and s.missing_signature) unsignedSr
from work_orders o join order_regions g on g.id=o.id where #{all} or g.region_code=#{region} having status<>'COMPLETED' or unsignedSr
""")
  List<java.util.Map<String, Object>> alerts(boolean all, String region);

  @Select("select name from engineering_areas order by seq")
  List<String> areas();

  @Select(
      """
WITH ticket_source AS (
 select o.id,o.order_no number,o.status,o.order_type kind,c.name customer,
 coalesce(nullif(trim(o.region_code),''),nullif(trim(c.region),''),nullif(trim(g.region_code),'')) raw_area,
 exists(select 1 from dispatches d join service_reports s on s.dispatch_id=d.id where d.order_id=o.id and s.missing_signature) unsignedSr,
 (o.order_type='M' and o.status<>'COMPLETED' and not exists(select 1 from maintenance_plans mp where mp.work_order_id=o.id and nullif(mp.cycle_description,'') is not null)) missingMaintenance
 from work_orders o join order_regions g on g.id=o.id join contracts k on k.id=o.contract_id join customers c on c.id=k.customer_id
 where #{all} or g.region_code=#{region}
)
select t.id,t.number,t.status,t.kind,coalesce(area.name,t.raw_area,'—') area,t.customer,t.unsignedSr,t.missingMaintenance
from ticket_source t
left join sys_dicts region_dict on region_dict.category='REGION' and region_dict.item_code=t.raw_area
left join engineering_areas area on
 area.name=t.raw_area or area.name=region_dict.name_cn or area.name=region_dict.name_hk or
 lower(replace(area.name,'區','区'))=lower(replace(case
   when upper(trim(t.raw_area)) in ('AREA1','HK','港島','港岛','港島區','港岛区','香港','香港島','香港岛','1區','1区') then '1区'
   when upper(trim(t.raw_area)) in ('AREA2','KLN','九龍','九龙','九龍區','九龙区','2區','2区') then '2区'
   when upper(trim(t.raw_area)) in ('AREA3','NT','新界','3區','3区') then '3区'
   when upper(trim(t.raw_area)) in ('AREA4','4區','4区') then '4区'
   when upper(trim(t.raw_area)) in ('AREA5','5區','5区') then '5区'
   when upper(trim(t.raw_area)) in ('AREA6','6區','6区') then '6区'
   when upper(trim(t.raw_area)) in ('AREA7','7區','7区') then '7区'
   when upper(trim(t.raw_area)) in ('AREA7A','7A區','7A区') then '7A区'
   when upper(trim(t.raw_area)) in ('AREA8','8區','8区') then '8区'
   else t.raw_area end,'區','区'))
order by t.id desc
""")
  List<java.util.Map<String, Object>> tickets(boolean all, String region);

  @Select(
      """
select c.id customerId,c.name,count(*) offers,sum(q.status in ('WON','LOST_CLOSED')) decided,sum(q.status='WON') won,round(sum(q.status='WON')*100/nullif(sum(q.status in ('WON','LOST_CLOSED')),0),2) rate
from quotations q join contracts k on k.id=q.contract_id join customers c on c.id=k.customer_id
where (#{all} or q.owner_id=#{actor}) group by c.id,c.name
""")
  List<java.util.Map<String, Object>> conversion(boolean all, long actor);
}
