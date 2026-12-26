package com.ec.workorder.modules.warehouse.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.ec.workorder.modules.warehouse.dto.Forms.*;
import com.ec.workorder.modules.warehouse.entity.*;
import org.apache.ibatis.annotations.*;

@Mapper
public interface BalanceMapper extends BaseMapper<Balance> {
  @Select("SELECT * FROM stock_balances WHERE id=#{id} FOR UPDATE")
  Balance lock(long id);

  @Select("SELECT * FROM stock_balances WHERE id < #{before} ORDER BY id DESC LIMIT 50")
  java.util.List<Balance> page(long before);

  @Insert(
      "INSERT INTO stock_balances(warehouse_code,sku_code,item_name,on_hand_qty,reserved_qty)"
          + " VALUES(#{warehouseCode},#{skuCode},#{itemName},0,0) ON DUPLICATE KEY UPDATE id=id")
  void ensure(com.ec.workorder.modules.warehouse.dto.Forms.Stock form);

  @Select(
      "SELECT * FROM stock_balances WHERE warehouse_code=#{warehouse} AND sku_code=#{sku} FOR"
          + " UPDATE")
  Balance byKey(String warehouse, String sku);
}
