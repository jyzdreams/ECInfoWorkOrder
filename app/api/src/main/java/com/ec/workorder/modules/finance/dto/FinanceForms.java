package com.ec.workorder.modules.finance.dto;

import com.ec.workorder.modules.finance.entity.*;
import com.fasterxml.jackson.annotation.JsonFormat;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.*;
import java.util.List;

public final class FinanceForms {
  public record Issue(
      @NotBlank @Size(max = 128) String invoiceNo,
      @Positive long contractId,
      @Positive Long quotationId,
      @Positive Long orderId,
      @NotNull @Positive @Digits(integer = 16, fraction = 2) BigDecimal amount,
      @NotNull LocalDate dueDate,
      boolean missingDocs,
      @Size(max = 500) String missingDescription,
      @Size(max = 500) String waiverReason,
      LocalDate invoiceDate,
      @Size(max = 200) String billTo,
      boolean fromPending,
      @Positive Long periodId,
      @Size(max = 80) String paymentTerms,
      @Size(min = 1, max = 500) List<@Valid @NotNull Item> items,
      @Size(max = 40) String paymentMethod,
      @Size(max = 120) String warranty,
      @Size(max = 128) String jobCode,
      @Size(max = 80) String deliveryMethod,
      @Size(max = 500) String invoiceNote,
      @Size(max = 500) String shortReason) {}

  public record Item(
      @NotBlank @Size(max = 200) String name,
      @Size(max = 120) String model,
      @Size(max = 30) String unit,
      @NotNull @Positive @Digits(integer = 9, fraction = 3) BigDecimal qty,
      @NotNull @PositiveOrZero @Digits(integer = 16, fraction = 2) BigDecimal unitPrice) {
    @com.fasterxml.jackson.annotation.JsonProperty(
        access = com.fasterxml.jackson.annotation.JsonProperty.Access.READ_ONLY)
    public BigDecimal getSubtotal() {
      return qty.multiply(unitPrice).setScale(2, java.math.RoundingMode.HALF_UP);
    }
  }

  public record Pending(
      long contractId,
      String contractNo,
      String customerName,
      Long quotationId,
      Long orderId,
      String number,
      String source,
      @JsonFormat(shape = JsonFormat.Shape.STRING) BigDecimal referenceAmount,
      @JsonFormat(shape = JsonFormat.Shape.STRING) BigDecimal issued,
      @JsonFormat(shape = JsonFormat.Shape.STRING) BigDecimal remaining,
      boolean missingDocs,
      String itemsJson,
      Long periodId,
      LocalDate dueDate,
      long customerId,
      LocalDate sourceDate,
      LocalDate serviceStart,
      LocalDate serviceEnd,
      String frequency,
      String terms) {}

  public record Receipt(
      @NotBlank @Size(max = 64) String channel,
      @NotBlank @Size(max = 128) String referenceNo,
      @NotNull @Positive @Digits(integer = 16, fraction = 2) BigDecimal amount,
      @NotNull LocalDateTime receivedAt,
      @NotNull @Pattern(regexp = "BANK|FIELD|CASH|CHEQUE") String sourceType,
      @NotBlank @Size(max = 32) String handoverStatus,
      @Size(max = 500) String remark,
      @Positive Long invoiceId) {}

  public record Line(
      @Positive long invoiceId,
      @NotNull @Positive @Digits(integer = 16, fraction = 2) BigDecimal amount) {}

  public record Split(
      @Positive long paymentId,
      @NotEmpty @Size(max = 500) List<@NotNull @Valid Line> allocations) {}

  public record Red(
      @NotNull @Pattern(regexp = "INVOICE|PAYMENT|ALLOCATION") String targetType,
      @Positive long targetId,
      @NotNull @Positive @Digits(integer = 16, fraction = 2) BigDecimal amount,
      @Size(max = 500) String reason) {}

  public record Option(long id, String number) {}

  public record Docs(
      List<Long> papers,
      List<Long> reports,
      List<Long> photos,
      List<String> clientPos,
      boolean fieldPaidExempt) {}

  public record Balance(
      @JsonFormat(shape = JsonFormat.Shape.STRING) BigDecimal net,
      @JsonFormat(shape = JsonFormat.Shape.STRING) BigDecimal allocated,
      @JsonFormat(shape = JsonFormat.Shape.STRING) BigDecimal balance,
      String status) {}

  public record Entry<T>(T original, Balance totals) {}

  public record Ledger(
      List<Entry<Invoice>> invoices,
      List<Entry<Payment>> payments,
      List<Entry<Allocation>> allocations,
      List<Reversal> reversals,
      String invoiced,
      String received,
      String outstanding) {}
}
