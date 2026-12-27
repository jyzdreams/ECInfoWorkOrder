package com.ec.workorder.modules.governance.dto;

import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

public final class GovernanceForms {
  public record Create(
      @NotNull @Pattern(regexp = "CANCEL_ORDER|MATERIAL_CHANGE|REFUND") String changeType,
      @Positive Long quotationId,
      @Positive Long mrId,
      @Positive Long poId,
      @Positive Long workOrderId,
      @Positive Long invoiceId,
      @NotBlank @Size(max = 250) String summary,
      @Size(max = 3000) String detail) {}

  public record Review(
      @NotNull @Pattern(regexp = "APPROVED|REJECTED|CLOSED") String status,
      @NotBlank @Size(max = 1000) String resolutionNote) {}

  public record Source(
      String kind,
      long id,
      String number,
      Long quotationId,
      Long mrId,
      Long poId,
      Long workOrderId,
      Long invoiceId) {}

  public record Audit(
      long id,
      String displayName,
      String action,
      String entity,
      long entityId,
      LocalDateTime createdAt,
      String note,
      String beforeData,
      String afterData) {}

  public record Calls(
      long total, long pending, long closed, long quoted, long dispatched, long urgent) {}

  public record Quotes(long pool, long following, long won, long lost, BigDecimal conversion) {}

  public record Tender(
      long pending, long submitted, long won, long lost, long cancelled, long noBid) {}

  public record Field(long active, long blocked, long completed, long maintaining, long expired) {}

  public record Warehouse(
      long pending, long preparing, long partial, long awaitingIssue, long returns) {}

  public record Finance(String invoiced, String received, String outstanding, long reversed) {}

  public record Changes(long pending, long closed) {}

  public record Overview(
      Calls calls,
      Tender tenders,
      Quotes quotes,
      Field field,
      Warehouse warehouse,
      Finance finance,
      Changes changes) {}
}
