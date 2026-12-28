package com.ec.workorder.modules.finance.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.ec.workorder.modules.finance.entity.Reversal;
import org.apache.ibatis.annotations.*;

@Mapper
public interface ReversalMapper extends BaseMapper<Reversal> {
  @org.apache.ibatis.annotations.Select(
      "select x.*,u.display_name operator_name,group_concat(distinct c.name order by c.name"
          + " separator ' / ') customer_name from finance_reversals x join users u on"
          + " u.id=x.operator_id left join payment_allocations a on (x.target_type='ALLOCATION' and"
          + " a.id=x.target_id) or (x.target_type='PAYMENT' and a.payment_id=x.target_id) left join"
          + " invoices i on i.id=if(x.target_type='INVOICE',x.target_id,a.invoice_id) left join"
          + " contracts k on k.id=i.contract_id left join customers c on c.id=k.customer_id group"
          + " by x.id,u.display_name order by x.id desc")
  java.util.List<Reversal> named();
}
