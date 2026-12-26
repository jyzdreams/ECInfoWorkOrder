package com.ec.workorder.modules.warehouse.entity;

import com.baomidou.mybatisplus.annotation.*;

@lombok.Data
@TableName("mr_lines")
public class MrLine {
  @TableId(type = IdType.AUTO)
  private Long id;

  private Long mrId;
  private Long stageId;
  private String skuCode;
  private String itemName;
  private String model;
  private java.math.BigDecimal requiredQty;
}
