package com.ec.workorder.modules.instant.dto;

import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public final class InstantForms {
  public record Archive(
      @NotNull @Positive @Digits(integer = 16, fraction = 2) BigDecimal amount,
      @NotBlank @Size(max = 1000) String description) {}

  public record Entry(
      long reportId,
      String orderNo,
      String contractNo,
      String contentJson,
      boolean paidOnSite,
      BigDecimal paymentAmount,
      String paymentMethod,
      String customerName,
      String paymentNote,
      String quoteNo,
      BigDecimal amount,
      String description) {}

  public record Direct(
      @Positive Long orderId,
      @Positive Long contractId,
      @Size(max = 1000) String problem,
      boolean urgent,
      @NotNull @Positive Long technicianId,
      @NotNull LocalDateTime startAt,
      @NotNull LocalDateTime endAt,
      boolean confirmConflict,
      List<Clash> confirmedConflicts) {}

  public record Clash(
      String orderNo, String orderType, LocalDateTime startAt, LocalDateTime endAt) {}

  public record Outcome(Long orderId, Long dispatchId, List<Clash> conflicts) {}
}
