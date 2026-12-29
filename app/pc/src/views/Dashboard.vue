<script setup lang="ts">
import { route, openEntity, syncDrawer, type Related } from "../navigation";
import { auditNames } from "../auditNames";
import { ElTable, ElTableColumn, ElDialog } from "element-plus";
import { watch, computed, onMounted, ref, type Component } from "vue";
import { ElInput, ElButton, ElIcon, ElEmpty } from "element-plus";
import { ArrowRight, Refresh } from "@element-plus/icons-vue";
import { money } from "../types/finance";
import Metrics from "../components/Metrics.vue";
import { api } from "../../../shared/api";
import { today } from "../../../shared/field";
import type { Access } from "../types/quotation";
import type { Ledger } from "../types/finance";
import StatusTag from "../../../shared/StatusTag.vue";
import { t } from "../language";
const props = defineProps<{
  latest: InstanceType<
    typeof import("../components/Inbox.vue").default
  >["latest"];
  unread: number;
  roles: string;
  login: string;
  access: Access;
  modules: { key: string; title: string }[];
  icons: Record<string, Component>;
}>();
const emit = defineEmits<{
  read: [item: (typeof props.latest)[number]];
  navigate: [key: string, id?: number];
  inbox: [];
}>();
const positions: Record<string, string> = {
  ADMIN:
    "warehouse warehouse:low warehouse:incoming calls dispatch finance:pending",
  BOSS: "warehouse warehouse:low warehouse:incoming calls dispatch finance:pending",
  CS: "calls:today calls:urgent calls:ROUTED_DISPATCH calls:ROUTED_QUOTE calls:CLOSED_ON_SPOT calls:open",
  CR: "calls:open dispatch quotes warehouse",
  PUR: "warehouse warehouse:incoming warehouse:low",
  TENDER: "tenders tenders:submitted tenders:won",
  WAREHOUSE: "warehouse warehouse:incoming warehouse:in warehouse:out",
  FINANCE: "finance finance:pending finance:handover",
  SUPERVISOR: "dispatch:pending dispatch:create dispatch dispatch:team",
  QUOTER: "quotes quotes:following quotes:instant",
};
const position = computed(
  () => props.roles.split(",").find((r) => positions[r]) || "",
);
const management = computed(() => ["ADMIN", "BOSS"].includes(position.value));
const labels = computed<Record<string, string>>(() => ({
  "calls:today": t("今日来电", "今日來電", "Today’s calls"),
  calls: t("待分流 CALL", "待分流 CALL", "Pending calls"),
  "calls:urgent": t("紧急待办", "緊急待辦", "Urgent calls"),
  "calls:ROUTED_DISPATCH": t("已转派工", "已轉派工", "To dispatch"),
  "calls:ROUTED_QUOTE": t("已转报价", "已轉報價", "To quotes"),
  "calls:CLOSED_ON_SPOT": t("即时解决", "即時解決", "Resolved"),
  "calls:open": t("未结 CALL", "未結 CALL", "Open calls"),
  "calls:recent": t("最近来电", "最近來電", "Recent calls"),
  dispatch: t("异常关注", "異常關注", "Exceptions"),
  "dispatch:create": t("本区待认领", "本區待認領", "Unclaimed in area"),
  "dispatch:pending": t("我的待办", "我的待辦", "My tasks"),
  "dispatch:team": t("团队调度", "團隊調度", "Team schedule"),
  quotes: t("公共报价", "公共報價", "Quote pool"),
  "quotes:following": t("本人跟进", "本人跟進", "My quotes"),
  "quotes:instant": t("待后补报价", "待後補報價", "Follow-up quotes"),
  tenders: t("截标期限", "截標期限", "Bid deadlines"),
  "tenders:submitted": t("已投标", "已投標", "Submitted"),
  "tenders:won": t("已中标", "已中標", "Won"),
  warehouse: t("待核库 MR", "待核庫 MR", "Pending MR"),
  "warehouse:incoming": t("待收货 PO", "待收貨 PO", "Incoming PO"),
  "warehouse:low": t("低库存预警", "低庫存預警", "Low stock"),
  "warehouse:in": t("今日入库", "今日入庫", "Received today"),
  "warehouse:out": t("今日出库", "今日出庫", "Issued today"),
  "warehouse:flow": t("最近出入库流水", "最近出入庫流水", "Stock movements"),
  finance: t("应收余额 (HK$)", "應收餘額 (HK$)", "Outstanding (HK$)"),
  "finance:pending": t("待开票", "待開票", "Pending invoices"),
  "finance:handover": t("待交款", "待交款", "To hand over"),
  "finance:recent": t("最近收款", "最近收款", "Recent receipts"),
}));
const jobs = computed(() =>
  (positions[position.value] || "")
    .split(" ")
    .filter(
      (code) => code && props.modules.some((m) => m.key === code.split(":")[0]),
    )
    .map((code) => ({ code, title: labels.value[code] })),
);
const tables: Record<string, string> = {
  "calls": "number title status priority createdAt",
  "calls:open": "number title status priority createdAt",
  "calls:today": "number title status createdAt",
  "calls:urgent": "number title status priority createdAt",
  "calls:ROUTED_DISPATCH": "number title status priority createdAt",
  "calls:ROUTED_QUOTE": "number title status priority createdAt",
  "calls:CLOSED_ON_SPOT": "number title status priority createdAt",
  "calls:recent": "number title status phone createdAt",
  "dispatch": "number title status",
  "dispatch:pending": "number title status",
  "dispatch:create": "number title status contact createdAt",
  "dispatch:team": "number title status",
  quotes: "number category contractNo status createdAt",
  "quotes:following": "number category contractNo status createdAt",
  "quotes:instant": "number createdAt",
  tenders: "number title deadline status",
  "tenders:submitted": "number title deadline status",
  "tenders:won": "number title deadline status",
  "warehouse:flow": "number location status qty createdAt",
  "warehouse:in": "number qty",
  "warehouse:out": "number qty",
  "warehouse:incoming": "number status",
  warehouse: "number status",
  "warehouse:low": "number title",
  "finance:pending": "number customerName remaining missingDocs",
  "finance:recent": "number title amount createdAt",
  "finance:handover": "number title createdAt",
  finance: "number title",
};
const columns = computed<Record<string, string>>(() => ({
  number: t("编号", "編號", "Reference"),
  title: t("名称", "名稱", "Name"),
  contact: t("联系人", "聯絡人", "Contact"),
  phone: t("电话", "電話", "Phone"),
  description: t("说明", "說明", "Details"),
  priority: t("优先级", "優先級", "Priority"),
  createdAt: t("时间", "時間", "Time"),
  category: t("类别", "類別", "Category"),
  contractNo: t("合同号", "合同號", "Contract"),
  deadline: t("截标", "截標", "Deadline"),
  status: t("状态", "狀態", "Status"),
  location: t("库位", "庫位", "Location"),
  qty: t("数量", "數量", "Qty"),
  customerName: t("客户", "客戶", "Customer"),
  remaining: t("余额", "餘額", "Balance"),
  missingDocs: t("欠件提示", "欠件提示", "Missing documents"),
  amount: t("金额", "金額", "Amount"),
}));
const sections = computed(
  () =>
    (
      ({
        CS: ["calls:open", "calls:recent"],
        CR: ["calls:open", "quotes"],
        PUR: ["warehouse:incoming", "warehouse:flow"],
        SUPERVISOR: ["dispatch:create", "dispatch:team"],
        QUOTER: ["quotes", "quotes:following"],
        WAREHOUSE: ["warehouse:flow"],
        FINANCE: ["finance:pending", "finance:recent"],
        TENDER: ["tenders"],
      }) as Record<string, string[]>
    )[position.value] || [],
);
const values = computed<Record<string, string>>(() => ({
  NORMAL: t("普通", "普通", "Normal"),
  URGENT: t("紧急", "緊急", "Urgent"),
  VERY_URGENT: t("非常紧急", "非常緊急", "Very urgent"),
  OPEN_POOL: t("待认领", "待認領", "Unclaimed"),
  IN_PROGRESS: t("跟进中", "跟進中", "In progress"),
  CLIENT_ACCEPTED: t("客户已接受", "客戶已接受", "Accepted"),
  PENDING_BID: t("待投标", "待投標", "Pending"),
  P_INSTANT: t("即时维修", "即時維修", "Instant repair"),
  P_NORMAL: t("维修", "維修", "Repair"),
  INSPECTION: t("检修", "檢修", "Inspection"),
  MP: "M+P",
  M: "M",
  P: "P",
  RECEIVE: t("收货", "收貨", "Received"),
  ISSUE: t("领料", "領料", "Issued"),
  RETURN: t("退料", "退料", "Returned"),
  SCHEDULED: t("已排期", "已排期", "Scheduled"),
  BLOCKED_REQUEUE: t("受阻待回排", "受阻待回排", "Blocked"),
}));
function displayCell(key: string, value: unknown) {
  if (key === "missingDocs")
    return value
      ? t("欠件", "欠件", "Missing documents")
      : t("齐全", "齊全", "Complete");
  if (value == null) return "—";
  if (key === "createdAt" || key === "deadline")
    return String(value).replace("T", " ").slice(0, 16);
  if (["priority", "category", "kind", "sourceType"].includes(key))
    return values.value[String(value)] || t("其他", "其他", "Other");
  return String(value);
}
const quick = ref(""),
  contracts = ref<import("../../../shared/api").Contract[]>([]);
watch(quick, (q, _, cleanup) => {
  contracts.value = [];
  if (!q.trim()) return;
  let active = true;
  const timer = setTimeout(async () => {
    try {
      const rows = await api<typeof contracts.value>(
        "contracts/search?q=" + encodeURIComponent(q),
      );
      if (active) contracts.value = rows.slice(0, 5);
    } catch {
      if (active) contracts.value = [];
    }
  }, 220);
  cleanup(() => {
    active = false;
    clearTimeout(timer);
  });
});
type Row = {
  [key: string]: unknown;
  deadline?: string;
  mrId?: number;
  poNo?: string;
  skuCode?: string;
  availableQty?: number;
  safetyQty?: number;
  number?: string;
  createdAt?: string;
  id?: number;
  status?: string;
  invoiceNo?: string;
  planNo?: string;
  orderNo?: string;
  quoteNo?: string;
  callNo?: string;
  tenderNo?: string;
  mrNo?: string;
  title?: string;
  contractNo?: string;
  customerNameSnap?: string;
};
type EventRow = Row & {
  eventId: number;
  actor: string;
  code: string;
  label: string;
  action: string;
  entity?: string;
};
type DetailBlock = {
  key: string;
  title: string;
  entries?: [string, unknown][];
  rows?: Row[];
};
const listCode = ref(""),
  listVisible = ref(false),
  detailCode = ref(""),
  detailVisible = ref(false),
  detailBusy = ref(false),
  detailNote = ref(""),
  detailRow = ref<Row>(),
  detailData = ref<unknown>();
const listRows = computed(() => results.value[listCode.value] || []);
const listTitle = computed(
  () => labels.value[listCode.value] || labels.value[listCode.value.split(":")[0]] || t("业务记录", "業務記錄", "Business records"),
);
const detailTitle = computed(
  () => labels.value[detailCode.value] || labels.value[detailCode.value.split(":")[0]] || t("单据详情", "單據詳情", "Record detail"),
);
const listColumns = computed(() => {
  const first = listRows.value[0];
  const configured = tables[listCode.value] || "number title status createdAt";
  return configured
    .split(" ")
    .filter((key) => !first || first[key] !== undefined);
});
function openList(code: string) {
  listCode.value = code;
  listVisible.value = true;
}
function fullPage(code: string, row?: Row) {
  if (code === "dispatch:create") {
    openEntity("calls", row?.id);
    return;
  }
  if (["warehouse:in", "warehouse:out", "warehouse:flow"].includes(code)) {
    openEntity("warehouse", undefined, "flow");
    return;
  }
  if (["finance:recent", "finance:handover"].includes(code)) {
    openEntity("finance", row?.id, "payments");
    return;
  }
  if (code === "finance:pending") {
    openEntity("finance", undefined, "pending");
    return;
  }
  if (code === "quotes:instant") {
    openEntity("quotes", row?.id, "instant");
    return;
  }
  if (code === "warehouse:low") {
    openEntity("warehouse", undefined, "low:" + String(row?.number || ""));
    return;
  }
  if (code === "warehouse:incoming") {
    openEntity("warehouse", row?.id, "po");
    return;
  }
  const [module, kind] = code.split(":");
  const tabs: Record<string, string> = {
    finance: "due",
    maintenance: "EXPIRED_INCOMPLETE",
    calls: "PENDING_ROUTE",
    "calls:urgent": "PENDING_ROUTE",
    "calls:ROUTED_DISPATCH": "ROUTED_DISPATCH",
    "calls:ROUTED_QUOTE": "ROUTED_QUOTE",
    "calls:CLOSED_ON_SPOT": "CLOSED_ON_SPOT",
    quotes: "OPEN_POOL",
    tenders: "PENDING_BID",
    "tenders:submitted": "SUBMITTED",
    "tenders:won": "WON",
    warehouse: "PENDING_CHECK",
    dispatch: "BLOCKED_REQUEUE",
  };
  openEntity(module, row?.id, tabs[code] || tabs[module] || kind);
}
function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}
function detailCodeForEntity(entity: string) {
  const map: Record<string, string> = {
    calls: "calls:open",
    dispatch: "dispatch:team",
    work_orders: "dispatch:team",
    quotations: "quotes",
    quotes: "quotes",
    tenders: "tenders",
    warehouse: "warehouse",
    material_requests: "warehouse",
    invoices: "finance",
    finance: "finance",
    payments: "finance:recent",
    maintenance: "maintenance",
  };
  return map[entity] || "";
}
async function fetchDetail(code: string, row: Row): Promise<unknown | undefined> {
  const id = Number(row.id);
  if (code === "dispatch:create" || code.startsWith("calls:"))
    return id > 0 ? api(`calls/${id}`) : undefined;
  if (code.startsWith("dispatch:" ) || code === "dispatch")
    return id > 0 ? api(`work-orders/${id}/summary`) : undefined;
  if (code.startsWith("quotes:") && code !== "quotes:instant")
    return id > 0 ? api(`quotations/${id}`) : undefined;
  if (code === "quotes") return id > 0 ? api(`quotations/${id}`) : undefined;
  if (code.startsWith("tenders"))
    return id > 0 ? api(`tenders/${id}`) : undefined;
  if (code === "maintenance")
    return id > 0 ? api(`maintenance-plans/${id}`) : undefined;
  if (code === "warehouse" || code === "warehouse:incoming")
    return id > 0 ? api(`mrs/${id}`) : undefined;
  if (code === "warehouse:low" && row.number) {
    const stock = await api<Record<string, unknown>[]>("stock");
    return stock.find(
      (item) => String(item.skuCode ?? item.sku_code ?? "") === row.number,
    );
  }
  if (code.startsWith("finance") && code !== "finance:pending") {
    const ledger = await api<Ledger>("finance/ledger");
    const entries =
      code === "finance:recent" || code === "finance:handover"
        ? ledger.payments
        : ledger.invoices;
    return entries.find((entry) => entry.original.id === id);
  }
  return undefined;
}
async function openDetail(code: string, row: Row) {
  detailCode.value = code;
  detailRow.value = row;
  detailData.value = undefined;
  detailNote.value = "";
  detailVisible.value = true;
  detailBusy.value = true;
  try {
    const found = await fetchDetail(code, row);
    if (found === undefined) {
      detailData.value = row;
      detailNote.value = t(
        "暂无单笔详情接口，显示首页已读取摘要。",
        "暫無單筆詳情介面，顯示首頁已讀取摘要。",
        "Showing the available dashboard summary.",
      );
    } else detailData.value = found;
  } catch {
    detailData.value = row;
    detailNote.value = t(
      "详情暂不可读取，显示首页已读取摘要。",
      "詳情暫不可讀取，顯示首頁已讀取摘要。",
      "Detail is unavailable; showing the dashboard summary.",
    );
  } finally {
    detailBusy.value = false;
  }
}
function notificationCode(row: Row) {
  const module = String(row.targetModule || "");
  return detailCodeForEntity(module) || detailCodeForEntity(module.toLowerCase());
}
function readNotification(item: Row) {
  emit("read", item as (typeof props.latest)[number]);
  const code = notificationCode(item);
  openDetail(code || "calls:open", {
    id: Number(item.targetId) || undefined,
    number: String(item.body || ""),
    title: String(item.title || ""),
    status: "",
  });
}
function fieldLabel(key: string) {
  const known = columns.value[key];
  if (known) return known;
  const names: Record<string, string> = {
    actor: t("操作人", "操作人", "Operator"),
    action: t("操作", "操作", "Action"),
    order: t("工单", "工單", "Work order"),
    mr: t("材料申请", "材料申請", "Material request"),
    original: t("原始记录", "原始記錄", "Record"),
    totals: t("金额汇总", "金額匯總", "Totals"),
    stages: t("阶段", "階段", "Stages"),
    serviceReports: t("服务报告", "服務報告", "Service reports"),
    completionPaper: t("完工纸", "完工紙", "Completion paper"),
    travelExpenses: t("车资", "車資", "Travel expenses"),
    files: t("附件", "附件", "Attachments"),
    materials: t("材料", "材料", "Materials"),
    reworks: t("返修记录", "返修記錄", "Rework"),
    history: t("历史记录", "歷史記錄", "History"),
    header: t("关联客户与合同", "關聯客戶與合同", "Linked client and contract"),
    qty: t("数量", "數量", "Quantity"),
    skuCode: t("物料编号", "物料編號", "SKU"),
    expectedDate: t("预计到货", "預計到貨", "Expected arrival"),
    supplierName: t("供应商", "供應商", "Supplier"),
    sourceDate: t("来源日期", "來源日期", "Source date"),
    dueDate: t("到期日", "到期日", "Due date"),
    deadlineAt: t("截标时间", "截標時間", "Deadline"),
    customerNameSnap: t("客户", "客戶", "Customer"),
    contractId: t("合同 ID", "合同 ID", "Contract ID"),
    regionCode: t("区域", "區域", "Region"),
    remark: t("备注", "備註", "Remark"),
  };
  return names[key] || key.replace(/([A-Z])/g, " $1").replaceAll("_", " ");
}
function isStatusField(key: string) {
  return key.toLowerCase().includes("status") || key === "state";
}
function formatDetailValue(key: string, value: unknown) {
  if (value == null || value === "") return "—";
  if (typeof value === "boolean")
    return value ? t("是", "是", "Yes") : t("否", "否", "No");
  if (typeof value !== "string" && typeof value !== "number") return "—";
  const code = String(value);
  if (["createdAt", "updatedAt", "receivedAt", "deadlineAt", "deadline", "dueDate", "expectedDate", "sourceDate"].includes(key))
    return code.replace("T", " ").slice(0, 16);
  if (["priority", "kind", "sourceType", "paymentMethod", "channel", "category", "tenderCategory", "frequency", "handoverStatus"].includes(key))
    return values.value[code] || t("其他", "其他", "Other");
  return code;
}
function detailEntries(record: Record<string, unknown>) {
  return Object.entries(record).filter(
    ([, value]) => value == null || ["string", "number", "boolean"].includes(typeof value),
  ) as [string, unknown][];
}
const detailBlocks = computed<DetailBlock[]>(() => {
  const root = detailData.value;
  if (!isRecord(root)) return [];
  const blocks: DetailBlock[] = [];
  const top = detailEntries(root);
  if (top.length) blocks.push({ key: "basic", title: t("基本资料", "基本資料", "Details"), entries: top });
  for (const [key, value] of Object.entries(root)) {
    if (isRecord(value)) {
      const entries = detailEntries(value);
      if (entries.length) blocks.push({ key, title: fieldLabel(key), entries });
    } else if (Array.isArray(value) && value.length) {
      const rows = value.map((item) =>
        isRecord(item) ? (item as Row) : ({ value: item } as Row),
      );
      blocks.push({ key, title: fieldLabel(key), rows });
    }
  }
  return blocks;
});
function detailListColumns(rows: Row[]) {
  const first = rows[0];
  return first
    ? Object.keys(first).filter((key) => key !== "id").slice(0, 5)
    : [];
}
const activity = ref<EventRow[]>([]),
  counts = ref<Record<string, number>>({});
const due = ref("—");
const results = ref<Record<string, Row[] | null>>({}),
  busy = ref(false);
async function load() {
  busy.value = true;
  try {
    const data = await api<{
      counts: Record<string, number>;
      tasks: Record<string, Row[]>;
      activity: EventRow[];
      outstanding?: string;
    }>("dashboard");
    counts.value = data.counts;
    activity.value = data.activity;
    results.value = data.tasks;
    due.value = data.outstanding == null ? "—" : money(data.outstanding);
  } catch {
    activity.value = [];
    counts.value = {};
    due.value = "—";
    results.value = Object.fromEntries(jobs.value.map((j) => [j.code, null]));
  } finally {
    busy.value = false;
  }
}
onMounted(load);
const cards = computed(() =>
  jobs.value.map((j) => ({
    ...j,
    count:
      j.code === "finance"
        ? due.value
        : (counts.value[j.code] ?? results.value[j.code]?.length ?? "—"),
  })),
);
const todo = computed(() =>
  jobs.value
    .filter(
      (j) =>
        !sections.value.includes(j.code) &&
        (!management.value ||
          ["warehouse:low", "dispatch", "finance:pending"].includes(j.code)),
    )
    .filter((j) => j.code !== "tenders:won" && j.code !== "calls:recent")
    .flatMap((j) =>
      (results.value[j.code] || []).slice(0, 3).map((row) => ({ ...j, row })),
    ),
);
function reference(row: Row) {
  return (
    row.number ||
    row.invoiceNo ||
    row.planNo ||
    row.callNo ||
    row.quoteNo ||
    row.tenderNo ||
    row.mrNo ||
    row.orderNo
  );
}
function countdown(d: string) {
  const hours = Math.ceil((Date.parse(d) - Date.now()) / 3600000);
  return hours < 0 ? t("已截标", "已截標", "Closed") : hours + " h";
}
const role = computed(
  () =>
    (
      ({
        CR: t("客户关系部", "客戶關係部", "Customer relations"),
        PUR: t("采购部", "採購部", "Purchasing"),
        BOSS: t("管理层", "管理層", "Management"),
      }) as Record<string, string>
    )[position.value] ||
    (props.access.audit
      ? t("系统管理", "系統管理")
      : props.access.registry
        ? t("客户服务", "客戶服務")
        : props.access.tenderWrite
          ? t("标书管理", "標書管理")
          : props.access.write
            ? t("报价管理", "報價管理")
            : props.access.warehouseWrite
              ? t("仓库管理", "倉庫管理")
              : props.access.dispatchWrite
                ? t("派工主管", "派工主管")
                : props.access.completion
                  ? t("财务管理", "財務管理")
                  : t("业务查看", "業務查看")),
);
</script>
<template>
  <div class="welcome">
    <div>
      <small>{{ today() }} · {{ t("香港") }}</small>
      <h2>{{ t("欢迎回来", "歡迎回來") }}，{{ login }}</h2>
      <span>{{ role }}</span>
    </div>
    <el-button :icon="Refresh" :loading="busy" @click="load">{{
      t("刷新", "重新整理")
    }}</el-button>
  </div>
  <Metrics
    :class="{ 'admin-metrics': management }"
    :items="cards"
    @update:model-value="openList($event)"
  />
  <div class="desk">
    <section>
      <template v-if="management"
        ><h3>{{ t("全局经营概览", "全局經營概覽", "Business overview") }}</h3>
        <div class="overview">
          <el-button
            v-for="k in [
              'calls',
              'dispatch',
              'quotes',
              'tenders',
              'finance:pending',
            ]"
            text
            @click="openList(k)"
            >{{ labels[k] }} · {{ counts[k] ?? "—" }}</el-button
          >
        </div>
        <div v-if="position === 'ADMIN'" class="work-tools">
          <el-button
            v-for="m in modules.filter((x) =>
              ['settings', 'registry', 'reports'].includes(x.key),
            )"
            @click="openEntity(m.key)"
            >{{ m.title }}</el-button
          >
        </div></template
      >
      <template v-for="k in sections"
        ><h3>{{ labels[k] }}</h3>
        <el-table
          style="margin-bottom: 20px"
          :data="results[k] || []"
          @row-click="(r) => openDetail(k, r)"
          ><el-table-column
            v-for="c in tables[k].split(' ')"
            :label="columns[c]"
            show-overflow-tooltip
            :min-width="c === 'number' ? 124 : 76"
            ><template #default="{ row }">
              <StatusTag
                v-if="isStatusField(c)"
                :status="row[c] == null ? null : String(row[c])"
              />
              <span v-else>{{ displayCell(c, row[c]) }}</span>
            </template></el-table-column
          ></el-table
        ></template
      >
      <h3>{{ management ? labels.dispatch : t("待办事项", "待辦事項") }}</h3>
      <p
        v-for="j in jobs.filter((x) => results[x.code] === null)"
        :key="j.code"
        role="alert"
      >
        {{ j.title }} · {{ t("读取失败，请刷新", "讀取失敗，請重新整理") }}
      </p>
      <el-empty
        v-if="!todo.length && !busy"
        :description="t('暂无待办', '暫無待辦')"
      />
      <el-button
        text
        class="task"
        v-for="{ row, code, title } in todo"
        :key="code + (row.number || row.id)"
        @click="openDetail(code, row)"
        ><em>{{ title }}</em>
        <div class="reference">
          <b>{{ reference(row) }}</b><span>{{
            row.deadline && code === "tenders"
              ? countdown(row.deadline) + " · " + row.title
              : row.title || row.customerNameSnap || row.contractNo
          }}</span>
        </div>
        <el-icon><ArrowRight /></el-icon
      ></el-button>
    </section>
    <aside class="dashboard-sidebar">
      <section class="side-card quick-card">
        <div class="card-heading">
          <h3>
            {{
              t(
                "快捷操作与合同快查",
                "快捷操作與合同快查",
                "Quick actions & contract lookup",
              )
            }}
          </h3>
          <el-button v-if="access.audit" link @click="openEntity('reports')"
            >{{ t("查看经营看板", "查看經營看板") }} →</el-button
          >
        </div>
        <div class="quick-actions">
          <el-button
            v-if="access.callWrite"
            type="primary"
            @click="openEntity('calls', undefined, 'new')"
            >{{ t("+ 新建 CALL", "+ 新建 CALL", "+ New CALL") }}</el-button
          >
          <el-button
            v-if="access.write"
            @click="openEntity('quotes', undefined, 'new')"
            >{{ t("新建报价", "新增報價", "New quotation") }}</el-button
          >
          <el-button
            v-if="access.tenderWrite"
            @click="openEntity('tenders', undefined, 'new')"
            >{{ t("新建标书", "新增標書", "New tender") }}</el-button
          >
          <el-button
            v-if="access.dispatchWrite"
            @click="openEntity('dispatch', undefined, 'cm')"
            >{{ t("CM 直派", "CM 直派", "Direct CM") }}</el-button
          >
          <el-button
            v-if="access.warehouseWrite"
            @click="openEntity('warehouse')"
            >{{ t("核对备料", "核對備料", "Check materials") }}</el-button
          >
          <el-button
            v-if="access.financeWrite"
            @click="openEntity('finance', undefined, 'payments')"
            >{{ t("核对收款", "核對收款", "Reconcile payment") }}</el-button
          >
        </div>
        <form
          v-if="access.callWrite"
          @submit.prevent="openEntity('registry', undefined, 'search:' + quick)"
        >
          <el-input
            v-model="quick"
            :placeholder="
              t(
                '合同快查 · 客户 / 合同号',
                '合同快查 · 客戶 / 合同號',
                'Contract, customer or number',
              )
            "
          >
            <template #append
              ><el-button native-type="submit">{{
                t("查询", "查詢", "Search")
              }}</el-button></template
            >
          </el-input>
        </form>
        <div class="contract-hits">
          <p v-for="c in contracts" :key="c.contract_no">
            <el-button
              link
              @click="
                openDetail('registry', {
                  id: c.id,
                  number: c.contract_no,
                  title: c.name,
                  region: c.region,
                  contact: c.contact,
                  phone: c.phone,
                })
              "
              >{{ c.contract_no }} · {{ c.name }}</el-button
            >
          </p>
        </div>
      </section>
      <section class="side-card notices-card">
        <div class="card-heading">
          <h3>
            {{ t("最新未读通知", "最新未讀通知", "Unread notifications") }}
          </h3>
          <span>{{ unread }}</span>
        </div>
        <p v-if="!latest.length" class="quiet">
          {{ t("暂无未读通知", "暫無未讀通知", "No unread notifications") }}
        </p>
        <div class="notice-row" v-for="n in latest.slice(0, 3)" :key="n.id">
          <el-button class="news" text @click="readNotification(n)"
            >{{ n.title }} · {{ n.body }}</el-button
          >
        </div>
        <el-button
          v-if="unread > 3"
          link
          class="view-all"
          @click="$emit('inbox')"
          >{{ t("查看全部", "查看全部", "View all") }}
          <el-icon><ArrowRight /></el-icon
        ></el-button>
      </section>
      <section class="side-card activity-card">
        <div class="card-heading">
          <h3>{{ t("近期业务动态", "近期業務動態", "Recent activity") }}</h3>
          <el-button
            v-if="access.reports"
            link
            @click="openEntity('reports')"
            >{{ t("查看全部", "查看全部", "View all") }}</el-button
          >
        </div>
        <ol class="activity-timeline">
          <li v-for="e in activity.slice(0, 5)" :key="e.eventId">
            <i></i>
            <div>
              <el-button
                link
                class="event-link"
                @click="openDetail(detailCodeForEntity(e.entity || '') || e.code, e)"
                >{{ e.number }} ·
                {{
                  auditNames[e.action] ||
                  e.label ||
                  t("业务更新", "業務更新", "Business update")
                }}</el-button
              >
              <small
                >{{ e.actor }} ·
                {{ e.createdAt?.replace("T", " ").slice(0, 16) }}</small
              >
            </div>
          </li>
        </ol>
        <el-empty
          v-if="!activity.length && !busy"
          :description="t('暂无近期动态', '暫無近期動態', 'No recent activity')"
          :image-size="48"
        />
      </section>
    </aside>
  </div>
  <el-dialog
    v-model="listVisible"
    class="dashboard-list-dialog"
    width="min(980px, calc(100vw - 32px))"
    append-to-body
  >
    <template #header>
      <div class="dashboard-dialog-header">
        <div>
          <h3>{{ listTitle }}</h3>
          <small>{{
            t(
              "点击记录行查看详情；列表最多显示首页接口返回的 10 条近期记录。",
              "點擊記錄列查看詳情；列表最多顯示首頁介面回傳的 10 筆近期記錄。",
              "Select a row for details. The dashboard endpoint returns up to 10 recent records.",
            )
          }}</small>
        </div>
        <el-button text @click="fullPage(listCode)">
          {{ t("前往完整页面 →", "前往完整頁面 →", "Open full page →") }}
        </el-button>
      </div>
    </template>
    <el-table
      v-if="listRows.length"
      :data="listRows"
      max-height="62vh"
      row-key="id"
      @row-click="(row) => openDetail(listCode, row)"
    >
      <el-table-column
        v-for="key in listColumns"
        :key="key"
        :prop="key"
        :label="columns[key] || fieldLabel(key)"
        show-overflow-tooltip
        :min-width="key === 'number' ? 140 : 100"
      >
        <template #default="{ row }">
          <StatusTag
            v-if="isStatusField(key)"
            :status="row[key] == null ? null : String(row[key])"
          />
          <span v-else>{{ displayCell(key, row[key]) }}</span>
        </template>
      </el-table-column>
    </el-table>
    <p v-else-if="results[listCode] === null" class="dashboard-dialog-error" role="alert">
      {{ t("列表读取失败，请刷新首页后重试。", "列表讀取失敗，請重新整理首頁後重試。", "Could not load this list. Refresh the dashboard and try again.") }}
    </p>
    <el-empty
      v-else-if="!busy"
      :description="t('暂无符合条件的记录', '暫無符合條件的記錄', 'No matching records')"
    />
    <p v-else class="dashboard-dialog-loading" role="status">
      {{ t("正在读取记录…", "正在讀取記錄…", "Loading records…") }}
    </p>
  </el-dialog>
  <el-dialog
    v-model="detailVisible"
    class="dashboard-detail-dialog"
    width="min(820px, calc(100vw - 32px))"
    append-to-body
  >
    <template #header>
      <div class="dashboard-dialog-header">
        <div>
          <h3>{{ reference(detailRow || {}) || detailRow?.title || listTitle }}</h3>
          <small>{{ detailTitle }}</small>
        </div>
        <el-button text @click="fullPage(detailCode, detailRow)">
          {{ t("前往完整页面 →", "前往完整頁面 →", "Open full page →") }}
        </el-button>
      </div>
    </template>
    <p v-if="detailNote" class="dashboard-dialog-note" role="status">
      {{ detailNote }}
    </p>
    <p v-if="detailBusy" class="dashboard-dialog-loading" role="status">
      {{ t("正在读取详情…", "正在讀取詳情…", "Loading details…") }}
    </p>
    <template v-else-if="detailBlocks.length">
      <section
        v-for="block in detailBlocks"
        :key="block.key"
        class="dashboard-detail-block"
      >
        <h4>{{ block.title }}</h4>
        <div v-if="block.entries" class="dashboard-detail-grid">
          <div
            v-for="entry in block.entries"
            :key="entry[0]"
            class="dashboard-detail-item"
          >
            <span>{{ fieldLabel(entry[0]) }}</span>
            <StatusTag
              v-if="isStatusField(entry[0])"
              :status="entry[1] == null ? null : String(entry[1])"
            />
            <strong v-else>{{ formatDetailValue(entry[0], entry[1]) }}</strong>
          </div>
        </div>
        <el-table
          v-else-if="block.rows"
          :data="block.rows.slice(0, 8)"
          max-height="34vh"
          size="small"
        >
          <el-table-column
            v-for="key in detailListColumns(block.rows)"
            :key="key"
            :prop="key"
            :label="columns[key] || fieldLabel(key)"
            show-overflow-tooltip
            min-width="100"
          >
            <template #default="{ row }">
              <StatusTag
                v-if="isStatusField(key)"
                :status="row[key] == null ? null : String(row[key])"
              />
              <span v-else>{{ formatDetailValue(key, row[key]) }}</span>
            </template>
          </el-table-column>
        </el-table>
      </section>
    </template>
    <el-empty
      v-else
      :description="t('暂无可显示的详情', '暫無可顯示的詳情', 'No detail fields available')"
    />
  </el-dialog>
</template>
<style scoped>
.overview {
  display: flex;
  flex-wrap: wrap;
  margin-bottom: 16px;
}
.overview .el-button {
  margin: 0;
}
.dashboard-dialog-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding-right: 12px;
}
.dashboard-dialog-header h3 {
  margin: 0;
}
.dashboard-dialog-header small {
  display: block;
  margin-top: 5px;
  color: var(--ec-muted);
  font-size: 12px;
  line-height: 1.5;
}
.dashboard-dialog-header .el-button {
  flex: none;
  margin: 0;
}
.dashboard-dialog-error,
.dashboard-dialog-loading,
.dashboard-dialog-note {
  margin: 12px 0;
  color: var(--ec-muted);
  line-height: 1.5;
}
.dashboard-dialog-error {
  color: var(--ec-danger);
}
.dashboard-detail-block + .dashboard-detail-block {
  margin-top: 18px;
}
.dashboard-detail-block h4 {
  margin: 0 0 10px;
  color: var(--ec-brand-text);
  font-size: 14px;
}
.dashboard-detail-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1px;
  overflow: hidden;
  border: 1px solid var(--ec-border);
  border-radius: 8px;
  background: var(--ec-border);
}
.dashboard-detail-item {
  display: grid;
  grid-template-columns: minmax(90px, 0.8fr) minmax(0, 1.2fr);
  align-items: center;
  gap: 10px;
  min-width: 0;
  padding: 10px 12px;
  background: var(--ec-surface);
}
.dashboard-detail-item > span {
  color: var(--ec-muted);
  font-size: 12px;
}
.dashboard-detail-item > strong {
  min-width: 0;
  color: var(--ec-ink);
  font-size: 13px;
  font-weight: 600;
  overflow-wrap: anywhere;
}
.desk .el-button.task + .task,
.desk .el-button.news + .news {
  margin-left: 0;
}
.reference {
  text-align: left;
  min-width: 0;
}
.reference b,
.reference span {
  display: block;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.reference b {
  font-family: ui-monospace, monospace;
}
.welcome .el-button {
  color: #10433e;
  background: white;
}
.news {
  margin: 0;
  width: 100%;
  height: auto;
  white-space: normal;
  overflow-wrap: anywhere;
  justify-content: start;
  text-align: left;
}
.side-card {
  border: 1px solid var(--ec-border);
  border-radius: 14px;
  padding: 18px;
  background: var(--ec-surface);
  box-shadow: 0 3px 14px #1739530a;
}
.side-card + .side-card {
  margin-top: 16px;
}
.quick-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 16px;
}
.quick-actions :deep(.el-button) {
  margin: 0;
}
.contract-hits p {
  margin: 8px 0;
}
.card-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.card-heading h3 {
  margin: 0;
}
.card-heading > span {
  display: grid;
  place-items: center;
  min-width: 24px;
  height: 24px;
  padding: 0 6px;
  border-radius: 20px;
  background: var(--ec-brand-soft);
  color: var(--ec-brand-text);
  font-weight: 700;
}
.quiet {
  color: var(--ec-muted);
  font-size: 14px;
  margin: 12px 0 0;
}
.notice-row {
  border-top: 1px solid var(--ec-border);
  margin-top: 10px;
  padding-top: 8px;
}
.news {
  margin: 0;
  width: 100%;
  height: auto;
  white-space: normal;
  overflow-wrap: anywhere;
  justify-content: start;
  text-align: left;
}
.activity-timeline {
  list-style: none;
  padding: 0 0 0 4px;
  margin: 12px 0 0;
}
.activity-timeline li {
  position: relative;
  display: flex;
  gap: 12px;
  padding: 0 0 14px 0;
  min-height: 44px;
}
.activity-timeline li:not(:last-child):before {
  content: "";
  position: absolute;
  left: 5px;
  top: 13px;
  bottom: -2px;
  width: 1px;
  background: var(--ec-border);
}
.activity-timeline li > i {
  position: relative;
  z-index: 1;
  flex: none;
  width: 11px;
  height: 11px;
  margin-top: 5px;
  border: 2px solid var(--ec-brand);
  background: var(--ec-surface);
  border-radius: 50%;
}
.activity-timeline li > div {
  min-width: 0;
}
.activity-timeline .event-link {
  margin: 0;
  white-space: normal;
  text-align: left;
  height: auto;
  line-height: 1.45;
}
.activity-timeline small {
  display: block;
  color: var(--ec-muted);
  font-size: 12px;
  padding-top: 3px;
}
.welcome {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: linear-gradient(110deg, var(--ec-sidebar-bg), var(--ec-brand));
  color: white;
  border-radius: 14px;
  padding: 12px 20px;
  margin-bottom: 18px;
}
.welcome > div {
  display: flex;
  gap: 16px;
  align-items: center;
  flex-wrap: wrap;
}
.welcome h2 {
  margin: 6px 0;
  font-size: 19px;
}
.welcome small,
.welcome span {
  color: #cbece6;
  font-size: 14px;
}
@media (min-width: 1100px) {
  .metrics.admin-metrics {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
.desk section,
.activity,
.activity :deep(> span),
.identifier {
  min-width: 0;
}
.activity,
.activity :deep(> span) {
  width: 100%;
  overflow: hidden;
}
.activity :deep(> span) {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 10px;
  align-items: center;
}
.identifier {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  text-align: left;
}
.desk {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
  gap: 18px;
  align-items: start;
}
h3 {
  margin: 0 0 12px;
}
.task {
  margin: 0;
  width: 100%;
  height: 54px;
  border-bottom: 1px solid var(--ec-border);
  border-radius: 0;
  color: var(--ec-ink);
}
.task :deep(> span) {
  width: 100%;
  display: grid;
  grid-template-columns: min(42%, 175px) minmax(0, 1fr) 18px;
  gap: 14px;
  align-items: center;
}
.task i {
  color: var(--ec-brand-text);
}
.task i:last-child {
  margin-left: auto;
}
.task span span {
  color: var(--ec-muted);
  overflow: hidden;
  text-overflow: ellipsis;
}
em {
  font-style: normal;
  color: var(--ec-brand-text);
  min-width: 0;
  white-space: normal;
  text-align: left;
}
@media (max-width: 950px) {
  .desk {
    grid-template-columns: 1fr;
  }
  .dashboard-dialog-header {
    align-items: flex-start;
    flex-direction: column;
    gap: 8px;
    padding-right: 18px;
  }
  .dashboard-detail-grid {
    grid-template-columns: 1fr;
  }
  .task b {
    overflow: hidden;
    text-overflow: ellipsis;
  }
}
</style>
