<script setup lang="ts">
import { ElCard, ElIcon } from "element-plus";
import {
  List,
  Timer,
  TrendCharts,
  Finished,
  Warning,
} from "@element-plus/icons-vue";
defineProps<{
  items: { title: string; count: number | string; code: string }[];
  modelValue?: string;
}>();
defineEmits<{ "update:modelValue": [code: string] }>();
const icons = [List, Timer, TrendCharts, Finished, Warning];
</script>
<template>
  <div class="metrics">
    <el-card
      v-for="(m, i) in items"
      :key="m.code"
      shadow="hover"
      role="button"
      tabindex="0"
      :aria-pressed="modelValue === m.code"
      @click="$emit('update:modelValue', m.code)"
      @keydown.enter="$emit('update:modelValue', m.code)"
      @keydown.space.prevent="$emit('update:modelValue', m.code)"
    >
      <el-icon :size="22"><component :is="icons[i % icons.length]" /></el-icon
      >{{ m.title }}<strong>{{ m.count }}</strong>
    </el-card>
  </div>
</template>
<style scoped>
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
