package com.ec.workorder.modules.warehouse.entity;

import com.baomidou.mybatisplus.annotation.*;

@lombok.Data
@TableName("po_lines")
public class PoLine {
  @TableId(type = IdType.AUTO)
  private Long id;

  private Long poId;
  private Long mrLineId;
  private java.math.BigDecimal orderedQty;
  private java.math.BigDecimal receivedQty;
}
