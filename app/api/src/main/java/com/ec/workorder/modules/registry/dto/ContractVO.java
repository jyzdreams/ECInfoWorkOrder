package com.ec.workorder.modules.registry.dto;

import com.fasterxml.jackson.databind.PropertyNamingStrategies.SnakeCaseStrategy;
import com.fasterxml.jackson.databind.annotation.JsonNaming;

@JsonNaming(SnakeCaseStrategy.class)
public record ContractVO(
    Long id,
    Long customerId,
    String contractNo,
    String ecaCode,
    String legacyNo,
    String name,
    String contact,
    String phone,
    String address,
    Long contactId,
    String whatsapp,
    String email,
    String customerType) {}
