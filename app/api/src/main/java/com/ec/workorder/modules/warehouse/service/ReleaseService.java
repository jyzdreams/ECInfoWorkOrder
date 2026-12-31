package com.ec.workorder.modules.warehouse.service;

import static com.baomidou.mybatisplus.core.toolkit.Wrappers.lambdaQuery;
import static org.springframework.http.HttpStatus.*;

import com.ec.workorder.common.*;
import com.ec.workorder.modules.call.service.ReplayService;
import com.ec.workorder.modules.warehouse.dto.Forms.*;
import com.ec.workorder.modules.warehouse.entity.*;
import com.ec.workorder.modules.warehouse.mapper.*;
import java.math.BigDecimal;
import java.util.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(isolation = org.springframework.transaction.annotation.Isolation.READ_COMMITTED)
@RequiredArgsConstructor
public class ReleaseService {
  private final BatchMapper batches;
  private final ReleaseLineMapper lines;
  private final IssueMapper issues;
  private final MaterialReturnMapper returns;
  private final BalanceMapper balances;
  private final StockLotService stockLots;
  private final MrLineMapper demands;
  private final ReservationMapper reservations;
  private final PurchaseOrderMapper orders;
  private final PoLineMapper purchases;
  private final ReplayService replay;
  private final AuditService audit;
  private final com.ec.workorder.modules.notice.service.NoticeService notices;

  // [F12~F13/门禁5/门禁6] 拒绝不存在或归属不符的来源。
  private <T> T require(T value) {
    if (value == null) throw new BizException(NOT_FOUND, "WAREHOUSE_NOT_FOUND");
    return value;
  }

  private record AutoSourceKey(long mrLineId, String sourceType, long sourceId) {}

  // [F12] 只读通知直接取自已提交的放行批。
  public List<Notice> notices() {
    return batches.notices();
  }

  // [F13] 仅返回领料人编号和显示名。
  public List<Recipient> recipients(Long mrId, Long stageId) {
    return batches.recipients(mrId, stageId);
  }

  // [F12~F13] 按批次汇总，退仓流水不冲减历史领用。
  public BatchView view(Release batch) {
    var rows =
        lines.selectList(
            lambdaQuery(ReleaseLine.class)
                .eq(ReleaseLine::getReleaseId, batch.id())
                .orderByAsc(ReleaseLine::getId));
    return new BatchView(
        batch,
        rows.stream()
            .map(
                l -> {
                  var picks =
                      issues.selectList(
                          lambdaQuery(Issue.class)
                              .eq(Issue::getReleaseLineId, l.getId())
                              .orderByAsc(Issue::getId));
                  var total =
                      picks.stream()
                          .map(Issue::getIssuedQty)
                          .reduce(BigDecimal.ZERO, BigDecimal::add);
                  return new LineView(
                      l,
                      total,
                      l.getReleasedQty().subtract(total),
                      picks.stream()
                          .map(
                              i ->
                                  new IssueView(
                                      i,
                                      returns.selectList(
                                          lambdaQuery(MaterialReturn.class)
                                              .eq(MaterialReturn::getIssueId, i.getId())
                                              .orderByAsc(MaterialReturn::getId))))
                          .toList());
                })
            .toList());
  }

  // [F12] 同人同键只生成一批。
  public long release(long actor, long stage, ReleaseForm form, String key) {
    return replay.once(
        actor, "RELEASE", key, List.of(stage, form), Long.class, () -> create(actor, stage, form));
  }

  // [F12] 预留或收货后仅放行该来源尚未放行的到位数量；保留原手动接口作为兼容入口。
  public void autoRelease(long actor, long mrId, List<Source> candidates, String scopeNote) {
    if (candidates == null || candidates.isEmpty()) return;
    // [F12] 先锁 MR 串行计算来源剩余放行量，避免并发详情请求重复建批。
    require(demands.lockMr(mrId));
    var unique = new LinkedHashMap<AutoSourceKey, Source>();
    for (var candidate : candidates) {
      var key =
          new AutoSourceKey(
              candidate.mrLineId(), candidate.sourceType(), candidate.sourceId());
      unique.putIfAbsent(key, candidate);
    }

    var byStage = new TreeMap<Long, List<Source>>();
    for (var candidate : unique.values()) {
      var demand = require(demands.selectById(candidate.mrLineId()));
      if (!Objects.equals(demand.getMrId(), mrId))
        throw new BizException(BAD_REQUEST, "INVALID_LINE");
      BigDecimal available = capacity(candidate, mrId).subtract(batches.used(candidate));
      if (available.signum() <= 0) continue;
      byStage
          .computeIfAbsent(demand.getStageId(), ignored -> new ArrayList<>())
          .add(
              new Source(
                  candidate.mrLineId(),
                  candidate.sourceType(),
                  candidate.sourceId(),
                  available));
    }
    byStage.forEach(
        (stageId, items) -> create(actor, stageId, new ReleaseForm(items, scopeNote)));
  }

  // [F12] 查询历史预留与 PO 实收来源，并由 autoRelease 只补充未放行差额。
  public void autoReleaseAvailable(long actor, long mrId) {
    var mrLines = demands.selectList(lambdaQuery(MrLine.class).eq(MrLine::getMrId, mrId));
    if (mrLines.isEmpty()) return;
    var lineIds = mrLines.stream().map(MrLine::getId).toList();
    var candidates = new ArrayList<Source>();
    for (var reservation :
        reservations.selectList(
            lambdaQuery(Reservation.class).in(Reservation::getMrLineId, lineIds))) {
      candidates.add(
          new Source(
              reservation.getMrLineId(), "STOCK", reservation.getId(), reservation.getQty()));
    }

    var poIds =
        orders.selectList(lambdaQuery(PurchaseOrder.class).eq(PurchaseOrder::getMrId, mrId))
            .stream()
            .map(PurchaseOrder::getId)
            .toList();
    if (!poIds.isEmpty()) {
      for (var line : purchases.selectList(lambdaQuery(PoLine.class).in(PoLine::getPoId, poIds))) {
        // [F12/门禁5] 只将该 MR 的正数实收量加入候选，不把未到货 PO 额度提前放行。
        if (line.getMrLineId() != null
            && line.getReceivedQty() != null
            && line.getReceivedQty().signum() > 0) {
          candidates.add(
              new Source(line.getMrLineId(), "PO", line.getPoId(), line.getReceivedQty()));
        }
      }
    }
    autoRelease(actor, mrId, candidates, "系统自动放行：历史预留/收货补齐");
  }

  // [门禁5] 来源编号为预留记录或整张采购单，采购额度按单个需求行的实收量计算。
  private BigDecimal capacity(Source item, long mr) {
    if (item.sourceType().equals("STOCK")) {
      var r = require(batches.reservation(item.sourceId()));
      if (r.getMrLineId() != item.mrLineId()) throw new BizException(BAD_REQUEST, "INVALID_LINE");
      return r.getQty();
    }
    var po = require(orders.lock(item.sourceId()));
    if (po.getMrId() == null || po.getMrId() != mr)
      throw new BizException(BAD_REQUEST, "INVALID_LINE");
    var rows = purchases.lockLines(po.getId());
    var matching =
        rows.stream().filter(l -> Objects.equals(l.getMrLineId(), item.mrLineId())).toList();
    if (matching.isEmpty()) throw new BizException(BAD_REQUEST, "INVALID_LINE");
    // [门禁5] 只放行该物料行已收货数量，不受同单其他行到货状态影响。
    return matching.stream()
        .map(PoLine::getReceivedQty)
        .reduce(BigDecimal.ZERO, BigDecimal::add);
  }

  // [F12] 父单、阶段、来源依次加锁，逐笔计入本批已占用量。
  private long create(long actor, long stage, ReleaseForm form) {
    var mr = require(demands.lockMr(require(batches.parent(stage))));
    var phase = require(batches.lockStage(stage));
    if (!Set.of("PLANNED", "RELEASED").contains(phase.status())
        || !Set.of("PREPARING", "PARTIAL_RELEASED").contains(mr.status()))
      throw new BizException(CONFLICT, "MR_STATE");
    var batch = new Batch();
    batch.setStageId(stage);
    batch.setBatchNo(Long.toString(batches.next(stage)));
    batch.setReleasedBy(actor);
    batch.setScopeNote(form.scopeNote());
    batches.insert(batch);
    for (var item : form.items()) {
      var demand = require(demands.lock(item.mrLineId(), mr.id()));
      if (demand.getStageId() != stage) throw new BizException(BAD_REQUEST, "INVALID_STAGE");
      // [F12] 同一来源不可跨批重复占用。
      if (capacity(item, mr.id()).subtract(batches.used(item)).compareTo(item.qty()) < 0)
        throw new BizException(CONFLICT, "RELEASE_LIMIT");
      var line = new ReleaseLine();
      line.setReleaseId(batch.getId());
      line.setMrLineId(item.mrLineId());
      line.setSourceType(item.sourceType());
      line.setSourceId(item.sourceId());
      line.setReleasedQty(item.qty());
      lines.insert(line);
    }
    batches.release(stage);
    batches.status(
        mr.id(), batches.missing(mr.id(), false) == 0 ? "ALL_RELEASED" : "PARTIAL_RELEASED");
    notices.publish("RELEASE", batch.getId());
    audit.append(actor, "RELEASE", "material_releases", batch.getId(), mr, form);
    return batch.getId();
  }

  // [F13] 重试返回原领料流水编号。
  public Long[] issue(long actor, long batch, IssueForm form, String key) {
    return replay.once(
        actor, "ISSUE", key, List.of(batch, form), Long[].class, () -> pick(actor, batch, form));
  }

  // [门禁6] 父单串行化覆盖度更新，锁行后重算累计领量。
  private Long[] pick(long actor, long batch, IssueForm form) {
    long stage = require(batches.stage(batch));
    var mr = require(demands.lockMr(require(batches.parent(stage))));
    require(batches.lockStage(stage));
    if (batches.recipient(form.issuedTo()) == 0
        || batches.lockActiveRecipient(mr.id(), stage, form.issuedTo()) == null)
      throw new BizException(BAD_REQUEST, "INVALID_RECIPIENT");

    var releaseLines = new TreeMap<Long, ReleaseLine>();
    form.items().stream()
        .map(Pick::releaseLineId)
        .distinct()
        .sorted()
        .forEach(id -> releaseLines.put(id, require(batches.lockLine(id, batch))));
    var reservationsByLine = new HashMap<Long, Reservation>();
    var balanceIds = new TreeSet<Long>();
    var poIds = new TreeSet<Long>();
    for (var line : releaseLines.values()) {
      if (line.getSourceType().equals("STOCK")) {
        var reservation = require(batches.reservation(line.getSourceId()));
        reservationsByLine.put(line.getId(), reservation);
        balanceIds.add(reservation.getBalanceId());
      } else {
        poIds.add(line.getSourceId());
      }
    }
    var purchaseOrders = new TreeMap<Long, PurchaseOrder>();
    for (var poId : poIds) {
      var po = require(orders.lock(poId));
      if (po.getMrId() == null || po.getMrId() != mr.id())
        throw new BizException(BAD_REQUEST, "INVALID_LINE");
      purchaseOrders.put(poId, po);
    }
    var balancesById = new TreeMap<Long, Balance>();
    for (var balanceId : balanceIds)
      balancesById.put(balanceId, require(balances.lock(balanceId)));

    var ids = new ArrayList<Long>();
    var deductions = new TreeMap<Long, BigDecimal>();
    for (var item : form.items()) {
      var l = releaseLines.get(item.releaseLineId());
      // [门禁6] 包含同一请求内前面已写入的领料。
      if (batches.issued(l.getId()).add(item.qty()).compareTo(l.getReleasedQty()) > 0)
        throw new BizException(CONFLICT, "ISSUE_LIMIT");
      var demand = require(demands.selectById(l.getMrLineId()));
      String location;
      if (l.getSourceType().equals("STOCK")) {
        var reservation = reservationsByLine.get(l.getId());
        var balance = balancesById.get(reservation.getBalanceId());
        if (!balance.getSkuCode().equals(demand.getSkuCode()))
          throw new BizException(CONFLICT, "SKU_MISMATCH");
        location = balance.getWarehouseCode();
        deductions.merge(balance.getId(), item.qty(), BigDecimal::add);
      } else {
        location = purchaseOrders.get(l.getSourceId()).getPoNo();
      }
      var lotUses =
          stockLots.consume(demand.getSkuCode(), location, item.qty(), item.lotAllocations());
      var i = new Issue();
      i.setReleaseLineId(l.getId());
      i.setIssuedQty(item.qty());
      i.setIssuedTo(form.issuedTo());
      i.setIssuedBy(actor);
      issues.insert(i);
      for (var use : lotUses)
        balances.movement(
            demand.getSkuCode(),
            mr.mrNo(),
            "ISSUE",
            use.qty().negate(),
            "批次 " + use.lotNo() + " × " + use.qty().stripTrailingZeros().toPlainString(),
            actor,
            use.lotNo());
      ids.add(i.getId());
      audit.append(actor, "ISSUE", "material_issues", i.getId(), null, i);
    }
    // [F13] 多库位按编号升序同步扣实存和预留。
    deductions.forEach(
        (id, qty) -> {
          var b = balancesById.get(id);
          if (b.getReservedQty().compareTo(qty) < 0 || b.getOnHandQty().compareTo(qty) < 0)
            throw new BizException(CONFLICT, "STOCK_INSUFFICIENT");
          b.setReservedQty(b.getReservedQty().subtract(qty));
          b.setOnHandQty(b.getOnHandQty().subtract(qty));
          balances.updateById(b);
        });
    if (batches.missing(mr.id(), true) == 0) batches.status(mr.id(), "FULLY_ISSUED");
    return ids.toArray(Long[]::new);
  }

  // [F13] 旧货回原库位，采购余料按 SKU 入退料库位。
  public long refund(long actor, long id, ReturnForm form) {
    var original = require(issues.selectById(id));
    var l = require(lines.selectById(original.getReleaseLineId()));
    long stage = require(batches.stage(l.getReleaseId()));
    require(demands.lockMr(require(batches.parent(stage))));
    var i = require(batches.lockIssue(id));
    // [F13] 退仓不恢复可领额度。
    if (batches.returned(id).add(form.qty()).compareTo(i.getIssuedQty()) > 0)
      throw new BizException(CONFLICT, "RETURN_LIMIT");
    Balance b;
    if (l.getSourceType().equals("STOCK"))
      b = require(balances.lock(require(batches.reservation(l.getSourceId())).getBalanceId()));
    else {
      var m = require(demands.selectById(l.getMrLineId()));
      // [F13] 采购余料退仓时以香港主仓同 SKU 主档刷新退料仓属性。
      var master = balances.byKey("HK-MAIN", m.getSkuCode());
      String itemName =
          master != null && master.getItemName() != null && !master.getItemName().isBlank()
              ? master.getItemName()
              : m.getItemName();
      balances.ensure(new Stock("RETURN", m.getSkuCode(), itemName, BigDecimal.ZERO));
      b = require(balances.byKey("RETURN", m.getSkuCode()));
      if (master != null) {
        b.setItemName(itemName);
        b.setSalesPrice(master.getSalesPrice());
        b.setReferenceCost(master.getReferenceCost());
        b.setCategory(master.getCategory());
        b.setModel(master.getModel());
        b.setBrand(master.getBrand());
        b.setUnit(master.getUnit());
      } else if (b.getItemName() == null || b.getItemName().isBlank()) {
        b.setItemName(itemName);
      }
    }
    b.setOnHandQty(b.getOnHandQty().add(form.qty()));
    balances.updateById(b);
    var r = new MaterialReturn();
    r.setIssueId(id);
    r.setReturnedQty(form.qty());
    r.setReturnedBy(actor);
    r.setRemark(form.remark());
    returns.insert(r);
    BigDecimal unitCost = b.getReferenceCost();
    if (l.getSourceType().equals("PO")) {
      var poLine =
          purchases
              .selectList(
                  lambdaQuery(PoLine.class)
                      .eq(PoLine::getPoId, l.getSourceId())
                      .eq(PoLine::getMrLineId, l.getMrLineId()))
              .stream()
              .findFirst()
              .orElse(null);
      if (poLine != null && poLine.getUnitPrice() != null) unitCost = poLine.getUnitPrice();
    }
    var lot =
        stockLots.create(
            b.getSkuCode(), b.getWarehouseCode(), "RETURN", "ISSUE-" + id, unitCost, form.qty());
    balances.movement(
        b.getSkuCode(),
        b.getWarehouseCode(),
        "RETURN",
        form.qty(),
        Objects.requireNonNullElse(form.remark(), "退仓"),
        actor,
        lot.getLotNo());
    audit.append(actor, "RETURN", "material_returns", r.getId(), i, form);
    return r.getId();
  }
}
