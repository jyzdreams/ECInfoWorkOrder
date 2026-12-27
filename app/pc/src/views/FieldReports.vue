<script setup lang="ts">
import CsvExport from "../components/CsvExport.vue";
import { ref, computed, onMounted } from "vue";
import {
  ElButton,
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
} from "element-plus";
import { api } from "../../../shared/api";
import { t } from "../language";
import ReportFiles from "../../../shared/ReportFiles.vue";
import JobSummary from "../../../shared/JobSummary.vue";
import Metrics from "../components/Metrics.vue";
import { simple } from "../language";
import { route, openEntity } from "../navigation";
import logo from "../../../shared/logo_ecinfo.svg";
defineProps<{ write: boolean; dispatch: boolean }>();
type Report = {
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
  pane = ref("body"),
  preview = computed(() => pane.value === "print"),
  kind = ref(""),
  sign = ref(""),
  q = ref(""),
  dates = ref<string[]>([]),
  busy = ref(false);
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
const filtered = computed(() =>
  rows.value.filter(
    (r) =>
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
  },
  {
    title: types.value.SR,
    count: rows.value.filter((r) => r.kind === "SR").length,
    code: "SR",
  },
  {
    title: types.value.WG,
    count: rows.value.filter((r) => r.kind !== "SR").length,
    code: "CP",
  },
  {
    title: t("SR 欠签名", "SR 欠簽名", "Unsigned SR"),
    count: rows.value.filter((r) => r.kind === "SR" && r.missingSignature)
      .length,
    code: "missing",
  },
]);
async function saved() {
  const id = active.value?.id;
  await load();
  active.value = rows.value.find((r) => r.kind === "SR" && r.id === id);
}
onMounted(async () => {
  await load();
  if (route().id)
    active.value = rows.value.find(
      (r) => r.id === route().id && r.kind === route().tab,
    );
});
function print() {
  window.print();
}
const page = ref(1);
</script>
<template>
  <Metrics :items="cards" v-model="metric" />
  <section class="work-list">
    <div class="work-tools">
      <el-input
        clearable
        v-model="q"
        style="width: 185px"
        :placeholder="
          t('报告 / 工单 / 合同 / 客户', '報告 / 工單 / 合同 / 客戶')
        "
      /><el-select
        clearable
        v-model="kind"
        style="width: 120px"
        :placeholder="t('全部类型', '全部類型')"
        ><el-option v-for="(v, k) in types" :value="k" :label="v" /></el-select
      ><el-select
        clearable
        v-model="sign"
        style="width: 112px"
        :placeholder="t('签署状态', '簽署狀態')"
        ><el-option v-for="(v, k) in signs" :value="k" :label="v" /></el-select
      ><el-date-picker
        type="daterange"
        value-format="YYYY-MM-DD"
        v-model="dates"
        style="max-width: 235px"
      /><el-button
        @click="
          reset();
          kind = 'SR';
          sign = 'missing';
        "
        type="danger"
        plain
        >{{ t("SR 欠签名", "SR 欠簽名") }}</el-button
      ><el-button @click="reset">{{ t("重置") }}</el-button
      ><el-button @click="load" :loading="busy">{{
        t("刷新", "重新整理")
      }}</el-button>
      <CsvExport
        name="报告"
        :rows="filtered"
        columns="报告编号=number 纸单号=body.paperNo 类型=kind 工单=orderNo 合同=contractNo 客户=name 师傅=technician 提交时间=submittedAt 签署=signature 缺签原因=reason"
      />
    </div>
    <el-table
      :data="filtered.slice((page - 1) * 10, page * 10)"
      @row-click="(r) => (active = r)"
      ><el-table-column
        :label="t('报告 / 纸单号', '報告 / 紙單號')"
        min-width="124"
        ><template #default="{ row }"
          ><b>{{ row.number }}</b
          ><br />{{ row.body.paperNo }}</template
        ></el-table-column
      ><el-table-column :label="t('类型', '類型')" width="109"
        ><template #default="{ row }">{{
          types[row.kind]
        }}</template></el-table-column
      ><el-table-column :label="t('工单 / 合同', '工單 / 合同')" min-width="181"
        ><template #default="{ row }"
          ><el-button
            link
            v-if="dispatch"
            type="primary"
            @click.stop="openEntity('dispatch', row.orderId)"
            >{{ row.orderNo }}</el-button
          ><span v-else>{{ row.orderNo }}</span
          ><br />{{ row.contractNo }}</template
        ></el-table-column
      ><el-table-column
        prop="name"
        :label="t('客户', '客戶')"
      /><el-table-column
        prop="technician"
        :label="t('师傅', '師傅')"
      /><el-table-column
        prop="submittedAt"
        :formatter="
          (_row: unknown, _col: unknown, s: string) =>
            s?.slice(0, 16).replace('T', ' ')
        "
        width="158"
        :label="t('提交时间', '提交時間')"
      /><el-table-column :label="t('签署状态', '簽署狀態')"
        ><template #default="{ row }"
          ><el-tag :type="row.reason ? 'danger' : 'success'">{{
            signs[row.signature]
          }}</el-tag>
          <div>{{ row.reason }}</div></template
        ></el-table-column
      ><el-table-column :label="t('操作')" align="right" width="110"
        ><template #default
          ><el-button link type="primary">{{
            t("查看详情", "查看詳情")
          }}</el-button></template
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
    :model-value="!!active"
    size="min(900px,100vw)"
    :title="active?.number"
    @close="
      active = undefined;
      pane = 'body';
    "
  >
    <template v-if="active">
      <el-tabs v-model="pane">
        <el-tab-pane name="body" :label="t('报告正文', '報告正文', 'Report')" />
        <el-tab-pane
          name="photos"
          :label="t('现场照片与签名', '現場照片與簽名', 'Photos & signature')"
        >
          <ReportFiles
            v-if="pane === 'photos'"
            :files="active.files"
            :supplement="
              write && active.kind === 'SR' && active.missingSignature
                ? active.id
                : undefined
            "
            @saved="saved"
          />
        </el-tab-pane>
        <el-tab-pane
          name="print"
          :label="t('A4 打印预览', 'A4 打印預覽', 'A4 print preview')"
          ><el-button type="primary" @click="print">{{
            t("打印", "列印")
          }}</el-button></el-tab-pane
        >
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
      ></el-tabs>
      <div
        v-if="preview || pane === 'body'"
        class="report-sheet"
        :class="{ printing: preview }"
      >
        <img v-if="preview" :src="logo" width="180" alt="EC InfoTech" />
        <h2>{{ types[active.kind] }} · {{ active.number }}</h2>
        <b>{{ active.name }}</b>
        <p>{{ active.contractNo }} · {{ active.orderNo }}</p>
        <p>
          {{ active.technician }} ·
          {{ active.submittedAt?.slice(0, 16).replace("T", " ") }} ·
          {{ signs[active.signature] }} {{ active.reason }}
        </p>
        <dl>
          <template v-for="(n, k) in fields"
            ><dt>{{ n }}</dt>
            <dd>
              {{
                Array.isArray(active.body[k])
                  ? active.body[k].join(" / ")
                  : active.body[k] || "—"
              }}
            </dd></template
          >
        </dl>
        <p v-if="active.paymentAmount">
          {{ t("现场收款", "現場收款", "Payment") }} · HK$
          {{ active.paymentAmount }} · {{ active.paymentMethod }}
          {{ active.paymentNote }}
        </p>
        <div v-if="active.quoteItems">
          <b>{{ t("报价明细", "報價明細", "Quote items") }}</b>
          <p v-for="item in JSON.parse(active.quoteItems)">
            {{ item.name }} {{ item.model }} ·
            {{ item.location }}
          </p>
        </div>
        <ReportFiles v-if="preview" :files="active.files" />
      </div> </template
  ></el-drawer>
</template>
<style>
.report-sheet {
  display: block;
  line-height: 1.5;
  padding: 22px 0;
  overflow-wrap: anywhere;
}
.report-sheet.printing {
  background: white;
  color: #163630;
  padding: 24px;
  margin-top: 15px;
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
@media print {
  body:has(.report-sheet.printing) * {
    visibility: hidden;
  }
  body:has(.report-sheet.printing)
    :is(.report-sheet.printing, .report-sheet.printing *) {
    visibility: visible;
  }
  body:has(.report-sheet.printing)
    :is(.el-overlay, .el-drawer, .el-drawer__body, .el-tabs__content) {
    position: static !important;
    overflow: visible !important;
    height: auto !important;
    width: 100% !important;
    transform: none !important;
  }
  body:has(.report-sheet.printing) .el-tabs {
    display: none;
  }
  .report-sheet.printing {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    margin: 0;
    box-shadow: none;
  }
}
</style>
