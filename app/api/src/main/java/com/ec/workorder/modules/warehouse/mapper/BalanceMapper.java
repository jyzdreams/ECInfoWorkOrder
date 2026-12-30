package com.ec.workorder.modules.warehouse.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.ec.workorder.modules.warehouse.dto.Forms.*;
import com.ec.workorder.modules.warehouse.entity.*;
import org.apache.ibatis.annotations.*;

@Mapper
public interface BalanceMapper extends BaseMapper<Balance> {
  @Select("SELECT * FROM stock_balances WHERE id=#{id} FOR UPDATE")
  Balance lock(long id);

  @Select("select id from contracts where id=#{id} for share")
  Long contract(long id);

  @Select(
      "select exists(select 1 from stock_reservations where mr_line_id=#{id}) or exists(select 1"
          + " from po_lines where mr_line_id=#{id})")
  boolean committed(long id);

  @Insert(
      "insert into stock_movements(sku_code,location,kind,qty,lot_no,reason,actor)"
          + " values(#{sku},#{location},#{kind},#{qty},#{lotNo},#{reason},#{actor})")
  void movement(
      @Param("sku") String sku,
      @Param("location") String location,
      @Param("kind") String kind,
      @Param("qty") java.math.BigDecimal qty,
      @Param("reason") String reason,
      @Param("actor") long actor,
      @Param("lotNo") String lotNo);

  @Select(
      "select s.sku_code,s.location,s.kind,s.qty,s.reason,u.display_name actor,"
          + "s.created_at,s.lot_no lotNo from"
          + " stock_movements s join users u on u.id=s.actor order by s.id desc")
  java.util.List<Movement> movements();

  @Select(
      "select p.id,p.mr_id,p.po_no,p.supplier_name,p.status,p.expected_date from purchase_orders p"
          + " where status!='COMPLETED' order by p.id desc")
  java.util.List<Incoming> incoming();

  @Insert(
      "insert into suppliers(name,contact,phone) values(#{name},#{contact},#{phone}) on duplicate"
          + " key update contact=coalesce(#{contact},contact),phone=coalesce(#{phone},phone)")
  void vendor(Price f);

  @Insert(
      "insert into supplier_prices(supplier_id,sku_code,unit_price) select"
          + " id,#{skuCode},#{unitPrice} from suppliers where name=#{name} on duplicate key update"
          + " unit_price=#{unitPrice}")
  void price(Price f);

  @Select(
      "select p.id,s.name,s.contact,s.phone,p.sku_code skuCode,p.unit_price unitPrice from"
          + " suppliers s join supplier_prices p on p.supplier_id=s.id order by s.name,p.sku_code")
  java.util.List<java.util.Map<String, Object>> prices();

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

  @Insert(
      "INSERT INTO stock_balances(warehouse_code,sku_code,item_name,on_hand_qty,reserved_qty,model,unit)"
          + " VALUES(#{warehouse},#{sku},#{itemName},0,0,#{model},#{unit}) ON DUPLICATE KEY UPDATE"
          + " item_name=stock_balances.item_name,model=COALESCE(model,VALUES(model)),unit=COALESCE(unit,VALUES(unit))")
  void ensurePurchaseStock(
      @Param("warehouse") String warehouse,
      @Param("sku") String sku,
      @Param("itemName") String itemName,
      @Param("model") String model,
      @Param("unit") String unit);
}
