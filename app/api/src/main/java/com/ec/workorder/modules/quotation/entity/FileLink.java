package com.ec.workorder.modules.quotation.entity;

import com.baomidou.mybatisplus.annotation.*;
import lombok.Data;

@Data
@TableName("file_links")
public class FileLink {
  @TableId(type = IdType.AUTO)
  private Long id;

  private String entityType;
  private Long entityId;
  private String category;
  private Long fileId;
}
