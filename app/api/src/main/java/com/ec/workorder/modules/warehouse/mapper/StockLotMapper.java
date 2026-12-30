package com.ec.workorder.modules.warehouse.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.ec.workorder.modules.warehouse.entity.StockLot;
import java.util.List;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

@Mapper
public interface StockLotMapper extends BaseMapper<StockLot> {
  @Select("SELECT * FROM stock_lots WHERE id=#{id} FOR UPDATE")
  StockLot lock(long id);

  @Select(
      "SELECT * FROM stock_lots WHERE sku=#{sku} AND location=#{location} AND remaining_qty>0"
          + " ORDER BY received_at DESC,id DESC FOR UPDATE")
  List<StockLot> lockAvailable(@Param("sku") String sku, @Param("location") String location);

  @Select(
      "SELECT * FROM stock_lots WHERE (#{sku}='' OR sku=#{sku})"
          + " AND (#{location}='' OR location=#{location})"
          + " AND (#{onlyAvailable}=0 OR remaining_qty>0)"
          + " ORDER BY received_at DESC,id DESC")
  List<StockLot> list(
      @Param("sku") String sku,
      @Param("location") String location,
      @Param("onlyAvailable") boolean onlyAvailable);
}
