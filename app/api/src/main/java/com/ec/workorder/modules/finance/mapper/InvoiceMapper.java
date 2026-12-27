package com.ec.workorder.modules.finance.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.ec.workorder.modules.finance.entity.Invoice;
import org.apache.ibatis.annotations.*;

@Mapper
public interface InvoiceMapper extends BaseMapper<Invoice> {
  @Select("select * from invoices where id=#{id} for update")
  Invoice lock(long id);

  @org.apache.ibatis.annotations.Select(
      "select x.*,u.display_name operator_name,group_concat(distinct c.name order by c.name"
          + " separator ' / ') customer_name from invoices x join users u on u.id=x.created_by join"
          + " contracts k on k.id=x.contract_id join customers c on c.id=k.customer_id group by"
          + " x.id,u.display_name order by x.id desc")
  java.util.List<Invoice> named();
}
