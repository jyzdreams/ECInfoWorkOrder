package com.ec.workorder.modules.registry.entity;

import com.baomidou.mybatisplus.annotation.*;
import com.fasterxml.jackson.databind.PropertyNamingStrategies.SnakeCaseStrategy;
import com.fasterxml.jackson.databind.annotation.JsonNaming;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@JsonNaming(SnakeCaseStrategy.class)
@TableName("contracts")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class ContractEntity {
  @TableId(type = IdType.AUTO)
  private Long id;

  private Long customerId;
  private String contractNo;

  @TableField(updateStrategy = FieldStrategy.ALWAYS)
  private String ecaCode;

  @TableField(updateStrategy = FieldStrategy.ALWAYS)
  private String legacyNo;

  @TableField(updateStrategy = FieldStrategy.ALWAYS)
  private Long contactId;

  public ContractEntity(
      Long id, Long customerId, String contractNo, String ecaCode, String legacyNo) {
    this(id, customerId, contractNo, ecaCode, legacyNo, null);
  }
}
