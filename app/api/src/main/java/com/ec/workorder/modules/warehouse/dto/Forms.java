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

  public record Detail(
      @JsonUnwrapped Mr mr,
      List<Phase> stages,
      List<MrLine> mrLines,
      List<Reservation> reservations,
      List<PoView> pos,
      List<Release> releases) {}
}
