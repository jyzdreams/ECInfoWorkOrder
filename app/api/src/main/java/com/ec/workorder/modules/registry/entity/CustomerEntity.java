package com.ec.workorder.modules.registry.entity;

import com.baomidou.mybatisplus.annotation.*;
import com.fasterxml.jackson.databind.PropertyNamingStrategies.SnakeCaseStrategy;
import com.fasterxml.jackson.databind.annotation.JsonNaming;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@JsonNaming(SnakeCaseStrategy.class)
@TableName("customers")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class CustomerEntity {
  @TableId(type = IdType.AUTO)
  private Long id;

  @TableField(updateStrategy = FieldStrategy.ALWAYS)
  private String businessCategory,
      peachtreeId,
      govPrefix,
      govContractNo,
      buildingAddress,
      whatsapp,
      email,
      contractAreaCode;
  private Long createdBy;
  private java.time.LocalDateTime createdAt;

  @TableField(exist = false)
  private String createdByName;

  @TableField(exist = false)
  private String primaryContractNo;

  private String name;
  @TableField(updateStrategy = FieldStrategy.ALWAYS)
  private String nameEn,
      customerType,
      grade,
      accountingContact,
      jNumber,
      contactsJson,
      addressesJson;

  @TableField(updateStrategy = FieldStrategy.ALWAYS)
  private String region;

  private Boolean enabled;

  @TableField(updateStrategy = FieldStrategy.ALWAYS)
  private String contact;

  @TableField(updateStrategy = FieldStrategy.ALWAYS)
  private String phone;

  @TableField(updateStrategy = FieldStrategy.ALWAYS)
  private String address;
}
