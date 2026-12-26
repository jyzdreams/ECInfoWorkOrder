package com.ec.workorder.modules.auth;

public interface AuthProvider {
  // [F01/F02] 校验一次性免登码并关联已有用户。
  long authenticate(String authCode);
}
