package com.ec.workorder.modules.finance.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.ec.workorder.modules.finance.entity.Allocation;
import org.apache.ibatis.annotations.*;

@Mapper
public interface AllocationMapper extends BaseMapper<Allocation> {
  @Select("select * from payment_allocations where id=#{id} for update")
  Allocation lock(long id);
}
