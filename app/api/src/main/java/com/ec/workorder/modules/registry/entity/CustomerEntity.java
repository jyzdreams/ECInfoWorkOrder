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

  private String name,
      nameEn,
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
