package com.ec.workorder.modules.registry.dto;

import com.fasterxml.jackson.databind.PropertyNamingStrategies.SnakeCaseStrategy;
import com.fasterxml.jackson.databind.annotation.JsonNaming;

@JsonNaming(SnakeCaseStrategy.class)
public record CustomerContactVO(
    Long id,
    Long customerId,
    String name,
    String phone,
    String whatsapp,
    String email,
    String position,
    String notes,
    boolean defaultContact) {}
