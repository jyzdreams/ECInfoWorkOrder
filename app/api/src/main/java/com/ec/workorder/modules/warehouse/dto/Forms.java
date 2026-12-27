package com.ec.workorder.modules.warehouse.dto;

import com.ec.workorder.modules.warehouse.entity.*;
import com.fasterxml.jackson.annotation.JsonUnwrapped;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public class Forms {
  public record Stock(
      @NotBlank @Size(max = 80) String warehouseCode,
      @NotBlank @Size(max = 80) String skuCode,
      @NotBlank @Size(max = 200) String itemName,
      @NotNull @PositiveOrZero @Digits(integer = 15, fraction = 3) BigDecimal onHandQty) {}

  public record Demand(
      @Positive long stageId,
      @NotBlank @Size(max = 80) String skuCode,
      @NotBlank @Size(max = 200) String itemName,
      @Size(max = 120) String model,
      @Positive @NotNull @Digits(integer = 15, fraction = 3) BigDecimal requiredQty) {}

  public record Allocation(
      @Positive long mrLineId,
      @Positive long balanceId,
      @Positive @NotNull @Digits(integer = 15, fraction = 3) BigDecimal qty) {}

  public record Reserve(@NotEmpty @Size(max = 200) List<@NotNull @Valid Allocation> items) {}

  public record OrderItem(
      @Positive long mrLineId,
      @Positive @NotNull @Digits(integer = 15, fraction = 3) BigDecimal orderedQty) {}

  public record Order(
      @NotBlank @Size(max = 200) String supplierName,
      @Size(max = 128) String clientPoRef,
      @NotEmpty @Size(max = 200) List<@NotNull @Valid OrderItem> lines) {}

  public record Arrival(
      @Positive long poLineId,
      @Positive @NotNull @Digits(integer = 15, fraction = 3) BigDecimal receivedQty) {}

  public record Receive(@NotEmpty @Size(max = 200) List<@NotNull @Valid Arrival> lines) {}

  public record Mr(
      long id,
      String mrNo,
      Long quotationId,
      Long wonVersionId,
      Long tenderId,
      String status,
      long createdBy,
      LocalDateTime createdAt) {}

  public record Phase(long id, long mrId, int seq, String name, String status) {}

  public record Release(
      long id, long stageId, String batchNo, long releasedBy, LocalDateTime releasedAt) {}

  public record Inventory(@JsonUnwrapped Balance balance, BigDecimal availableQty) {}

  public record PoView(
      @JsonUnwrapped PurchaseOrder po, List<PoLine> lines, boolean locked, String progress) {}

  public record Header(String customerName, String contractNo, String ownerName) {}

  public record Detail(
      Header header,
      @JsonUnwrapped Mr mr,
      List<Phase> stages,
      List<MrLine> mrLines,
      List<Reservation> reservations,
      List<PoView> pos,
      List<BatchView> releases) {}

  public record Source(
      @Positive long mrLineId,
      @NotNull @Pattern(regexp = "PO|STOCK") String sourceType,
      @Positive long sourceId,
      @Positive @NotNull @Digits(integer = 15, fraction = 3) BigDecimal qty) {}

  public record ReleaseForm(@NotEmpty @Size(max = 200) List<@NotNull @Valid Source> items) {}

  public record Pick(
      @Positive long releaseLineId,
      @Positive @NotNull @Digits(integer = 15, fraction = 3) BigDecimal qty) {}

  public record IssueForm(
      @Positive long issuedTo, @NotEmpty @Size(max = 200) List<@NotNull @Valid Pick> items) {}

  public record ReturnForm(
      @Positive @NotNull @Digits(integer = 15, fraction = 3) BigDecimal qty,
      @Size(max = 500) String remark) {}

  public record BatchView(@JsonUnwrapped Release batch, List<LineView> lines) {}

  public record LineView(
      @JsonUnwrapped ReleaseLine line,
      BigDecimal issuedQty,
      BigDecimal remainingQty,
      List<IssueView> issues) {}

  public record IssueView(@JsonUnwrapped Issue issue, List<MaterialReturn> returns) {}

  public record Recipient(long id, String name) {}

  public record Notice(
      long releaseId,
      long mrId,
      String mrNo,
      String stageName,
      String batchNo,
      LocalDateTime releasedAt) {}
}
