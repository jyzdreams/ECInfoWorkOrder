package com.ec.workorder.modules.maintenance.controller;

import com.ec.workorder.common.*;
import com.ec.workorder.modules.maintenance.service.MaintenanceService;
import java.time.LocalDate;
import org.springframework.web.bind.annotation.*;

@RestController
@lombok.RequiredArgsConstructor
public class VisitController {
  private final MaintenanceService service;

  public record Schedule(@jakarta.validation.constraints.NotNull LocalDate scheduledDate) {}

  @PutMapping("/api/v1/maintenance/visits/{id}/schedule")
  @Permission("maintenance.write")
  public Result<Void> schedule(
      @RequestAttribute long actor,
      @PathVariable long id,
      @RequestBody @jakarta.validation.Valid Schedule f) {
    service.schedule(actor, id, f.scheduledDate());
    return Result.ok();
  }
}
