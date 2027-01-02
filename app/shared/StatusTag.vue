<script setup lang="ts">
import { computed } from "vue";
const props = defineProps<{ status: string | null; tender?: boolean }>();
import { t } from "./preferences";
const labels: Record<string, [string, string, string]> = {
  PENDING: ["待处理", "待處理", "Pending"],
  UNPAID: ["未收", "未收", "Unpaid"],
  PENDING_BID: ["待投标", "待投標", "Open"],
  PENDING_ROUTE: ["待处理", "待處理", "Pending"],
  OPEN_POOL: ["待认领", "待認領", "Open"],
  PENDING_CHECK: ["待核库", "待核庫", "Checking"],
  PENDING_INVOICE: ["待开票", "待開票", "Pending invoice"],
  LOW_STOCK: ["低库存", "低庫存", "Low stock"],
  PENDING_ARRIVAL: ["待到货", "待到貨", "Ordered"],
  PLANNED: ["已计划", "已計劃", "Planned"],
  SCHEDULED: ["已排期", "已排期", "Scheduled"],
  ASSIGNED: ["已指派", "已指派", "Assigned"],
  APPROVED: ["已批准", "已批准", "Approved"],
  PARTIAL: ["部分完成", "部分完成", "Partial"],
  ACTIVE: ["执行中", "執行中", "Active"],
  DISPATCHED: ["已派工", "已派工", "Dispatched"],
  ROUTED_QUOTE: ["已转报价", "已轉報價", "Quoted"],
  ROUTED_DISPATCH: ["已转派工", "已轉派工", "Dispatched"],
  IN_PROGRESS: ["进行中", "進行中", "Active"],
  PREPARING: ["备料中", "備料中", "Preparing"],
  STARTED: ["已开工", "已開工", "Started"],
  REJECTED: ["已驳回", "已駁回", "Rejected"],
  REVERSED: ["已红冲", "已紅沖", "Reversed"],
  EXPIRED_INCOMPLETE: ["到期未满", "到期未滿", "Expired"],
  URGENT: ["紧急", "緊急", "Urgent"],
  PARTIAL_LOCKED: ["部分锁定", "部分鎖定", "Partial"],
  LOCKED: ["已锁定", "已鎖定", "Locked"],
  BLOCKED_REQUEUE: ["受阻回排", "受阻回排", "Blocked"],
  MISSING_DOCUMENTS: ["欠件", "欠件", "Missing"],
  CLOSED_ON_SPOT: ["即场关闭", "即場關閉", "Resolved"],
  CLIENT_ACCEPTED: ["客户已接受", "客戶已接受", "Accepted"],
  WON: ["已中标", "已中標", "Won"],
  PARTIAL_RELEASED: ["部分放行", "部分放行", "Partial"],
  CLOSED: ["已结案", "已結案", "Closed"],
  RECEIVED: ["已交款", "已交款", "Received"],
  CONFIRMED: ["已确认", "已確認", "Confirmed"],
  PAID: ["已结清", "已結清", "Paid"],
  ALL_RELEASED: ["全部放行", "全部放行", "Released"],
  RELEASED: ["已放行", "已放行", "Released"],
  COMPLETED: ["已完工", "已完工", "Completed"],
  DONE: ["已完成", "已完成", "Done"],
  SUBMITTED: ["已提交", "已提交", "Submitted"],
  LOST: ["未中标", "未中標", "Lost"],
  NO_BID: ["不投标", "不投標", "Declined"],
  LOST_CLOSED: ["已丢单", "已丟單", "Lost"],
  CANCELLED: ["已取消", "已取消", "Cancelled"],
  FULLY_ISSUED: ["已领完", "已領完", "Issued"],
};
const groups = {
  wait: [
    "PENDING",
    "UNPAID",
    "PENDING_BID",
    "PENDING_ROUTE",
    "OPEN_POOL",
    "PENDING_CHECK",
    "PENDING_INVOICE",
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
    "LOW_STOCK",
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
    ><slot>{{ t(...(labels[status || ""] || ["—", "—", "—"])) }}</slot></span
  >
</template>
