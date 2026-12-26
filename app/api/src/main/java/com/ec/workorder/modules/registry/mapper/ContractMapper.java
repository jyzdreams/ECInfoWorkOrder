package com.ec.workorder.modules.registry.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.ec.workorder.modules.registry.dto.ContractVO;
import com.ec.workorder.modules.registry.entity.ContractEntity;
import org.apache.ibatis.annotations.*;

// [F02] 合同单表增删改查使用 BaseMapper。
@Mapper
public interface ContractMapper extends BaseMapper<ContractEntity> {
  // [F02] 写入前锁定合同，保证审计前值与操作一致。
  @Select("SELECT * FROM contracts WHERE id=#{id} FOR UPDATE")
  ContractEntity lock(long id);

  // [F02] 按合同游标联查客户，单页最多五十条。
  java.util.List<ContractVO> search(@Param("term") String term, @Param("before") long before);
}
