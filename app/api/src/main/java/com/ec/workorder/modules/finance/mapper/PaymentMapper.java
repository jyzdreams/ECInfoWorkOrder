package com.ec.workorder.modules.finance.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.ec.workorder.modules.finance.entity.Payment;
import org.apache.ibatis.annotations.*;

@Mapper
public interface PaymentMapper extends BaseMapper<Payment> {
  @Select("select * from payments where id=#{id} for update")
  Payment lock(long id);

  @org.apache.ibatis.annotations.Select(
      "select x.*,(select receipt_no from receipt_numbers where payment_id=x.id)"
          + " receipt_no,u.display_name operator_name,group_concat(distinct c.name order by c.name"
          + " separator ' / ') customer_name from payments x join users u on u.id=x.created_by left"
          + " join payment_allocations a on a.payment_id=x.id left join invoices i on"
          + " i.id=a.invoice_id left join contracts k on k.id=i.contract_id left join customers c"
          + " on c.id=k.customer_id group by x.id,u.display_name order by x.id desc")
  java.util.List<Payment> named();
}
