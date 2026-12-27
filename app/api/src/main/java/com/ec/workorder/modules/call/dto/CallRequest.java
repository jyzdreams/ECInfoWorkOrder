package com.ec.workorder.modules.call.dto;

import jakarta.validation.constraints.*;

public record CallRequest(
    Long contractId,
    @NotBlank @Size(max = 16000) String description,
    @Pattern(regexp = "NORMAL|URGENT") String priority,
    @Size(max = 500) String addressSnap,
    @Size(max = 100) String contactSnap,
    @Size(max = 40) String phoneSnap,
    @Pattern(regexp = "PHONE|WHATSAPP|EMAIL|OTHER") String channel,
    @Size(max = 40) String callType,
    @jakarta.validation.Valid RouteRequest route) {}
