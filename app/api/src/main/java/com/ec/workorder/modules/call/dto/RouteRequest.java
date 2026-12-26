package com.ec.workorder.modules.call.dto;

import jakarta.validation.constraints.*;

public record RouteRequest(
    @NotNull @Pattern(regexp = "CLOSED_ON_SPOT|QUOTE_POOL|DISPATCH") String routeType,
    @Size(max = 16000) String closeResult,
    Long supervisorId) {}
