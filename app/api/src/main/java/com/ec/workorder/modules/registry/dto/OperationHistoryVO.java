package com.ec.workorder.modules.registry.dto;

import java.time.LocalDateTime;

public record OperationHistoryVO(
    Long id, String action, LocalDateTime createdAt, String actor) {}
