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
    @Size(max = 32) String region,
    @Pattern(regexp = "A|B|C|普通|VIP|重要") String grade,
    Boolean enabled,
    @Size(max = 120) String accountingContact,
    @Size(max = 80) String jNumber,
    @Size(max = 50) java.util.List<@jakarta.validation.Valid @NotNull Contact> contactsJson,
    @Size(max = 50) java.util.List<@jakarta.validation.Valid @NotNull Address> addressesJson,
    @Pattern(regexp = "M|P|M[+]P") String businessCategory,
    @Size(max = 64) String peachtreeId,
    @Pattern(regexp = "ECA|ECB|ECP|ECS|") String govPrefix,
    @Size(max = 80) String govContractNo,
    @Size(max = 300) String buildingAddress,
    @Size(max = 40) String whatsapp,
    @Email @Size(max = 160) String email,
    @Size(max = 32) String contractAreaCode,
    Boolean autoContract) {
  public CustomerRequest(
      String name,
      String contact,
      String phone,
      String address,
      String nameEn,
      String customerType,
      String region,
      String grade,
      Boolean enabled,
      String accountingContact,
      String jNumber,
      java.util.List<Contact> contacts,
      java.util.List<Address> addresses) {
    this(
        name,
        contact,
        phone,
        address,
        nameEn,
        customerType,
        region,
        grade,
        enabled,
        accountingContact,
        jNumber,
        contacts,
        addresses,
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        null);
  }

  public record Contact(
      Long id,
      @NotBlank @Size(max = 100) String name,
      @Size(max = 100) String position,
      @Size(max = 40) String phone,
      boolean primary,
      @Size(max = 40) String whatsapp,
      @Email @Size(max = 160) String email,
      @Size(max = 500) String notes) {
    public Contact(
        String name,
        String position,
        String phone,
        boolean primary,
        String whatsapp,
        String email) {
      this(null, name, position, phone, primary, whatsapp, email, null);
    }
  }

  public record Address(
      @Pattern(regexp = "HK|KLN|NT") String region,
      @NotBlank @Size(max = 500) String address,
      @Size(max = 500) String addressEn,
      boolean noPhoto,
      @Size(max = 500) String reason,
      @Size(max = 100) String defaultTl) {}
}
