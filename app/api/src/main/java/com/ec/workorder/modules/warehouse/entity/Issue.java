package com.ec.workorder.modules.warehouse.entity;

import com.baomidou.mybatisplus.annotation.*;

@lombok.Data
@TableName("material_issues")
public class Issue {
  @TableId(type = IdType.AUTO)
  private Long id;

  private Long releaseLineId;
  private java.math.BigDecimal issuedQty;
  private Long issuedTo;
  private Long issuedBy;
  private java.time.LocalDateTime issuedAt;
}
