package com.ec.workorder.modules.warehouse.entity;

import com.baomidou.mybatisplus.annotation.*;

@lombok.Data
@TableName("stock_balances")
public class Balance {
  @TableId(type = IdType.AUTO)
  private Long id;

  private String origin;
  private java.math.BigDecimal salesPrice;
  private String category, model, brand, unit;
  private java.math.BigDecimal safetyQty, referenceCost;

  private String warehouseCode;
  private String skuCode;
  private String itemName;
  private java.math.BigDecimal onHandQty;
  private java.math.BigDecimal reservedQty;
}
