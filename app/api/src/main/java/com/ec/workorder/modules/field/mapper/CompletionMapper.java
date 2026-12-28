package com.ec.workorder.modules.field.mapper;

import com.ec.workorder.modules.field.dto.CompletionForms.*;
import com.ec.workorder.modules.field.entity.ServiceReport;
import java.util.List;
import org.apache.ibatis.annotations.*;

@Mapper
public interface CompletionMapper {
  @Select("select id,name,status from work_stages where mr_id=#{mr} order by seq for update")
  List<Stage> lockStages(long mr);

  @Select("select id,name,status from work_stages where mr_id=#{mr} order by seq")
  List<Stage> stages(Long mr);

  @Update("update work_stages set status='DONE' where id=#{id}")
  void done(long id);

  @Select(
      "select s.* from service_reports s join dispatches d on d.id=s.dispatch_id where"
          + " d.order_id=#{id} order by s.id")
  List<ServiceReport> reports(long id);

  @Select(
      """
select item_name name,model,required_qty qty,null unit,null amount from mr_lines where mr_id=#{mr} and not exists(select 1 from material_requests where id=#{mr} and won_version_id is not null)
union all
select coalesce(j.item_name,j.model),j.model,j.qty,j.unit,round(j.qty*j.price*(100-coalesce(j.discount,0))/100,2) from material_requests m
join quotation_versions v on v.id=m.won_version_id
join json_table(v.items_json,'$[*]' columns(item_name varchar(200) path '$.itemName',model varchar(120) path '$.model',
unit varchar(40) path '$.unit',price decimal(18,2) path '$.unitPrice',discount decimal(8,3) path '$.discountPercent',qty decimal(18,3) path '$.qty')) j
where m.id=#{mr}
""")
  List<Material> materials(long mr);

  @Select("select * from travel_expenses where created_by=#{actor} order by id desc")
  List<com.ec.workorder.modules.field.entity.TravelExpense> expenses(long actor);

  String LINKS =
      """
      from file_links l join files f on f.id=l.file_id
      left join service_reports s on l.entity_type='service_reports' and s.id=l.entity_id
      left join dispatches d on d.id=s.dispatch_id
      left join completion_papers p on l.entity_type='completion_papers' and p.id=l.entity_id
      left join travel_expenses e on l.entity_type='travel_expenses' and e.id=l.entity_id
      """;

  @Select(
      "select l.entity_type,l.entity_id,l.category,f.id file_id,f.original_name "
          + LINKS
          + " where coalesce(d.order_id,p.order_id,e.order_id)=#{id} order by l.id")
  List<Attachment> attachments(long id);

  @Select(
      "select distinct coalesce(d.order_id,p.order_id,e.order_id) "
          + LINKS
          + " where f.id=#{id} and coalesce(d.order_id,p.order_id,e.order_id) is not null")
  List<Long> linkedOrders(long id);
}
