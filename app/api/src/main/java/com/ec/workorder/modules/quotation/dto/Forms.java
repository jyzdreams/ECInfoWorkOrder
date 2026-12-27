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
      @Pattern(regexp = "P|M|MP") String category) {}

  public record Item(
      @NotBlank @Size(max = 120) String model,
      @NotNull @Positive @Digits(integer = 9, fraction = 3) BigDecimal qty,
      @NotNull @PositiveOrZero @Digits(integer = 16, fraction = 2) BigDecimal unitPrice,
      @PositiveOrZero @Digits(integer = 16, fraction = 2) BigDecimal discount) {}

  public record Add(
      @NotEmpty @Size(max = 500) List<@Valid @NotNull Item> items,
      @PositiveOrZero @Digits(integer = 16, fraction = 2) BigDecimal discount,
      @Size(max = 4000) String remark,
      List<@NotNull @Positive Long> attachmentFileIds) {}

  public record Accept(@NotNull Long versionId) {}

  public record Win(
      @NotNull Long versionId,
      @NotEmpty @Size(max = 100) List<@NotBlank @Size(max = 120) String> stages) {}

  public record Reject(@NotBlank @Size(max = 500) String reason) {}

  public record Won(Long quotationId, long mrId, String mrNo, boolean reused) {}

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
      boolean review,
      boolean audit,
      boolean finance,
      boolean financeWrite,
      boolean maintenance,
      boolean maintenanceWrite,
      boolean completion) {}

  public record Version(
      @com.fasterxml.jackson.annotation.JsonUnwrapped Revision revision,
      List<Attachment> attachments) {}

  public record Detail(
      @com.fasterxml.jackson.annotation.JsonUnwrapped Quotation quotation,
      List<Version> versions,
      List<String> stages) {}
}
