package com.ec.workorder.modules.quotation.entity;

import com.baomidou.mybatisplus.annotation.*;
import lombok.Data;

@Data
@TableName("material_requests")
public class MaterialRequest {
  @TableId(type = IdType.AUTO)
  private Long id;

  private String mrNo, manualType;
  private Long manualContractId;
  private Long tenderId;
  private Long quotationId;
  private Long wonVersionId;
  private Long createdBy;
}
