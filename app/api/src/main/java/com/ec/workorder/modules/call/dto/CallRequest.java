package com.ec.workorder.modules.call.dto;

import jakarta.validation.constraints.*;

public record CallRequest(
    Long contractId,
    @NotBlank @Size(max = 16000) String description,
    @Pattern(regexp = "NORMAL|URGENT|VERY_URGENT") String priority,
    @Size(max = 500) String addressSnap,
    @Size(max = 100) String contactSnap,
    @Size(max = 40) String phoneSnap,
    @Size(max = 24) String channel,
    @Size(max = 40) String callType,
    @Size(max = 64) String callCode,
    @Size(max = 80) String jNumber,
    @Size(max = 30) java.util.List<@NotNull Long> fileIds,
    @jakarta.validation.Valid RouteRequest route) {}
