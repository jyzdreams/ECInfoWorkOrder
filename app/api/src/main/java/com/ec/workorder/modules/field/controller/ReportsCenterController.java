package com.ec.workorder.modules.field.controller;

import com.ec.workorder.common.*;
import com.ec.workorder.modules.field.service.FieldReports;
import java.util.*;
import org.springframework.web.bind.annotation.*;

@RestController
@lombok.RequiredArgsConstructor
public class ReportsCenterController {
  private final FieldReports reports;
  private final com.ec.workorder.modules.field.service.CompletionService completion;

  public record Original(@jakarta.validation.constraints.Positive long fileId) {}

  @PostMapping("/api/v1/field-reports/SR/{id}/supplement")
  @Permission("session")
  public Result<Void> supplement(
      @RequestAttribute long actor,
      @PathVariable long id,
      @jakarta.validation.Valid @RequestBody Original original) {
    completion.supplement(actor, id, original.fileId());
    return Result.ok(null);
  }

  @PostMapping("/api/v1/field-reports/CP/{id}/supplement")
  @Permission("session")
  public Result<Void> supplementPaper(
      @RequestAttribute long actor,
      @PathVariable long id,
      @jakarta.validation.Valid @RequestBody Original original) {
    completion.supplementPaper(actor, id, original.fileId());
    return Result.ok(null);
  }

  @GetMapping("/api/v1/field-reports/{entity}/{id}/logs")
  @Permission("field.reports")
  public Result<List<Map<String, Object>>> logs(
      @RequestAttribute long actor, @PathVariable String entity, @PathVariable long id) {
    return Result.ok(reports.logs(actor, entity, id, null));
  }

  @PostMapping("/api/v1/field-reports/{entity}/{id}/logs")
  @Permission("field.reports")
  public Result<List<Map<String, Object>>> log(
      @RequestAttribute long actor,
      @PathVariable String entity,
      @PathVariable long id,
      @jakarta.validation.Valid @RequestBody FieldReports.Delivery form) {
    return Result.ok(reports.logs(actor, entity, id, form));
  }

  @GetMapping("/api/v1/field-reports")
  @Permission("field.reports")
  public Result<List<Map<String, Object>>> list(
      @RequestAttribute long actor, @RequestParam(defaultValue = "false") boolean unsignedSr) {
    return Result.ok(reports.list(actor, unsignedSr));
  }
}
