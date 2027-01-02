<script setup lang="ts">
import { computed, ref, watch } from "vue";
import {
  ElButton,
  ElDialog,
  ElTable,
  ElTableColumn,
  ElTag,
  ElMessage,
} from "element-plus";
import type { Contract } from "../../../shared/api";
import { api } from "../../../shared/api";
import { register } from "../api/calls";
import { download, parseCsv } from "../csv";
import { t } from "../language";

const props = defineProps<{
  modelValue: boolean;
  callTypes: string[];
  callCodes: string[];
}>();
const emit = defineEmits<{
  "update:modelValue": [boolean];
  imported: [];
}>();

const headers = [
  "合同编号",
  "CALL 类型",
  "联系人",
  "电话",
  "Call Code",
  "J Number",
  "问题描述",
  "优先级",
];
type ImportRow = {
  line: number;
  contractNo: string;
  contractId?: number;
  customerType?: string;
  callType: string;
  contact: string;
  phone: string;
  callCode: string;
  jNumber: string;
  description: string;
  priority: string;
  validationError?: string;
  importError?: string;
  created: boolean;
  key: string;
};

const input = ref<HTMLInputElement>();
const rows = ref<ImportRow[]>([]);
const fileName = ref("");
const error = ref("");
const busy = ref(false);
const createdCount = computed(() => rows.value.filter((row) => row.created).length);
const invalidCount = computed(
  () => rows.value.filter((row) => row.validationError).length,
);
const pendingCount = computed(() => rows.value.filter((row) => !row.created).length);

async function findContract(contractNo: string) {
  let before = "";
  for (;;) {
    const query = new URLSearchParams({ q: contractNo });
    if (before) query.set("before", before);
    const page = await api<Contract[]>("contracts/search?" + query);
    const match = page.find(
      (row) => row.contract_no.trim().toLocaleUpperCase() === contractNo.toLocaleUpperCase(),
    );
    if (match) return match;
    if (page.length < 50) return undefined;
    before = String(page[page.length - 1].id);
  }
}

function close() {
  if (busy.value) return;
  clear();
  emit("update:modelValue", false);
}
function updateVisibility(open: boolean) {
  if (busy.value && !open) return;
  if (open) emit("update:modelValue", true);
  else close();
}
function clear() {
  rows.value = [];
  fileName.value = "";
  error.value = "";
  if (input.value) input.value.value = "";
}
watch(
  () => props.modelValue,
  (open) => {
    if (!open) clear();
  },
);
function status(value: unknown) {
  const row = value as ImportRow;
  if (row.created) return t("已导入", "已匯入", "Imported");
  return row.validationError || row.importError || t("待导入", "待匯入", "Pending");
}

async function chooseFile(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0];
  clear();
  if (!file) return;
  fileName.value = file.name;
  try {
    if (!/\.csv$/i.test(file.name) || file.size > 2 * 1024 * 1024)
      throw new Error(
        t("请选择不大于 2 MB 的 CSV 文件", "請選擇不大於 2 MB 的 CSV 檔案", "Choose a CSV up to 2 MB"),
      );
    const table = parseCsv(await file.text());
    const header = table.shift();
    if (!header || header.length !== headers.length || headers.some((value, index) => value !== header[index]))
      throw new Error(t("表头不符，请下载标准模板", "表頭不符，請下載標準範本", "Use the standard template headers"));
    const dataRows = table.filter((row) => row.some((value) => value.trim()));
    if (!dataRows.length) throw new Error(t("请至少填写一行资料", "請至少填寫一行資料", "Add at least one data row"));
    if (dataRows.length > 2000) throw new Error(t("每批最多 2000 行", "每批最多 2000 行", "A batch can contain up to 2000 rows"));

    const parsed: ImportRow[] = dataRows.map((values, index) => {
      const valuesForRow = [...values, ...Array(Math.max(0, headers.length - values.length)).fill("")];
      const [contractNo, callType, contact, phone, callCode, jNumber, description, priority] = valuesForRow;
      let validationError = "";
      if (values.length !== headers.length) validationError = t("栏数与表头不同", "欄數與表頭不同", "Column count does not match");
      else if (!contractNo.trim()) validationError = t("缺少合同编号", "缺少合約編號", "Contract number is required");
      else if (!props.callTypes.includes(callType.trim())) validationError = t("CALL 类型无效", "CALL 類型無效", "Invalid CALL type");
      else if (!description.trim()) validationError = t("缺少问题描述", "缺少問題描述", "Description is required");
      else if (!/^(|NORMAL|URGENT|VERY_URGENT)$/.test(priority.trim())) validationError = t("优先级须为 NORMAL / URGENT / VERY_URGENT", "優先級須為 NORMAL / URGENT / VERY_URGENT", "Priority must be NORMAL, URGENT or VERY_URGENT");
      else if (contact.length > 100 || phone.length > 40 || callCode.length > 64 || jNumber.length > 80 || description.length > 16000)
        validationError = t("有字段超过长度限制", "有欄位超過長度限制", "A field exceeds its length limit");
      return {
        line: index + 2,
        contractNo: contractNo.trim(),
        callType: callType.trim(),
        contact: contact.trim(),
        phone: phone.trim(),
        callCode: callCode.trim(),
        jNumber: jNumber.trim(),
        description: description.trim(),
        priority: priority.trim() || "NORMAL",
        validationError: validationError || undefined,
        created: false,
        key: crypto.randomUUID(),
      };
    });

    const contractNos = [...new Set(parsed.filter((row) => !row.validationError).map((row) => row.contractNo))];
    const matches = new Map<string, Contract | undefined>();
    let cursor = 0;
    const workers = Array.from({ length: Math.min(6, contractNos.length) }, async () => {
      while (cursor < contractNos.length) {
        const contractNo = contractNos[cursor++];
        matches.set(contractNo, await findContract(contractNo));
      }
    });
    await Promise.all(workers);
    for (const row of parsed) {
      if (row.validationError) continue;
      const contract = matches.get(row.contractNo);
      if (!contract) {
        row.validationError = t("找不到启用中的合同", "找不到啟用中的合約", "No enabled contract found");
        continue;
      }
      row.contractId = contract.id;
      row.customerType = contract.customer_type;
      if (contract.customer_type === "GOVERNMENT" && !props.callCodes.includes(row.callCode))
        row.validationError = t("政府客户须填写有效 Call Code", "政府客戶須填寫有效 Call Code", "Government customers need an active Call Code");
    }
    rows.value = parsed;
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : t("读取文件失败", "讀取檔案失敗", "Could not read file");
  } finally {
    if (input.value) input.value.value = "";
  }
}

async function importRows() {
  if (busy.value || invalidCount.value || !pendingCount.value) return;
  busy.value = true;
  error.value = "";
  try {
    for (const row of rows.value) {
      if (row.created) continue;
      row.importError = undefined;
      try {
        await register(
          {
            contractId: row.contractId!,
            description: row.description,
            priority: row.priority,
            channel: "PHONE",
            callType: row.callType,
            contactSnap: row.contact || undefined,
            phoneSnap: row.phone || undefined,
            callCode: row.callCode || undefined,
            jNumber: row.jNumber || undefined,
          },
          row.key,
        );
        row.created = true;
      } catch (cause) {
        row.importError = (cause as { message?: string })?.message || t("导入失败", "匯入失敗", "Import failed");
        error.value = t("已导入", "已匯入", "Imported") + ` ${createdCount.value} ` + t("行；第", "行；第", "rows; stopped at row") + ` ${row.line}: ${row.importError}`;
        break;
      }
    }
    if (!error.value) {
      ElMessage.success(t("已导入", "已匯入", "Imported") + ` ${createdCount.value} ` + t("笔 CALL", "筆 CALL", "CALLs"));
      emit("imported");
      emit("update:modelValue", false);
      clear();
    }
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <el-dialog
    :model-value="modelValue"
    width="min(900px, 96vw)"
    :title="t('导入 CALL', '匯入 CALL', 'Import CALLs')"
    :close-on-click-modal="false"
    :close-on-press-escape="!busy"
    :show-close="!busy"
    @update:model-value="updateVisibility"
  >
    <div class="call-import-tools">
      <el-button @click="download('CALL-Import-Template', [headers])">
        {{ t("下载 CSV 模板", "下載 CSV 範本", "Download CSV template") }}
      </el-button>
      <el-button type="primary" plain :disabled="busy" @click="input?.click()">
        {{ t("选择 CSV 文件", "選擇 CSV 檔案", "Choose CSV file") }}
      </el-button>
      <input ref="input" type="file" accept=".csv,text/csv" hidden @change="chooseFile" />
      <span>{{ fileName }}</span>
    </div>
    <p class="call-import-note">
      {{ t("类型使用 M / P / M+P；优先级使用 NORMAL / URGENT / VERY_URGENT。导入后 CALL 状态为待处理。", "類型使用 M / P / M+P；優先級使用 NORMAL / URGENT / VERY_URGENT。匯入後 CALL 狀態為待處理。", "Use M / P / M+P and NORMAL / URGENT / VERY_URGENT. Imported CALLs start pending.") }}
    </p>
    <p v-if="error" class="call-import-error" role="alert">{{ error }}</p>
    <el-table v-if="rows.length" :data="rows.slice(0, 20)" max-height="420" size="small">
      <el-table-column prop="line" label="#" width="60" />
      <el-table-column prop="contractNo" :label="t('合同编号', '合約編號', 'Contract')" min-width="145" />
      <el-table-column prop="callType" :label="t('类型', '類型', 'Type')" width="92" />
      <el-table-column prop="description" :label="t('问题描述', '問題描述', 'Description')" min-width="180" show-overflow-tooltip />
      <el-table-column :label="t('校验状态', '校驗狀態', 'Validation')" min-width="190">
        <template #default="{ row }">
          <el-tag :type="row.created ? 'success' : row.validationError || row.importError ? 'danger' : 'info'">
            {{ status(row) }}
          </el-tag>
        </template>
      </el-table-column>
    </el-table>
    <p v-if="rows.length > 20" class="call-import-note">
      {{ t("仅预览前 20 行，共", "僅預覽前 20 行，共", "Showing 20 of") }} {{ rows.length }}
    </p>
    <p v-if="rows.length" class="call-import-note">
      {{ t("共", "共", "Total") }} {{ rows.length }} · {{ t("校验错误", "校驗錯誤", "Errors") }} {{ invalidCount }} · {{ t("已导入", "已匯入", "Imported") }} {{ createdCount }}
    </p>
    <template #footer>
      <el-button
        type="primary"
        :loading="busy"
        :disabled="!rows.length || !!invalidCount || !pendingCount"
        @click="importRows"
      >{{ t("确认导入", "確認匯入", "Import") }}</el-button>
    </template>
  </el-dialog>
</template>

<style scoped>
.call-import-tools {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.call-import-tools span,
.call-import-note {
  color: var(--ec-muted);
}
.call-import-error {
  color: var(--el-color-danger);
}
</style>
