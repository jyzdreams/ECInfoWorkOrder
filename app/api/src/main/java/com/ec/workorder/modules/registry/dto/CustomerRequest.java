package com.ec.workorder.modules.registry.dto;

import com.fasterxml.jackson.databind.PropertyNamingStrategies.SnakeCaseStrategy;
import com.fasterxml.jackson.databind.annotation.JsonNaming;
import jakarta.validation.constraints.*;

@JsonNaming(SnakeCaseStrategy.class)
public record CustomerRequest(
    @NotBlank @Size(max = 160) String name,
    @Size(max = 100) String contact,
    @Size(max = 40) String phone,
    @Size(max = 500) String address) {}
