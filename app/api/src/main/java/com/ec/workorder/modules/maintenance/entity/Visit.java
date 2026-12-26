package com.ec.workorder.modules.maintenance.entity;

import com.baomidou.mybatisplus.annotation.*;

@lombok.Data
@TableName("plan_visits")
public class Visit {
  @TableId(type = IdType.AUTO)
  private Long id;

  private Long planId, workOrderId, dispatchId, serviceReportId;
  private Integer visitNo;
  private java.time.LocalDate scheduledDate;
  private String status;
}
