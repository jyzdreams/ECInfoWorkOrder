package com.ec.workorder.modules.warehouse.service;

import static org.springframework.http.HttpStatus.BAD_REQUEST;
import static org.springframework.http.HttpStatus.CONFLICT;
import static org.springframework.http.HttpStatus.NOT_FOUND;

import com.ec.workorder.common.BizException;
import com.ec.workorder.modules.warehouse.dto.Forms.LotAllocation;
import com.ec.workorder.modules.warehouse.entity.StockLot;
import com.ec.workorder.modules.warehouse.mapper.StockLotMapper;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
@RequiredArgsConstructor
public class StockLotService {
  private static final ZoneId HONG_KONG = ZoneId.of("Asia/Hong_Kong");
  private final StockLotMapper lots;

  // [F09/F11/F13] 为每笔正向库存写入生成唯一编号的库存批次。
  public StockLot create(
      String sku,
      String location,
      String sourceType,
      String sourceNo,
      BigDecimal unitCost,
      BigDecimal qty) {
    if (qty == null || qty.signum() <= 0)
      throw new BizException(BAD_REQUEST, "LOT_QTY_INVALID");
    var lot = new StockLot();
    lot.setLotNo("LOT-PENDING-" + UUID.randomUUID());
    lot.setSku(sku);
    lot.setLocation(location);
    lot.setSourceType(sourceType);
    lot.setSourceNo(sourceNo);
    lot.setUnitCost(unitCost);
    lot.setReceivedQty(qty);
    lot.setRemainingQty(qty);
    lot.setReceivedAt(LocalDateTime.now(HONG_KONG));
    lots.insert(lot);
    lot.setLotNo(
        "LOT-"
            + LocalDate.now(HONG_KONG).format(DateTimeFormatter.BASIC_ISO_DATE)
            + "-"
            + String.format(Locale.ROOT, "%04d", lot.getId()));
    lots.updateById(lot);
    return lots.selectById(lot.getId());
  }

  // [F09] 按 SKU、库位及可用量筛选并按入库时间倒序返回批次。
  @Transactional(readOnly = true)
  public List<StockLot> list(String sku, String location, boolean onlyAvailable) {
    return lots.list(clean(sku), clean(location), onlyAvailable);
  }

  // [F13] 手动按批次扣减，未指定时按最新入库批次优先扣减。
  public List<LotUse> consume(
      String sku, String location, BigDecimal qty, List<LotAllocation> requested) {
    if (qty == null || qty.signum() <= 0)
      throw new BizException(BAD_REQUEST, "LOT_QTY_INVALID");
    if (requested != null && !requested.isEmpty())
      return consumeRequested(sku, location, qty, requested);
    return consumeLatest(sku, location, qty);
  }

  // [F13] 指定批次须匹配 SKU/库位且合计数量须精确等于本次领料量。
  private List<LotUse> consumeRequested(
      String sku, String location, BigDecimal qty, List<LotAllocation> requested) {
    var allocations = new TreeMap<Long, BigDecimal>();
    BigDecimal total = BigDecimal.ZERO;
    for (var item : requested) {
      if (item == null || item.lotId() <= 0 || item.qty() == null || item.qty().signum() <= 0)
        throw new BizException(BAD_REQUEST, "LOT_ALLOCATION_INVALID");
      allocations.merge(item.lotId(), item.qty(), BigDecimal::add);
      total = total.add(item.qty());
    }
    if (total.compareTo(qty) != 0) throw new BizException(BAD_REQUEST, "LOT_QTY_MISMATCH");
    var used = new ArrayList<LotUse>();
    for (var allocation : allocations.entrySet()) {
      var lot = require(lots.lock(allocation.getKey()));
      if (!sku.equals(lot.getSku()) || !location.equals(lot.getLocation()))
        throw new BizException(BAD_REQUEST, "LOT_MISMATCH");
      used.add(decrement(lot, allocation.getValue()));
    }
    return List.copyOf(used);
  }

  // [F13] 自动扣减按 received_at DESC、id DESC 依序锁定并消费批次。
  private List<LotUse> consumeLatest(String sku, String location, BigDecimal qty) {
    BigDecimal remaining = qty;
    var used = new ArrayList<LotUse>();
    for (var lot : lots.lockAvailable(sku, location)) {
      BigDecimal take = remaining.min(lot.getRemainingQty());
      if (take.signum() <= 0) continue;
      used.add(decrement(lot, take));
      remaining = remaining.subtract(take);
      if (remaining.signum() == 0) break;
    }
    if (remaining.signum() > 0) throw new BizException(CONFLICT, "LOT_INSUFFICIENT");
    return List.copyOf(used);
  }

  // [F13] 锁内复核余额并扣减该批剩余量。
  private LotUse decrement(StockLot lot, BigDecimal qty) {
    if (lot.getRemainingQty().compareTo(qty) < 0)
      throw new BizException(CONFLICT, "LOT_INSUFFICIENT");
    lot.setRemainingQty(lot.getRemainingQty().subtract(qty));
    lots.updateById(lot);
    return new LotUse(lot.getLotNo(), qty);
  }

  // [F13] 批次不存在时拒绝写入领料流水。
  private StockLot require(StockLot lot) {
    if (lot == null) throw new BizException(NOT_FOUND, "LOT_NOT_FOUND");
    return lot;
  }

  // [F09] 查询参数统一去除首尾空白。
  private String clean(String value) {
    return value == null ? "" : value.strip();
  }

  public record LotUse(String lotNo, BigDecimal qty) {}
}
