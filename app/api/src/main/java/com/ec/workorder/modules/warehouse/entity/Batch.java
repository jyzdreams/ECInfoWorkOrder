package com.ec.workorder.modules.warehouse.entity;

import com.baomidou.mybatisplus.annotation.*;

@lombok.Data
@TableName("material_releases")
public class Batch {
  @TableId(type = IdType.AUTO)
  private Long id;

  private Long stageId;
  private String batchNo;
  private Long releasedBy;
}
