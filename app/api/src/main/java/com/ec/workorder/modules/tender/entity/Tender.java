package com.ec.workorder.modules.tender.entity;

import com.baomidou.mybatisplus.annotation.*;
import java.time.LocalDateTime;
import lombok.Data;

@Data
@TableName("tenders")
public class Tender {
  @TableId(type = IdType.AUTO)
  private Long id;

  private String tenderCategory, tenderSource, replyMethod, regionCode, receiptNo, remark;
  private java.time.LocalDate receivedDate, bidDate, revealDate;
  private Integer competitorCount;
  private String projectDescription;

  @TableField(exist = false)
  private Long linkedQuoteId;

  private java.math.BigDecimal submittedAmount;

  @TableField(exist = false)
  private String quoteNo;

  private String tenderNo, submissionNote;
  private java.math.BigDecimal tenderAmount;

  @TableField(exist = false)
  private String ownerName;

  public Long getOwnerUserId() {
    return ownerId;
  }

  private Long customerId, contractId, ownerId, createdBy;
  private Boolean isGovernment;
  private String title, status, winCategory, closeReason;
  private LocalDateTime deadlineAt, submittedAt, createdAt, updatedAt;
  @TableField(exist = false)
  private String customerName, contractNo, mrNo;

  @TableField(exist = false)
  private Long linkedMrId;
}
