package com.ec.workorder.modules.warehouse.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@lombok.Data
@TableName("stock_lots")
public class StockLot {
  @TableId(type = IdType.AUTO)
  private Long id;

  private String lotNo;
  private String sku;
  private String location;
  private String sourceType;
  private String sourceNo;
  private BigDecimal unitCost;
  private BigDecimal receivedQty;
  private BigDecimal remainingQty;
  private LocalDateTime receivedAt;
  private LocalDateTime createdAt;
}
