<script setup lang="ts">
import { ref } from "vue";
import {
  ElButton,
  ElDatePicker,
  ElDialog,
  ElForm,
  ElFormItem,
  ElInput,
  ElMessage,
  ElOption,
  ElSelect,
} from "element-plus";
import { api } from "../../../shared/api";
import { options } from "../api/tender";
import type { Option } from "../types/tender";
import { t } from "../language";

const emit = defineEmits<{ created: [id: number] }>();
const visible = ref(false),
  busy = ref(false),
  customerId = ref<number>(),
  contractId = ref<number>(),
  title = ref(""),
  deadlineAt = ref(""),
  category = ref("P"),
  regionCode = ref(""),
  customers = ref<Option[]>([]),
  contracts = ref<Option[]>([]),
  error = ref("");
let lookup = 0;

async function search(query: string, forContract = false) {
  const seq = ++lookup;
  try {
    const rows = await options(query, forContract ? customerId.value : undefined);
    if (seq === lookup) {
      if (forContract) contracts.value = rows;
      else customers.value = rows;
    }
  } catch {
    if (seq === lookup) {
      if (forContract) contracts.value = [];
      else customers.value = [];
    }
  }
}

function open() {
  customerId.value = undefined;
  contractId.value = undefined;
  title.value = "";
  deadlineAt.value = "";
  category.value = "P";
  regionCode.value = "";
  contracts.value = [];
  error.value = "";
  visible.value = true;
  void search("");
}

function selectCustomer(id: number) {
  customerId.value = id;
  contractId.value = undefined;
  regionCode.value = customers.value.find((row) => row.id === id)?.region || "";
  contracts.value = [];
  void search("", true);
}

async function submit() {
  if (busy.value) return;
  if (!customerId.value || !title.value.trim() || !deadlineAt.value) {
    error.value = t("请填写客户、标题和截标时间。", "請填寫客戶、標題和截標時間。", "Choose a customer and enter a title and deadline.");
    return;
  }
  busy.value = true;
  error.value = "";
  try {
    const row = await api<{ id: number }>("tenders", "POST", {
      customerId: customerId.value,
      contractId: contractId.value,
      title: title.value.trim(),
      deadlineAt: deadlineAt.value,
      tenderCategory: category.value,
      regionCode: regionCode.value || undefined,
      fileIds: [],
    });
    visible.value = false;
    ElMessage.success(t("标书已建立", "標書已建立", "Tender created"));
    emit("created", row.id);
  } catch {
    error.value = t("创建失败，请核对资料后重试。", "建立失敗，請核對資料後重試。", "Could not create the tender. Check the details and retry.");
  } finally {
    busy.value = false;
  }
}

defineExpose({ open });
</script>

<template>
  <el-dialog
    v-model="visible"
    append-to-body
    class="ec-dialog-md"
    :title="t('新建标书', '新增標書', 'New tender')"
    :close-on-click-modal="!busy"
    :close-on-press-escape="!busy"
  >
    <el-form class="quick-tender-form" label-position="top" :disabled="busy" @submit.prevent="submit">
      <div class="quick-tender-grid">
        <el-form-item required :label="t('客户', '客戶', 'Customer')">
          <el-select
            :model-value="customerId"
            remote
            filterable
            :remote-method="(query: string) => search(query)"
            :placeholder="t('搜索客户', '搜尋客戶', 'Search customers')"
            style="width: 100%"
            @change="selectCustomer"
          >
            <el-option
              v-for="row in customers"
              :key="row.id"
              :value="row.id"
              :label="row.name"
            />
          </el-select>
        </el-form-item>
        <el-form-item :label="t('合同（可后补）', '合同（可後補）', 'Contract (optional)')">
          <el-select
            v-model="contractId"
            :disabled="!customerId"
            clearable
            remote
            filterable
            :remote-method="(query: string) => search(query, true)"
            style="width: 100%"
          >
            <el-option
              v-for="row in contracts"
              :key="row.id"
              :value="row.id"
              :label="row.name"
            />
          </el-select>
        </el-form-item>
        <el-form-item required :label="t('标题', '標題', 'Title')">
          <el-input v-model="title" maxlength="200" />
        </el-form-item>
        <el-form-item :label="t('类别', '類別', 'Category')">
          <el-select v-model="category" style="width: 100%">
            <el-option value="P" label="P" />
            <el-option value="M" label="M" />
            <el-option value="MP" label="M+P" />
          </el-select>
        </el-form-item>
        <el-form-item class="quick-tender-full" required :label="t('截标时间（香港）', '截標時間（香港）', 'Deadline (Hong Kong)')">
          <el-date-picker
            v-model="deadlineAt"
            type="datetime"
            value-format="YYYY-MM-DDTHH:mm:ss"
            :default-time="new Date(2000, 0, 1, 17)"
            style="width: 100%"
          />
        </el-form-item>
      </div>
      <p v-if="error" class="quick-tender-error" role="alert">{{ error }}</p>
    </el-form>
    <template #footer>
      <el-button :disabled="busy" @click="visible = false">{{ t("取消", "取消", "Cancel") }}</el-button>
      <el-button type="primary" :loading="busy" @click="submit">{{ t("保存", "儲存", "Save") }}</el-button>
    </template>
  </el-dialog>
</template>

<style scoped>
.quick-tender-error {
  margin: 0;
  color: var(--ec-danger);
}
.quick-tender-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 18px;
}
.quick-tender-grid .el-form-item {
  min-width: 0;
}
.quick-tender-full {
  grid-column: 1 / -1;
}
@media (max-width: 620px) {
  .quick-tender-grid {
    grid-template-columns: minmax(0, 1fr);
  }
  .quick-tender-full {
    grid-column: auto;
  }
}
</style>
