package com.ec.workorder.common;

import org.apache.ibatis.annotations.*;

@Mapper
public interface AuditMapper {
  record Entry(long actor, String action, String entity, long id, String before, String after) {}

  // [F01/F02] 审计只开放追加操作。
  @Insert(
      "INSERT INTO audit_logs(user_id,action,entity,entity_id,before_data,after_data)"
          + " VALUES(#{actor},#{action},#{entity},#{id},#{before},#{after})")
  void append(Entry entry);
}
