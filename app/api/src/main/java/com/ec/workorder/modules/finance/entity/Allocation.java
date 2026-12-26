package com.ec.workorder.modules.finance.entity;

import com.baomidou.mybatisplus.annotation.*;
import java.math.BigDecimal;
import java.time.*;

@lombok.Data
@TableName("payment_allocations")
public class Allocation {
  @TableId(type = IdType.AUTO)
  private Long id;

  private Long paymentId;
  private Long invoiceId;

  @com.fasterxml.jackson.annotation.JsonFormat(
      shape = com.fasterxml.jackson.annotation.JsonFormat.Shape.STRING)
  private BigDecimal amount;

  private Long createdBy;
  private LocalDateTime createdAt;
}
