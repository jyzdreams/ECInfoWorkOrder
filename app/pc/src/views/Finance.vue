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
  ElPagination,
  ElButton,
  ElTag,
  ElEmpty,
  ElTable,
  ElTableColumn,
  ElDialog,
  ElInput,
  ElSelect,
  ElOption,
  ElCheckbox,
  ElDatePicker,
  ElTabs,
  ElTabPane,
  ElMessage,
  ElDrawer,
} from "element-plus";
import { api } from "../../../shared/api";
import { t } from "../language";
import {
  money,
  cents,
  valid,
  type Entry,
  type Ledger,
  type Target,
  type Docs,
  type Option,
} from "../types/finance";
import ExcelImport from "../components/ExcelImport.vue";
import { ElMessageBox } from "element-plus";
import CompletionDetails from "../components/CompletionDetails.vue";
import OperationLog from "../components/OperationLog.vue";
import ECPrintLetterhead from "../components/ECPrintLetterhead.vue";
import StatusTag from "../../../shared/StatusTag.vue";
import DetailDrawerHeader, {
  drawerWidthOf,
  type DrawerSizeMode,
} from "../components/DetailDrawerHeader.vue";
import logo from "../../../shared/logo_ecinfo.svg";
import { today } from "../../../shared/field";
type Pending = {
  customerId: number;
  sourceDate: string;
  terms: string;
  serviceStart?: string;
  serviceEnd?: string;
  frequency?: string;
  periodId?: number;
  dueDate?: string;
  contractId: number;
  contractNo: string;
  customerName: string;
  quotationId?: number;
  orderId?: number;
  number: string;
  source: string;
  referenceAmount: string | null;
  issued: string;
  remaining: string | null;
  missingDocs: boolean;
  itemsJson?: string;
};
const pending = ref<Pending[]>([]),
  source = ref<Pending>(),
  state = ref(""),
  range = ref<string[]>([]),
  preview = ref(false);
function sourceName(code: string) {
  const labels: Record<string, string> = {
    P_NORMAL: t("维修", "維修"),
    P_INSTANT: t("即时维修", "即時維修"),
    INSPECTION: t("检修", "檢修"),
    MP: "M+P",
    PERIOD: t("保养账期", "保養帳期"),
  };
  return labels[code] || code;
}
function line(name = "", price = "") {
  return { name, model: "", qty: "1", unit: "", unitPrice: price };
}
type Line = ReturnType<typeof line>;
function subtotal(l: Line) {
  if (
    !/^\d{1,9}(\.\d{1,3})?$/.test(l.qty) ||
    !/^\d{1,16}(\.\d{1,2})?$/.test(l.unitPrice)
  )
    return 0n;
  return (
    (BigInt(Math.round(Number(l.qty) * 1000)) * cents(String(l.unitPrice)) +
      500n) /
    1000n
  );
}
function decimal(n: bigint) {
  return String(n / 100n) + "." + String(n % 100n).padStart(2, "0");
}
const total = computed(() =>
  decimal(bill.value.items.reduce((s, l) => s + subtotal(l), 0n)),
);
const customer = ref(""),
  sourceType = ref(""),
  missing = ref(""),
  profileFilter = ref(""),
  page = ref(1),
  pane = ref("basic"),
  displayDate = ref("");
const bank =
  (import.meta as ImportMeta & { env: Record<string, string> }).env
    .VITE_EC_BANK_ACCOUNT || "________________";
const filtered = computed(() =>
  pending.value.filter(
    (p) =>
      within(p.remaining) &&
      (!range.value?.length ||
        (p.sourceDate >= range.value[0] && p.sourceDate <= range.value[1])) &&
      (!customer.value || customer.value === p.customerName) &&
      (!sourceType.value || sourceType.value === p.source) &&
      (!missing.value || p.missingDocs === (missing.value === "missing")) &&
      has([p.number, p.contractNo, p.customerName, p.source].join(" ")),
  ),
);
const fmt = (n: string | null) =>
  n === null ? t("待核价", "待核價") : money(n);
async function issue(p: Pending) {
  await start();
  source.value = p;
  const f = bill.value;
  f.contractId = p.contractId;
  f.billTo = p.customerName;
  f.missingDocs = p.missingDocs;
  f.missingDescription = p.missingDocs
    ? t("未见服务单或完工纸", "未見服務單或完工紙")
    : "";
  f.invoiceNo =
    "INV-" +
    today().replaceAll("-", "") +
    "-" +
    crypto.randomUUID().slice(0, 8).toUpperCase();
  f.dueDate = today();
  f.jobCode = p.contractNo;
  const raw = p.itemsJson ? JSON.parse(p.itemsJson) : [];
  const rows: Line[] = raw.map((l: Record<string, string>) => ({
    name: l.itemName || l.model,
    model: l.model || "",
    unit: l.unit || "",
    qty: String(l.qty),
    unitPrice: String(l.unitPrice),
  }));
  f.items =
    rows.length &&
    p.remaining != null &&
    cents(p.issued) === 0n &&
    decimal(rows.reduce((s, l) => s + subtotal(l), 0n)) ===
      decimal(cents(p.remaining))
      ? rows
      : [line(p.number, p.remaining ?? "")];
  await change();
  if (p.dueDate) f.dueDate = p.dueDate;
  f.orderId = p.orderId;
  f.quotationId = p.quotationId;
  await check(p.contractId, p.orderId);
}
async function printInvoice() {
  const i = focus.value?.original;
  if (!i || busy.value) return;
  busy.value = true;
  try {
    if (type.value === "PAYMENT") {
      window.print();
      return;
    }
    const count = await api<number>("invoices/" + i.id + "/print", "POST");
    window.print();
    i.printCount = count;
    await history(i.id);
  } catch (e) {
    fail(e);
  } finally {
    busy.value = false;
  }
}
function inRange(i: Entry) {
  const date = (
    i.original.invoiceDate ||
    i.original.receivedAt ||
    i.original.createdAt
  ).slice(0, 10);
  return (
    (!state.value || i.totals.status === state.value) &&
    (!range.value?.length || (date >= range.value[0] && date <= range.value[1]))
  );
}
const props = defineProps<{ write: boolean }>();
const reversal = ref<Ledger["reversals"][number]>();
const showReversal = ref(false);
const ledger = ref<Ledger>(),
  busy = ref(false),
  loading = ref(false),
  query = ref(""),
  tab = ref("PENDING"),
  dueOnly = ref(false),
  open = ref(false),
  mode = ref<"issue" | "receive" | "detail">("detail"),
  focus = ref<Entry>(),
  type = ref<Target>("INVOICE"),
  red = ref(false);
function select(code: string) {
  selected.value = [];
  reset();
  state.value = "";
  range.value = [];
  dueOnly.value = code === "DUE";
  tab.value = dueOnly.value ? "INVOICE" : code;
  query.value = "";
}
const names = computed<Record<string, string>>(() => ({
  INVOICE: t("发票", "發票"),
  PAYMENT: t("收款"),
  ALLOCATION: t("分摊", "分攤"),
  UNPAID: t("未收"),
  PARTIAL: t("部分收款"),
  PAID: t("已结清", "已結清"),
  REVERSED: t("已红冲", "已紅沖"),
  CARD: t("信用卡", "信用卡", "Credit card"),
  OTHER: t("其他", "其他", "Other"),
  BANK: t("银行转账", "銀行轉賬"),
  FIELD: t("现场收款", "現場收款"),
  CASH: t("现金", "現金"),
  CHEQUE: t("支票"),
  PENDING: t("待交款"),
  CONFIRMED: t("已确认", "已確認"),
  RECEIVED: t("已交款", "已交款"),
}));
const exempt = computed(() =>
  t("已现场收款 · 免二次收款", "已現場收款 · 免二次收款"),
);
const has = (s: string) =>
  s.toLowerCase().includes(query.value.trim().toLowerCase());
const outstanding = computed(
  () =>
    ledger.value?.invoices.filter((i) => cents(i.totals.balance) > 0n) || [],
);
const list = computed(
  () =>
    (tab.value === "PAYMENT"
      ? ledger.value?.payments
      : dueOnly.value
        ? outstanding.value
        : ledger.value?.invoices
    )?.filter(
      (i) =>
        within(i.original.amount) &&
        (!customer.value || i.original.customerName === customer.value) &&
        inRange(i) &&
        (route().tab !== "handover" ||
          tab.value !== "PAYMENT" ||
          i.original.handoverStatus === "PENDING") &&
        has(
          [
            i.original.invoiceNo,
            i.original.customerName,
            i.original.channel,
            i.original.receiptNo,
            i.original.jobCode,
            i.original.referenceNo,
            i.original.orderId,
            i.original.contractId,
          ].join(" "),
        ),
    ) || [],
);
function numberOf(kind: string, id: number): string {
  if (kind === "ALLOCATION") {
    const a = ledger.value?.allocations.find(
      (a) => a.original.id === id,
    )?.original;
    if (a)
      return (
        numberOf("INVOICE", a.invoiceId!) +
        " / " +
        numberOf("PAYMENT", a.paymentId!)
      );
  }
  const all =
    kind === "INVOICE"
      ? ledger.value?.invoices
      : kind === "PAYMENT"
        ? ledger.value?.payments
        : ledger.value?.allocations;
  const o = all?.find((x) => x.original.id === id)?.original;
  return (
    o?.invoiceNo ||
    (o?.referenceNo
      ? (names.value[o.channel!] || o.channel) + " · " + o.referenceNo
      : "#" + id)
  );
}
const reversals = computed(
  () =>
    ledger.value?.reversals.filter((r) =>
      has(numberOf(r.targetType, r.targetId) + " " + r.reason),
    ) || [],
);
const links = computed(
  () =>
    ledger.value?.allocations.filter((a) =>
      type.value === "INVOICE"
        ? a.original.invoiceId === focus.value?.original.id
        : a.original.paymentId === focus.value?.original.id,
    ) || [],
);
const contracts = ref<Option[]>([]),
  orders = ref<Option[]>([]),
  quotes = ref<Option[]>([]),
  docs = ref<Docs>();
function fail(e: unknown) {
  const code = (e as { code?: string }).code || "NETWORK";
  const msg: Record<string, string> = {
    PERIOD_INVOICED: t("该期已开票", "該期已開票", "Period already invoiced"),
    ALLOC_DUP: t("该流水已分摊到此票", "該流水已分攤到此票"),
    ALLOC_LIMIT: t("超过可分摊余额", "超過可分攤餘額"),
    REVERSAL_LIMIT: t(
      "超过可冲金额，请先冲回相关分摊",
      "超過可沖金額，請先沖回相關分攤",
    ),
    INVOICE_DUP: t("发票号已存在", "發票號已存在"),
    PAYMENT_DUP: t("渠道与流水号重复", "渠道與流水號重複"),
    INVOICE_LIMIT: t(
      "超出待开票金额，请刷新后核对",
      "超出待開票金額，請重新整理後核對",
    ),
    WAIVER_REQUIRED: t("请填写特批原因", "請填寫特批原因"),
  };
  ElMessage.error(
    msg[code] || t("请刷新后重试", "請重新整理後重試") + " · " + code,
  );
}
type Instant = {
  reportId: number;
  orderNo: string;
  contractNo: string;
  paymentMethod?: string;
  paymentAmount?: number;
  quoteNo?: string;
  amount?: number;
};
const instant = ref<Instant[]>([]),
  more = ref(false);
async function reconcile(before?: number) {
  try {
    const entries = await api<Instant[]>(
      "instant-repairs" + (before ? "?before=" + before : ""),
    );
    instant.value = before ? [...instant.value, ...entries] : entries;
    more.value = entries.length === 50;
  } catch (e) {
    if ((e as { code?: string }).code !== "FORBIDDEN") fail(e);
  }
}
type EventRow = { time: string; operator: string; action: string };
const events = ref<EventRow[]>([]);
async function history(id: number) {
  const rows = await api<EventRow[]>("finance/invoices/" + id + "/history");
  if (focus.value?.original.id === id) events.value = rows;
}
async function load() {
  loading.value = true;
  try {
    [ledger.value, pending.value, profiles.value, periods.value] =
      await Promise.all([
        api<Ledger>("finance/ledger"),
        api<Pending[]>("finance/pending"),
        api<Profile[]>("finance/billing"),
        api<Period[]>("finance/periods"),
        reconcile(),
      ]);
    selected.value = [];
    selectionVersion.value++;
  } catch (e) {
    ledger.value = undefined;
    pending.value = [];
    fail(e);
  } finally {
    loading.value = false;
  }
}
onPageRefresh(() => load());
onMounted(async () => {
  await load();
  const { tab: t, id } = route();
  if (t?.startsWith("issue:")) {
    const entry = pending.value.find((p) => p.number === t.slice(6));
    if (entry && props.write) await issue(entry);
    else query.value = t.slice(6);
  }
  const pendingRoute = t?.startsWith("pending:") || false;
  if (t === "invoices" || (id && !pendingRoute)) tab.value = "INVOICE";
  if (t === "profiles") select("PROFILE");
  if (t === "periods") select("PERIOD");
  if (t === "due") select("DUE");
  if (t === "red") select("RED");
  if (t === "handover") select("PAYMENT");
  if (t === "payments") tab.value = "PAYMENT";
  if (pendingRoute) {
    const item = pending.value.find((p) => pi(p) === t?.slice(8));
    if (item) await showPending(item);
  }
  const item = pendingRoute
    ? undefined
    : (
        t === "payments" ? ledger.value?.payments : ledger.value?.invoices
      )?.find((x) => x.original.id === id);
  if (item) inspect(item);
});
syncDrawer(
  "finance",
  open,
  () => focus.value?.original.id,
  () => (tab.value === "PAYMENT" ? "payments" : "invoices"),
);
function blank() {
  return {
    paymentMethod: "後付",
    warranty: "",
    jobCode: "",
    deliveryMethod: "電郵",
    invoiceNote: "",
    shortReason: "",
    invoiceNo: "",
    invoiceDate: today(),
    billTo: "",
    paymentTerms: "C.O.D.",
    items: [line()],
    contractId: undefined as number | undefined,
    orderId: undefined as number | undefined,
    quotationId: undefined as number | undefined,
    dueDate: today(),
    amount: "",
    missingDocs: false,
    missingDescription: "",
    waiverReason: "",
  };
}
function receipt() {
  return {
    invoiceId: undefined as number | undefined,
    channel: "",
    referenceNo: "",
    amount: "",
    sourceType: "BANK",
    receivedAt: "",
    handoverStatus: "RECEIVED",
    remark: "",
  };
}
const bill = ref(blank()),
  pay = ref(receipt()),
  amounts = ref<Record<number, string>>({}),
  reason = ref(""),
  amount = ref(""),
  target = ref<Entry>(),
  kind = ref<Target>("INVOICE");
let revision = 0;
async function check(contractId?: number, orderId?: number) {
  const seq = ++revision;
  docs.value = undefined;
  if (!contractId) return;
  try {
    const data = await api<Docs>(
      "finance/documents?contractId=" +
        contractId +
        (orderId ? "&orderId=" + orderId : ""),
    );
    if (seq === revision) docs.value = data;
  } catch (e) {
    fail(e);
  }
}
async function change() {
  const f = bill.value;
  f.orderId = f.quotationId = undefined;
  orders.value = [];
  quotes.value = [];
  const id = f.contractId;
  check(id);
  try {
    const pair = await Promise.all([
      api<Option[]>("finance/orders?contractId=" + id),
      api<Option[]>("finance/quotes?contractId=" + id),
      api<{ billTo: string; paymentTerms: string }>(
        "finance/billing/defaults/" + id,
      ),
    ]);
    if (f === bill.value && id === f.contractId) {
      [orders.value, quotes.value] = pair;
      f.billTo = pair[2].billTo;
      f.paymentTerms = pair[2].paymentTerms;
      const days =
        f.paymentTerms.toUpperCase() === "COD"
          ? 0
          : Number(f.paymentTerms.match(/^[0-9]{1,3}/)?.[0] ?? 0);
      f.dueDate = new Date(
        Date.parse(f.invoiceDate || today()) + days * 86400000,
      )
        .toISOString()
        .slice(0, 10);
    }
  } catch (e) {
    fail(e);
  }
}
let last = "",
  key = "";
async function start() {
  source.value = undefined;
  last = "";
  focus.value = undefined;
  bill.value = blank();
  pay.value = receipt();
  docs.value = undefined;
  revision++;
  mode.value = tab.value === "PAYMENT" ? "receive" : "issue";
  open.value = true;
  if (mode.value === "issue")
    try {
      contracts.value = await api<Option[]>("finance/contracts");
    } catch (e) {
      fail(e);
    }
}
function inspect(row: Entry) {
  bill.value = blank();
  last = "";
  mode.value = "detail";
  type.value = tab.value === "PAYMENT" ? "PAYMENT" : "INVOICE";
  focus.value = row;
  pane.value = "basic";
  displayDate.value = "";
  events.value = [];
  if (type.value === "INVOICE") history(row.original.id).catch(fail);
  if (row.original.contractId)
    api<Option[]>("finance/contracts")
      .then((x) => (contracts.value = x))
      .catch(fail);
  open.value = true;
  amounts.value = {};
  check(row.original.contractId, row.original.orderId);
}
const available = computed(() =>
  outstanding.value.filter(
    (i) => !links.value.some((a) => a.original.invoiceId === i.original.id),
  ),
);
const lines = computed(() =>
  Object.entries(amounts.value)
    .filter(([, v]) => v)
    .map(([id, amount]) => ({ invoiceId: Number(id), amount })),
);
const ready = computed(() => {
  if (mode.value === "issue") {
    const f = bill.value;
    return (
      docs.value &&
      f.invoiceNo.trim() &&
      valid(total.value) &&
      f.billTo.trim() &&
      f.paymentTerms.trim() &&
      f.invoiceDate &&
      f.items.every(
        (l) =>
          l.name.trim() &&
          Number(l.qty) > 0 &&
          /^\d{1,9}(\.\d{1,3})?$/.test(l.qty) &&
          /^\d{1,16}(\.\d{1,2})?$/.test(l.unitPrice),
      ) &&
      f.dueDate &&
      (!f.missingDocs || f.waiverReason.trim())
    );
  }
  if (mode.value === "receive") {
    const f = pay.value;
    return (
      f.channel.trim() &&
      f.referenceNo.trim() &&
      valid(f.amount) &&
      f.receivedAt
    );
  }
  return (
    lines.value.length &&
    lines.value.every(
      (l) =>
        valid(l.amount) &&
        cents(l.amount) <=
          cents(
            available.value.find((i) => i.original.id === l.invoiceId)?.totals
              .balance || "0",
          ),
    ) &&
    lines.value.reduce((s, l) => s + cents(l.amount), 0n) <=
      cents(focus.value!.totals.balance)
  );
});
const limit = computed(() => {
  const e = target.value;
  if (!e) return "0";
  return kind.value === "ALLOCATION" || e.original.fieldPaidExempt
    ? e.totals.net
    : e.totals.balance;
});
function reverse(k: Target, row: Entry) {
  kind.value = k;
  target.value = row;
  reason.value = amount.value = "";
  red.value = true;
}
async function save(path: string, body: unknown) {
  if (!props.write || busy.value) return;
  const token = path + JSON.stringify(body);
  if (last !== token) {
    last = token;
    key = crypto.randomUUID();
  }
  busy.value = true;
  try {
    await api(path, "POST", body, key);
    red.value = open.value = false;
    if (path === "invoices") select("INVOICE");
    ElMessage.success(t("已入账", "已入賬"));
    await load();
  } catch (e) {
    fail(e);
  } finally {
    busy.value = false;
  }
}
function submit() {
  if (mode.value === "issue")
    return save("invoices", {
      ...bill.value,
      amount: total.value,
      fromPending: !!source.value,
      periodId: source.value?.periodId,
    });
  if (mode.value === "receive") return save("payments", pay.value);
  return save("finance/allocations", {
    paymentId: focus.value!.original.id,
    allocations: lines.value,
  });
}
const title = computed(() =>
  mode.value === "issue"
    ? t("核对资料与开票", "核對資料與開票")
    : mode.value === "receive"
      ? t("登记收款", "登記收款")
      : names.value[type.value] +
        " · " +
        numberOf(type.value, focus.value?.original.id || 0),
);
const time = (s?: string) => s?.slice(0, 16).replace("T", " ");
const splitState = computed<Record<string, string>>(() => ({
  UNPAID: t("未分摊", "未分攤"),
  PARTIAL: t("部分分摊", "部分分攤"),
  PAID: t("已分摊", "已分攤"),
}));

type Profile = {
  customerCode?: string;
  profileId?: number;
  id: number;
  name: string;
  billTo: string;
  paymentTerms: string;
  billingContact: string;
  billingPhone: string;
  billingEmail: string;
  billingAddress?: string;
  recipient?: string;
  deliveryMethod?: string;
  billingNote: string;
  invoiced: string;
  received: string;
  outstanding: string;
};
type Period = {
  frequency: string;
  latestSr?: number;
  planStart: string;
  planEnd: string;
  completedVisits: number;
  totalVisits: number;
  planId: number;
  planNo: string;
  contractNo: string;
  name: string;
  id?: number;
  seq: number;
  startDate: string;
  endDate: string;
  dueDate: string;
  amount: string;
  invoiceNo?: string;
};
const profiles = ref<Profile[]>([]),
  periods = ref<Period[]>([]),
  profile = ref<Profile>(),
  period = ref<Period>(),
  months = ref(3),
  periodState = ref("");
const visiblePeriods = computed(() =>
  periods.value.filter(
    (p) =>
      has([p.planNo, p.name, p.contractNo, p.invoiceNo].join(" ")) &&
      (!periodState.value ||
        periodState.value ===
          (p.invoiceNo ? "done" : p.id ? "pending" : "new")),
  ),
);
function editProfile(p: Profile) {
  profile.value = {
    ...p,
    billTo: p.billTo || p.name,
    paymentTerms: p.paymentTerms || "C.O.D.",
  };
}
async function maintain() {
  if (!props.write || busy.value) return;
  busy.value = true;
  try {
    const b = profile.value,
      p = period.value;
    if (b)
      await api("finance/billing/" + b.id, "PUT", {
        billTo: b.billTo,
        paymentTerms: b.paymentTerms,
        billingContact: b.billingContact,
        billingPhone: b.billingPhone,
        billingEmail: b.billingEmail,
        billingAddress: b.billingAddress,
        recipient: b.recipient,
        deliveryMethod: b.deliveryMethod,
        billingNote: b.billingNote,
      });
    else if (p)
      await api(
        "finance/periods/" + (p.id || p.planId),
        p.id ? "PUT" : "POST",
        p.id
          ? { amount: p.amount, dueDate: p.dueDate }
          : { months: months.value, amount: p.amount },
      );
    profile.value = period.value = undefined;
    await load();
    ElMessage.success(t("已保存", "已儲存"));
  } catch (e) {
    fail(e);
  } finally {
    busy.value = false;
  }
}
function issuePeriod(p: Period) {
  planId.value = undefined;
  const row = pending.value.find((x) => x.periodId === p.id);
  if (row) issue(row);
  else load();
}
const profileRows = computed(() =>
  profiles.value.filter(
    (p) =>
      Object.entries(filters.value).every(
        ([k, v]) =>
          !v ||
          String(p[k as keyof Profile] || "")
            .toLowerCase()
            .includes(v.trim().toLowerCase()),
      ) &&
      (!profileFilter.value ||
        (profileFilter.value === "due"
          ? cents(p.outstanding) > 0n
          : profileFilter.value === "missing"
            ? !p.billTo
            : !!p.billTo)) &&
      has(
        [
          p.name,
          p.billTo,
          p.billingContact,
          p.billingPhone,
          p.billingEmail,
          p.billingAddress,
          p.recipient,
          p.deliveryMethod,
        ].join(" "),
      ),
  ),
);
const planId = ref<number>(),
  planRows = computed(() =>
    periods.value.filter((r) => r.planId === planId.value),
  );
const planInvoices = computed(
  () =>
    ledger.value?.invoices.filter(
      (i) =>
        i.original.periodId &&
        planRows.value.some((r) => r.id === i.original.periodId),
    ) || [],
);
const address = computed(() =>
  profiles.value.find((p) => p.id === focus.value?.original.customerId),
);
const relatedRed = computed(
  () =>
    ledger.value?.reversals.filter(
      (r) =>
        (r.targetType === type.value &&
          r.targetId === focus.value?.original.id) ||
        (r.targetType === "ALLOCATION" &&
          links.value.some((a) => a.original.id === r.targetId)),
    ) || [],
);
const totalRows = computed(() =>
  tab.value === "PROFILE"
    ? profileRows.value.length
    : tab.value === "PERIOD"
      ? plans.value.length
      : tab.value === "PENDING"
        ? filtered.value.length
        : tab.value === "RED"
          ? reversals.value.length
          : list.value.length,
);
function paged<T>(rows: T[]) {
  return rows.slice((page.value - 1) * 10, page.value * 10);
}
watch(
  [
    tab,
    query,
    customer,
    sourceType,
    missing,
    profileFilter,
    state,
    range,
    periodState,
  ],
  () => (page.value = 1),
);
const invoiceLines = computed<Line[]>(() => {
  const i = focus.value?.original;
  if (!i) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(i.itemsJson || "null");
  } catch {
    parsed = undefined;
  }
  if (!Array.isArray(parsed))
    return [line(i.invoiceNo, String(i.amount ?? ""))];
  return parsed.map((value: unknown) => {
    const item =
      value && typeof value === "object"
        ? (value as Record<string, unknown>)
        : {};
    return {
      name: String(item.name ?? item.itemName ?? ""),
      model: String(item.model ?? ""),
      qty: String(item.qty ?? "1"),
      unit: String(item.unit ?? ""),
      unitPrice: String(item.unitPrice ?? "0"),
    };
  });
});
const imports = ref(false),
  floor = ref(""),
  ceiling = ref(""),
  selectionVersion = ref(0),
  selected = ref<Pending[]>([]),
  detail = ref<Pending>(),
  pendingDetailOpen = ref(false),
  pendingDetailSize = ref<DrawerSizeMode>("default"),
  ledgerDetailSize = ref<DrawerSizeMode>("default"),
  previewDocs = ref<Docs>(),
  filters = ref<Record<string, string>>({}),
  addProfile = ref(false);
const terms = ["C.O.D.", "7 天", "14 天", "30 天", "45 天", "60 天", "90 天"],
  sendMethods = ["電郵", "郵寄", "親送", "自取"];
const pendingDetailDrawerWidth = computed(() =>
  drawerWidthOf(pendingDetailSize.value, "min(860px,96vw)"),
);
const ledgerDetailDrawerWidth = computed(() =>
  drawerWidthOf(ledgerDetailSize.value, "min(1180px,96vw)"),
);
function cycleDrawerSize(size: typeof pendingDetailSize) {
  size.value =
    size.value === "default"
      ? "threeQuarter"
      : size.value === "threeQuarter"
        ? "full"
        : "default";
}
function cyclePendingDetailSize() {
  cycleDrawerSize(pendingDetailSize);
}
function cycleLedgerDetailSize() {
  cycleDrawerSize(ledgerDetailSize);
}
function pendingRouteId(row?: Pending) {
  return row?.orderId || row?.quotationId || row?.periodId || row?.customerId;
}
const plans = computed(() => {
  const byPlan = new Map<number, Period>();
  for (const p of visiblePeriods.value) {
    const current = byPlan.get(p.planId);
    if (!current || (current.invoiceNo && !p.invoiceNo))
      byPlan.set(p.planId, p);
  }
  return Array.from(byPlan.values());
});
const newAgreement = ref(false);
const availablePlans = computed(() => periods.value.filter((p) => !p.id));

function within(amount: string | null) {
  if (!floor.value && !ceiling.value) return true;
  if (amount == null) return false;
  return (
    (!floor.value || Number(amount) >= Number(floor.value)) &&
    (!ceiling.value || Number(amount) <= Number(ceiling.value))
  );
}
function reset() {
  query.value =
    customer.value =
    missing.value =
    state.value =
    sourceType.value =
    profileFilter.value =
    periodState.value =
    floor.value =
    ceiling.value =
      "";
  range.value = [];
  filters.value = {};
  page.value = 1;
  dueOnly.value = false;
}
const pi = (p: Pending) =>
  "PI-" +
  (p.periodId
    ? "M" + p.periodId
    : p.quotationId
      ? "Q" + p.quotationId
      : "W" + p.orderId);
syncDrawer(
  "finance",
  pendingDetailOpen,
  () => pendingRouteId(detail.value),
  () => (detail.value ? "pending:" + pi(detail.value) : tab.value),
);
async function showPending(row: Pending) {
  detail.value = row;
  pendingDetailOpen.value = true;
  previewDocs.value = undefined;
  try {
    const data = await api<Docs>(
      "finance/documents?contractId=" +
        row.contractId +
        (row.orderId ? "&orderId=" + row.orderId : ""),
    );
    if (detail.value === row) previewDocs.value = data;
  } catch (e) {
    fail(e);
  }
}
function closePendingDetail() {
  pendingDetailOpen.value = false;
  detail.value = undefined;
  previewDocs.value = undefined;
}
const missingList = computed(() => {
  const d = previewDocs.value;
  return !d
    ? []
    : [
        !d.reports.length ? "SR" : "",
        !d.papers.length ? t("完工纸", "完工紙", "Completion Paper") : "",
        !d.photos.length ? t("现场照片", "現場照片", "Photos") : "",
        !d.clientPos.length ? t("客户采购单", "客戶採購單", "Client PO") : "",
      ].filter(Boolean);
});
type Draft = { p: Pending; amount: string; invoiceNo: string };
const drafts = ref<Draft[]>([]),
  batchOpen = ref(false),
  firstNumber = ref(""),
  waiver = ref(""),
  splitMode = ref(false);
function renumber() {
  const match = firstNumber.value.match(/^(.*?)([0-9]+)$/);
  if (!match) return;
  drafts.value.forEach(
    (d, i) =>
      (d.invoiceNo =
        match[1] +
        String(BigInt(match[2]) + BigInt(i)).padStart(match[2].length, "0")),
  );
}
function batch(rows: Pending[], split = false) {
  splitMode.value = split;
  waiver.value = "";
  firstNumber.value =
    "INV-" +
    today().replaceAll("-", "") +
    "-" +
    String(ledger.value!.invoices.length + 1).padStart(4, "0");
  drafts.value = rows.flatMap((p) => {
    const n = cents(p.remaining || "0");
    return (split ? [n / 2n, n - n / 2n] : [n]).map((a) => ({
      p,
      amount: decimal(a),
      invoiceNo: "",
    }));
  });
  renumber();
  batchOpen.value = true;
}
function copy(d: Draft) {
  let i = 1;
  while (drafts.value.some((x) => x.invoiceNo === d.invoiceNo + "-C" + i)) i++;
  drafts.value.push({ ...d, invoiceNo: d.invoiceNo + "-C" + i, amount: "" });
}
const batchValid = computed(() => {
  const a = drafts.value;
  if (
    !a.length ||
    a.length > 100 ||
    new Set(a.map((d) => d.invoiceNo.trim())).size !== a.length ||
    a.some(
      (d) =>
        !valid(d.amount) ||
        !d.invoiceNo.trim() ||
        (d.p.missingDocs && !waiver.value.trim()),
    )
  )
    return false;
  return a.every((d) => {
    const sum = a
      .filter((x) => pi(x.p) === pi(d.p))
      .reduce((s, x) => s + cents(x.amount), 0n);
    return (
      d.p.remaining == null ||
      (splitMode.value || d.p.periodId
        ? sum === cents(d.p.remaining)
        : sum <= cents(d.p.remaining))
    );
  });
});
async function postBatch() {
  if (!batchValid.value || busy.value) return;
  const rows = drafts.value.map(({ p, amount, invoiceNo }) => ({
    contractId: p.contractId,
    quotationId: p.quotationId,
    orderId: p.orderId,
    periodId: p.periodId,
    invoiceDate: today(),
    dueDate:
      p.dueDate ||
      new Date(
        Date.parse(today()) +
          Number(p.terms?.match(/^\d+/)?.[0] || 0) * 86400000,
      )
        .toISOString()
        .slice(0, 10),
    paymentTerms: p.terms,
    jobCode: p.contractNo,
    amount,
    invoiceNo,
    fromPending: true,
    missingDocs: p.missingDocs,
    waiverReason: waiver.value,
    billTo: p.customerName,
    items: [{ name: p.number, qty: 1, unitPrice: amount }],
  }));
  busy.value = true;
  try {
    await api("invoices/batch", "POST", { rows }, crypto.randomUUID());
    batchOpen.value = false;
    detail.value = undefined;
    await load();
    select("INVOICE");
    ElMessage.success(t("已开票", "已開票", "Issued"));
  } catch (e) {
    fail(e);
  } finally {
    busy.value = false;
  }
}
async function removeProfile(p: Profile) {
  if (
    !(await ElMessageBox.confirm(
      t(
        "仅删除会计档案，保留客户和账本",
        "僅刪除會計檔案，保留客戶及帳本",
        "Remove billing profile only?",
      ),
    ).catch(() => false))
  )
    return;
  try {
    await api("finance/billing/" + p.id, "DELETE");
    await load();
  } catch (e) {
    fail(e);
  }
}
const applied = (id: number) =>
  ledger.value?.invoices.filter((i) =>
    ledger.value?.allocations.some(
      (a) =>
        a.original.invoiceId === i.original.id &&
        a.original.paymentId === id &&
        cents(a.totals.net) > 0n,
    ),
  ) || [];
async function receiveFor(row: Entry) {
  select("PAYMENT");
  await start();
  pay.value.invoiceId = row.original.id;
  pay.value.amount = row.totals.balance;
}
async function duplicate(row: Entry) {
  const i = row.original;
  const lines = invoiceLines.value;
  await start();
  bill.value.contractId = i.contractId;
  await change();
  bill.value.invoiceNo = i.invoiceNo + "-C1";
  bill.value.items = lines.map((x) => ({
    ...x,
    qty: String(x.qty),
    unitPrice: String(x.unitPrice),
  }));
  bill.value.jobCode = i.jobCode || "";
}
const emitSection = defineEmits<{ section: [name: string] }>();
watch(
  tab,
  (value) =>
    emitSection(
      "section",
      (
        {
          INVOICE: "invoices",
          PAYMENT: "payments",
          PROFILE: "profiles",
          PERIOD: "profiles",
        } as Record<string, string>
      )[value] || value.toLowerCase(),
    ),
  { immediate: true },
);
</script>
<template>
  <div class="finance">
    <el-dialog
      v-model="preview"
      class="ec-dialog-lg"
      destroy-on-close
      append-to-body
      :title="
        type === 'PAYMENT' ? 'Official Receipt' : t('发票预览', '發票預覽')
      "
      ><article v-if="preview && focus && type === 'PAYMENT'" class="invoice-print">
        <div class="letterhead">
          <img :src="logo" width="184" alt="EC InfoTech Limited" />
          <p>
            EC InfoTech Limited · Tel 2876 2990<br />Fax 3101 0616<br />Unit D,
            3/F, Block 2, Camel Paint Building<br />62 Hoi Yuen Road, Kwun Tong,
            Kowloon
          </p>
        </div>
        <h2>Official Receipt · {{ focus.original.receiptNo }}</h2>
        <p v-for="i in applied(focus.original.id)">
          {{
            profiles.find((p) => p.id === i.original.customerId)?.billingAddress
          }}
          · Attn
          {{ profiles.find((p) => p.id === i.original.customerId)?.recipient }}
        </p>
        <p>
          Cheque No.
          {{
            focus.original.sourceType === "CHEQUE"
              ? focus.original.referenceNo
              : "—"
          }}
          · {{ focus.original.remark }}
        </p>
        <p>
          {{ focus.original.customerName }} ·
          {{ time(focus.original.receivedAt) }} ·
          {{ names[focus.original.channel!] || focus.original.channel }} ·
          {{ focus.original.referenceNo }}
        </p>
        <h3>
          {{ t("收款金额", "收款金額", "Received") }} HK$
          {{ money(focus.original.amount) }}
        </h3>
        <p>{{ t("净额", "淨額", "Net") }} HK$ {{ money(focus.totals.net) }}</p>
        <table>
          <thead>
            <tr>
              <th>{{ names.INVOICE }}</th>
              <th>{{ t("净分摊", "淨分攤", "Allocated") }} HK$</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="a in links">
              <td>{{ numberOf("INVOICE", a.original.invoiceId!) }}</td>
              <td>{{ money(a.totals.net) }}</td>
            </tr>
          </tbody>
        </table>
        <p>
          {{ t("未分摊", "未分攤", "Unallocated") }} HK$
          {{ money(focus.totals.balance) }}
        </p>
        <p class="signature">Received by ____________________</p>
      </article>
      <div class="ec-print-stage" v-else-if="preview && focus">
        <article class="ec-print-document ec-invoice-document">
          <strong v-if="focus.original.printCount" class="ec-invoice-reprint">
            Reprint × {{ focus.original.printCount }}
          </strong>
          <ECPrintLetterhead title="INVOICE">
            <span>Invoice Number: {{ focus.original.invoiceNo || "—" }}</span><br />
            <span>Invoice Date: {{ displayDate || focus.original.invoiceDate || "—" }}</span><br />
            <span>Page: 1</span>
          </ECPrintLetterhead>
          <section class="ec-invoice-billto ec-print-box">
            <strong class="ec-print-box-title">Bill To:</strong>
            <div class="ec-print-box-body">
              <strong>{{ focus.original.billTo || address?.billTo || focus.original.customerName || "—" }}</strong>
              <p>{{ address?.billingAddress || "—" }}</p>
              <p>Attn: {{ address?.recipient || address?.billingContact || "—" }}</p>
              <p>Tel: {{ address?.billingPhone || "—" }} &nbsp; Email: {{ address?.billingEmail || "—" }}</p>
            </div>
          </section>
          <table class="ec-invoice-meta-three">
            <tbody>
              <tr><th>Our Customer ID</th><th>Our Internal Ref.</th><th>Payment Terms</th></tr>
              <tr><td>{{ address?.customerCode || "—" }}</td><td>{{ focus.original.jobCode || "—" }}</td><td>{{ focus.original.paymentTerms || address?.paymentTerms || "—" }}</td></tr>
            </tbody>
          </table>
          <table class="ec-invoice-meta-four">
            <tbody>
              <tr><th>Sales Rep ID</th><th>Shipping Method</th><th>Ship Date</th><th>Due Date</th></tr>
              <tr><td>—</td><td>{{ focus.original.deliveryMethod || address?.deliveryMethod || "—" }}</td><td>—</td><td>{{ focus.original.dueDate || "—" }}</td></tr>
            </tbody>
          </table>
          <table class="ec-invoice-lines">
            <colgroup><col class="ec-invoice-col-item" /><col /><col class="ec-invoice-col-price" /><col class="ec-invoice-col-qty" /><col class="ec-invoice-col-amount" /></colgroup>
            <thead><tr><th>Item</th><th>Description</th><th>Unit Price (HK$)</th><th>Quantity</th><th>Amount (HK$)</th></tr></thead>
            <tbody>
              <tr v-for="(lineItem, index) in invoiceLines" :key="index">
                <td>{{ index + 1 }}</td>
                <td><strong>{{ lineItem.name || "—" }}</strong><div v-if="lineItem.model">Model: {{ lineItem.model }}</div><div v-if="lineItem.unit">Unit: {{ lineItem.unit }}</div><div v-if="index === 0 && focus.original.jobCode">Job / Contract Ref.: {{ focus.original.jobCode }}</div><div v-if="index === 0 && focus.original.invoiceNote">Note: {{ focus.original.invoiceNote }}</div></td>
                <td>{{ money(lineItem.unitPrice) }}</td>
                <td>{{ lineItem.qty }}</td>
                <td>{{ money(decimal(subtotal(lineItem))) }}</td>
              </tr>
              <tr v-if="!invoiceLines.length"><td colspan="5">No invoice lines recorded.</td></tr>
            </tbody>
          </table>
          <table class="ec-invoice-totals">
            <tbody>
              <tr><th>Total</th><td>HK$ {{ money(focus.original.amount) }}</td></tr>
              <tr><th>Credit note applied</th><td>HK$ {{ money(decimal(cents(focus.original.amount) - cents(focus.totals.net))) }}</td></tr>
              <tr class="ec-invoice-net-due"><th>Amount net due</th><td>HK$ {{ money(focus.totals.net) }}</td></tr>
            </tbody>
          </table>
          <div class="ec-invoice-bottom-grid">
            <section>
              <strong>Bank Account</strong>
              <p>Hang Seng Bank · A/C {{ bank }} · SWIFT HASEHKHH</p>
              <p class="ec-invoice-cheque-note">All cheque should be crossed and made payable to "EC InfoTech Limited" *Attn: Account Dept</p>
            </section>
            <section class="ec-invoice-signature">
              <strong>For and on behalf of EC INFOTECH LIMITED</strong>
              <div class="ec-print-stamp-slot">Company seal</div>
              <div class="ec-invoice-sign-line">Authorized Signature</div>
            </section>
          </div>
          <footer class="ec-print-footer">
            Unit D, 3/F, Block 2, Camel Paint Building, 62 Hoi Yuen Road, Kwun Tong, Kowloon, Hong Kong<br />
            Tel: 2876 2990 &nbsp; Fax: 3101 0616 &nbsp; Email: cs@ecinfohk.com &nbsp; Website: www.ecinfohk.com
          </footer>
        </article>
      </div>
      <template v-if="type === 'INVOICE' || write" #footer
        ><label v-if="type === 'INVOICE'"
          >{{ t("打印显示日期", "打印顯示日期", "Display date") }}
          <el-date-picker
            v-model="displayDate"
            value-format="YYYY-MM-DD"
            :placeholder="focus?.original.invoiceDate"
        /></label>
        <el-button
          v-if="write"
          type="primary"
          :loading="busy"
          @click="printInvoice"
          >{{
            focus?.original.printCount ? "重印" : t("打印", "列印")
          }}</el-button
        ></template
      ></el-dialog
    >
    <p v-if="!write" class="note">
      {{
        t(
          "管理员只读 · 可查阅账目与红冲记录",
          "管理員唯讀 · 可查閱賬目與紅沖記錄",
        )
      }}
    </p>
    <el-dialog
      v-model="imports"
      class="ec-dialog-lg"
      destroy-on-close
      :title="t('财务导入', '財務匯入', 'Finance import')"
    >
      <ExcelImport finance @saved="load" />
    </el-dialog>
    <el-dialog
      v-model="batchOpen"
      class="ec-dialog-lg"
      :title="
        splitMode
          ? t('分拆发票', '分拆發票', 'Split invoice')
          : t('批量顺序开票', '批量順序開票', 'Issue batch')
      "
    >
      <div class="work-tools">
        <label class="required-label"
          >{{ t("起始发票号", "起始發票號") }}<el-input
            v-model="firstNumber"
            style="width: 240px"
            required /></label
        ><el-button
          @click="renumber"
          >{{ t("顺序配号", "順序配號", "Renumber") }}</el-button
        ><label
          v-if="drafts.some((d) => d.p.missingDocs)"
          class="required-label"
          ><el-input
            v-model="waiver"
            style="width: 230px"
            :placeholder="t('欠件理由', '欠件理由', 'Waiver reason')"
          /></label
        >
      </div>
      <el-table :data="drafts"
        ><el-table-column :label="t('来源', '來源', 'Source')"
          min-width="120" ><template #default="{ row }"
            >{{ pi(row.p) }} · {{ row.p.customerName }}<br />{{
              row.p.serviceStart || row.p.number
            }}
            · HK$ {{ fmt(row.p.remaining) }}</template
          ></el-table-column
        ><el-table-column
          min-width="120" ><template #header
            >{{ t("发票号", "發票號") }} <span class="required-mark">*</span></template
          ><template #default="{ row }"
            ><el-input v-model="row.invoiceNo" /></template></el-table-column
        ><el-table-column
          min-width="120" ><template #header>HK$ <span class="required-mark">*</span></template
          ><template #default="{ row }"
            ><el-input v-model="row.amount" placeholder="0.00" /></template></el-table-column
        ><el-table-column :label="t('操作')"
          width="130" fixed="right" min-width="130"><template #default="{ row, $index }"
            ><div class="ec-table-actions">
              <el-button link type="primary" @click="copy(row as Draft)">{{
                t("复制", "複製", "Copy")
              }}</el-button
              ><el-button link type="danger" @click="drafts.splice($index, 1)">{{
                t("移除", "移除", "Remove")
              }}</el-button>
            </div></template
          ></el-table-column
        ></el-table
      >
      <p v-if="!batchValid" role="alert">
        {{
          t(
            "核对编号、欠件理由与金额，分拆合计须等于待开余额",
            "核對編號、欠件理由與金額，分拆合計須等於待開餘額",
            "Check numbers, waivers and split totals",
          )
        }}
      </p>
      <template #footer>
        <el-button
          type="primary"
          :loading="busy"
          :disabled="!batchValid"
          @click="postBatch"
          >{{ t("确认开票", "確認開票", "Issue") }}</el-button
        ></template
      ></el-dialog
    >
    <el-drawer
      :model-value="pendingDetailOpen"
      append-to-body
      destroy-on-close
      :size="pendingDetailDrawerWidth"
      :close-on-click-modal="false"
      @close="closePendingDetail"
    >
      <template #header>
        <DetailDrawerHeader
          :title="detail ? pi(detail) : ''"
          :subtitle="detail ? [detail.customerName, detail.contractNo].filter(Boolean).join(' · ') : ''"
          :status="detail ? (detail.missingDocs ? t('欠件', '欠件', 'Missing documents') : t('待开票', '待開票', 'Pending invoice')) : ''"
          :size-mode="pendingDetailSize"
          @cycle-size="cyclePendingDetailSize"
        />
      </template>
      <template v-if="detail">
        <p class="document-followup-links">
          <span>{{ t("关联记录", "關聯記錄") }}</span>
          <EntityLink
            v-if="detail.orderId"
            module="dispatch"
            :id="detail.orderId"
            :number="detail.number"
          />
          <EntityLink
            v-if="detail.quotationId"
            module="quotes"
            :id="detail.quotationId"
          />
        </p>
        <p>
          {{ detail.number }} · {{ sourceName(detail.source) }} ·
          {{ detail.terms }}
        </p>
        <p>
          {{ detail.serviceStart }} {{ detail.serviceEnd }}
          {{ detail.frequency }}
        </p>
        <h2>HK$ {{ fmt(detail.remaining) }}</h2>
        <p v-if="previewDocs && missingList.length">
          {{ t("未见附件", "未見附件", "Missing attachments") }} ·
          {{ missingList.join(" / ") || "—" }}
        </p>
        <div v-if="previewDocs" class="document-followup">
          <b>{{ t("可查看的附件", "可查看的附件", "Available documents") }}</b>
          <p v-for="id in previewDocs.reports" :key="'report-' + id">
            {{ t("服务单", "服務單", "Service report") }} ·
            <EntityLink module="field-reports" :id="id" :number="'SR #' + id" tab="SR" />
          </p>
          <p v-for="id in previewDocs.papers" :key="'paper-' + id">
            {{ t("完工纸", "完工紙", "Completion Paper") }} #{{ id }}
          </p>
          <p v-if="previewDocs.photos.length">
            {{ t("现场照片", "現場照片", "Photos") }} · {{ previewDocs.photos.length }}
          </p>
          <p v-if="previewDocs.clientPos.length">
            {{ t("客户采购单", "客戶採購單", "Client PO") }} ·
            {{ previewDocs.clientPos.join(" / ") }}
          </p>
        </div>
        </template>
      <template v-if="write && detail" #footer>
        <el-button type="primary" @click="batch([detail], true)">{{
          t("分拆发票", "分拆發票", "Split invoice")
        }}</el-button>
      </template>
    </el-drawer
    >
    <el-dialog
      v-model="addProfile"
      class="ec-dialog-md"
      :title="t('新增会计客户', '新增會計客戶', 'Add billing profile')"
      ><el-select
        filterable
        :model-value="undefined"
        @change="
          (id) => {
            editProfile(profiles.find((p) => p.id === id)!);
            addProfile = false;
          }
        "
        ><el-option
          v-for="p in profiles.filter((x) => !x.profileId)"
          :value="p.id"
          :label="p.name" /></el-select
      ></el-dialog>
    <section class="work-list">
      <div class="work-tabs-toolbar">
        <el-tabs :model-value="tab" @update:model-value="select(String($event))"
        ><el-tab-pane
          name="PENDING"
          :label="
            t('待开票', '待開票') + ' (' + pending.length + ')'
          " /><el-tab-pane
          name="INVOICE"
          :label="t('已开票', '已開票')" /><el-tab-pane
          name="PAYMENT"
          :label="t('收款记录', '收款記錄')" /><el-tab-pane
          name="RED"
          :label="t('红冲记录', '紅沖記錄')" /><el-tab-pane
          name="PROFILE"
          :label="t('客户档案', '客戶檔案')" /><el-tab-pane
          name="PERIOD"
          :label="t('保养合约', '保養合約')"
        /></el-tabs>
        <div class="work-actions">
          <el-button
            v-if="write && ['INVOICE', 'PAYMENT'].includes(tab)"
            @click="imports = true"
            >{{ t("财务导入", "財務匯入", "Finance import") }}</el-button
          >
          <CsvExport
            name="会计客户"
            :rows="profileRows"
            columns="客户=name 抬头=billTo 数期=paymentTerms 联系人=billingContact 电话=billingPhone 邮箱=billingEmail 开票净额=invoiced 已收净额=received 应收余额=outstanding"
            v-if="tab === 'PROFILE'"
          />
          <CsvExport
            name="合约账期"
            :rows="visiblePeriods"
            columns="合同=contractNo 保养计划=planNo 客户=name 期次=seq 开始=startDate 结束=endDate 金额=amount 到期日=dueDate 发票=invoiceNo"
            v-if="tab === 'PERIOD'"
          />
          <CsvExport
            name="待开票"
            :rows="filtered"
            columns="单号=number 合同=contractNo 客户=customerName 来源=source 参考金额=referenceAmount 已开票=issued 待开票=remaining"
            v-if="tab === 'PENDING'"
          />
          <CsvExport
            name="发票"
            :rows="list"
            columns="发票=original.invoiceNo 客户=original.customerName 日期=original.invoiceDate 到期日=original.dueDate 净额=totals.net 余额=totals.balance 状态=totals.status"
            v-if="tab === 'INVOICE'"
          />
          <CsvExport
            name="收款"
            :rows="list"
            columns="流水号=original.referenceNo 客户=original.customerName 渠道=original.channel 时间=original.receivedAt 净额=totals.net 已分摊=totals.allocated 余额=totals.balance"
            v-if="tab === 'PAYMENT'"
          />
          <CsvExport
            name="红冲"
            :rows="reversals.map((r) => ({ ...r, number: numberOf(r.targetType, r.targetId) }))"
            columns="类型=targetType 单据=number 金额=amount 原因=reason 经办人=operatorName 时间=createdAt"
            v-if="tab === 'RED'"
          />
          <el-button v-if="write && tab === 'PROFILE'" type="primary" @click="addProfile = true">{{
            t("新增会计客户", "新增會計客戶", "Add billing profile")
          }}</el-button>
          <el-button
            v-if="write && tab === 'PENDING'"
            :disabled="!selected.length"
            @click="batch(selected)"
          >{{ t("批量开票", "批量開票") }} ({{ selected.length }})</el-button>
          <el-button
            v-if="write && !['PROFILE', 'PERIOD', 'RED'].includes(tab)"
            type="primary"
            @click="start"
          >{{ tab !== "PAYMENT" ? t("＋ 开具发票", "＋ 開具發票") : t("＋ 登记收款", "＋ 登記收款") }}</el-button>
        </div>
      </div>
      <details open v-if="tab === 'PAYMENT'" style="margin: 16px 0">
        <summary style="cursor: pointer">
          {{ t("现场收款对账", "現場收款對帳", "On-site reconciliation") }}
        </summary>
        <el-table :data="instant"
          ><el-table-column
            prop="customerName"
            :label="t('客户', '客戶', 'Customer')" min-width="200"/><el-table-column
            prop="paymentNote"
            :label="
              t('收据备注', '收據備註', 'Receipt note')
            " min-width="120"/><el-table-column
            prop="orderNo"
            :label="t('工单', '工單')" min-width="170"/><el-table-column
            prop="contractNo"
            :label="t('合同')" min-width="170"/><el-table-column
            :label="t('收款方式', '收款方式', 'Method')"
            min-width="120" ><template #default="{ row }">{{
              names[row.paymentMethod] || row.paymentMethod
            }}</template></el-table-column
          ><el-table-column
            :label="t('现场收款', '現場收款', 'Paid') + ' HK$'"
            min-width="135" ><template #default="{ row }">{{ money(row.paymentAmount) }}</template></el-table-column
          ><el-table-column
            prop="quoteNo"
            :label="
              t('后补报价', '後補報價', 'Follow-up quote')
            " min-width="170"/><el-table-column :label="t('合计', '合計') + ' HK$'"
            min-width="135" ><template #default="{ row }">{{ money(row.amount) }}</template></el-table-column
        /></el-table>
        <el-button v-if="more" @click="reconcile(instant.at(-1)?.reportId)">{{
          t("更多")
        }}</el-button>
      </details>
      <div class="work-tools">
        <el-input
          v-model="query"
          style="width: 260px"
          clearable
          :placeholder="
            ['PROFILE', 'PERIOD'].includes(tab)
              ? t('客户 / 抬头 / 合同 / 计划', '客戶 / 抬頭 / 合同 / 計劃')
              : t('搜索单号、流水号或原因', '搜尋單號、流水號或原因')
          "
        />
        <template
          v-if="['INVOICE', 'PAYMENT', 'PENDING'].includes(tab)"
          ><el-input
            style="width: 105px"
            v-model="floor"
            type="number"
            :placeholder="t('最低金额', '最低金額', 'Min')" /><el-input
            style="width: 105px"
            type="number"
            v-model="ceiling"
            :placeholder="t('最高金额', '最高金額', 'Max')"
        /></template>
        <el-select
          v-if="tab === 'INVOICE'"
          v-model="customer"
          clearable
          filterable
          style="width: 160px"
          :placeholder="t('客户', '客戶', 'Customer')"
          ><el-option v-for="p in profiles" :value="p.name"
        /></el-select>
        <template v-if="tab === 'PROFILE'"
          ><el-input
            v-for="(title, key) in {
              name: t('客户', '客戶', 'Customer'),
              billingPhone: t('电话', '電話', 'Phone'),
              recipient: 'Attn',
              deliveryMethod: t('寄送方式'),
              paymentTerms: t('数期', '數期', 'Terms'),
            }"
            style="width: 125px"
            v-model="filters[key]"
            clearable
            :placeholder="title"
          /></template
        >
        <template v-if="tab === 'PENDING'"
          ><el-date-picker
            v-model="range"
            type="daterange"
            value-format="YYYY-MM-DD"
            style="max-width: 270px" />
          <el-select
            filterable
            clearable
            v-model="customer"
            style="width: 155px"
            :placeholder="t('客户', '客戶')"
            ><el-option
              v-for="x in [...new Set(pending.map((p) => p.customerName))]"
              :value="x"
          /></el-select>
          <el-select
            clearable
            v-model="sourceType"
            style="width: 145px"
            :placeholder="t('类型', '類型')"
            ><el-option
              v-for="x in [...new Set(pending.map((p) => p.source))]"
              :value="x"
              :label="sourceName(x)"
          /></el-select>
          <el-select
            clearable
            v-model="missing"
            style="width: 140px"
            :placeholder="t('单证', '單證', 'Documents')"
            ><el-option
              value="missing"
              :label="t('欠件', '欠件', 'Missing')" /><el-option
              value="ready"
              :label="t('齐全', '齊全', 'Complete')" /></el-select
        ></template>
        <el-select
          v-if="tab === 'PROFILE'"
          clearable
          v-model="profileFilter"
          style="width: 150px"
          :placeholder="t('全部状态', '全部狀態')"
          ><el-option
            value="due"
            :label="t('尚有欠款', '尚有欠款', 'Outstanding')" /><el-option
            value="missing"
            :label="t('未建档', '未建檔', 'Missing')" /><el-option
            value="ready"
            :label="t('已建档', '已建檔', 'Configured')"
        /></el-select>
        <el-button v-if="dueOnly" @click="select('INVOICE')">{{
          t("仅未结清 ×", "僅未結清 ×")
        }}</el-button>
        <template v-if="tab === 'INVOICE' || tab === 'PAYMENT'"
          ><el-select
            clearable
            v-model="state"
            style="width: 140px"
            :placeholder="t('全部状态', '全部狀態')"
            ><el-option
              v-for="s in [
                ...new Set(
                  (tab === 'INVOICE'
                    ? ledger?.invoices
                    : ledger?.payments
                  )?.map((e) => e.totals.status),
                ),
              ]"
              :key="s"
              :value="s"
              :label="
                (tab === 'PAYMENT' ? splitState[s] : names[s]) || names[s] || s
              " /></el-select
          ><el-date-picker
            type="daterange"
            value-format="YYYY-MM-DD"
            v-model="range"
            style="max-width: 290px"
        /></template>
        <el-button @click="reset">{{ t("重置", "重設", "Reset") }}</el-button>
      </div>
      <el-dialog
        :model-value="!!profile"
        class="ec-dialog-md"
        @close="profile = undefined"
        :title="t('客户档案', '客戶檔案')"
        ><form
          v-if="profile"
          id="billing-profile-form"
          class="billing-form"
          @submit.prevent="maintain"
        >
          <h3>{{ profile.name }}</h3>
          <label
            >{{ t("账单地址", "帳單地址", "Billing address")
            }}<el-input
              v-model="profile.billingAddress"
              maxlength="300"
              :disabled="!write"
          /></label>
          <label
            >{{ t("收件人", "收件人", "Recipient")
            }}<el-input
              v-model="profile.recipient"
              maxlength="120"
              :disabled="!write"
          /></label>
          <label
            >{{ t("寄送方式", "寄送方式", "Delivery")
            }}<el-select v-model="profile.deliveryMethod" :disabled="!write"
              ><el-option v-for="x in sendMethods" :value="x" /></el-select
          ></label>
          <label class="required-label"
            >Bill To<el-input
              required
              maxlength="200"
              v-model="profile.billTo"
              :disabled="!write" /></label
          ><label
            >{{ t("默认数期", "預設數期")
            }}<el-select v-model="profile.paymentTerms" :disabled="!write"
              ><el-option v-for="x in terms" :value="x" /></el-select
          ></label>
          <label
            >{{ t("会计联系人", "會計聯絡人")
            }}<el-input
              v-model="profile.billingContact"
              :disabled="!write" /></label
          ><label
            >{{ t("电话", "電話")
            }}<el-input
              v-model="profile.billingPhone"
              :disabled="!write" /></label
          ><label
            >{{ t("邮箱", "電郵")
            }}<el-input
              type="email"
              v-model="profile.billingEmail"
              :disabled="!write" /></label
          ><label
            >{{ t("备注", "備註")
            }}<el-input
              type="textarea"
              v-model="profile.billingNote"
              :disabled="!write" /></label>
        </form>
        <template v-if="write" #footer>
          <el-button
            type="primary"
            native-type="submit"
            form="billing-profile-form"
            :loading="busy"
            >{{ t("保存档案", "儲存檔案") }}</el-button
          >
        </template>
      </el-dialog
      >
      <el-dialog
        :model-value="!!period"
        class="ec-dialog-md"
        @close="period = undefined"
        :title="
          period?.id ? t('修改账期', '修改帳期') : t('生成账期', '生成帳期')
        "
        ><form
          v-if="period"
          id="period-form"
          class="billing-form"
          @submit.prevent="maintain"
        >
          <b>{{ period.planNo }} · {{ period.name }}</b>
          <label v-if="!period.id"
            >{{ t("周期", "週期")
            }}<el-select v-model="months"
              ><el-option
                v-for="(n, k) in {
                  1: '按月',
                  3: '按季',
                  6: '按半年',
                  12: '按年',
                }"
                :label="n"
                :value="Number(k)" /></el-select></label
          ><label v-else class="required-label"
            >{{ t("到期日")
            }}<el-input required type="date" v-model="period.dueDate" /></label
          ><label class="required-label"
            >{{ t("每期金額 HK$")
            }}<el-input
              required
              type="number"
              min="0.01"
              step="0.01"
              v-model="period.amount" /></label>
        </form>
        <template #footer>
          <el-button
            type="primary"
            native-type="submit"
            form="period-form"
            :loading="busy"
          >{{ period?.id ? t("保存", "儲存") : t("确认生成", "確認生成") }}</el-button>
        </template>
      </el-dialog>
      <el-table
        v-if="tab === 'PROFILE'"
        :data="paged(profileRows)"
        @row-click="editProfile"
        ><el-table-column
          prop="name"
          :label="t('客户', '客戶')"
        min-width="200" /><el-table-column label="Customer ID / Bill To"
          min-width="200" ><template #default="{ row }"
            >{{ row.customerCode || row.id }} · {{ row.billTo }}<br />{{
              row.billingPhone
            }}</template
          ></el-table-column
        ><el-table-column label="Billing Address / Attn"
          min-width="120" ><template #default="{ row }"
            >{{ row.billingAddress }} · {{ row.recipient }}
            {{ row.deliveryMethod }}</template
          ></el-table-column
        ><el-table-column
          prop="paymentTerms"
          :label="t('默认数期', '預設數期')"
        min-width="120" /><el-table-column
          prop="billingContact"
          :label="t('联系人', '聯絡人')"
        min-width="120" /><el-table-column
          v-for="(n, k) in {
            invoiced: t('开票净额', '開票淨額'),
            received: t('已收净额', '已收淨額'),
            outstanding: t('应收余额', '應收餘額'),
          }"
          :label="n + ' (HK$)'"
          align="right"
          min-width="135" ><template #default="{ row }">{{
            money(row[k])
          }}</template></el-table-column
        ><el-table-column :label="t('操作')" width="150" align="right"
          fixed="right" min-width="150"><template #default="{ row }"
            ><div class="ec-table-actions">
              <el-button link type="primary" @click.stop="editProfile(row as Profile)">{{
                write ? t("编辑", "編輯", "Edit") : t("详情", "詳情", "Details")
              }}</el-button>
              <el-button
                v-if="write && row.profileId"
                link
                type="danger"
                @click.stop="removeProfile(row as Profile)"
                >{{ t("删除", "刪除", "Delete") }}</el-button
            ></div></template
          ></el-table-column
        ></el-table
      >
      <template v-else-if="tab === 'PERIOD'"
        ><el-select
          v-model="periodState"
          clearable
          style="width: 165px"
          :placeholder="t('全部状态', '全部狀態')"
          ><el-option
            v-for="(n, k) in {
              new: t('未生成', '未生成'),
              pending: t('待开票', '待開票'),
              done: t('已开票', '已開票'),
            }"
            :value="k"
            :label="n"
        /></el-select>
        <el-button v-if="write" @click="newAgreement = true">{{
          t("新增合约", "新增合約", "Add billing contract")
        }}</el-button>
        <el-dialog
          v-model="newAgreement"
          class="ec-dialog-md"
          :title="t('新增合约', '新增合約', 'Add billing contract')"
        >
          <p>
            {{
              t(
                "选择尚未生成账期的保养计划",
                "選擇尚未生成帳期的保養計劃",
                "Choose a maintenance plan without billing periods",
              )
            }}
          </p>
          <el-empty
            v-if="!availablePlans.length"
            :description="
              t(
                '暂无未建账的保养计划',
                '暫無未建帳的保養計劃',
                'No unbilled plans',
              )
            "
          />
          <p v-for="p in availablePlans" :key="p.planId">
            <el-button
              link
              @click="
                newAgreement = false;
                period = { ...p };
              "
              >{{ p.contractNo }} · {{ p.name }} · {{ p.planNo }}</el-button
            >
          </p>
          </el-dialog
        >
        <el-table :data="paged(plans)" @row-click="(r) => (planId = r.planId)"
          ><el-table-column :label="t('状态', '狀態', 'Status')"
            min-width="105" ><template #default="{ row }">{{
              row.planEnd < today()
                ? t("已过期", "已過期", "Expired")
                : row.planStart > today()
                  ? t("未生效", "未生效", "Upcoming")
                  : t("生效中", "生效中", "Active")
            }}</template></el-table-column
          ><el-table-column
            prop="contractNo"
            label="Job Code"
          min-width="170" /><el-table-column
            prop="name"
            :label="t('客户', '客戶', 'Customer')"
          min-width="200" /><el-table-column
            prop="planNo"
            :label="t('计划', '計劃', 'Plan')"
          min-width="120" /><el-table-column
            prop="planStart"
            :label="t('开始', '開始', 'Start')"
          min-width="120" /><el-table-column
            prop="planEnd"
            :label="t('结束', '結束', 'End')"
          min-width="120" /><el-table-column
            prop="frequency"
            :label="t('开单频率', '開單頻率', 'Frequency')"
          min-width="120" /><el-table-column :label="t('保养期次', '保養期次', 'Visits')"
            min-width="95" ><template #default="{ row }"
              >{{ row.completedVisits }} / {{ row.totalVisits }}</template
            ></el-table-column
          ><el-table-column
            prop="latestSr"
            :label="t('最新 SR', '最新 SR', 'Latest SR')"
          min-width="120" />
          ><el-table-column
            v-if="write"
            :label="t('操作')"
            width="152"
            align="right"
            fixed="right" min-width="152"><template #default="{ row }"
              ><div v-if="!row.invoiceNo" class="ec-table-actions">
                <el-button link type="primary" @click.stop="period = { ...row } as Period">{{
                  row.id ? t("变更", "變更", "Edit") : t("生成", "生成", "Create")
                }}</el-button
                ><el-button
                  v-if="row.id"
                  link
                  type="primary"
                  @click.stop="issuePeriod(row as Period)"
                  >{{ t("开票", "開票", "Issue") }}</el-button>
              </div></template
            ></el-table-column
          ></el-table
        ></template
      >
      <el-table
        v-else-if="tab === 'PENDING'"
        :data="paged(filtered)"
        :key="selectionVersion"
        :row-key="pi"
        @selection-change="(v) => (selected = v)"
        @row-click="showPending"
        ><el-table-column
          v-if="write"
          type="selection"
          width="42"
          reserve-selection
        min-width="42" />
        <el-table-column
          :label="t('工单 / 报价', '工單 / 報價')"
          min-width="148"
          ><template #default="{ row }"
            ><b>{{ pi(row as Pending) }}</b
            ><br />{{ row.number }}</template
          ></el-table-column
        >
        <el-table-column
          :label="t('合同')"
          prop="contractNo"
          min-width="170"
        /><el-table-column :label="t('客户名称', '客戶名稱')" min-width="200"
          ><template #default="{ row }"
            >{{ row.customerName }} ·
            {{
              profiles.find((p) => p.id === row.customerId)?.customerCode ||
              "CUST-" + String(row.customerId).padStart(4, "0")
            }}<br />{{ row.terms }}</template
          ></el-table-column
        >
        <el-table-column :label="t('来源', '來源')" min-width="120"
          ><template #default="{ row }"
            >{{
              row.periodId
                ? ""
                : (row.quotationId ? t("报价", "報價") : t("工单", "工單")) +
                  " · "
            }}{{ row.periodId ? "M" : row.source === "MP" ? "M+P" : "P" }} ·
            {{ sourceName(row.source) }} {{ row.frequency }}<br />{{
              row.serviceStart || row.sourceDate
            }}
            {{ row.serviceEnd }}</template
          ></el-table-column
        >
        <el-table-column
          v-for="(title, k) in {
            referenceAmount: t('参考金额', '參考金額'),
            issued: t('已开票', '已開票'),
            remaining: t('待开票', '待開票'),
          }"
          :key="k"
          :label="title + ' (HK$)'"
          align="right"
          min-width="135"
          ><template #default="{ row }">{{
            fmt(row[k])
          }}</template></el-table-column
        >
        <el-table-column :label="t('单证', '單證')" min-width="120"
          ><template #default="{ row }"
            ><div v-if="row.missingDocs" class="ec-table-actions">
              <el-button
                link
                type="primary"
                :aria-label="t('欠件，查看关联工单与附件', '欠件，查看關聯工單與附件')"
                @click.stop="showPending(row as Pending)"
                >{{ t("跟进", "跟進", "Follow up") }}</el-button>
            </div><el-tag v-else type="success">{{ t("已交单", "已交單") }}</el-tag></template
          ></el-table-column
        >
        <el-table-column
          v-if="write"
          fixed="right"
          width="129"
          :label="t('操作')"
          min-width="129" ><template #default="{ row }"
            ><div class="ec-table-actions">
              <el-button
              type="primary"
              link
              @click.stop="issue(row as Pending)"
              >{{ t("开票", "開票", "Issue") }}</el-button
            ><el-button link class="ec-act-muted" @click.stop="batch([row as Pending], true)">{{
              t("分拆", "分拆", "Split")
            }}</el-button>
            </div></template
          ></el-table-column
        ></el-table
      >
      <el-table
        v-else-if="tab !== 'RED'"
        :data="paged(list)"
        @row-click="inspect"
        :key="tab"
      >
        <el-table-column
          :label="tab === 'PAYMENT' ? t('分摊状态', '分攤狀態') : t('状态', '狀態')"
          width="116"
          align="center"
          min-width="116"
          ><template #default="{ row }"
            ><StatusTag :status="row.totals.status">{{
              tab === "PAYMENT" && row.totals.status !== "REVERSED"
                ? splitState[row.totals.status]
                : names[row.totals.status]
            }}</StatusTag></template
          ></el-table-column
        >
        <el-table-column
          :label="
            tab === 'INVOICE'
              ? t('发票号', '發票號')
              : t('渠道 / 流水号', '渠道 / 流水號')
          "
          min-width="164"
          ><template #default="{ row }"
            ><b>{{
              row.original.receiptNo || numberOf(tab, row.original.id)
            }}</b>
            <div v-if="tab === 'INVOICE'">
              {{ row.original.jobCode || row.original.contractId }} ·
              {{ row.original.paymentTerms }} · {{ t("重印") }} ×
              {{ row.original.printCount || 0 }}
            </div>
            <div v-else>
              {{ names[row.original.channel] || row.original.channel }} ·
              {{ row.original.referenceNo }}
              <div v-for="i in applied(row.original.id)">
                {{ i.original.invoiceNo }} ·
                {{ i.original.jobCode || i.original.contractId }}
              </div>
            </div>
            <div>
              {{ tab === "PAYMENT" ? row.original.customerName : "" }}
              {{ row.original.operatorName }}
            </div>
            <div v-if="row.original.fieldPaidExempt" class="flag">
              {{ exempt }}
            </div>
            <div v-if="row.original.missingDocs">
              {{ t("欠件特批", "欠件特批") }}
            </div></template
          ></el-table-column
        >
        <el-table-column
          v-if="tab === 'INVOICE'"
          prop="original.customerName"
          :label="t('客户名称', '客戶名稱')"
          min-width="200"
        />
        <el-table-column
          :label="
            tab === 'INVOICE'
              ? t('开票 / 到期', '開票 / 到期')
              : t('收款时间', '收款時間')
          "
          min-width="150"
          ><template #default="{ row }"
            ><template v-if="tab === 'INVOICE'"
              >{{ row.original.invoiceDate }}<br />{{
                row.original.dueDate || "—"
              }}</template
            ><template v-else>{{
              time(row.original.receivedAt)
            }}</template></template
          ></el-table-column
        >
        <el-table-column
          :label="t('原额 (HK$)', '原額 (HK$)')"
          align="right"
          min-width="135"
          ><template #default="{ row }">{{
            money(row.original.amount)
          }}</template></el-table-column
        >
        <el-table-column
          :label="t('净额 (HK$)', '淨額 (HK$)')"
          align="right"
          min-width="135"
          ><template #default="{ row }">{{
            money(row.totals.net)
          }}</template></el-table-column
        >
        <el-table-column
          :label="t('净分摊 (HK$)', '淨分攤 (HK$)')"
          align="right"
          width="190"
          min-width="190"
          ><template #default="{ row }">{{
            money(row.totals.allocated)
          }}</template></el-table-column
        >
        <el-table-column
          :label="
            tab === 'INVOICE'
              ? t('应收余额 (HK$)', '應收餘額 (HK$)')
              : t('可分摊 (HK$)', '可分攤 (HK$)')
          "
          align="right"
          min-width="135"
          ><template #default="{ row }"
            ><b>{{ money(row.totals.balance) }}</b></template
          ></el-table-column
        >
        <el-table-column
          v-if="tab === 'PAYMENT'"
          :label="t('交款状态', '交款狀態')"
          width="112"
          min-width="112" ><template #default="{ row }"
            ><StatusTag :status="row.original.handoverStatus">{{
              names[row.original.handoverStatus] || "—"
            }}</StatusTag></template
          ></el-table-column
        >
        <el-table-column
          fixed="right"
          width="110"
          align="right"
          :label="t('操作')"
          min-width="110" ><template #default="{ row }"
            ><div class="ec-table-actions">
              <el-button link type="primary" @click.stop="inspect(row as Entry)">{{
                t("详情", "詳情", "Details")
              }}</el-button>
            </div></template
          ></el-table-column
        ></el-table
      >
      <el-table v-else :data="paged(reversals)">
        <el-table-column :label="t('红冲对象', '紅沖對象')" min-width="190"
          ><template #default="{ row }"
            >{{ names[row.targetType] }} ·
            <EntityLink
              v-if="row.targetType !== 'ALLOCATION'"
              module="finance"
              :id="row.targetId"
              :number="numberOf(row.targetType, row.targetId)"
              :tab="row.targetType === 'PAYMENT' ? 'payments' : 'invoices'"
            /><span v-else
              >{{ t("分摊记录", "分攤記錄") }} {{ row.targetId }}</span
            >
            <div>{{ row.customerName || "—" }}</div></template
          ></el-table-column
        >
        <el-table-column
          :label="t('红字金额 (HK$)', '紅字金額 (HK$)')"
          align="right"
          width="150"
          min-width="150" ><template #default="{ row }"
            ><b class="negative">−{{ money(row.amount) }}</b></template
          ></el-table-column
        >
        <el-table-column
          prop="reason"
          :label="t('原因')"
          min-width="200"
        /><el-table-column
          prop="operatorName"
          :label="t('经办人', '經辦人')"
          width="115"
        min-width="120" />
        <el-table-column :label="t('时间', '時間')" width="175"
          min-width="175" ><template #default="{ row }">{{
            time(row.createdAt)
          }}</template></el-table-column
        ><el-table-column
          width="116"
          fixed="right"
          align="right"
          :label="t('操作')"
          min-width="116" ><template #default="{ row }"
            ><div class="ec-table-actions">
              <el-button
                type="primary"
                link
                @click="
                  reversal = row as Ledger['reversals'][number];
                  showReversal = true;
                "
                >{{ t("详情", "詳情", "Details") }}</el-button
            ></div></template
          ></el-table-column
        ></el-table
      >
      <el-pagination
        v-model:current-page="page"
        layout="total,prev,pager,next"
        :total="totalRows"
      />
    </section>
    <el-dialog
      :model-value="!!planId"
      class="ec-dialog-lg"
      @close="planId = undefined"
      :title="planRows[0]?.planNo"
      destroy-on-close
    >
      <el-tabs v-if="planRows.length"
        ><el-tab-pane
          :label="
            t('合约与保养执行进度', '合約與保養執行進度', 'Contract & progress')
          "
          ><h3>{{ planRows[0].contractNo }} · {{ planRows[0].name }}</h3>
          <p>{{ planRows[0].planStart }} – {{ planRows[0].planEnd }}</p>
          <progress
            :value="planRows[0].completedVisits"
            :max="planRows[0].totalVisits"
          />
          {{ planRows[0].completedVisits }} /
          {{ planRows[0].totalVisits }}</el-tab-pane
        >
        <el-tab-pane :label="t('账期清单', '帳期清單', 'Billing periods')"
          ><el-table :data="planRows"
            ><el-table-column
              prop="seq"
              :label="t('期次')"
              width="75"
            min-width="95" /><el-table-column
              prop="startDate"
              :label="t('开始', '開始')"
            min-width="115" /><el-table-column
              prop="endDate"
              :label="t('结束', '結束')"
            min-width="115" /><el-table-column
              prop="dueDate"
              :label="t('到期日')"
            min-width="115" /><el-table-column label="HK$"
              min-width="135" ><template #default="{ row }">{{ money(row.amount) }}</template></el-table-column
            ><el-table-column
              :label="names.INVOICE"
              min-width="180"
              ><template #default="{ row }"
                ><span>{{ row.invoiceNo }}</span>
                <div v-if="write && !row.invoiceNo" class="ec-table-actions">
                  <el-button link type="primary" @click="period = { ...row } as Period">{{
                    row.id ? t("变更", "變更", "Edit") : t("生成", "生成", "Create")
                  }}</el-button
                  ><el-button
                    link
                    type="primary"
                    v-if="row.id"
                    @click="issuePeriod(row as Period)"
                    >{{ t("开票", "開票", "Issue") }}</el-button>
                </div></template
              ></el-table-column
            ></el-table
          ></el-tab-pane
        >
        <el-tab-pane
          :label="t('已开发票与回款', '已開發票與回款', 'Invoices & payments')"
          ><el-table :data="planInvoices"
            ><el-table-column
              prop="original.invoiceNo"
              :label="names.INVOICE" min-width="120"/><el-table-column
              :label="t('净额', '淨額') + ' (HK$)'"
              min-width="135" ><template #default="{ row }">{{ money(row.totals.net) }}</template></el-table-column
            ><el-table-column :label="t('已收', '已收', 'Received') + ' (HK$)'"
              min-width="135" ><template #default="{ row }">{{ money(row.totals.allocated) }}</template></el-table-column
            ><el-table-column :label="t('余额', '餘額') + ' (HK$)'"
              min-width="135" ><template #default="{ row }">{{ money(row.totals.balance) }}</template></el-table-column
            ></el-table></el-tab-pane></el-tabs>
    </el-dialog>
    <el-dialog v-model="showReversal" class="ec-dialog-md" :title="t('红冲详情', '紅沖詳情')">
      <template v-if="reversal"
        ><h3>{{ reversal.customerName }} · {{ names[reversal.targetType] }}</h3>
        <p>{{ reversal.operatorName }} · {{ time(reversal.createdAt) }}</p>
        <b class="negative">−HK$ {{ money(reversal.amount) }}</b>
        <p>{{ reversal.reason }}</p></template
      ></el-dialog
    >
    <component
      :is="mode === 'detail' && focus ? ElDrawer : ElDialog"
      v-model="open"
      class="ec-dialog-lg finance-work-dialog"
      :size="ledgerDetailDrawerWidth"
      width="min(1180px,96vw)"
      top="4vh"
      append-to-body
      :close-on-click-modal="false"
      destroy-on-close
    >
      <template #header>
        <DetailDrawerHeader
          :title="title"
          :subtitle="mode === 'detail' && focus ? [focus.original.customerName, contracts.find((row) => row.id === focus?.original.contractId)?.number].filter(Boolean).join(' · ') : ''"
          :status="mode === 'detail' && focus ? names[focus.totals.status] || focus.totals.status : ''"
          :size-mode="ledgerDetailSize"
          :show-size-toggle="mode === 'detail' && !!focus"
          @cycle-size="cycleLedgerDetailSize"
        />
      </template>
      <div class="ledger">
        <div class="fields" v-if="mode === 'issue'">
          <label
            >{{ t("合同")
            }}<el-select
              v-model="bill.contractId"
              :disabled="!!source"
              filterable
              @change="change"
              ><el-option
                v-for="o in contracts"
                :key="o.id"
                :label="o.number"
                :value="o.id" /></el-select
          ></label>
          <label
            >{{ t("关联工单", "關聯工單")
            }}<el-select
              v-model="bill.orderId"
              :disabled="!!source || !bill.contractId"
              filterable
              clearable
              @change="check(bill.contractId, bill.orderId)"
              ><el-option
                v-for="o in orders"
                :key="o.id"
                :label="o.number"
                :value="o.id" /></el-select
          ></label>
          <label
            >{{ t("关联报价", "關聯報價")
            }}<el-select
              v-model="bill.quotationId"
              :disabled="!!source || !bill.contractId"
              clearable
              filterable
              ><el-option
                v-for="o in quotes"
                :key="o.id"
                :label="o.number"
                :value="o.id" /></el-select
          ></label>
          <label class="required-label"
            >{{ t("发票号", "發票號")
            }}<el-input v-model="bill.invoiceNo" maxlength="128"
          /></label>
          <label
            >{{ t("付款方式", "付款方式", "Payment")
            }}<el-select v-model="bill.paymentMethod"
              ><el-option value="先付" /><el-option
                value="後付" /></el-select></label
          ><label>Job Code<el-input v-model="bill.jobCode" /></label
          ><label
            >{{ t("保修期", "保修期", "Warranty")
            }}<el-input v-model="bill.warranty" /></label
          ><label
            >{{ t("寄送方式")
            }}<el-select v-model="bill.deliveryMethod"
              ><el-option
                v-for="x in sendMethods"
                :value="x" /></el-select></label
          ><label
            >{{ t("备注", "備註", "Note")
            }}<el-input v-model="bill.invoiceNote" /></label
          ><label
            >{{ t("低于报价原因", "低於報價原因", "Shortfall reason")
            }}<el-input v-model="bill.shortReason" /></label
          ><label v-if="bill.missingDocs" class="required-label"
            >{{ t("欠件理由")
            }}<el-select v-model="bill.waiverReason" filterable allow-create
              ><el-option
                v-for="x in ['客戶要求先開票', '正本待補', '合約分期']"
                :value="x" /></el-select></label
          ><label class="required-label"
            >Bill To<el-input maxlength="200" v-model="bill.billTo" /></label
          ><label class="required-label"
            >{{ t("开票日期", "開票日期")
            }}<el-input type="date" v-model="bill.invoiceDate"
          /></label>
          <label class="required-label"
            >{{ t("数期", "數期")
            }}<el-input v-model="bill.paymentTerms" maxlength="80" /></label
          ><label class="required-label"
            >{{ t("到期日")
            }}<el-date-picker v-model="bill.dueDate" value-format="YYYY-MM-DD"
          /></label>
        </div>
        <section v-if="mode === 'issue'">
          <h3>{{ source?.customerName }} · {{ t("发票明细", "發票明細") }}</h3>
          <div class="invline">
            <span class="required-label">{{ t("名称", "名稱") }}</span><span>{{
              t("型号", "型號")
            }}</span
            ><span class="required-label">{{ t("数量", "數量") }}</span
            ><span>{{ t("单位", "單位") }}</span
            ><span class="required-label">{{ t("单价", "單價") }} (HK$)</span
            ><span>{{ t("小计", "小計") }} (HK$)</span>
          </div>
          <div class="invline" v-for="(l, i) in bill.items" :key="i">
            <el-input v-model="l.name" maxlength="200" /><el-input
              v-model="l.model"
              maxlength="120"
            /><el-input v-model="l.qty" inputmode="decimal" /><el-input
              v-model="l.unit"
              maxlength="30"
            /><el-input v-model="l.unitPrice" inputmode="decimal" placeholder="0.00" /><b>{{
              money(decimal(subtotal(l)))
            }}</b
            ><el-button
              :disabled="bill.items.length === 1"
              @click="bill.items.splice(i, 1)"
              >−</el-button
            >
          </div>
          <el-button @click="bill.items.push(line())">{{
            t("添加明细", "新增明細")
          }}</el-button>
          {{ t("合计", "合計") }} HK$ {{ money(total) }}
        </section>
        <div class="fields" v-if="mode === 'receive'">
          <label
            >{{ t("待收发票", "待收發票", "Open invoice")
            }}<el-select
              filterable
              clearable
              v-model="pay.invoiceId"
              @change="
                (id) =>
                  (pay.amount =
                    outstanding.find((x) => x.original.id === id)?.totals
                      .balance || '')
              "
              ><el-option
                v-for="i in outstanding"
                :value="i.original.id"
                :label="
                  i.original.invoiceNo +
                  ' · ' +
                  i.original.customerName +
                  ' · ' +
                  'HK$ ' + money(i.totals.balance)
                " /></el-select
          ></label>
          <label
            >{{ t("收款来源", "收款來源")
            }}<el-select v-model="pay.sourceType"
              ><el-option
                v-for="s in ['BANK', 'FIELD', 'CASH', 'CHEQUE']"
                :key="s"
                :value="s"
                :label="names[s]" /></el-select
          ></label>
          <label
            >{{ t("交款状态", "交款狀態")
            }}<el-select v-model="pay.handoverStatus"
              ><el-option
                v-for="s in ['PENDING', 'RECEIVED']"
                :key="s"
                :value="s"
                :label="names[s]" /></el-select
          ></label>
          <label class="required-label"
            >{{ t("渠道")
            }}<el-select v-model="pay.channel" filterable allow-create
              ><el-option
                v-for="x in ['BANK', 'CHEQUE', 'CASH', 'CARD', 'OTHER']"
                :value="x"
                :label="names[x]" /></el-select></label
          ><label class="required-label"
            >{{ t("流水号", "流水號")
            }}<el-input v-model="pay.referenceNo" maxlength="128"
          /></label>
          <label class="required-label"
            >HK$<el-input
              v-model="pay.amount"
              inputmode="decimal"
              placeholder="0.00"
          /></label>
          <label class="required-label"
            >{{ t("收款时间", "收款時間")
            }}<el-date-picker
              v-model="pay.receivedAt"
              type="datetime"
              value-format="YYYY-MM-DDTHH:mm:ss"
          /></label>
          <label
            >{{ t("备注", "備註")
            }}<el-input v-model="pay.remark" maxlength="500"
          /></label>
        </div>
        <template v-if="focus">
          <el-tabs v-model="pane">
            <el-tab-pane
              name="basic"
              :label="
                type === 'INVOICE'
                  ? t('基本与明细行', '基本與明細行', 'Invoice & items')
                  : t('流水资讯', '流水資訊', 'Receipt details')
              "
            />
            <el-tab-pane
              name="docs"
              v-if="type === 'INVOICE'"
              :label="t('单证核对', '單證核對', 'Documents')"
            />
            <el-tab-pane
              name="split"
              :label="
                type === 'INVOICE'
                  ? t('收款分摊', '收款分攤', 'Allocations')
                  : t(
                      '已分摊发票与在线分摊',
                      '已分攤發票與在線分攤',
                      'Invoices & allocation',
                    )
              "
            />
            <el-tab-pane name="red" :label="t('红冲记录', '紅沖記錄')" />
            <el-tab-pane
              v-if="type === 'INVOICE'"
              name="history"
              :label="t('打印与操作历史', '打印與操作歷史', 'Print & history')"
            />
          </el-tabs>
          <div
            v-if="
              type === 'INVOICE' && (pane === 'history' || pane === 'basic')
            "
            class="invoice-detail-toolbar"
          >
            <div class="invoice-detail-toolbar__actions">
              <el-button type="primary" @click="preview = true">{{ t("打印预览", "列印預覽") }}</el-button>
              <el-button v-if="write" @click="duplicate(focus)">{{ t("复制", "複製", "Copy") }}</el-button>
              <el-button v-if="write && cents(focus.totals.balance) > 0n" @click="receiveFor(focus)">{{ t("登记收款", "登記收款", "Receive") }}</el-button>
            </div>
            <div class="invoice-detail-toolbar__metadata">
              <span>{{ [focus.original.jobCode, focus.original.paymentMethod, focus.original.deliveryMethod, focus.original.warranty, focus.original.invoiceNote, focus.original.shortReason].filter(Boolean).join(" · ") }}</span>
              <span>{{ t("已打印", "已列印") }} {{ focus.original.printCount || 0 }} {{ t("次", "次", "times") }}</span>
              <span>{{ [focus.original.billTo, focus.original.paymentTerms].filter((x) => x?.trim()).join(" · ") }}</span>
            </div>
          </div>
          <div v-if="pane === 'history'">
            <OperationLog :rows="events" />
          </div>
          <el-table v-if="pane === 'red'" :data="relatedRed"
            ><el-table-column
              prop="createdAt"
              :label="t('时间', '時間')" min-width="150"/><el-table-column
              prop="operatorName"
              :label="t('经办人', '經辦人')" min-width="120"/><el-table-column
              label="HK$"
              min-width="135" ><template #default="{ row }">{{ money(row.amount) }}</template></el-table-column
            ><el-table-column prop="reason" :label="t('原因')"
          min-width="120" /></el-table>
          <template v-if="pane === 'basic'">
            <p v-if="type === 'PAYMENT'">
              {{ time(focus.original.receivedAt) }} ·
              {{ names[focus.original.channel!] || focus.original.channel }} ·
              {{ focus.original.referenceNo }}
              <el-button type="primary" @click="preview = true"
                >Official Receipt · {{ t("打印预览", "列印預覽") }}</el-button
              >
            </p>
            <div class="note">
              {{ t("原额", "原額") }} HK$ {{ money(focus.original.amount) }}　{{
                t("净额", "淨額")
              }} HK$ {{ money(focus.totals.net) }}　{{ t("余额", "餘額") }} HK$
              {{ money(focus.totals.balance) }}
              <el-button
                v-if="write && cents(focus.totals.net) > 0n"
                type="danger"
                link
                @click="reverse(type, focus)"
                >{{ t("人工红冲", "人工紅沖") }}</el-button
              >
            </div>
            <p>
              <template v-if="mode !== 'detail'">{{ focus.original.customerName || "—" }} · </template>
              {{ time(focus.original.createdAt) }} · {{ t("经办人", "經辦人") }}
              {{ focus.original.operatorName }}
            </p>
            <p v-if="type === 'INVOICE'">
              {{ t("开票日期", "開票日期", "Invoice date") }}
              {{ focus.original.invoiceDate }} · {{ t("到期日") }}
              {{ focus.original.dueDate }}
            </p>
            <p v-if="focus.original.contractId">
              合同
              {{
                contracts.find((c) => c.id === focus?.original.contractId)
                  ?.number || "—"
              }}　{{ t("工单", "工單") }}
              <EntityLink module="dispatch" :id="focus.original.orderId" />　{{
                t("报价", "報價")
              }}
              <EntityLink module="quotes" :id="focus.original.quotationId" />
            </p>
            <p v-if="focus.original.sourceType">
              {{ names[focus.original.sourceType] }} ·
              {{ focus.original.remark }}
            </p>
            <p v-if="focus.original.missingDocs">
              {{ t("欠件特批", "欠件特批") }} ·
              {{ focus.original.missingDescription }} /
              {{ focus.original.waiverReason }}
            </p>
            <el-table v-if="type === 'INVOICE'" :data="invoiceLines"
              ><el-table-column
                prop="name"
                :label="t('名称', '名稱')"
              min-width="120" /><el-table-column
                prop="model"
                :label="t('型号', '型號')"
              min-width="120" /><el-table-column
                prop="qty"
                :label="t('数量', '數量')"
              min-width="95" /><el-table-column
                prop="unitPrice"
                :label="t('单价 (HK$)', '單價 (HK$)')"
                min-width="135" ><template #default="{ row }">{{ money(row.unitPrice) }}</template></el-table-column
              /><el-table-column :label="t('小计 (HK$)', '小計 (HK$)')"
                min-width="135" ><template #default="{ row }">{{
                  money(decimal(subtotal(row as Line)))
                }}</template></el-table-column
              ></el-table
            ></template
          >
          <template v-if="pane === 'split'"
            ><h3>{{ t("分摊明细", "分攤明細") }}</h3>
            <el-table :data="links"
              ><el-table-column
                label="ID"
                prop="original.id"
                width="70"
              min-width="120" /><el-table-column
                :label="names[type === 'PAYMENT' ? 'INVOICE' : 'PAYMENT']"
                min-width="175"
                ><template #default="{ row }"
                  ><EntityLink
                    module="finance"
                    :id="
                      type === 'PAYMENT'
                        ? row.original.invoiceId
                        : row.original.paymentId
                    "
                    :number="
                      type === 'PAYMENT'
                        ? numberOf('INVOICE', row.original.invoiceId)
                        : numberOf('PAYMENT', row.original.paymentId)
                    "
                    :tab="
                      type === 'PAYMENT' ? 'invoices' : 'payments'
                    " /></template
              ></el-table-column>
              <el-table-column
                align="right"
                :label="t('原额 (HK$)', '原額 (HK$)')"
                min-width="135" ><template #default="{ row }">{{
                  money(row.original.amount)
                }}</template></el-table-column
              >
              <el-table-column
                align="right"
                :label="t('净额 (HK$)', '淨額 (HK$)')"
                min-width="135" ><template #default="{ row }">{{
                  money(row.totals.net)
                }}</template></el-table-column
              >
              <el-table-column v-if="write" width="110"
                :label="t('操作')" fixed="right" min-width="110"><template #default="{ row }"
                  ><div v-if="cents(row.totals.net) > 0n" class="ec-table-actions">
                    <el-button
                      link
                      type="danger"
                      @click="reverse('ALLOCATION', row as Entry)"
                      >{{ t("红冲", "紅沖") }}</el-button>
                  </div></template
                ></el-table-column
              ></el-table
            >
            <template
              v-if="
                type === 'PAYMENT' && write && cents(focus.totals.balance) > 0n
              "
            >
              <h3>{{ t("按票分摊 · 留空不分摊", "按票分攤 · 留空不分攤") }}</h3>
              <label class="split" v-for="i in available" :key="i.original.id"
                ><b>{{ i.original.invoiceNo }}</b
                ><span
                  >{{ t("应收", "應收") }} HK$ {{ money(i.totals.balance) }}</span
                ><el-input
                  v-model="amounts[i.original.id]"
                  inputmode="decimal"
                  placeholder="0.00"
              /></label>
              <p v-if="!available.length">
                {{ t("暂无可分摊发票", "暫無可分攤發票") }}
              </p></template
            ></template
          >
        </template>
        <template v-if="docs && (mode === 'issue' || pane === 'docs')"
          ><h3>{{ t("资料核对", "資料核對") }}</h3>
          <div class="note">
            {{ t("完工纸", "完工紙") }} {{ docs.papers.join(", ") || "—" }}　SR
            {{ docs.reports.join(", ") || "—" }}　{{ t("客户", "客戶") }} PO
            {{ docs.clientPos.join(", ") || "—" }}　{{ t("照片", "照片") }}
            <a
              v-for="id in docs.photos"
              :key="id"
              :href="'/api/v1/files/' + id"
              target="_blank"
              rel="noopener"
              >#{{ id }} </a
            >{{ docs.photos.length ? "" : "—" }}
          </div>
          <p v-if="docs.fieldPaidExempt" class="flag">{{ exempt }}</p>
          <template v-if="mode === 'issue'"
            ><el-checkbox
              :disabled="source?.missingDocs"
              v-model="bill.missingDocs"
              >{{ t("欠件特批开票", "欠件特批開票") }}</el-checkbox
            >
            <div class="fields" v-if="bill.missingDocs">
              <el-input
                v-model="bill.missingDescription"
                maxlength="500"
                :placeholder="t('欠件说明', '欠件說明')"
              /><el-input
                v-model="bill.waiverReason"
                maxlength="500"
                :placeholder="t('特批原因（必填）', '特批原因（必填）')"
              /></div
          ></template>
          <details v-if="bill.orderId || focus?.original.orderId">
            <summary>{{ t("查看工单原始资料", "查看工單原始資料") }}</summary>
            <CompletionDetails
              :key="bill.orderId || focus?.original.orderId"
              :order-id="(bill.orderId || focus?.original.orderId)!"
              :write="false"
            />
          </details>
        </template>
      </div>
      <template
        v-if="write && (mode !== 'detail' || (pane === 'split' && type === 'PAYMENT' && focus && cents(focus.totals.balance) > 0n))"
        #footer
      >
        <el-button
          type="primary"
          :loading="busy"
          :disabled="!ready"
          @click="submit"
          >{{
            mode === "issue"
              ? t("确认开票", "確認開票")
              : mode === "receive"
                ? t("确认登记", "確認登記")
                : t("确认分摊", "確認分攤")
          }}</el-button
        ></template
        ></component
    >
    <el-dialog
      v-model="red"
      class="ec-dialog-md"
      :title="t('人工红字冲销', '人工紅字沖銷')"
      ><div v-if="target" class="ledger">
        <b>{{ names[kind] }} · {{ numberOf(kind, target.original.id) }}</b>
        <div>{{ t("可红冲金额", "可紅沖金額") }} HK$ {{ money(limit) }}</div>
        <p>
          {{
            t(
              "原账永久保留，已分摊金额请先冲回分摊。",
              "原賬永久保留，已分攤金額請先沖回分攤。",
            )
          }}
        </p>
        <label class="required-label"><span class="sr-only">{{ t("红冲金额", "紅沖金額") }}</span><el-input
          v-model="amount"
          inputmode="decimal"
          :placeholder="t('红冲金额 HK$ 0.00', '紅沖金額 HK$ 0.00')"
        /></label><label class="required-label"><span class="sr-only">{{ t("原因", "原因") }}</span><el-input
          v-model="reason"
          type="textarea"
          maxlength="500"
          :placeholder="t('原因（必填）', '原因（必填）')"
        /></label>
      </div>
      <template #footer>
        <el-button
          type="danger"
          :loading="busy"
          :disabled="
            !valid(amount) || cents(amount) > cents(limit) || !reason.trim()
          "
          @click="
            save('finance/reversals', {
              targetType: kind,
              targetId: target!.original.id,
              amount,
              reason,
            })
          "
          >{{ t("确认红冲", "確認紅沖") }}</el-button
        ></template
      ></el-dialog
    >
  </div>
</template>
<style>
@media print {
  body:has(.invoice-print) * {
    visibility: hidden;
  }
  body:has(.invoice-print) .el-overlay:has(.invoice-print),
  body:has(.invoice-print) .el-overlay-dialog:has(.invoice-print),
  body:has(.invoice-print) .el-dialog:has(.invoice-print) {
    position: static !important;
    overflow: visible !important;
    margin: 0 !important;
    width: 100% !important;
    height: auto !important;
  }
  .invoice-print,
  .invoice-print * {
    visibility: visible !important;
  }
  body:has(.invoice-print) .el-overlay:not(:has(.invoice-print)),
  body:has(.invoice-print) .el-dialog__header,
  body:has(.invoice-print) .el-dialog__footer,
  body:has(.invoice-print) #app {
    display: none;
  }
}
</style>
<style scoped>
.invline {
  display: grid;
  grid-template-columns: 2fr 1.3fr 1fr 1fr 1.4fr 1.3fr 36px;
  gap: 6px;
  align-items: center;
  margin: 10px 0;
  overflow-wrap: anywhere;
}
.watermark {
  position: absolute;
  top: 40%;
  left: 24%;
  transform: rotate(-28deg);
  font-size: 70px;
  color: rgba(185, 45, 40, 0.22);
  pointer-events: none;
}
.signature {
  margin-top: 48px;
  text-align: right;
}
.letterhead {
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-top: 15px solid #efc52a;
  border-radius: 45% 45% 0 0;
  padding: 12px 14px 0;
  font-size: 12px;
  line-height: 1.5;
  print-color-adjust: exact;
}
.invoice-print {
  position: relative;
  width: 100%;
  box-sizing: border-box;
  display: block;
  background: white;
  color: #173232;
  padding: 24px;
  overflow-wrap: anywhere;
}
.invoice-print table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
  table-layout: fixed;
}
.invoice-print td,
.invoice-print th {
  padding: 10px;
  border-bottom: 1px solid #ccd8d8;
}
.invoice-print h3 {
  text-align: right;
}
.ec-invoice-document {
  font-size: 8pt;
}
.ec-invoice-reprint {
  position: absolute;
  top: 42%;
  left: 21%;
  z-index: 1;
  transform: rotate(-28deg);
  color: rgba(185, 45, 40, 0.18) !important;
  font-size: 38pt;
  pointer-events: none;
}
.ec-invoice-billto {
  width: 72%;
  margin-bottom: 3mm;
}
.ec-invoice-meta-three,
.ec-invoice-meta-four {
  margin-top: 2mm;
  font-size: 7.6pt;
  text-align: center;
}
.ec-invoice-meta-three th,
.ec-invoice-meta-four th {
  text-align: center;
}
.ec-invoice-lines {
  margin-top: 3mm;
  font-size: 8pt;
}
.ec-invoice-lines th {
  text-align: center;
}
.ec-invoice-lines td:nth-child(n + 3) {
  text-align: right;
  white-space: nowrap;
}
.ec-invoice-col-item {
  width: 8%;
}
.ec-invoice-col-price,
.ec-invoice-col-amount {
  width: 18%;
}
.ec-invoice-col-qty {
  width: 14%;
}
.ec-invoice-totals {
  width: 72mm;
  margin: 3mm 0 0 auto;
  font-size: 8.5pt;
}
.ec-invoice-totals th {
  width: 55%;
  background: #d1d1d1 !important;
  text-align: left;
}
.ec-invoice-totals td {
  text-align: right;
}
.ec-invoice-net-due th,
.ec-invoice-net-due td {
  font-weight: 700;
  border-top-width: 0.5mm;
}
.ec-invoice-bottom-grid {
  display: grid;
  grid-template-columns: 1.1fr 0.9fr;
  gap: 7mm;
  margin-top: 7mm;
}
.ec-invoice-bottom-grid p {
  margin-top: 2mm;
}
.ec-invoice-cheque-note {
  max-width: 90mm;
}
.ec-invoice-signature {
  text-align: right;
}
.ec-invoice-sign-line {
  margin-top: 6mm;
  padding-top: 1mm;
  border-top: 0.3mm solid #444;
  text-align: left;
}
.finance,
.ledger {
  font-variant-numeric: tabular-nums;
}
.finance :deep(.metrics strong) {
  text-align: left;
  font-size: clamp(18px, 1.65vw, 27px);
  clear: both;
  overflow-wrap: anywhere;
}
.finance :deep(.el-tabs) {
  padding: 0 0 16px;
}
.finance :deep(.el-tabs__header) {
  margin-bottom: 0;
}
.invoice-detail-toolbar {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px 16px;
  margin: 10px 0 16px;
}
.invoice-detail-toolbar__actions,
.invoice-detail-toolbar__metadata {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  min-width: 0;
}
.invoice-detail-toolbar__metadata {
  flex: 1 1 460px;
  justify-content: flex-end;
  color: var(--ec-muted);
  font-size: 12px;
  overflow-wrap: anywhere;
}
.note {
  padding: 15px 18px;
  background: var(--ec-brand-soft);
  color: var(--ec-brand-text);
  border-radius: 10px;
  line-height: 1.8;
}
.document-followup {
  display: grid;
  gap: 5px;
  padding: 12px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  background: var(--el-fill-color-lighter);
}
.document-followup p {
  margin: 0;
}
.document-followup-links {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
}
.flag {
  color: var(--ec-brand-text);
  font-size: 13px;
}
.negative {
  color: var(--el-color-danger);
}
.fields,
.ledger,
.split {
  display: grid;
  gap: 16px;
}
.fields {
  grid-template-columns: 1fr 1fr;
}
.fields label {
  display: grid;
  gap: 8px;
  font-size: 14px;
}
.split {
  grid-template-columns: 1fr 1fr 160px;
  align-items: center;
}
.ledger p,
.ledger h3 {
  margin: 0;
}
.ledger summary {
  cursor: pointer;
  color: var(--ec-brand-text);
}
.ledger a {
  color: inherit;
}
.ledger {
  overflow-wrap: anywhere;
}
.required-label::before,
.required-mark {
  color: var(--el-color-danger);
  font-weight: 700;
}
.required-label::before {
  content: "*";
  margin-right: 4px;
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
</style>
<style scoped>
.billing-form {
  display: grid;
  gap: 16px;
  line-height: 2;
}
</style>
