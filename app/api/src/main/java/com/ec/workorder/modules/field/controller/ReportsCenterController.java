package com.ec.workorder.modules.field.controller;

import com.ec.workorder.common.*;
import com.ec.workorder.modules.field.service.FieldReports;
import java.util.*;
import org.springframework.web.bind.annotation.*;

@RestController
@lombok.RequiredArgsConstructor
public class ReportsCenterController {
  private final FieldReports reports;

  @GetMapping("/api/v1/field-reports")
  @Permission("field.reports")
  public Result<List<Map<String, Object>>> list(
      @RequestAttribute long actor, @RequestParam(defaultValue = "false") boolean unsignedSr) {
    return Result.ok(reports.list(actor, unsignedSr));
  }
}
