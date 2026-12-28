package com.ec.workorder.modules.finance.entity;

import com.baomidou.mybatisplus.annotation.*;
import java.math.BigDecimal;
import java.time.*;

@lombok.Data
@TableName("invoices")
public class Invoice {
  @TableId(type = IdType.AUTO)
  private Long id;

  @TableField(exist = false)
  private String customerName, operatorName;

  @TableField(exist = false)
  private Long customerId;

  private String paymentMethod, warranty, jobCode, deliveryMethod, invoiceNote, shortReason;
  private String invoiceNo;
  private Long contractId, periodId;
  private Long quotationId;
  private Long orderId;

  @com.fasterxml.jackson.annotation.JsonFormat(
      shape = com.fasterxml.jackson.annotation.JsonFormat.Shape.STRING)
  private BigDecimal amount;

  private LocalDate dueDate, invoiceDate;
  private String billTo, paymentTerms, itemsJson;
  private Integer printCount;
  private Boolean missingDocs;
  private String missingDescription;
  private String waiverReason;
  private Boolean fieldPaidExempt;
  private String status;
  private Long createdBy;
  private LocalDateTime createdAt;
}
