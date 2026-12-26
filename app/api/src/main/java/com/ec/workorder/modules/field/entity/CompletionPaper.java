package com.ec.workorder.modules.field.entity;

import com.baomidou.mybatisplus.annotation.*;
import java.time.LocalDateTime;

@lombok.Data
@TableName("completion_papers")
public class CompletionPaper {
  @TableId(type = IdType.AUTO)
  private Long id;

  private Long orderId;
  private String contentJson;
  private Long signatureFileId;
  private Boolean missingSignature;
  private String missingReason;
  private Long submittedBy;
  private LocalDateTime submittedAt;
}
