<script setup lang="ts">
import CsvExport from "../components/CsvExport.vue";
import EntityLink from "../components/EntityLink.vue";
import { route, openEntity, syncDrawer, type Related } from "../navigation";
import { computed, onMounted, ref, watch } from "vue";
import {
  ElSwitch,
  ElPagination,
  ElButton,
  ElInput,
  ElDrawer,
  ElSelect,
  ElOption,
  ElTable,
  ElTableColumn,
  ElTabs,
  ElTabPane,
  ElMessage,
  ElEmpty,
} from "element-plus";
import { label } from "../../../shared/field";
import { simple, t } from "../language";
import { api } from "../../../shared/api";
import Metrics from "../components/Metrics.vue";
import StatusTag from "../../../shared/StatusTag.vue";
import { money } from "../types/finance";
import type { Access } from "../types/quotation";
import type { Overview, Audit, Change, Source, Key } from "../types/reports";
const props = defineProps<{ access: Access }>();
const stats = ref<Overview>({}),
  rows = ref<Change[]>([]),
  sources = ref<Source[]>([]),
  logs = ref<Audit[]>([]),
  busy = ref(false),
  loading = ref(false),
  panel = ref(false),
  tab = ref("stats"),
  query = ref(""),
  status = ref(""),
  active = ref<Change>(),
  audit = ref<Audit>(),
  reference = ref(""),
  summary = ref(""),
  description = ref(""),
  type = ref(""),
  decision = ref(""),
  note = ref("");
const states = computed<Record<string, string>>(() => ({
  PENDING: t("待审批", "待審批"),
  APPROVED: t("已批准", "已批准"),
  REJECTED: t("已驳回", "已駁回"),
  CLOSED: t("已结案", "已結案"),
}));
const kinds = computed<Record<string, string>>(() => ({
  CANCEL_ORDER: t("撤单", "撤單"),
  MATERIAL_CHANGE: t("改料"),
  REFUND: t("退款"),
}));
const keys: Key[] = ["quotationId", "mrId", "poId", "workOrderId", "invoiceId"];
const labels = computed<Record<Key, string>>(() => ({
  quotationId: t("报价", "報價"),
  mrId: "MR",
  poId: "PO",
  workOrderId: t("工单", "工單"),
  invoiceId: t("发票", "發票"),
}));
const time = (s: string) => s.slice(0, 16).replace("T", " ");
function fail(e: unknown) {
  ElMessage.error(
    t("请求失败，请刷新后重试", "請求失敗，請重新整理後重試") +
      " · " +
      ((e as { code?: string }).code || "NETWORK"),
  );
}
async function load() {
  loading.value = true;
  try {
    const [data, changes, options, recent, insights] = await Promise.all([
      api<Overview>("reports/overview"),
      props.access.changes ? api<Change[]>("change-requests") : [],
      props.access.changesWrite ? api<Source[]>("change-requests/sources") : [],
      props.access.audit ? api<Audit[]>("audit-logs") : [],
      api<NonNullable<typeof info.value>>("reports/insights"),
    ]);
    stats.value = data;
    info.value = insights;
    rows.value = changes;
    sources.value = options;
    logs.value = recent;
  } catch (e) {
    fail(e);
  } finally {
    loading.value = false;
  }
}
onMounted(async () => {
  await load();
  const row = rows.value.find((x) => x.id === route().id);
  if (row) {
    tab.value = "changes";
    inspect(row);
  }
});
syncDrawer("reports", panel, () => active.value?.id);
const dest: Record<Key, string> = {
  quotationId: "quotes",
  mrId: "warehouse",
  poId: "warehouse",
  workOrderId: "dispatch",
  invoiceId: "finance",
};
// [F35] 仅渲染服务端授权的板块。金额保持十进制字符串。
const groups = computed(() => {
  const {
    calls: c,
    tenders: b,
    quotes: q,
    field: f,
    warehouse: w,
    finance: m,
    changes: x,
  } = stats.value;
  const result: {
    links: string[];
    name: string;
    items: [string, number | string][];
  }[] = [];
  if (c)
    result.push({
      links:
        "calls calls/PENDING_ROUTE calls/CLOSED_ON_SPOT calls/ROUTED_QUOTE calls/ROUTED_DISPATCH calls/urgent".split(
          " ",
        ),
      name: t("CALL 受理漏斗", "CALL 受理漏斗"),
      items: [
        [t("受理总数", "受理總數"), c.total],
        [t("待分流"), c.pending],
        [t("即场关闭", "即場關閉"), c.closed],
        [t("转报价", "轉報價"), c.quoted],
        [t("转派工", "轉派工"), c.dispatched],
        [t("紧急单", "緊急單"), c.urgent],
      ],
    });
  if (b)
    result.push({
      links:
        "tenders/PENDING_BID tenders/SUBMITTED tenders/WON tenders/LOST tenders/CANCELLED tenders/NO_BID".split(
          " ",
        ),
      name: t("标书进度", "標書進度"),
      items: [
        [t("待投标", "待投標"), b.pending],
        [t("已投标", "已投標"), b.submitted],
        [t("中标", "中標"), b.won],
        [t("落标", "落標"), b.lost],
        [t("已取消"), b.cancelled],
        [t("不投标", "不投標"), b.noBid],
      ],
    });
  if (q)
    result.push({
      links:
        "quotes/OPEN_POOL quotes/following quotes/WON quotes/LOST_CLOSED".split(
          " ",
        ),
      name: t("报价转化", "報價轉化"),
      items: [
        [t("公共池", "公共池", "Pool"), q.pool],
        [t("跟进中", "跟進中"), q.following],
        [t("已中单", "已中單"), q.won],
        [t("丢单", "丟單"), q.lost],
        [t("中单率（已决）", "中單率（已決）"), q.conversion + "%"],
      ],
    });
  if (f) {
    const personal = !props.access.dispatch;
    const items: [string, number][] = [
      [t("施工中", "施工中"), f.active],
      [t("受阻", "受阻", "Blocked"), f.blocked],
      [personal ? t("已交单", "已交單") : t("已完工"), f.completed],
    ];
    if (!personal)
      items.push(
        [t("保养执行中", "保養執行中"), f.maintaining],
        [t("合约过期 / 服务未全完成", "合約過期 / 服務未全完成"), f.expired],
      );
    result.push({
      links: personal
        ? []
        : "dispatch/IN_PROGRESS dispatch/BLOCKED_REQUEUE dispatch/COMPLETED maintenance/ACTIVE maintenance/EXPIRED_INCOMPLETE".split(
            " ",
          ),
      name: personal
        ? t("我的派工", "我的派工")
        : t("工程与保养", "工程與保養"),
      items,
    });
  }
  if (w)
    result.push({
      links:
        "warehouse/PENDING_CHECK warehouse/PREPARING warehouse/partial warehouse/notices warehouse/returns".split(
          " ",
        ),
      name: t("内部仓库", "內部倉庫"),
      items: [
        [t("待核库 MR", "待核庫 MR"), w.pending],
        [t("备料中 MR", "備料中 MR"), w.preparing],
        [t("部分到货锁定 PO", "部分到貨鎖定 PO"), w.partial],
        [t("待领料批次", "待領料批次"), w.awaitingIssue],
        [t("退料笔数", "退料筆數"), w.returns],
      ],
    });
  if (m)
    result.push({
      links: "finance/invoices finance/payments finance/due finance/red".split(
        " ",
      ),
      name: t("财务 · HK$", "財務 · HK$"),
      items: [
        [t("开票净额", "開票淨額"), money(m.invoiced)],
        [t("已收净额", "已收淨額"), money(m.received)],
        [t("应收余额", "應收餘額"), money(m.outstanding)],
        [t("已红冲笔数", "已紅沖筆數"), m.reversed],
      ],
    });
  if (x)
    result.push({
      links: "changes/pending changes/closed".split(" "),
      name: t("异常处理", "異常處理"),
      items: [
        [t("待处理", "待處理"), x.pending],
        [t("已闭环", "已閉環"), x.closed],
      ],
    });
  return result;
});
const cards = computed(() => {
  const g = groups.value;
  const chosen =
    g.length > 3
      ? g
          .filter((_, i) => [0, 2, 3, 5].includes(i))
          .map((s) => s.items[s.name.includes("HK$") ? 2 : 0])
      : g[0]?.items.slice(0, 4) || [];
  return chosen.map(([title, count], i) => ({ title, count, code: String(i) }));
});
function jump(code: string) {
  const group = groups.value.find((s) =>
    s.items.some(([name]) => name === cards.value[Number(code)].title),
  );
  if (group)
    drill(
      group,
      group.items.findIndex((x) => x[0] === cards.value[Number(code)].title),
    );
}
function drill(g: { links: string[] }, i: number) {
  const link = g.links[i];
  if (!link) return;
  const [module, filter] = link.split("/");
  if (module === "changes") {
    tab.value = "changes";
    status.value = filter;
    return;
  }
  openEntity(module, undefined, filter);
}
const info = ref<{
  trend: { dt: string; calls: number; orders: number }[];
  distribution: { kind: string; label: string; total: number }[];
  alerts: { id: number; number: string; unsignedSr: number; status: string }[];
  conversion: { name: string; won: number; decided: number; rate: number }[];
  pending: { number: string; missingDocs: boolean }[];
}>();
const peak = computed(() =>
  Math.max(1, ...(info.value?.trend.flatMap((d) => [d.calls, d.orders]) || [])),
);
function share(kind: string, n: number) {
  return Math.round(
    (n * 100) /
      (info.value?.distribution
        .filter((x) => x.kind === kind)
        .reduce((s, x) => s + x.total, 0) || 1),
  );
}
const sourceKey = (s: Source) => s.kind + "-" + s.id;
const options = computed(() =>
  sources.value.filter(
    (s) => (type.value === "REFUND") === (s.kind === "invoiceId"),
  ),
);
const chosen = computed(() =>
  options.value.find((s) => sourceKey(s) === reference.value),
);
function original(c: Change, k: Key) {
  return (
    c[
      k.replace(/Id$/, "No") as
        "quotationNo" | "mrNo" | "poNo" | "workOrderNo" | "invoiceNo"
    ] || sources.value.find((s) => s.kind === k && s.id === c[k])?.number
  );
}
function refs(c: Change) {
  return keys
    .filter((k) => c[k])
    .map((k) => labels.value[k] + " " + (original(c, k) || "#" + c[k]))
    .join(" · ");
}
function matches(text: string) {
  return text.toLowerCase().includes(query.value.trim().toLowerCase());
}
const filtered = computed(() =>
  rows.value.filter(
    (c) =>
      (status.value === "pending"
        ? ["PENDING", "APPROVED"].includes(c.status)
        : status.value === "closed"
          ? ["CLOSED", "REJECTED"].includes(c.status)
          : !status.value || status.value === c.status) &&
      matches([c.requestNo, c.summary, refs(c)].join(" ")),
  ),
);
const auditNames = computed<Record<string, string>>(() => ({
  EDIT: t("编辑标书", "編輯標書"),
  SUBMIT: t("提交标书", "提交標書"),
  DECIDE: t("登记投标结果", "登記投標結果"),
  CLAIM: t("认领报价", "認領報價"),
  ACCEPT: t("客户接受", "客戶接受"),
  WIN: t("报价成交", "報價成交"),
  REJECT: t("报价未成交", "報價未成交"),
  stock: t("库存", "庫存"),
  ALLOCATE: t("分摊收款", "分攤收款"),
  BATCH_IMPORT: t("批量导入", "批量匯入"),
  BILLING_SAVE: t("保存账务资料", "儲存帳務資料"),
  BLOCK: t("阻塞"),
  CHANGE_REQUEST: t("申请变更", "申請變更"),
  CHANGE_REVIEW: t("审批变更", "審批變更"),
  CM_CONFIRM: t("确认维修", "確認維修"),
  CM_CONFLICT: t("维修冲突", "維修衝突"),
  CM_DIRECT: t("直接派修"),
  CREATE: t("新增"),
  CREATE_PO: t("创建采购单", "建立採購單"),
  DELETE: t("删除", "刪除"),
  DEMAND: t("提交需求"),
  DICT_SAVE: t("保存字典", "儲存字典"),
  DISPATCH: t("派工"),
  GENERATE: t("生成"),
  INSTANT_ARCHIVE: t("即时报价归档", "即時報價歸檔"),
  INVOICE_CREATE: t("开具发票", "開具發票"),
  ISSUE: t("发料", "發料"),
  MANUAL_MR: t("手工建单", "手工建單"),
  MP_LINK: t("关联保养", "關聯保養"),
  ORDER_CREATE: t("建立工单", "建立工單"),
  PAIR: t("配对", "配對"),
  PAPER_SUBMIT: t("提交完工纸", "提交完工紙"),
  PASSWORD_RESET: t("重置密码", "重設密碼"),
  PAYMENT_CREATE: t("登记收款", "登記收款"),
  PERMISSIONS: t("调整权限", "調整權限"),
  PLAN_CREATE: t("建立计划", "建立計劃"),
  PRINT: t("打印", "列印"),
  RECEIVE: t("收货", "收貨"),
  RELEASE: t("放行"),
  RESCHEDULE: t("改期"),
  RESERVE: t("预留", "預留"),
  RETURN: t("退料"),
  REUSE: t("复用", "重用"),
  REVERSE: t("红冲", "紅沖"),
  REVISE: t("修订", "修訂"),
  REWORK: t("返工"),
  ROUTE: t("分流"),
  SR_SUBMIT: t("提交服务单", "提交服務單"),
  START: t("开工", "開工"),
  STOCK: t("库存调整", "庫存調整"),
  TRAVEL: t("交通费登记", "交通費登記"),
  UPDATE: t("更新"),
  UPLOAD: t("上传", "上傳"),
  USER_SAVE: t("保存用户", "儲存用戶"),
  VERSION: t("新增版本"),
  VISIT_ASSIGN: t("保养派工", "保養派工"),
  VISIT_DONE: t("完成保养", "完成保養"),
  billing_periods: t("账期", "帳期"),
  billing_profiles: t("账务档案", "帳務檔案"),
  calls: t("来电", "來電"),
  change_requests: t("变更申请", "變更申請"),
  completion_papers: t("完工纸", "完工紙"),
  contracts: t("合同"),
  customers: t("客户", "客戶"),
  dispatches: t("派工单", "派工單"),
  files: t("附件", "附件", "Files"),
  finance_reversals: t("红冲记录", "紅沖記錄"),
  instant_quotes: t("即时报价", "即時報價"),
  invoices: t("发票", "發票"),
  maintenance_plans: t("保养计划", "保養計劃"),
  material_issues: t("发料单", "發料單"),
  material_releases: t("放行记录", "放行記錄"),
  material_requests: t("材料需求单", "材料需求單"),
  material_returns: t("退料单", "退料單"),
  mr_lines: t("材料明细", "材料明細"),
  payment_allocations: t("收款分摊", "收款分攤"),
  payments: t("收款"),
  plan_visits: t("保养安排", "保養安排"),
  purchase_orders: t("采购单", "採購單"),
  quotation_versions: t("报价版本", "報價版本"),
  quotations: t("报价单", "報價單"),
  roles: t("角色"),
  service_reports: t("服务单", "服務單"),
  stock_balances: t("库存", "庫存"),
  sys_dicts: t("系统字典", "系統字典"),
  tenders: t("标书", "標書"),
  travel_expenses: t("交通费", "交通費"),
  users: t("用户", "用戶"),
  work_orders: t("工单", "工單"),
}));
const showZero = ref(false),
  conversionPage = ref(1),
  changePage = ref(1),
  auditPage = ref(1),
  pane = ref("request");
watch([query, status], () => {
  changePage.value = 1;
  auditPage.value = 1;
});
function paged<T>(rows: T[], page: number) {
  return rows.slice((page - 1) * 10, page * 10);
}
function snapshot(raw?: string) {
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}
function auditSummary(log: Audit) {
  const before = snapshot(log.beforeData),
    after = snapshot(log.afterData);
  const fields = (value: unknown): Record<string, unknown> =>
    value == null
      ? {}
      : typeof value === "object" && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : { value };
  const a = fields(before),
    b = fields(after);
  const show = (x: unknown) =>
    x == null ? "—" : typeof x === "string" ? x : JSON.stringify(x);
  const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(
    (k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]),
  );
  return (
    [
      log.note,
      ...keys
        .slice(0, 5)
        .map(
          (k) =>
            k +
            " · " +
            show(a[k]).slice(0, 80) +
            " → " +
            show(b[k]).slice(0, 80),
        ),
    ]
      .filter(Boolean)
      .join(" / ") ||
    auditNames.value[log.action] ||
    log.action
  );
}
function reviews(c: Change) {
  return (
    JSON.parse(c.reviewHistory || "[]") as {
      time: string;
      status: string;
      operator: string;
      note: string;
    }[]
  ).sort((a, b) => a.time.localeCompare(b.time));
}
const recent = computed(() =>
  logs.value.filter((l) =>
    matches(
      [
        l.displayName,
        auditNames.value[l.action],
        auditNames.value[l.entity],
        l.action,
        l.entity,
        l.entityId,
        auditSummary(l),
      ].join(" "),
    ),
  ),
);
const canReview = computed(() => {
  const c = active.value;
  return (
    c &&
    props.access.review &&
    (props.access.audit || (c.workOrderId && !c.invoiceId)) &&
    ["PENDING", "APPROVED"].includes(c.status)
  );
});
let key = "",
  previous = "";
function inspect(c?: Change) {
  pane.value = "request";
  active.value = c;
  audit.value = undefined;
  reference.value =
    summary.value =
    description.value =
    note.value =
    previous =
      "";
  type.value = props.access.financeWrite ? "REFUND" : "CANCEL_ORDER";
  decision.value = c?.status === "APPROVED" ? "CLOSED" : "APPROVED";
  panel.value = true;
}
function showLog(l: Audit) {
  audit.value = l;
  active.value = undefined;
  panel.value = true;
}
function textOf(c: Change) {
  return JSON.parse(c.detailJson).description || "—";
}
async function save() {
  if (busy.value) return;
  const c = active.value;
  if (!c && !chosen.value) return;
  const path = c ? "change-requests/" + c.id + "/review" : "change-requests";
  const body = c
    ? { status: decision.value, resolutionNote: note.value }
    : {
        changeType: type.value,
        [chosen.value!.kind]: chosen.value!.id,
        summary: summary.value,
        detail: description.value,
      };
  const token = path + JSON.stringify(body);
  if (previous !== token) {
    key = crypto.randomUUID();
    previous = token;
  }
  busy.value = true;
  try {
    await api(path, "POST", body, key);
    panel.value = false;
    query.value = status.value = "";
    await load();
    ElMessage.success(t("已记录", "已記錄"));
  } catch (e) {
    fail(e);
  } finally {
    busy.value = false;
  }
}
function distributionLabel(kind: string, value: string) {
  const region: Record<string, string> = {
    HK: t("港岛", "港島"),
    KLN: t("九龙", "九龍"),
    NT: t("新界"),
  };
  if (kind === "区域")
    return t("区域", "區域") + " · " + (region[value] || t("未分区", "未分區"));
  return (
    (kind === "状态" ? t("状态", "狀態") : t("类型", "類型")) +
    " · " +
    label(value, simple.value)
  );
}
</script>
<template>
  <div class="reports">
    <div class="head">
      <el-tabs v-model="tab" @tab-change="query = ''"
        ><el-tab-pane
          name="stats"
          :label="t('统计看板', '統計看板')" /><el-tab-pane
          v-if="access.changes"
          name="changes"
          :label="t('异常变更留痕', '異常變更留痕')" /><el-tab-pane
          v-if="access.audit"
          name="audit"
          :label="t('审计日志', '審計日誌')"
      /></el-tabs>
      <el-button :loading="loading" @click="load">{{
        t("刷新", "重新整理")
      }}</el-button>
    </div>
    <template v-if="tab === 'stats'">
      <Metrics :items="cards" @update:model-value="jump" />
      <div class="grid diagrams" v-if="info">
        <section v-if="info.trend.length" class="work-list">
          <h3>
            {{ t("最近 7 天", "最近 7 天") }} ·
            <span style="color: #1261ba">{{ t("新建工单", "新建工單") }}</span>
            /
            <span style="color: #098877">CALL</span>
          </h3>
          <div style="display: flex; justify-content: space-around">
            <div v-for="d in info.trend" style="text-align: center">
              <div
                style="height: 116px; display: flex; align-items: end; gap: 4px"
              >
                <div
                  v-for="k in ['orders', 'calls'] as const"
                  :style="{
                    width: '21px',
                    height: 22 + (88 * d[k]) / peak + 'px',
                    background: k === 'orders' ? '#1261ba' : '#098877',
                    color: 'white',
                    borderRadius: '4px 4px 0 0',
                  }"
                >
                  {{ d[k] }}
                </div>
              </div>
              {{ d.dt.slice(5) }}
            </div>
          </div>
        </section>
        <section
          v-if="info.distribution.length || stats.field"
          class="work-list"
        >
          <h3>{{ t("工单分布", "工單分佈") }}</h3>
          <el-switch
            v-model="showZero"
            :active-text="
              t(
                '显示 0 记录区域',
                '顯示 0 記錄區域',
                'Show regions with no orders',
              )
            "
          />
          <div
            v-for="x in info.distribution.filter(
              (d) => showZero || d.kind !== '区域' || d.total > 0,
            )"
            style="
              display: grid;
              grid-template-columns: 1fr 35% 70px;
              align-items: center;
              gap: 8px;
            "
          >
            {{ distributionLabel(x.kind, x.label)
            }}<progress
              :value="share(x.kind, x.total)"
              max="100"
              style="width: 100%"
            ></progress
            >{{ x.total }} · {{ share(x.kind, x.total) }}%
          </div>
        </section>
        <section
          class="work-list"
          style="grid-column: 1/-1"
          v-if="stats.quotes"
        >
          <h3>
            {{ t("客户报价转化率 · 仅计已决", "客戶報價轉化率 · 僅計已決") }}
          </h3>
          <CsvExport
            name="转化率"
            :rows="info.conversion"
            columns="客户=name 中单=won 已决=decided 转化率=rate"
          /><el-table :data="paged(info.conversion, conversionPage)"
            ><el-table-column
              prop="name"
              :label="t('客户', '客戶')" /><el-table-column
              prop="won"
              :label="t('中单', '中單')" /><el-table-column
              prop="decided"
              :label="t('已决', '已決')" /><el-table-column
              prop="rate"
              :label="t('转化率 %', '轉化率 %')"
          /></el-table>
          <el-pagination
            v-model:current-page="conversionPage"
            :total="info.conversion.length"
            layout="total,prev,pager,next"
          />
        </section>
        <section
          class="work-list"
          style="grid-column: 1/-1"
          v-if="access.dispatch || stats.finance"
        >
          <h3>Outstanding · {{ t("专项提醒", "專項提醒") }}</h3>
          <div style="max-height: 220px; overflow: auto">
            <p v-for="a in info.alerts">
              <el-button link @click="openEntity('dispatch', a.id, 'summary')"
                >{{ a.number }} ·
                {{
                  a.status !== "COMPLETED"
                    ? t("未完工", "未完工", "Incomplete")
                    : ""
                }}
                {{ a.unsignedSr ? t("SR 欠签", "SR 欠簽") : "" }}</el-button
              >
            </p>
            <p v-for="p in info.pending">
              <el-button
                link
                @click="openEntity('finance', undefined, 'issue:' + p.number)"
                >{{ p.number }} · {{ t("待开票", "待開票") }}
                {{
                  p.missingDocs
                    ? t(" / 欠文件", " / 欠文件", " / Missing files")
                    : ""
                }}</el-button
              >
            </p>
            <span v-if="!info.pending.length && !info.alerts.length">{{
              t("暂无提醒", "暫無提醒")
            }}</span>
          </div>
        </section>
      </div>
      <div class="grid">
        <section
          v-for="(g, i) in groups"
          :key="g.name"
          :id="'report-' + i"
          class="work-list"
        >
          <h3>{{ g.name }}</h3>
          <div
            class="stat"
            :style="{ cursor: g.links[j] ? 'pointer' : 'default' }"
            :tabindex="g.links[j] ? 0 : -1"
            @keydown.enter="drill(g, j)"
            @click="drill(g, j)"
            v-for="([name, value], j) in g.items"
            :key="name"
          >
            <span>{{ name }}</span><b
              :class="{
                attention:
                  /待|過期|过期|逾期|紧急|緊急|受阻|风险|風險|锁定|鎖定|公共池|應收|应收/.test(
                    String(name),
                  ) && Number(String(value).replaceAll(',', '')) > 0,
              }"
              >{{ value }}</b
            >
          </div>
        </section>
      </div>
      <el-empty v-if="!loading && !groups.length"
    /></template>
    <section v-else-if="tab === 'changes' && access.changes" class="work-list">
      <div class="work-tools">
        <el-input
          style="width: 290px"
          v-model="query"
          clearable
          :placeholder="
            t('搜索变更编号、原单或摘要', '搜尋變更編號、原單或摘要')
          "
        /><el-select
          clearable
          v-model="status"
          :placeholder="t('全部状态', '全部狀態')"
          style="width: 154px"
          ><el-option v-for="(v, k) in states" :key="k" :value="k" :label="v"
        /></el-select>
        <el-button
          type="primary"
          style="margin-left: auto"
          v-if="access.changesWrite"
          @click="inspect()"
          >{{ t("＋ 登记异常", "＋ 登記異常") }}</el-button
        >
      </div>
      <CsvExport
        name="异常变更"
        :rows="filtered.map((c) => ({ ...c, refs: refs(c) }))"
        columns="申请=requestNo 客户=customerName 原单=refs 摘要=summary 状态=status 申请人=requesterName 时间=createdAt"
      /><el-table :data="paged(filtered, changePage)" @row-click="inspect"
        ><el-table-column
          prop="customerName"
          :label="t('客户', '客戶')"
          min-width="118"
          show-overflow-tooltip
        /><el-table-column
          prop="requesterName"
          :label="t('申请人', '申請人')"
          width="88"
        /><el-table-column
          prop="requestNo"
          :label="t('变更编号', '變更編號')"
          min-width="164"
          show-overflow-tooltip
        />
        <el-table-column :label="t('类型', '類型')" width="95"
          ><template #default="{ row }">{{
            kinds[row.changeType]
          }}</template></el-table-column
        >
        <el-table-column
          :label="t('关联原单', '關聯原單')"
          min-width="152"
          show-overflow-tooltip
          ><template #default="{ row }"
            ><template v-for="k in keys" :key="k"
              ><EntityLink
                v-if="row[k]"
                :module="dest[k]"
                :id="k === 'poId' ? row.mrId : row[k]"
                :number="original(row as Change, k)" /></template></template
        ></el-table-column>
        <el-table-column
          prop="summary"
          :label="t('摘要')"
          min-width="114"
          show-overflow-tooltip
        />
        <el-table-column :label="t('申请时间', '申請時間')" width="162"
          ><template #default="{ row }">{{
            time(row.createdAt)
          }}</template></el-table-column
        >
        <el-table-column :label="t('状态', '狀態')" width="100"
          ><template #default="{ row }"
            ><StatusTag :status="row.status">{{
              states[row.status]
            }}</StatusTag></template
          ></el-table-column
        ><el-table-column width="76" :label="t('操作')"
          ><template #default="{ row }"
            ><el-button
              link
              type="primary"
              @click.stop="inspect(row as Change)"
              >{{ t("查看", "查看") }}</el-button
            ></template
          ></el-table-column
        ></el-table
      >
      <el-pagination
        v-model:current-page="changePage"
        :total="filtered.length"
        layout="total,prev,pager,next"
      />
    </section>
    <section v-else-if="tab === 'audit' && access.audit" class="work-list">
      <div class="work-tools">
        <el-input
          v-model="query"
          clearable
          style="width: 300px"
          :placeholder="t('搜索操作人、动作或对象', '搜尋操作人、動作或對象')"
        /><span>{{ t("最近 100 条 · 只读", "最近 100 條 · 唯讀") }}</span>
      </div>
      <CsvExport
        name="审计日志"
        :rows="recent.map((l) => ({ ...l, summary: auditSummary(l) }))"
        columns="时间=createdAt 操作人=displayName 动作=action 对象=entity 编号=entityId 变更摘要=summary"
      /><el-table :data="paged(recent, auditPage)" @row-click="showLog"
        ><el-table-column prop="id" label="ID" width="90" /><el-table-column
          prop="displayName"
          :label="t('操作人')"
          width="134"
        />
        <el-table-column
          :formatter="(r: Audit) => auditNames[r.action] || r.action"
          :label="t('动作', '動作')"
          min-width="185"
        /><el-table-column :label="t('对象', '對象')" min-width="185"
          ><template #default="{ row }"
            >{{ auditNames[row.entity] || row.entity }} #{{
              row.entityId
            }}</template
          ></el-table-column
        >
        <el-table-column
          :formatter="(r: Audit) => auditSummary(r)"
          :label="t('变更摘要', '變更摘要')"
          min-width="165"
          show-overflow-tooltip
        />
        <el-table-column :label="t('操作时间', '操作時間')" width="175"
          ><template #default="{ row }">{{
            time(row.createdAt)
          }}</template></el-table-column
        ></el-table
      >
      <el-pagination
        v-model:current-page="auditPage"
        :total="recent.length"
        layout="total,prev,pager,next"
      />
    </section>
    <el-drawer
      v-model="panel"
      size="min(720px,96vw)"
      :title="
        audit
          ? t('审计详情', '審計詳情')
          : active?.requestNo || t('登记异常', '登記異常')
      "
      :close-on-click-modal="false"
      destroy-on-close
    >
      <div class="form">
        <template v-if="audit"
          ><h3>
            {{ auditNames[audit.action] || audit.action }} · #{{ audit.id }}
          </h3>
          <p>{{ audit.displayName }} · {{ time(audit.createdAt) }}</p>
          <b
            >{{ auditNames[audit.entity] || audit.entity }} #{{
              audit.entityId
            }}</b
          >
          <p>{{ auditSummary(audit) }}</p>
          <details v-for="(raw, i) in [audit.beforeData, audit.afterData]">
            <summary>
              {{
                i
                  ? t("变更后", "變更後", "After")
                  : t("变更前", "變更前", "Before")
              }}
            </summary>
            <pre style="white-space: pre-wrap; overflow-wrap: anywhere">{{
              JSON.stringify(snapshot(raw), null, 2)
            }}</pre>
          </details></template
        >
        <template v-else>
          <p class="hint">
            {{
              t(
                "此处只记录异常和处理结论。原报价、采购单、排程和账目保持不变。",
                "此處只記錄異常和處理結論。原報價、採購單、排程和賬目保持不變。",
              )
            }}
          </p>
          <template v-if="active"
            ><el-tabs v-model="pane"
              ><el-tab-pane
                name="request"
                :label="t('申请单详情', '申請單詳情', 'Request')"
              >
                <h3>
                  {{ kinds[active.changeType] }}　<StatusTag
                    :status="active.status"
                    >{{ states[active.status] }}</StatusTag
                  >
                </h3>
                <b>{{ active.customerName }}</b>
                <p>
                  {{ t("申请人", "申請人") }} {{ active.requesterName }} ·
                  {{ time(active.createdAt) }}
                </p>
                <b>{{ active.summary }}</b>
                <p>{{ textOf(active) }}</p> </el-tab-pane
              ><el-tab-pane
                name="chain"
                :label="
                  t('关联原单链路快照', '關聯原單鏈路快照', 'Source documents')
                "
                ><p>{{ active.customerName }} · {{ active.requestNo }}</p>
                <div>
                  <template v-for="k in keys" :key="k"
                    ><p v-if="active[k]">
                      {{ labels[k] }} ·
                      <EntityLink
                        :module="dest[k]"
                        :id="k === 'poId' ? active.mrId : active[k]"
                        :number="original(active, k)"
                      /></p
                  ></template>
                </div>
              </el-tab-pane>
              <el-tab-pane
                name="reviews"
                :label="
                  t('审批与结案记录', '審批與結案記錄', 'Review & closure')
                "
              >
                <p v-if="active.invoiceId" class="hint">
                  {{
                    t(
                      "退款须由财务另行红冲，结案不会自动冲账。",
                      "退款須由財務另行紅沖，結案不會自動沖帳。",
                      "Finance must reverse the invoice separately.",
                    )
                  }}
                </p>
                <p v-for="r in reviews(active)">
                  {{ time(r.time) }} · {{ r.operator }} · {{ states[r.status] }}
                  {{ r.note }}
                </p>
                <p v-if="!active.reviewHistory && active.reviewedAt">
                  {{ t("处理人", "處理人") }} {{ active.reviewerName }} ·
                  {{ time(active.reviewedAt) }}<br />{{ active.resolutionNote }}
                </p>
                <template v-if="canReview"
                  ><el-select v-model="decision"
                    ><el-option
                      v-for="s in active.status === 'APPROVED'
                        ? ['CLOSED']
                        : ['APPROVED', 'REJECTED']"
                      :key="s"
                      :label="states[s]"
                      :value="s"
                  /></el-select>
                  <el-input
                    v-model="note"
                    type="textarea"
                    :rows="4"
                    maxlength="1000"
                    show-word-limit
                    :placeholder="
                      t('填写处理结论（必填）', '填寫處理結論（必填）')
                    " /></template></el-tab-pane></el-tabs
          ></template>
          <template v-else>
            <el-select v-model="type" @change="reference = ''"
              ><el-option
                v-for="(name, k) in kinds"
                :key="k"
                :label="name"
                :value="k"
                :disabled="
                  !sources.some(
                    (s) => (s.kind === 'invoiceId') === (k === 'REFUND'),
                  )
                "
            /></el-select>
            <el-select
              filterable
              v-model="reference"
              :placeholder="t('搜索并选择原单', '搜尋並選擇原單')"
              ><el-option
                v-for="s in options"
                :key="sourceKey(s)"
                :value="sourceKey(s)"
                :label="labels[s.kind] + ' · ' + s.number"
            /></el-select>
            <el-input
              v-model="summary"
              :placeholder="t('异常摘要（必填）', '異常摘要（必填）')"
              maxlength="250"
            />
            <el-input
              v-model="description"
              type="textarea"
              :rows="5"
              maxlength="3000"
              show-word-limit
              :placeholder="
                t(
                  '说明原因、原型号及预期处理方式',
                  '說明原因、原型號及預期處理方式',
                )
              "
            /> </template
        ></template>
      </div>
      <template #footer
        ><el-button
          v-if="
            !audit &&
            (!active ? access.changesWrite : canReview && pane === 'reviews')
          "
          type="primary"
          :loading="busy"
          :disabled="active ? !note.trim() : !chosen || !summary.trim()"
          @click="save"
          >{{
            active ? t("记录结论", "記錄結論") : t("提交申请", "提交申請")
          }}</el-button
        ></template
      >
    </el-drawer>
  </div>
</template>
<style scoped>
.grid .stat b.attention {
  color: var(--el-color-danger);
}
.reports {
  font-variant-numeric: tabular-nums;
}
.head,
.stat {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.head {
  margin-bottom: 16px;
}
.head :deep(.el-tabs__header) {
  margin: 0;
}
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(310px, 100%), 1fr));
  gap: 16px;
}
.grid.diagrams {
  grid-template-columns: repeat(auto-fit, minmax(min(400px, 100%), 1fr));
}
.diagrams > .work-list:only-child {
  grid-column: 1/-1;
}
.diagrams progress {
  accent-color: var(--ec-brand, #0f6b5e);
  height: 9px;
  border: 0;
  border-radius: 9px;
  overflow: hidden;
}
.diagrams progress::-webkit-progress-bar {
  background: var(--el-fill-color);
}
.diagrams progress::-webkit-progress-value {
  background: var(--ec-brand, #0f6b5e);
  border-radius: 9px;
}
.grid .work-list {
  margin: 0;
  padding: 20px;
}
.stat {
  padding: 11px 0;
  border-top: 1px solid var(--el-border-color-lighter);
  color: var(--ec-muted);
  font-size: 14px;
}
.stat b {
  color: var(--ec-ink);
  overflow-wrap: anywhere;
  text-align: right;
}
h3 {
  font-size: 16px;
  margin: 0 0 15px;
}
.form {
  display: grid;
  gap: 16px;
  overflow-wrap: anywhere;
}
.form p {
  margin: 0;
  white-space: pre-wrap;
  line-height: 1.7;
}
.hint {
  background: var(--ec-brand-soft);
  color: var(--ec-brand-text);
  padding: 14px;
  border-radius: 8px;
}
.reports :deep(.metrics strong) {
  overflow-wrap: anywhere;
  font-size: clamp(20px, 1.7vw, 28px);
}
</style>
