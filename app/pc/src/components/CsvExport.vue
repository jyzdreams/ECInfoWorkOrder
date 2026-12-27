<script setup lang="ts">
import { ElButton } from "element-plus";
import { Download } from "@element-plus/icons-vue";
import { download } from "../csv";
import { t } from "../language";
const props = defineProps<{
  name: string;
  columns: string;
  rows: readonly unknown[];
}>();
function save() {
  const fields = props.columns.split(" ").map((c) => c.split("="));
  download(props.name, [
    fields.map(([title]) => title),
    ...props.rows.map((row) =>
      fields.map(([, path]) =>
        path
          .split(".")
          .reduce<unknown>((v, k) => (v as Record<string, unknown>)?.[k], row),
      ),
    ),
  ]);
}
</script>
<template>
  <div class="export-row">
    <el-button size="small" :icon="Download" @click="save">{{
      t("导出 CSV", "匯出 CSV")
    }}</el-button>
  </div>
</template>
<style scoped>
.export-row {
  display: inline-flex;
  vertical-align: middle;
  justify-content: flex-end;
  margin-inline-start: 8px;
}
</style>
