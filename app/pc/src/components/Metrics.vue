<script setup lang="ts">
import { ElCard, ElIcon } from "element-plus";
import type { Component } from "vue";
import {
  List,
  Phone,
  Wallet,
  Box,
  Document,
  Calendar,
  User,
  Tools,
  Timer,
  TrendCharts,
  Finished,
  Warning,
} from "@element-plus/icons-vue";
defineProps<{
  items: {
    title: string;
    count: number | string;
    code: string;
    icon?: Component;
  }[];
  modelValue?: string;
}>();
defineEmits<{ "update:modelValue": [code: string] }>();
const patterns: [RegExp, typeof List][] = [
  [/受阻|风险|風險|逾期|超期|紧急|緊急|待核|异常|異常/, Warning],
  [/客户|客戶|主管|认领|認領/, User],
  [/来电|來電|CALL/, Phone],
  [/开票|開票/, Document],
  [/应收|應收/, Timer],
  [/红冲|紅沖/, TrendCharts],
  [/金额|金額|款|票|收|账|帳/, Wallet],
  [/库存|庫存|料|仓|倉|放行/, Box],
  [/排期|保养|保養|日|计划|計劃/, Calendar],
  [/派工|工单|工單|维修|維修/, Tools],
  [/完成|已|中标|中標/, Finished],
  [/待|未/, Timer],
  [/报价|報價|合同|標書|标书/, Document],
  [/合计|合計|总|總/, TrendCharts],
];
const icon = (title: string) =>
  patterns.find(([pattern]) => pattern.test(title))?.[1] || List;
const metricIcon = (item: { title: string; icon?: Component }) =>
  item.icon || icon(item.title);
</script>
<template>
  <div class="metrics">
    <el-card
      v-for="m in items"
      :key="m.code"
      shadow="hover"
      role="button"
      tabindex="0"
      :aria-pressed="modelValue === m.code"
      @click="$emit('update:modelValue', m.code)"
      @keydown.enter="$emit('update:modelValue', m.code)"
      @keydown.space.prevent="$emit('update:modelValue', m.code)"
    >
      <el-icon :size="22"><component :is="metricIcon(m)" /></el-icon>{{ m.title
      }}<strong
        :class="{
          risk:
            metricIcon(m) === Warning &&
            Number(String(m.count).replace(/[^0-9.-]/g, '')) > 0,
        }"
        >{{ m.count }}</strong
      >
    </el-card>
  </div>
</template>
<style scoped>
.risk {
  color: var(--el-color-danger);
}
.metrics {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(175px, 1fr));
  gap: 14px;
  margin-bottom: 18px;
}
.el-card {
  cursor: pointer;
  color: var(--ec-muted);
  border-radius: 12px;
  font-size: 14px;
}
[aria-pressed="true"] {
  border-color: var(--ec-brand);
  box-shadow: inset 0 3px var(--ec-brand);
}
strong {
  display: block;
  color: var(--ec-ink);
  font-size: 30px;
  margin-top: 6px;
  font-variant-numeric: tabular-nums;
}
i {
  float: right;
  background: var(--ec-brand-soft);
  color: var(--ec-brand-text);
  border-radius: 12px;
  width: 44px;
  height: 44px;
}
</style>
