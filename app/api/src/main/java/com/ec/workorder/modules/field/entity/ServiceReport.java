package com.ec.workorder.modules.field.entity;

import com.baomidou.mybatisplus.annotation.*;
import java.time.LocalDateTime;

@lombok.Data
@TableName("service_reports")
public class ServiceReport {
  @TableId(type = IdType.AUTO)
  private Long id;

  private Long visitId;

  private Long dispatchId;
  private String reportType;
  private Boolean needQuote;
  private Boolean paidOnSite;
  private java.math.BigDecimal paymentAmount;
  private String paymentMethod, paymentNote;
  private Long paymentFileId;
  private String quoteItemsJson;
  private String contentJson;
  private Long signatureFileId;
  private Boolean missingSignature;
  private String missingReason;
  private Long submittedBy;
  private LocalDateTime submittedAt;
}
