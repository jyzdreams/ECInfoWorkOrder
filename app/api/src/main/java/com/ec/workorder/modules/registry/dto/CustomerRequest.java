package com.ec.workorder.modules.registry.dto;

import com.fasterxml.jackson.databind.PropertyNamingStrategies.SnakeCaseStrategy;
import com.fasterxml.jackson.databind.annotation.JsonNaming;
import jakarta.validation.constraints.*;

@JsonNaming(SnakeCaseStrategy.class)
public record CustomerRequest(
    @NotBlank @Size(max = 160) String name,
    @Size(max = 100) String contact,
    @Size(max = 40) String phone,
    @Size(max = 500) String address,
    @Size(max = 200) String nameEn,
    @Pattern(regexp = "GOVERNMENT|PRIVATE") String customerType,
    @Pattern(regexp = "HK|KLN|NT") String region,
    @Pattern(regexp = "A|B|C") String grade,
    Boolean enabled,
    @Size(max = 120) String accountingContact,
    @Size(max = 80) String jNumber,
    @Size(max = 50) java.util.List<@jakarta.validation.Valid @NotNull Contact> contactsJson,
    @Size(max = 50) java.util.List<@jakarta.validation.Valid @NotNull Address> addressesJson) {
  public record Contact(
      @NotBlank @Size(max = 100) String name,
      @Size(max = 100) String position,
      @Size(max = 40) String phone,
      boolean primary) {}

  public record Address(
      @Pattern(regexp = "HK|KLN|NT") String region,
      @NotBlank @Size(max = 500) String address,
      @Size(max = 500) String addressEn,
      boolean noPhoto,
      @Size(max = 500) String reason) {}
}
