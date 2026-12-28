package com.ec.workorder.modules.notice.mapper;

import com.ec.workorder.modules.notice.dto.NoticeForms.*;
import java.util.List;
import org.apache.ibatis.annotations.*;

@Mapper
public interface NoticeMapper {
  @Select(
      "select id,event_type,title,body,target_module,target_id,is_read,created_at from"
          + " notifications where recipient_user_id=#{actor} order by id desc")
  List<Notice> list(long actor);

  @Update(
      "update notifications set is_read=1 where recipient_user_id=#{actor} and (#{id} is null or"
          + " id=#{id})")
  int read(long actor, Long id);

  @Select(
      "select u.display_name,group_concat(r.code order by r.code)"
          + " roles,u.region_code,u.employee_no,u.phone,u.email,(select display_name from users"
          + " where id=u.manager_id) manager_name,u.last_login_at from users u join user_roles ur"
          + " on ur.user_id=u.id join roles r on r.id=ur.role_id where u.id=#{actor} group by u.id")
  Profile profile(long actor);

  String ADD =
      "insert into"
          + " notifications(recipient_user_id,recipient_role,event_type,title,body,target_module,target_id)"
          + " ";
  String USERS = " join user_roles ur on true join roles r on r.id=ur.role_id ";

  @Insert(
      ADD
          + """
select ur.user_id,r.code,'CALL_QUOTE','新报价待认领',q.quote_no,'quotes',q.id from quotations q
"""
          + USERS
          + " where r.code='QUOTER' and q.source_call_id=#{id} union all select"
          + " supervisor_id,'SUPERVISOR','CALL_DISPATCH','新派工待处理',call_no,'dispatch',id from calls"
          + " where id=#{id} and status='ROUTED_DISPATCH'")
  void route(long id);

  @Insert(
      ADD
          + "select ur.user_id,min(r.code),'WIN','报价已中单',q.quote_no,'quotes',q.id from quotations q"
          + " "
          + USERS
          + " join contracts k on k.id=q.contract_id join customers c on c.id=k.customer_id join"
          + " users u on u.id=ur.user_id left join calls ca on ca.id=q.source_call_id left join"
          + " tenders t on t.id=q.source_tender_id where q.id=#{id} and u.enabled and (r.code in"
          + " ('WAREHOUSE','FINANCE','CS') or (r.code='SUPERVISOR' and"
          + " u.region_code=coalesce(ca.region_code,t.region_code,c.region))) group by"
          + " ur.user_id,q.id")
  void win(long id);

  @Insert(
      ADD
          + """
select ur.user_id,min(r.code),#{event},if(#{event}='TENDER_WON','标书已中标','中标报价待认领'),coalesce(q.quote_no,t.tender_no),if(q.id is null,'tenders','quotes'),#{id}
from tenders t join customers c on c.id=t.customer_id left join quotations q on #{event}='TENDER_QUOTE' and q.id=#{id} and q.source_tender_id=t.id
join user_roles ur on true join users u on u.id=ur.user_id join roles r on r.id=ur.role_id
where ((#{event}='TENDER_WON' and t.id=#{id}) or q.id is not null) and u.enabled and (r.code='QUOTER' or (r.code='SUPERVISOR' and u.region_code=coalesce(t.region_code,c.region)))
group by ur.user_id,t.id,q.id,q.quote_no
""")
  void tender(String event, long id);

  @Insert(
      ADD
          + """
select distinct recipient,role_code,'RELEASE','物料已放行',mr_no,'warehouse',mr_id from (
select u.id recipient,r.code role_code,m.mr_no,m.id mr_id,
dense_rank() over(order by case when exists(select 1 from work_orders o left join dispatches d on d.order_id=o.id and (d.stage_id=s.id or d.stage_id is null) where o.mr_id=m.id and u.id in (o.created_by,d.supervisor_id)) then 1
when u.region_code=coalesce(nullif(t.region_code,''),nullif(c.region,'')) then 2 else 3 end) priority_rank
from material_releases b join work_stages s on s.id=b.stage_id join material_requests m on m.id=s.mr_id
left join quotations q on q.id=m.quotation_id left join tenders t on t.id=m.tender_id
left join contracts k on k.id=coalesce(m.manual_contract_id,q.contract_id,t.contract_id)
left join customers c on c.id=coalesce(k.customer_id,t.customer_id)
join users u on u.enabled=1 join user_roles ur on ur.user_id=u.id join roles r on r.id=ur.role_id
where b.id=#{id} and (r.code='SUPERVISOR' or (r.code='ADMIN' and exists(select 1 from work_orders o where o.mr_id=m.id and o.created_by=u.id)))
) ranked where priority_rank=1
""")
  void release(long id);

  @Insert(
      ADD
          + """
select ur.user_id,min(r.code),#{action},if(#{action}='SR_SUBMIT','师傅已交服务单','师傅已交完工纸'),o.order_no,'dispatch',o.id
from work_orders o join order_regions g on g.id=o.id
"""
          + USERS
          + """
 join users u on u.id=ur.user_id
where o.id=#{orderId} and (r.code='FINANCE' or (r.code='SUPERVISOR' and u.region_code=g.region_code
and (u.id=o.created_by or exists(select 1 from dispatches d where d.order_id=o.id and d.supervisor_id=u.id))))
group by ur.user_id,o.id
""")
  void completed(String action, long orderId);

  @Insert(
      ADD
          + "select ur.user_id,min(r.code),'CHANGE_REQUEST','异常申请待处理',c.request_no,'reports',c.id"
          + " from change_requests c "
          + USERS
          + " join users u on u.id=ur.user_id left join order_regions g on g.id=c.work_order_id"
          + " where c.id=#{id} and (r.code='ADMIN' or (r.code='SUPERVISOR' and"
          + " g.region_code=u.region_code and c.invoice_id is null)) group by ur.user_id,c.id")
  void change(long id);

  String CUSTOMER =
      " join contracts k on k.id=x.contract_id join customers a on a.id=k.customer_id ";

  @Select(
      "select 'calls' module,x.id,x.call_no number,x.status,a.name"
          + " customer_name,x.created_at,k.contract_no,left(x.description,60) summary from calls x "
          + CUSTOMER
          + " where a.id=#{id} and (#{region} is null or x.region_code=#{region}) union all select"
          + " 'quotes',x.id,x.quote_no,x.status,a.name,x.created_at,k.contract_no,x.category from"
          + " quotations x "
          + CUSTOMER
          + " where a.id=#{id} order by id desc")
  List<Link> related(long id, String region);

  @Select(
      "select 'calls' module,x.id,x.call_no number,x.status,a.name"
          + " customer_name,x.created_at,k.contract_no,left(x.description,60) summary from calls x "
          + CUSTOMER
          + " where x.id=#{id} and #{module}='calls' and (#{region} is null or"
          + " x.region_code=#{region}) union all select"
          + " 'quotes',x.id,x.quote_no,x.status,a.name,x.created_at,k.contract_no,x.category from"
          + " quotations x "
          + CUSTOMER
          + " where x.id=#{id} and #{module}='quotes'")
  Link summary(String module, long id, String region);

  @Select(
      """
select call_no from calls where id=#{id} and #{module}='calls' and (#{region} is null or region_code=#{region})
union all select quote_no from quotations where id=#{id} and #{module}='quotes'
union all select tender_no from tenders where id=#{id} and #{module}='tenders'
union all select mr_no from material_requests where id=#{id} and #{module}='warehouse'
union all select order_no from work_orders where id=#{id} and #{module}='dispatch'
union all select invoice_no from invoices where id=#{id} and #{module}='finance'
""")
  String number(String module, long id, String region);

  @Select("select id from quotations where source_call_id=#{id}")
  Long quote(long id);

  @Select("select id from work_orders where call_id=#{id} and parent_order_id is null")
  Long job(long id);
}
