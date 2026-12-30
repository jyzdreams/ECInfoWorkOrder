<script lang="ts">
export type DrawerSizeMode = "default" | "threeQuarter" | "full";

export function drawerWidthOf(mode: DrawerSizeMode, defaultWidth: string): string {
  if (mode === "full") return "100vw";
  if (mode === "threeQuarter") return "75vw";
  return defaultWidth;
}
</script>

<script setup lang="ts">
import { computed } from "vue";
import { ElButton, ElTag, ElTooltip } from "element-plus";
import { t } from "../language";

const props = withDefaults(
  defineProps<{
    title: string;
    subtitle?: string;
    status?: string;
    sizeMode?: DrawerSizeMode;
    showSizeToggle?: boolean;
  }>(),
  { subtitle: "", status: "", sizeMode: "default", showSizeToggle: true },
);
const emit = defineEmits<{ cycleSize: [] }>();
const sizeLabels: Record<DrawerSizeMode, string> = {
  default: t("默认宽度", "預設寬度", "Default width"),
  threeQuarter: t("四分之三宽度", "四分之三寬度", "Three-quarter width"),
  full: t("全屏宽度", "全螢幕寬度", "Full width"),
};
const symbol = computed(() =>
  props.sizeMode === "full" ? "↙" : props.sizeMode === "threeQuarter" ? "↔" : "↗",
);
</script>

<template>
  <div class="detail-drawer-header">
    <div class="detail-drawer-header__copy">
      <div class="detail-drawer-header__title-row">
        <strong>{{ title }}</strong>
        <el-tag v-if="status" size="small" effect="light">{{ status }}</el-tag>
      </div>
      <div v-if="subtitle" class="detail-drawer-header__subtitle">{{ subtitle }}</div>
    </div>
    <div class="detail-drawer-header__actions">
      <slot />
      <el-tooltip v-if="showSizeToggle" :content="sizeLabels[sizeMode]" placement="bottom">
        <el-button
          text
          circle
          class="detail-drawer-size-toggle"
          :aria-label="t('切换详情抽屉宽度', '切換詳情抽屜寬度', 'Change detail drawer width')"
          @click="emit('cycleSize')"
        >{{ symbol }}</el-button>
      </el-tooltip>
    </div>
  </div>
</template>

<style scoped>
.detail-drawer-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  min-width: 0;
  width: 100%;
}
.detail-drawer-header__copy { min-width: 0; }
.detail-drawer-header__title-row {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--ec-ink, #24343d);
  font-size: 16px;
  line-height: 22px;
}
.detail-drawer-header__title-row strong { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.detail-drawer-header__subtitle {
  margin-top: 3px;
  color: var(--ec-muted, #74838b);
  font-size: 12px;
  line-height: 17px;
}
.detail-drawer-header__actions { display: flex; align-items: center; flex: none; }
.detail-drawer-size-toggle { width: 32px; height: 32px; font-size: 16px; }
</style>
