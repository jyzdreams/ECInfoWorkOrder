<script setup lang="ts">
import {
  route,
  openEntity,
  syncDrawer,
  onPageRefresh,
  type Related,
} from "../navigation";
import { auditNames } from "../auditNames";
import {
  ElForm,
  ElFormItem,
  ElTable,
  ElTableColumn,
  ElDialog,
  ElTabs,
  ElTabPane,
  ElTag,
  ElSelect,
  ElOption,
  ElMessage,
  ElUpload,
  ElRadioGroup,
  ElRadio,
} from "element-plus";
import { watch, computed, onMounted, ref, type Component } from "vue";
import { ElInput, ElButton, ElIcon, ElEmpty } from "element-plus";
import { ArrowRight } from "@element-plus/icons-vue";
import { money } from "../types/finance";
import Metrics from "../components/Metrics.vue";
import CmDirect from "../components/CmDirect.vue";
import QuickQuote from "../components/QuickQuote.vue";
import QuickTender from "../components/QuickTender.vue";
import { api, type Contract } from "../../../shared/api";
import { directory, register } from "../api/calls";
import type { Supervisor } from "../types";
import { upload } from "../api/quotation";
import type { Attachment } from "../types/quotation";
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
  calls: t("待处理 CALL", "待處理 CALL", "Pending calls"),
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
  "dispatch:team": "number name status",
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
  name: t("名称", "名稱", "Name"),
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
  customerName: t("客戶名稱", "客戶名稱", "Customer"),
  remaining: t("余额", "餘額", "Balance"),
  missingDocs: t("欠件提示", "欠件提示", "Missing documents"),
  amount: t("金额", "金額", "Amount"),
}));
type WorkspaceTab = { key: string; title: string; codes: string[] };
const workspaceTabs = computed<WorkspaceTab[]>(() => {
  if (management.value)
    return [
      {
        key: "business",
        title: t("业务工作概览", "業務工作概覽", "Business overview"),
        codes: ["calls", "quotes", "tenders", "dispatch:team"],
      },
      {
        key: "exceptions",
        title: t("异常关注", "異常關注", "Exceptions"),
        codes: ["dispatch", "warehouse:low", "finance:pending"],
      },
    ];
  const sets: Record<string, string[]> = {
    CR: ["calls:open", "quotes", "dispatch"],
    PUR: ["warehouse:incoming", "warehouse:flow", "warehouse:low"],
    TENDER: ["tenders", "tenders:submitted", "tenders:won"],
    SUPERVISOR: ["dispatch:pending", "dispatch:create", "dispatch:team"],
    QUOTER: ["quotes", "quotes:following", "quotes:instant"],
    FINANCE: ["finance:pending", "finance:recent", "finance"],
    WAREHOUSE: ["warehouse", "warehouse:incoming", "warehouse:flow"],
  };
  return (sets[position.value] || jobs.value.slice(0, 3).map((job) => job.code))
    .map((code) => ({
      key: code,
      title:
        code === "finance"
          ? t("应收欠款", "應收欠款", "Accounts receivable")
          : labels.value[code] || labels.value[code.split(":")[0]],
      codes: [code],
    }));
});
const homeTab = ref("");
watch(
  workspaceTabs,
  (tabs) => {
    if (!tabs.some((tab) => tab.key === homeTab.value))
      homeTab.value = tabs[0]?.key || "";
  },
  { immediate: true },
);
const values = computed<Record<string, string>>(() => ({
  NORMAL: t("普通", "普通", "Normal"),
  URGENT: t("紧急", "緊急", "Urgent"),
  VERY_URGENT: t("非常紧急", "非常緊急", "Very urgent"),
  OPEN_POOL: t("待认领", "待認領", "Unclaimed"),
  PENDING_INVOICE: t("待开票", "待開票", "Pending invoice"),
  LOW_STOCK: t("低库存", "低庫存", "Low stock"),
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
  PRIVATE: t("私人", "私人", "Private"),
  GOVERNMENT: t("政府", "政府", "Government"),
  COMMERCIAL: t("商業", "商業", "Commercial"),
  CORPORATE: t("企業", "企業", "Corporate"),
  REPAIR: t("維修", "維修", "Repair"),
  MAINTENANCE: t("保養", "保養", "Maintenance"),
  ENGINEERING: t("工程", "工程", "Engineering"),
  PROJECT: t("工程", "工程", "Project"),
  PHONE: t("電話", "電話", "Phone"),
  WHATSAPP: "WhatsApp",
  EMAIL: t("電郵", "電郵", "Email"),
  ONLINE: t("網上", "網上", "Online"),
  WALK_IN: t("親臨", "親臨", "Walk-in"),
  OTHER: t("其他", "其他", "Other"),
}));
function displayCell(key: string, value: unknown) {
  if (key === "missingDocs")
    return value
      ? t("欠件", "欠件", "Missing documents")
      : t("齐全", "齊全", "Complete");
  if (value == null) return "—";
  if (key === "createdAt" || key === "deadline")
    return String(value).replace("T", " ").slice(0, 16);
  if (key === "amount") return "HK$ " + money(String(value));
  if (["priority", "category", "kind", "sourceType"].includes(key))
    return values.value[String(value)] || t("其他", "其他", "Other");
  return String(value);
}
const quickCardTitle = computed(() =>
  t("快捷操作", "快捷操作", "Quick actions"),
);
type CallDictionaryOption = { itemCode: string; nameCn: string; nameHk: string };
type NewCallDraft = {
  contractId?: number;
  contactSnap: string;
  phoneSnap: string;
  addressSnap: string;
  channel: string;
  callType: string;
  callCode: string;
  jNumber: string;
  description: string;
  priority: string;
  routeType: string;
  closeResult: string;
};
const blankNewCall = (): NewCallDraft => ({
  contactSnap: "",
  phoneSnap: "",
  addressSnap: "",
  channel: "PHONE",
  callType: "M",
  callCode: "",
  jNumber: "",
  description: "",
  priority: "NORMAL",
  routeType: "DISPATCH",
  closeResult: "",
});
const newCallVisible = ref(false),
  newCallSaving = ref(false),
  newCallSearchBusy = ref(false),
  newCallError = ref(""),
  newCallDraft = ref<NewCallDraft>(blankNewCall()),
  newCallContracts = ref<Contract[]>([]),
  newCallContract = ref<Contract>(),
  newCallSupervisors = ref<Supervisor[]>([]),
  newCallSupervisorId = ref<number>(),
  newCallAttachments = ref<(Attachment & { size: number })[]>([]),
  newCallUploading = ref(0),
  newCallDictionaries = ref<Record<string, CallDictionaryOption[]>>({});
const newCallPhonePrefix = ref("+852");
const newCallPhone = computed({
  get: () => newCallDraft.value.phoneSnap.replace(/^\+\d{1,3}\s+/, ""),
  set: (value: string) => (newCallDraft.value.phoneSnap = value),
});
const fallbackNewCallChannels: CallDictionaryOption[] = [
  { itemCode: "PHONE", nameCn: "电话", nameHk: "電話" },
  { itemCode: "WHATSAPP", nameCn: "WhatsApp", nameHk: "WhatsApp" },
  { itemCode: "EMAIL", nameCn: "电邮", nameHk: "電郵" },
  { itemCode: "ONLINE", nameCn: "网上", nameHk: "網上" },
];
const fallbackNewCallTypes: CallDictionaryOption[] = [
  { itemCode: "M", nameCn: "维修", nameHk: "維修" },
  { itemCode: "P", nameCn: "保养", nameHk: "保養" },
  { itemCode: "MP", nameCn: "保养及维修", nameHk: "保養及維修" },
];
const newCallChannels = computed(
  () => newCallDictionaries.value.CHANNEL?.length
    ? newCallDictionaries.value.CHANNEL
    : fallbackNewCallChannels,
);
const newCallTypes = computed(
  () => newCallDictionaries.value.CALL_TYPE?.length
    ? newCallDictionaries.value.CALL_TYPE
    : fallbackNewCallTypes,
);
const newCallRequiresCode = computed(
  () => newCallContract.value?.customer_type === "GOVERNMENT",
);
const newCallCodes = computed(() => newCallDictionaries.value.CALL_CODE || []);
function newCallTypeLabel(option: CallDictionaryOption) {
  if (option.itemCode === "M") return t("维修", "維修", "Repair");
  if (option.itemCode === "P") return t("保养", "保養", "Maintenance");
  if (option.itemCode === "MP")
    return t("保养及维修", "保養及維修", "Repair & maintenance");
  return t(option.nameCn, option.nameHk, option.itemCode);
}
let newCallSearchSequence = 0;
let newCallSupervisorSequence = 0;
async function findNewCallContracts(query: string) {
  const sequence = ++newCallSearchSequence;
  newCallSearchBusy.value = true;
  try {
    const rows = await api<Contract[]>(
      "contracts/search?q=" + encodeURIComponent(query.trim()),
    );
    if (sequence === newCallSearchSequence) {
      const options = rows.slice(0, 50);
      const selected = newCallContract.value;
      if (selected && !options.some((item) => item.id === selected.id))
        options.unshift(selected);
      newCallContracts.value = options;
    }
  } catch {
    if (sequence === newCallSearchSequence) newCallContracts.value = [];
  } finally {
    if (sequence === newCallSearchSequence) newCallSearchBusy.value = false;
  }
}
function splitNewCallPhone(raw: string) {
  const codes = [
    "+852",
    "+86",
    "+853",
    "+886",
    "+65",
    "+60",
    "+44",
    "+1",
    "+81",
    "+82",
    "+66",
    "+61",
  ];
  const code = codes.find((candidate) => raw.startsWith(candidate));
  newCallPhonePrefix.value = code || "+852";
  return code ? raw.slice(code.length).trim() : raw;
}
async function findNewCallSupervisors(query: string) {
  const sequence = ++newCallSupervisorSequence;
  try {
    const rows = await directory(query);
    if (sequence === newCallSupervisorSequence)
      newCallSupervisors.value = rows;
  } catch {
    if (sequence === newCallSupervisorSequence)
      newCallSupervisors.value = [];
  }
}
async function addNewCallAttachment(file: { raw?: File }) {
  if (!file.raw) return;
  newCallUploading.value++;
  try {
    const attachment = await upload(file.raw);
    newCallAttachments.value.push({ ...attachment, size: file.raw.size });
  } catch {
    newCallError.value = t(
      "附件上传失败，请重试。",
      "附件上傳失敗，請重試。",
      "Could not upload the attachment. Try again.",
    );
  } finally {
    newCallUploading.value--;
  }
}
async function loadNewCallDictionaries() {
  if (Object.keys(newCallDictionaries.value).length) return;
  try {
    newCallDictionaries.value = await api<Record<string, CallDictionaryOption[]>>(
      "dicts/active",
    );
  } catch {
    newCallDictionaries.value = {};
  }
}
function openNewCall() {
  newCallDraft.value = blankNewCall();
  newCallPhonePrefix.value = "+852";
  newCallContracts.value = [];
  newCallContract.value = undefined;
  newCallSupervisors.value = [];
  newCallSupervisorId.value = undefined;
  newCallAttachments.value = [];
  newCallError.value = "";
  newCallVisible.value = true;
  void findNewCallContracts("");
  void findNewCallSupervisors("");
  void loadNewCallDictionaries();
}
function selectNewCallContract(value: number | string | undefined) {
  const id = Number(value);
  const contract = Number.isFinite(id)
    ? newCallContracts.value.find((item) => item.id === id)
    : undefined;
  newCallContract.value = contract;
  const phoneSnap = splitNewCallPhone(contract?.phone || "");
  newCallDraft.value = {
    ...newCallDraft.value,
    contractId: contract?.id,
    contactSnap: contract?.contact || "",
    phoneSnap,
    addressSnap: contract?.address || "",
    callCode: "",
    jNumber: contract?.j_number || "",
  };
}
async function submitNewCall() {
  if (newCallSaving.value) return;
  const draft = newCallDraft.value;
  if (!draft.contractId)
    return (newCallError.value = t("请选择合同。", "請選擇合約。", "Choose a contract."));
  if (!draft.contactSnap.trim())
    return (newCallError.value = t("请填写联系人。", "請填寫聯絡人。", "Enter a contact."));
  if (!draft.description.trim())
    return (newCallError.value = t("请填写问题描述。", "請填寫問題描述。", "Enter a description."));
  if (newCallRequiresCode.value && !draft.callCode)
    return (newCallError.value = t("政府客户需要选择 Call 代码。", "政府客戶需要選擇 Call 代碼。", "Choose a call code for this government customer."));
  if (draft.routeType === "DISPATCH" && !newCallSupervisorId.value)
    return (newCallError.value = t("请选择指定主管。", "請選擇指定主管。", "Choose a supervisor for dispatch."));
  if (draft.routeType === "CLOSED_ON_SPOT" && !draft.closeResult.trim())
    return (newCallError.value = t("请填写处理结果。", "請填寫處理結果。", "Enter the resolution."));
  if (newCallUploading.value)
    return (newCallError.value = t("请等待附件上传完成。", "請等待附件上傳完成。", "Wait for attachments to finish uploading."));
  newCallError.value = "";
  newCallSaving.value = true;
  try {
    await register(
      {
        contractId: draft.contractId,
        contactSnap: draft.contactSnap.trim(),
        phoneSnap: newCallPhone.value.trim()
          ? newCallPhonePrefix.value + " " + newCallPhone.value.trim()
          : "",
        addressSnap: draft.addressSnap.trim(),
        channel: draft.channel,
        callType: draft.callType,
        callCode: draft.callCode || undefined,
        jNumber: draft.jNumber.trim() || undefined,
        description: draft.description.trim(),
        priority: draft.priority,
        fileIds: newCallAttachments.value.map((attachment) => attachment.id),
        route: {
          routeType: draft.routeType,
          closeResult:
            draft.routeType === "CLOSED_ON_SPOT"
              ? draft.closeResult.trim()
              : undefined,
          supervisorId:
            draft.routeType === "DISPATCH"
              ? newCallSupervisorId.value
              : undefined,
        },
      },
      crypto.randomUUID(),
    );
    newCallVisible.value = false;
    ElMessage.success(t("已保存", "已儲存", "Saved"));
    await Promise.all([load(), loadCsCalls()]);
  } catch {
    newCallError.value = t("创建失败，请稍后重试。", "建立失敗，請稍後重試。", "Could not create the CALL. Try again.");
  } finally {
    newCallSaving.value = false;
  }
}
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
type TeamOrder = {
  id: number;
  contractNo?: string;
  customerName?: string;
};
type HomeRecord = {
  key: string;
  code: string;
  kind: string;
  number: string;
  summary: string;
  row: Row;
};
const csCalls = ref<Row[]>([]),
  csCallsBusy = ref(false),
  csCallsError = ref(false),
  csTab = ref("today-open");
function hkDate(value: unknown) {
  if (!value) return "";
  const date = new Date(String(value));
  if (Number.isNaN(date.valueOf())) return String(value).slice(0, 10);
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Hong_Kong" }).format(
    date,
  );
}
function isOpenCall(row: Row) {
  return !["CLOSED_ON_SPOT", "CANCELLED"].includes(
    String(row.status || "").toUpperCase(),
  );
}
function callPriority(row: Row) {
  const priority = String(row.priority || "").toUpperCase();
  return priority === "VERY_URGENT" ? 2 : priority === "URGENT" ? 1 : 0;
}
function sortCalls(rows: Row[]) {
  return [...rows].sort(
    (a, b) =>
      callPriority(b) - callPriority(a) ||
      String(b.createdAt || "").localeCompare(String(a.createdAt || "")),
  );
}
async function loadCsCalls() {
  if (position.value !== "CS") return;
  csCallsBusy.value = true;
  csCallsError.value = false;
  const all: Row[] = [];
  let before = "";
  try {
    for (let page = 0; page < 100; page += 1) {
      const query = before ? "?before=" + encodeURIComponent(before) : "?";
      const rows = await api<Row[]>("calls" + query);
      all.push(...rows);
      if (rows.length < 50) break;
      const next = rows.at(-1)?.id;
      if (next == null || String(next) === before) break;
      before = String(next);
    }
    csCalls.value = all;
    if (csTab.value === "today-open") {
      const todayOpen = csTabs.value.find((tab) => tab.key === "today-open");
      const historyOpen = csTabs.value.find((tab) => tab.key === "history-open");
      if (!todayOpen?.rows.length && historyOpen?.rows.length)
        csTab.value = "history-open";
    }
  } catch {
    csCallsError.value = true;
  } finally {
    csCallsBusy.value = false;
  }
}
const csTabs = computed(() => {
  const now = today();
  const rows = csCalls.value;
  const todayOpen = sortCalls(
    rows.filter((row) => {
      const day = hkDate(row.createdAt);
      return isOpenCall(row) && day && day === now;
    }),
  );
  const historyOpen = sortCalls(
    rows.filter((row) => {
      const day = hkDate(row.createdAt);
      return isOpenCall(row) && day && day < now;
    }),
  );
  const createdToday = sortCalls(rows.filter((row) => hkDate(row.createdAt) === now));
  return [
    { key: "today-open", title: t("今日未处理完", "今日未處理完", "Open today"), rows: todayOpen },
    { key: "history-open", title: t("历史未处理完", "歷史未處理完", "Open from earlier"), rows: historyOpen },
    { key: "today-created", title: t("今日新创建", "今日新創建", "Created today"), rows: createdToday },
  ];
});
const activeCsRows = computed(
  () => csTabs.value.find((tab) => tab.key === csTab.value)?.rows || [],
);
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

type QuickAction = {
  key: string;
  title: string;
  icon: Component;
  run: () => void;
};
type DirectTechnician = {
  id: number;
  displayName: string;
  regionCode: string;
  todayCount: number;
  skills: string;
  phone: string;
  email: string;
  onLeave: boolean;
};
const quickQuote = ref<InstanceType<typeof QuickQuote>>(),
  quickTender = ref<InstanceType<typeof QuickTender>>(),
  quickCmDirect = ref<InstanceType<typeof CmDirect>>(),
  directTechnicians = ref<DirectTechnician[]>([]);
async function openQuickCm() {
  try {
    if (!directTechnicians.value.length)
      directTechnicians.value = await api<DirectTechnician[]>("technicians");
    quickCmDirect.value?.open();
  } catch {
    ElMessage.error(t("无法读取师傅名单。", "無法讀取師傅名單。", "Could not load technicians."));
  }
}
const quickActions = computed<QuickAction[]>(() => {
  if (position.value === "ADMIN")
    return [
      {
        key: "new-call",
        title: t("新建 CALL", "新建 CALL", "New CALL"),
        icon: props.icons.calls,
        run: openNewCall,
      },
      {
        key: "new-quote",
        title: t("新增报价", "新增報價", "New quotation"),
        icon: props.icons.quotes,
        run: () => quickQuote.value?.open(),
      },
      {
        key: "new-tender",
        title: t("新增标书", "新增標書", "New tender"),
        icon: props.icons.tenders,
        run: () => quickTender.value?.open(),
      },
      {
        key: "direct-cm",
        title: t("CM 直派", "CM 直派", "Direct CM"),
        icon: props.icons.dispatch,
        run: () => void openQuickCm(),
      },
    ];
  const actions: QuickAction[] = [];
  const used = new Set<string>();
  const add = (key: string, title: string, iconKey: string, run: () => void) => {
    if (used.has(key)) return;
    const icon = props.icons[iconKey];
    if (!icon) return;
    used.add(key);
    actions.push({ key, title, icon, run });
  };
  if (props.access.callWrite)
    add("new-call", t("新建 CALL", "新建 CALL", "New CALL"), "calls", () =>
      openNewCall(),
    );
  if (props.access.write)
    add("new-quote", t("新建报价", "新增報價", "New quotation"), "quotes", () =>
      openEntity("quotes", undefined, "new"),
    );
  if (props.access.tenderWrite)
    add("new-tender", t("新建标书", "新增標書", "New tender"), "tenders", () =>
      openEntity("tenders", undefined, "new"),
    );
  if (props.access.dispatchWrite)
    add("direct-cm", t("CM 直派", "CM 直派", "Direct CM"), "dispatch", () =>
      openEntity("dispatch", undefined, "cm"),
    );
  if (props.access.warehouseWrite)
    add("materials", t("核对备料", "核對備料", "Check materials"), "warehouse", () =>
      openEntity("warehouse"),
    );
  if (props.access.financeWrite)
    add("reconcile", t("核对收款", "核對收款", "Reconcile payment"), "finance", () =>
      openEntity("finance", undefined, "payments"),
    );
  if (position.value === "PUR") {
    add("incoming-po", t("待收货 PO", "待收貨 PO", "Incoming PO"), "warehouse", () =>
      openList("warehouse:incoming"),
    );
    add("low-stock", t("低库存预警", "低庫存預警", "Low stock"), "warehouse", () =>
      openList("warehouse:low"),
    );
  }
  if (position.value === "CR") {
    add("customers", t("客户档案", "客戶檔案", "Customer records"), "registry", () =>
      openEntity("registry"),
    );
    add("quotes", t("报价跟进", "報價跟進", "Quotation follow-up"), "quotes", () =>
      openEntity("quotes", undefined, "OPEN_POOL"),
    );
  }
  if (management.value) {
    add("reports", t("经营看板", "經營看板", "Business reports"), "reports", () =>
      openEntity("reports"),
    );
    add("open-calls", t("待处理 CALL", "待處理 CALL", "Open calls"), "calls", () =>
      openList("calls:open"),
    );
  }
  if (!actions.length) {
    const module = props.modules.find((item) => item.key !== "dashboard");
    if (module)
      add("my-work", module.title, module.key, () => openEntity(module.key));
  }
  return actions;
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
  detailTab.value = "basic";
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
function detailFieldLabel(key: string): string | undefined {
  const names: Record<string, string> = {
    number: t("單據編號", "單據編號", "Reference"),
    callNo: t("CALL 編號", "CALL 編號", "CALL number"),
    callCode: t("CALL 編號", "CALL 編號", "CALL number"),
    quoteNo: t("報價編號", "報價編號", "Quotation number"),
    tenderNo: t("標書編號", "標書編號", "Tender number"),
    orderNo: t("工單編號", "工單編號", "Work order number"),
    mrNo: t("MR 編號", "MR 編號", "MR number"),
    poNo: t("PO 編號", "PO 編號", "PO number"),
    invoiceNo: t("發票編號", "發票編號", "Invoice number"),
    paymentNo: t("收款編號", "收款編號", "Payment number"),
    receiptNo: t("收款編號", "收款編號", "Receipt number"),
    title: t("摘要", "摘要", "Summary"),
    description: t("問題描述", "問題描述", "Problem description"),
    problem: t("問題描述", "問題描述", "Problem description"),
    customerNameSnap: t("客戶名稱", "客戶名稱", "Customer"),
    customerName: t("客戶名稱", "客戶名稱", "Customer"),
    customer_name: t("客戶名稱", "客戶名稱", "Customer"),
    name: t("名稱", "名稱", "Name"),
    contractNo: t("合同號", "合同號", "Contract number"),
    callType: t("類型", "類型", "Type"),
    customerType: t("客戶類型", "客戶類型", "Customer type"),
    regionCode: t("區域", "區域", "Region"),
    customerRegion: t("區域", "區域", "Region"),
    region: t("區域", "區域", "Region"),
    contactSnap: t("聯絡人", "聯絡人", "Contact"),
    contact: t("聯絡人", "聯絡人", "Contact"),
    contactName: t("聯絡人", "聯絡人", "Contact"),
    phoneSnap: t("電話", "電話", "Phone"),
    phone: t("電話", "電話", "Phone"),
    addressSnap: t("地址", "地址", "Address"),
    address: t("地址", "地址", "Address"),
    priority: t("優先級", "優先級", "Priority"),
    status: t("狀態", "狀態", "Status"),
    state: t("狀態", "狀態", "Status"),
    channel: t("來源方式", "來源方式", "Channel"),
    category: t("類別", "類別", "Category"),
    tenderCategory: t("標書類別", "標書類別", "Tender category"),
    sourceType: t("來源類型", "來源類型", "Source type"),
    kind: t("類型", "類型", "Type"),
    createdAt: t("建立時間", "建立時間", "Created"),
    updatedAt: t("更新時間", "更新時間", "Updated"),
    receivedAt: t("收貨時間", "收貨時間", "Received"),
    deadline: t("截止時間", "截止時間", "Deadline"),
    deadlineAt: t("截止時間", "截止時間", "Deadline"),
    dueDate: t("到期日", "到期日", "Due date"),
    expectedDate: t("預計到貨", "預計到貨", "Expected arrival"),
    sourceDate: t("來源日期", "來源日期", "Source date"),
    createdByName: t("建立人", "建立人", "Created by"),
    ownerName: t("負責人", "負責人", "Owner"),
    supervisorName: t("直屬主管", "直屬主管", "Supervisor"),
    actor: t("操作人", "操作人", "Operator"),
    action: t("操作", "操作", "Action"),
    order: t("工單", "工單", "Work order"),
    mr: t("材料申請", "材料申請", "Material request"),
    original: t("原始資料", "原始資料", "Source record"),
    totals: t("金額匯總", "金額匯總", "Totals"),
    stages: t("階段", "階段", "Stages"),
    serviceReports: t("服務報告", "服務報告", "Service reports"),
    completionPaper: t("完工紙", "完工紙", "Completion paper"),
    travelExpenses: t("車資", "車資", "Travel expenses"),
    files: t("附件", "附件", "Attachments"),
    materials: t("材料", "材料", "Materials"),
    reworks: t("返修記錄", "返修記錄", "Rework"),
    history: t("歷史記錄", "歷史記錄", "History"),
    header: t("關聯客戶與合同", "關聯客戶與合同", "Client and contract"),
    workOrders: t("相關工單", "相關工單", "Related work orders"),
    qty: t("數量", "數量", "Quantity"),
    quantity: t("數量", "數量", "Quantity"),
    skuCode: t("物料編號", "物料編號", "SKU"),
    location: t("庫位", "庫位", "Location"),
    supplierName: t("供應商", "供應商", "Supplier"),
    remark: t("備註", "備註", "Remark"),
    note: t("備註", "備註", "Note"),
    budget: t("預算", "預算", "Budget"),
    actualCost: t("實際成本", "實際成本", "Actual cost"),
    seq: t("序號", "序號", "Sequence"),
    stageName: t("階段名稱", "階段名稱", "Stage"),
    stageStatus: t("階段狀態", "階段狀態", "Stage status"),
    technicians: t("技術人員", "技術人員", "Technicians"),
    paymentMethod: t("付款方式", "付款方式", "Payment method"),
    amount: t("金額", "金額", "Amount"),
    remaining: t("餘額", "餘額", "Balance"),
    contract_no: t("合同號", "合同號", "Contract number"),
  };
  return names[key];
}
function isInternalIdField(key: string) {
  const normalized = key.replace(/[^a-z0-9]/gi, "").toLowerCase();
  return (
    normalized === "id" ||
    normalized.endsWith("id") ||
    normalized.endsWith("ids") ||
    ["createdby", "updatedby", "assignedto", "owner"].includes(normalized)
  );
}
function fieldLabel(key: string) {
  return detailFieldLabel(key) || columns.value[key] || t("其他資料", "其他資料", "Other details");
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
  if (key === "action")
    return auditNames.value[code] || t("业务更新", "業務更新", "Business update");
  if (["createdAt", "updatedAt", "receivedAt", "deadlineAt", "deadline", "dueDate", "expectedDate", "sourceDate"].includes(key))
    return code.replace("T", " ").slice(0, 16);
  if (["priority", "kind", "callType", "customerType", "sourceType", "paymentMethod", "channel", "category", "tenderCategory", "frequency", "handoverStatus"].includes(key))
    return values.value[code] || t("其他", "其他", "Other");
  return code;
}
function detailEntries(record: Record<string, unknown>) {
  return Object.entries(record).filter(
    ([key, value]) =>
      !isInternalIdField(key) &&
      !!detailFieldLabel(key) &&
      value != null &&
      value !== "" &&
      ["string", "number", "boolean"].includes(typeof value),
  ) as [string, unknown][];
}
const detailBlocks = computed<DetailBlock[]>(() => {
  const root = detailData.value;
  if (!isRecord(root)) return [];
  const blocks: DetailBlock[] = [];
  const top = detailEntries(root);
  if (top.length) blocks.push({ key: "basic", title: t("基本资料", "基本資料", "Details"), entries: top });
  for (const [key, value] of Object.entries(root)) {
    if (isRecord(value) && detailFieldLabel(key)) {
      const entries = detailEntries(value);
      if (entries.length) blocks.push({ key, title: fieldLabel(key), entries });
    } else if (Array.isArray(value) && value.length && detailFieldLabel(key)) {
      const rows = value.map((item) =>
        isRecord(item) ? (item as Row) : ({ value: item } as Row),
      ).filter((row) => detailListColumns([row]).length);
      if (rows.length) blocks.push({ key, title: fieldLabel(key), rows });
    }
  }
  return blocks;
});
const detailTab = ref("basic");
function isHistoryBlock(key: string) {
  return ["history", "logs", "activity", "audit", "events", "operations", "operationlogs", "timeline"].includes(
    key.replace(/[^a-z0-9]/gi, "").toLowerCase(),
  );
}
const detailTabs = computed(() => {
  const blocks = detailBlocks.value;
  const basic = blocks.filter((block) => block.key === "basic");
  const related = blocks.filter(
    (block) => block.key !== "basic" && !isHistoryBlock(block.key),
  );
  const history = blocks.filter((block) => isHistoryBlock(block.key));
  return [
    {
      key: "basic",
      title: t("基本资料", "基本資料", "Basic information"),
      blocks: basic,
    },
    {
      key: "related",
      title: t("明细与关联", "明細與關聯", "Details & related"),
      blocks: related,
    },
    {
      key: "history",
      title: t("操作日志 / 历史记录", "操作日誌 / 歷史記錄", "Activity / history"),
      blocks: history,
    },
  ].filter((tab) => tab.blocks.length);
});
watch(
  detailTabs,
  (tabs) => {
    if (!tabs.some((tab) => tab.key === detailTab.value))
      detailTab.value = tabs[0]?.key || "basic";
  },
  { immediate: true },
);
function detailListColumns(rows: Row[]) {
  const first = rows[0];
  return first
    ? Object.keys(first)
        .filter(
          (key) =>
            !isInternalIdField(key) &&
            !!detailFieldLabel(key) &&
            rows.some((row) => row[key] != null && row[key] !== ""),
        )
        .slice(0, 6)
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
    const tasks: Record<string, Row[]> = { ...data.tasks };
    if (
      (position.value === "SUPERVISOR" || management.value) &&
      tasks["dispatch:team"]?.length
    ) {
      try {
        const orders = await api<TeamOrder[]>("work-orders");
        const names = new Map(
          orders.map((order) => [
            order.id,
            [order.contractNo, order.customerName].filter(Boolean).join(" · "),
          ]),
        );
        tasks["dispatch:team"] = tasks["dispatch:team"].map((row) => ({
          ...row,
          name: names.get(Number(row.id)) || row.title || "—",
        }));
      } catch {
        tasks["dispatch:team"] = tasks["dispatch:team"].map((row) => ({
          ...row,
          name: row.title || "—",
        }));
      }
    }
    results.value = tasks;
    due.value = data.outstanding == null ? "—" : money(data.outstanding);
  } catch {
    activity.value = [];
    counts.value = {};
    due.value = "—";
    const codes = new Set([
      ...jobs.value.map((job) => job.code),
      ...workspaceTabs.value.flatMap((tab) => tab.codes),
    ]);
    results.value = Object.fromEntries([...codes].map((code) => [code, null]));
  } finally {
    busy.value = false;
  }
}
function refreshDashboardAfterQuickAction() {
  void load();
}
function reloadDashboard() {
  void load();
  if (position.value === "CS") void loadCsCalls();
}
onMounted(reloadDashboard);
onPageRefresh(reloadDashboard);
function exceptionCount() {
  const exceptions = workspaceTabs.value.find((tab) => tab.key === "exceptions");
  return exceptions ? homeTabCount(exceptions) : 0;
}
const cards = computed(() =>
  jobs.value.map((j) => ({
    ...j,
    icon: props.icons[j.code.split(":")[0]],
    count:
      j.code === "finance"
        ? due.value
        : j.code === "dispatch" && management.value
          ? exceptionCount()
          : (counts.value[j.code] ?? results.value[j.code]?.length ?? "—"),
  })),
);
const activeWorkspaceTab = computed(
  () => workspaceTabs.value.find((tab) => tab.key === homeTab.value),
);
function homeTabCount(tab: WorkspaceTab) {
  return tab.codes.reduce(
    (count, code) =>
      count + (counts.value[code] ?? results.value[code]?.length ?? 0),
    0,
  );
}
function homeStatus(code: string, row: Row) {
  const status = String(row.status || "").trim().toUpperCase();
  if (status) return status;
  if (code === "warehouse:low") return "LOW_STOCK";
  if (code === "finance:pending")
    return row.missingDocs ? "MISSING_DOCUMENTS" : "PENDING_INVOICE";
  return "";
}
const adminWorkspaceRows = computed<HomeRecord[]>(() => {
  const codes = activeWorkspaceTab.value?.codes || [];
  return codes
    .flatMap((code) =>
      (results.value[code] || []).slice(0, 3).map((row) => ({ code, row })),
    )
    .slice(0, 12)
    .map(({ code, row }) => ({
      key: code + ":" + String(row.id ?? row.number ?? row.createdAt ?? ""),
      code,
      kind: labels.value[code] || labels.value[code.split(":")[0]] || code,
      number: String(reference(row) || "—"),
      summary: String(
        row.name ||
          row.title ||
          row.customerNameSnap ||
          row.customerName ||
          row.contractNo ||
          row.description ||
          "—",
      ),
      row,
    }));
});
const workspaceRows = computed<Row[]>(() => {
  const tab = activeWorkspaceTab.value;
  if (!tab || management.value) return [];
  return results.value[tab.codes[0]] || [];
});
const workspaceColumns = computed(() => {
  const code = activeWorkspaceTab.value?.codes[0] || "";
  const first = workspaceRows.value[0];
  return (tables[code] || "number title status createdAt")
    .split(" ")
    .filter((key) => !first || first[key] !== undefined);
});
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
      <h2>{{ t("欢迎回来，", "歡迎回來，", "Welcome back, ") }}{{ login }}</h2>
      <span>{{ role }}</span>
    </div>
  </div>
  <Metrics
    :class="{ 'admin-metrics': management }"
    :items="cards"
    @update:model-value="openList($event)"
  />
  <div class="desk">
    <section class="home-workspace">
      <div v-if="management" class="role-home-workspace">
        <h3>{{ t("全局经营工作台", "全局經營工作台", "Management workspace") }}</h3>
        <el-tabs v-model="homeTab" type="card" class="role-home-tabs">
          <el-tab-pane
            v-for="tab in workspaceTabs"
            :key="tab.key"
            :name="tab.key"
          >
            <template #label>
              <span class="cs-tab-label">
                {{ tab.title }}
                <el-tag size="small" round>{{ homeTabCount(tab) }}</el-tag>
              </span>
            </template>
            <el-table
              v-if="adminWorkspaceRows.length"
              class="role-home-table"
              :data="adminWorkspaceRows"
              row-key="key"
              @row-click="(record) => openDetail(record.code, record.row)"
            >
              <el-table-column
                prop="kind"
                :label="t('业务类型', '業務類型', 'Workstream')"
                width="132"
              />
              <el-table-column
                prop="number"
                :label="t('编号', '編號', 'Reference')"
                width="174"
              />
              <el-table-column
                prop="summary"
                :label="t('摘要', '摘要', 'Summary')"
                min-width="180"
                show-overflow-tooltip
              />
              <el-table-column
                prop="status"
                :label="t('状态', '狀態', 'Status')"
                width="118"
              >
                <template #default="{ row }">
                  <StatusTag
                    v-if="homeStatus(row.code, row.row)"
                    :status="homeStatus(row.code, row.row)"
                  />
                  <span v-else>—</span>
                </template>
              </el-table-column>
            </el-table>
            <el-empty
              v-else-if="!busy"
              :description="t('暂无记录', '暫無記錄', 'No records')"
              :image-size="58"
            />
          </el-tab-pane>
        </el-tabs>
      </div>
      <div v-else-if="position === 'CS'" class="cs-call-workspace">
        <div class="card-heading cs-call-heading">
          <h3>{{ t("CALL 工作台", "CALL 工作台", "CALL workspace") }}</h3>
        </div>
        <el-tabs v-model="csTab" type="card" class="cs-home-tabs">
          <el-tab-pane v-for="tab in csTabs" :key="tab.key" :name="tab.key">
            <template #label>
              <span class="cs-tab-label">
                {{ tab.title }}
                <el-tag size="small" round>{{ tab.rows.length }}</el-tag>
              </span>
            </template>
            <el-table
              v-if="tab.rows.length"
              class="cs-calls-table"
              :data="tab.rows"
              :loading="csCallsBusy"
              row-key="id"
              @row-click="(row) => openDetail('calls:open', row)"
            >
              <el-table-column
                prop="callNo"
                :label="t('CALL 编号', 'CALL 編號', 'CALL number')"
                width="190"
                class-name="cs-call-reference"
              >
                <template #default="{ row }">{{ row.callNo || row.number || "—" }}</template>
              </el-table-column>
              <el-table-column
                prop="customerNameSnap"
                :label="t('客户名称', '客戶名稱', 'Customer')"
                width="150"
              />
              <el-table-column
                prop="description"
                :label="t('摘要', '摘要', 'Summary')"
                min-width="185"
              >
                <template #default="{ row }">{{ row.description || row.title || "—" }}</template>
              </el-table-column>
              <el-table-column
                prop="priority"
                :label="t('优先级', '優先級', 'Priority')"
                width="82"
              >
                <template #default="{ row }">
                  <el-tag
                    size="small"
                    :type="callPriority(row) ? 'danger' : 'info'"
                    >{{ displayCell("priority", row.priority) }}</el-tag
                  >
                </template>
              </el-table-column>
              <el-table-column
                prop="status"
                :label="t('状态', '狀態', 'Status')"
                width="104"
              >
                <template #default="{ row }"><StatusTag :status="row.status" /></template>
              </el-table-column>
              <el-table-column
                prop="createdAt"
                :label="t('时间', '時間', 'Time')"
                width="145"
              >
                <template #default="{ row }">{{ displayCell("createdAt", row.createdAt) }}</template>
              </el-table-column>
            </el-table>
            <el-empty
              v-else-if="!csCallsBusy && !csCallsError"
              :description="t('此页签暂无 CALL', '此頁籤暫無 CALL', 'No CALLs in this tab')"
              :image-size="54"
            />
          </el-tab-pane>
        </el-tabs>
        <p v-if="csCallsError" class="cs-call-error" role="alert">
          {{ t("CALL 列表读取失败，请重试。", "CALL 列表讀取失敗，請重試。", "Could not load CALLs. Try again.") }}
        </p>
      </div>
      <div v-else class="role-home-workspace">
        <h3>{{ t("工作台", "工作台", "My workspace") }}</h3>
        <el-tabs v-model="homeTab" type="card" class="role-home-tabs">
          <el-tab-pane
            v-for="tab in workspaceTabs"
            :key="tab.key"
            :name="tab.key"
          >
            <template #label>
              <span class="cs-tab-label">
                {{ tab.title }}
                <el-tag size="small" round>{{ homeTabCount(tab) }}</el-tag>
              </span>
            </template>
            <p v-if="results[tab.codes[0]] === null" class="role-home-error" role="alert">
              {{ t("读取失败，请刷新首页后重试。", "讀取失敗，請重新整理首頁後重試。", "Could not load this list. Refresh and try again.") }}
            </p>
            <el-table
              v-else-if="workspaceRows.length"
              class="role-home-table"
              :data="workspaceRows"
              row-key="id"
              @row-click="(row) => openDetail(tab.codes[0], row)"
            >
              <el-table-column
                v-for="key in workspaceColumns"
                :key="key"
                :prop="key"
                :label="columns[key]"
                :min-width="key === 'number' ? 126 : key === 'createdAt' ? 160 : 82"
                :show-overflow-tooltip="key !== 'createdAt'"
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
            <el-empty
              v-else-if="!busy"
              :description="t('暂无记录', '暫無記錄', 'No records')"
              :image-size="58"
            />
          </el-tab-pane>
        </el-tabs>
      </div>
    </section>
    <aside class="dashboard-sidebar">
      <section class="side-card quick-card">
        <div class="card-heading">
          <h3>
            {{ quickCardTitle }}
          </h3>
        </div>
        <div class="quick-actions">
          <el-button
            v-for="action in quickActions"
            :key="action.key"
            class="quick-tile"
            @click="action.run"
            ><el-icon :size="19"><component :is="action.icon" /></el-icon>
            <span>{{ action.title }}</span></el-button
          >
          <p v-if="!quickActions.length" class="quiet">
            {{ t("暂无可用快捷操作", "暫無可用快捷操作", "No quick actions") }}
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
    class="dashboard-list-dialog ec-dialog-lg"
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
      </div>
    </template>
    <div class="dashboard-dialog-actions">
      <el-button text @click="fullPage(listCode)">{{
        t("更多", "更多", "More")
      }}</el-button>
    </div>
    <el-table
      v-if="listRows.length"
      :data="listRows"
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
    class="dashboard-detail-dialog ec-dialog-lg"
    append-to-body
  >
    <template #header>
      <div class="dashboard-dialog-header">
        <div>
          <h3>{{ reference(detailRow || {}) || detailRow?.title || listTitle }}</h3>
          <small>{{ detailTitle }}</small>
        </div>
      </div>
    </template>
    <div class="dashboard-dialog-actions">
      <el-button text @click="fullPage(detailCode, detailRow)">{{
        t("更多", "更多", "More")
      }}</el-button>
    </div>
    <p v-if="detailNote" class="dashboard-dialog-note" role="status">
      {{ detailNote }}
    </p>
    <p v-if="detailBusy" class="dashboard-dialog-loading" role="status">
      {{ t("正在读取详情…", "正在讀取詳情…", "Loading details…") }}
    </p>
    <el-tabs
      v-else-if="detailTabs.length"
      v-model="detailTab"
      class="dashboard-detail-tabs"
    >
      <el-tab-pane
        v-for="tab in detailTabs"
        :key="tab.key"
        :name="tab.key"
      >
        <template #label>{{ tab.title }}</template>
        <section
          v-for="block in tab.blocks"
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
      </el-tab-pane>
    </el-tabs>
    <el-empty
      v-else
      :description="t('暂无可显示的详情', '暫無可顯示的詳情', 'No detail fields available')"
    />
  </el-dialog>
  <el-dialog
    v-model="newCallVisible"
    class="dashboard-new-call-dialog ec-dialog-lg"
    append-to-body
    :close-on-click-modal="!newCallSaving"
    :close-on-press-escape="!newCallSaving"
    :show-close="!newCallSaving"
  >
    <template #header>
      <div class="new-call-dialog-header">
        <h3>{{ t("新建 CALL", "新建 CALL", "New CALL") }}</h3>
      </div>
    </template>
    <el-form
      class="new-call-form"
      label-position="top"
      :disabled="newCallSaving"
      @submit.prevent="submitNewCall"
    >
      <div class="new-call-grid">
        <el-form-item
          class="new-call-full"
          required
          :label="t('合同', '合約', 'Contract')"
        >
          <el-select
            v-model="newCallDraft.contractId"
            filterable
            remote
            clearable
            style="width: 100%"
            :remote-method="findNewCallContracts"
            :loading="newCallSearchBusy"
            :placeholder="t('合同号 / 客户名', '合約號 / 客戶名稱', 'Contract or customer')"
            @change="selectNewCallContract"
          >
            <el-option
              v-for="contract in newCallContracts"
              :key="contract.id"
              :value="contract.id"
              :label="contract.contract_no + ' · ' + contract.name"
            />
          </el-select>
        </el-form-item>
        <el-form-item :label="t('CALL 编号（自动生成）', 'CALL 編號（自動生成）', 'CALL number (auto generated)')">
          <el-input
            :model-value="t('提交后自动生成', '提交後自動產生', 'Generated on submit')"
            readonly
          />
        </el-form-item>
        <el-form-item :label="t('建立人', '建立人', 'Created by')">
          <el-input :model-value="props.login || '—'" readonly />
        </el-form-item>
        <el-form-item required :label="t('联系人', '聯絡人', 'Contact')">
          <el-input v-model="newCallDraft.contactSnap" maxlength="100" />
        </el-form-item>
        <el-form-item :label="t('电话', '電話', 'Phone')">
          <el-input v-model="newCallPhone" maxlength="34">
            <template #prepend>
              <el-select v-model="newCallPhonePrefix" style="width: 92px">
                <el-option
                  v-for="prefix in ['+852', '+86', '+853', '+886', '+65', '+60', '+44', '+1', '+81', '+82', '+66', '+61']"
                  :key="prefix"
                  :value="prefix"
                  :label="prefix"
                />
              </el-select>
            </template>
          </el-input>
        </el-form-item>
        <el-form-item class="new-call-full" :label="t('地址', '地址', 'Address')">
          <el-input v-model="newCallDraft.addressSnap" maxlength="500" />
        </el-form-item>
        <el-form-item
          class="new-call-full"
          required
          :label="t('处理方式', '處理方式', 'Process')"
        >
          <el-radio-group v-model="newCallDraft.routeType" class="new-call-route">
            <el-radio value="DISPATCH">{{ t("转派工", "轉派工", "Dispatch") }}</el-radio>
            <el-radio value="QUOTE_POOL">{{ t("转报价", "轉報價", "Quote") }}</el-radio>
            <el-radio value="CLOSED_ON_SPOT">{{ t("即时解决", "即時解決", "Resolve now") }}</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item
          v-if="newCallDraft.routeType === 'DISPATCH'"
          required
          :label="t('指定主管', '指定主管', 'Supervisor')"
        >
          <el-select
            v-model="newCallSupervisorId"
            filterable
            remote
            style="width: 100%"
            :remote-method="findNewCallSupervisors"
            :placeholder="t('搜索主管姓名或区域', '搜尋主管姓名或區域', 'Search supervisors')"
          >
            <el-option
              v-for="person in newCallSupervisors"
              :key="person.id"
              :value="person.id"
              :label="person.displayName + '（' + person.regionCode + '）'"
            />
          </el-select>
        </el-form-item>
        <el-form-item
          v-if="newCallDraft.routeType === 'CLOSED_ON_SPOT'"
          class="new-call-full"
          required
          :label="t('处理结果', '處理結果', 'Resolution')"
        >
          <el-input
            v-model="newCallDraft.closeResult"
            type="textarea"
            :rows="3"
            maxlength="16000"
          />
        </el-form-item>
        <el-form-item :label="t('优先级', '優先級', 'Priority')">
          <el-select v-model="newCallDraft.priority" style="width: 100%">
            <el-option :label="t('普通', '普通', 'Normal')" value="NORMAL" />
            <el-option :label="t('紧急', '緊急', 'Urgent')" value="URGENT" />
            <el-option :label="t('非常紧急', '非常緊急', 'Very urgent')" value="VERY_URGENT" />
          </el-select>
        </el-form-item>
        <el-form-item :label="t('来源', '來源', 'Channel')">
          <el-select v-model="newCallDraft.channel" style="width: 100%">
            <el-option
              v-for="option in newCallChannels"
              :key="option.itemCode"
              :value="option.itemCode"
              :label="t(option.nameCn, option.nameHk, option.itemCode)"
            />
          </el-select>
        </el-form-item>
        <el-form-item :label="t('类型', '類型', 'Type')">
          <el-select v-model="newCallDraft.callType" style="width: 100%">
            <el-option
              v-for="option in newCallTypes"
              :key="option.itemCode"
              :value="option.itemCode"
              :label="newCallTypeLabel(option)"
            />
          </el-select>
        </el-form-item>
        <el-form-item
          v-if="newCallRequiresCode"
          required
          :label="t('Call 代码', 'Call 代碼', 'Call code')"
        >
          <el-select v-model="newCallDraft.callCode" style="width: 100%">
            <el-option
              v-for="option in newCallCodes"
              :key="option.itemCode"
              :value="option.itemCode"
              :label="option.itemCode + ' ' + t(option.nameCn, option.nameHk)"
            />
          </el-select>
        </el-form-item>
        <el-form-item v-if="newCallRequiresCode" :label="'J Number'">
          <el-input v-model="newCallDraft.jNumber" maxlength="80" />
        </el-form-item>
        <el-form-item
          class="new-call-full"
          required
          :label="t('问题描述', '問題描述', 'Description')"
        >
          <el-input
            v-model="newCallDraft.description"
            type="textarea"
            :rows="5"
            maxlength="16000"
          />
        </el-form-item>
        <el-form-item class="new-call-full" :label="t('附件', '附件', 'Attachments')">
          <el-upload
            :auto-upload="false"
            :show-file-list="false"
            multiple
            accept=".png,.jpg,.jpeg,.pdf"
            :on-change="addNewCallAttachment"
          >
            <el-button :loading="!!newCallUploading">{{
              t("上传附件", "上傳附件", "Upload files")
            }}</el-button>
          </el-upload>
          <el-tag
            v-for="(attachment, index) in newCallAttachments"
            :key="attachment.id"
            closable
            @close="newCallAttachments.splice(index, 1)"
          >
            {{ attachment.originalName }} · {{ Math.ceil(attachment.size / 1024) }} KB
          </el-tag>
        </el-form-item>
      </div>
      <p v-if="newCallError" class="new-call-error" role="alert">{{ newCallError }}</p>
    </el-form>
    <template #footer>
      <div class="new-call-footer">
        <el-button :disabled="newCallSaving" @click="newCallVisible = false">
          {{ t("取消", "取消", "Cancel") }}
        </el-button>
        <el-button type="primary" :loading="newCallSaving" @click="submitNewCall">
          {{ t("提交 CALL", "提交 CALL", "Create CALL") }}
        </el-button>
      </div>
    </template>
  </el-dialog>
  <QuickQuote ref="quickQuote" @created="refreshDashboardAfterQuickAction" />
  <QuickTender ref="quickTender" @created="refreshDashboardAfterQuickAction" />
  <CmDirect
    v-if="position === 'ADMIN'"
    ref="quickCmDirect"
    :techs="directTechnicians"
    :show-trigger="false"
    @saved="refreshDashboardAfterQuickAction"
  />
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
  flex: 1 1 auto;
  width: 100%;
  min-width: 0;
  box-sizing: border-box;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding-right: 44px;
}
.dashboard-list-dialog :deep(.el-dialog__header),
.dashboard-detail-dialog :deep(.el-dialog__header) {
  display: flex;
  box-sizing: border-box;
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
.dashboard-dialog-actions {
  display: flex;
  justify-content: flex-end;
  margin-bottom: 8px;
}
.dashboard-dialog-actions .el-button {
  margin: 0;
}
.dashboard-dialog-header .el-button {
  flex: none;
  margin: 0;
}
.dashboard-detail-tabs :deep(.el-tabs__header) {
  position: sticky;
  top: 0;
  z-index: 2;
  margin-bottom: 16px;
  background: var(--ec-surface);
}
.dashboard-detail-tabs :deep(.el-tabs__content) {
  min-height: 120px;
}
.new-call-dialog-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-right: 44px;
}
.new-call-dialog-header h3 {
  margin: 0;
}
.new-call-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 16px;
}
.new-call-full {
  grid-column: 1 / -1;
}
.new-call-route {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 18px;
}
.new-call-footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}
.new-call-error {
  margin: 4px 0 0;
  color: var(--ec-danger);
  font-size: 13px;
}
.home-workspace {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 440px;
  padding: 18px;
  border: 1px solid var(--ec-border);
  border-radius: 14px;
  background: var(--ec-surface);
  box-shadow: 0 3px 14px #1739530a;
}
.role-home-workspace {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}
.role-home-tabs {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}
.role-home-tabs :deep(.el-tabs__content) {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}
.role-home-tabs :deep(.el-tab-pane) {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}
.role-home-table {
  flex: 1;
  width: 100%;
  min-height: 220px;
  cursor: pointer;
}
.role-home-error {
  margin: 14px 0;
  color: var(--ec-danger);
}
.cs-call-heading {
  margin-bottom: 12px;
}
.cs-call-heading .el-button {
  gap: 6px;
}
.cs-call-workspace {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}
.cs-home-tabs {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}
.cs-home-tabs :deep(.el-tabs__content) {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}
.cs-home-tabs :deep(.el-tab-pane) {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}
.cs-home-tabs :deep(.el-empty) {
  flex: 1;
  min-height: 220px;
}
.cs-tab-label {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.cs-tab-label .el-tag {
  min-width: 22px;
  justify-content: center;
}
.cs-calls-table {
  width: 100%;
  cursor: pointer;
}
.cs-calls-table :deep(.el-table__cell .cell) {
  line-height: 1.4;
  overflow-wrap: anywhere;
  text-overflow: clip;
  white-space: normal;
}
.cs-calls-table :deep(.cs-call-reference .cell) {
  white-space: nowrap;
}
.cs-calls-table :deep(.el-table__row) {
  cursor: pointer;
}
.cs-call-error {
  margin: 12px 0 0;
  color: var(--ec-danger);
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
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 9px;
  margin-bottom: 0;
}
.quick-actions :deep(.el-button.quick-tile) {
  display: flex;
  width: 100%;
  min-height: 42px;
  height: 42px;
  flex-direction: row;
  align-items: center;
  justify-content: flex-start;
  gap: 10px;
  margin: 0;
  padding: 5px 10px;
  border-radius: 10px;
  white-space: nowrap;
  transition:
    transform 140ms ease,
    box-shadow 140ms ease,
    border-color 140ms ease;
}
.quick-actions :deep(.el-button.quick-tile:hover) {
  transform: translateY(-2px);
  box-shadow: 0 5px 15px #17395318;
  border-color: var(--ec-brand);
}
.quick-actions :deep(.el-button.quick-tile > .el-icon) {
  display: grid;
  flex: none;
  width: 30px;
  height: 30px;
  place-items: center;
  border-radius: 8px;
  background: var(--ec-brand-soft);
  color: var(--ec-brand-text);
}
.quick-actions :deep(.el-button.quick-tile span) {
  display: flex;
  min-width: 0;
  align-items: center;
  justify-content: flex-start;
  overflow: hidden;
  text-overflow: ellipsis;
  text-align: left;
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
  grid-template-columns: minmax(0, 2.35fr) minmax(340px, 1fr);
  gap: 18px;
  align-items: stretch;
}
.desk > section {
  display: flex;
  flex-direction: column;
}
.desk > section > .el-empty {
  flex: 1;
  min-height: 220px;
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
@media (max-width: 700px) {
  .new-call-grid {
    grid-template-columns: 1fr;
  }
  .new-call-full {
    grid-column: auto;
  }
}
</style>
