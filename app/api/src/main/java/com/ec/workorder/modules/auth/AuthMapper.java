package com.ec.workorder.modules.auth;

import org.apache.ibatis.annotations.*;

@Mapper
public interface AuthMapper {
  record Account(long id, String passwordHash) {}

  // [F01/F02] 仅取认证所需字段。
  @Select("SELECT id,password_hash FROM users WHERE login=#{login}")
  Account find(String login);

  // [F01/F02] 每次请求实时核对角色授权。
  @Select(
      "SELECT EXISTS(SELECT 1 FROM user_roles u JOIN role_permissions p ON u.role_id=p.role_id"
          + " WHERE user_id=#{uid} AND permission=#{scope})")
  boolean granted(@Param("uid") long uid, @Param("scope") String scope);

  // [F01/F02] 本地初始化客服账号。
  @Insert("INSERT INTO users(login,password_hash) VALUES ('cs',#{hash})")
  void seed(String hash);

  // [F01/F02] 本地客服仅绑定 CS 角色。
  @Insert(
      "INSERT INTO user_roles SELECT u.id,r.id FROM users u CROSS JOIN roles r WHERE u.login='cs'"
          + " AND r.code='CS'")
  void bind();
}
