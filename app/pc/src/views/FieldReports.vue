<script setup lang="ts">
import CsvExport from "../components/CsvExport.vue";
import { ref, computed, onMounted, watch } from "vue";
import {
  ElButton,
  ElDialog,
  ElPagination,
  ElTabs,
  ElTabPane,
  ElTable,
  ElTableColumn,
  ElDrawer,
  ElDatePicker,
  ElSelect,
  ElOption,
  ElInput,
  ElMessage,
  ElTag,
  ElForm,
  ElFormItem,
} from "element-plus";
import { api } from "../../../shared/api";
import { t } from "../language";
import ReportFiles from "../../../shared/ReportFiles.vue";
import JobSummary from "../../../shared/JobSummary.vue";
import Metrics from "../components/Metrics.vue";
import { simple } from "../language";
import DetailDrawerHeader, {
  drawerWidthOf,
  type DrawerSizeMode,
} from "../components/DetailDrawerHeader.vue";
import { route, openEntity, onPageRefresh, syncDrawer } from "../navigation";
import logo from "../../../shared/logo_ecinfo.svg";
defineProps<{ write: boolean; dispatch: boolean }>();
import { label } from "../../../shared/field";
import { Document, Finished, Tools, Warning } from "@element-plus/icons-vue";
type Report = {
  region: string;
  orderStatus: string;
  orderType: string;
  contact: string;
  phone: string;
  address: string;
  id: number;
  entity: string;
  orderId: number;
  orderNo: string;
  name: string;
  contractNo: string;
  technician: string;
  submittedAt: string;
  reason?: string;
  content: string;
  paymentAmount?: number;
  paymentMethod?: string;
  paymentNote?: string;
  quoteItems?: string;
  missingSignature: boolean;
  attachments?: string;
};
function parse(r: Report) {
  const data = JSON.parse(r.content);
  const body = typeof data === "string" ? { work: data } : data || {};
  const sr = r.entity === "service_reports",
    physical = !sr && body.paperMode === "PHYSICAL";
  return {
    ...r,
    body,
    kind: sr ? "SR" : physical ? "PAPER" : "WG",
    signature: physical
      ? "original"
      : r.missingSignature
        ? "missing"
        : "signed",
    number: (sr ? "SR-" : "WG-") + String(r.id).padStart(6, "0"),
    files: JSON.parse(r.attachments || "[]") as {
      id: number;
      name: string;
      category: string;
    }[],
  };
}
type Row = ReturnType<typeof parse>;
const rows = ref<Row[]>([]),
  active = ref<Row>(),
  detailOpen = ref(false),
  pane = ref("body"),
  preview = computed(() => pane.value === "print"),
  kind = ref(""),
  sign = ref(""),
  q = ref(""),
  dates = ref<string[]>([]),
  busy = ref(false),
  supplementing = ref(false);
const types = computed<Record<string, string>>(() => ({
  SR: t("服务单 SR", "服務單 SR"),
  WG: t("完工纸", "完工紙"),
  PAPER: t("实体完工纸", "實體完工紙"),
}));
const signs = computed<Record<string, string>>(() => ({
  signed: t("已签", "已簽"),
  missing: t("缺签", "缺簽"),
  original: t("实体正本", "實體正本"),
}));
const area = ref(""),
  status = ref(""),
  purpose = ref(""),
  sending = ref(false),
  channel = ref("EMAIL"),
  recipient = ref(""),
  remark = ref(""),
  logs = ref<Record<string, string>[]>([]);
type ContractPrintInfo = {
  contract_no?: string;
  peachtree_id?: string;
  legacy_no?: string;
};
const printContract = ref<ContractPrintInfo>();
watch(active, async (report) => {
  printContract.value = undefined;
  if (!report?.contractNo) return;
  try {
    const contracts = await api<ContractPrintInfo[]>(
      "contracts/search?q=" + encodeURIComponent(report.contractNo),
    );
    const selected = active.value;
    if (selected && selected.id === report.id && selected.entity === report.entity)
      printContract.value = contracts.find(
        (contract) => contract.contract_no === report.contractNo,
      );
  } catch {
    // Report-only roles may not have registry access; print the available report fields.
  }
});
async function delivery(save = false) {
  const r = active.value;
  if (!r || busy.value) return;
  if (!save) {
    recipient.value = remark.value = "";
    logs.value = [];
    sending.value = true;
  }
  busy.value = true;
  try {
    const result = await api<typeof logs.value>(
      "field-reports/" + r.entity + "/" + r.id + "/logs",
      save ? "POST" : "GET",
      save
        ? {
            channel: channel.value,
            recipient: recipient.value,
            remark: remark.value,
          }
        : undefined,
    );
    if (active.value === r) {
      logs.value = result;
      if (save) {
        remark.value = recipient.value = "";
        ElMessage.success(t("已登记", "已登記", "Recorded"));
      }
    }
  } catch {
    ElMessage.error(
      t(
        "发送日志读取或登记失败",
        "發送日誌讀取或登記失敗",
        "Could not access send log",
      ),
    );
  } finally {
    busy.value = false;
  }
}
function draft() {
  const to = recipient.value.trim(),
    text = encodeURIComponent(
      active.value!.number + " · " + active.value!.name,
    );
  window.open(
    channel.value === "EMAIL"
      ? "mailto:" + encodeURIComponent(to) + "?subject=" + text
      : "https://wa.me/" + to.replace(/[^0-9]/g, "") + "?text=" + text,
    "_blank",
    "noopener,noreferrer",
  );
}
const filtered = computed(() =>
  rows.value.filter(
    (r) =>
      (!area.value || area.value === r.region) &&
      (!status.value || status.value === r.orderStatus) &&
      (!purpose.value ||
        String(r.body.workPurposes || "").includes(purpose.value)) &&
      (!metric.value ||
        (metric.value === "missing"
          ? r.kind === "SR" && r.missingSignature
          : metric.value === "CP"
            ? r.kind !== "SR"
          : r.kind === "SR")) &&
      (!kind.value || kind.value === r.kind) &&
      (!sign.value || sign.value === r.signature) &&
      (!dates.value?.length ||
        (r.submittedAt.slice(0, 10) >= dates.value[0] &&
          r.submittedAt.slice(0, 10) <= dates.value[1])) &&
      [r.number, r.body.paperNo, r.orderNo, r.name, r.contractNo, r.technician]
        .join(" ")
        .toLowerCase()
        .includes(q.value.trim().toLowerCase()),
  ),
);
const fields = computed(() => ({
  day: "施工日期",
  paperNo: t("纸单号", "紙單號"),
  systemTypes: t("系统", "系統"),
  workPurposes: "工作目的",
  work: t("工作内容", "工作內容"),
  followUpNote: t("跟进事项", "跟進事項"),
  materialUsedNote: t("材料使用", "材料使用"),
  signerName: t("签署人", "簽署人"),
  satisfaction: t("满意度", "滿意度"),
}));
function reset() {
  area.value = status.value = purpose.value = "";
  page.value = 1;
  metric.value = q.value = kind.value = sign.value = "";
  dates.value = [];
}
async function load() {
  busy.value = true;
  try {
    rows.value = (await api<Report[]>("field-reports")).map(parse);
  } catch {
    ElMessage.error(t("读取报告失败", "讀取報告失敗"));
  } finally {
    busy.value = false;
  }
}
const metric = ref("");
const cards = computed(() => [
  {
    title: t("报告总数", "報告總數", "Reports"),
    count: rows.value.length,
    code: "",
    icon: Document,
  },
  {
    title: types.value.SR,
    count: rows.value.filter((r) => r.kind === "SR").length,
    code: "SR",
    icon: Tools,
  },
  {
    title: types.value.WG,
    count: rows.value.filter((r) => r.kind !== "SR").length,
    code: "CP",
    icon: Finished,
  },
  {
    title: t("SR 欠签名", "SR 欠簽名", "Unsigned SR"),
    count: rows.value.filter((r) => r.kind === "SR" && r.missingSignature)
      .length,
    code: "missing",
    icon: Warning,
  },
]);
function orderTypeLabel(code: string) {
  return code === "P_NORMAL"
    ? t("P（维修）", "P（維修）", "P (Repair)")
    : label(code, simple.value);
}
async function saved() {
  const id = active.value?.id,
    entity = active.value?.entity;
  await load();
  active.value = rows.value.find((r) => r.entity === entity && r.id === id);
  detailOpen.value = !!active.value;
}
async function supplementSaved() {
  supplementing.value = false;
  await saved();
}
function openReport(row: Row) {
  active.value = row;
  pane.value = "body";
  detailOpen.value = true;
}
function closeReport() {
  detailOpen.value = false;
  active.value = undefined;
  pane.value = "body";
  sending.value = false;
  supplementing.value = false;
}
onPageRefresh(() => load());
onMounted(async () => {
  await load();
  if (route().id)
    active.value = rows.value.find(
      (r) => r.id === route().id && r.kind === route().tab,
    );
  detailOpen.value = !!active.value;
});
function print() {
  window.print();
}
const systemChoices = [
  { label: "Access Control 门控系统", values: ["Access Control"] },
  { label: "Car Park 车场系统", values: ["Car Park"] },
  { label: "CCTV 闭路电视", values: ["CCTV"] },
  { label: "Alarm 警报系统", values: ["Alarm"] },
  { label: "SMATV 天线系统", values: ["SMATV"] },
  { label: "IT 资讯系统", values: ["IT"] },
  { label: "Patrol 巡更系统", values: ["Patrol"] },
  { label: "Doorphone 对讲机", values: ["Doorphone", "Intercom"] },
  { label: "Others 其他", values: ["Others"] },
];
const purposeChoices = [
  { label: "Routine Check 例行检查", values: ["Routine Check"] },
  { label: "Fault Report 维修通知", values: ["Fault Report"] },
  { label: "Emergency Call 紧急维修", values: ["Emergency Call"] },
  { label: "Charges 收费", values: ["Charges"] },
  { label: "Others 其他", values: ["Others"] },
];
const signatureFile = computed(
  () => active.value?.files.find((file) => file.category === "SIGNATURE"),
);
const photoFiles = computed(
  () =>
    active.value?.files.filter(
      (file) => file.category === "PHOTO" && !/[.]pdf$/i.test(file.name),
    ) || [],
);
function listValue(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String);
  return typeof value === "string" && value.trim() ? [value] : [];
}
function choiceSelected(value: unknown, values: string[]) {
  const current = listValue(value).map((item) => item.toLowerCase());
  return values.some((item) => current.includes(item.toLowerCase()));
}
function contentValue(...keys: string[]) {
  const body = active.value?.body || {};
  for (const key of keys) {
    const value = body[key];
    if (value !== undefined && value !== null && value !== "")
      return Array.isArray(value) ? value.map(String).join(" / ") : String(value);
  }
  return "—";
}
function satisfactionSelected(value: unknown, option: string) {
  const current = listValue(value).map((item) => item.trim().toLowerCase());
  const keys: Record<string, string[]> = {
    "非常满意": ["非常满意", "very satisfied"],
    满意: ["满意", "satisfied"],
    尚可: ["尚可", "一般", "fair"],
    有待改善: ["有待改善", "不满意", "needs improvement", "unsatisfied"],
    其他: ["其他", "other"],
  };
  return current.some((text) => keys[option].some((alias) => text === alias.toLowerCase()));
}
function completedWork() {
  const work = contentValue("work");
  const materials = contentValue("materialUsedNote");
  const rows = [work !== "—" ? work : "", materials !== "—" ? `Materials used: ${materials}` : ""];
  return rows.filter(Boolean).join("\n\n") || "—";
}
function completionDescription() {
  const rows = [completedWork()];
  if (active.value?.quoteItems) {
    try {
      const items: unknown = JSON.parse(active.value.quoteItems);
      if (Array.isArray(items))
        rows.push(
          ...items.map((entry: unknown) => {
            const item = entry && typeof entry === "object"
              ? (entry as Record<string, unknown>)
              : {};
            return [item.name || item.itemName, item.model, item.location]
              .filter(Boolean)
              .join(" · ");
          }).filter(Boolean),
        );
    } catch {
      // Keep the recorded work and materials when legacy quote JSON is malformed.
    }
  }
  return rows.filter((value) => value && value !== "—").join("\n\n") || "—";
}
function completionDateTime() {
  return contentValue("completionDateTime", "completedAt", "completionDate") !== "—"
    ? contentValue("completionDateTime", "completedAt", "completionDate")
    : active.value?.submittedAt || "—";
}
function customerAccountNumber() {
  const value = contentValue("accountNo", "customerCode", "customerId");
  return value !== "—"
    ? value
    : printContract.value?.peachtree_id || printContract.value?.legacy_no || "—";
}
const page = ref(1);
const detailSize = ref<DrawerSizeMode>("default");
const detailDrawerWidth = computed(() =>
  drawerWidthOf(detailSize.value, "min(1180px,96vw)"),
);
function cycleDetailSize() {
  detailSize.value =
    detailSize.value === "default"
      ? "threeQuarter"
      : detailSize.value === "threeQuarter"
        ? "full"
        : "default";
}
syncDrawer(
  "field-reports",
  detailOpen,
  () => active.value?.id,
  () => active.value?.kind || "",
);
</script>
<template>
  <Metrics :items="cards" v-model="metric" />
  <section class="work-list">
    <div class="work-tools field-reports-tools">
      <div class="field-report-filters">
        <el-input
          class="field-report-search"
          clearable
          v-model="q"
          :placeholder="t('报告 / 工单 / 合同 / 客户', '報告 / 工單 / 合同 / 客戶', 'Report / order / contract / customer')"
        />
        <el-select
          v-model="area"
          clearable
          class="field-report-area"
          :placeholder="t('区域', '區域', 'Region')"
        >
          <el-option
            v-for="x in new Set(rows.map((r) => r.region).filter(Boolean))"
            :key="x"
            :value="x"
          />
        </el-select>
        <el-select
          clearable
          v-model="status"
          class="field-report-status"
          :placeholder="t('工单状态', '工單狀態', 'Status')"
        >
          <el-option
            v-for="x in new Set(rows.map((r) => r.orderStatus))"
            :key="x"
            :value="x"
            :label="label(x, simple)"
          />
        </el-select>
        <el-input
          class="field-report-purpose"
          v-model="purpose"
          clearable
          :placeholder="t('工作目的', '工作目的', 'Objective')"
        />
        <el-select
          clearable
          v-model="kind"
          class="field-report-kind"
          :placeholder="t('全部类型', '全部類型')"
        >
          <el-option v-for="(v, k) in types" :key="k" :value="k" :label="v" />
        </el-select>
        <el-select
          clearable
          v-model="sign"
          class="field-report-sign"
          :placeholder="t('签署状态', '簽署狀態')"
        >
          <el-option v-for="(v, k) in signs" :key="k" :value="k" :label="v" />
        </el-select>
        <el-date-picker
          clearable
          type="daterange"
          value-format="YYYY-MM-DD"
          v-model="dates"
          class="field-report-dates"
        />
      </div>
      <div class="field-report-shortcuts">
        <el-button @click="reset">{{ t("重置") }}</el-button>
      </div>
      <div class="work-actions field-report-actions">
        <CsvExport
          name="报告"
          :rows="filtered"
          columns="报告编号=number 纸单号=body.paperNo 类型=kind 工单=orderNo 合同=contractNo 客户=name 师傅=technician 提交时间=submittedAt 签署=signature 缺签原因=reason"
        />
      </div>
    </div>
    <el-table
      :data="filtered.slice((page - 1) * 10, page * 10)"
      class="field-report-table"
      @row-click="openReport"
      ><el-table-column :label="t('工单状态', '工單狀態', 'Status')" min-width="115"
        ><template #default="{ row }">{{
          label(row.orderStatus, simple)
        }}</template></el-table-column
      ><el-table-column :label="t('签署状态', '簽署狀態')" min-width="180"
        ><template #default="{ row }"
          ><el-tag :type="row.reason ? 'danger' : 'success'">{{
            signs[row.signature]
          }}</el-tag>
          <div>{{ row.reason }}</div></template
        ></el-table-column
      ><el-table-column
        :label="t('报告 / 纸单号', '報告 / 紙單號')"
        min-width="185"
        ><template #default="{ row }"
          ><b>{{ row.number }}</b
          ><br />{{ row.body.paperNo }}</template
        ></el-table-column
      ><el-table-column :label="t('类型', '類型')" width="110"
        ><template #default="{ row }">{{
          types[row.kind]
        }}</template></el-table-column
      ><el-table-column :label="t('工单 / 合同', '工單 / 合同')" min-width="181"
        ><template #default="{ row }"
          ><el-button
            link
            v-if="dispatch"
            class="ec-act-muted"
            @click.stop="openEntity('dispatch', row.orderId)"
            >{{ row.orderNo }}</el-button
          ><span v-else>{{ row.orderNo }}</span
          ><br />{{ row.contractNo }}</template
        ></el-table-column
      ><el-table-column
        prop="name"
        :label="t('客户', '客戶')"
        min-width="200"
      /><el-table-column
        prop="technician"
        :label="t('师傅', '師傅')"
        min-width="150"
      /><el-table-column
        prop="submittedAt"
        :formatter="
          (_row: unknown, _col: unknown, s: string) =>
            s?.slice(0, 16).replace('T', ' ')
        "
        width="158"
        :label="t('提交时间', '提交時間')"
      /><el-table-column
        prop="region"
        :label="t('区域', '區域', 'Region')"
        min-width="120"
      /><el-table-column :label="t('系统', '系統', 'System')"
        min-width="160"
        ><template #default="{ row }">{{
          String(row.body.systemTypes || "—")
        }}</template></el-table-column
      ><el-table-column :label="t('工作目的', '工作目的', 'Objective')" min-width="220"
        ><template #default="{ row }">{{
          String(row.body.workPurposes || "—")
        }}</template></el-table-column
      ><el-table-column :label="t('保养类型', '保養類型', 'Type')" min-width="120"
        ><template #default="{ row }">{{
          label(row.orderType, simple)
        }}</template></el-table-column
      ><el-table-column :label="t('操作')" align="right" fixed="right" width="110"
        ><template #default="{ row }">
          <div class="ec-table-actions">
            <el-button
              link
              type="primary"
              @click.stop="openReport(row as Row)"
              >{{ t("详情", "詳情", "Details") }}</el-button>
          </div>
        </template
        ></el-table-column
      ></el-table
    >
    <el-pagination
      v-model:current-page="page"
      layout="total, prev, pager, next"
      :total="filtered.length"
      :page-size="10"
    />
  </section>
  <el-drawer
    append-to-body
    :model-value="detailOpen"
    destroy-on-close
    :size="detailDrawerWidth"
    :close-on-click-modal="false"
    :close-on-press-escape="false"
    @close="closeReport"
  >
    <template #header>
      <DetailDrawerHeader
        :title="active ? [active.name, active.number].filter(Boolean).join(' · ') : ''"
        :subtitle="active ? [active.orderNo, active.contractNo, active.technician].filter(Boolean).join(' · ') : ''"
        :status="active ? signs[active.signature] : ''"
        :size-mode="detailSize"
        @cycle-size="cycleDetailSize"
      >
        <el-button class="field-report-header-send" type="primary" @click="delivery()">{{
          t("发送客户", "發送客戶", "Send to customer")
        }}</el-button>
      </DetailDrawerHeader>
    </template>
    <template v-if="active">
      <el-dialog
        append-to-body
        v-model="sending"
        class="ec-dialog-lg"
        destroy-on-close
        :close-on-click-modal="!busy"
        :close-on-press-escape="!busy"
        :show-close="!busy"
        :title="
          active.number + ' · ' + t('发送客户', '發送客戶', 'Send to customer')
        "
      >
        <el-form class="field-report-send-form" label-position="top" :disabled="busy">
          <el-form-item required :label="t('发送渠道', '發送渠道', 'Channel')">
            <el-select style="width: 100%" v-model="channel">
              <el-option label="Email" value="EMAIL" />
              <el-option label="WhatsApp" value="WHATSAPP" />
            </el-select>
          </el-form-item>
          <el-form-item required :label="t('收件人', '收件人', 'Recipient')">
            <el-input
              v-model="recipient"
              maxlength="254"
              :placeholder="t('输入邮箱或 WhatsApp 联系方式', '輸入電郵或 WhatsApp 聯絡方式', 'Email or WhatsApp contact')"
            />
          </el-form-item>
          <el-form-item :label="t('备注', '備註', 'Note')">
            <el-input
              v-model="remark"
              maxlength="500"
              :placeholder="t('备注', '備註', 'Note')"
            />
          </el-form-item>
          <el-button :disabled="!recipient.trim()" @click="draft">
            {{ t("打开草稿", "開啟草稿", "Open draft") }}
          </el-button>
        </el-form>
        <h3>{{ t("发送日志", "發送日誌", "Delivery log") }}</h3>
        <el-table :data="logs" class="field-report-table"
          ><el-table-column
            prop="id"
            :label="t('编号', '編號', 'ID')"
            width="140"
          /><el-table-column
            :label="t('报告号', '報告號', 'Report')"
            min-width="175"
            ><template #default>{{ active.number }}</template></el-table-column
          ><el-table-column
            prop="customer"
            :label="t('客户', '客戶', 'Customer')"
            min-width="200"
          /><el-table-column
            :label="t('渠道', '渠道', 'Channel')"
            width="120"
            ><template #default="{ row }">{{
              row.channel === "EMAIL" ? "Email" : "WhatsApp"
            }}</template></el-table-column
          ><el-table-column
            prop="recipient"
            :label="t('收件人')"
            min-width="200"
          /><el-table-column
            prop="operatorName"
            :label="t('操作人')"
            min-width="140"
          /><el-table-column
            prop="sentAt"
            :label="t('时间', '時間', 'Time')"
            width="150"
          /><el-table-column
            prop="remark"
            :label="t('备注', '備註', 'Note')"
            min-width="220"
          />
        </el-table>
        <template #footer>
          <el-button :disabled="busy" @click="sending = false">
            {{ t("取消", "取消", "Cancel") }}
          </el-button>
          <el-button
            type="primary"
            :loading="busy"
            :disabled="!recipient.trim()"
            @click="delivery(true)"
          >
            {{
              t("确认已发送并登记", "確認已發送並登記", "Record sent message")
            }}
          </el-button>
        </template>
      </el-dialog>
      <el-tabs v-model="pane">
        <el-tab-pane
          v-for="n in ['body', 'print']"
          :name="n"
          :label="
            n === 'body'
              ? t('报告正文', '報告正文', 'Report')
              : t('A4 打印预览', 'A4 列印預覽', 'A4 print preview')
          "
          ><template v-if="pane === n"
            ><el-button v-if="preview" @click="print">{{
              t("打印", "列印", "Print")
            }}</el-button>
            <div v-if="preview" class="ec-print-stage">
              <article v-if="active.kind === 'SR'" class="ec-print-document ec-sr-document">
                <header class="ec-sr-company-header">
                  <img :src="logo" alt="EC InfoTech" />
                  <div class="ec-sr-company-copy">
                    <strong>ECI Technology Holdings Limited</strong>
                    <p>Flat D, 3/F, Block 2, Camelpaint Building, No. 62 Hoi Yuen Road, Kwun Tong, Kowloon, Hong Kong</p>
                    <p>香港九龍觀塘開源道62號駱駝漆大廈2期3樓D室</p>
                    <p>Tel: (852) 2876 2990 &nbsp; Fax: (852) 3101 0616</p>
                    <p>Email: cs@ecinfohk.com &nbsp; Website: www.ecinfohk.com</p>
                  </div>
                </header>
                <div class="ec-sr-companies">
                  <span><i class="ec-sr-check is-checked"></i> EC InfoTech Limited</span>
                  <span><i class="ec-sr-check"></i> EC Security Limited</span>
                  <span><i class="ec-sr-check"></i> Able Fame Engineering Limited</span>
                </div>
                <div class="ec-sr-title-row">
                  <h1>Service Report 服務報告</h1>
                  <strong>No. 編號: {{ contentValue("paperNo") === "—" ? active.number : contentValue("paperNo") }}</strong>
                </div>
                <table class="ec-sr-info">
                  <tbody>
                    <tr><th>Customer 客戶</th><td colspan="5">{{ active.name || "—" }}</td></tr>
                    <tr><th>Account No. 帳戶編號</th><td colspan="2">{{ customerAccountNumber() }}</td><th>Contract / Ref. No. 合約 / 參照編號</th><td colspan="2">{{ active.contractNo || contentValue("contractNo") }}</td></tr>
                    <tr><th>Contact Person 聯絡人</th><td colspan="2">{{ active.contact || "—" }}</td><th>Contact Phone No. 聯絡電話號碼</th><td colspan="2">{{ active.phone || "—" }}</td></tr>
                    <tr><th>Address 地址</th><td colspan="5">{{ active.address || "—" }}</td></tr>
                    <tr><th>Call Received Date 接報日期</th><td colspan="2">{{ contentValue("callReceivedDate", "callReceivedAt") }}</td><th>Call Received By 接報人</th><td colspan="2">{{ contentValue("callReceivedBy") }}</td></tr>
                  </tbody>
                </table>
                <h2 class="ec-sr-section-title">Service Details 服務詳情</h2>
                <table class="ec-sr-details">
                  <tbody>
                    <tr>
                      <th>System 系統</th>
                      <td colspan="5">
                        <div class="ec-sr-choice-grid">
                          <span v-for="choice in systemChoices" :key="choice.label"><i class="ec-sr-check" :class="{ 'is-checked': choiceSelected(active.body.systemTypes, choice.values) }"></i>{{ choice.label }}</span>
                        </div>
                        <p v-if="contentValue('otherSystem') !== '—'">Other system: {{ contentValue('otherSystem') }}</p>
                      </td>
                    </tr>
                    <tr>
                      <th>Objective 目的</th>
                      <td colspan="5">
                        <div class="ec-sr-choice-grid">
                          <span v-for="choice in purposeChoices" :key="choice.label"><i class="ec-sr-check" :class="{ 'is-checked': choiceSelected(active.body.workPurposes, choice.values) }"></i>{{ choice.label }}<template v-if="choice.values.includes('Charges')"> HK$ {{ contentValue('chargeAmount') }}</template></span>
                        </div>
                        <p v-if="contentValue('otherPurpose') !== '—'">Other objective: {{ contentValue('otherPurpose') }}</p>
                      </td>
                    </tr>
                    <tr><th>Arrival Date / Time 到達日期 / 時間</th><td colspan="2">{{ contentValue("arrivalDateTime", "arrivalAt") }}</td><th>Completion Date / Time 完成日期 / 時間</th><td colspan="2">{{ completionDateTime() }}</td></tr>
                  </tbody>
                </table>
                <table class="ec-sr-task-table">
                  <thead><tr><th>Task Completed 已完成的工作</th><th>需跟進事項</th></tr></thead>
                  <tbody><tr><td>{{ completedWork() }}</td><td>{{ contentValue("followUpNote") }}</td></tr></tbody>
                </table>
                <table class="ec-sr-feedback">
                  <tbody>
                    <tr>
                      <td><i class="ec-sr-check" :class="{ 'is-checked': active.missingSignature }"></i> 客戶負責人未能簽署</td>
                      <td>
                        <strong>客戶為本公司該次的服務是否滿意</strong>
                        <div class="ec-sr-choice-grid ec-sr-ratings">
                          <span v-for="rating in ['非常满意', '满意', '尚可', '有待改善', '其他']" :key="rating"><i class="ec-sr-check" :class="{ 'is-checked': satisfactionSelected(active.body.satisfaction, rating) }"></i>{{ rating }}</span>
                        </div>
                      </td>
                    </tr>
                  </tbody>
                </table>
                <p class="ec-sr-confirm">We confirm the completion of the above service 我們確認以上服務已經完成</p>
                <div class="ec-print-signature-grid ec-sr-signatures">
                  <section class="ec-print-signature">
                    <strong>Technician's Signature 技術員簽署</strong>
                    <div class="ec-sr-signature-line"></div>
                    <p>Name: {{ active.technician || "—" }}</p>
                    <p>Date: {{ contentValue("day") }}</p>
                  </section>
                  <section class="ec-print-signature">
                    <strong>Customer's Signature 客戶簽署 / Company Chop &amp; Authorized Signature</strong>
                    <img v-if="signatureFile" class="ec-sr-signature-image" :src="'/api/v1/files/' + signatureFile.id" :alt="signatureFile.name" />
                    <div v-else class="ec-sr-signature-line"></div>
                    <p>Name: {{ contentValue("signerName") }}</p>
                    <p>Date: {{ contentValue("day") }}</p>
                    <div class="ec-print-stamp-slot">Company chop</div>
                  </section>
                </div>
                <p class="ec-sr-copy-legend">White: Company Copy 白色：公司正本 &nbsp; Blue: Accounts Copy 藍色：會計部副本 &nbsp; Red: Customer Copy 紅色：客戶副本</p>
                <div class="ec-print-badge-strip">Company certifications and authorised partner badges</div>
                <section v-if="photoFiles.length" class="ec-print-page-break ec-sr-photo-page">
                  <h2>现场照片與附件 · {{ active.number }}</h2>
                  <div class="ec-print-photo-grid">
                    <figure v-for="file in photoFiles" :key="file.id"><img :src="'/api/v1/files/' + file.id" :alt="file.name" /><figcaption>{{ file.name }}</figcaption></figure>
                  </div>
                </section>
              </article>
              <article v-else class="ec-print-document ec-cp-document">
                <header class="ec-cp-company-header">
                  <img :src="logo" alt="EC InfoTech" />
                  <div><h1>EC Infotech Limited</h1><p>Tel: 2876 2990</p><p>Fax: 3101 0616</p></div>
                  <h2>Job Completion</h2>
                </header>
                <section class="ec-print-box ec-cp-shipto">
                  <strong class="ec-print-box-title">Ship to:</strong>
                  <div class="ec-print-box-body"><strong>{{ active.name || "—" }}</strong><p>{{ active.address || "—" }}</p><p>Attn.: {{ active.contact || "—" }}</p></div>
                </section>
                <table class="ec-cp-meta-three">
                  <tbody><tr><th>Our Customer ID</th><th>Our Internal Ref.</th><th>Payment Terms</th></tr><tr><td>{{ customerAccountNumber() }}</td><td>{{ active.contractNo || active.orderNo || "—" }}</td><td>{{ contentValue("paymentTerms") }}</td></tr></tbody>
                </table>
                <table class="ec-cp-meta-four">
                  <tbody><tr><th>Sales Rep ID</th><th>Shipping Method</th><th>Ship Date</th><th>Due Date</th></tr><tr><td>{{ contentValue("salesRepId") }}</td><td>{{ contentValue("shippingMethod") }}</td><td>{{ contentValue("shipDate") }}</td><td>{{ contentValue("dueDate") }}</td></tr></tbody>
                </table>
                <table class="ec-cp-lines">
                  <thead><tr><th>Order Qty</th><th>Item</th><th>Description</th><th>This Shipment</th></tr></thead>
                  <tbody><tr><td>{{ contentValue("orderQty") }}</td><td>{{ contentValue("item", "poNo") === "—" ? (active.orderNo || active.number) : contentValue("item", "poNo") }}</td><td>{{ completionDescription() }}</td><td>{{ contentValue("thisShipment") }}</td></tr></tbody>
                </table>
                <section class="ec-cp-confirmation">
                  <em>Client Confirmation with company chop</em>
                  <div class="ec-cp-signature-row">
                    <div v-if="signatureFile" class="ec-cp-signed-line"><img :src="'/api/v1/files/' + signatureFile.id" :alt="signatureFile.name" /></div>
                    <div v-else class="ec-cp-signed-line"></div>
                    <div class="ec-print-stamp-slot">Company chop</div>
                  </div>
                  <strong>Completion Date: {{ completionDateTime() }}</strong>
                </section>
                <div class="ec-print-badge-strip">Company certifications and authorised partner badges</div>
                <footer class="ec-cp-footer">
                  <span>Unit D, 3/F, Blk 2 Camel Paint Blg<br />62 Hoi Yuen Rd, Kwun Tong<br />Kowloon, Hong Kong</span>
                  <span>Tel: 2876 2990<br />Web site: www.ecinfohk.com</span>
                  <span>Fax: 3101 0616<br />Email: cs@ecinfohk.com</span>
                </footer>
                <section v-if="photoFiles.length" class="ec-print-page-break ec-sr-photo-page">
                  <h2>现场照片與附件 · {{ active.number }}</h2>
                  <div class="ec-print-photo-grid"><figure v-for="file in photoFiles" :key="file.id"><img :src="'/api/v1/files/' + file.id" :alt="file.name" /><figcaption>{{ file.name }}</figcaption></figure></div>
                </section>
              </article>
            </div>
            <div v-else class="report-sheet">
              <p>
                {{ active.contact }} · {{ active.phone }} ·
                {{ active.region }} · {{ active.address }}
              </p>
              <p>{{ orderTypeLabel(active.orderType) }} · {{ label(active.orderStatus, simple) }}</p>
              <p>{{ active.submittedAt?.slice(0, 16).replace("T", " ") }} {{ active.reason }}</p>
              <dl>
                <template v-for="(n, k) in fields"><dt>{{ n }}</dt><dd>{{ Array.isArray(active.body[k]) ? active.body[k].join(" / ") : active.body[k] || "—" }}</dd></template>
              </dl>
              <template v-if="active.kind !== 'SR' && dispatch">
                <h3>{{ t("成交维修清单", "成交維修清單", "Agreed repairs") }}</h3>
                <JobSummary :id="active.orderId" section="materials" :simple="simple" />
                <h3>{{ t("车资", "車資", "Travel") }}</h3>
                <JobSummary :id="active.orderId" section="travel" :simple="simple" />
              </template>
              <p v-if="active.paymentAmount">{{ t("现场收款", "現場收款", "Payment") }} · HK$ {{ active.paymentAmount }} · {{ active.paymentMethod }} {{ active.paymentNote }}</p>
              <div v-if="active.quoteItems"><b>{{ t("报价明细", "報價明細", "Quote items") }}</b><p v-for="item in JSON.parse(active.quoteItems)">{{ item.name }} {{ item.model }} · {{ item.location }}</p></div>
            </div></template
          ></el-tab-pane
        >
        <el-tab-pane
          name="photos"
          :label="t('现场照片与签名', '現場照片與簽名', 'Photos & signature')"
        >
          <ReportFiles
            v-if="pane === 'photos'"
            :files="active.files"
            :cp="active.kind !== 'SR'"
            @saved="saved"
          />
          <el-button
            v-if="write && active.missingSignature"
            type="primary"
            @click="supplementing = true"
          >
            {{ t("補簽 / 補傳正本", "補簽 / 補傳正本", "Upload signed original") }}
          </el-button>
          <el-dialog
            v-model="supplementing"
            class="ec-dialog-md"
            append-to-body
            destroy-on-close
            :title="active.number + ' · ' + t('補簽', '補簽', 'Supplement signature')"
            :close-on-click-modal="false"
            :close-on-press-escape="false"
            :show-close="false"
          >
            <p class="field-report-supplement-note">
              {{ t("請上傳已簽署正本。", "請上傳已簽署正本。", "Upload the signed original.") }}
            </p>
            <el-form class="field-report-supplement-form" label-position="top">
              <el-form-item
                required
                :label="t('已簽署正本附件', '已簽署正本附件', 'Signed original attachment')"
              >
                <ReportFiles
                  :files="[]"
                  :cp="active.kind !== 'SR'"
                  :supplement="active.id"
                  @saved="supplementSaved"
                />
              </el-form-item>
            </el-form>
            <template #footer>
              <el-button @click="supplementing = false">
                {{ t("取消", "取消", "Cancel") }}
              </el-button>
            </template>
          </el-dialog>
        </el-tab-pane>
        <el-tab-pane
          name="links"
          :label="t('关联工单与流转', '關聯工單與流轉', 'Order & timeline')"
        >
          <el-button
            v-if="dispatch"
            link
            type="primary"
            @click="openEntity('dispatch', active.orderId)"
            >{{ active.orderNo }}</el-button
          >
          <p v-else>
            {{ active.orderNo }} · {{ active.technician }} ·
            {{ active.submittedAt }}
          </p>
          <JobSummary
            v-if="dispatch && pane === 'links'"
            :id="active.orderId"
            :simple="simple"
            section="history"
          /> </el-tab-pane
      ></el-tabs> </template
  >
  </el-drawer>
</template>
<style>
.field-report-table .el-table__header .cell {
  white-space: nowrap;
}
.field-report-table .el-table__body-wrapper .el-scrollbar__wrap {
  scroll-behavior: smooth;
}
.work-list .work-tools .el-button {
  height: 32px;
  min-height: 32px;
  padding-block: 0;
}
.work-list .ec-table-actions {
  display: inline-flex;
  align-items: center;
  flex-wrap: nowrap;
  gap: 10px;
  white-space: nowrap;
}
.work-list .ec-act-primary {
  font-weight: 600;
}
.work-list .ec-act-muted {
  color: var(--ec-muted) !important;
}
.field-reports-tools {
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  overflow-x: visible;
  scrollbar-width: thin;
}
.field-report-filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  flex: 0 1 100%;
  width: 100%;
  min-width: 0;
  gap: 8px;
}
.field-report-filters .el-select,
.field-report-filters .el-input,
.field-report-filters .el-date-editor {
  flex: none;
  max-width: 100%;
}
.field-report-filters .field-report-search {
  width: 220px !important;
}
.field-report-header-send {
  margin-right: 12px;
}
.field-report-filters .field-report-area {
  width: 135px !important;
}
.field-report-filters .field-report-status {
  width: 145px !important;
}
.field-report-filters .field-report-purpose {
  width: 150px !important;
}
.field-report-filters .field-report-kind {
  width: 135px !important;
}
.field-report-filters .field-report-sign {
  width: 135px !important;
}
.field-report-filters .field-report-dates {
  width: 220px !important;
}
.field-report-shortcuts,
.field-report-actions {
  display: inline-flex;
  align-items: center;
  flex: none;
  gap: 6px;
}
.field-report-actions {
  margin-left: auto;
}
.field-report-supplement-note {
  margin-top: 0;
  color: var(--ec-muted);
}
.field-report-send-form {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  align-items: end;
  gap: 0 12px;
}
.field-report-send-form .el-form-item {
  min-width: 0;
}
.field-report-send-form > .el-button {
  justify-self: start;
  margin-bottom: 18px;
}
.field-report-supplement-form .el-form-item {
  margin-bottom: 0;
}
.report-sheet {
  display: block;
  line-height: 1.5;
  padding: 22px 0;
  overflow-wrap: anywhere;
}
.report-sheet dl {
  display: grid;
  grid-template-columns: 120px 1fr;
}
.report-sheet :is(dt, dd) {
  margin: 0;
  padding: 10px 0;
  border-top: 1px solid #88999940;
  white-space: pre-line;
}
.ec-sr-document,
.ec-cp-document {
  font-size: 7.4pt;
}
.ec-sr-company-header {
  display: grid;
  grid-template-columns: 27mm minmax(0, 1fr);
  gap: 3mm;
  align-items: center;
  padding-bottom: 2mm;
  border-bottom: 0.35mm solid #333;
}
.ec-sr-company-header img {
  display: block;
  width: 26mm;
  height: 21mm;
  object-fit: contain;
}
.ec-sr-company-copy strong {
  display: block;
  margin-bottom: 1mm;
  font-size: 13pt;
}
.ec-sr-company-copy p {
  margin-top: 0.5mm;
  font-size: 6.6pt;
}
.ec-sr-companies {
  display: flex;
  justify-content: space-between;
  gap: 2mm;
  margin: 2mm 0;
  font-size: 7pt;
}
.ec-sr-companies span,
.ec-sr-choice-grid span {
  display: inline-flex;
  align-items: center;
  gap: 1mm;
}
.ec-sr-title-row {
  display: flex;
  align-items: end;
  justify-content: space-between;
  gap: 3mm;
  margin: 2mm 0;
  padding: 1.5mm 2mm;
  background: #dedede;
}
.ec-sr-title-row h1 {
  font-size: 14pt;
}
.ec-sr-title-row strong {
  font-size: 9pt;
}
.ec-sr-info,
.ec-sr-details,
.ec-sr-task-table,
.ec-sr-feedback {
  margin-top: 1.5mm;
}
.ec-sr-info th,
.ec-sr-details th,
.ec-sr-task-table th {
  background: #d1d1d1 !important;
  font-size: 6.5pt;
}
.ec-sr-info td,
.ec-sr-info th,
.ec-sr-details td,
.ec-sr-details th,
.ec-sr-task-table td,
.ec-sr-task-table th,
.ec-sr-feedback td {
  padding: 1.1mm 1.3mm;
}
.ec-sr-info th {
  width: 25mm;
}
.ec-sr-info th:nth-of-type(2) {
  width: 31mm;
}
.ec-sr-section-title {
  margin: 2mm 0 1mm !important;
  padding: 1.2mm 2mm;
  background: #d1d1d1;
  font-size: 9pt;
}
.ec-sr-choice-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 1.4mm 3mm;
}
.ec-sr-choice-grid span {
  white-space: nowrap;
}
.ec-sr-check {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 3.2mm;
  height: 3.2mm;
  border: 0.25mm solid #333;
  color: #111;
  font-style: normal;
  font-size: 7pt;
  line-height: 1;
}
.ec-sr-check.is-checked::after {
  content: "✓";
}
.ec-sr-details p {
  margin-top: 1mm !important;
}
.ec-sr-task-table th {
  width: 50%;
  text-align: center;
}
.ec-sr-task-table tbody td {
  height: 25mm;
  white-space: pre-line;
}
.ec-sr-feedback {
  margin-top: 2mm;
}
.ec-sr-feedback td:first-child {
  width: 39%;
  vertical-align: middle;
}
.ec-sr-ratings {
  margin-top: 1.3mm;
  gap: 1.3mm 2mm;
}
.ec-sr-confirm {
  margin-top: 2mm !important;
  text-align: center;
  font-weight: 700;
}
.ec-sr-signatures {
  gap: 5mm;
  margin-top: 3mm;
}
.ec-sr-signatures .ec-print-signature {
  min-height: 30mm;
  padding-top: 1mm;
}
.ec-sr-signatures .ec-print-signature strong {
  min-height: 5mm;
  margin-bottom: 1mm;
  font-size: 7.1pt;
}
.ec-sr-signature-line {
  width: 80%;
  height: 9mm;
  border-bottom: 0.25mm solid #444;
}
.ec-sr-signature-image {
  display: block;
  width: auto;
  max-width: 72mm;
  height: 12mm;
  object-fit: contain;
  object-position: left bottom;
}
.ec-sr-signatures p {
  margin-top: 1mm !important;
}
.ec-sr-signatures .ec-print-stamp-slot {
  width: 18mm;
  height: 15mm;
  margin-top: 0;
}
.ec-sr-copy-legend {
  margin-top: 2mm !important;
  padding-top: 1mm;
  border-top: 0.25mm solid #666;
  font-size: 6.5pt;
  text-align: center;
}
.ec-sr-photo-page h2 {
  padding-bottom: 2mm;
  border-bottom: 0.25mm solid #666;
  font-size: 14pt;
}
.ec-sr-photo-page figure {
  margin: 0;
  break-inside: avoid;
}
.ec-sr-photo-page figcaption {
  margin-top: 1mm;
  font-size: 7pt;
  overflow-wrap: anywhere;
}
.ec-sr-document > .ec-print-badge-strip,
.ec-cp-document > .ec-print-badge-strip {
  min-height: 8mm;
  margin-top: 2mm;
  font-size: 6pt;
}
.ec-cp-company-header {
  display: grid;
  grid-template-columns: 29mm minmax(0, 1fr) 48mm;
  align-items: center;
  gap: 3mm;
  margin-bottom: 4mm;
  padding-bottom: 3mm;
  border-bottom: 0.35mm solid #333;
}
.ec-cp-company-header img {
  width: 27mm;
  height: 23mm;
  object-fit: contain;
}
.ec-cp-company-header h1 {
  margin-bottom: 1mm !important;
  font-size: 14pt;
}
.ec-cp-company-header h2 {
  color: #777 !important;
  font-size: 19pt;
  text-align: right;
}
.ec-cp-company-header p {
  margin-top: 0.6mm !important;
  font-size: 8pt;
}
.ec-cp-shipto {
  margin-bottom: 3mm;
}
.ec-cp-meta-three,
.ec-cp-meta-four {
  margin-top: 2mm;
  font-size: 7pt;
}
.ec-cp-meta-three th,
.ec-cp-meta-four th {
  background: #d1d1d1 !important;
  text-align: center;
}
.ec-cp-meta-four th {
  width: 25%;
}
.ec-cp-lines {
  margin-top: 4mm;
  font-size: 8pt;
}
.ec-cp-lines th {
  background: #d1d1d1 !important;
  text-align: center;
}
.ec-cp-lines th:first-child,
.ec-cp-lines th:last-child {
  width: 19%;
}
.ec-cp-lines th:nth-child(2) {
  width: 17%;
}
.ec-cp-lines td {
  height: 112mm;
  white-space: pre-line;
}
.ec-cp-confirmation {
  width: 76mm;
  margin: 7mm 0 0 auto;
  text-align: center;
}
.ec-cp-signature-row {
  display: flex;
  align-items: end;
  gap: 2mm;
}
.ec-cp-confirmation em {
  display: block;
  margin-bottom: 3mm;
  font-size: 8pt;
}
.ec-cp-signed-line {
  flex: 1;
  min-width: 0;
  height: 16mm;
  margin-bottom: 2mm;
  border-bottom: 0.3mm solid #555;
  text-align: left;
}
.ec-cp-signature-row .ec-print-stamp-slot {
  flex: none;
  width: 17mm;
  height: 17mm;
  margin: 0 0 1mm;
  font-size: 5.5pt;
}
.ec-cp-signed-line img {
  max-width: 60mm;
  max-height: 15mm;
  object-fit: contain;
  object-position: left bottom;
}
.ec-cp-footer {
  display: grid;
  grid-template-columns: 1.35fr 0.9fr 1.1fr;
  gap: 4mm;
  margin-top: 8mm;
  padding-top: 2mm;
  border-top: 0.25mm solid #777;
  font-size: 6.7pt;
}
@media (max-width: 680px) {
  .field-report-send-form {
    grid-template-columns: minmax(0, 1fr);
  }
  .field-report-send-form > .el-button {
    margin-bottom: 8px;
  }
}
</style>
