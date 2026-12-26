package com.ec.workorder.modules.finance.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.ec.workorder.modules.finance.entity.Payment;
import org.apache.ibatis.annotations.*;

@Mapper
public interface PaymentMapper extends BaseMapper<Payment> {
  @Select("select * from payments where id=#{id} for update")
  Payment lock(long id);
}
