package com.ec.workorder.modules.warehouse.entity;

import com.baomidou.mybatisplus.annotation.*;

@lombok.Data
@TableName("material_returns")
public class MaterialReturn {
  @TableId(type = IdType.AUTO)
  private Long id;

  private String remark;

  private Long issueId;
  private java.math.BigDecimal returnedQty;
  private Long returnedBy;
  private java.time.LocalDateTime returnedAt;
}
