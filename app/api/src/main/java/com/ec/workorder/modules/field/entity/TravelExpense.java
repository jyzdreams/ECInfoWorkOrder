package com.ec.workorder.modules.field.entity;

import com.baomidou.mybatisplus.annotation.*;
import java.time.LocalDateTime;

@lombok.Data
@TableName("travel_expenses")
public class TravelExpense {
  @TableId(type = IdType.AUTO)
  private Long id;

  private Long orderId;
  private Long prevId;
  private String transportMode;
  private java.math.BigDecimal amount;
  private Long receiptFileId;
  private String remark;
  private Long createdBy;
  private LocalDateTime createdAt;
}
