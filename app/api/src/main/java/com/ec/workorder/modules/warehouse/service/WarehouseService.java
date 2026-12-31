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
  private final StockLotService stockLots;
  private final org.springframework.jdbc.core.JdbcTemplate db;

  public void edit(long actor, long id, Profile body) {
    var before = required(balances.lock(id));
    var patch = new Balance();
    patch.setId(id);
    org.springframework.beans.BeanUtils.copyProperties(body, patch);
    balances.updateById(patch);
    audit.append(actor, "UPDATE", "stock_balances", id, before, balances.selectById(id));
  }

  public void changePrice(long actor, long id, Price body) {
    var before =
        required(
            db.queryForList("select * from supplier_prices where id=? for update", id).stream()
                .findFirst()
                .orElse(null));
    if (body == null) db.update("delete from supplier_prices where id=?", id);
    else {
      balances.vendor(body);
      try {
        db.update(
            "update supplier_prices set supplier_id=(select id from suppliers where"
                + " name=?),sku_code=?,unit_price=? where id=?",
            body.name(),
            body.skuCode(),
            body.unitPrice(),
            id);
      } catch (org.springframework.dao.DuplicateKeyException e) {
        throw new BizException(CONFLICT, "PRICE_EXISTS");
      }
    }
    audit.append(actor, body == null ? "DELETE" : "UPDATE", "supplier_prices", id, before, body);
  }

  private List<Receipt> history(long id) {
    return receipts.selectList(
        lambdaQuery(Receipt.class)
            .inSql(Receipt::getPoLineId, "select id from po_lines where po_id=" + id)
            .orderByDesc(Receipt::getId));
  }

  public List<Map<String, Object>> pos(String status, String supplier, String q) {
    var rows =
        db.queryForList(
            """
select p.id,p.po_no poNo,p.mr_id mrId,m.mr_no mrNo,p.supplier_name supplier,p.status,p.expected_date expectedDate,p.client_po_ref clientPoRef,coalesce(sum(l.ordered_qty*l.unit_price),0) totalAmount,sum(l.received_qty=l.ordered_qty) receivedLines,count(*) totalLines
from purchase_orders p left join material_requests m on m.id=p.mr_id join po_lines l on l.po_id=p.id
where (?='' or p.status=?) and (?='' or p.supplier_name=?) and instr(concat_ws(' ',p.po_no,p.supplier_name,m.mr_no,p.client_po_ref),?)>0 group by p.id,m.id order by p.id desc
""",
            status,
            status,
            supplier,
            supplier,
            q);
    if (rows.isEmpty()) return rows;
    var ids = rows.stream().map(row -> (Number) row.get("id")).toList();
    var named = new org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate(db);
    var params = Map.of("ids", ids);
    var linesByPo =
        named
            .queryForList(
                "select p.po_id poId,p.id,p.mr_line_id mrLineId,p.sku_code skuCode,p.item_name"
                    + " itemName,p.model,p.unit,p.warehouse_code warehouseCode,p.ordered_qty"
                    + " orderedQty,p.received_qty receivedQty,p.unit_price unitPrice from po_lines p"
                    + " where p.po_id in (:ids) order by p.id",
                params)
            .stream()
            .collect(java.util.stream.Collectors.groupingBy(x -> x.get("poId")));
    var receiptsByPo =
        named
            .queryForList(
                "select l.po_id poId,r.id,r.po_line_id poLineId,r.received_qty"
                    + " receivedQty,r.received_at receivedAt,r.grn,r.remark from po_receipts r join"
                    + " po_lines l on l.id=r.po_line_id where l.po_id in (:ids) order by r.id desc",
                params)
            .stream()
            .collect(java.util.stream.Collectors.groupingBy(x -> x.get("poId")));
    for (var row : rows) {
      row.put("receipts", receiptsByPo.getOrDefault(row.get("id"), List.of()));
      row.put("lines", linesByPo.getOrDefault(row.get("id"), List.of()));
    }
    return rows;
  }

  // [F13] 仓库领退列表展示每个放行批次的客户、工单、物料与状态。
  public List<KittingRow> kitting() {
    return db.query(
        """
select m.id mrId,m.mr_no mrNo,c.name customerName,
 (select group_concat(distinct o.order_no order by o.order_no separator '、') from work_orders o where o.mr_id=m.id) workOrderNo,
 (select group_concat(concat_ws(' / ',nullif(trim(d.item_name),''),nullif(trim(d.sku_code),'')) order by d.id separator '、')
  from release_lines rl join mr_lines d on d.id=rl.mr_line_id where rl.release_id=b.id) materialSummary,
 s.id stageId,b.batch_no batchNo,s.name stageName,b.released_at releasedAt,
 sum(l.released_qty) releasedQty,sum(coalesce(i.issued,0)) issuedQty,sum(coalesce(i.returned,0)) returnedQty,
 case when sum(coalesce(i.issued,0))>0 then 'ISSUED'
      when exists(select 1 from work_orders o join dispatches d on d.order_id=o.id
                  where o.mr_id=m.id and d.stage_id=s.id and d.status in ('ASSIGNED','STARTED')) then 'READY'
      else 'WAITING_DISPATCH' end issueStatus
from material_releases b
join work_stages s on s.id=b.stage_id
join material_requests m on m.id=s.mr_id
left join quotations q on q.id=m.quotation_id
left join tenders t on t.id=m.tender_id
left join contracts k on k.id=coalesce(m.manual_contract_id,q.contract_id,t.contract_id)
left join customers c on c.id=coalesce(k.customer_id,t.customer_id)
join release_lines l on l.release_id=b.id
left join (select release_line_id,sum(issued_qty) issued,
                  sum((select coalesce(sum(returned_qty),0) from material_returns r where r.issue_id=x.id)) returned
           from material_issues x group by release_line_id)i on i.release_line_id=l.id
group by b.id,m.id,c.name,s.id order by b.id desc
""",
        (rs, row) ->
            new KittingRow(
                rs.getLong("mrId"),
                rs.getString("mrNo"),
                rs.getString("customerName"),
                rs.getString("workOrderNo"),
                rs.getString("materialSummary"),
                rs.getLong("stageId"),
                rs.getString("batchNo"),
                rs.getString("stageName"),
                rs.getTimestamp("releasedAt").toLocalDateTime(),
                rs.getBigDecimal("releasedQty"),
                rs.getBigDecimal("issuedQty"),
                rs.getBigDecimal("returnedQty"),
                rs.getString("issueStatus")));
  }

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

  public List<java.util.Map<String, Object>> prices() {
    return balances.prices();
  }

  public List<Movement> movements() {
    return balances.movements();
  }

  // [F09] 按筛选条件返回库存批次。
  public List<StockLot> lots(String sku, String location, boolean onlyAvailable) {
    return stockLots.list(sku, location, onlyAvailable);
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
    if (prior != null
        && (input.method() == null || input.reason() == null || input.reason().isBlank()))
      throw new BizException(BAD_REQUEST, "COUNT_REASON");
    balances.ensure(input);
    var b = balances.byKey(input.warehouseCode(), input.skuCode());
    // [F09] 盘点不能冲掉现有预留。
    var method = prior == null ? "OPEN" : input.method();
    var next =
        switch (method) {
          case "GAIN" -> b.getOnHandQty().add(input.onHandQty());
          case "LOSS" -> b.getOnHandQty().subtract(input.onHandQty());
          default -> input.onHandQty();
        };
    if (next.compareTo(b.getReservedQty()) < 0)
      throw new BizException(CONFLICT, "STOCK_INSUFFICIENT");
    var before = balances.selectById(b.getId());
    var delta = next.subtract(b.getOnHandQty());
    b.setOnHandQty(next);
    if (prior == null) {
      b.setOrigin(input.origin());
      b.setSalesPrice(input.salesPrice());
      b.setCategory(input.category());
      b.setBrand(input.brand());
      b.setModel(input.model());
      b.setUnit(input.unit());
      b.setReferenceCost(input.referenceCost());
      if (input.safetyQty() != null) b.setSafetyQty(input.safetyQty());
      b.setItemName(input.itemName());
    }
    balances.updateById(b);
    String lotNo = null;
    if (prior == null && next.signum() > 0) {
      lotNo =
          stockLots
              .create(
                  b.getSkuCode(),
                  b.getWarehouseCode(),
                  "OPENING",
                  "STOCK-" + b.getId(),
                  b.getReferenceCost(),
                  next)
              .getLotNo();
    } else if (delta.signum() > 0) {
      lotNo =
          stockLots
              .create(
                  b.getSkuCode(),
                  b.getWarehouseCode(),
                  "ADJUST",
                  "ADJUST-" + b.getId(),
                  b.getReferenceCost(),
                  delta)
              .getLotNo();
    } else if (delta.signum() < 0) {
      stockLots.consume(b.getSkuCode(), b.getWarehouseCode(), delta.negate(), null);
    }
    if (prior != null || next.signum() > 0)
      balances.movement(
          b.getSkuCode(),
          b.getWarehouseCode(),
          method,
          delta,
          Objects.requireNonNullElse(input.reason(), "期初"),
          actor,
          lotNo);
    audit.append(actor, "STOCK", "stock_balances", b.getId(), before, b);
    return b.getId();
  }

  // [F09] 按单号、状态与游标查询。
  public List<java.util.Map<String, Object>> search(String status, String q, long before) {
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
    // [F12] 打开旧 MR 时补齐已预留或已收货、但尚未生成放行批次的额度。
    releases.autoReleaseAvailable(mr.createdBy(), id);
    return detailView(id);
  }

  private Detail detailView(long id) {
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
        demands.releases(id).stream().map(releases::view).toList(),
        db.queryForList(
            "select o.id,o.order_no orderNo,o.status,group_concat(distinct u.display_name)"
                + " technicians from work_orders o left join dispatches d on d.order_id=o.id left"
                + " join users u on u.id=d.technician_id where o.mr_id=? group by o.id",
            id),
        db.queryForObject(
            "select coalesce(sum(l.required_qty*(select max(reference_cost) from stock_balances"
                + " where sku_code=l.sku_code)),0) from mr_lines l where l.mr_id=?",
            BigDecimal.class,
            id),
        db.queryForObject(
            "select coalesce(sum(l.ordered_qty*l.unit_price),0) from po_lines l join"
                + " purchase_orders p on p.id=l.po_id where p.mr_id=?",
            BigDecimal.class,
            id),
        db.queryForList(
            """
select a.id,a.action,a.created_at createdAt,u.display_name actor from audit_logs a join users u on u.id=a.user_id where
(a.entity='material_requests' and a.entity_id=?) or (a.entity='mr_lines' and a.entity_id in(select id from mr_lines where mr_id=?)) or
(a.entity='purchase_orders' and a.entity_id in(select id from purchase_orders where mr_id=?)) or
exists(select 1 from material_releases b join work_stages s on s.id=b.stage_id join release_lines l on l.release_id=b.id left join material_issues i on i.release_line_id=l.id left join material_returns r on r.issue_id=i.id where s.mr_id=? and ((a.entity='material_releases' and a.entity_id=b.id) or (a.entity='material_issues' and a.entity_id=i.id) or (a.entity='material_returns' and a.entity_id=r.id))) order by a.id desc
""",
            id,
            id,
            id,
            id));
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

  // [F09/F12] MR → 升序库存 → 需求行；预留后自动放行新增可领数量。
  public Detail reserve(long actor, long id, Reserve input) {
    var before = lock(id);
    var releaseCandidates = new ArrayList<Source>();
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
      releaseCandidates.add(new Source(line.getId(), "STOCK", r.getId(), r.getQty()));
      b.setReservedQty(b.getReservedQty().add(item.qty()));
      balances.updateById(b);
    }
    demands.prepare(id);
    var after = detailView(id);
    audit.append(actor, "RESERVE", "material_requests", id, before, after);
    releases.autoRelease(actor, id, releaseCandidates, "系统自动放行：库存预留");
    releases.autoReleaseAvailable(actor, id);
    return detailView(id);
  }

  // [F10] 同人同单同键重放采购结果。
  public long order(long actor, long id, Order input, String key) {
    return replay.once(
        actor, "CREATE_PO", key, List.of(id, input), Long.class, () -> create(actor, id, input));
  }

  // [F10] 常规补货 PO 不依赖 MR，明细与目标库位随单保存。
  public long standaloneOrder(long actor, StandaloneOrder input, String key) {
    return replay.once(
        actor,
        "CREATE_STANDALONE_PO",
        key,
        input,
        Long.class,
        () -> createStandalone(actor, input));
  }

  private long createStandalone(long actor, StandaloneOrder input) {
    var p = new PurchaseOrder();
    String prefix =
        "PO-"
            + LocalDate.now(ZoneId.of("Asia/Hong_Kong")).format(DateTimeFormatter.BASIC_ISO_DATE)
            + "-";
    p.setMrId(null);
    p.setStatus("PENDING_ARRIVAL");
    p.setSupplierName(input.supplierName().strip());
    p.setClientPoRef(input.clientPoRef());
    p.setExpectedDate(input.expectedDate());
    p.setCreatedBy(actor);
    orders.advance(prefix);
    int seq = orders.nextNumber(prefix);
    if (seq > 9999) throw new BizException(CONFLICT, "PO_NUMBER_LIMIT");
    p.setPoNo(prefix + String.format(Locale.ROOT, "%04d", seq));
    orders.insert(p);

    var seen = new HashSet<String>();
    for (var item : input.lines()) {
      String skuCode = item.skuCode().strip();
      String warehouseCode = item.warehouseCode().strip();
      if (!seen.add(
          warehouseCode.toUpperCase(Locale.ROOT) + "\u0000" + skuCode.toUpperCase(Locale.ROOT)))
        throw new BizException(BAD_REQUEST, "DUPLICATE_PO_ITEM");
      var line = new PoLine();
      line.setPoId(p.getId());
      line.setSkuCode(skuCode);
      line.setItemName(item.itemName().strip());
      line.setModel(item.model() == null || item.model().isBlank() ? null : item.model().strip());
      line.setUnit(item.unit() == null || item.unit().isBlank() ? null : item.unit().strip());
      line.setWarehouseCode(warehouseCode);
      line.setOrderedQty(item.orderedQty());
      line.setUnitPrice(item.unitPrice());
      line.setReceivedQty(BigDecimal.ZERO);
      lines.insert(line);
    }
    audit.append(actor, "CREATE_PO", "purchase_orders", p.getId(), null, input);
    return p.getId();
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
      var demand = check(id, i.mrLineId(), i.orderedQty());
      var line = new PoLine();
      line.setPoId(p.getId());
      line.setMrLineId(i.mrLineId());
      line.setSkuCode(demand.getSkuCode());
      line.setItemName(demand.getItemName());
      line.setModel(demand.getModel());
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
            + ordered.stripTrailingZeros().toPlainString(),
        history(p.getId()));
  }

  // [F11/F12/门禁5] 先锁 MR，再锁采购单与明细；部分到货后自动放行到位数量。
  public PoView receive(long actor, long id, Receive input) {
    var candidate = required(orders.selectById(id));
    if (candidate.getMrId() != null) required(demands.lockMr(candidate.getMrId()));
    var po = required(orders.lock(id));
    var rows = lines.lockLines(id);
    var releaseCandidates = new ArrayList<Source>();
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
      r.setRemark(input.remark());
      String skuCode;
      String location;
      if (po.getMrId() == null) {
        skuCode = required(line.getSkuCode());
        location = required(line.getWarehouseCode());
        balances.ensurePurchaseStock(
            location, skuCode, required(line.getItemName()), line.getModel(), line.getUnit());
        var balance = required(balances.byKey(location, skuCode));
        balance.setOnHandQty(balance.getOnHandQty().add(item.receivedQty()));
        balances.updateById(balance);
      } else {
        var demand = required(demands.selectById(line.getMrLineId()));
        skuCode = demand.getSkuCode();
        location = po.getPoNo();
        releaseCandidates.add(
            new Source(line.getMrLineId(), "PO", po.getId(), item.receivedQty()));
      }
      String sourceNo =
          input.grn() == null || input.grn().isBlank() ? po.getPoNo() : input.grn().strip();
      var lot =
          stockLots.create(
              skuCode, location, "GRN", sourceNo, line.getUnitPrice(), item.receivedQty());
      balances.movement(
          skuCode,
          location,
          "RECEIVE",
          item.receivedQty(),
          Objects.requireNonNullElse(input.grn(), po.getSupplierName()),
          actor,
          lot.getLotNo());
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
    if (po.getMrId() != null) {
      releases.autoRelease(actor, po.getMrId(), releaseCandidates, "系统自动放行：采购到货");
      releases.autoReleaseAvailable(actor, po.getMrId());
    }
    return after;
  }
}
