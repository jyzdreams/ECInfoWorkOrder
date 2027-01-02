<script setup lang="ts">
import CsvExport from "../components/CsvExport.vue";
import EntityLink from "../components/EntityLink.vue";
import OperationLog from "../components/OperationLog.vue";
import {
  route as currentRoute,
  syncDrawer,
  onPageRefresh,
} from "../navigation";
import {
  ElDialog,
  ElDescriptions,
  ElDescriptionsItem,
  ElCard,
} from "element-plus";
import StatusTag from "../../../shared/StatusTag.vue";
import { Search } from "@element-plus/icons-vue";
import CallImportModal from "../components/CallImportModal.vue";
import CustomerPickerModal from "../components/CustomerPickerModal.vue";
import DetailDrawerHeader, {
  drawerWidthOf,
  type DrawerSizeMode,
} from "../components/DetailDrawerHeader.vue";
import { ref, computed, onMounted, onUnmounted, reactive, watch } from "vue";
import {
  ElEmpty,
  ElTabs,
  ElTabPane,
  ElPagination,
  ElMessageBox,
  ElUpload,
  ElImage,
  ElMessage,
  ElButton,
  ElTag,
  ElForm,
  ElFormItem,
  ElInput,
  ElSelect,
  ElOption,
  ElCheckbox,
  ElDrawer,
  ElTable,
  ElTableColumn,
  ElRadioGroup,
  ElRadio,
} from "element-plus";
import { t } from "../language";
import { directory, listCalls, register, routeCall } from "../api/calls";
import type { Supervisor, CallRow } from "../types";
import { useSearch } from "../../../shared/useSearch";
const props = defineProps<{ writable: boolean }>();
const manager = ref(""),
  managers = ref<Supervisor[]>([]),
  size = ref(10),
  prefix = ref("+852"),
  note = ref("");
const priorities = computed<Record<string, string>>(() => ({
  NORMAL: t("普通", "普通", "Normal"),
  URGENT: t("紧急", "緊急", "Urgent"),
  VERY_URGENT: t("非常紧急", "非常緊急", "Critical"),
}));
const linked = computed<Record<string, string>>(() => ({
  OPEN_POOL: t("待认领", "待認領", "Unclaimed"),
  IN_PROGRESS: t("跟进中", "跟進中", "In progress"),
  CLIENT_ACCEPTED: t("已接受", "已接受", "Accepted"),
  WON: t("已中单", "已中單", "Won"),
  LOST_CLOSED: t("已丢单", "已丟單", "Lost"),
  SCHEDULED: t("已排期", "已排期", "Scheduled"),
  BLOCKED_REQUEUE: t("受阻待回排", "受阻待回排", "Blocked"),
  COMPLETED: t("已完成", "已完成", "Completed"),
  PENDING_CONFIRM: t("待确认", "待確認", "Pending confirmation"),
  ASSIGNED: t("已指派", "已指派", "Assigned"),
  STARTED: t("处理中", "處理中", "Started"),
}));
const phone = computed({
  get: () => snapshot.value.phoneSnap.replace(/^\+\d{1,3}\s+/, ""),
  set: (v: string) => (snapshot.value.phoneSnap = v),
});
function splitNumber(raw: string) {
  const code = [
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
  ].find((x) => raw.startsWith(x));
  prefix.value = code || "+852";
  return code ? raw.slice(code.length).trim() : raw;
}
async function createCode() {
  try {
    const itemCode = (
      await ElMessageBox.prompt(
        "CALL-009",
        t("新增编号", "新增編號", "New code"),
        { inputPattern: /^CALL-[0-9]{3,12}$/ },
      )
    ).value;
    const name = (
      await ElMessageBox.prompt(
        t("名称", "名稱", "Name"),
        t("名称", "名稱", "Name"),
        {
          inputPattern: /\S/,
          inputErrorMessage: t("名称不能为空", "名稱不能為空", "Name is required"),
        },
      )
    ).value;
    await api("calls/codes", "POST", { itemCode, name });
    dict.value = await api("dicts/active");
    snapshot.value.callCode = itemCode;
  } catch (e) {
    if (typeof e !== "string") report(e);
  }
}
async function follow(file?: { raw?: File }) {
  const row = target.value;
  if (!row || busy.value) return;
  busy.value = true;
  try {
    if (file?.raw) {
      const a = await upload(file.raw);
      await api("calls/" + row.id + "/attachments", "POST", {
        fileIds: [a.id],
      });
      files.value = await api<CallAttachment[]>(
        "calls/" + row.id + "/attachments",
      );
    } else if (note.value.trim()) {
      await api("calls/" + row.id + "/notes", "POST", { note: note.value });
      note.value = "";
    }
    target.value = await api("calls/" + row.id);
  } catch (e) {
    report(e);
  } finally {
    busy.value = false;
  }
}
const statuses = computed<Record<string, string>>(() => ({
  CANCELLED: t("已取消", "已取消", "Cancelled"),
  PENDING_ROUTE: t("待处理", "待處理", "Pending"),
  CLOSED_ON_SPOT: t("已解决", "已解決", "Resolved"),
  ROUTED_QUOTE: t("已转报价", "已轉報價", "Routed to quote"),
  ROUTED_DISPATCH: t("已转分派", "已轉分派", "Routed to dispatch"),
}));
const rows = ref<CallRow[]>([]),
  filters = reactive({
    status: /^[A-Z_]+$/.test(currentRoute().tab || "")
      ? currentRoute().tab!
      : "",
    priority: currentRoute().tab === "urgent" ? "URGENT" : "",
    q: "",
    callType: "",
    regionCode: "",
  }),
  busy = ref(false),
  loading = ref(false),
  more = ref(false);
const sort = ref<{ prop: keyof CallRow; order: string }>();
const ordered = computed(() =>
  rows.value
    .filter((x) => !manager.value || x.supervisorName === manager.value)
    .sort((a, b) => {
      const by = sort.value;
      if (!by?.order)
        return (
          Object.keys(priorities.value).indexOf(b.priority) -
          Object.keys(priorities.value).indexOf(a.priority)
        );
      const value = (r: CallRow) =>
        by.prop === "regionCode"
          ? region(r.regionCode || r.customerRegion || "")
          : String(r[by.prop] ?? "");
      return (
        value(a).localeCompare(value(b)) * (by.order === "ascending" ? 1 : -1)
      );
    }),
);
const csvRows = computed(() =>
  ordered.value.map((row) => ({
    ...row,
    callTypeText: callTypeName(row.callType),
    regionText: region(row.regionCode || row.customerRegion),
  })),
);
const dialog = ref(false),
  detailSize = ref<DrawerSizeMode>("default"),
  customerPickerVisible = ref(false),
  callImportVisible = ref(false),
  target = ref<CallRow>(),
  description = ref(""),
  priority = ref("NORMAL"),
  contract = ref<number>();
const route = ref("CLOSED_ON_SPOT"),
  result = ref(""),
  supervisor = ref<number>(),
  people = ref<Supervisor[]>([]);
const search = props.writable ? useSearch() : null;
const selectedContract = ref<Contract>();
const blank = () => ({
  addressSnap: "",
  contactSnap: "",
  phoneSnap: "",
  channel: "PHONE",
  callType: "M",
  callCode: "",
  jNumber: "",
});
const snapshot = ref(blank());

import { upload } from "../api/quotation";
import type { Attachment } from "../types/quotation";
type Dict = { itemCode: string; nameCn: string; nameHk: string };
type CallAttachment = Attachment & {
  mimeType?: string;
  uploader?: string;
  createdAt?: string;
};
const dict = ref<Record<string, Dict[]>>({});
function dictionaryLabel(item: Dict, group: string) {
  const englishLabel =
    group === "REGION" && /^AREA\d+$/.test(item.itemCode)
      ? `Area ${item.itemCode.slice(4)}`
      : item.itemCode;
  return t(item.nameCn, item.nameHk, englishLabel);
}
function options(group: string): Record<string, string> {
  return Object.fromEntries(
    (dict.value[group] || []).map((x) => [
      group === "REGION" ? x.nameHk : x.itemCode,
      dictionaryLabel(x, group),
    ]),
  );
}
const channels = computed(() => options("CHANNEL")),
  kinds = computed(() => options("CALL_TYPE"));
const callTypeFilters = computed(() => ({
  M: t("M（保养）", "M（保養）", "M (Maintenance)"),
  P: t("P（维修）", "P（維修）", "P (Repair)"),
  "M+P": t("M+P（保养+维修）", "M+P（保養+維修）", "M+P (Maintenance + Repair)"),
}));
const callStatusFilters = computed(() => ({
  PENDING_ROUTE: t("待处理", "待處理", "Pending"),
  ROUTED_QUOTE: t("已转报价", "已轉報價", "Routed to quote"),
  ROUTED_DISPATCH: t("已转分派", "已轉分派", "Routed to dispatch"),
  CLOSED_ON_SPOT: t("已解决", "已解決", "Resolved"),
  CANCELLED: t("已取消", "已取消", "Cancelled"),
}));
const callTypeOptions = computed(() => ({
  M: "M",
  P: "P",
  "M+P": "M+P",
  ...(target.value?.callType === "REPAIR"
    ? { REPAIR: t("维修", "維修", "Repair") }
    : {}),
}));
const pageNo = ref(1),
  editing = ref(false),
  tab = ref("base"),
  contactIndex = ref<number>(),
  files = ref<CallAttachment[]>([]),
  added = ref<(Attachment & { size: number })[]>([]),
  uploading = ref(0);
const callDrawerSize = computed(() =>
  drawerWidthOf(detailSize.value, "min(900px,96vw)"),
);
function cycleDetailSize() {
  detailSize.value =
    detailSize.value === "default"
      ? "threeQuarter"
      : detailSize.value === "threeQuarter"
        ? "full"
        : "default";
}

let generation = 0;
async function addFile(file: { raw?: File }) {
  if (!file.raw) return;
  const n = generation;
  uploading.value++;
  try {
    const a = await upload(file.raw);
    if (n === generation) added.value.push({ ...a, size: file.raw.size });
  } catch (e) {
    report(e);
  } finally {
    uploading.value--;
  }
}
function edit(row: CallRow) {
  editing.value = true;
  route.value = "";
  contract.value = row.contractId;
  description.value = row.description;
  priority.value = row.priority;
  profile.value = profiles.value.find((c) => c.id === row.customerId);
  const government = row.customerType === "GOVERNMENT";
  snapshot.value = {
    contactSnap: row.contactSnap || "",
    addressSnap: row.addressSnap || "",
    phoneSnap: splitNumber(row.phoneSnap || ""),
    callCode: government ? row.callCode || "" : "",
    jNumber: government ? row.jNumber || profile.value?.j_number || "" : "",
    channel: row.channel,
    callType: row.callType,
  };
}
function cancelEditing() {
  if (busy.value) return;
  editing.value = false;
  attempted.value = false;
  added.value = [];
  tab.value = "base";
}
async function cancelCall(row: CallRow) {
  const answer = await ElMessageBox.prompt(
    t("取消原因", "取消原因", "Reason"),
    t("取消 CALL", "取消 CALL", "Cancel CALL"),
    { inputPattern: /\S/, inputErrorMessage: t("必填") },
  ).catch(() => null);
  if (!answer) return;
  busy.value = true;
  try {
    await api("calls/" + row.id + "/cancel", "POST", { reason: answer.value });
    dialog.value = false;
    await load();
  } catch (e) {
    report(e);
  } finally {
    busy.value = false;
  }
}
const profiles = ref<Customer[]>([]),
  profile = ref<Customer>(),
  currentUserName = ref("—");
const customerTypeName = computed(() => {
  const value = profile.value?.customer_type || target.value?.customerType;
  if (!value) return "—";
  return value === "GOVERNMENT" ? t("政府", "政府") : t("私人", "私人");
});
const customerRegionName = computed(() =>
  region(profile.value?.region || target.value?.customerRegion),
);
const contacts = computed(() =>
  profile.value
    ? [
        { name: profile.value.contact, phone: profile.value.phone },
        ...(profile.value.contacts_json || []).filter((c) => !c.primary),
      ].filter((c) => c.name || c.phone)
    : [],
);
function choose(i: number) {
  snapshot.value.contactSnap = contacts.value[i].name || "";
  snapshot.value.phoneSnap = splitNumber(contacts.value[i].phone || "");
}
const warning = computed(() =>
  profile.value?.addresses_json?.find(
    (a) =>
      a.noPhoto &&
      snapshot.value.addressSnap.trim() &&
      [a.address, a.addressEn].includes(snapshot.value.addressSnap.trim()),
  ),
);
const contractRows = computed(() => {
  const rows = search?.rows.value ?? [];
  const selected = selectedContract.value;
  return selected && !rows.some((row) => row.id === selected.id)
    ? [selected, ...rows]
    : rows;
});
function autofill(id?: number, known?: Contract) {
  const row = known || (id ? contractRows.value.find((item) => item.id === id) : undefined);
  selectedContract.value = row;
  contract.value = row?.id;
  profile.value = profiles.value.find((customer) => customer.id === row?.customer_id);
  const customer = profile.value;
  const optionsForCustomer = customer
    ? [
        { id: undefined, name: customer.contact, phone: customer.phone },
        ...(customer.contacts_json || []).filter((contact) => !contact.primary),
      ].filter((contact) => contact.name || contact.phone)
    : [];
  const selectedContactIndex = row?.contact_id
    ? optionsForCustomer.findIndex((contact) => contact.id === row.contact_id)
    : optionsForCustomer.findIndex(
        (contact) =>
          contact.name === row?.contact && contact.phone === row?.phone,
      );
  contactIndex.value = selectedContactIndex >= 0 ? selectedContactIndex : undefined;
  Object.assign(snapshot.value, {
    jNumber: customer?.customer_type === "GOVERNMENT" ? customer.j_number || "" : "",
    callCode: "",
    addressSnap: row?.address ?? "",
    contactSnap: row?.contact ?? customer?.contact ?? "",
    phoneSnap: splitNumber(row?.phone || customer?.phone || ""),
    callType: customer?.business_category || row?.business_category || "M",
  });
}
const pickerAreas = computed(() =>
  Array.from(
    new Set([
      ...profiles.value.map((customer) => customer.region).filter((area): area is string => !!area),
      ...(dict.value.REGION || []).map((item) => item.nameHk),
    ]),
  ),
);
async function chooseCustomer(customer: Customer) {
  const query = customer.primary_contract_no || customer.name;
  try {
    const matches = await api<Contract[]>(
      "contracts/search?q=" + encodeURIComponent(query),
    );
    const selected =
      matches.find(
        (row) =>
          row.customer_id === customer.id &&
          row.contract_no === customer.primary_contract_no,
      ) || matches.find((row) => row.customer_id === customer.id);
    if (!selected) {
      contract.value = undefined;
      selectedContract.value = undefined;
      profile.value = customer;
      contactIndex.value = undefined;
      Object.assign(snapshot.value, {
        jNumber:
          customer.customer_type === "GOVERNMENT" ? customer.j_number || "" : "",
        callCode: "",
        addressSnap: customer.address || "",
        contactSnap: customer.contact || "",
        phoneSnap: splitNumber(customer.phone || ""),
        callType: customer.business_category || "M",
      });
      ElMessage.warning(contractRequired.value);
      return;
    }
    profile.value = customer;
    autofill(selected.id, selected);
  } catch (e) {
    report(e);
  }
}
function callTypeName(code?: string) {
  if (code === "REPAIR") return t("维修", "維修", "Repair");
  return code ? kinds.value[code] || code : "—";
}
function region(code?: string) {
  if (!code) return "—";
  const legacy: Record<string, string> = {
    HK: "AREA1",
    KLN: "AREA2",
    NT: "AREA3",
    "港岛": "AREA1",
    "港岛区": "AREA1",
    "港島": "AREA1",
    "港島區": "AREA1",
    "九龙": "AREA2",
    "九龙区": "AREA2",
    "九龍": "AREA2",
    "九龍區": "AREA2",
    "香港": "AREA1",
    "新界": "AREA3",
  };
  const lookupCode = legacy[code.toUpperCase()] || code;
  const item = (dict.value.REGION || []).find(
    (entry) =>
      entry.itemCode === lookupCode ||
      entry.nameHk === code ||
      entry.nameCn === code,
  );
  return item ? dictionaryLabel(item, "REGION") : code;
}
function formatDateTime(value?: string) {
  return value ? value.replace("T", " ").slice(0, 16) : "—";
}
const detailFields = computed<Record<string, unknown>>(() => {
  const row = target.value;
  if (!row) return {};
  return {
    [t("建立时间", "建立時間")]: formatDateTime(row.createdAt),
    [t("操作人")]: row.history?.[0]?.actor,
    [t("联系人", "聯絡人")]: row.contactSnap,
    [t("电话", "電話")]: row.phoneSnap,
    [t("地址")]: row.addressSnap,
    [t("区域", "區域")]: region(row.regionCode || row.customerRegion),
    [t("来源", "來源", "Channel")]: channels.value[row.channel],
    [t("类型", "類型")]: callTypeName(row.callType),
    [t("优先级", "優先級", "Priority")]: priorities.value[row.priority],
    [t("主管")]: row.supervisorName,
    ...(row.customerType === "GOVERNMENT"
      ? { "Call Code": row.callCode, "J Number": row.jNumber }
      : {}),
    [t("问题描述", "問題描述")]: row.description,
    [t("处理结果", "處理結果", "Result")]: row.closeResult,
  };
});
let seq = 0,
  lookup = 0,
  key = "",
  last = "";
const attempted = ref(false);
const contractRequired = computed(() =>
  t(
    "请按合同编号＋客户名称选定合同，新客请先建档",
    "請按合同編號＋客戶名稱選定合同，新客請先建檔",
  ),
);
const descriptionRequired = computed(() =>
  t("请填写问题描述", "請填寫問題描述"),
);
function report(e: unknown) {
  const messages: Record<string, string> = {
    CONTACT_REQUIRED: t("请填写联系人", "請填寫聯絡人", "Contact required"),
    CALL_CODE_REQUIRED: t(
      "请选择有效的 Call 代码",
      "請選擇有效的 Call 代碼",
      "Select an active call code",
    ),
    CONTRACT_REQUIRED: contractRequired.value,
    RESULT_REQUIRED: t("请填写处理结果", "請填寫處理結果"),
    CALL_CLOSED: t("该单已分流，请刷新列表", "該單已分流，請重新整理列表"),
    SUPERVISOR_REQUIRED: t("请选择有效主管", "請選擇有效主管"),
    ACCESS_DENIED: t("没有操作权限", "沒有操作權限"),
    IDEMPOTENCY_CONFLICT: t(
      "提交内容已变更，请重新打开",
      "提交內容已變更，請重新開啟",
    ),
  };
  ElMessage.error(
    messages[(e as { code?: string })?.code ?? ""] ??
      t("操作失败，请重试", "操作失敗，請重試"),
  );
}
let searchTimer: ReturnType<typeof setTimeout> | undefined;
function clearSearchTimer() {
  if (!searchTimer) return;
  clearTimeout(searchTimer);
  searchTimer = undefined;
}
async function load(append = false) {
  clearSearchTimer();
  if (!append) {
    pageNo.value = 1;
  }
  const n = ++seq;
  loading.value = true;
  if (!append) {
    rows.value = [];
    more.value = false;
  }
  try {
    const page = await listCalls({
      ...filters,
      ...(append ? { before: String(rows.value.at(-1)?.id) } : {}),
    });
    if (n === seq) {
      rows.value.push(...page);
      more.value = page.length === 50;
      if (more.value) await load(true);
    }
  } catch (e) {
    if (n === seq) report(e);
  } finally {
    if (n === seq) loading.value = false;
  }
}
function searchCalls(value = filters.q) {
  clearSearchTimer();
  if (!value.trim()) {
    void load();
    return;
  }
  searchTimer = setTimeout(() => {
    searchTimer = undefined;
    void load();
  }, 300);
}
import { api, type Contract, type Customer } from "../../../shared/api";
import type { UserProfile } from "../../../shared/useSession";
onPageRefresh(async () => {
  await load();
});
onMounted(async () => {
  load();
  directory("")
    .then((x) => (managers.value = x))
    .catch(report);
  api<Record<string, Dict[]>>("dicts/active")
    .then((x) => (dict.value = x))
    .catch(report);
  await api<UserProfile>("auth/profile")
    .then((user) => (currentUserName.value = user.displayName || "—"))
    .catch(report);
  await api<Customer[]>("customers")
    .then((x) => {
      profiles.value = x;
      const c = contractRows.value.find((x) => x.id === contract.value);
      profile.value = x.find(
        (p) => p.id === (target.value?.customerId ?? c?.customer_id),
      );
      if (
        !target.value &&
        profile.value?.customer_type === "GOVERNMENT" &&
        !snapshot.value.jNumber
      )
        snapshot.value.jNumber = profile.value?.j_number || "";
    })
    .catch(report);
  const tab = currentRoute().tab || "";
  if (
    props.writable &&
    (tab === "new" || tab.startsWith("new:") || tab.startsWith("quote:"))
  ) {
    open();
    if (tab.includes(":") && search) {
      const no = tab.slice(tab.indexOf(":") + 1);
      if (tab.startsWith("quote:")) route.value = "QUOTE_POOL";
      search.q.value = no;
      await search.search();
      const selected = search.rows.value.find((c) => c.contract_no === no);
      if (
        selected &&
        dialog.value &&
        !target.value &&
        !contract.value &&
        !snapshot.value.contactSnap &&
        !snapshot.value.phoneSnap &&
        !snapshot.value.addressSnap
      ) {
        contract.value = selected.id;
        autofill(selected.id);
      }
    }
  }
  void openRoutedCall();
});
syncDrawer("calls", dialog, () => target.value?.id);
let routeRequest = 0;
async function openRoutedCall() {
  const route = currentRoute();
  if (route.module !== "calls") return;
  const request = ++routeRequest;
  if (!route.id) {
    if (target.value) {
      target.value = undefined;
      dialog.value = false;
    }
    return;
  }
  if (target.value?.id === route.id) return;
  try {
    const row = await api<CallRow>("calls/" + route.id);
    const current = currentRoute();
    if (
      request === routeRequest &&
      current.module === "calls" &&
      current.id === route.id
    )
      open(row);
  } catch (e) {
    if (request === routeRequest) report(e);
  }
}
function onRouteChange() {
  void openRoutedCall();
}
onMounted(() => {
  window.addEventListener("hashchange", onRouteChange);
  window.addEventListener("ec:entity-route-change", onRouteChange);
});
onUnmounted(() => {
  window.removeEventListener("hashchange", onRouteChange);
  window.removeEventListener("ec:entity-route-change", onRouteChange);
  routeRequest++;
  clearSearchTimer();
});
async function findPeople(q: string) {
  const n = ++lookup;
  try {
    const list = await directory(q);
    if (n === lookup) people.value = list;
  } catch (e) {
    report(e);
  }
}
function findContracts(q: string) {
  if (search) {
    search.q.value = q;
    search.search();
  }
}
function open(row?: CallRow) {
  attempted.value = false;
  target.value = row;
  profile.value = undefined;
  const n = ++generation;
  tab.value = "base";
  editing.value = false;
  files.value = [];
  added.value = [];
  contactIndex.value = undefined;
  customerPickerVisible.value = false;
  if (row)
    api<CallAttachment[]>("calls/" + row.id + "/attachments")
      .then((x) => {
        if (n === generation) files.value = x;
      })
      .catch(report);
  if (row && !row.history)
    api<CallRow>("calls/" + row.id)
      .then((full) => {
        if (target.value?.id === row.id) target.value = full;
      })
      .catch(report);
  contract.value = supervisor.value = undefined;
  selectedContract.value = undefined;
  description.value = result.value = "";
  priority.value = "NORMAL";
  prefix.value = "+852";
  note.value = "";
  route.value = row ? "CLOSED_ON_SPOT" : "DISPATCH";
  snapshot.value = blank();
  last = "";
  dialog.value = true;
  if (row && props.writable && row.status === "PENDING_ROUTE") findPeople("");
  else if (!row) {
    findContracts("");
    findPeople("");
  }
}
async function submit() {
  if (
    busy.value ||
    uploading.value ||
    !props.writable ||
    (target.value && target.value.status !== "PENDING_ROUTE")
  )
    return;
  const row = target.value;
  if (!row || editing.value) {
    attempted.value = true;
    if (
      !snapshot.value.contactSnap.trim() ||
      ((profile.value?.customer_type || row?.customerType) === "GOVERNMENT" &&
        !snapshot.value.callCode)
    )
      return ElMessage.warning(
        t("请检查必填项", "請檢查必填項", "Check required fields"),
      );
    if (!contract.value) return ElMessage.warning(contractRequired.value);
    if (!description.value.trim())
      return ElMessage.warning(descriptionRequired.value);
  }
  if (route.value === "CLOSED_ON_SPOT" && !result.value.trim())
    return report({ code: "RESULT_REQUIRED" });
  if (route.value === "DISPATCH" && !supervisor.value)
    return report({ code: "SUPERVISOR_REQUIRED" });
  const signature = JSON.stringify([
    snapshot.value,
    added.value,
    contract.value,
    description.value,
    priority.value,
    prefix.value,
    route.value,
    result.value,
    supervisor.value,
  ]);
  if (last !== signature) {
    key = crypto.randomUUID();
    last = signature;
  }
  busy.value = true;
  try {
    if (row && editing.value)
      await api("calls/" + row.id, "PUT", {
        ...snapshot.value,
        phoneSnap: phone.value.trim()
          ? prefix.value + " " + phone.value.trim()
          : "",
        description: description.value,
        priority: priority.value,
        fileIds: added.value.map((a) => a.id),
      });
    else if (row)
      await routeCall(
        row.id,
        {
          routeType: route.value,
          closeResult:
            route.value === "CLOSED_ON_SPOT" ? result.value : undefined,
          supervisorId:
            route.value === "DISPATCH" ? supervisor.value : undefined,
        },
        key,
      );
    else
      await register(
        {
          contractId: contract.value!,
          ...snapshot.value,
          phoneSnap: phone.value.trim()
            ? prefix.value + " " + phone.value.trim()
            : "",
          fileIds: added.value.map((a) => a.id),
          route: route.value
            ? {
                routeType: route.value,
                closeResult:
                  route.value === "CLOSED_ON_SPOT" ? result.value : undefined,
                supervisorId:
                  route.value === "DISPATCH" ? supervisor.value : undefined,
              }
            : undefined,
          description: description.value,
          priority: priority.value,
        },
        key,
      );
    dialog.value = false;
    ElMessage.success(t("已保存", "已儲存"));
    await load();
  } catch (e) {
    report(e);
  } finally {
    busy.value = false;
  }
}
watch([manager, size], () => (pageNo.value = 1));
</script>
<template>
  <section class="work-list">
    <el-form class="work-tools calls-list-tools" @submit.prevent="load()">
      <el-input
        v-model="filters.q"
        clearable
        :placeholder="t('单号 / 客户 / 描述', '單號 / 客戶 / 描述')"
        @input="searchCalls" />
      <el-select
        v-model="filters.status"
        clearable
        :placeholder="t('全部状态', '全部狀態')"
        @change="load()"
        ><el-option
          v-for="(label, value) in callStatusFilters"
          :key="value"
          :value="value"
          :label="label"
      /></el-select>
      <el-select
        v-model="manager"
        clearable
        :placeholder="t('负责主管', '負責主管', 'Supervisor')"
        ><el-option
          v-for="x in managers"
          :value="x.displayName"
          :label="x.displayName + ' · ' + region(x.regionCode)" /></el-select
      ><el-select
        v-model="filters.callType"
        clearable
        :placeholder="t('类型', '類型', 'Type')"
        @change="load()"
        ><el-option v-for="(label, key) in callTypeFilters" :label="label" :value="key"
      /></el-select>
      <el-select
        v-model="filters.regionCode"
        clearable
        :placeholder="t('区域', '區域', 'Region')"
        @change="load()"
        ><el-option
          v-for="(label, key) in options('REGION')"
          :label="label"
          :value="key"
      /></el-select>
      <el-button
        @click="
          manager = '';
          Object.assign(filters, {
            q: '',
            priority: '',
            status: '',
            callType: '',
            regionCode: '',
          });
          load();
        "
        >{{ t("重置", "重置", "Reset") }}</el-button
      >
      <div class="work-actions">
        <el-button v-if="writable" @click="callImportVisible = true">{{
          t("导入 CALL", "匯入 CALL", "Import CALLs")
        }}</el-button>
        <CsvExport
          name="CALL"
          :rows="csvRows"
          columns="单号=callNo 合同=contractNo 建立时间=createdAt 主管=supervisorName 区域=regionText 类型=callTypeText 客户=customerNameSnap 联系人=contactSnap 电话=phoneSnap 地址=addressSnap 问题描述=description 优先级=priority 状态=status 结果=closeResult"
        />
        <el-button v-if="writable" type="primary" @click="open()">{{
          t("新建 CALL")
        }}</el-button>
      </div>
    </el-form>
    <el-table
      :data="ordered.slice((pageNo - 1) * size, pageNo * size)"
      @sort-change="
        (v) => (sort = { prop: v.prop as keyof CallRow, order: v.order || '' })
      "
      @row-click="open"
      row-key="id"
    >
      <el-table-column
        sortable="custom"
        prop="status"
        :label="t('状态', '狀態')"
        min-width="121"
        ><template #default="{ row }"
          ><StatusTag :status="row.status">{{
            statuses[row.status]
          }}</StatusTag></template
        ></el-table-column
      >
      <el-table-column
        sortable="custom"
        prop="callNo"
        :label="t('CALL编号', 'CALL編號', 'CALL No.')"
        min-width="176"
        ><template #default="{ row }"
          >{{ row.callNo }}
          <el-tag v-if="row.priority !== 'NORMAL'" type="danger">{{
            priorities[row.priority]
          }}</el-tag></template
        ></el-table-column
      >
      <el-table-column
        sortable="custom"
        prop="createdAt"
        :label="t('建立时间', '建立時間', 'Created')"
        width="143"
        min-width="150" ><template #default="{ row }">{{
          formatDateTime(row.createdAt)
        }}</template></el-table-column
      >
      <el-table-column
        sortable="custom"
        prop="customerNameSnap"
        :label="t('客户与合约号', '客戶與合約號', 'Customer / contract')"
        min-width="200"
        ><template #default="{ row }"
          ><b>{{ row.customerNameSnap }}</b>
          <div class="number">{{ row.contractNo }}</div></template
        ></el-table-column
      >
      <el-table-column
        sortable="custom"
        prop="callType"
        :label="t('类型', '類型', 'Type')"
        min-width="110"
        ><template #default="{ row }">{{
          callTypeName(row.callType)
        }}</template></el-table-column
      >
      <el-table-column
        sortable="custom"
        prop="regionCode"
        :label="t('区域', '區域', 'Region')"
        width="86"
        min-width="110" ><template #default="{ row }">{{
          region(row.regionCode || row.customerRegion)
        }}</template></el-table-column
      >
      <el-table-column
        sortable="custom"
        prop="supervisorName"
        :label="t('指派主管', '指派主管', 'Supervisor')"
        min-width="120"
      />
      <el-table-column :label="t('操作')" width="110"
        fixed="right" min-width="110"><template #default
          ><div class="ec-table-actions">
            <el-button link type="primary">{{ t("详情", "詳情", "Details") }}</el-button>
          </div></template
        ></el-table-column
      ></el-table
    >
    <el-pagination
      v-model:current-page="pageNo"
      v-model:page-size="size"
      :page-sizes="[10, 20, 50]"
      :total="ordered.length"
      layout="total,sizes,prev,pager,next"
    />
    <el-button v-if="more" :loading="loading" @click="load(true)">{{
      t("加载更多", "載入更多")
    }}</el-button>
  </section>
  <component
    :is="target ? ElDrawer : ElDialog"
    :class="{ 'call-new-editor': !target }"
    width="min(900px,96vw)"
    top="4vh"
    v-model="dialog"
    :size="callDrawerSize"
    :title="target ? target.callNo : t('新建 CALL')"
    :close-on-click-modal="false"
    :show-close="!busy"
    :close-on-press-escape="!busy"
  >
    <template #header>
      <DetailDrawerHeader
        :title="target?.callNo || t('新建 CALL')"
        :subtitle="target ? [target.customerNameSnap, target.contractNo].filter(Boolean).join(' · ') : ''"
        :status="target ? statuses[target.status] || linked[target.status] || target.status : ''"
        :size-mode="detailSize"
        :show-size-toggle="!!target"
        @cycle-size="cycleDetailSize"
      />
    </template>
    <el-form label-position="top" :disabled="busy" @submit.prevent="submit">
      <template v-if="!target || editing"
        ><el-card
          shadow="never"
          :header="
            t('1. 客户及联络资讯', '1. 客戶及聯絡資訊', '1. Customer & contact')
          "
          ><b v-if="target"
            >{{ target.customerNameSnap }} · {{ target.contractNo }}</b
          >
          <el-form-item
            v-if="!target"
            class="contract-selection-field"
            :label="t('合同 / 客户', '合約 / 客戶', 'Contract / customer')"
            required
            :error="attempted && !contract ? contractRequired : ''"
          >
            <div class="contract-select-line">
              <el-select
                v-model="contract"
                @change="autofill"
                filterable
                remote
                clearable
                :remote-method="findContracts"
                :loading="search?.loading.value"
                :placeholder="
                  t(
                    '合同号 / 客户名 / 政府号 / 历史纸单号',
                    '合同號 / 客戶名 / 政府號 / 歷史紙單號',
                  )
                "
              >
                <el-option
                  v-for="c in contractRows"
                  :key="c.id"
                  :value="c.id"
                  :label="
                    [c.contract_no, c.name, c.contact, c.phone]
                      .filter(Boolean)
                      .join(' · ')
                  "
                />
                <template #footer v-if="search?.more.value"
                  ><el-button link @click="search.search(true)">{{
                    t("加载更多", "載入更多")
                  }}</el-button></template
                >
              </el-select>
              <el-button
                type="primary"
                plain
                :icon="Search"
                :aria-label="t('选择已有客户', '選擇現有客戶', 'Choose existing customer')"
                :title="t('选择已有客户', '選擇現有客戶', 'Choose existing customer')"
                @click="customerPickerVisible = true"
              >{{ t("选择客户", "選擇客戶", "Choose customer") }}</el-button>
            </div>
            <span v-if="search?.error.value" role="alert">{{
              t("查询失败，请重试", "查詢失敗，請重試")
            }}</span>
          </el-form-item>
          <div class="pair">
            <el-form-item :label="t('客户类型', '客戶類型', 'Customer type')"
              ><el-input :model-value="customerTypeName" readonly
            /></el-form-item>
            <el-form-item :label="t('区域', '區域', 'Region')"
              ><el-input :model-value="customerRegionName" readonly
            /></el-form-item>
            <el-form-item
              v-if="contacts.length"
              :label="t('选择联系人', '選擇聯絡人', 'Choose contact')"
              ><el-select v-model="contactIndex" @change="choose"
                ><el-option
                  v-for="(c, i) in contacts"
                  :value="i"
                  :label="[c.name, c.phone].join(' ')" /></el-select
            ></el-form-item>
            <el-form-item
              v-if="profile?.addresses_json?.length"
              :label="t('选择地址', '選擇地址', 'Choose address')"
              ><el-select v-model="snapshot.addressSnap"
                ><el-option
                  v-for="a in profile.addresses_json"
                  :value="a.address" /></el-select
            ></el-form-item>
            <el-form-item required :label="t('联系人', '聯絡人')"
              ><el-input v-model="snapshot.contactSnap" maxlength="100"
            /></el-form-item>
            <el-form-item :label="t('电话', '電話')"
              ><el-input v-model="phone" maxlength="34"
                ><template #prepend
                  ><el-select style="width: 95px" v-model="prefix"
                    ><el-option
                      v-for="p in [
                        '+852',
                        '+86',
                        '+853',
                        '+886',
                        '+65',
                        '+60',
                        '+44',
                        '+1',
                        '+81',
                        '+82',
                        '+66',
                        '+61',
                      ]"
                      :value="p" /></el-select></template></el-input
            ></el-form-item>
            <el-form-item style="grid-column: 1/-1" :label="t('地址')"
              ><el-input
                maxlength="500"
                v-model="snapshot.addressSnap"
              /><el-tag type="danger" v-if="warning"
                >{{ t("不可拍照") }} · {{ warning.reason }}</el-tag
              ></el-form-item
            >
          </div></el-card
        ><el-card
          shadow="never"
          :header="t('2. Call 受理资讯', '2. Call 受理資訊', '2. Call intake')"
          ><div v-if="!target" class="pair call-generated-fields">
            <el-form-item :label="t('CALL 编号', 'Call 編號', 'CALL no.')"
              ><el-input :model-value="t('自动生成', '自動生成', 'Auto-generated')" readonly
            /></el-form-item>
            <el-form-item :label="t('建立人', '建立人', 'Created by')"
              ><el-input :model-value="currentUserName" readonly
            /></el-form-item>
          </div>
          <div class="pair">
            <el-form-item :label="t('优先级', '優先級', 'Priority')"
              ><el-select v-model="priority"
                ><el-option
                  v-for="(label, k) in priorities"
                  :value="k"
                  :label="label" /></el-select></el-form-item
            ><el-form-item :label="t('来源', '來源', 'Channel')"
              ><el-select v-model="snapshot.channel"
                ><el-option
                  v-for="(label, key) in channels"
                  :value="key"
                  :label="label" /></el-select
            ></el-form-item>
            <el-form-item :label="t('Call 类型', 'Call 類型', 'Call type')"
              ><el-select
                v-model="snapshot.callType"
                ><el-option
                  v-for="(label, key) in callTypeOptions"
                  :value="key"
                  :label="label" /></el-select
            ></el-form-item>
            <template
              v-if="
                (profile?.customer_type || target?.customerType) ===
                'GOVERNMENT'
              "
            >
              <el-form-item
                required
                :label="t('Call 代码', 'Call 代碼', 'Call code')"
                ><el-select style="flex: 1" v-model="snapshot.callCode"
                  ><el-option
                    v-for="x in dict.CALL_CODE"
                    :value="x.itemCode"
                    :label="
                      x.itemCode + ' ' + t(x.nameCn, x.nameHk)
                    " /></el-select
                ><el-button @click="createCode">+</el-button></el-form-item
              ><el-form-item label="J Number"
                ><el-input
                  maxlength="80"
                  v-model="snapshot.jNumber" /></el-form-item
            ></template>
          </div> </el-card
        ><el-card
          shadow="never"
          :header="
            t(
              '3. Call 描述与附件',
              '3. Call 描述與附件',
              '3. Description & files',
            )
          "
          ><el-form-item
            required
            :error="attempted && !description.trim() ? descriptionRequired : ''"
            :label="t('问题描述', '問題描述')"
            ><el-input
              type="textarea"
              :rows="4"
              maxlength="16000"
              v-model="description"
          /></el-form-item>
          <el-form-item :label="t('附件')"
            ><el-upload
              style="width: 100%"
              drag
              multiple
              :show-file-list="false"
              :auto-upload="false"
              accept=".png,.jpg,.jpeg,.pdf"
              :on-change="addFile"
              ><el-button :loading="!!uploading">{{
                t("上传附件", "上傳附件", "Upload files")
              }}</el-button></el-upload
            >
            <el-tag
              v-for="(a, i) in added"
              :key="a.id"
              closable
              @close="added.splice(i, 1)"
              >{{ a.originalName }} · {{ Math.ceil(a.size / 1024) }} KB</el-tag
            ></el-form-item
          >
        </el-card>
      </template>
      <template v-else>
        <el-tabs v-model="tab"
          ><el-tab-pane
            name="base"
            :label="t('基础资料', '基礎資料', 'Details')"
            ><el-descriptions
              class="call-detail-descriptions"
              border
              :column="2"
              label-width="96px"
              ><el-descriptions-item
                v-for="(val, k) in detailFields"
                :label="k"
                >{{ val || "—" }}</el-descriptions-item
              ></el-descriptions
            ><el-tag type="danger" v-if="target.noPhoto">{{
              t("不可拍照")
            }}</el-tag>
            <h4>{{ t("附件") }}</h4>
            <el-upload
              v-if="writable"
              :auto-upload="false"
              :show-file-list="false"
              accept=".png,.jpg,.jpeg,.pdf"
              :on-change="follow"
              ><el-button>{{
                t("追加附件", "追加附件", "Attach file")
              }}</el-button></el-upload
            >
            <el-table :data="files"
              ><el-table-column
                prop="originalName"
                :label="t('文件名', '檔案名', 'File')"
              min-width="120" /><el-table-column
                prop="mimeType"
                :label="t('类型', '類型')"
              min-width="120" /><el-table-column
                prop="uploader"
                :label="t('上传人', '上傳人', 'Uploader')"
              min-width="120" /><el-table-column
                prop="createdAt"
                :label="t('时间', '時間', 'Time')"
                :formatter="(row) => formatDateTime(row.createdAt)"
              min-width="150" /><el-table-column :label="t('操作')"
                width="130" fixed="right" min-width="130"><template #default="{ row }"
                  ><div class="ec-table-actions">
                    <el-button link type="primary" tag="a" :href="'/api/v1/files/' + row.id" download>{{
                      t("下载", "下載", "Download")
                    }}</el-button>
                  </div></template
                ></el-table-column
              ></el-table
            ></el-tab-pane
          ><el-tab-pane
            name="history"
            :label="t('处理记录', '處理記錄', 'History')"
            ><el-input
              v-if="writable"
              maxlength="2000"
              v-model="note"
              :placeholder="
                t('跟进备注 / 催单', '跟進備註 / 催單', 'Follow-up / reminder')
              "
              ><template #append
                ><el-button :disabled="!note.trim()" @click="follow()">{{
                  t("追加", "追加", "Add")
                }}</el-button></template
              ></el-input
            ><OperationLog :rows="target.history || []" /></el-tab-pane
          ><el-tab-pane
            name="quote"
            :label="t('关联报价', '關聯報價', 'Linked quote')"
          >
            <el-empty v-if="!target.quoteId" :image-size="64" :description="t('暂无关联报价', '暫無關聯報價', 'No linked quote')" />
            <el-table v-else :data="[target]">
              <el-table-column :label="t('编号', '編號', 'Number')" min-width="170">
                <template #default="{ row }"><EntityLink module="quotes" :id="row.quoteId" /></template>
              </el-table-column>
              <el-table-column prop="customerNameSnap" :label="t('客户', '客戶')" min-width="200" />
              <el-table-column prop="contractNo" :label="t('合同', '合約')" min-width="170" />
              <el-table-column prop="contactSnap" :label="t('联系人', '聯絡人')" min-width="120" />
              <el-table-column :label="t('状态', '狀態')" min-width="105">
                <template #default>{{ linked[target.quoteStatus || ''] || '—' }}</template>
              </el-table-column>
            </el-table>
          </el-tab-pane
          ><el-tab-pane
            name="order"
            :label="t('关联工单', '關聯工單', 'Linked work order')"
          >
            <el-empty v-if="!target.orderId" :image-size="64" :description="t('暂无关联工单', '暫無關聯工單', 'No linked work order')" />
            <el-table v-else :data="[target]">
              <el-table-column :label="t('编号', '編號', 'Number')" min-width="170">
                <template #default="{ row }"><EntityLink module="dispatch" :id="row.orderId" /></template>
              </el-table-column>
              <el-table-column prop="customerNameSnap" :label="t('客户', '客戶')" min-width="200" />
              <el-table-column prop="contractNo" :label="t('合同', '合約')" min-width="170" />
              <el-table-column prop="technicianName" :label="t('师傅', '師傅')" min-width="120" />
              <el-table-column :label="t('状态', '狀態')" min-width="105">
                <template #default>{{ linked[target.orderStatus || ''] || '—' }}</template>
              </el-table-column>
            </el-table>
          </el-tab-pane
        ></el-tabs> </template
      ><template
        v-if="
          !editing &&
          tab === 'base' &&
          writable &&
          (!target || target.status === 'PENDING_ROUTE')
        "
      >
        <div class="call-routing-section">
          <el-form-item
            class="call-routing-choice"
            :label="t('处理去向', '處理去向', 'Resolution')"
          >
            <el-radio-group v-model="route">
              <el-radio value="CLOSED_ON_SPOT">{{ t('已解决', '已解決', 'Resolved') }}</el-radio>
              <el-radio value="QUOTE_POOL">{{ t('转报价', '轉報價', 'To quote') }}</el-radio>
              <el-radio value="DISPATCH">{{ t('转分派', '轉分派', 'To dispatch') }}</el-radio>
            </el-radio-group>
          </el-form-item>
          <el-form-item
            v-if="route === 'CLOSED_ON_SPOT'"
            required
            :label="t('处理结果', '處理結果')"
          >
            <el-input type="textarea" v-model="result" maxlength="16000" />
          </el-form-item>
          <el-form-item
            v-if="route === 'DISPATCH'"
            required
            :label="t('选择主管', '選擇主管', 'Select supervisor')"
          >
            <el-select
              v-model="supervisor"
              filterable
              remote
              :remote-method="findPeople"
              :placeholder="t('搜索主管姓名或区域代码', '搜尋主管姓名或區域代碼')"
            >
              <el-option
                v-for="p in people"
                :key="p.id"
                :value="p.id"
                :label="p.displayName + '（' + region(p.regionCode) + '）'"
              />
            </el-select>
          </el-form-item>
        </div>
      </template
    ></el-form>
    <template
      v-if="!target || (writable && target.status === 'PENDING_ROUTE')"
      #footer
      ><template
        v-if="
          target && writable && !editing && target.status === 'PENDING_ROUTE'
        "
        ><el-button :disabled="busy" @click="edit(target)">{{
          t("编辑 CALL", "編輯 CALL", "Edit CALL")
        }}</el-button
        ><el-button
          type="danger"
          plain
          :disabled="busy"
          @click="cancelCall(target)"
          >{{ t("取消 CALL", "取消 CALL", "Cancel CALL") }}</el-button
        ></template
      ><el-button
        v-if="target && editing"
        :disabled="busy"
        @click="cancelEditing"
        >{{ t("返回详情", "返回詳情", "Back to details") }}</el-button
      ><el-button
        type="primary"
        :loading="busy || !!uploading"
        @click="submit"
        >{{ t("确认", "確認") }}</el-button
      ></template
    >
  </component>
  <CustomerPickerModal
    v-if="dialog && !target"
    v-model="customerPickerVisible"
    :customers="profiles"
    :areas="pickerAreas"
    @select="chooseCustomer"
  />
  <CallImportModal
    v-model="callImportVisible"
    :call-types="Object.keys(kinds)"
    :call-codes="(dict.CALL_CODE || []).map((item) => item.itemCode)"
    @imported="load()"
  />
</template>
<style scoped>
.el-card {
  margin-bottom: 14px;
}
.calls-list-tools > .el-input {
  width: 190px;
  flex: 1 1 170px;
}
.calls-list-tools > .el-select {
  width: 125px;
  flex: 0 1 125px;
}
.calls-list-tools > .el-select:nth-of-type(2) {
  width: 135px;
  flex-basis: 135px;
}
.calls-list-tools .work-actions {
  flex: 0 0 auto;
  flex-wrap: nowrap;
}
.pair {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  margin: 12px 0;
}
.call-new-editor :deep(.el-dialog__body) {
  padding-top: 12px;
  padding-bottom: 12px;
}
.call-new-editor :deep(.el-card) {
  margin-bottom: 8px;
}
.call-new-editor :deep(.el-card__header) {
  padding: 10px 14px;
}
.call-new-editor :deep(.el-card__body) {
  padding: 12px 14px;
}
.call-new-editor .pair {
  gap: 8px;
  margin: 6px 0;
}
.call-new-editor .call-routing-section {
  margin: 6px 0 8px;
  padding: 10px 12px;
}
.call-generated-fields {
  padding: 10px 12px 0;
  border: 1px solid var(--ec-border);
  border-radius: 8px;
  background: var(--ec-surface);
}
.contract-select-line {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  width: 100%;
}
.contract-select-line .el-select {
  min-width: 0;
  flex: 1;
}
.contract-select-line > .el-button {
  height: 32px;
}
.history {
  border-left: 2px solid var(--ec-brand);
  padding-left: 24px;
  overflow-wrap: anywhere;
}
.history li {
  color: var(--ec-muted);
}
.call-detail-descriptions :deep(.el-descriptions__label) {
  min-width: 96px;
  white-space: nowrap;
}
.history p {
  color: var(--ec-ink);
}
.number {
  font-size: 12px;
  color: var(--ec-muted);
  overflow-wrap: anywhere;
}
.search {
  margin-bottom: 16px;
}
.el-radio-group {
  margin: 12px 0;
}
.call-routing-section {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  align-items: start;
  gap: 12px 20px;
  margin: 8px 0 16px;
  padding: 14px 16px;
  border: 1px solid var(--ec-border);
  border-radius: 8px;
  background: var(--ec-surface);
}
.call-routing-section :deep(.el-form-item) {
  min-width: 0;
  margin-bottom: 0;
}
.call-routing-section .el-radio-group {
  flex-wrap: wrap;
  gap: 8px 14px;
  margin: 0;
}
.call-routing-choice {
  grid-column: 1 / -1;
}
@media (max-width: 760px) {
  .call-routing-section {
    grid-template-columns: minmax(0, 1fr);
  }
  .call-routing-choice {
    grid-column: auto;
  }
}
@media (min-width: 1200px) {
  .calls-list-tools {
    flex-wrap: nowrap;
  }
}
</style>
