package com.ec.workorder.modules.field.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.ec.workorder.modules.field.dto.FieldForms.*;
import com.ec.workorder.modules.field.entity.WorkOrder;
import java.util.List;
import org.apache.ibatis.annotations.*;

@Mapper
public interface WorkOrderMapper extends BaseMapper<WorkOrder> {
  @Select(
      """
SELECT c.id call_id,NULL mr_id,c.call_no source_no,k.contract_no FROM calls c JOIN contracts k ON k.id=c.contract_id
WHERE c.status='ROUTED_DISPATCH' AND c.supervisor_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM work_orders WHERE call_id=c.id AND parent_order_id IS NULL)
UNION ALL
SELECT NULL,m.id,m.mr_no,k.contract_no FROM material_requests m JOIN quotations q ON q.id=m.quotation_id AND q.won_version_id=m.won_version_id
JOIN contracts k ON k.id=q.contract_id WHERE q.status='WON' AND NOT EXISTS(SELECT 1 FROM work_orders WHERE mr_id=m.id AND parent_order_id IS NULL)
""")
  List<Option> sources();

  @Select(
      "SELECT contract_id,region_code FROM calls WHERE id=#{id} AND status='ROUTED_DISPATCH' AND"
          + " supervisor_id IS NOT NULL FOR UPDATE")
  Origin call(long id);

  @Select(
      """
SELECT q.contract_id,NULL region_code FROM quotations q JOIN material_requests m ON m.quotation_id=q.id AND m.won_version_id=q.won_version_id
WHERE m.id=#{id} AND q.status='WON' FOR UPDATE
""")
  Origin mr(long id);

  @Select(
      """
SELECT o.id,o.order_no,k.contract_no,o.status,s.id stage_id,s.name stage_name,s.status stage_status
FROM work_orders o JOIN contracts k ON k.id=o.contract_id LEFT JOIN work_stages s ON s.mr_id=o.mr_id
ORDER BY o.id DESC,s.seq
""")
  List<OrderView> orders();

  @Select("SELECT * FROM work_orders WHERE id=#{id} FOR UPDATE")
  WorkOrder lock(long id);

  @Select("SELECT mr_id,status FROM work_stages WHERE id=#{id} FOR UPDATE")
  Phase phase(long id);

  @Update("UPDATE work_stages SET status='IN_PROGRESS' WHERE id=#{id}")
  void begin(long id);
}
