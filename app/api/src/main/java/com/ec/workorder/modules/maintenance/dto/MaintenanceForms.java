package com.ec.workorder.modules.maintenance.dto;

import jakarta.validation.constraints.*;
import java.time.*;
import java.util.List;

public final class MaintenanceForms {
  public record Create(
      @NotNull @Positive Long contractId,
      @NotNull LocalDate startDate,
      @NotNull LocalDate endDate,
      @Min(1) @Max(1000) int totalVisits,
      @NotBlank @Size(max = 200) String cycleDescription,
      @NotEmpty @Size(max = 1000) List<@NotNull LocalDate> scheduledDates,
      boolean combined,
      @Positive Long mrId) {}

  public record Assign(
      @Positive long technicianId,
      @NotNull LocalDateTime startAt,
      @NotNull LocalDateTime endAt,
      boolean confirmConflict) {}

  public record Row(
      long id,
      String planNo,
      String contractNo,
      long workOrderId,
      String orderNo,
      LocalDate startDate,
      LocalDate endDate,
      String cycleDescription,
      int totalVisits,
      int completedVisits,
      String groupId,
      String status,
      String customerName,
      String operatorName,
      String region,
      Long latestSr,
      java.math.BigDecimal amount) {}

  public record Period(
      long id,
      int visitNo,
      LocalDate scheduledDate,
      String status,
      Long dispatchId,
      String dispatchStatus,
      String technicianName,
      LocalDateTime startAt,
      Long serviceReportId,
      LocalDateTime submittedAt,
      String quoteNo,
      Long quoteId,
      Boolean missingSignature) {}

  public record Repair(
      long mrId,
      String mrNo,
      String mrStatus,
      String orderNo,
      String orderStatus,
      Long paperId,
      long orderId) {}

  public record Option(long id, String mrNo) {}

  public record Detail(
      Row plan,
      List<Period> visits,
      Repair repair,
      List<java.util.Map<String, Object>> bills,
      List<java.util.Map<String, Object>> history) {}
}
