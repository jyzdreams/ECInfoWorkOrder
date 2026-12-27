package com.ec.workorder.modules.registry.dto;

import com.fasterxml.jackson.databind.PropertyNamingStrategies.SnakeCaseStrategy;
import com.fasterxml.jackson.databind.annotation.JsonNaming;

@JsonNaming(SnakeCaseStrategy.class)
public record CustomerVO(
    Long id,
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
    com.fasterxml.jackson.databind.JsonNode contactsJson,
    com.fasterxml.jackson.databind.JsonNode addressesJson) {}
