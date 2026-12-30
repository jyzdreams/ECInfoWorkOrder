package com.ec.workorder.modules.call.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.ec.workorder.modules.call.dto.SupervisorVO;
import com.ec.workorder.modules.call.entity.CallEntity;
import java.util.List;
import org.apache.ibatis.annotations.*;

@Mapper
public interface CallMapper extends BaseMapper<CallEntity> {
  @Select(
      "select exists(select 1 from sys_dicts where category='CALL_CODE' and item_code=#{code} and"
          + " enabled)")
  boolean validCode(String code);

  @Select("SELECT * FROM calls WHERE id=#{id} FOR UPDATE")
  CallEntity lock(long id);

  @Select(
      """
SELECT c.region AS region_code,c.customer_type,c.name AS customer_name_snap,c.address AS address_snap,
       COALESCE(NULLIF(bound.phone,''),NULLIF(def.phone,''),c.phone) AS phone_snap,
       COALESCE(NULLIF(bound.name,''),NULLIF(def.name,''),c.contact) AS contact_snap
FROM contracts k JOIN customers c ON c.id=k.customer_id
LEFT JOIN customer_contacts bound ON bound.id=k.contact_id AND bound.customer_id=k.customer_id
LEFT JOIN customer_contacts def ON def.customer_id=k.customer_id AND def.is_default=TRUE
WHERE k.id=#{id} FOR SHARE
""")
  CallEntity snapshot(long id);

  @Select(
      """
select u.display_name actor,a.action,a.created_at,
  case when a.action='NOTE' then a.after_data->>'$.note' when a.action in ('CREATE','UPDATE') then a.after_data->>'$.description' else coalesce(nullif(a.after_data->>'$.closeResult','null'),a.after_data->>'$.routeType') end note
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
        (r.code IN ('ADMIN','CS','CR','BOSS') OR (r.code='SUPERVISOR' AND
         (c.supervisor_id=u.id OR coalesce(c.region_code,b.region)=u.region_code)))))
      """;

  String BASE =
      """
select c.*,k.customer_id,k.contract_no,u.display_name supervisor_name,b.customer_type,b.region customer_region,b.business_category,
exists(select 1 from json_table(b.addresses_json,'$[*]' columns(addr varchar(500) path '$.address', en varchar(500) path '$.addressEn',blocked boolean path '$.noPhoto')) j where j.blocked and c.address_snap in (j.addr,j.en)) no_photo
from calls c join contracts k on k.id=c.contract_id join customers b on b.id=k.customer_id left join users u on u.id=c.supervisor_id where
""";

  @Select("select q.quote_no,q.status quote_status from quotations q where id=#{id}")
  CallEntity quote(long id);

  @Select(
      "select o.order_no,o.status order_status,u.display_name technician_name from work_orders o"
          + " left join dispatches d on d.order_id=o.id left join users u on u.id=d.technician_id"
          + " where o.id=#{id} order by d.id desc limit 1")
  CallEntity job(long id);

  @Insert(
      "insert into file_links(entity_type,entity_id,category,file_id) select"
          + " 'calls',#{id},'CALL',id from files where id=#{file} and uploaded_by=#{actor}")
  int attach(long actor, long id, long file);

  @Select(
      "select f.id,f.original_name originalName,f.mime_type mimeType,u.display_name"
          + " uploader,f.created_at createdAt from files f join users u on u.id=f.uploaded_by join"
          + " file_links l on l.file_id=f.id where l.entity_type='calls' and l.entity_id=#{id}")
  List<java.util.Map<String, Object>> attachments(long id);

  @Select(
      BASE
          + VISIBLE
          + """
           AND c.id < #{before} AND (#{status}='' OR c.status=#{status})
           AND (#{priority}='' OR c.priority=#{priority})
           AND (#{callType}='' or c.call_type=#{callType}) AND (#{regionCode}='' or coalesce(c.region_code,b.region)=#{regionCode})
AND (k.contract_no LIKE #{term} ESCAPE '!' OR c.contact_snap LIKE #{term} ESCAPE '!' OR c.phone_snap LIKE #{term} ESCAPE '!' OR c.call_no LIKE #{term} ESCAPE '!' OR c.customer_name_snap LIKE #{term} ESCAPE '!'
             OR c.description LIKE #{term} ESCAPE '!') ORDER BY c.id DESC LIMIT 50
""")
  List<CallEntity> search(
      long actor,
      String status,
      String priority,
      String term,
      long before,
      String callType,
      String regionCode);

  @Select(BASE + " c.id=#{id} AND " + VISIBLE)
  CallEntity visible(long actor, long id);
}
