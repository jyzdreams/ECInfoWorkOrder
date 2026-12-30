package com.ec.workorder.modules.tender.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.ec.workorder.modules.tender.dto.TenderForms.*;
import com.ec.workorder.modules.tender.entity.Tender;
import java.util.List;
import org.apache.ibatis.annotations.*;

@Mapper
public interface TenderMapper extends BaseMapper<Tender> {
  @Select("select * from tenders where id=#{id} for update")
  Tender lock(long id);

  @Select("select coalesce(customer_type='GOVERNMENT',false) from customers where id=#{id}")
  boolean government(long id);

  @Select("select id from customers where id=#{id} for share")
  Long customer(long id);

  @Select("select customer_id from contracts where id=#{id} for share")
  Long customerOf(long id);

  @Select(
      "select id,name,region from customers where instr(name,#{q})>0 order by id desc limit 100")
  List<Option> customers(String q);

  @Select(
      "select id,contract_no name,null region from contracts where customer_id=#{customer} and"
          + " instr(contract_no,#{q})>0 order by id desc limit 100")
  List<Option> contracts(long customer, String q);

  @Select(
      "select id, display_name name,region_code region from users where enabled and display_name is"
          + " not null order by display_name")
  List<Option> owners();

  @Update("update tenders set owner_id=#{owner},tender_amount=#{amount} where id=#{id}")
  void assign(long id, Long owner, java.math.BigDecimal amount);

  default void updateDetails(Tender patch, boolean clearDate, boolean clearCount) {
    update(patch, com.baomidou.mybatisplus.core.toolkit.Wrappers.lambdaUpdate(Tender.class)
        .eq(Tender::getId, patch.getId())
        .set(clearDate, Tender::getRevealDate, null)
        .set(clearCount, Tender::getCompetitorCount, null));
  }

  String VIEW =
      """
select t.*,(select id from quotations where source_tender_id=t.id order by id desc limit 1) linked_quote_id,(select quote_no from quotations where source_tender_id=t.id order by id desc limit 1) quote_no,u.display_name owner_name,c.name customer_name,k.contract_no,m.mr_no,m.id linked_mr_id from tenders t left join users u on u.id=t.owner_id
join customers c on c.id=t.customer_id left join contracts k on k.id=t.contract_id
left join material_requests m on m.tender_id=t.id
""";

  @Select(VIEW + "where t.id=#{id}")
  Tender view(long id);

  @Select(
      VIEW
          + """
where t.id < #{before} and (#{status}='' or t.status=#{status})
and (instr(u.display_name,#{q}) or instr(t.title,#{q}) or instr(c.name,#{q}) or instr(t.tender_no,#{q}) or #{q}='')
order by t.id desc limit 50
""")
  List<Tender> search(String status, String q, long before);

  @Select("select id,quote_no,status from quotations where source_tender_id=#{id} order by id desc")
  List<Quote> quotes(long id);

  @Select("select id,name,status from work_stages where mr_id=#{id} order by seq")
  List<Phase> phases(long id);

  @Select(
      "select exists(select 1 from audit_logs where entity='material_requests' and entity_id=#{id}"
          + " and action='REUSE')")
  boolean reused(long id);
}
