package com.ec.workorder.modules.field.service;

import com.ec.workorder.modules.instant.dto.InstantForms.Clash;
import com.ec.workorder.modules.instant.mapper.InstantMapper;
import java.time.LocalDateTime;
import java.util.List;

@org.springframework.stereotype.Service
@lombok.RequiredArgsConstructor
public class Scheduling {
  private final InstantMapper mapper;

  public static class Conflict extends RuntimeException {
    public final List<Clash> conflicts;

    Conflict(List<Clash> conflicts) {
      this.conflicts = conflicts;
    }
  }

  // Caller holds the technician lock until the assignment commits.
  public void check(
      long tech, LocalDateTime start, LocalDateTime end, Long exclude, boolean confirmed) {
    if (confirmed) return;
    var conflicts = mapper.clashes(tech, start, end, exclude);
    if (!conflicts.isEmpty()) throw new Conflict(conflicts);
  }
}
