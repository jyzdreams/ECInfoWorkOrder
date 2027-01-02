<script setup lang="ts">
import { ref, computed, onMounted } from "vue";
import {
  ElUpload,
  ElTag,
  ElTable,
  ElTableColumn,
  ElCheckbox,
  ElButton,
  ElMessage,
} from "element-plus";
import { api } from "../../../shared/api";
import { t } from "../language";
import { download, templates, readImport } from "../csv";
const props = defineProps<{ finance?: boolean; customerOnly?: boolean }>(),
  emit = defineEmits(["saved"]);
type Kind = keyof typeof templates;
const labels = computed(() => ({
  customer: t("客户资料", "客戶資料", "Customers"),
  workorder: t("工单记录", "工單記錄", "Orders"),
  quotation: t("报价记录", "報價記錄", "Quotes"),
  invoice: t("发票记录", "發票記錄", "Invoices"),
  payment: t("收款记录", "收款記錄", "Payments"),
  stock: t("库存货品与价目", "庫存貨品與價目", "Stock & prices"),
}));
const customerHeaderLabels: Record<string, string> = {
  客戶編號: t("客户编号", "客戶編號", "Customer ID"),
  中文名稱: t("中文名称", "中文名稱", "Chinese name"),
  英文名稱: t("英文名称", "英文名稱", "English name"),
  "類型(政府/私人)": t("类型(政府/私人)", "類型(政府/私人)", "Type (government/private)"),
  "等級(普通/VIP/重要)": t("等级(普通/VIP/重要)", "等級(普通/VIP/重要)", "Grade (standard/VIP/priority)"),
  聯繫人: t("联系人", "聯繫人", "Contact"),
  電話: t("电话", "電話", "Phone"),
  郵箱: t("邮箱", "郵箱", "Email"),
  區域: t("区域", "區域", "Region"),
  地址: t("地址", "地址", "Address"),
};
const headerLabel = (header: string) => customerHeaderLabels[header] || header;
const kinds = Object.keys(templates) as Kind[],
  financial = (k: string) => ["invoice", "payment"].includes(k);
const type = ref<Kind>(props.finance ? "invoice" : "customer"),
  fileName = ref(""),
  skip = ref(false),
  busy = ref(false),
  error = ref(""),
  batch = ref<Awaited<ReturnType<typeof readImport>>>(),
  checks = ref<{ line: number; error: string }[]>([]),
  history = ref<any[]>([]);
const valid = computed(() => checks.value.filter((x) => !x.error).length);
function clear() {
  batch.value = undefined;
  checks.value = [];
  error.value = fileName.value = "";
  skip.value = false;
}
async function load() {
  try {
    history.value = await api("admin/import/history");
  } catch {
    error.value = t("无法读取历史", "無法讀取歷史", "History unavailable");
  }
}
onMounted(load);
async function choose(item: { raw?: File }) {
  if (!item.raw || busy.value) return;
  clear();
  fileName.value = item.raw.name;
  busy.value = true;
  try {
    const data = await readImport(item.raw, type.value);
    batch.value = data;
    if (
      data.header.length !== templates[type.value].length ||
      templates[type.value].some((s, i) => s !== data.header[i])
    )
      throw Error(
        t(
          "表头不符，请使用标准模板",
          "表頭不符，請使用標準範本",
          "Use the standard template",
        ),
      );
    checks.value = await api("admin/import", "POST", data);
  } catch (e: any) {
    error.value = e.code
      ? t("校验失败", "校驗失敗", "Validation failed")
      : e.message;
  } finally {
    busy.value = false;
  }
}
async function confirm() {
  if (busy.value || !batch.value) return;
  busy.value = true;
  try {
    await api("admin/import?confirm=true", "POST", {
      ...batch.value,
      filename: fileName.value,
      skipInvalid: skip.value,
    });
    ElMessage.success(t("已导入", "已匯入", "Imported") + " " + valid.value);
    clear();
    await load();
    emit("saved");
  } catch {
    error.value = t(
      "导入失败，整批已回滚，请重新校验",
      "匯入失敗，整批已回滾，請重新校驗",
      "Import rolled back. Validate again.",
    );
  } finally {
    busy.value = false;
  }
}
</script>
<template>
  <div class="import-layout">
    <nav v-if="!customerOnly">
      <button
        v-for="k in kinds.filter((k) =>
          customerOnly ? k === 'customer' : !finance || financial(k),
        )"
        :disabled="busy"
        :aria-pressed="type === k"
        @click="
          clear();
          type = k;
        "
      >
        {{ labels[k] }}
      </button>
    </nav>
    <div style="min-width: 0">
      <div class="work-tools">
        <h3>{{ labels[type] }}</h3>
        <el-button @click="download(type, [templates[type]])">{{
          t("下载标准模板", "下載標準範本", "Download template")
        }}</el-button>
      </div>
      <el-upload
        drag
        :disabled="busy"
        :show-file-list="false"
        :auto-upload="false"
        accept=".csv,.xls,.xlsx"
        :on-change="choose"
        ><b>{{
          fileName ||
          t(
            "拖放文件或点击上传",
            "拖放檔案或點擊上傳",
            "Drop a file or click to upload",
          )
        }}</b>
        <p>
          XLSX · XLS · CSV / 10 MB /
          {{ t("最多 2000 行", "最多 2000 行", "2000 rows max") }}
        </p></el-upload
      >
      <p>
        <el-tag
          v-for="(x, i) in templates[type]"
          style="margin: 3px"
          :type="!batch ? 'info' : batch.header[i] === x ? 'success' : 'danger'"
          >{{ headerLabel(x) }}</el-tag
        >
      </p>
      <p role="alert" v-if="error">{{ error }}</p>
      <p v-if="!finance && financial(type)">
        {{
          t(
            "管理员只读，请由财务人员在财务页导入",
            "管理員只讀，請由財務人員在財務頁匯入",
            "Read only. Post from Finance.",
          )
        }}
      </p>
      <div v-if="checks.length" class="work-tools">
        {{ t("有效") }} {{ valid }} · {{ t("错误", "錯誤", "Errors") }}
        {{ checks.length - valid
        }}<el-checkbox v-model="skip">{{
          t("跳过错误行", "跳過錯誤行", "Skip invalid rows")
        }}</el-checkbox
        ><el-button @click="clear" :disabled="busy">{{ t("取消") }}</el-button
        ><el-button
          v-if="finance || !financial(type)"
          type="primary"
          :loading="busy"
          :disabled="!!error || !valid || (!skip && valid !== checks.length)"
          @click="confirm"
          >{{ t("确认导入", "確認匯入", "Import") }}</el-button
        >
      </div>
      <el-table v-if="batch && checks.length" :data="checks"
        ><el-table-column label="#" prop="line" width="52" /><el-table-column
          :label="t('校验', '校驗', 'Validation')"
          ><template #default="{ row }"
            ><el-tag :type="row.error ? 'danger' : 'success'">{{
              row.error || t("通过", "通過", "Valid")
            }}</el-tag></template
          ></el-table-column
        ><el-table-column
          v-for="(x, i) in batch.header"
          :label="headerLabel(x)"
          show-overflow-tooltip
          ><template #default="{ row }">{{
            batch?.rows[row.line - 2][i]
          }}</template></el-table-column
        ></el-table
      >
      <h3>{{ t("导入历史", "匯入歷史", "Import history") }}</h3>
      <el-table :data="history"
        ><el-table-column
          prop="createdAt"
          :label="t('时间', '時間', 'Time')"
        /><el-table-column
          prop="operatorName"
          :label="t('操作人')"
        /><el-table-column :label="t('类型', '類型', 'Type')"
          ><template #default="{ row }">{{
            labels[row.kind as Kind] || labels.customer
          }}</template></el-table-column
        ><el-table-column
          prop="filename"
          :label="t('文件名', '檔案名稱', 'File')"
        /><el-table-column
          prop="rowCount"
          :label="t('行数', '行數', 'Rows')"
        /><el-table-column :label="t('成功数', '成功數', 'Imported')"
          ><template #default="{ row }">{{
            row.success ?? row.rowCount
          }}</template></el-table-column
        ><el-table-column :label="t('失败数', '失敗數', 'Failed')"
          ><template #default="{ row }">{{
            row.failed || 0
          }}</template></el-table-column
        ><el-table-column :label="t('状态', '狀態', 'Status')"
          ><template #default="{ row }">{{
            Number(row.failed)
              ? t("部分成功", "部分成功", "Partial")
              : t("成功", "成功", "Success")
          }}</template></el-table-column
        ></el-table
      >
    </div>
  </div>
</template>
<style scoped>
.import-layout {
  display: grid;
  grid-template-columns: 165px minmax(0, 1fr);
  gap: 22px;
  padding: 14px 0;
}
nav button {
  display: block;
  text-align: left;
  width: 100%;
  padding: 15px;
  border: 0;
  background: transparent;
  color: inherit;
  border-radius: 9px;
  cursor: pointer;
}
nav button[aria-pressed="true"] {
  background: var(--el-color-primary-light-9);
  color: var(--el-color-primary);
  font-weight: 700;
}
[role="alert"] {
  color: var(--el-color-danger);
}
</style>
