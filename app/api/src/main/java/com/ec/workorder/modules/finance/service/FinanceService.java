package com.ec.workorder.modules.finance.service;

import static java.math.BigDecimal.ZERO;
import static org.springframework.http.HttpStatus.*;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.ec.workorder.common.*;
import com.ec.workorder.modules.call.service.ReplayService;
import com.ec.workorder.modules.finance.dto.FinanceForms.*;
import com.ec.workorder.modules.finance.entity.*;
import com.ec.workorder.modules.finance.mapper.*;
import java.math.BigDecimal;
import java.util.*;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.transaction.annotation.*;

@org.springframework.stereotype.Service
@lombok.RequiredArgsConstructor
@Transactional(isolation = Isolation.READ_COMMITTED)
public class FinanceService {
  private final com.fasterxml.jackson.databind.ObjectMapper json;

  public List<Pending> pending() {
    return invoices.pending();
  }

  public int printed(long actor, long id) {
    var before = require(invoices.lock(id));
    invoices.printed(id);
    var after = invoices.selectById(id);
    audit.append(actor, "PRINT", "invoices", id, before, after);
    return after.getPrintCount();
  }

  private final FinanceMapper query;
  private final PaymentMapper payments;
  private final InvoiceMapper invoices;
  private final AllocationMapper allocations;
  private final ReversalMapper reversals;
  private final ReplayService replay;
  private final AuditService audit;

  private static BizException conflict(String code) {
    return new BizException(CONFLICT, code);
  }

  private static <T> T require(T row) {
    if (row == null) throw new BizException(NOT_FOUND, "LEDGER_NOT_FOUND");
    return row;
  }

  public List<Option> contracts() {
    return query.contracts();
  }

  public List<Option> orders(long id) {
    return query.orders(id);
  }

  public List<Option> quotes(long id) {
    return query.quotes(id);
  }

  // [F29] 合同汇看不将其中一单的现场收款套用到其他工单。
  public Docs docs(long contract, Long order) {
    if (query.contract(contract) == 0 || order != null && query.order(contract, order) == 0)
      throw new BizException(BAD_REQUEST, "INVALID_SOURCE");
    return new Docs(
        query.papers(contract, order),
        query.reports(contract, order),
        query.photos(contract, order),
        query.pos(contract, order),
        order != null && query.paid(contract, order));
  }

  // [F29/F30] 允许完工前开票，不修改履约。缺项由财务按合同约定勾选。
  private final org.springframework.jdbc.core.JdbcTemplate db;

  public List<Long> batch(long actor, List<Issue> rows, String key) {
    Long[] ids =
        replay.once(
            actor,
            "BATCH_INVOICE",
            key,
            rows,
            Long[].class,
            () -> {
              var result = new ArrayList<Long>();
              var periods = new TreeMap<Long, BigDecimal>();
              for (var row : rows)
                if (row.periodId() != null)
                  periods.merge(row.periodId(), row.amount(), BigDecimal::add);
              for (var e : periods.entrySet()) {
                var first =
                    rows.stream()
                        .filter(row -> e.getKey().equals(row.periodId()))
                        .findFirst()
                        .orElseThrow();
                var amount = invoices.period(e.getKey(), first.contractId());
                if (amount == null
                    || amount.compareTo(e.getValue()) != 0
                    || invoices.periodNet(e.getKey()).signum() != 0)
                  throw conflict("INVALID_PERIOD");
              }
              for (var f : rows) {
                if (!f.fromPending()) throw conflict("INVALID_SOURCE");
                result.add(issue(actor, f, null, true));
              }
              return result.toArray(Long[]::new);
            });
    return Arrays.asList(ids);
  }

  public long issue(long actor, Issue f, String key) {
    return issue(actor, f, key, false);
  }

  private long issue(long actor, Issue f, String key, boolean batch) {
    return replay.once(
        actor,
        "INVOICE_CREATE",
        key,
        f,
        Long.class,
        () -> {
          if (f.missingDocs() && (f.waiverReason() == null || f.waiverReason().isBlank()))
            throw new BizException(BAD_REQUEST, "WAIVER_REQUIRED");
          if (query.contract(f.contractId()) == 0
              || f.orderId() != null && query.lockOrder(f.contractId(), f.orderId()) == null
              || f.quotationId() != null && query.quote(f.contractId(), f.quotationId()) == 0)
            throw new BizException(BAD_REQUEST, "INVALID_SOURCE");
          if (f.quotationId() != null) invoices.lockQuote(f.quotationId());
          if (f.periodId() != null) {
            var amount = invoices.period(f.periodId(), f.contractId());
            if (!batch && invoices.periodNet(f.periodId()).signum() > 0)
              throw conflict("PERIOD_INVOICED");
            if (amount != null) amount = amount.subtract(invoices.periodNet(f.periodId()));
            if (amount != null && amount.signum() <= 0) throw conflict("PERIOD_INVOICED");
            if (amount == null
                || (batch ? amount.compareTo(f.amount()) < 0 : amount.compareTo(f.amount()) != 0)
                || f.orderId() != null
                || f.quotationId() != null) throw conflict("INVALID_PERIOD");
          }
          Long orderId = f.orderId();
          if (f.periodId() == null && f.fromPending()) {
            var source =
                invoices.pending().stream()
                    .filter(
                        p ->
                            Objects.equals(p.periodId(), f.periodId())
                                && Objects.equals(p.quotationId(), f.quotationId())
                                && (Objects.equals(p.orderId(), f.orderId())
                                    || (f.quotationId() != null && f.orderId() == null))
                                && p.contractId() == f.contractId())
                    .findFirst()
                    .orElseThrow(() -> conflict("INVALID_SOURCE"));
            // Older quote-only requests omit the order now created on win.
            orderId = source.orderId();
            if (source.missingDocs() && !f.missingDocs())
              throw new BizException(BAD_REQUEST, "WAIVER_REQUIRED");
            if (source.remaining() != null && source.remaining().compareTo(f.amount()) < 0)
              throw conflict("INVOICE_LIMIT");
          }
          boolean exempt = orderId != null && query.paid(f.contractId(), orderId);
          var i = new Invoice();
          i.setContractId(f.contractId());
          i.setJobCode(f.jobCode());
          i.setWarranty(f.warranty());
          i.setPaymentMethod(f.paymentMethod());
          i.setDeliveryMethod(f.deliveryMethod());
          i.setInvoiceNote(f.invoiceNote());
          i.setShortReason(f.shortReason());
          i.setOrderId(orderId);
          i.setQuotationId(f.quotationId());
          i.setInvoiceDate(
              f.invoiceDate() == null
                  ? java.time.LocalDate.now(java.time.ZoneId.of("Asia/Hong_Kong"))
                  : f.invoiceDate());
          var defaults = invoices.defaults(f.contractId());
          i.setPeriodId(f.periodId());
          i.setBillTo(
              f.billTo() == null || f.billTo().isBlank() ? defaults.get("billTo") : f.billTo());
          i.setPaymentTerms(
              f.paymentTerms() == null || f.paymentTerms().isBlank()
                  ? defaults.get("paymentTerms")
                  : f.paymentTerms());
          if (f.items() != null) {
            var sum = f.items().stream().map(Item::getSubtotal).reduce(ZERO, BigDecimal::add);
            if (sum.compareTo(f.amount()) != 0)
              throw new BizException(BAD_REQUEST, "INVALID_AMOUNT");
            try {
              i.setItemsJson(json.writeValueAsString(f.items()));
            } catch (com.fasterxml.jackson.core.JsonProcessingException e) {
              throw new IllegalStateException(e);
            }
          }
          i.setAmount(f.amount());
          i.setDueDate(f.dueDate());
          i.setInvoiceNo(f.invoiceNo().strip());
          i.setMissingDocs(f.missingDocs());
          i.setMissingDescription(f.missingDocs() ? f.missingDescription() : null);
          i.setWaiverReason(f.missingDocs() ? f.waiverReason().strip() : null);
          i.setFieldPaidExempt(exempt);
          i.setStatus(exempt ? "PAID" : "UNPAID");
          i.setCreatedBy(actor);
          try {
            invoices.insert(i);
          } catch (DuplicateKeyException e) {
            throw conflict("INVOICE_DUP");
          }
          audit.append(actor, "INVOICE_CREATE", "invoices", i.getId(), null, i);
          return i.getId();
        });
  }

  // [F31] 渠道及流水号联合去重。
  public long receive(long actor, Receipt f, String key) {
    return replay.once(
        actor,
        "PAYMENT_CREATE",
        key,
        f,
        Long.class,
        () -> {
          var p = new Payment();
          p.setChannel(f.channel().strip());
          p.setReferenceNo(f.referenceNo().strip());
          p.setReceivedAt(f.receivedAt());
          p.setSourceType(f.sourceType());
          p.setHandoverStatus(f.handoverStatus().strip());
          p.setRemark(f.remark());
          p.setAmount(f.amount());
          p.setCreatedBy(actor);
          try {
            payments.insert(p);
          } catch (DuplicateKeyException e) {
            throw conflict("PAYMENT_DUP");
          }
          String month =
              f.receivedAt().format(java.time.format.DateTimeFormatter.ofPattern("yyyyMM"));
          db.update(
              "insert into receipt_sequences values(?,1) on duplicate key update last_no=last_no+1",
              month);
          String receipt =
              db.queryForObject(
                  "select concat('EC',month_key,lpad(last_no,4,'0')) from receipt_sequences where"
                      + " month_key=?",
                  String.class,
                  month);
          db.update("insert into receipt_numbers values(?,?)", p.getId(), receipt);
          p.setReceiptNo(receipt);
          if (f.invoiceId() != null)
            allocate(
                actor, new Split(p.getId(), List.of(new Line(f.invoiceId(), f.amount()))), null);
          audit.append(actor, "PAYMENT_CREATE", "payments", p.getId(), null, p);
          return p.getId();
        });
  }

  private static Balance balance(BigDecimal net, BigDecimal used, boolean exempt) {
    var left = exempt ? ZERO : net.subtract(used);
    return new Balance(
        net,
        used,
        left,
        net.signum() == 0
            ? "REVERSED"
            : left.signum() == 0 ? "PAID" : used.signum() == 0 ? "UNPAID" : "PARTIAL");
  }

  private Balance invoice(Invoice i) {
    return balance(
        i.getAmount().subtract(query.offset("INVOICE", i.getId())),
        query.applied(i.getId()),
        i.getFieldPaidExempt());
  }

  private Balance payment(Payment p) {
    return balance(
        p.getAmount().subtract(query.offset("PAYMENT", p.getId())), query.used(p.getId()), false);
  }

  // [F31/门禁9] 总是先锁收款，再按发票主键升序加锁；整批校验通过后才写。
  public long allocate(long actor, Split f, String key) {
    return replay.once(
        actor,
        "ALLOCATE",
        key,
        f,
        Long.class,
        () -> {
          var p = require(payments.lock(f.paymentId()));
          var lines = new TreeMap<Long, BigDecimal>();
          for (var line : f.allocations())
            if (lines.put(line.invoiceId(), line.amount()) != null) throw conflict("ALLOC_DUP");
          var locked = lines.keySet().stream().map(id -> require(invoices.lock(id))).toList();
          var available = payment(p).balance();
          for (var i : locked) {
            if (query.duplicate(p.getId(), i.getId()) > 0) throw conflict("ALLOC_DUP");
            var amount = lines.get(i.getId());
            available = available.subtract(amount);
            if (available.signum() < 0 || amount.compareTo(invoice(i).balance()) > 0)
              throw conflict("ALLOC_LIMIT");
          }
          for (var line : lines.entrySet()) {
            var a = new Allocation();
            a.setInvoiceId(line.getKey());
            a.setPaymentId(p.getId());
            a.setAmount(line.getValue());
            a.setCreatedBy(actor);
            allocations.insert(a);
            audit.append(actor, "ALLOCATE", "payment_allocations", a.getId(), null, a);
          }
          return p.getId();
        });
  }

  // [F32/门禁9] 票款仅可冲未占用额；已占用部分须先人工冲分摊。
  public long reverse(long actor, Red f, String key) {
    return replay.once(
        actor,
        "REVERSE",
        key,
        f,
        Long.class,
        () -> {
          if (f.reason() == null || f.reason().isBlank())
            throw new BizException(BAD_REQUEST, "REASON_REQUIRED");
          long id = f.targetId();
          BigDecimal limit =
              switch (f.targetType()) {
                case "INVOICE" -> {
                  var b = invoice(require(invoices.lock(id)));
                  yield b.net().subtract(b.allocated());
                }
                case "PAYMENT" -> payment(require(payments.lock(id))).balance();
                case "ALLOCATION" -> {
                  var ref = require(allocations.selectById(id));
                  require(payments.lock(ref.getPaymentId()));
                  require(invoices.lock(ref.getInvoiceId()));
                  yield require(allocations.lock(id))
                      .getAmount()
                      .subtract(query.offset("ALLOCATION", id));
                }
                default -> throw new BizException(BAD_REQUEST, "INVALID_TARGET");
              };
          if (f.amount().compareTo(limit) > 0) throw conflict("REVERSAL_LIMIT");
          var r = new Reversal();
          r.setTargetId(id);
          r.setTargetType(f.targetType());
          r.setAmount(f.amount());
          r.setOperatorId(actor);
          r.setReason(f.reason().strip());
          reversals.insert(r);
          audit.append(actor, "REVERSE", "finance_reversals", r.getId(), null, r);
          return r.getId();
        });
  }

  // [F32] 同一快照按原账与红字汇总，避免每行重复查询及浮点运算。
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public Ledger ledger() {
    var reds = reversals.named();
    var offsets = new HashMap<String, BigDecimal>();
    for (var r : reds)
      offsets.merge(r.getTargetType() + r.getTargetId(), r.getAmount(), BigDecimal::add);
    var byInvoice = new HashMap<Long, BigDecimal>();
    var byPayment = new HashMap<Long, BigDecimal>();
    var splits = new ArrayList<Entry<Allocation>>();
    for (var a :
        allocations.selectList(Wrappers.<Allocation>lambdaQuery().orderByDesc(Allocation::getId))) {
      var net = a.getAmount().subtract(offsets.getOrDefault("ALLOCATION" + a.getId(), ZERO));
      byInvoice.merge(a.getInvoiceId(), net, BigDecimal::add);
      byPayment.merge(a.getPaymentId(), net, BigDecimal::add);
      splits.add(new Entry<>(a, balance(net, ZERO, false)));
    }
    var bills = new ArrayList<Entry<Invoice>>();
    var receipts = new ArrayList<Entry<Payment>>();
    BigDecimal total = ZERO, due = ZERO, received = ZERO;
    for (var i : invoices.named()) {
      var b =
          balance(
              i.getAmount().subtract(offsets.getOrDefault("INVOICE" + i.getId(), ZERO)),
              byInvoice.getOrDefault(i.getId(), ZERO),
              i.getFieldPaidExempt());
      bills.add(new Entry<>(i, b));
      total = total.add(b.net());
      due = due.add(b.balance());
    }
    for (var p : payments.named()) {
      var b =
          balance(
              p.getAmount().subtract(offsets.getOrDefault("PAYMENT" + p.getId(), ZERO)),
              byPayment.getOrDefault(p.getId(), ZERO),
              false);
      receipts.add(new Entry<>(p, b));
      received = received.add(b.net());
    }
    return new Ledger(
        bills,
        receipts,
        splits,
        reds,
        total.toPlainString(),
        received.toPlainString(),
        due.toPlainString());
  }
}
