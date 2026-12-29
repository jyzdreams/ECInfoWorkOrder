<script setup lang="ts">
import { computed, ref } from "vue";
import { ElDialog, ElMessage, ElOption, ElSelect } from "element-plus";
import QuoteComposer from "./QuoteComposer.vue";
import { list, options } from "../api/quotation";
import type { Quote } from "../types/quotation";
import { t } from "../language";

type ContractOption = {
  id: number;
  name: string;
  contractNo: string;
  region?: string;
  customerType?: string;
};

const emit = defineEmits<{ created: [id: number] }>();
const visible = ref(false),
  contractId = ref<number>(),
  contracts = ref<ContractOption[]>([]),
  references = ref<Quote[]>([]);
let lookup = 0;
const region = computed(
  () => contracts.value.find((row) => row.id === contractId.value)?.region,
);

async function search(query: string) {
  const seq = ++lookup;
  try {
    const rows = await options(query);
    if (seq === lookup) {
      const selected = contracts.value.find((row) => row.id === contractId.value);
      contracts.value = selected && !rows.some((row) => row.id === selected.id)
        ? [selected, ...rows]
        : rows;
    }
  } catch {
    if (seq === lookup) contracts.value = [];
  }
}

async function open() {
  contractId.value = undefined;
  contracts.value = [];
  references.value = [];
  visible.value = true;
  void search("");
  try {
    references.value = await list({ scope: "all" });
  } catch {
    references.value = [];
  }
}

function created(id: number) {
  visible.value = false;
  ElMessage.success(t("报价已建立", "報價已建立", "Quotation created"));
  emit("created", id);
}

defineExpose({ open });
</script>

<template>
  <el-dialog
    v-model="visible"
    append-to-body
    top="3vh"
    width="min(1190px,96vw)"
    destroy-on-close
    :title="t('新建报价', '新增報價', 'New quotation')"
  >
    <QuoteComposer
      v-if="visible"
      :region="region"
      :contract-id="contractId"
      :references="references"
      @created="created"
    >
      <el-select
        v-model="contractId"
        remote
        filterable
        :remote-method="search"
        :placeholder="t('搜索合同或客户', '搜尋合同或客戶', 'Search contract or customer')"
        style="width: min(420px, 100%)"
      >
        <el-option
          v-for="row in contracts"
          :key="row.id"
          :value="row.id"
          :label="row.contractNo + ' · ' + row.name"
        />
      </el-select>
    </QuoteComposer>
  </el-dialog>
</template>
