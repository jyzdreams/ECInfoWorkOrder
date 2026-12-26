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
