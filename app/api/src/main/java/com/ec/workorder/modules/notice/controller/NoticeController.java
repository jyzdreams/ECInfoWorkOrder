package com.ec.workorder.modules.notice.controller;

import com.ec.workorder.common.*;
import com.ec.workorder.modules.notice.dto.NoticeForms.*;
import com.ec.workorder.modules.notice.service.NoticeService;
import java.util.List;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1")
@lombok.RequiredArgsConstructor
public class NoticeController {
  private final NoticeService service;

  @GetMapping("/notifications")
  @Permission("session")
  public Result<Inbox> list(@RequestAttribute long actor) {
    return Result.ok(service.list(actor));
  }

  @PostMapping("/notifications/{id}/read")
  @Permission("session")
  public Result<Void> read(@RequestAttribute long actor, @PathVariable long id) {
    service.read(actor, id);
    return Result.ok();
  }

  @PostMapping("/notifications/read-all")
  @Permission("session")
  public Result<Void> all(@RequestAttribute long actor) {
    service.read(actor, null);
    return Result.ok();
  }

  @GetMapping("/auth/profile")
  @Permission("session")
  public Result<Profile> profile(@RequestAttribute long actor) {
    return Result.ok(service.profile(actor));
  }

  @GetMapping("/customers/{id}/related")
  @Permission("contracts.read")
  public Result<List<Link>> related(@RequestAttribute long actor, @PathVariable long id) {
    return Result.ok(service.related(actor, id));
  }

  @GetMapping("/registry-summary/{module}/{id}")
  @Permission("contracts.read")
  public Result<Link> summary(
      @RequestAttribute long actor, @PathVariable String module, @PathVariable long id) {
    return Result.ok(service.summary(actor, module, id));
  }

  @GetMapping("/entity-number/{module}/{id}")
  @Permission("contracts.read")
  public Result<String> number(
      @RequestAttribute long actor, @PathVariable String module, @PathVariable long id) {
    return Result.ok(service.number(actor, module, id));
  }
}
