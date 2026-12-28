package com.ec.workorder.modules.finance.mapper;

import com.ec.workorder.modules.finance.dto.FinanceForms.Option;
import java.math.BigDecimal;
import java.util.List;
import org.apache.ibatis.annotations.*;

@Mapper
public interface FinanceMapper {
  @Select("select id,contract_no as number from contracts order by id desc")
  List<Option> contracts();

  @Select(
      "select id,order_no as number from work_orders where contract_id=#{contract} order by id"
          + " desc")
  List<Option> orders(long contract);

  @Select(
      "select id,quote_no as number from quotations where contract_id=#{contract} order by id desc")
  List<Option> quotes(long contract);

  @Select("select count(*) from contracts where id=#{contract}")
  int contract(long contract);

  @Select("select count(*) from quotations where id=#{id} and contract_id=#{contract}")
  int quote(long contract, long id);

  @Select("select id from work_orders where id=#{id} and contract_id=#{contract} for update")
  Long lockOrder(long contract, long id);

  @Select("select count(*) from work_orders where id=#{id} and contract_id=#{contract}")
  int order(long contract, long id);

  String ORDERS =
      "select id from work_orders where contract_id=#{contract} and (#{id} is null or id=#{id})";
  String PAPERS = "select id from completion_papers where order_id in (" + ORDERS + ")";
  String REPORTS =
      "select s.id from service_reports s join dispatches d on d.id=s.dispatch_id where d.order_id"
          + " in ("
          + ORDERS
          + ")";

  @Select(PAPERS)
  List<Long> papers(long contract, Long id);

  @Select(REPORTS)
  List<Long> reports(long contract, Long id);

  @Select(
      "select distinct file_id from file_links where category='PHOTO' and"
          + " ((entity_type='service_reports' and entity_id in ("
          + REPORTS
          + ")) or (entity_type='completion_papers' and entity_id in ("
          + PAPERS
          + ")))")
  List<Long> photos(long contract, Long id);

  @Select(
      "select distinct client_po_ref from purchase_orders where client_po_ref is not null and"
          + " trim(client_po_ref)<>'' and mr_id in (select mr_id from work_orders where id in ("
          + ORDERS
          + "))")
  List<String> pos(long contract, Long id);

  @Select(
      "select exists(select 1 from service_reports where paid_on_site and id in (" + REPORTS + "))")
  boolean paid(long contract, Long id);

  @Select(
      "select coalesce(sum(amount),0) from finance_reversals where target_type=#{type} and"
          + " target_id=#{id}")
  BigDecimal offset(String type, long id);

  @Select("select coalesce(sum(net),0) from finance_allocated where invoice_id=#{id}")
  BigDecimal applied(long id);

  @Select("select coalesce(sum(net),0) from finance_allocated where payment_id=#{id}")
  BigDecimal used(long id);

  @Select(
      "select count(*) from payment_allocations where payment_id=#{payment} and"
          + " invoice_id=#{invoice}")
  int duplicate(long payment, long invoice);
}
