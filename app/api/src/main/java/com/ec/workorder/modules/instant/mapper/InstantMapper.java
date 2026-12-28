package com.ec.workorder.modules.instant.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.ec.workorder.modules.instant.dto.InstantForms.*;
import com.ec.workorder.modules.instant.entity.InstantQuote;
import java.time.LocalDateTime;
import java.util.List;
import org.apache.ibatis.annotations.*;

@Mapper
public interface InstantMapper extends BaseMapper<InstantQuote> {
  @Select(
      """
SELECT s.id report_id,o.order_no,k.contract_no,s.content_json,s.paid_on_site,s.payment_amount,s.payment_method,c.name customer_name,s.payment_note,a.quote_no,a.amount,a.description
FROM service_reports s JOIN dispatches d ON d.id=s.dispatch_id JOIN work_orders o ON o.id=d.order_id
JOIN contracts k ON k.id=o.contract_id JOIN customers c ON c.id=k.customer_id LEFT JOIN instant_quotes a ON a.report_id=s.id
WHERE s.report_type='P_INSTANT' AND o.parent_order_id IS NULL AND o.status='COMPLETED'
AND s.id<#{before} AND (instr(o.order_no,#{q}) OR instr(k.contract_no,#{q}) OR #{q}='')
ORDER BY s.id DESC LIMIT 50
""")
  List<Entry> list(long before, String q);

  @Select(
      """
SELECT s.id FROM service_reports s JOIN dispatches d ON d.id=s.dispatch_id JOIN work_orders o ON o.id=d.order_id
WHERE s.id=#{id} AND s.report_type='P_INSTANT' AND o.parent_order_id IS NULL AND o.status='COMPLETED' FOR UPDATE OF s
""")
  Long lockReport(long id);

  @Select("select region_code from users where id=#{id}")
  String region(long id);

  @Select(
      """
SELECT o.order_no,o.order_type,d.start_at,d.end_at FROM dispatches d JOIN work_orders o ON o.id=d.order_id
WHERE d.technician_id=#{tech} AND d.status IN ('ASSIGNED','STARTED') AND o.status<>'COMPLETED'
AND (#{exclude} IS NULL OR d.id<>#{exclude}) AND d.start_at < #{until} AND d.end_at > #{since} ORDER BY d.start_at,d.id
""")
  List<Clash> clashes(long tech, LocalDateTime since, LocalDateTime until, Long exclude);

  default List<Clash> clashes(long tech, LocalDateTime since, LocalDateTime until) {
    return clashes(tech, since, until, null);
  }
}
