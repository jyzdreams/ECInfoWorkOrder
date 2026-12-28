package com.ec.workorder.modules.finance.entity;

import com.baomidou.mybatisplus.annotation.*;
import java.math.BigDecimal;
import java.time.*;

@lombok.Data
@TableName("payments")
public class Payment {
  @TableId(type = IdType.AUTO)
  private Long id;

  @TableField(exist = false)
  private String customerName, operatorName;

  @TableField(exist = false)
  private String receiptNo;

  private String channel;
  private String referenceNo;

  @com.fasterxml.jackson.annotation.JsonFormat(
      shape = com.fasterxml.jackson.annotation.JsonFormat.Shape.STRING)
  private BigDecimal amount;

  private LocalDateTime receivedAt;
  private String sourceType;
  private String handoverStatus;
  private String remark;
  private Long createdBy;
  private LocalDateTime createdAt;
}
