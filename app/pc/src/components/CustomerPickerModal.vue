<script setup lang="ts">
import { computed, ref, watch } from "vue";
import {
  ElButton,
  ElDialog,
  ElEmpty,
  ElInput,
  ElOption,
  ElSelect,
  ElTable,
  ElTableColumn,
  ElTag,
} from "element-plus";
import { api, type Customer } from "../../../shared/api";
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

const props = defineProps<{
  modelValue: boolean;
  customers?: Customer[];
  areas?: string[];
}>();
const emit = defineEmits<{
  "update:modelValue": [boolean];
  select: [Customer];
  contract: [CustomerPickerChoice];
}>();

const keyword = ref("");
const region = ref("");
const customerType = ref("");
const regions = computed(() =>
  Array.from(
    new Set([
      ...(props.areas || []),
      ...(props.customers || [])
        .map((customer) => customer.region)
        .filter((area): area is string => !!area),
    ]),
  ).sort((a, b) => String(a).localeCompare(String(b), "zh-Hant")),
);
const filtered = computed(() => {
  const q = keyword.value.trim().toLocaleLowerCase();
  return (props.customers || []).filter((customer) => {
    const matchesRegion = !region.value || customer.region === region.value;
    const matchesType =
      !customerType.value || customer.customer_type === customerType.value;
    const searchable = [
      customer.name,
      customer.name_en,
      customer.primary_contract_no,
      customer.contact,
      customer.phone,
      customer.whatsapp,
      ...(customer.contacts_json || []).flatMap((contact) => [
        contact.name,
        contact.phone,
        contact.whatsapp,
      ]),
    ]
      .filter(Boolean)
      .join(" ")
      .toLocaleLowerCase();
    return matchesRegion && matchesType && (!q || searchable.includes(q));
  });
});

watch(
  () => props.modelValue,
  (open) => {
    if (!open) {
      keyword.value = "";
      region.value = "";
      customerType.value = "";
    }
  },
);

function close() {
  emit("update:modelValue", false);
}
function choose(row: unknown) {
  const customer = row as Customer;
  if (customer.enabled === false) return;
  emit("select", customer);
  close();
}
function typeName(type?: string) {
  return type === "GOVERNMENT" ? t("政府") : t("私人");
}
function regionName(value?: string) {
  if (!value) return "—";
  return /^[1-8]區$/.test(value)
    ? t(value[0] + "区", value, "Area " + value[0])
    : value;
}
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
function chooseContract(row: CustomerPickerChoice) {
  emit("contract", row);
  emit("update:modelValue", false);
}
watch(
  () => props.modelValue,
  (open) => {
    if (open && !props.customers) {
      query.value = "";
      void search("");
    } else sequence += 1;
  },
);
</script>

<template>
  <el-dialog v-if="customers"
    :model-value="modelValue"
    class="ec-dialog-lg customer-picker-dialog"
    append-to-body
    destroy-on-close
    width="min(1140px, 95vw)"
    top="5vh"
    :close-on-click-modal="false"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <template #header>
      <div class="picker-heading">
        <div>
          <h2>{{ t("选择客户", "選擇客戶", "Select customer") }}</h2>
          <small>{{
            t(
              "按关键词、区域和客户类型筛选",
              "按關鍵字、區域和客戶類型篩選",
              "Filter by keyword, area and client type",
            )
          }}</small>
        </div>
      </div>
    </template>
    <div class="picker-content">
      <div class="picker-filters">
        <el-input
          v-model="keyword"
          clearable
          :placeholder="
            t(
              '搜索客户名称、合约号、联系人或电话',
              '搜尋客戶名稱、合約號、聯絡人或電話',
              'Name, contract, contact or phone',
            )
          "
        />
        <el-select
          v-model="region"
          clearable
          :placeholder="t('全部区域', '全部區域', 'All areas')"
        >
          <el-option
            v-for="area in regions"
            :key="area"
            :value="area"
            :label="regionName(area)"
          />
        </el-select>
        <el-select
          v-model="customerType"
          clearable
          :placeholder="t('全部客户类型', '全部客戶類型', 'All client types')"
        >
          <el-option value="GOVERNMENT" :label="t('政府')" />
          <el-option value="PRIVATE" :label="t('私人')" />
        </el-select>
      </div>
      <el-table v-if="filtered.length" :data="filtered" row-key="id" stripe>
        <el-table-column
          :label="t('客户名称', '客戶名稱', 'Customer')"
          min-width="190"
        >
          <template #default="{ row }">
            <strong>{{ row.name }}</strong>
            <small v-if="row.name_en" class="secondary-name">{{
              row.name_en
            }}</small>
          </template>
        </el-table-column>
        <el-table-column :label="t('客户类型', '客戶類型', 'Type')" width="110">
          <template #default="{ row }">{{
            typeName(row.customer_type)
          }}</template>
        </el-table-column>
        <el-table-column :label="t('区域', '區域', 'Area')" min-width="110">
          <template #default="{ row }">{{ regionName(row.region) }}</template>
        </el-table-column>
        <el-table-column
          :label="t('联系人', '聯絡人', 'Contact')"
          min-width="130"
          prop="contact"
        />
        <el-table-column
          :label="t('电话', '電話', 'Phone')"
          min-width="140"
          prop="phone"
        />
        <el-table-column :label="t('状态', '狀態', 'Status')" width="100">
          <template #default="{ row }">
            <el-tag :type="row.enabled === false ? 'info' : 'success'">
              {{
                row.enabled === false
                  ? t("停用", "停用", "Disabled")
                  : t("启用", "啟用", "Enabled")
              }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column
          :label="t('操作', '操作', 'Action')"
          width="100"
          align="right"
        >
          <template #default="{ row }">
            <el-button
              type="primary"
              link
              :disabled="row.enabled === false"
              @click="choose(row)"
            >
              {{ t("选择", "選擇", "Select") }}
            </el-button>
          </template>
        </el-table-column>
      </el-table>
      <el-empty
        v-else
        :description="
          t('没有符合条件的客户', '沒有符合條件的客戶', 'No matching customers')
        "
      />
      <div class="picker-count">
        {{ t("共", "共", "Showing") }} {{ filtered.length }}
        {{ t("个客户", "個客戶", "customers") }}
      </div>
    </div>
    <template #footer>
      <el-button @click="close">{{ t("取消", "取消", "Cancel") }}</el-button>
    </template>
  </el-dialog>
  <el-dialog v-else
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
            <el-button link type="primary" @click="chooseContract(row as CustomerPickerChoice)">{{ t('选择', '選擇', 'Select') }}</el-button>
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
.picker-heading h2 {
  margin: 0 0 4px;
  color: var(--ec-ink);
  font-size: 18px;
}
.picker-heading small,
.secondary-name {
  display: block;
  color: var(--ec-muted);
  font-size: 12px;
}
.picker-filters {
  display: grid;
  grid-template-columns: minmax(260px, 1fr) minmax(150px, 0.42fr) minmax(
      170px,
      0.5fr
    );
  gap: 10px;
  margin-bottom: 14px;
}
.picker-count {
  padding-top: 12px;
  color: var(--ec-muted);
  font-size: 12px;
}
:global(.customer-picker-dialog.el-dialog) {
  display: flex;
  flex-direction: column;
  height: min(820px, 90vh);
}
:global(.customer-picker-dialog .el-dialog__body) {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
}
@media (max-width: 760px) {
  .picker-filters {
    grid-template-columns: minmax(0, 1fr);
  }
}

.customer-picker-content {
  display: grid;
  gap: 12px;
}
.customer-picker-error {
  color: var(--el-color-danger);
  margin: 0;
}
</style>
