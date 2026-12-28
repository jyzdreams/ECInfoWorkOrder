package com.ec.workorder.modules.auth;

import com.ec.workorder.common.*;
import jakarta.servlet.http.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/auth")
@RequiredArgsConstructor
public class AuthController {
  private final AuthService auth;
  private final AuthMapper accounts;

  record Credentials(
      @NotBlank @Size(max = 80) String login, @NotBlank @Size(max = 72) String password) {}

  record Code(@NotBlank String authCode) {}

  // [F01/F02] 账号密码登录。
  @Permission("anonymous")
  @PostMapping("/login")
  public Result<Void> login(@Valid @RequestBody Credentials c, HttpServletRequest req) {
    return start(req, auth.login(c.login(), c.password()));
  }

  // [F01/F02] 钉钉免登入口。
  @Permission("anonymous")
  @PostMapping("/dingtalk")
  public Result<Void> ding(@Valid @RequestBody Code c, HttpServletRequest req) {
    return start(req, auth.ding(c.authCode()));
  }

  // [F01/F02] 换发会话，防止沿用登录前的会话标识。
  private Result<Void> start(HttpServletRequest req, long id) {
    var old = req.getSession(false);
    if (old != null) old.invalidate();
    var version = accounts.version(id);
    if (version == null)
      throw new BizException(
          org.springframework.http.HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS");
    accounts.loggedIn(id);
    req.getSession().setAttribute("version", version);
    req.getSession().setAttribute("uid", id);
    return Result.ok();
  }

  // [F01/F02] 注销当前会话。
  @Permission("session")
  @PostMapping("/logout")
  public Result<Void> logout(HttpSession session) {
    session.invalidate();
    return Result.ok();
  }
}
