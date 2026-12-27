<script setup lang="ts">
import EntityLink from "./EntityLink.vue";
import StatusTag from "../../../shared/StatusTag.vue";
import { onMounted, ref, computed } from "vue";
import {
  ElButton,
  ElDrawer,
  ElInput,
  ElTable,
  ElTableColumn,
  ElMessage,
  ElForm,
  ElFormItem,
} from "element-plus";
import { api } from "../../../shared/api";
import { label, type Order } from "../../../shared/field";
import { simple, t } from "../language";
const props = defineProps<{ orderId: number; write: boolean }>();
const emit = defineEmits(["refresh"]);
type Document = {
  id: number;
  contentJson: string;
  missingReason: string | null;
  submittedAt: string;
  quoteItemsJson?: string;
  paidOnSite?: boolean;
  paymentMethod?: string;
  paymentAmount?: number;
  paymentNote?: string;
};
interface Summary {
  order: Order & { parentOrderId: number | null };
  stages: { id: number; name: string; status: string }[];
  serviceReports: Document[];
  completionPaper: Document | null;
  files: {
    fileId: number;
    entityType: string;
    entityId: number;
    originalName: string;
    category: string;
  }[];
  travelExpenses: {
    id: number;
    prevId: number | null;
    transportMode: string;
    amount: number;
    remark: string;
  }[];
  reworks: Order[];
}
const summary = ref<Summary>(),
  busy = ref(false),
  reason = ref(""),
  stageSummary = ref("");
const documents = computed(() =>
  summary.value
    ? [
        ...summary.value.serviceReports.map((doc) => ({
          doc,
          type: "service_reports",
        })),
        ...(summary.value.completionPaper
          ? [{ doc: summary.value.completionPaper, type: "completion_papers" }]
          : []),
      ]
    : [],
);
const modes = computed<Record<string, string>>(() => ({
  FPS: t("转数快", "轉數快") + " FPS",
  CASH: t("现金", "現金"),
  TRANSFER: t("转账", "轉帳"),
  CHEQUE: t("支票"),
  MTR: t("地铁", "地鐵"),
  TAXI: t("出租车", "計程車"),
  VAN: t("客货车", "客貨車"),
  BUS: t("巴士"),
  OTHER: t("其他"),
}));
function body(value: string) {
  const parsed = JSON.parse(value);
  if (typeof parsed === "string") return parsed;
  if (!parsed?.work) return JSON.stringify(parsed);
  return [
    [t("施工日期", "施工日期"), parsed.day],
    [t("纸单号", "紙單號"), parsed.paperNo],
    ["系統", parsed.systemTypes?.join(" / ")],
    [t("工作目的", "工作目的"), parsed.workPurposes?.join(" / ")],
    [t("工作内容", "工作內容"), parsed.work],
    [t("需跟进事项", "需跟進事項"), parsed.followUpNote],
    [t("材料使用备注", "材料使用備註"), parsed.materialUsedNote],
    [t("签署人", "簽署人"), parsed.signerName],
    [t("满意度", "滿意度"), parsed.satisfaction],
    [
      t("签交方式", "簽交方式"),
      parsed.paperMode === "PHYSICAL"
        ? t("实体正本", "實體正本")
        : t("电子", "電子"),
    ],
  ]
    .map(([k, v]) => k + " · " + (v || "—"))
    .join("\n");
}
// [F16~F18] 读取原始签交记录及关联附件
async function show(id: number) {
  busy.value = true;
  try {
    summary.value = await api<Summary>("work-orders/" + id + "/summary");
    reason.value = stageSummary.value = "";
  } catch {
    ElMessage.error(
      t("无法查看完工详情，请检查工单权限", "無法查看完工詳情，請檢查工單權限"),
    );
  } finally {
    busy.value = false;
  }
}
let last = "",
  key = "";
// [F18] 返修另开新单，刷新派工列表
async function rework() {
  if (!summary.value || busy.value) return;
  busy.value = true;
  const id = summary.value.order.id;
  const data = { reason: reason.value, stageSummary: stageSummary.value };
  const request = id + JSON.stringify(data);
  if (request !== last) {
    key = crypto.randomUUID();
    last = request;
  }
  try {
    const child = await api<number>(
      "work-orders/" + id + "/rework",
      "POST",
      data,
      key,
    );
    last = "";
    ElMessage.success(t("已创建返修工单", "已建立返修工單") + " #" + child);
    emit("refresh");
    await show(id);
  } catch {
    ElMessage.error(t("返修创建失败，请重试", "返修建立失敗，請重試"));
  } finally {
    busy.value = false;
  }
}
onMounted(() => show(props.orderId));
</script>
<template>
  <div v-if="summary" class="details">
    <strong
      ><EntityLink
        module="dispatch"
        :id="summary.order.id"
        :number="summary.order.orderNo"
      />
      · {{ summary.order.customerName }} · {{ summary.order.operatorName }} ·
      <StatusTag :status="summary.order.status">{{
        label(summary.order.status, simple)
      }}</StatusTag></strong
    >
    <p v-if="summary.order.parentOrderId">
      {{ t("原工单", "原工單") }}
      <EntityLink module="dispatch" :id="summary.order.parentOrderId" />
    </p>
    <p v-for="s in summary.stages" :key="s.id">
      {{ s.name }} ·
      <StatusTag :status="s.status">{{ label(s.status, simple) }}</StatusTag>
    </p>
    <h3>{{ t("服务单与完工纸", "服務單與完工紙") }}</h3>
    <p v-if="!documents.length">{{ t("暂无提交记录", "暫無提交記錄") }}</p>
    <section v-for="{ doc, type } in documents" :key="type + doc.id">
      <strong
        >{{
          type === "service_reports"
            ? t("服务单", "服務單")
            : t("完工纸", "完工紙")
        }}
        #{{ doc.id }}</strong
      >
      · {{ (doc.submittedAt || "").replace("T", " ").slice(0, 16) }}
      <p style="white-space: pre-line; overflow-wrap: anywhere">
        {{ body(doc.contentJson) }}
      </p>
      <p v-if="doc.paidOnSite">
        <StatusTag status="COMPLETED">{{
          t("已现场收款 · 免二次收款", "已現場收款 · 免二次收款")
        }}</StatusTag>
        HKD {{ doc.paymentAmount }} · {{ modes[doc.paymentMethod || ""] }}
        {{ doc.paymentNote }}
      </p>
      <p v-if="doc.missingReason">
        {{ t("缺签原因", "缺簽原因") }} · {{ doc.missingReason }}
      </p>
      <template v-if="doc.quoteItemsJson"
        ><b>{{ t("现场报价", "現場報價") }}</b>
        <p v-for="(item, i) in JSON.parse(doc.quoteItemsJson)" :key="i">
          {{ item.name }} · {{ item.model }} · {{ item.location }}
        </p></template
      >
      <a
        v-for="f in summary.files.filter(
          (f) => f.entityType === type && f.entityId === doc.id,
        )"
        :key="f.fileId"
        :href="'/api/v1/files/' + f.fileId"
        ><img
          v-if="f.category !== 'PAYMENT' && !/[.]pdf$/i.test(f.originalName)"
          loading="lazy"
          :src="'/api/v1/files/' + f.fileId"
          :alt="f.originalName"
        />{{
          f.category === "PAYMENT"
            ? t("收款凭证", "收款憑證")
            : f.category === "ORIGINAL"
              ? t("已签署正本", "已簽署正本")
              : f.category === "PHOTO"
                ? "照片"
                : t("签字", "簽字")
        }}
        · {{ f.originalName }}</a
      >
    </section>
    <h3>{{ t("车资与修订", "車資與修訂") }}</h3>
    <p v-if="!summary.travelExpenses.length">
      {{ t("暂无车资", "暫無車資") }}
    </p>
    <p v-for="e in summary.travelExpenses" :key="e.id">
      <span v-if="e.prevId">#{{ e.prevId }} → </span>#{{ e.id }} ·
      {{ modes[e.transportMode] }} · $ {{ e.amount.toFixed(2) }}
      {{ e.remark }}
      <a
        v-for="f in summary.files.filter(
          (f) => f.entityType === 'travel_expenses' && f.entityId === e.id,
        )"
        :key="f.fileId"
        :href="'/api/v1/files/' + f.fileId"
        >{{ t("收据", "收據") }} · {{ f.originalName }}</a
      >
    </p>
    <h3>{{ t("关联返修", "關聯返修") }}</h3>
    <p v-for="child in summary.reworks" :key="child.id">
      <EntityLink module="dispatch" :id="child.id" :number="child.orderNo" /> ·
      <StatusTag :status="child.status">{{
        label(child.status, simple)
      }}</StatusTag>
    </p>
    <el-form
      label-position="top"
      v-if="write && summary.order.status === 'COMPLETED'"
      @submit.prevent="rework"
    >
      <el-form-item :label="t('返修原因')" required
        ><el-input v-model.trim="reason" type="textarea" maxlength="500"
      /></el-form-item>
      <el-form-item :label="t('阶段说明', '階段說明')"
        ><el-input v-model="stageSummary" maxlength="500"
      /></el-form-item>
      <el-button
        type="primary"
        :loading="busy"
        :disabled="!reason"
        native-type="submit"
        >{{ t("发起返修", "發起返修") }}</el-button
      >
    </el-form>
  </div>
</template>
<style scoped>
img {
  display: block;
  max-width: 100%;
  max-height: 180px;
  margin: 8px 0;
}
.details {
  overflow-wrap: anywhere;
}
section {
  margin: 10px 0;
}
a {
  display: block;
  color: var(--ec-brand);
  line-height: 2;
}
p {
  white-space: pre-wrap;
}
</style>
