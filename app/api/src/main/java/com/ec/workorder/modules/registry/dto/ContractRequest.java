package com.ec.workorder.modules.registry.dto;

import com.fasterxml.jackson.databind.PropertyNamingStrategies.SnakeCaseStrategy;
import com.fasterxml.jackson.databind.annotation.JsonNaming;
import jakarta.validation.constraints.*;

@JsonNaming(SnakeCaseStrategy.class)
public record ContractRequest(
    @NotNull @Positive Long customerId,
    @NotBlank @Size(max = 128) String contractNo,
    @Size(max = 128) String ecaCode,
    @Size(max = 128) String legacyNo,
    @Positive Long contactId,
    Boolean useDefaultContact,
    @jakarta.validation.Valid NewContact newContact) {
  public ContractRequest(
      Long customerId, String contractNo, String ecaCode, String legacyNo) {
    this(customerId, contractNo, ecaCode, legacyNo, null, null, null);
  }

  @JsonNaming(SnakeCaseStrategy.class)
  public record NewContact(
      @NotBlank @Size(max = 100) String name,
      @Size(max = 40) String phone,
      @Size(max = 40) String whatsapp,
      @Email @Size(max = 160) String email,
      @Size(max = 100) String position,
      @Size(max = 500) String notes) {}

  @JsonNaming(SnakeCaseStrategy.class)
  public record Edit(
      @NotBlank @Size(max = 128) String contractNo,
      @Size(max = 128) String ecaCode,
      @Size(max = 128) String legacyNo,
      @Positive Long contactId,
      Boolean useDefaultContact,
      @jakarta.validation.Valid NewContact newContact) {
    public Edit(String contractNo, String ecaCode, String legacyNo) {
      this(contractNo, ecaCode, legacyNo, null, null, null);
    }
  }
}
