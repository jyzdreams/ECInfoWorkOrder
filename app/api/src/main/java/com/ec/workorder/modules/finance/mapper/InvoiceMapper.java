package com.ec.workorder.modules.finance.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.ec.workorder.modules.finance.entity.Invoice;
import org.apache.ibatis.annotations.*;

@Mapper
public interface InvoiceMapper extends BaseMapper<Invoice> {
  @Select("select * from invoices where id=#{id} for update")
  Invoice lock(long id);
}
