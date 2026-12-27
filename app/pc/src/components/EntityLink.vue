<script setup lang="ts">
import { ref, watch } from "vue";
import { ElButton } from "element-plus";
import { api } from "../../../shared/api";
import { openEntity } from "../navigation";
const props = defineProps<{
  module: string;
  id?: number | null;
  number?: string | null;
  tab?: string;
}>();
const resolved = ref("");
watch(
  () => [props.module, props.id, props.number] as const,
  async ([module, id, number], _, cleanup) => {
    let current = true;
    cleanup(() => (current = false));
    resolved.value = "";
    if (!id || number) return;
    try {
      const name = await api<string>("entity-number/" + module + "/" + id);
      if (current) resolved.value = name;
    } catch {}
  },
  { immediate: true },
);
</script>
<template>
  <el-button
    v-if="id && (number || resolved)"
    type="primary"
    link
    @click.stop="openEntity(module, id, tab)"
    >{{ number || resolved }}</el-button
  ><span v-else>{{ number || "—" }}</span>
</template>
