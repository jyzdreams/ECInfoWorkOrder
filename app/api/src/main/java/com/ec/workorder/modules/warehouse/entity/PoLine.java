package com.ec.workorder.modules.warehouse.entity;

import com.baomidou.mybatisplus.annotation.*;

@lombok.Data
@TableName("po_lines")
public class PoLine {
  @TableId(type = IdType.AUTO)
  private Long id;

  private java.math.BigDecimal unitPrice;

  private Long poId;
  private Long mrLineId;
  private String skuCode;
  private String itemName;
  private String model;
  private String unit;
  private String warehouseCode;
  private java.math.BigDecimal orderedQty;
  private java.math.BigDecimal receivedQty;
}
