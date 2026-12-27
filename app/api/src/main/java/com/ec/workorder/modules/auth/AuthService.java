package com.ec.workorder.modules.auth;

import static org.springframework.http.HttpStatus.*;

import com.ec.workorder.common.BizException;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class AuthService {
  private final AuthMapper users;
  private final BCryptPasswordEncoder encoder;
  private final java.util.Optional<AuthProvider> provider;

  // [F01/F02] 校验 BCrypt 字节上限，账号不存在和密码错误统一响应。
  public long login(String login, String password) {
    var account = users.find(login);
    if (account == null
        || !account.enabled()
        || password.getBytes(java.nio.charset.StandardCharsets.UTF_8).length > 72
        || !encoder.matches(password, account.passwordHash()))
      throw new BizException(UNAUTHORIZED, "INVALID_CREDENTIALS");
    return account.id();
  }

  // [F01/F02] 未接入钉钉时明确返回 501。
  public long ding(String code) {
    return provider
        .orElseThrow(() -> new BizException(NOT_IMPLEMENTED, "DINGTALK_DISABLED"))
        .authenticate(code);
  }
}
