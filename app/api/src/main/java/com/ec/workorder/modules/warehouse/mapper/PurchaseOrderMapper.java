package com.ec.workorder.modules.warehouse.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.ec.workorder.modules.warehouse.dto.Forms.*;
import com.ec.workorder.modules.warehouse.entity.*;
import org.apache.ibatis.annotations.*;

@Mapper
public interface PurchaseOrderMapper extends BaseMapper<PurchaseOrder> {
  @Select("SELECT * FROM purchase_orders WHERE id=#{id} FOR UPDATE")
  PurchaseOrder lock(long id);

  @Insert(
      "INSERT INTO po_sequences(prefix,last_number) VALUES(#{prefix},1) ON DUPLICATE KEY UPDATE"
          + " last_number=last_number+1")
  void advance(String prefix);

  @Select("SELECT last_number FROM po_sequences WHERE prefix=#{prefix} FOR UPDATE")
  int nextNumber(String prefix);
}
