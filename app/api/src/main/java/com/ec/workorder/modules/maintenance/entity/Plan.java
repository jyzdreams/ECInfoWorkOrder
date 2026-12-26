package com.ec.workorder.modules.maintenance.entity;

import com.baomidou.mybatisplus.annotation.*;
import java.time.LocalDate;

@lombok.Data
@TableName("maintenance_plans")
public class Plan {
  @TableId(type = IdType.AUTO)
  private Long id;

  private Long contractId, workOrderId, createdBy;
  private String planNo, groupId, cycleDescription, status;
  private LocalDate startDate, endDate;
  private Integer totalVisits;
}
