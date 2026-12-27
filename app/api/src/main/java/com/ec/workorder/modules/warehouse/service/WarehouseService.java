package com.ec.workorder.modules.warehouse.service;

import static com.baomidou.mybatisplus.core.toolkit.Wrappers.lambdaQuery;
import static org.springframework.http.HttpStatus.*;

import com.ec.workorder.common.*;
import com.ec.workorder.modules.call.service.ReplayService;
import com.ec.workorder.modules.warehouse.dto.Forms.*;
import com.ec.workorder.modules.warehouse.entity.*;
import com.ec.workorder.modules.warehouse.mapper.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
@RequiredArgsConstructor
public class WarehouseService {
  private final ReleaseService releases;
  private final BalanceMapper balances;
  private final MrLineMapper demands;
  private final ReservationMapper reservations;
  private final PurchaseOrderMapper orders;
  private final PoLineMapper lines;
  private final ReceiptMapper receipts;
  private final AuditService audit;
  private final ReplayService replay;

  private final com.ec.workorder.modules.quotation.mapper.MaterialRequestMapper requests;
  private final com.ec.workorder.modules.quotation.mapper.StageMapper stages;

  public long manual(long actor, Manual f, String key) {
    return replay.once(
        actor,
        "MANUAL_MR",
        key,
        f,
        Long.class,
        () -> {
          required(balances.contract(f.contractId()));
          var mr = new com.ec.workorder.modules.quotation.entity.MaterialRequest();
          mr.setMrNo(
              "MR-"
                  + LocalDate.now(ZoneId.of("Asia/Hong_Kong"))
                      .format(DateTimeFormatter.BASIC_ISO_DATE)
                  + "-"
                  + UUID.randomUUID().toString().substring(0, 8).toUpperCase(Locale.ROOT));
          mr.setCreatedBy(actor);
          mr.setManualContractId(f.contractId());
          mr.setManualType(f.type());
          requests.insert(mr);
          var ids = new ArrayList<Long>();
          for (var name : f.stages()) {
            var stage = new com.ec.workorder.modules.quotation.entity.Stage();
            stage.setMrId(mr.getId());
            stage.setSeq(ids.size() + 1);
            stage.setName(name.strip());
            stages.insert(stage);
            ids.add(stage.getId());
          }
          for (var l : f.items()) {
            if (l.stage() > ids.size()) throw new BizException(BAD_REQUEST, "INVALID_STAGE");
            add(
                actor,
                mr.getId(),
                new Demand(ids.get(l.stage() - 1), l.skuCode(), l.itemName(), l.model(), l.qty()));
          }
          audit.append(actor, "MANUAL_MR", "material_requests", mr.getId(), null, f);
          return mr.getId();
        });
  }

  public void pair(long actor, long mr, long id, Pair f) {
    lock(mr);
    var l = required(demands.lock(id, mr));
    if (balances.committed(id)) throw new BizException(CONFLICT, "PAIR_LOCKED");
    var b = required(balances.lock(f.balanceId()));
    String old = l.getSkuCode();
    l.setSkuCode(b.getSkuCode());
    demands.updateById(l);
    audit.append(actor, "PAIR", "mr_lines", id, old, b.getSkuCode());
  }

  public List<Price> prices() {
    return balances.prices();
  }

  public List<Movement> movements() {
    return balances.movements();
  }

  public List<Incoming> incoming() {
    return balances.incoming();
  }

  public void price(long actor, Price f) {
    balances.vendor(f);
    balances.price(f);
  }

  // [F09] 可用量扣除所有已预留旧货。
  public List<Inventory> stock(long before) {
    return balances.page(before).stream()
        .map(b -> new Inventory(b, b.getOnHandQty().subtract(b.getReservedQty())))
        .toList();
  }

  // [F09] 以库位和 SKU 唯一键串行维护实存量。
  public long save(long actor, Stock input) {
    var prior = balances.byKey(input.warehouseCode(), input.skuCode());
    if ((prior != null || input.method() != null)
        && (input.method() == null || input.reason() == null || input.reason().isBlank()))
      throw new BizException(BAD_REQUEST, "COUNT_REASON");
    balances.ensure(input);
    var b = balances.byKey(input.warehouseCode(), input.skuCode());
    // [F09] 盘点不能冲掉现有预留。
    var method = Objects.requireNonNullElse(input.method(), "OPEN");
    var next =
        switch (method) {
          case "GAIN" -> b.getOnHandQty().add(input.onHandQty());
          case "LOSS" -> b.getOnHandQty().subtract(input.onHandQty());
          default -> input.onHandQty();
        };
    if (next.compareTo(b.getReservedQty()) < 0)
      throw new BizException(CONFLICT, "STOCK_INSUFFICIENT");
    var before = balances.selectById(b.getId());
    balances.movement(
        b.getSkuCode(),
        b.getWarehouseCode(),
        method,
        next.subtract(b.getOnHandQty()),
        Objects.requireNonNullElse(input.reason(), "期初"),
        actor);
    b.setOnHandQty(next);
    b.setCategory(input.category());
    b.setBrand(input.brand());
    b.setModel(input.model());
    b.setUnit(input.unit());
    b.setReferenceCost(input.referenceCost());
    if (input.safetyQty() != null) b.setSafetyQty(input.safetyQty());
    b.setItemName(input.itemName());
    balances.updateById(b);
    audit.append(actor, "STOCK", "stock_balances", b.getId(), before, b);
    return b.getId();
  }

  // [F09] 按单号、状态与游标查询。
  public List<Mr> search(String status, String q, long before) {
    return demands.search(
        status,
        "%" + q.strip().replace("!", "!!").replace("%", "!%").replace("_", "!_") + "%",
        before);
  }

  // [F09~F11] 关联记录不存在时统一拦截。
  private <T> T required(T row) {
    if (row == null) throw new BizException(NOT_FOUND, "WAREHOUSE_NOT_FOUND");
    return row;
  }

  // [F09] 锁父单并复核备料状态。
  private Mr lock(long id) {
    var mr = required(demands.lockMr(id));
    // [F09] 部分放行后仍允许按剩余缺口备料。
    if (!Set.of("PENDING_CHECK", "PREPARING", "PARTIAL_RELEASED").contains(mr.status()))
      throw new BizException(CONFLICT, "MR_STATE");
    return mr;
  }

  // [F09] 汇总各阶段、需求、预留、采购与放行记录。
  public Detail detail(long id) {
    var mr = required(demands.mr(id));
    var pos =
        orders.selectList(
            lambdaQuery(PurchaseOrder.class)
                .eq(PurchaseOrder::getMrId, id)
                .orderByAsc(PurchaseOrder::getId));
    return new Detail(
        demands.header(id),
        mr,
        demands.stages(id),
        demands.selectList(
            lambdaQuery(MrLine.class).eq(MrLine::getMrId, id).orderByAsc(MrLine::getId)),
        demands.reservations(id),
        pos.stream()
            .map(
                p ->
                    view(
                        p,
                        lines.selectList(
                            lambdaQuery(PoLine.class)
                                .eq(PoLine::getPoId, p.getId())
                                .orderByAsc(PoLine::getId))))
            .toList(),
        demands.releases(id).stream().map(releases::view).toList());
  }

  // [F09] 阶段必须属于本张申请。
  public long add(long actor, long id, Demand input) {
    if ("PARTIAL_RELEASED".equals(lock(id).status())) throw new BizException(CONFLICT, "MR_STATE");
    if (demands.stages(id).stream().noneMatch(s -> s.id() == input.stageId()))
      throw new BizException(BAD_REQUEST, "INVALID_STAGE");
    var line = new MrLine();
    line.setMrId(id);
    line.setStageId(input.stageId());
    line.setSkuCode(
        input.skuCode() == null || input.skuCode().isBlank()
            ? "TMP-" + UUID.randomUUID()
            : input.skuCode().strip());
    line.setItemName(input.itemName());
    line.setModel(input.model());
    line.setRequiredQty(input.requiredQty());
    demands.insert(line);
    audit.append(actor, "DEMAND", "mr_lines", line.getId(), null, line);
    return line.getId();
  }

  // [F09/F10] 同一 MR 写入均持有父锁，按需求扣除已占和已订，含本事务前一笔。
  private MrLine check(long id, long lineId, BigDecimal qty) {
    var line = required(demands.lock(lineId, id));
    // [F09/F10] 禁止跨单和超缺口。
    if (demands.gap(lineId).compareTo(qty) < 0) throw new BizException(CONFLICT, "DEMAND_OVERFLOW");
    return line;
  }

  // [F09] MR → 升序库存 → 需求行，避免多个仓位交叉等待。
  public Detail reserve(long actor, long id, Reserve input) {
    var before = lock(id);
    var stock = new TreeMap<Long, Balance>();
    input.items().stream()
        .map(Allocation::balanceId)
        .distinct()
        .sorted()
        .forEach(k -> stock.put(k, required(balances.lock(k))));
    for (var item : input.items()) {
      var b = stock.get(item.balanceId());
      // [F09] 同一批重复指定库存也逐次扣减可用量。
      if (b.getOnHandQty().subtract(b.getReservedQty()).compareTo(item.qty()) < 0)
        throw new BizException(CONFLICT, "STOCK_INSUFFICIENT");
      var line = check(id, item.mrLineId(), item.qty());
      if (!line.getSkuCode().equals(b.getSkuCode()))
        throw new BizException(CONFLICT, "SKU_MISMATCH");
      var r = new Reservation();
      r.setBalanceId(b.getId());
      r.setMrLineId(line.getId());
      r.setQty(item.qty());
      r.setCreatedBy(actor);
      reservations.insert(r);
      b.setReservedQty(b.getReservedQty().add(item.qty()));
      balances.updateById(b);
    }
    demands.prepare(id);
    var after = detail(id);
    audit.append(actor, "RESERVE", "material_requests", id, before, after);
    return after;
  }

  // [F10] 同人同单同键重放采购结果。
  public long order(long actor, long id, Order input, String key) {
    return replay.once(
        actor, "CREATE_PO", key, List.of(id, input), Long.class, () -> create(actor, id, input));
  }

  // [F10] 按日锁定流水号，避免跨申请并发重号。
  private long create(long actor, long id, Order input) {
    lock(id);
    var p = new PurchaseOrder();
    String prefix =
        "PO-"
            + LocalDate.now(ZoneId.of("Asia/Hong_Kong")).format(DateTimeFormatter.BASIC_ISO_DATE)
            + "-";
    p.setMrId(id);
    p.setStatus("PENDING_ARRIVAL");
    p.setSupplierName(input.supplierName());
    p.setClientPoRef(input.clientPoRef());
    p.setExpectedDate(input.expectedDate());
    p.setCreatedBy(actor);
    orders.advance(prefix);
    int seq = orders.nextNumber(prefix);
    if (seq > 9999) throw new BizException(CONFLICT, "PO_NUMBER_LIMIT");
    p.setPoNo(prefix + String.format(Locale.ROOT, "%04d", seq));
    orders.insert(p);
    var seen = new HashSet<Long>();
    for (var i : input.lines()) {
      if (!seen.add(i.mrLineId())) throw new BizException(BAD_REQUEST, "INVALID_LINE");
      check(id, i.mrLineId(), i.orderedQty());
      var line = new PoLine();
      line.setPoId(p.getId());
      line.setMrLineId(i.mrLineId());
      line.setOrderedQty(i.orderedQty());
      line.setUnitPrice(i.unitPrice());
      line.setReceivedQty(BigDecimal.ZERO);
      lines.insert(line);
    }
    demands.prepare(id);
    audit.append(actor, "CREATE_PO", "purchase_orders", p.getId(), null, input);
    return p.getId();
  }

  // [门禁5] 总数只用于展示，状态逐行判定。
  private PoView view(PurchaseOrder p, List<PoLine> rows) {
    var received =
        rows.stream().map(PoLine::getReceivedQty).reduce(BigDecimal.ZERO, BigDecimal::add);
    var ordered = rows.stream().map(PoLine::getOrderedQty).reduce(BigDecimal.ZERO, BigDecimal::add);
    return new PoView(
        p,
        rows,
        !"COMPLETED".equals(p.getStatus()),
        received.stripTrailingZeros().toPlainString()
            + "/"
            + ordered.stripTrailingZeros().toPlainString());
  }

  // [F11/门禁5] 锁采购单和全体明细，流水只追加，绝不自动放行。
  public PoView receive(long actor, long id, Receive input) {
    var po = required(orders.lock(id));
    var rows = lines.lockLines(id);
    var before =
        view(
            orders.selectById(id),
            lines.selectList(lambdaQuery(PoLine.class).eq(PoLine::getPoId, id)));
    for (var item : input.lines()) {
      var line =
          rows.stream()
              .filter(l -> l.getId() == item.poLineId())
              .findFirst()
              .orElseThrow(() -> new BizException(BAD_REQUEST, "INVALID_LINE"));
      var total = line.getReceivedQty().add(item.receivedQty());
      // [F11] 超收整批回滚。
      if (total.compareTo(line.getOrderedQty()) > 0)
        throw new BizException(CONFLICT, "RECEIPT_OVERFLOW");
      var r = new Receipt();
      r.setPoLineId(line.getId());
      r.setReceivedQty(item.receivedQty());
      r.setReceivedBy(actor);
      r.setGrn(input.grn());
      balances.movement(
          demands.selectById(line.getMrLineId()).getSkuCode(),
          po.getPoNo(),
          "RECEIVE",
          item.receivedQty(),
          Objects.requireNonNullElse(input.grn(), po.getSupplierName()),
          actor);
      receipts.insert(r);
      line.setReceivedQty(total);
      lines.updateById(line);
    }
    // [门禁5] 任一行不足即锁整张 PO。
    boolean complete =
        rows.stream().allMatch(l -> l.getReceivedQty().compareTo(l.getOrderedQty()) == 0);
    po.setStatus(complete ? "COMPLETED" : "PARTIAL_LOCKED");
    orders.updateById(po);
    var after = view(po, rows);
    audit.append(actor, "RECEIVE", "purchase_orders", id, before, after);
    return after;
  }
}
