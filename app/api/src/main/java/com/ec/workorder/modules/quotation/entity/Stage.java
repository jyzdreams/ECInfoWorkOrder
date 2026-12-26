package com.ec.workorder.modules.quotation.entity;

import com.baomidou.mybatisplus.annotation.*;
import lombok.Data;

@Data
@TableName("work_stages")
public class Stage {
  @TableId(type = IdType.AUTO)
  private Long id;

  private Long mrId;
  private Integer seq;
  private String name;
}
