package com.ec.workorder.modules.registry.dto;

import com.fasterxml.jackson.databind.PropertyNamingStrategies.SnakeCaseStrategy;
import com.fasterxml.jackson.databind.annotation.JsonNaming;
import jakarta.validation.constraints.*;

@JsonNaming(SnakeCaseStrategy.class)
public record ContractRequest(
    @NotNull @Positive Long customerId,
    @NotBlank @Size(max = 128) String contractNo,
    @Size(max = 128) String ecaCode,
    @Size(max = 128) String legacyNo) {
  @JsonNaming(SnakeCaseStrategy.class)
  public record Edit(
      @NotBlank @Size(max = 128) String contractNo,
      @Size(max = 128) String ecaCode,
      @Size(max = 128) String legacyNo) {}
}
