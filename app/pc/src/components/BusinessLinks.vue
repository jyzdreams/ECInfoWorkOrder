<script lang="ts">
type Row = {
  id: number;
  number: string;
  status: string;
  amount?: number;
  actor: string;
  action: string;
  createdAt: string;
  originalName: string;
};
const requests = new WeakMap<object, Promise<Record<string, Row[]>>>();
</script>
<script setup lang="ts">
import { ref, watch } from "vue";
import { ElEmpty, ElAlert } from "element-plus";
import OperationLog from "./OperationLog.vue";
import EntityLink from "./EntityLink.vue";
import { api } from "../../../shared/api";
import { t } from "../language";
const props = defineProps<{
  record: object;
  path: string;
  kind: "history" | "files" | "orders" | "invoices";
  statusLabels?: Record<string, string>;
  formatAmount?: (value: number) => string;
}>();
const rows = ref<Row[]>([]),
  failed = ref(false);
function statusLabel(status: string) {
  return props.statusLabels?.[status] || status;
}
function amountLabel(amount: number) {
  return props.formatAmount?.(amount) || `HK$ ${amount}`;
}
watch(
  () => props.record,
  async (record, _, cleanup) => {
    let valid = true;
    cleanup(() => (valid = false));
    rows.value = [];
    failed.value = false;
    try {
      let request = requests.get(record);
      if (!request) {
        request = api<Record<string, Row[]>>(props.path + "/links");
        requests.set(record, request);
      }
      const data = await request;
      if (valid) rows.value = data[props.kind] || [];
    } catch {
      if (valid) failed.value = true;
    }
  },
  { immediate: true },
);
</script>
<template>
  <el-alert
    v-if="failed"
    type="error"
    :title="t('读取失败', '讀取失敗', 'Unable to load')"
  /><el-empty
    v-else-if="!rows.length && kind !== 'files'"
    :image-size="64"
    :description="t('暂无记录', '暫無記錄', 'No records')"
  />
  <OperationLog v-else-if="kind === 'history'" :rows="rows" />
  <template v-else>
    <p v-for="r in rows" :key="r.id">
      <a v-if="kind === 'files'" :href="'/api/v1/files/' + r.id" download>{{
        r.originalName
      }}</a><template v-else
        ><EntityLink
          :module="kind === 'orders' ? 'dispatch' : 'finance'"
          :id="r.id"
          :number="r.number"
        />
        · {{ statusLabel(r.status) }}
        <b v-if="r.amount != null">{{ amountLabel(r.amount) }}</b></template
      >
    </p>
  </template>
</template>
