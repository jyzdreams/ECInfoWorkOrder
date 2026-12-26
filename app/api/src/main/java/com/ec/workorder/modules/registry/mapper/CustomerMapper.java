package com.ec.workorder.modules.registry.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.ec.workorder.modules.registry.entity.CustomerEntity;
import org.apache.ibatis.annotations.*;

// [F01] 客户单表增删改查使用 BaseMapper。
@Mapper
public interface CustomerMapper extends BaseMapper<CustomerEntity> {
  // [F01] 写入前锁定客户，保证审计前值与操作一致。
  @Select("SELECT * FROM customers WHERE id=#{id} FOR UPDATE")
  CustomerEntity lock(long id);
}
