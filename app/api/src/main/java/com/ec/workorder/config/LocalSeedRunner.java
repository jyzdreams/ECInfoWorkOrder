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
    seed("cs", "客服", "CS", null);
    seed("tender1", "标书专员", "TENDER", null);
    seed("admin1", "系统管理员", "ADMIN", "HK");
    seed("finance1", "财务会计", "FINANCE", "HK");
    seed("sup_hk", "陈主管", "SUPERVISOR", "HK");
    seed("sup_kln", "林主管", "SUPERVISOR", "KLN");
    seed("quoter1", "报价员", "QUOTER", null);
    seed("quoter2", "报价员二", "QUOTER", null);
    // [F14~F15/门禁5] 本地演示跨区任务隔离。
    seed("cr1", "客戶關係部", "CR", null);
    seed("pur1", "採購部", "PUR", null);
    seed("boss1", "管理層", "BOSS", null);
    seed("tech1", "张师傅", "TECHNICIAN", "HK");
    seed("tech2", "李师傅", "TECHNICIAN", "KLN");
    seed("warehouse1", "仓管员", "WAREHOUSE", null);
  }

  // [F04] 已有账号保留原密码与授权。
  private void seed(String login, String name, String role, String region) {
    if (users.find(login) == null) {
      users.seed(login, encoder.encode(password), name, region);
      users.bind(login, role);
    }
  }
}
