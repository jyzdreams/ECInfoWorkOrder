package com.ec.workorder.modules.finance.entity;

import com.baomidou.mybatisplus.annotation.*;
import java.math.BigDecimal;
import java.time.*;

@lombok.Data
@TableName("finance_reversals")
public class Reversal {
  @TableId(type = IdType.AUTO)
  private Long id;

  @TableField(exist = false)
  private String customerName, operatorName;

  private String targetType;
  private Long targetId;

  @com.fasterxml.jackson.annotation.JsonFormat(
      shape = com.fasterxml.jackson.annotation.JsonFormat.Shape.STRING)
  private BigDecimal amount;

  private String reason;
  private Long operatorId;
  private LocalDateTime createdAt;
}
