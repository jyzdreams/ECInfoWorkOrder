package com.ec.workorder.modules.field.entity;

import com.baomidou.mybatisplus.annotation.*;

@lombok.Data
@TableName("work_orders")
public class WorkOrder {
  @TableId(type = IdType.AUTO)
  private Long id;

  @TableField(exist = false)
  private String customerName, operatorName;

  private Long contractId;
  private Long parentOrderId;
  private Long callId;
  private Long mrId;
  private Long quotationId;
  private Long createdBy;
  private String orderNo;
  private String groupId;
  private String orderType;
  private String status;
  private String regionCode;
  private String problem;
  private Boolean urgent;
}
