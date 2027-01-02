<script setup lang="ts">
import CsvExport from "../components/CsvExport.vue";
import EntityLink from "../components/EntityLink.vue";
import {
  route,
  openEntity,
  syncDrawer,
  onPageRefresh,
  type Related,
} from "../navigation";
import { computed, onMounted, ref, watch } from "vue";
import {
  ElSwitch,
  ElPagination,
  ElButton,
  ElInput,
  ElDialog,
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
onPageRefresh(() => load());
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
type Ticket = {
  id: number;
  number: string;
  status: string;
  customer: string;
  area: string;
  kind: string;
  unsignedSr: number;
  missingMaintenance: number;
};
const info = ref<{
  areas: string[];
  tickets: Ticket[];
  conversion: {
    customerId: number;
    name: string;
    won: number;
    offers: number;
  }[];
}>();
const tickets = computed(() => info.value?.tickets || []),
  detailRows = ref<Ticket[]>(),
  caption = ref("");
const rate = (n: number, total: number) =>
  total ? ((n * 100) / total).toFixed(1) + "%" : "0%";
const conversionRate = computed(() => {
  const a = info.value?.conversion || [];
  return rate(
    a.reduce((n, r) => n + Number(r.won), 0),
    a.reduce((n, r) => n + Number(r.offers), 0),
  );
});
const trouble = computed(() => [
  {
    name: t("未完工", "未完工", "Unfinished"),
    rows: tickets.value.filter((r) => r.status !== "COMPLETED"),
  },
  {
    name: t("SR 欠签名", "SR 欠簽名", "Unsigned SR"),
    rows: tickets.value.filter((r) => r.unsignedSr),
  },
  {
    name: t("保养类型未填", "保養類型未填", "Maintenance type missing"),
    rows: tickets.value.filter((r) => r.missingMaintenance),
  },
]);
const cards = computed(() => [
  {
    title: t("工单总数", "工單總數", "Orders"),
    count: tickets.value.length,
    code: "total",
  },
  {
    title: t("完工率", "完工率", "Completion"),
    count: rate(
      tickets.value.filter((r) => r.status === "COMPLETED").length,
      tickets.value.length,
    ),
    code: "done",
  },
  {
    title: t("报价中单率", "報價中單率", "Quote win rate"),
    count: conversionRate.value,
    code: "quote",
  },
  {
    title: t("待跟进异常", "待跟進異常", "Outstanding"),
    count: new Set(trouble.value.flatMap((g) => g.rows.map((r) => r.id))).size,
    code: "exception",
  },
]);
function drill(name: string, rows: Ticket[]) {
  caption.value = name;
  detailRows.value = rows;
}
function jump(code: string) {
  if (code === "quote") {
    document.querySelector("#conversion")?.scrollIntoView();
    return;
  }
  drill(
    cards.value.find((x) => x.code === code)?.title || "",
    tickets.value.filter(
      (r) =>
        code === "total" ||
        (code === "done"
          ? r.status === "COMPLETED"
          : r.status !== "COMPLETED" || r.unsignedSr || r.missingMaintenance),
    ),
  );
}
const unknownAreas = computed(() =>
  tickets.value.filter(
    (r) => !info.value?.areas.some((area) => areaKey(area) === areaKey(r.area)),
  ),
);
function areaKey(value: string) {
  const normalized = String(value || "")
    .trim()
    .replaceAll("區", "区")
    .replace(/\s+/g, "")
    .toLowerCase();
  const aliases: Record<string, string> = {
    AREA1: "area1",
    HK: "area1",
    港島: "area1",
    港岛: "area1",
    港島区: "area1",
    港岛区: "area1",
    香港: "area1",
    香港島: "area1",
    香港岛: "area1",
    "1区": "area1",
    AREA2: "area2",
    KLN: "area2",
    九龍: "area2",
    九龙: "area2",
    九龍区: "area2",
    九龙区: "area2",
    "2区": "area2",
    AREA3: "area3",
    NT: "area3",
    新界: "area3",
    "3区": "area3",
    AREA4: "area4",
    "4区": "area4",
    AREA5: "area5",
    "5区": "area5",
    AREA6: "area6",
    "6区": "area6",
    AREA7: "area7",
    "7区": "area7",
    AREA7A: "area7a",
    "7A区": "area7a",
    AREA8: "area8",
    "8区": "area8",
  };
  return aliases[normalized.toUpperCase()] || normalized;
}
function areaName(value: string) {
  const canonical =
    info.value?.areas.find((area) => areaKey(area) === areaKey(value)) || value;
  return simple.value
    ? canonical.replaceAll("區", "区").replaceAll("軟件組", "软件组")
    : canonical;
}
function distribution(key: "status" | "kind" | "area") {
  const groups = new Map<string, Ticket[]>();
  if (key === "area")
    for (const area of info.value?.areas || []) groups.set(area, []);
  for (const r of tickets.value) {
    const name =
      key === "kind"
        ? orderTypeKey(r.kind)
        : key === "area"
          ? info.value?.areas.find((area) => areaKey(area) === areaKey(r.area)) || r.area
          : r[key];
    if (key === "area" && !groups.has(name)) continue;
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name)!.push(r);
  }
  return Array.from(groups, ([name, rows]) => ({
    name:
      key === "area"
        ? areaName(name)
        : key === "kind"
          ? orderTypeLabel(name)
          : label(name, simple.value),
    rows,
  }));
}
function orderTypeKey(code: string) {
  const type = code.toUpperCase();
  if (type === "MP" || type === "M+P") return "MP";
  if (["P", "P_NORMAL", "P_INSTANT", "CM", "INSPECTION"].includes(type)) return "P";
  return type;
}
function orderTypeLabel(code: string) {
  if (code === "M") return t("M（保养）", "M（保養）", "M (Maintenance)");
  if (code === "MP")
    return t("M+P（保养+维修）", "M+P（保養+維修）", "M+P (Maintenance + Repair)");
  if (code === "P") return t("P（维修）", "P（維修）", "P (Repair)");
  return label(code, simple.value);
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
      (!status.value || status.value === c.status) &&
      matches([c.requestNo, c.summary, refs(c)].join(" ")),
  ),
);
import { auditNames } from "../auditNames";
function changeName(code: string) {
  return kinds.value[code] || t("其他变更", "其他變更");
}
const auditDisplayNames = computed<Record<string, string>>(() => ({
  ...auditNames.value,
  ...states.value,
  ...kinds.value,
  ACTIVE: t("启用", "啟用"),
  DISABLED: t("停用", "停用"),
  RESIGNED: t("已离职", "已離職"),
  ADMIN: t("管理员", "管理員"),
  CR: t("客户关系部", "客戶關係部"),
  PUR: t("采购部", "採購部"),
  BOSS: t("管理层", "管理層"),
  CS: t("客服", "客服"),
  FINANCE: t("财务", "財務"),
  QUOTER: t("报价", "報價"),
  SUPERVISOR: t("主管", "主管"),
  TECHNICIAN: t("师傅", "師傅"),
  TENDER: t("标书", "標書"),
  WAREHOUSE: t("仓管", "倉管"),
  BANK: t("银行", "銀行"),
  CASH: t("现金", "現金"),
  CHEQUE: t("支票", "支票"),
  FIELD: t("现场收款", "現場收款"),
  CARD: t("刷卡", "刷卡"),
  OTHER: t("其他", "其他"),
  RECEIVED: t("已交款", "已交款"),
  INVOICE: t("发票", "發票"),
  PAYMENT: t("收款", "收款"),
  SR: t("服务单", "服務單"),
  CP: t("完工纸", "完工紙"),
  HKD: "HK$",
  PO: "PO",
  MR: "MR",
}));
const auditFields = computed<Record<string, string>>(() => ({
  action: t("操作", "操作"),
  amount: t("金额", "金額"),
  channel: t("收款渠道", "收款渠道"),
  contractId: t("合同编号", "合約編號"),
  createdAt: t("建立时间", "建立時間"),
  customerId: t("客户编号", "客戶編號"),
  customerName: t("客户", "客戶"),
  displayName: t("姓名", "姓名"),
  dueDate: t("到期日", "到期日"),
  email: t("邮箱", "電郵"),
  employeeNo: t("工号", "工號"),
  enabled: t("启用", "啟用"),
  entity: t("对象", "對象"),
  entityId: t("对象编号", "對象編號"),
  invoiceNo: t("发票号", "發票號"),
  login: t("账号", "帳號"),
  managerId: t("直属主管", "直屬主管"),
  orderId: t("工单编号", "工單編號"),
  paymentTerms: t("数期", "數期"),
  phone: t("电话", "電話"),
  quotationId: t("报价编号", "報價編號"),
  referenceNo: t("流水号", "流水號"),
  regionCode: t("所属区域", "所屬區域"),
  role: t("角色", "角色"),
  sourceType: t("来源", "來源"),
  status: t("状态", "狀態"),
  employmentStatus: t("任职状态", "任職狀態"),
  updatedAt: t("更新时间", "更新時間"),
  workOrderId: t("工单编号", "工單編號"),
}));
function actionName(code: string) {
  return auditDisplayNames.value[code] || auditLabel(code, "action");
}
function entityName(code: string) {
  return auditDisplayNames.value[code] || auditLabel(code, "entity");
}
function auditFieldName(code: string) {
  return (
    auditFields.value[code] ||
    code.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/_/g, " ")
  );
}
function readableAuditValue(field: string, value: unknown): unknown {
  if (value == null) return "—";
  if (typeof value === "boolean")
    return field === "enabled"
      ? value
        ? t("启用", "啟用")
        : t("停用", "停用")
      : value
        ? t("是", "是")
        : t("否", "否");
  if (typeof value === "number") return value;
  if (Array.isArray(value))
    return value.map((item) => readableAuditValue(field, item));
  if (typeof value === "object")
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([key, item]) => [
        auditFieldName(key),
        readableAuditValue(key, item),
      ]),
    );
  const text = String(value);
  if (field === "regionCode") {
    const regions: Record<string, string> = {
      HK: t("香港", "香港"),
      KLN: t("九龙", "九龍"),
      NT: t("新界", "新界"),
    };
    if (regions[text]) return regions[text];
  }
  const displayName =
    auditDisplayNames.value[text] || auditDisplayNames.value[text.toUpperCase()];
  if (displayName) return displayName;
  if (/status$/i.test(field)) {
    const statusLabel = label(text, simple.value);
    if (statusLabel !== text) return statusLabel;
  }
  return /^[A-Z][A-Z0-9_]*$/.test(text) || /^[a-z][a-z0-9]*_[a-z0-9_]+$/.test(text)
    ? t("其他", "其他")
    : text;
}
function auditSnapshot(raw?: string) {
  const value = snapshot(raw);
  return value == null
    ? "—"
    : JSON.stringify(readableAuditValue("", value), null, 2);
}
function resetFilters() {
  query.value = "";
  status.value = "";
  changePage.value = 1;
  auditPage.value = 1;
}
const auditFieldNames = computed<Record<string, string>>(() => ({
  id: t("编号", "編號", "ID"),
  status: t("状态", "狀態", "Status"),
  name: t("名称", "名稱", "Name"),
  contact: t("联系人", "聯絡人", "Contact"),
  phone: t("电话", "電話", "Phone"),
  address: t("地址", "地址", "Address"),
  region: t("区域", "區域", "Region"),
  enabled: t("启用状态", "啟用狀態", "Enabled"),
  contract_id: t("合同编号", "合約編號", "Contract ID"),
  contractId: t("合同编号", "合約編號", "Contract ID"),
  customer_id: t("客户", "客戶", "Customer"),
  customerId: t("客户", "客戶", "Customer"),
  customer_name: t("客户名称", "客戶名稱", "Customer name"),
  customerName: t("客户名称", "客戶名稱", "Customer name"),
  call_no: t("CALL 编号", "CALL 編號", "CALL number"),
  callNo: t("CALL 编号", "CALL 編號", "CALL number"),
  mrId: t("MR 编号", "MR 編號", "MR number"),
  eca_code: t("EC 合同编号", "EC 合約編號", "EC contract number"),
  ecaCode: t("EC 合同编号", "EC 合約編號", "EC contract number"),
  call_type: t("CALL 类型", "CALL 類型", "CALL type"),
  callType: t("CALL 类型", "CALL 類型", "CALL type"),
  priority: t("优先级", "優先級", "Priority"),
  description: t("问题描述", "問題描述", "Description"),
  reject_reason: t("拒绝原因", "拒絕原因", "Rejection reason"),
  rejectReason: t("拒绝原因", "拒絕原因", "Rejection reason"),
  amount: t("金额", "金額", "Amount"),
  total_amount: t("总金额", "總金額", "Total amount"),
  totalAmount: t("总金额", "總金額", "Total amount"),
  quantity: t("数量", "數量", "Quantity"),
  qty: t("数量", "數量", "Quantity"),
  sku_code: t("物料编号", "物料編號", "SKU"),
  skuCode: t("物料编号", "物料編號", "SKU"),
  item_name: t("物料名称", "物料名稱", "Item name"),
  itemName: t("物料名称", "物料名稱", "Item name"),
  on_hand_qty: t("实存量", "實存量", "On hand"),
  onHandQty: t("实存量", "實存量", "On hand"),
  reserved_qty: t("预留量", "預留量", "Reserved"),
  reservedQty: t("预留量", "預留量", "Reserved"),
  ordered_qty: t("订购量", "訂購量", "Ordered quantity"),
  orderedQty: t("订购量", "訂購量", "Ordered quantity"),
  received_qty: t("收货量", "收貨量", "Received quantity"),
  receivedQty: t("收货量", "收貨量", "Received quantity"),
  issued_qty: t("领料量", "領料量", "Issued quantity"),
  issuedQty: t("领料量", "領料量", "Issued quantity"),
  returned_qty: t("退仓量", "退倉量", "Returned quantity"),
  returnedQty: t("退仓量", "退倉量", "Returned quantity"),
  unit_price: t("单价", "單價", "Unit price"),
  unitPrice: t("单价", "單價", "Unit price"),
  supplier_name: t("供应商", "供應商", "Supplier"),
  supplierName: t("供应商", "供應商", "Supplier"),
  remark: t("备注", "備註", "Remark"),
  note: t("备注", "備註", "Note"),
  reason: t("原因", "原因", "Reason"),
  files: t("附件", "附件", "Files"),
  display_name: t("显示名称", "顯示名稱", "Display name"),
  displayName: t("显示名称", "顯示名稱", "Display name"),
  login: t("登录账号", "登入帳號", "Login"),
  region_code: t("区域编号", "區域編號", "Region code"),
  regionCode: t("区域编号", "區域編號", "Region code"),
  contract_no: t("合同编号", "合約編號", "Contract number"),
  contractNo: t("合同编号", "合約編號", "Contract number"),
  order_no: t("工单编号", "工單編號", "Work order number"),
  orderNo: t("工单编号", "工單編號", "Work order number"),
  order_type: t("工单类型", "工單類型", "Order type"),
  orderType: t("工单类型", "工單類型", "Order type"),
  mr_no: t("MR 编号", "MR 編號", "MR number"),
  mrNo: t("MR 编号", "MR 編號", "MR number"),
  po_no: t("采购单编号", "採購單編號", "PO number"),
  poNo: t("采购单编号", "採購單編號", "PO number"),
  quote_no: t("报价单编号", "報價單編號", "Quote number"),
  quoteNo: t("报价单编号", "報價單編號", "Quote number"),
  invoice_no: t("发票编号", "發票編號", "Invoice number"),
  invoiceNo: t("发票编号", "發票編號", "Invoice number"),
  source_type: t("来源类型", "來源類型", "Source type"),
  sourceType: t("来源类型", "來源類型", "Source type"),
  source_id: t("来源编号", "來源編號", "Source ID"),
  sourceId: t("来源编号", "來源編號", "Source ID"),
  release_id: t("放行批次", "放行批次", "Release batch"),
  releaseId: t("放行批次", "放行批次", "Release batch"),
  batch_no: t("批次编号", "批次編號", "Batch number"),
  batchNo: t("批次编号", "批次編號", "Batch number"),
  issued_to: t("领料人", "領料人", "Issued to"),
  issuedTo: t("领料人", "領料人", "Issued to"),
  issued_by: t("发料人", "發料人", "Issued by"),
  issuedBy: t("发料人", "發料人", "Issued by"),
  blocked_reason: t("阻塞原因", "阻塞原因", "Blocked reason"),
  blockedReason: t("阻塞原因", "阻塞原因", "Blocked reason"),
  group_id: t("组合编号", "組合編號", "Group ID"),
  groupId: t("组合编号", "組合編號", "Group ID"),
  visit_no: t("期次", "期次", "Visit number"),
  visitNo: t("期次", "期次", "Visit number"),
  start_date: t("开始日期", "開始日期", "Start date"),
  startDate: t("开始日期", "開始日期", "Start date"),
  end_date: t("结束日期", "結束日期", "End date"),
  endDate: t("结束日期", "結束日期", "End date"),
  j_number: t("政府编号", "政府編號", "J number"),
  jNumber: t("政府编号", "政府編號", "J number"),
  customer_type: t("客户类型", "客戶類型", "Customer type"),
  customerType: t("客户类型", "客戶類型", "Customer type"),
}));
function auditLabel(code: string, kind: "action" | "entity") {
  const mapped = auditNames.value[code];
  return `${mapped || (kind === "action" ? t("动作", "動作", "Action") : t("对象", "對象", "Entity"))}（${code}）`;
}
function auditFieldLabel(code: string) {
  const normalized = code.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase());
  return auditFieldNames.value[code] || auditFieldNames.value[normalized] || t("其他字段", "其他欄位", "Other field");
}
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
  const show = (field: string, x: unknown) => {
    const value = readableAuditValue(field, x);
    return typeof value === "string" ? value : JSON.stringify(value);
  };
  const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(
    (k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]),
  );
  const changes = keys.flatMap((k) => {
    const from = show(k, a[k]);
    const to = show(k, b[k]);
    return from === to
      ? []
      : [auditFieldLabel(k) + " · " + from.slice(0, 80) + " → " + to.slice(0, 80)];
  });
  return (
    [
      log.note,
      ...changes.slice(0, 5),
    ]
      .filter(Boolean)
      .join(" / ") ||
    actionName(log.action)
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
        actionName(l.action),
        entityName(l.entity),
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
</script>
<template>
  <div class="reports">
    <section class="head work-list">
      <div class="work-tabs-toolbar">
      <el-tabs v-model="tab" @tab-change="resetFilters"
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
      <div v-if="tab === 'changes' && access.changes" class="work-actions reports-tab-actions">
        <CsvExport
          name="异常变更"
          :rows="
            filtered.map((c) => ({
              ...c,
              refs: refs(c),
              changeTypeName: changeName(c.changeType),
              statusName: states[c.status] || t('其他状态', '其他狀態'),
            }))
          "
          columns="申请=requestNo 客户=customerName 原单=refs 摘要=summary 类型=changeTypeName 状态=statusName 申请人=requesterName 时间=createdAt"
        />
        <el-button
          type="primary"
          v-if="access.changesWrite"
          @click="inspect()"
          >{{ t("＋ 登记异常", "＋ 登記異常") }}</el-button
        >
      </div>
      <div v-else-if="tab === 'audit' && access.audit" class="work-actions reports-tab-actions">
        <CsvExport
          name="审计日志"
          :rows="
            recent.map((l) => ({
              ...l,
              actionName: actionName(l.action),
              entityName: entityName(l.entity),
              summary: auditSummary(l),
            }))
          "
          columns="时间=createdAt 操作人=displayName 动作=actionName 对象=entityName 编号=entityId 变更摘要=summary"
        />
      </div>
      </div>
    </section>
    <template v-if="tab === 'stats'">
      <Metrics :items="cards" @update:model-value="jump" />
      <div v-if="info" class="bi">
        <section class="work-list" v-for="k in ['status', 'kind'] as const">
          <h3>
            {{
              k === "status"
                ? t("工单状态", "工單狀態", "Order status")
                : t("工单类型", "工單類型", "Order type")
            }}
          </h3>
          <button
            class="bar"
            v-for="g in distribution(k)"
            @click="drill(g.name, g.rows)"
          >
            {{ g.name }}
            <i :style="{ width: rate(g.rows.length, tickets.length) }"></i
            ><b>{{ g.rows.length }}</b>
          </button>
        </section>
        <section class="work-list wide">
          <h3>
            {{ t("工程区分布", "工程區分布", "Engineering areas") }} ·
            {{ info.areas.length }}
          </h3>
          <el-button
            v-if="unknownAreas.length"
            link
            @click="
              drill(
                t('工程区待确认', '工程區待確認', 'Unmapped areas'),
                unknownAreas,
              )
            "
            >{{ t("工程区待确认", "工程區待確認", "Unmapped areas") }} ·
            {{ unknownAreas.length }}</el-button
          >
          <div class="areas">
            <button
              v-for="g in distribution('area')"
              @click="drill(g.name, g.rows)"
            >
              {{ g.name }} <b>{{ g.rows.length }}</b>
            </button>
          </div>
        </section>
        <section class="work-list wide">
          <h3>{{ t("待结清项目", "待結清項目", "Outstanding") }}</h3>
          <el-button round v-for="g in trouble" @click="drill(g.name, g.rows)"
            >{{ g.name }} · {{ g.rows.length }}</el-button
          >
        </section>
        <section id="conversion" class="work-list wide">
          <h3>
            {{ t("客户报价转化率", "客戶報價轉化率", "Customer conversion") }} ·
            {{ conversionRate }}
          </h3>
          <el-table :data="paged(info.conversion, conversionPage)"
            ><el-table-column :label="t('客户', '客戶', 'Customer')"
              min-width="200" ><template #default="{ row }"
                ><el-button
                  link
                  type="primary"
                  @click="openEntity('registry', row.customerId)"
                  >{{ row.name }}</el-button
                ></template
              ></el-table-column
            ><el-table-column
              prop="offers"
              :label="t('报价', '報價', 'Quotes')"
            min-width="120" /><el-table-column
              prop="won"
              :label="t('中单', '中單', 'Won')"
            min-width="120" /><el-table-column
              :label="t('转化率 (%)', '轉化率 (%)', 'Conversion (%)')"
              min-width="130" ><template #default="{ row }">{{
                rate(row.won, row.offers)
              }}</template></el-table-column
            ></el-table
          ><el-pagination
            v-model:current-page="conversionPage"
            :total="info.conversion.length"
            layout="prev,pager,next"
          />
        </section>
      </div>
      <el-dialog
        class="ec-dialog-md"
        :title="caption"
        :model-value="!!detailRows"
        @close="detailRows = undefined"
        ><el-table
          :data="detailRows"
          @row-click="(r) => access.dispatch && openEntity('dispatch', r.id)"
          ><el-table-column
            prop="number"
            :label="t('工单', '工單', 'Order')"
          min-width="170" /><el-table-column
            prop="customer"
            :label="t('客户', '客戶', 'Customer')"
          min-width="200" /><el-table-column :label="t('状态', '狀態', 'Status')"
            min-width="105" ><template #default="{ row }">{{
              label(row.status, simple)
            }}</template></el-table-column
          ></el-table
        ><template #footer
          ><el-button @click="detailRows = undefined">{{
            t("关闭", "關閉")
          }}</el-button></template
        ></el-dialog
      ></template
    >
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
        <el-button @click="resetFilters">{{ t("重置", "重設") }}</el-button>
      </div>
      <el-table :data="paged(filtered, changePage)" @row-click="inspect"
        ><el-table-column :label="t('状态', '狀態')" width="100"
          min-width="105" ><template #default="{ row }"
            ><StatusTag :status="row.status">{{
              states[row.status] || t("其他状态", "其他狀態")
            }}</StatusTag></template
          ></el-table-column
        ><el-table-column
          prop="customerName"
          :label="t('客户', '客戶')"
          min-width="200"
          show-overflow-tooltip
        /><el-table-column
          prop="requesterName"
          :label="t('申请人', '申請人')"
          width="88"
          show-overflow-tooltip
        min-width="120" /><el-table-column
          prop="requestNo"
          :label="t('变更编号', '變更編號')"
          min-width="170"
          show-overflow-tooltip
        />
        <el-table-column :label="t('类型', '類型')" width="95" show-overflow-tooltip
          min-width="120" ><template #default="{ row }">{{
            changeName(row.changeType)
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
          min-width="120"
          show-overflow-tooltip
        />
        <el-table-column :label="t('申请时间', '申請時間')" width="162" show-overflow-tooltip
          min-width="162" ><template #default="{ row }">{{
            time(row.createdAt)
          }}</template></el-table-column
        >
        <el-table-column width="110" :label="t('操作')"
          fixed="right" min-width="110"><template #default="{ row }"
            ><div class="ec-table-actions">
              <el-button link type="primary" @click.stop="inspect(row as Change)">{{
                t("详情", "詳情", "Details")
              }}</el-button>
            </div></template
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
        <el-button @click="resetFilters">{{ t("重置", "重設") }}</el-button>
      </div>
      <el-table :data="paged(recent, auditPage)" @row-click="showLog"
        ><el-table-column prop="id" label="ID" width="76" min-width="120"/><el-table-column
          prop="displayName"
          :label="t('操作人')"
          width="120"
          show-overflow-tooltip
        min-width="120" />
        <el-table-column
          :formatter="(r: Audit) => actionName(r.action)"
          :label="t('动作', '動作')"
          min-width="150"
          show-overflow-tooltip
        /><el-table-column :label="t('对象', '對象')" min-width="160" show-overflow-tooltip
          ><template #default="{ row }"
            >{{ entityName(row.entity) }} #{{
              row.entityId
            }}</template
          ></el-table-column
        >
        <el-table-column
          :formatter="(r: Audit) => auditSummary(r)"
          :label="t('变更摘要', '變更摘要')"
          min-width="210"
          show-overflow-tooltip
        />
        <el-table-column :label="t('操作时间', '操作時間')" width="165" show-overflow-tooltip
          min-width="165" ><template #default="{ row }">{{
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
    <el-dialog
      v-model="panel"
      class="ec-dialog-lg"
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
            {{ actionName(audit.action) }} · #{{ audit.id }}
          </h3>
          <p>{{ audit.displayName }} · {{ time(audit.createdAt) }}</p>
          <b
            >{{ entityName(audit.entity) }} #{{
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
              auditSnapshot(raw)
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
                  {{ changeName(active.changeType) }}　<StatusTag
                    :status="active.status"
                    >{{ states[active.status] || t("其他状态", "其他狀態") }}</StatusTag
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
                  {{ time(r.time) }} · {{ r.operator }} ·
                  {{ states[r.status] || t("其他状态", "其他狀態") }}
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
            <label class="reports-form-field">
              <span>{{ t("异常类型", "異常類型", "Exception type") }}</span>
              <el-select style="width: 100%" v-model="type" @change="reference = ''"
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
            </label>
            <label class="reports-form-field">
              <span>{{ t("关联原单", "關聯原單", "Related record") }}</span>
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
            </label>
            <label class="reports-form-field">
              <span>{{ t("异常摘要", "異常摘要", "Summary") }}</span>
              <el-input
              v-model="summary"
              :placeholder="t('异常摘要（必填）', '異常摘要（必填）')"
              maxlength="250"
              />
            </label>
            <label class="reports-form-field">
              <span>{{ t("详细说明", "詳細說明", "Details") }}</span>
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
              />
            </label> </template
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
    </el-dialog>
  </div>
</template>
<style scoped>
.reports :deep(.el-table) {
  width: 100%;
  table-layout: fixed;
}
.reports :deep(.el-table th .cell) {
  white-space: nowrap;
}
.bi {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px;
}
.wide {
  grid-column: 1/-1;
}
.bi h3 {
  margin: 0 0 12px;
}
.areas {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 6px;
}
.bi button:not(.el-button) {
  background: var(--el-fill-color-light);
  border: 0;
  border-radius: 7px;
  padding: 9px;
  color: inherit;
  cursor: pointer;
  overflow-wrap: anywhere;
}
.bi b {
  color: var(--el-color-primary);
  margin-left: 6px;
}
.bar {
  width: 100%;
  display: grid;
  grid-template-columns: 120px 1fr 40px;
  align-items: center;
  margin-bottom: 4px;
  text-align: left;
}
.bar i {
  background: var(--el-color-primary);
  height: 7px;
  border-radius: 6px;
}
.bi button:hover {
  outline: 1px solid var(--el-color-primary);
}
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
.work-tabs-toolbar {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}
.reports-tab-actions {
  margin-left: auto;
  justify-content: flex-end;
}
.reports-form-field {
  display: grid;
  gap: 6px;
  color: var(--ec-muted);
  font-size: 13px;
}
.reports-form-field .el-select,
.reports-form-field .el-input {
  width: 100%;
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
