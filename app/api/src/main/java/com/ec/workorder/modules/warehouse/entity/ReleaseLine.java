package com.ec.workorder.modules.warehouse.entity;

import com.baomidou.mybatisplus.annotation.*;

@lombok.Data
@TableName("release_lines")
public class ReleaseLine {
  @TableId(type = IdType.AUTO)
  private Long id;

  private Long releaseId;
  private Long mrLineId;
  private String sourceType;
  private Long sourceId;
  private java.math.BigDecimal releasedQty;
}
