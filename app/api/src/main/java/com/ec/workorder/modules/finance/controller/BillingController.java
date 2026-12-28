package com.ec.workorder.modules.finance.controller;

import static org.springframework.http.HttpStatus.*;

import com.ec.workorder.common.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/finance")
@lombok.RequiredArgsConstructor
public class BillingController {
  private final JdbcTemplate db;
  private final com.ec.workorder.modules.finance.mapper.InvoiceMapper invoices;

  @GetMapping("/billing/defaults/{contract}")
  @Permission("finance.read")
  public Result<Map<String, String>> defaults(@PathVariable long contract) {
    return Result.ok(invoices.defaults(contract));
  }

  private final AuditService audit;

  public record Profile(
      @NotBlank @Size(max = 200) String billTo,
      @NotBlank @Size(max = 80) String paymentTerms,
      @Size(max = 100) String billingContact,
      @Size(max = 40) String billingPhone,
      @Email @Size(max = 200) String billingEmail,
      @Size(max = 500) String billingNote,
      @Size(max = 300) String billingAddress,
      @Size(max = 120) String recipient,
      @Size(max = 64) String deliveryMethod) {}

  public record Cycle(
      @NotNull Integer months,
      @NotNull @Positive @Digits(integer = 16, fraction = 2) BigDecimal amount) {}

  public record Revision(
      @NotNull LocalDate dueDate,
      @NotNull @Positive @Digits(integer = 16, fraction = 2) BigDecimal amount) {}

  @GetMapping("/billing")
  @Permission("finance.read")
  public Result<List<Map<String, Object>>> profiles() {
    return Result.ok(
        db.queryForList(
            """
with totals as (select i.contract_id,i.amount-coalesce(r.reversed,0) net,i.field_paid_exempt exempt,
coalesce((select sum(a.net) from finance_allocated a where a.invoice_id=i.id),0) paid
from invoices i left join finance_offsets r on r.target_type='INVOICE' and r.target_id=i.id)
select c.id,c.name,c.import_code customerCode,b.customer_id profileId,b.bill_to billTo,b.payment_terms paymentTerms,b.billing_contact billingContact,b.billing_phone billingPhone,b.billing_email billingEmail,b.billing_note billingNote,b.billing_address billingAddress,b.recipient,b.delivery_method deliveryMethod,
cast(coalesce(sum(t.net),0) as char) invoiced,cast(coalesce(sum(t.paid),0) as char) received,
cast(coalesce(sum(if(t.exempt,0,t.net-t.paid)),0) as char) outstanding
from customers c left join billing_profiles b on b.customer_id=c.id left join contracts k on k.customer_id=c.id
left join totals t on t.contract_id=k.id group by c.id,c.name,b.customer_id order by c.id desc
"""));
  }

  @DeleteMapping("/billing/{id}")
  @Permission("finance.write")
  @Transactional
  public Result<Void> remove(@RequestAttribute long actor, @PathVariable long id) {
    var before =
        db.queryForList("select * from billing_profiles where customer_id=? for update", id);
    if (before.isEmpty()) throw new BizException(NOT_FOUND, "CUSTOMER_NOT_FOUND");
    db.update("delete from billing_profiles where customer_id=?", id);
    audit.append(actor, "PROFILE_REMOVE", "billing_profiles", id, before, null);
    return Result.ok(null);
  }

  @PutMapping("/billing/{id}")
  @Permission("finance.write")
  @Transactional
  public Result<Void> save(
      @RequestAttribute long actor, @PathVariable long id, @RequestBody @Valid Profile f) {
    if (db.queryForList("select id from customers where id=? for update", id).isEmpty())
      throw new BizException(NOT_FOUND, "CUSTOMER_NOT_FOUND");
    var before = db.queryForList("select * from billing_profiles where customer_id=?", id);
    db.update(
        "insert into"
            + " billing_profiles(customer_id,bill_to,payment_terms,billing_contact,billing_phone,billing_email,billing_note,billing_address,recipient,delivery_method)"
            + " values(?,?,?,?,?,?,?,?,?,?) as x on duplicate key update"
            + " bill_to=x.bill_to,payment_terms=x.payment_terms,billing_contact=x.billing_contact,billing_phone=x.billing_phone,billing_email=x.billing_email,billing_note=x.billing_note,billing_address=x.billing_address,recipient=x.recipient,delivery_method=x.delivery_method",
        id,
        f.billTo(),
        f.paymentTerms(),
        f.billingContact(),
        f.billingPhone(),
        f.billingEmail(),
        f.billingNote(),
        f.billingAddress(),
        f.recipient(),
        f.deliveryMethod());
    audit.append(actor, "BILLING_SAVE", "billing_profiles", id, before, f);
    return Result.ok();
  }

  @GetMapping("/invoices/{id}/history")
  @Permission("finance.read")
  public Result<List<Map<String, Object>>> history(@PathVariable long id) {
    return Result.ok(
        db.queryForList(
            "select a.created_at time,u.display_name operator,a.action from audit_logs a join users"
                + " u on u.id=a.user_id where a.entity='invoices' and a.entity_id=? order by a.id"
                + " desc",
            id));
  }

  @GetMapping("/periods")
  @Permission("finance.read")
  public Result<List<Map<String, Object>>> periods() {
    return Result.ok(
        db.queryForList(
            """
select p.id planId,p.cycle_description frequency,(select max(service_report_id) from plan_visits where plan_id=p.id) latestSr,p.start_date planStart,p.end_date planEnd,p.total_visits totalVisits,(select count(*) from plan_visits v where v.plan_id=p.id and v.service_report_id is not null) completedVisits,p.plan_no planNo,k.contract_no contractNo,c.name,b.id,b.seq,b.start_date startDate,b.end_date endDate,b.due_date dueDate,cast(b.amount as char) amount,i.invoice_no invoiceNo
from maintenance_plans p join contracts k on k.id=p.contract_id join customers c on c.id=k.customer_id
left join billing_periods b on b.plan_id=p.id left join (select period_id,group_concat(invoice_no) invoice_no from active_period_invoices group by period_id)i on i.period_id=b.id order by p.id desc,b.seq
"""));
  }

  @PostMapping("/periods/{plan}")
  @Permission("finance.write")
  @Transactional
  public Result<Void> generate(
      @RequestAttribute long actor, @PathVariable long plan, @RequestBody @Valid Cycle f) {
    if (!Set.of(1, 3, 6, 12).contains(f.months()))
      throw new BizException(BAD_REQUEST, "CYCLE_INVALID");
    var range =
        db.query(
            "select start_date,end_date from maintenance_plans where id=? for update",
            (rs, n) -> new LocalDate[] {rs.getDate(1).toLocalDate(), rs.getDate(2).toLocalDate()},
            plan);
    if (range.isEmpty()) throw new BizException(NOT_FOUND, "PLAN_NOT_FOUND");
    if (!db.queryForList("select id from billing_periods where plan_id=? for update", plan)
        .isEmpty()) throw new BizException(CONFLICT, "PERIOD_EXISTS");
    LocalDate start = range.get(0)[0], end = range.get(0)[1], day = start;
    for (int seq = 1; !day.isAfter(end); seq++) {
      if (seq > 1200) throw new BizException(BAD_REQUEST, "CYCLE_INVALID");
      LocalDate next = start.plusMonths((long) seq * f.months()),
          last = next.isAfter(end) ? end : next.minusDays(1);
      db.update(
          "insert into billing_periods(plan_id,seq,start_date,end_date,due_date,amount)"
              + " values(?,?,?,?,?,?)",
          plan,
          seq,
          day,
          last,
          last,
          f.amount());
      day = next;
    }
    audit.append(actor, "GENERATE", "maintenance_plans", plan, null, f);
    return Result.ok();
  }

  @PutMapping("/periods/{id}")
  @Permission("finance.write")
  @Transactional
  public Result<Void> revise(
      @RequestAttribute long actor, @PathVariable long id, @RequestBody @Valid Revision f) {
    var before = db.queryForList("select * from billing_periods where id=? for update", id);
    if (before.isEmpty() || invoices.periodNet(id).signum() > 0)
      throw new BizException(CONFLICT, "PERIOD_LOCKED");
    db.update(
        "update billing_periods set due_date=?,amount=? where id=?", f.dueDate(), f.amount(), id);
    audit.append(actor, "REVISE", "billing_periods", id, before, f);
    return Result.ok();
  }
}
