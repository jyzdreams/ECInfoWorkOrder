package com.ec.workorder.modules.field.entity;

import com.baomidou.mybatisplus.annotation.*;

@lombok.Data
@TableName("dispatches")
public class Dispatch {
  @TableId(type = IdType.AUTO)
  private Long id;

  private Long visitId;

  private Long orderId;
  private Long stageId;
  private Long technicianId;
  private Long supervisorId;
  private String status;
  private String blockedReason;
  private java.time.LocalDateTime startAt;
  private java.time.LocalDateTime endAt;
}
