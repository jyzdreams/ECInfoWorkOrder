package com.ec.workorder.modules.quotation.entity;

import com.baomidou.mybatisplus.annotation.*;
import java.time.LocalDateTime;
import lombok.Data;

@Data
@TableName("quotations")
public class Quotation {
  @TableId(type = IdType.AUTO)
  private Long id;

  private String callSummary, quoteNo, acceptanceNote, customerPoNo;
  private Integer serviceEveryMonths;
  private java.time.LocalDate contractStart, contractEnd, customerAcceptedAt;
  @TableField(exist = false)
  private String customerName, customerType, region, callNo;

  @TableField(exist = false)
  private java.math.BigDecimal latestAmount;

  private String title, leadTime, paymentTerms, warrantyPeriod, remark;
  private java.time.LocalDate validUntil;

  @TableField(exist = false)
  private Long sourceOrderId;

  @TableField(exist = false)
  private LocalDateTime sourceSubmittedAt;

  @TableField(exist = false)
  private String sourceOrderNo;

  private java.time.LocalDate quoteDate, replyDue;
  private String projectJobNo, emsdRef;
  private Boolean splitBilling;

  @TableField(exist = false)
  private String mrStatus;

  private Long contractId;
  private String sourceType;
  private Long sourceCallId;
  private Long sourceSrId;
  private Long sourceTenderId;
  private String category;
  private String status;
  private Long ownerId;
  private LocalDateTime claimedAt;
  private Long acceptedVersionId;
  private Long wonVersionId;
  private String rejectReason;
  private LocalDateTime createdAt;
  private LocalDateTime updatedAt;

  @TableField(exist = false)
  private String contractNo;

  @TableField(exist = false)
  private String ownerName;

  @TableField(exist = false)
  private String mrNo;

  @TableField(exist = false)
  private Long mrId;
}
