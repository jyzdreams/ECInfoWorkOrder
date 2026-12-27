package com.ec.workorder.modules.warehouse.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.ec.workorder.modules.warehouse.dto.Forms.*;
import com.ec.workorder.modules.warehouse.entity.*;
import java.util.List;
import org.apache.ibatis.annotations.*;

@Mapper
public interface MrLineMapper extends BaseMapper<MrLine> {
  @Select(
      """
select c.name customer_name,k.contract_no,u.display_name owner_name
from material_requests m left join quotations q on q.id=m.quotation_id
left join tenders t on t.id=m.tender_id left join contracts k on k.id=coalesce(q.contract_id,t.contract_id,m.manual_contract_id)
left join customers c on c.id=coalesce(k.customer_id,t.customer_id)
join users u on u.id=m.created_by where m.id=#{id}
""")
  Header header(long id);

  @Select(
      "select exists(select 1 from material_requests m where id=#{id} and status='PENDING_CHECK'"
          + " and not exists(select 1 from mr_lines l where l.mr_id=m.id))")
  boolean emptyPending(long id);

  @Select("SELECT * FROM mr_lines WHERE id=#{id} AND mr_id=#{mr} FOR UPDATE")
  MrLine lock(long id, long mr);

  @Select("SELECT * FROM material_requests WHERE id=#{id} FOR UPDATE")
  Mr lockMr(long id);

  @Select("SELECT * FROM material_requests WHERE id=#{id}")
  Mr mr(long id);

  @Select(
      """
select m.id,m.mr_no mrNo,m.quotation_id quotationId,m.tender_id tenderId,m.manual_contract_id manualContractId,m.manual_type manualType,m.created_at createdAt,m.status,m.created_by createdBy,m.won_version_id wonVersionId,
c.name customerName,k.contract_no contractNo,(select count(*) from mr_lines l where l.mr_id=m.id) itemCount,(select group_concat(o.order_no) from work_orders o where o.mr_id=m.id) orderNos
from material_requests m left join quotations a on a.id=m.quotation_id left join tenders t on t.id=m.tender_id
left join contracts k on k.id=coalesce(m.manual_contract_id,a.contract_id,t.contract_id) left join customers c on c.id=coalesce(k.customer_id,t.customer_id)
where m.id<#{before} and (#{status}='' or m.status=#{status}) and (m.mr_no like #{q} escape '!' or c.name like #{q} escape '!' or k.contract_no like #{q} escape '!') order by m.id desc limit 50
""")
  List<java.util.Map<String, Object>> search(String status, String q, long before);

  @Update(
      "UPDATE material_requests SET status='PREPARING' WHERE id=#{id} AND status='PENDING_CHECK'")
  void prepare(long id);

  @Select("SELECT * FROM work_stages WHERE mr_id=#{id} ORDER BY seq")
  List<Phase> stages(long id);

  @Select(
      "SELECT r.* FROM stock_reservations r JOIN mr_lines l ON l.id=r.mr_line_id WHERE"
          + " l.mr_id=#{id}")
  List<Reservation> reservations(long id);

  @Select(
      "SELECT r.* FROM material_releases r JOIN work_stages s ON s.id=r.stage_id WHERE"
          + " s.mr_id=#{id}")
  List<Release> releases(long id);

  @Select(
      "SELECT required_qty - (SELECT COALESCE(SUM(qty),0) FROM stock_reservations WHERE"
          + " mr_line_id=#{id}) - (SELECT COALESCE(SUM(ordered_qty),0) FROM po_lines WHERE"
          + " mr_line_id=#{id}) FROM mr_lines WHERE id=#{id}")
  java.math.BigDecimal gap(long id);
}
