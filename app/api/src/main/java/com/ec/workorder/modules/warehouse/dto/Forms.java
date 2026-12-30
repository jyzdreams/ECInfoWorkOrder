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
      @NotNull @PositiveOrZero @Digits(integer = 15, fraction = 3) BigDecimal onHandQty,
      @Size(max = 80) String category,
      @Size(max = 120) String model,
      @Size(max = 100) String brand,
      @Size(max = 30) String unit,
      @PositiveOrZero @Digits(integer = 15, fraction = 3) BigDecimal safetyQty,
      @PositiveOrZero @Digits(integer = 16, fraction = 2) BigDecimal referenceCost,
      @Pattern(regexp = "COUNT|GAIN|LOSS") String method,
      @Size(max = 500) String reason,
      @PositiveOrZero @Digits(integer = 12, fraction = 2) BigDecimal salesPrice,
      @Size(max = 80) String origin) {
    public Stock(
        String w,
        String sku,
        String name,
        BigDecimal qty,
        String category,
        String model,
        String brand,
        String unit,
        BigDecimal safety,
        BigDecimal cost,
        String method,
        String reason) {
      this(
          w, sku, name, qty, category, model, brand, unit, safety, cost, method, reason, null,
          null);
    }

    public Stock(String w, String sku, String name, BigDecimal qty) {
      this(w, sku, name, qty, null, null, null, null, null, null, null, null);
    }
  }

  public record Profile(
      @NotBlank @Size(max = 200) String itemName,
      @Size(max = 80) String category,
      @Size(max = 120) String model,
      @Size(max = 100) String brand,
      @Size(max = 30) String unit,
      @PositiveOrZero @Digits(integer = 15, fraction = 3) BigDecimal safetyQty,
      @PositiveOrZero @Digits(integer = 16, fraction = 2) BigDecimal referenceCost,
      @PositiveOrZero @Digits(integer = 12, fraction = 2) BigDecimal salesPrice,
      @Size(max = 80) String origin) {}

  public record Manual(
      @Positive long contractId,
      @NotNull @Pattern(regexp = "P|M|I") String type,
      @NotEmpty @Size(max = 100) List<@NotBlank @Size(max = 120) String> stages,
      @NotEmpty @Size(max = 500) List<@Valid @NotNull FreeLine> items) {}

  public record FreeLine(
      @Positive int stage,
      @NotBlank @Size(max = 200) String itemName,
      @Size(max = 80) String skuCode,
      @Size(max = 120) String model,
      @NotNull @Positive @Digits(integer = 15, fraction = 3) BigDecimal qty) {}

  public record Pair(@Positive long balanceId) {}

  public record Price(
      @NotBlank @Size(max = 200) String name,
      @Size(max = 100) String contact,
      @Size(max = 40) String phone,
      @NotBlank @Size(max = 80) String skuCode,
      @NotNull @PositiveOrZero @Digits(integer = 16, fraction = 2) BigDecimal unitPrice) {}

  public record Movement(
      String skuCode,
      String location,
      String kind,
      BigDecimal qty,
      String reason,
      String actor,
      LocalDateTime createdAt,
      String lotNo) {}

  public record Incoming(
      long id,
      Long mrId,
      String poNo,
      String supplierName,
      String status,
      java.time.LocalDate expectedDate) {}

  public record Demand(
      @Positive long stageId,
      @Size(max = 80) String skuCode,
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
      @Positive @NotNull @Digits(integer = 15, fraction = 3) BigDecimal orderedQty,
      @PositiveOrZero @Digits(integer = 16, fraction = 2) BigDecimal unitPrice) {}

  public record Order(
      @NotBlank @Size(max = 200) String supplierName,
      @Size(max = 128) String clientPoRef,
      @NotEmpty @Size(max = 200) List<@NotNull @Valid OrderItem> lines,
      java.time.LocalDate expectedDate) {}

  public record StandaloneOrderItem(
      @NotBlank @Size(max = 80) String skuCode,
      @NotBlank @Size(max = 200) String itemName,
      @Size(max = 120) String model,
      @Size(max = 30) String unit,
      @NotBlank @Size(max = 80) String warehouseCode,
      @Positive @NotNull @Digits(integer = 15, fraction = 3) BigDecimal orderedQty,
      @PositiveOrZero @Digits(integer = 16, fraction = 2) BigDecimal unitPrice) {}

  public record StandaloneOrder(
      @NotBlank @Size(max = 200) String supplierName,
      @Size(max = 128) String clientPoRef,
      @NotEmpty @Size(max = 200) List<@NotNull @Valid StandaloneOrderItem> lines,
      java.time.LocalDate expectedDate) {}

  public record Arrival(
      @Positive long poLineId,
      @Positive @NotNull @Digits(integer = 15, fraction = 3) BigDecimal receivedQty) {}

  public record Receive(
      @NotEmpty @Size(max = 200) List<@NotNull @Valid Arrival> lines,
      @Size(max = 128) String grn,
      @Size(max = 500) String remark) {}

  public record Mr(
      long id,
      String mrNo,
      Long quotationId,
      Long wonVersionId,
      Long tenderId,
      String status,
      long createdBy,
      LocalDateTime createdAt,
      Long manualContractId,
      String manualType) {}

  public record Phase(long id, long mrId, int seq, String name, String status) {}

  public record Release(
      long id,
      long stageId,
      String batchNo,
      long releasedBy,
      LocalDateTime releasedAt,
      String scopeNote) {}

  public record Inventory(@JsonUnwrapped Balance balance, BigDecimal availableQty) {}

  public record PoView(
      @JsonUnwrapped PurchaseOrder po,
      List<PoLine> lines,
      boolean locked,
      String progress,
      List<Receipt> receipts) {}

  // [F13] 仓库领退列表聚合展示客户、工单、批次物料与领料状态。
  public record KittingRow(
      long mrId,
      String mrNo,
      String customerName,
      String workOrderNo,
      String materialSummary,
      long stageId,
      String batchNo,
      String stageName,
      LocalDateTime releasedAt,
      BigDecimal releasedQty,
      BigDecimal issuedQty,
      BigDecimal returnedQty,
      String issueStatus) {}

  public record Header(String customerName, String contractNo, String ownerName) {}

  public record Detail(
      Header header,
      @JsonUnwrapped Mr mr,
      List<Phase> stages,
      List<MrLine> mrLines,
      List<Reservation> reservations,
      List<PoView> pos,
      List<BatchView> releases,
      List<java.util.Map<String, Object>> workOrders,
      BigDecimal budget,
      BigDecimal actualCost,
      List<java.util.Map<String, Object>> history) {}

  public record Source(
      @Positive long mrLineId,
      @NotNull @Pattern(regexp = "PO|STOCK") String sourceType,
      @Positive long sourceId,
      @Positive @NotNull @Digits(integer = 15, fraction = 3) BigDecimal qty) {}

  public record ReleaseForm(
      @NotEmpty @Size(max = 200) List<@NotNull @Valid Source> items,
      @Size(max = 500) String scopeNote) {}

  public record LotAllocation(
      @Positive long lotId,
      @Positive @NotNull @Digits(integer = 15, fraction = 3) BigDecimal qty) {}

  public record Pick(
      @Positive long releaseLineId,
      @Positive @NotNull @Digits(integer = 15, fraction = 3) BigDecimal qty,
      @Size(max = 200) List<@NotNull @Valid LotAllocation> lotAllocations) {
    public Pick(long releaseLineId, BigDecimal qty) {
      this(releaseLineId, qty, null);
    }
  }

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

  public record Recipient(long id, String name, boolean assigned) {}

  public record Notice(
      long releaseId,
      long mrId,
      String mrNo,
      String stageName,
      String batchNo,
      LocalDateTime releasedAt,
      String scopeNote) {}
}
