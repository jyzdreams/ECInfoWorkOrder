<script setup lang="ts">
import { computed, ref } from "vue";
import { ElButton, ElDialog, ElMessage, ElOption, ElSelect } from "element-plus";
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
  busy = ref(false),
  contractId = ref<number>(),
  contracts = ref<ContractOption[]>([]),
  references = ref<Quote[]>([]);
const composer = ref<InstanceType<typeof QuoteComposer>>();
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
  busy.value = false;
  ElMessage.success(t("报价已建立", "報價已建立", "Quotation created"));
  emit("created", id);
}

function submit() {
  composer.value?.create(false);
}

defineExpose({ open });
</script>

<template>
  <el-dialog
    v-model="visible"
    class="ec-dialog-lg"
    append-to-body
    destroy-on-close
    :title="t('新建报价', '新增報價', 'New quotation')"
    :close-on-click-modal="!busy"
    :close-on-press-escape="!busy"
    :show-close="!busy"
  >
    <QuoteComposer
      ref="composer"
      v-if="visible"
      :region="region"
      :contract-id="contractId"
      :references="references"
      :show-actions="false"
      @created="created"
      @busy="busy = $event"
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
    <template #footer>
      <el-button :disabled="busy" @click="visible = false">{{ t("取消", "取消", "Cancel") }}</el-button>
      <el-button type="primary" :loading="busy" @click="submit">{{ t("提交", "提交", "Submit") }}</el-button>
    </template>
  </el-dialog>
</template>
