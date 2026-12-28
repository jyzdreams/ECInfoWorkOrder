package com.ec.workorder.modules.field.dto;

import jakarta.validation.constraints.*;
import java.time.LocalDate;
import java.time.LocalDateTime;

public class FieldForms {
  public record Source(Long callId, Long mrId) {}

  public record Option(Long callId, Long mrId, String sourceNo, String contractNo) {}

  public record Origin(long contractId, String regionCode) {}

  public record Schedule(
      Long stageId,
      @NotNull Long technicianId,
      @NotNull LocalDateTime startAt,
      @NotNull LocalDateTime endAt,
      boolean confirmConflict) {}

  public record Block(@Size(max = 4000) String reason) {}

  public record Technician(
      long id,
      String displayName,
      String regionCode,
      int todayCount,
      String skills,
      String phone,
      String email,
      boolean onLeave) {}

  public record OrderView(
      long id,
      String orderNo,
      String contractNo,
      String status,
      Long stageId,
      String stageName,
      String stageStatus,
      String orderType,
      Long planId,
      String customerName,
      String operatorName,
      Long callId,
      Long mrId,
      Long parentOrderId,
      String problem,
      String regionCode,
      String photoWarning) {}

  public record Phase(long mrId, String status) {}

  public record Task(
      long id,
      long orderId,
      Long stageId,
      long technicianId,
      String technicianName,
      String contractNo,
      String customerName,
      String contact,
      String phone,
      String address,
      String orderNo,
      String stageName,
      String stageStatus,
      LocalDateTime startAt,
      LocalDateTime endAt,
      String status,
      String blockedReason,
      String orderType,
      String orderStatus,
      String problem,
      String priority,
      boolean paidOnSite,
      Long parentOrderId,
      Long visitId,
      Integer visitNo,
      Integer totalVisits,
      Integer completedVisits,
      String planNo,
      LocalDate scheduledDate,
      String operatorName,
      String photoWarning) {}
}
