package com.ec.workorder.modules.call.mapper;

import org.apache.ibatis.annotations.*;

@Mapper
public interface ReplayMapper {
  record Entry(long id, String requestHash, String responseJson) {}

  @Insert(
      """
      INSERT INTO idempotency_keys(user_id,action,idem_key,request_hash)
      VALUES(#{actor},#{action},#{key},#{hash}) ON DUPLICATE KEY UPDATE id=id
      """)
  void reserve(long actor, String action, String key, String hash);

  @Select(
      """
      SELECT id,request_hash,response_json FROM idempotency_keys
      WHERE user_id=#{actor} AND action=#{action} AND idem_key=#{key} FOR UPDATE
      """)
  Entry lock(long actor, String action, String key);

  @Update("UPDATE idempotency_keys SET response_json=#{response} WHERE id=#{id}")
  void finish(long id, String response);
}
