package com.ec.workorder.modules.instant.entity;

import com.baomidou.mybatisplus.annotation.*;

@lombok.Data
@TableName("instant_quotes")
public class InstantQuote {
  @TableId(type = IdType.AUTO)
  private Long id;

  private Long reportId, createdBy;
  private String quoteNo, description;
  private java.math.BigDecimal amount;
}
