package com.ec.workorder.modules.auth;

import org.apache.ibatis.annotations.*;

@Mapper
public interface AuthMapper {
  record Account(long id, String passwordHash, boolean enabled) {}

  @Update(
      "update users set last_login_at=current_timestamp where id=#{id} and enabled and"
          + " employment_status='ACTIVE'")
  void loggedIn(long id);

  @Select(
      "select auth_version from users where id=#{id} and enabled=1 and employment_status='ACTIVE'")
  Integer version(long id);

  // [F01/F02] 仅取认证所需字段。
  @Select("SELECT id,password_hash,enabled FROM users WHERE login=#{login}")
  Account find(String login);

  // [F01/F02] 每次请求实时核对角色授权。 [门禁9] 兼任财务的管理员仍只读。
  @Select(
      "SELECT EXISTS(SELECT 1 FROM user_roles u JOIN role_permissions p ON u.role_id=p.role_id"
          + " WHERE user_id=#{uid} AND permission=#{scope})"
          + " AND (#{scope} <> 'finance.write' OR NOT EXISTS(SELECT 1 FROM user_roles u"
          + " JOIN roles r ON r.id=u.role_id WHERE u.user_id=#{uid} AND r.code='ADMIN'))")
  boolean granted(@Param("uid") long uid, @Param("scope") String scope);

  @Insert(
      "INSERT INTO users(login,password_hash,display_name,region_code) VALUES"
          + " (#{login},#{hash},#{name},#{region})")
  void seed(String login, String hash, String name, String region);

  @Insert(
      "INSERT INTO user_roles SELECT u.id,r.id FROM users u CROSS JOIN roles r WHERE"
          + " u.login=#{login} AND r.code=#{role}")
  void bind(String login, String role);
}
