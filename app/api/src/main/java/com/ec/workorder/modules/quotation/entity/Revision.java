package com.ec.workorder.modules.quotation.entity;

import com.baomidou.mybatisplus.annotation.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import lombok.Data;

@Data
@TableName("quotation_versions")
public class Revision {
  @TableId(type = IdType.AUTO)
  private Long id;

  private Long quotationId;
  private Integer versionNo;
  private String itemsJson;
  private BigDecimal subtotal;
  private BigDecimal discount;
  private BigDecimal totalAmount;
  private String remark;
  private Long createdBy;
  private LocalDateTime createdAt;
}
