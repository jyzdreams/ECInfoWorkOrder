package com.ec.workorder.modules.warehouse.entity;

import com.baomidou.mybatisplus.annotation.*;

@lombok.Data
@TableName("po_receipts")
public class Receipt {
  @TableId(type = IdType.AUTO)
  private Long id;

  private String remark;

  private String grn;

  private Long poLineId;
  private java.math.BigDecimal receivedQty;
  private Long receivedBy;
  private java.time.LocalDateTime receivedAt;
}
