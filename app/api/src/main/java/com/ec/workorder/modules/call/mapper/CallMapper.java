package com.ec.workorder.modules.call.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.ec.workorder.modules.call.dto.SupervisorVO;
import com.ec.workorder.modules.call.entity.CallEntity;
import java.util.List;
import org.apache.ibatis.annotations.*;

@Mapper
public interface CallMapper extends BaseMapper<CallEntity> {
  @Select("SELECT * FROM calls WHERE id=#{id} FOR UPDATE")
  CallEntity lock(long id);

  @Select(
      """
SELECT c.name AS customer_name_snap,c.address AS address_snap,c.phone AS phone_snap,c.contact AS contact_snap
FROM contracts k JOIN customers c ON c.id=k.customer_id WHERE k.id=#{id} FOR SHARE
""")
  CallEntity snapshot(long id);

  @Select(
      """
select u.display_name actor,a.action,a.created_at,
  case when a.action='CREATE' then a.after_data->>'$.description' else coalesce(nullif(a.after_data->>'$.closeResult','null'),a.after_data->>'$.routeType') end note
from audit_logs a join users u on u.id=a.user_id
where a.entity='calls' and a.entity_id=#{id} order by a.id
""")
  List<CallEntity.Event> history(long id);

  String DIRECTORY =
      """
      SELECT u.id,u.display_name,u.region_code FROM users u
      JOIN user_roles ur ON ur.user_id=u.id JOIN roles r ON r.id=ur.role_id
      WHERE u.enabled AND r.code='SUPERVISOR' AND u.region_code IS NOT NULL
      """;

  @Select(DIRECTORY + " AND u.id=#{id} FOR SHARE")
  SupervisorVO supervisor(long id);

  @Select(
      DIRECTORY
          + " AND (u.display_name LIKE #{term} ESCAPE '!' OR u.region_code LIKE #{term} ESCAPE '!')"
          + " ORDER BY u.id")
  List<SupervisorVO> directory(String term);

  String VISIBLE =
      """
      (EXISTS (SELECT 1 FROM user_roles ur JOIN roles r ON r.id=ur.role_id
        JOIN users u ON u.id=ur.user_id WHERE u.id=#{actor} AND
        (r.code IN ('ADMIN','CS') OR (r.code='SUPERVISOR' AND
         (c.supervisor_id=u.id OR c.region_code=u.region_code)))))
      """;

  @Select(
      "SELECT c.* FROM calls c WHERE "
          + VISIBLE
          + """
            AND c.id < #{before} AND (#{status}='' OR c.status=#{status})
            AND (#{priority}='' OR c.priority=#{priority})
            AND (c.call_no LIKE #{term} ESCAPE '!' OR c.customer_name_snap LIKE #{term} ESCAPE '!'
              OR c.description LIKE #{term} ESCAPE '!') ORDER BY c.id DESC LIMIT 50
            """)
  List<CallEntity> search(long actor, String status, String priority, String term, long before);

  @Select(
      "SELECT c.*, k.contract_no FROM calls c join contracts k on k.id=c.contract_id WHERE"
          + " c.id=#{id} AND "
          + VISIBLE)
  CallEntity visible(long actor, long id);
}
