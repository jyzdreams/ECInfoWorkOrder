package com.ec.workorder.modules.finance.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.ec.workorder.modules.finance.entity.Invoice;
import org.apache.ibatis.annotations.*;

@Mapper
public interface InvoiceMapper extends BaseMapper<Invoice> {
  @Select(
      "select b.amount from billing_periods b join maintenance_plans p on p.id=b.plan_id where"
          + " b.id=#{id} and p.contract_id=#{contract} for update of b")
  java.math.BigDecimal period(long id, long contract);

  @Select(
      "select coalesce(b.bill_to,c.name) billTo,coalesce(b.payment_terms,'C.O.D.') paymentTerms"
          + " from contracts k join customers c on c.id=k.customer_id left join billing_profiles b"
          + " on b.customer_id=c.id where k.id=#{contract}")
  java.util.Map<String, String> defaults(long contract);

  @Select("select coalesce(sum(net),0) from active_period_invoices where period_id=#{id}")
  java.math.BigDecimal periodNet(long id);

  @Select("select * from invoices where id=#{id} for update")
  Invoice lock(long id);

  @Update("update invoices set print_count=print_count+1 where id=#{id}")
  void printed(long id);

  @Select("select id from quotations where id=#{id} for update")
  Long lockQuote(long id);

  // 同一中单及其履约工单合并计算，红冲按净额回补。
  @Select(
      """
with sources as (
select q.contract_id,q.id quotation_id,o.id order_id,q.quote_no number,q.category source,v.total_amount ref,v.items_json
from quotations q join quotation_versions v on v.id=q.won_version_id
left join material_requests m on m.quotation_id=q.id
left join work_orders o on (o.quotation_id=q.id or (o.quotation_id is null and o.mr_id=m.id)) and o.order_type='P_NORMAL'
where q.status='WON' and q.category in ('P','MP')
union all
select o.contract_id,null,o.id,o.order_no,o.order_type,coalesce(a.amount,s.payment_amount,t.tender_amount),null
from work_orders o left join material_requests m on m.id=o.mr_id
left join tenders t on t.id=m.tender_id
left join dispatches d on d.order_id=o.id and d.status='SUBMITTED' and o.order_type='P_INSTANT'
left join service_reports s on s.dispatch_id=d.id left join instant_quotes a on a.report_id=s.id
where o.status='COMPLETED' and not exists(
select 1 from quotations q where q.id=coalesce(o.quotation_id,m.quotation_id) and q.status='WON' and q.category in ('P','MP'))
), sums as (
select x.*,coalesce((select sum(i.amount-coalesce(r.reversed,0)) from invoices i
left join finance_offsets r on r.target_type='INVOICE' and r.target_id=i.id
where i.quotation_id=x.quotation_id or i.order_id=x.order_id),0) issued from sources x)
select x.contract_id,k.contract_no,c.name customer_name,x.quotation_id,x.order_id,x.number,x.source,
x.ref reference_amount,x.issued,x.ref-x.issued remaining,
not exists(select 1 from completion_papers p where p.order_id=x.order_id)
and not exists(select 1 from dispatches d join service_reports sr on sr.dispatch_id=d.id where d.order_id=x.order_id) missing_docs,
x.items_json,null period_id,null due_date,c.id customer_id,coalesce((select date(created_at) from quotations where id=x.quotation_id),(select date(created_at) from work_orders where id=x.order_id)) source_date,null service_start,null service_end,null frequency,coalesce((select payment_terms from billing_profiles where customer_id=c.id),'C.O.D.') terms from sums x join contracts k on k.id=x.contract_id join customers c on c.id=k.customer_id
where (x.ref>x.issued or (x.ref is null and x.issued=0)) and not exists(select 1 from maintenance_plans p join billing_periods b on b.plan_id=p.id where p.work_order_id=x.order_id)
union all
select k.id,k.contract_no,c.name,null,null,concat(p.plan_no,' / ',b.seq),'PERIOD',b.amount,coalesce(t.net,0),b.amount-coalesce(t.net,0),0,null,b.id,b.due_date,c.id,b.start_date,b.start_date,b.end_date,p.cycle_description,coalesce((select payment_terms from billing_profiles where customer_id=c.id),'C.O.D.')
from billing_periods b join maintenance_plans p on p.id=b.plan_id join contracts k on k.id=p.contract_id join customers c on c.id=k.customer_id
left join (select period_id,sum(net) net from active_period_invoices group by period_id)t on t.period_id=b.id where coalesce(t.net,0)=0 order by number desc
""")
  java.util.List<com.ec.workorder.modules.finance.dto.FinanceForms.Pending> pending();

  @org.apache.ibatis.annotations.Select(
      "select x.*,k.customer_id,u.display_name operator_name,group_concat(distinct c.name order by"
          + " c.name separator ' / ') customer_name from invoices x join users u on"
          + " u.id=x.created_by join contracts k on k.id=x.contract_id join customers c on"
          + " c.id=k.customer_id group by x.id,u.display_name order by x.id desc")
  java.util.List<Invoice> named();
}
