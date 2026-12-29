package com.ec.workorder.modules.registry.dto;

import com.fasterxml.jackson.databind.PropertyNamingStrategies.SnakeCaseStrategy;
import com.fasterxml.jackson.databind.annotation.JsonNaming;

@JsonNaming(SnakeCaseStrategy.class)
public record CustomerPickerVO(
    Long id,
    String name,
    String contact,
    String phone,
    String address,
    String region,
    Long contractId,
    String contractNo) {}
