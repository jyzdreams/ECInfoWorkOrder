package com.ec.workorder.modules.call.entity;

import com.baomidou.mybatisplus.annotation.*;
import java.time.LocalDateTime;
import lombok.Data;

@Data
@TableName("calls")
public class CallEntity {
  @TableId(type = IdType.AUTO)
  private Long id;

  @TableField(exist = false)
  private Long quoteId, orderId;
  private String callNo, channel, callType;

  @TableField(exist = false)
  private String contractNo;

  @TableField(exist = false)
  private java.util.List<Event> history;

  public record Event(String actor, String action, LocalDateTime createdAt, String note) {}

  private Long contractId;
  private String customerNameSnap;
  private String addressSnap;
  private String contactSnap;
  private String phoneSnap;
  private String description;
  private String priority;
  private String status;
  private String routeType;
  private String closeResult;
  private Long supervisorId;
  private String regionCode;
  private Long createdBy;
  private LocalDateTime createdAt;
  private LocalDateTime updatedAt;
}
