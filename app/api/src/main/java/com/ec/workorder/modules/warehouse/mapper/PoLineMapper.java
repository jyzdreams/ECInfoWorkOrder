package com.ec.workorder.modules.warehouse.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.ec.workorder.modules.warehouse.dto.Forms.*;
import com.ec.workorder.modules.warehouse.entity.*;
import java.util.List;
import org.apache.ibatis.annotations.*;

@Mapper
public interface PoLineMapper extends BaseMapper<PoLine> {

  @Select("SELECT * FROM po_lines WHERE po_id=#{id} ORDER BY id FOR UPDATE")
  List<PoLine> lockLines(long id);
}
