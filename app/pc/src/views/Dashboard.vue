<script setup lang="ts">
import { route, openEntity, syncDrawer, type Related } from "../navigation";
import { computed, onMounted, ref, type Component } from "vue";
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
const jobs = computed(() => {
  const a = props.access;
  const permitted = [
    {
      code: "finance",
      title: t("应收余额 (HK$)", "應收餘額 (HK$)"),
      write: a.financeWrite,
    },
    {
      code: "maintenance",
      title: t("到期未满", "到期未滿"),
      write: a.maintenanceWrite,
    },
    {
      code: "calls",
      title: t("待分流 CALL", "待分流 CALL"),
      write: a.callWrite,
    },
    {
      code: "quotes",
      title: t("待认领报价", "待認領報價"),
      write: a.write,
    },
    {
      code: "tenders",
      title: t("待投标", "待投標"),
      write: a.tenderWrite,
    },
    {
      code: "warehouse",
      title: t("待核库 MR", "待核庫 MR"),
      write: a.warehouseWrite,
    },
    {
      code: "dispatch",
      title: t("受阻待回排", "受阻待回排"),
      write: a.dispatchWrite,
    },
  ]
    .filter(
      (j) =>
        (j.write || a.audit) && props.modules.some((m) => m.key === j.code),
    )
    .sort((x, y) => Number(y.write) - Number(x.write));
  // 单一岗位只复用自己的状态查询，不扩展读取权限。
  if (a.tenderWrite && permitted.length < 3) {
    permitted.push(
      {
        code: "tenders:submitted",
        title: t("已投标", "已投標"),
        write: a.tenderWrite,
      },
      {
        code: "tenders:won",
        title: t("已中标", "已中標"),
        write: a.tenderWrite,
      },
    );
  }
  function add(code: string, title: string) {
    permitted.push({ code, title, write: true });
  }
  if (a.callWrite) add("calls:recent", t("全部来电", "全部來電", "All calls"));
  if (a.write) add("quotes:following", t("跟进中", "跟進中"));
  if (a.warehouseWrite) {
    add("warehouse:low", t("低库存预警", "低庫存預警"));
    add("warehouse:incoming", t("待收货 PO", "待收貨 PO"));
  }
  if (a.dispatchWrite)
    add("dispatch:create", t("待建工单", "待建工單", "Awaiting work order"));
  if (a.dispatchWrite) add("dispatch:pending", t("待派工"));
  if (a.financeWrite) {
    add("finance:pending", t("待开票", "待開票"));
    add("finance:handover", t("待交款"));
  }
  return a.audit
    ? permitted.filter(
        (j) => !j.code.includes(":") || j.code === "dispatch:create",
      )
    : permitted;
});
const quick = ref("");
function go(code: string, row?: Row) {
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
const role = computed(() =>
  props.access.audit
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
                : t("业务查看", "業務查看"),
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
  <div class="work-tools">
    <el-button type="primary" text @click="$emit('inbox')"
      >{{ t("未读通知", "未讀通知") }} · {{ unread }}</el-button
    >
  </div>
  <Metrics
    :class="{ 'admin-metrics': access.audit }"
    :items="cards"
    @update:model-value="go($event)"
  />
  <div class="desk">
    <section>
      <h3>{{ t("待办事项", "待辦事項") }}</h3>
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
    <section>
      <h3 v-if="access.audit">
        {{ t("全局经营概览", "全局經營概覽") }}
        <el-button link @click="openEntity('reports')"
          >{{ t("查看经营看板", "查看經營看板") }} →</el-button
        >
      </h3>
      <form
        v-if="access.callWrite"
        @submit.prevent="openEntity('registry', undefined, 'search:' + quick)"
      >
        <el-input
          v-model="quick"
          :placeholder="
            t('合同快查 · 客户 / 合同号', '合同快查 · 客戶 / 合同號')
          "
          ><template #append
            ><el-button native-type="submit">{{
              t("查询", "查詢")
            }}</el-button></template
          ></el-input
        >
      </form>
      <h3>{{ t("近期业务动态", "近期業務動態") }}</h3>
      <p v-for="e in activity" :key="e.eventId">
        <el-button link @click="go(e.code, e)"
          >{{ e.number }} · {{ e.label }}</el-button
        ><br />
        <small
          >{{ e.actor }} ·
          {{ e.createdAt?.replace("T", " ").slice(0, 16) }}</small
        >
      </p>
      <h3>{{ t("快捷操作", "快捷操作") }}</h3>
      <el-button
        v-if="access.callWrite"
        @click="openEntity('calls', undefined, 'new')"
        >{{ t("新建 CALL") }}</el-button
      >
      <el-button
        v-if="access.write"
        @click="openEntity('quotes', undefined, 'new')"
        >{{ t("新建报价", "新增報價") }}</el-button
      >
      <el-button
        v-if="access.tenderWrite"
        @click="openEntity('tenders', undefined, 'new')"
        >{{ t("新建标书", "新增標書") }}</el-button
      >
      <el-button
        v-if="access.dispatchWrite"
        @click="openEntity('dispatch', undefined, 'cm')"
        >{{ t("CM 直派") }}</el-button
      >
      <el-button
        v-if="access.warehouseWrite"
        @click="openEntity('warehouse')"
        >{{ t("核对备料", "核對備料") }}</el-button
      >
      <el-button
        v-if="access.financeWrite"
        @click="openEntity('finance', undefined, 'payments')"
        >{{ t("核对收款", "核對收款") }}</el-button
      >
      <h3 style="margin-top: 24px">{{ t("最新未读通知", "最新未讀通知") }}</h3>
      <p v-if="!latest.length">{{ t("暂无未读通知", "暫無未讀通知") }}</p>
      <el-button
        class="news"
        text
        v-for="n in latest"
        :key="n.id"
        @click="$emit('read', n)"
        >{{ n.title }} · {{ n.body }}</el-button
      >
    </section>
  </div>
</template>
<style scoped>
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
    grid-template-columns: repeat(4, minmax(0, 1fr));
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
