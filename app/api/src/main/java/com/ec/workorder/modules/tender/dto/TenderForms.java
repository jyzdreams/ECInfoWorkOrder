package com.ec.workorder.modules.tender.dto;

import com.ec.workorder.modules.tender.entity.Tender;
import com.fasterxml.jackson.annotation.JsonUnwrapped;
import jakarta.validation.constraints.*;
import java.time.LocalDateTime;
import java.util.List;

public final class TenderForms {
  public record Create(
      @NotNull @Positive Long customerId,
      @Positive Long contractId,
      @NotBlank @Size(max = 200) String title,
      boolean isGovernment,
      @NotNull LocalDateTime deadlineAt) {}

  public record Edit(
      @Positive Long contractId,
      @Size(max = 200) String title,
      Boolean isGovernment,
      LocalDateTime deadlineAt) {}

  public record Decision(
      @NotNull @Pattern(regexp = "WON|LOST|CANCELLED|NO_BID") String status,
      @Pattern(regexp = "P|M|MP") String winCategory,
      @Size(max = 500) String closeReason) {}

  public record Plan(@Size(min = 1, max = 100) List<@NotBlank @Size(max = 120) String> stages) {}

  public record Option(long id, String name) {}

  public record Quote(long id, String quoteNo, String status) {}

  public record Phase(long id, String name, String status) {}

  public record Detail(
      @JsonUnwrapped Tender tender,
      List<Quote> quotations,
      Long mrId,
      List<Phase> stages,
      boolean reused) {}
}
