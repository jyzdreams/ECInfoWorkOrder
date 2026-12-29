package com.ec.workorder.modules.registry.dto;

import com.fasterxml.jackson.databind.PropertyNamingStrategies.SnakeCaseStrategy;
import com.fasterxml.jackson.databind.annotation.JsonNaming;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

@JsonNaming(SnakeCaseStrategy.class)
public record CustomerContactRequest(
    @NotBlank @Size(max = 100) String name,
    @Size(max = 40) String phone,
    @Size(max = 40) String whatsapp,
    @Email @Size(max = 160) String email,
    @Size(max = 100) String position,
    @Size(max = 500) String notes,
    Boolean defaultContact) {}
