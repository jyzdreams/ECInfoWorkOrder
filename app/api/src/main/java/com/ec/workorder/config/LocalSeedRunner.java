package com.ec.workorder.config;

import com.ec.workorder.modules.auth.AuthMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
@Profile("local")
@RequiredArgsConstructor
public class LocalSeedRunner implements CommandLineRunner {
  private final AuthMapper users;
  private final BCryptPasswordEncoder encoder;

  @Value("${LOCAL_PASSWORD}")
  private String password;

  // [F01/F02] 仅首次初始化，避免重置已存在的密码和角色。
  @Transactional
  public void run(String... args) {
    if (password.length() < 12
        || password.getBytes(java.nio.charset.StandardCharsets.UTF_8).length > 72)
      throw new IllegalArgumentException("本地密码至少12字符，最多72字节");
    if (users.find("cs") == null) {
      users.seed(encoder.encode(password));
      users.bind();
    }
  }
}
