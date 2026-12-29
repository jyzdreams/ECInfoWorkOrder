<script setup lang="ts">
import { ref, watch } from "vue";
import {
  ElButton,
  ElDialog,
  ElEmpty,
  ElInput,
  ElTable,
  ElTableColumn,
} from "element-plus";
import { api } from "../../../shared/api";
import { t } from "../language";

export type CustomerPickerChoice = {
  id: number;
  name: string;
  contact?: string;
  phone?: string;
  address?: string;
  region?: string;
  contract_id: number;
  contract_no: string;
};

const props = defineProps<{ modelValue: boolean }>();
const emit = defineEmits<{
  "update:modelValue": [value: boolean];
  select: [value: CustomerPickerChoice];
}>();
const query = ref("");
const rows = ref<CustomerPickerChoice[]>([]);
const loading = ref(false);
const error = ref("");
let sequence = 0;

async function search(value = query.value) {
  const request = ++sequence;
  loading.value = true;
  error.value = "";
  try {
    const params = new URLSearchParams();
    if (value.trim()) params.set("q", value.trim());
    const search = params.toString();
    const result = await api<CustomerPickerChoice[]>(
      "customers/picker" + (search ? "?" + search : ""),
    );
    if (request === sequence) rows.value = result;
  } catch {
    if (request === sequence) {
      rows.value = [];
      error.value = t("客户与合约读取失败，请重试。", "客戶與合約讀取失敗，請重試。", "Could not load customers and contracts.");
    }
  } finally {
    if (request === sequence) loading.value = false;
  }
}
function choose(row: CustomerPickerChoice) {
  emit("select", row);
  emit("update:modelValue", false);
}
watch(
  () => props.modelValue,
  (open) => {
    if (open) {
      query.value = "";
      void search("");
    } else sequence += 1;
  },
);
</script>

<template>
  <el-dialog
    :model-value="modelValue"
    class="ec-dialog-md customer-picker-modal"
    append-to-body
    destroy-on-close
    :title="t('选择客户及合约', '選擇客戶及合約', 'Choose customer and contract')"
    :close-on-click-modal="!loading"
    :close-on-press-escape="!loading"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <div class="customer-picker-content">
      <el-input
        v-model="query"
        clearable
        :placeholder="t('搜客户名称、联系人或任一合约号', '搜尋客戶名稱、聯絡人或任何合約號', 'Search customer, contact, or any contract number')"
        @input="search"
      />
      <p v-if="error" class="customer-picker-error" role="alert">{{ error }}</p>
      <el-table
        v-if="rows.length"
        :data="rows"
        row-key="contract_id"
        height="min(52vh, 440px)"
        v-loading="loading"
      >
        <el-table-column prop="name" :label="t('客户', '客戶', 'Customer')" min-width="160" />
        <el-table-column prop="contract_no" :label="t('EC 合约', 'EC 合約', 'EC contract')" min-width="155" />
        <el-table-column :label="t('联系人 / 电话', '聯絡人 / 電話', 'Contact / phone')" min-width="170">
          <template #default="{ row }">{{ [row.contact, row.phone].filter(Boolean).join(' · ') || '—' }}</template>
        </el-table-column>
        <el-table-column :label="t('操作', '操作', 'Action')" width="100" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="choose(row as CustomerPickerChoice)">{{ t('选择', '選擇', 'Select') }}</el-button>
          </template>
        </el-table-column>
      </el-table>
      <el-empty
        v-else-if="!loading"
        :description="t('没有匹配的客户合约', '沒有匹配的客戶合約', 'No matching customer contracts')"
      />
    </div>
    <template #footer>
      <el-button @click="emit('update:modelValue', false)">{{ t('取消', '取消', 'Cancel') }}</el-button>
    </template>
  </el-dialog>
</template>

<style scoped>
.customer-picker-content {
  display: grid;
  gap: 12px;
}
.customer-picker-error {
  color: var(--el-color-danger);
  margin: 0;
}
</style>
