package com.ec.workorder.modules.warehouse.entity;

import com.baomidou.mybatisplus.annotation.*;

@lombok.Data
@TableName("purchase_orders")
public class PurchaseOrder {
  @TableId(type = IdType.AUTO)
  private Long id;

  private java.time.LocalDate expectedDate;

  private String poNo;
  private Long mrId;
  private String supplierName;
  private String clientPoRef;
  private String status;
  private Long createdBy;
  private java.time.LocalDateTime createdAt;
}
