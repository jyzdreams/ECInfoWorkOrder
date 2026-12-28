package com.ec.workorder.modules.governance.entity;

import com.baomidou.mybatisplus.annotation.*;
import java.time.LocalDateTime;

@lombok.Data
@TableName("change_requests")
public class ChangeRequest {
  @TableId(type = IdType.AUTO)
  private Long id;

  @TableField(exist = false)
  private String customerName, requesterName, reviewerName;
  @TableField(exist = false)
  private String quotationNo, mrNo, poNo, workOrderNo, invoiceNo, reviewHistory;
  private String requestNo, changeType, summary, detailJson, status, resolutionNote;
  private Long quotationId, mrId, poId, workOrderId, invoiceId, requestedBy, reviewedBy;
  private LocalDateTime createdAt, reviewedAt;
}
