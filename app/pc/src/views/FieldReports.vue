<script setup lang="ts">
import CsvExport from "../components/CsvExport.vue";
import { ref, computed, onMounted } from "vue";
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
    :model-value="detailOpen"
    append-to-body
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
            <div
              v-if="preview || pane === 'body'"
              class="report-sheet"
              :class="{ printing: preview }"
            >
              <img v-if="preview" :src="logo" width="180" alt="EC InfoTech" />
              <h2 v-if="preview">{{ types[active.kind] }} · {{ active.number }}</h2>
              <b v-if="preview">{{ active.name }}</b>
              <p>
                {{ active.contact }} · {{ active.phone }} ·
                {{ active.region }} · {{ active.address }}
              </p>
              <p>
                {{ orderTypeLabel(active.orderType) }} ·
                {{ label(active.orderStatus, simple) }}
              </p>
              <p v-if="preview">{{ active.contractNo }} · {{ active.orderNo }}</p>
              <p v-if="preview">
                {{ active.technician }} ·
                {{ active.submittedAt?.slice(0, 16).replace("T", " ") }} ·
                {{ signs[active.signature] }} {{ active.reason }}
              </p>
              <p v-else>
                {{ active.submittedAt?.slice(0, 16).replace("T", " ") }}
                {{ active.reason }}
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
              <template v-if="active.kind !== 'SR' && dispatch"
                ><h3>
                  {{ t("成交维修清单", "成交維修清單", "Agreed repairs") }}
                </h3>
                <JobSummary
                  :id="active.orderId"
                  section="materials"
                  :simple="simple" />
                <h3>{{ t("车资", "車資", "Travel") }}</h3>
                <JobSummary
                  :id="active.orderId"
                  section="travel"
                  :simple="simple"
              /></template>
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
              <template v-if="preview && active.files.length">
                <section class="report-attachments">
                  <h3>
                    {{ active.number }} ·
                    {{
                      t(
                        "现场照片与签名",
                        "現場照片與簽名",
                        "Photos & signature",
                      )
                    }}
                  </h3>
                  <ReportFiles :files="active.files" />
                </section>
              </template>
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
  @page {
    size: A4;
    margin: 12mm;
  }
  body:has(.report-sheet.printing) * {
    visibility: hidden;
  }
  body:has(.report-sheet.printing)
    :is(.report-sheet.printing, .report-sheet.printing *) {
    visibility: visible;
  }
  body:has(.report-sheet.printing)
    :is(
      .el-overlay,
      .el-overlay-dialog,
      .el-drawer,
      .el-drawer__body,
      .el-dialog,
      .el-dialog__body,
      .el-tabs__content
    ) {
    position: static !important;
    overflow: visible !important;
    height: auto !important;
    width: 100% !important;
    transform: none !important;
  }
  body:has(.report-sheet.printing) .el-tabs__header {
    display: none;
  }
  body:has(.report-sheet.printing) .el-drawer__header,
  body:has(.report-sheet.printing) .el-drawer__footer {
    display: none;
  }
  .report-sheet.printing {
    position: static !important;
    width: auto !important;
    height: auto !important;
    margin: 0;
    padding: 0;
    overflow: visible !important;
    box-shadow: none;
    break-inside: auto;
  }
  .report-sheet.printing :deep(.evidence a),
  .report-sheet.printing h2,
  .report-sheet.printing h3 {
    break-inside: avoid;
  }
  .report-sheet.printing .report-attachments {
    margin-top: 18px;
    break-before: auto;
  }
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
