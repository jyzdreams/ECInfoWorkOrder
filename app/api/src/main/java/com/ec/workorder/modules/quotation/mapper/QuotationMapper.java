package com.ec.workorder.modules.quotation.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.ec.workorder.modules.quotation.entity.Quotation;
import org.apache.ibatis.annotations.*;

@Mapper
public interface QuotationMapper extends BaseMapper<Quotation> {
  @Select(
      "select exists(select 1 from service_reports s join dispatches d on d.id=s.dispatch_id join"
          + " work_orders o on o.id=d.order_id where s.id=#{id} and o.contract_id=#{contract} and"
          + " s.need_quote=1 and (s.report_type<>'P_INSTANT' or o.parent_order_id is not null))")
  boolean quotable(long id, long contract);

  @Select(
      """
select c.id,c.contract_no,u.name,u.region,u.customer_type from contracts c join customers u on u.id=c.customer_id
where u.enabled=1 and (c.contract_no like #{term} escape '!' or u.name like #{term} escape '!')
order by c.id desc limit 50
""")
  java.util.List<com.ec.workorder.modules.quotation.dto.Forms.ContractOption> options(String term);

  @Select(
      """
select q.*,c.customer_type,c.region,(select call_no from calls where id=q.source_call_id) call_no,k.contract_no,c.name customer_name,u.display_name owner_name,d.order_id source_order_id,s.submitted_at source_submitted_at,o.order_no source_order_no
from quotations q join contracts k on k.id=q.contract_id join customers c on c.id=k.customer_id
left join users u on u.id=q.owner_id left join service_reports s on s.id=q.source_sr_id
left join dispatches d on d.id=s.dispatch_id left join work_orders o on o.id=d.order_id where q.id=#{id}
""")
  Quotation detail(long id);

  @Select("select * from quotations where id=#{id} for update")
  Quotation lock(long id);

  @Select("select id from contracts where id=#{id} for share")
  Long contract(long id);

  @Select("select contract_id from calls where id=#{id} and status='ROUTED_QUOTE' for update")
  Long routed(long id);

  @Select(
      """
select a.*,x.name customer_name,x.customer_type,x.region,ca.call_no,(select total_amount from quotation_versions where quotation_id=a.id order by version_no desc limit 1) latest_amount,c.contract_no,u.display_name owner_name,m.mr_no,m.id mr_id,m.status mr_status from quotations a join contracts c on c.id=a.contract_id
join customers x on x.id=c.customer_id left join calls ca on ca.id=a.source_call_id left join users u on u.id=a.owner_id left join material_requests m on m.quotation_id=a.id
where a.id < #{before} and (#{scope}='all' or (#{scope}='mine' and a.owner_id=#{actor}) or (#{scope}='pool' and a.owner_id is null and a.status='OPEN_POOL'))
and (#{status}='' or a.status=#{status}) and (x.name like #{term} escape '!' or a.title like #{term} escape '!' or a.quote_no like #{term} escape '!' or c.contract_no like #{term} escape '!')
order by a.id desc limit 50
""")
  java.util.List<Quotation> search(
      long actor, String scope, String status, String term, long before);
}
