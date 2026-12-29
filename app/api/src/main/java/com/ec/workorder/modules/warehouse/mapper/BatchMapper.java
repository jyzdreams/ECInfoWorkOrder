package com.ec.workorder.modules.warehouse.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.ec.workorder.modules.warehouse.dto.Forms.*;
import com.ec.workorder.modules.warehouse.entity.*;
import org.apache.ibatis.annotations.*;

@Mapper
public interface BatchMapper extends BaseMapper<Batch> {
  @Select("SELECT mr_id FROM work_stages WHERE id=#{id}")
  Long parent(long id);

  @Select("SELECT stage_id FROM material_releases WHERE id=#{id}")
  Long stage(long id);

  @Select("SELECT s.* FROM work_stages s WHERE id=#{id} FOR UPDATE")
  Phase lockStage(long id);

  @Select("SELECT * FROM stock_reservations WHERE id=#{id} FOR UPDATE")
  Reservation reservation(long id);

  @Select(
      "SELECT COALESCE(MAX(CAST(batch_no AS UNSIGNED)),0)+1 FROM material_releases WHERE"
          + " stage_id=#{id}")
  long next(long id);

  @Select(
      "SELECT COALESCE(SUM(released_qty),0) FROM release_lines WHERE mr_line_id=#{mrLineId} AND"
          + " source_type=#{sourceType} AND source_id=#{sourceId}")
  java.math.BigDecimal used(Source item);

  @Update("UPDATE work_stages SET status='RELEASED' WHERE id=#{id}")
  void release(long id);

  @Update("UPDATE material_requests SET status=#{status} WHERE id=#{id}")
  void status(long id, String status);

  @Select(
      """
SELECT COUNT(*) FROM mr_lines m WHERE mr_id=#{id} AND required_qty >
CASE WHEN #{issued} THEN (SELECT COALESCE(SUM(i.issued_qty),0) FROM release_lines l JOIN material_issues i ON i.release_line_id=l.id WHERE l.mr_line_id=m.id)
ELSE (SELECT COALESCE(SUM(released_qty),0) FROM release_lines WHERE mr_line_id=m.id) END
""")
  int missing(long id, boolean issued);

  @Select("SELECT * FROM release_lines WHERE id=#{id} AND release_id=#{batch} FOR UPDATE")
  ReleaseLine lockLine(long id, long batch);

  @Select("SELECT * FROM material_issues WHERE id=#{id} FOR UPDATE")
  Issue lockIssue(long id);

  @Select("SELECT COALESCE(SUM(issued_qty),0) FROM material_issues WHERE release_line_id=#{id}")
  java.math.BigDecimal issued(long id);

  @Select("SELECT COALESCE(SUM(returned_qty),0) FROM material_returns WHERE issue_id=#{id}")
  java.math.BigDecimal returned(long id);

  @Select(
      "SELECT COUNT(*) FROM users u JOIN user_roles ur ON ur.user_id=u.id JOIN roles r ON"
          + " r.id=ur.role_id WHERE u.enabled AND u.id=#{id} AND r.code='TECHNICIAN'")
  int recipient(long id);

  @Select(
      "SELECT d.id FROM dispatches d JOIN work_orders o ON o.id=d.order_id WHERE"
          + " d.stage_id=#{stageId} AND o.mr_id=#{mrId} AND d.technician_id=#{technicianId} AND"
          + " d.status IN ('ASSIGNED','STARTED') ORDER BY d.id DESC LIMIT 1 FOR UPDATE")
  Long lockActiveRecipient(long mrId, long stageId, long technicianId);

  @Select(
      "select u.id,coalesce(u.display_name,u.login) name,exists(select 1 from work_orders o join"
          + " dispatches d on d.order_id=o.id where o.mr_id=#{mrId} and d.technician_id=u.id and"
          + " (#{stageId} is null or d.stage_id=#{stageId}) and d.status in ('ASSIGNED','STARTED'))"
          + " assigned from users u join user_roles ur on u.id=ur.user_id join roles r on"
          + " r.id=ur.role_id where u.enabled and r.code='TECHNICIAN' order by assigned desc,u.id")
  java.util.List<Recipient> recipients(@Param("mrId") Long mrId, @Param("stageId") Long stageId);

  @Select(
      """
SELECT r.id AS release_id,m.id AS mr_id,m.mr_no,s.name AS stage_name,r.batch_no,r.released_at,r.scope_note FROM material_releases r
JOIN work_stages s ON s.id=r.stage_id JOIN material_requests m ON m.id=s.mr_id
ORDER BY r.id DESC
""")
  java.util.List<Notice> notices();
}
