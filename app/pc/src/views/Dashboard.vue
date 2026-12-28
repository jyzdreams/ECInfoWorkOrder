<script setup lang="ts">
import { route, openEntity, syncDrawer, type Related } from "../navigation";
import { auditNames } from "../auditNames";
import { ElTable, ElTableColumn } from "element-plus";
import { watch, computed, onMounted, ref, type Component } from "vue";
import { ElInput, ElButton, ElIcon, ElEmpty } from "element-plus";
import { ArrowRight, Refresh } from "@element-plus/icons-vue";
import { money } from "../types/finance";
import Metrics from "../components/Metrics.vue";
import { api } from "../../../shared/api";
import { today } from "../../../shared/field";
import type { Access } from "../types/quotation";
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
defineEmits<{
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
  "calls:open": "number title contact phone description priority createdAt",
  "calls:recent": "number title phone createdAt",
  "dispatch:team": "number title status",
  "dispatch:create": "number title contact createdAt",
  quotes: "number category contractNo status createdAt",
  "quotes:following": "number category contractNo status createdAt",
  tenders: "number title deadline status",
  "warehouse:flow": "number location status qty createdAt",
  "warehouse:incoming": "number status",
  "finance:pending": "number customerName remaining missingDocs",
  "finance:recent": "number title amount createdAt",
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
  OPEN_POOL: t("待认领", "待認領", "Unclaimed"),
  IN_PROGRESS: t("跟进中", "跟進中", "In progress"),
  CLIENT_ACCEPTED: t("客户已接受", "客戶已接受", "Accepted"),
  PENDING_BID: t("待投标", "待投標", "Pending"),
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
  if (key === "priority" || key === "status")
    return values.value[String(value)] || value;
  return value;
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
function go(code: string, row?: Row) {
  if (["warehouse:in", "warehouse:out", "warehouse:flow"].includes(code))
    return openEntity("warehouse", undefined, "flow");
  if (code === "finance:recent")
    return openEntity("finance", undefined, "payments");
  if (code === "quotes:instant")
    return openEntity("quotes", undefined, "instant");
  if (code === "dispatch:create") return openEntity("dispatch");
  const [module, k] = code.split(":");
  if (k === "pending" && module === "finance" && row?.number)
    return openEntity("finance", undefined, "issue:" + row.number);
  if (k === "low" && row?.number)
    return openEntity("warehouse", undefined, "low:" + row.number);
  const filter: Record<string, string> = {
    finance: "due",
    maintenance: "EXPIRED_INCOMPLETE",
    calls: "PENDING_ROUTE",
    quotes: "OPEN_POOL",
    tenders: "PENDING_BID",
    warehouse: "PENDING_CHECK",
    dispatch: "BLOCKED_REQUEUE",
    submitted: "SUBMITTED",
    won: "WON",
    recent: "",
    open: "",
    today: "",
    urgent: "PENDING_ROUTE",
    team: "",
  };
  openEntity(
    module,
    row?.id,
    row?.id
      ? k === "handover"
        ? "payments"
        : undefined
      : (filter[k || module] ?? k),
  );
}
type Row = {
  deadline?: string;
  mrId?: number;
  poNo?: string;
  skuCode?: string;
  availableQty?: number;
  safetyQty?: number;
  number?: string;
  createdAt?: string;
  id: number;
  status: string;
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
};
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
    @update:model-value="go($event)"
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
            @click="go(k)"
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
          @row-click="(r) => go(k, r)"
          ><el-table-column
            v-for="c in tables[k].split(' ')"
            :label="columns[c]"
            show-overflow-tooltip
            :min-width="c === 'number' ? 124 : 76"
            ><template #default="{ row }">{{
              displayCell(c, row[c])
            }}</template></el-table-column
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
        @click="go(code, row)"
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
                openEntity('registry', undefined, 'search:' + c.contract_no)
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
          <el-button class="news" text @click="$emit('read', n)"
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
              <el-button link class="event-link" @click="go(e.code, e)"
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
  .task b {
    overflow: hidden;
    text-overflow: ellipsis;
  }
}
</style>
