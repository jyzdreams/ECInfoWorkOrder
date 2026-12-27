<script setup lang="ts">
import { computed } from "vue";
const props = defineProps<{ status: string | null; tender?: boolean }>();
const groups = {
  wait: [
    "PENDING",
    "UNPAID",
    "PENDING_BID",
    "PENDING_ROUTE",
    "OPEN_POOL",
    "PENDING_CHECK",
    "PENDING_ARRIVAL",
    "PLANNED",
    "SCHEDULED",
    "ASSIGNED",
  ],
  run: [
    "APPROVED",
    "PARTIAL",
    "ACTIVE",
    "DISPATCHED",
    "ROUTED_QUOTE",
    "ROUTED_DISPATCH",
    "IN_PROGRESS",
    "PREPARING",
    "STARTED",
  ],
  danger: [
    "REJECTED",
    "REVERSED",
    "EXPIRED_INCOMPLETE",
    "URGENT",
    "PARTIAL_LOCKED",
    "LOCKED",
    "BLOCKED_REQUEUE",
    "MISSING_DOCUMENTS",
  ],
  ok: [
    "CLOSED_ON_SPOT",
    "CLIENT_ACCEPTED",
    "WON",
    "PARTIAL_RELEASED",
    "CLOSED",
    "RECEIVED",
    "CONFIRMED",
    "PAID",
    "ALL_RELEASED",
    "RELEASED",
    "COMPLETED",
    "DONE",
    "SUBMITTED",
  ],
  muted: ["LOST", "NO_BID", "LOST_CLOSED", "CANCELLED", "FULLY_ISSUED"],
};
const tone = computed(() =>
  props.tender && props.status === "SUBMITTED"
    ? "run"
    : (Object.entries(groups).find(([, codes]) =>
        codes.includes(props.status ?? ""),
      )?.[0] ?? "muted"),
);
</script>
<template>
  <span class="ec-tag" :class="'ec-tag-' + tone"
    ><slot>{{ status }}</slot></span
  >
</template>
