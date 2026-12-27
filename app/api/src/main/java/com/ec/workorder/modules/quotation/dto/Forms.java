package com.ec.workorder.modules.quotation.dto;

import com.ec.workorder.modules.quotation.entity.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.util.List;

public final class Forms {
  public record Create(
      @NotNull @Positive Long contractId,
      @Pattern(regexp = "CALL|DIRECT|SR|TENDER") String sourceType,
      @Positive Long sourceCallId,
      @Positive Long sourceSrId,
      @Positive Long sourceTenderId,
      @Pattern(regexp = "P|M|MP") String category,
      @Min(1) @Max(120) Integer serviceEveryMonths,
      java.time.LocalDate contractStart,
      java.time.LocalDate contractEnd,
      @Size(max = 200) String title,
      java.time.LocalDate validUntil,
      @Size(max = 80) String leadTime,
      @Size(max = 120) String paymentTerms,
      @Size(max = 80) String warrantyPeriod,
      @Size(max = 1000) String remark) {
    public Create(Long c, String s, Long call, Long sr, Long tender, String category) {
      this(c, s, call, sr, tender, category, null, null, null, null, null, null, null, null, null);
    }
  }

  public record Terms(
      @Size(max = 200) String title,
      java.time.LocalDate validUntil,
      @Size(max = 80) String leadTime,
      @Size(max = 120) String paymentTerms,
      @Size(max = 80) String warrantyPeriod,
      @Size(max = 1000) String remark,
      @Min(1) @Max(120) Integer serviceEveryMonths,
      java.time.LocalDate contractStart,
      java.time.LocalDate contractEnd) {}

  public record Item(
      @Size(max = 120) String model,
      @Size(max = 200) String itemName,
      @Pattern(regexp = "MATERIAL|SERVICE") String itemType,
      @Size(max = 30) String unit,
      @NotNull @Positive @Digits(integer = 9, fraction = 3) BigDecimal qty,
      @NotNull @PositiveOrZero @Digits(integer = 16, fraction = 2) BigDecimal unitPrice,
      @PositiveOrZero @Digits(integer = 16, fraction = 2) BigDecimal discount) {
    public Item {
      if (itemType == null) itemType = "MATERIAL";
      if (itemName == null || itemName.isBlank()) itemName = model;
    }
  }

  public record Add(
      @NotEmpty @Size(max = 500) List<@Valid @NotNull Item> items,
      @PositiveOrZero @Digits(integer = 16, fraction = 2) BigDecimal discount,
      @Size(max = 4000) String remark,
      List<@NotNull @Positive Long> attachmentFileIds,
      @Min(1) @Max(120) Integer serviceEveryMonths,
      java.time.LocalDate contractStart,
      java.time.LocalDate contractEnd) {}

  public record Accept(@NotNull Long versionId) {}

  public record Win(
      @NotNull Long versionId,
      @Size(max = 100) List<@NotBlank @Size(max = 120) String> stages,
      java.time.LocalDate customerAcceptedAt,
      @Size(max = 500) String acceptanceNote,
      @Size(max = 128) String customerPoNo,
      @Size(max = 30) List<@Positive @NotNull Long> confirmFileIds) {}

  public record Reject(@NotBlank @Size(max = 500) String reason) {}

  public record Won(Long quotationId, Long mrId, String mrNo, boolean reused) {}

  public record Attachment(Long id, String originalName) {}

  public record ContractOption(long id, String contractNo, String name) {}

  public record Access(
      long actor,
      boolean write,
      boolean calls,
      boolean registry,
      boolean registryRead,
      boolean callWrite,
      boolean quotes,
      boolean tenders,
      boolean tenderWrite,
      boolean warehouse,
      boolean warehouseWrite,
      boolean dispatch,
      boolean dispatchWrite,
      boolean reports,
      boolean changes,
      boolean changesWrite,
      boolean review,
      boolean audit,
      boolean finance,
      boolean financeWrite,
      boolean maintenance,
      boolean maintenanceWrite,
      boolean completion,
      boolean fieldReports,
      boolean settings) {}

  public record Version(
      @com.fasterxml.jackson.annotation.JsonUnwrapped Revision revision,
      List<Attachment> attachments) {}

  public record Detail(
      @com.fasterxml.jackson.annotation.JsonUnwrapped Quotation quotation,
      List<Version> versions,
      List<String> stages) {}
}
