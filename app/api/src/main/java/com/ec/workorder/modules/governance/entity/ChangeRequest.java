package com.ec.workorder.modules.governance.entity;

import com.baomidou.mybatisplus.annotation.*;
import java.time.LocalDateTime;

@lombok.Data
@TableName("change_requests")
public class ChangeRequest {
  @TableId(type = IdType.AUTO)
  private Long id;

  private String requestNo, changeType, summary, detailJson, status, resolutionNote;
  private Long quotationId, mrId, poId, workOrderId, invoiceId, requestedBy, reviewedBy;
  private LocalDateTime createdAt, reviewedAt;
}
