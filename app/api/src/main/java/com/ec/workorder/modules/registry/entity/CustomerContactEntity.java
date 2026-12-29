package com.ec.workorder.modules.registry.entity;

import com.baomidou.mybatisplus.annotation.*;
import lombok.Data;
import lombok.NoArgsConstructor;

@TableName(value = "customer_contacts", autoResultMap = true)
@Data
@NoArgsConstructor
public class CustomerContactEntity {
  @TableId(type = IdType.AUTO)
  private Long id;

  private Long customerId;
  private String name;
  private String phone;
  private String whatsapp;
  private String email;

  @TableField("position_title")
  private String position;

  private String notes;

  @TableField("is_default")
  private Boolean defaultContact;
}
