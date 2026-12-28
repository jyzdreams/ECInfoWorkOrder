package com.ec.workorder.common;

import static org.springframework.http.HttpStatus.*;

import com.ec.workorder.modules.auth.AuthMapper;
import jakarta.servlet.http.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.HandlerInterceptor;

@Component
@RequiredArgsConstructor
public class AuthInterceptor implements HandlerInterceptor {
  private final AuthMapper users;

  // [F01/F02] 仅显式标记的登录接口允许匿名，其他接口默认拒绝。
  @Override
  public boolean preHandle(HttpServletRequest req, HttpServletResponse res, Object handler) {
    var permission =
        handler instanceof HandlerMethod method
            ? method.getMethodAnnotation(Permission.class)
            : null;
    var session = req.getSession(false);
    Long uid = session == null ? null : (Long) session.getAttribute("uid");
    String scope = permission == null ? "" : permission.value();
    if (uid == null && !scope.equals("anonymous"))
      throw new BizException(UNAUTHORIZED, "LOGIN_REQUIRED");
    // [F01/F02] 登录和退出同样要求同源自定义写头。
    if (!java.util.Set.of("GET", "HEAD").contains(req.getMethod())
        && !"1".equals(req.getHeader("X-EC-Request")))
      throw new BizException(FORBIDDEN, "WRITE_HEADER_REQUIRED");
    if (scope.equals("anonymous")) return true;
    var version = users.version(uid);
    if (version == null || !version.equals(session.getAttribute("version"))) {
      session.invalidate();
      throw new BizException(FORBIDDEN, "ACCESS_DENIED");
    }
    if (!scope.equals("session") && (scope.isBlank() || !users.granted(uid, scope)))
      throw new BizException(FORBIDDEN, "ACCESS_DENIED");
    req.setAttribute("actor", uid);
    return true;
  }
}
