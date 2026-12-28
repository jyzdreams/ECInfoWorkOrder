package com.ec.workorder.modules.warehouse.entity;

import com.baomidou.mybatisplus.annotation.*;

@lombok.Data
@TableName("stock_reservations")
public class Reservation {
  @TableId(type = IdType.AUTO)
  private Long id;

  private Long balanceId;
  private Long mrLineId;
  private java.math.BigDecimal qty;
  private Long createdBy;
  private java.time.LocalDateTime createdAt;
}
