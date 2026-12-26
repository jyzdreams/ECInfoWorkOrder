package com.ec.workorder.modules.field.dto;

import com.ec.workorder.modules.field.entity.*;
import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.constraints.*;
import java.util.List;

public class CompletionForms {
  public record Item(
      @com.fasterxml.jackson.annotation.JsonAlias({"productName", "itemName"}) @NotBlank
          String name,
      String model,
      String location) {}

  public record Document(
      @NotNull JsonNode content,
      Long signatureFileId,
      boolean missingSignature,
      @Size(max = 500) String missingReason,
      List<@NotNull Long> photoFileIds,
      boolean needQuote,
      boolean instantRepair,
      boolean paidOnSite,
      @Positive @Digits(integer = 16, fraction = 2) java.math.BigDecimal paymentAmount,
      @Pattern(regexp = "CASH|TRANSFER|CHEQUE|OTHER") String paymentMethod,
      @Size(max = 500) String paymentNote,
      @Positive Long paymentFileId,
      List<@NotNull @jakarta.validation.Valid Item> quoteItems) {}

  public record Expense(
      @NotNull @Pattern(regexp = "MTR|BUS|TAXI|VAN|OTHER") String transportMode,
      @NotNull @Positive @Digits(integer = 16, fraction = 2) java.math.BigDecimal amount,
      Long receiptFileId,
      @Size(max = 500) String remark,
      Long prevId) {}

  public record Rework(@NotBlank String reason, String stageSummary) {}

  public record Stage(long id, String name, String status) {}

  public record Attachment(
      String entityType, long entityId, String category, long fileId, String originalName) {}

  public record Summary(
      WorkOrder order,
      List<Stage> stages,
      List<ServiceReport> serviceReports,
      CompletionPaper completionPaper,
      List<TravelExpense> travelExpenses,
      List<Attachment> files,
      List<WorkOrder> reworks) {}
}
