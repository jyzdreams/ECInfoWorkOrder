package com.ec.workorder.modules.quotation.entity;

import com.baomidou.mybatisplus.annotation.*;
import lombok.Data;

@Data
@TableName("files")
public class StoredFile {
  @TableId(type = IdType.AUTO)
  private Long id;

  private String storageKey;
  private String originalName;
  private String mimeType;
  private Long sizeBytes;
  private String sha256;
  private Long uploadedBy;
}
