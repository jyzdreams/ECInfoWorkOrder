<script setup lang="ts">
import { schedule as saveSchedule } from "../scheduling";
import JobSummary from "../../../shared/JobSummary.vue";
import CsvExport from "../components/CsvExport.vue";
import EntityLink from "../components/EntityLink.vue";
import {
  route,
  openEntity,
  syncDrawer,
  onPageRefresh,
  type Related,
} from "../navigation";
import Metrics from "../components/Metrics.vue";
import CmDirect from "../components/CmDirect.vue";
import StatusTag from "../../../shared/StatusTag.vue";
import {
  ElForm,
  ElFormItem,
  ElDatePicker,
  ElButton,
  ElPagination,
  ElMessageBox,
  ElTag,
  ElSelect,
  ElOption,
  ElTabs,
  ElTabPane,
  ElDrawer,
  ElTable,
  ElTableColumn,
  ElDialog,
  ElEmpty,
  ElInput,
} from "element-plus";
import { ref, computed, onMounted, watch } from "vue";
import { api, type Contract, type Customer } from "../../../shared/api";
import { type Task, type Order, today, label } from "../../../shared/field";
import { simple, t } from "../language";
import type { CallRow } from "../types";
import CompletionDetails from "../components/CompletionDetails.vue";
import { Search } from "@element-plus/icons-vue";
type Source = {
  callId: number | null;
  mrId: number | null;
  sourceNo: string;
  contractNo: string;
};
type ContractOverview = {
  contract_no: string;
  contact?: string;
  phone?: string;
  address?: string;
};
type RegionOption = {
  itemCode: string;
  nameCn: string;
  nameHk: string;
};
type DirectContact = {
  name?: string;
  phone?: string;
  whatsapp?: string;
};
type DispatchMainRow =
  | { kind: "order"; key: string; order: Order }
  | { kind: "source"; key: string; source: Source; call?: CallRow };
type Tech = {
  skills?: string;
  phone?: string;
  email?: string;
  onLeave: boolean;
  id: number;
  displayName: string;
  regionCode: string;
  todayCount: number;
};
type DispatchDocument = {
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
type DispatchOrderSummary = {
  order: Order & { parentOrderId: number | null };
  stages: { id: number; name: string; status: string }[];
  materials: { name: string; model: string; qty: number }[];
  serviceReports: DispatchDocument[];
  completionPaper: DispatchDocument | null;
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
};
type DispatchPlanDetail = {
  plan: {
    groupId?: string | null;
    totalVisits: number;
  };
  visits: {
    id: number;
    visitNo: number;
    scheduledDate: string;
    status: string;
    dispatchStatus?: string;
    technicianName?: string;
    startAt?: string;
    serviceReportId?: number;
    submittedAt?: string;
  }[];
  repair?: {
    orderId: number;
    orderStatus: string;
    orderNo: string;
    paperId?: number;
  };
};
type MrReadiness = { status?: string };
const props = defineProps<{ write: boolean; completion: boolean }>();
const cm = ref<InstanceType<typeof CmDirect>>();
const sources = ref<Source[]>([]),
  orders = ref<Order[]>([]),
  techs = ref<Tech[]>([]),
  callDetails = ref<CallRow[]>([]),
  rows = ref<Task[]>([]);
const source = ref<Source>(),
  choice = ref(""),
  tech = ref<number>(),
  date = ref(""),
  busy = ref(false),
  error = ref(""),
  notice = ref("");
const start = ref(today() + "T09:00"),
  end = ref(today() + "T10:00"),
  editor = ref<InstanceType<typeof ElForm>>();
const key = (id: number, stage: number | null) => id + "/" + stage;
const selected = computed(() =>
  orders.value.find((o) => key(o.id, o.stageId) === choice.value),
);
const creating = ref(false),
  processing = ref(false),
  processingOrder = ref<Order>(),
  panel = ref(false),
  metric = ref(
    /^[A-Z_]+$|^pending$/.test(route().tab || "") ? route().tab! : "",
  ),
  pane = ref("history"),
  active = ref<number>(),
  query = ref("");
const all = computed(() =>
  Array.from(new Map(orders.value.map((o) => [o.id, o])).values()),
);
const byOrder = computed(() => {
  const groups = new Map<number, Task[]>();
  for (const job of rows.value) {
    const list = groups.get(job.orderId) ?? [];
    list.push(job);
    groups.set(job.orderId, list);
  }
  return groups;
});
const history = (id: number) => byOrder.value.get(id) ?? [];
const visible = computed(() => history(active.value ?? 0));
const currentDispatch = computed(
  () =>
    visible.value.find((r) => ["ASSIGNED", "STARTED"].includes(r.status)) ||
    visible.value.at(-1),
);
const processingDispatch = computed(() =>
  processingOrder.value
    ? history(processingOrder.value.id).find((row) => ["ASSIGNED", "STARTED"].includes(row.status)) ||
      history(processingOrder.value.id).at(-1)
    : undefined,
);
const overviewContract = ref<ContractOverview>();
let overviewContractRequest = 0;
const dispatchSummary = ref<DispatchOrderSummary>(),
  dispatchSummaryOrderId = ref<number>(),
  dispatchSummaryLoading = ref(false),
  dispatchSummaryError = ref("");
let dispatchSummaryRequest = 0;
const maintenancePlan = ref<DispatchPlanDetail>(),
  maintenancePlanId = ref<number>();
let maintenancePlanRequest = 0;
const combinedRepairSummary = ref<DispatchOrderSummary>(),
  combinedRepairSummaryOrderId = ref<number>();
let combinedRepairSummaryRequest = 0;
const mrReadiness = ref<Record<number, string>>({});
const pendingMrReadiness = new Set<number>();
const dispatchDocuments = computed(() =>
  dispatchSummary.value
    ? [
        ...dispatchSummary.value.serviceReports.map((doc) => ({
          doc,
          type: "service_reports",
        })),
        ...(dispatchSummary.value.completionPaper
          ? [{
              doc: dispatchSummary.value.completionPaper,
              type: "completion_papers",
            }]
          : []),
      ]
    : [],
);
async function loadDispatchSummary(id: number, force = false) {
  if (
    !force &&
    dispatchSummaryOrderId.value === id &&
    dispatchSummary.value
  )
    return;
  const request = ++dispatchSummaryRequest;
  dispatchSummaryOrderId.value = id;
  dispatchSummary.value = undefined;
  dispatchSummaryError.value = "";
  dispatchSummaryLoading.value = true;
  try {
    const result = await api<DispatchOrderSummary>(
      "work-orders/" + id + "/summary",
    );
    if (request === dispatchSummaryRequest && active.value === id)
      dispatchSummary.value = result;
  } catch {
    if (request === dispatchSummaryRequest && active.value === id)
      dispatchSummaryError.value = t(
        "讀取工單詳情失敗，請重試。",
        "讀取工單詳情失敗，請重試。",
        "Could not load work order details.",
      );
  } finally {
    if (request === dispatchSummaryRequest) dispatchSummaryLoading.value = false;
  }
}
async function loadMaintenancePlan(id: number) {
  if (maintenancePlanId.value === id && maintenancePlan.value) return;
  const request = ++maintenancePlanRequest;
  maintenancePlanId.value = id;
  maintenancePlan.value = undefined;
  try {
    const result = await api<DispatchPlanDetail>("maintenance-plans/" + id);
    if (
      request === maintenancePlanRequest &&
      phases.value[0]?.planId === id
    ) {
      maintenancePlan.value = result;
      if (result.plan.groupId && result.repair?.orderId)
        void loadCombinedRepairSummary(result.repair.orderId);
    }
  } catch {
    if (request === maintenancePlanRequest) maintenancePlan.value = undefined;
  }
}
async function loadCombinedRepairSummary(id: number) {
  if (
    combinedRepairSummaryOrderId.value === id &&
    combinedRepairSummary.value
  )
    return;
  const request = ++combinedRepairSummaryRequest;
  combinedRepairSummaryOrderId.value = id;
  combinedRepairSummary.value = undefined;
  try {
    const result = await api<DispatchOrderSummary>(
      "work-orders/" + id + "/summary",
    );
    if (
      request === combinedRepairSummaryRequest &&
      maintenancePlan.value?.repair?.orderId === id
    )
      combinedRepairSummary.value = result;
  } catch {
    if (request === combinedRepairSummaryRequest)
      combinedRepairSummary.value = undefined;
  }
}
function paperNumber(doc?: DispatchDocument | null, prefix = "") {
  if (!doc) return "—";
  try {
    const parsed = JSON.parse(doc.contentJson) as Record<string, unknown>;
    const number = parsed.paperNo || parsed.reportNo || parsed.serviceReportNo;
    if (typeof number === "string" && number.trim()) return prefix + number.trim();
  } catch {
    // A saved report can still be identified by its record number.
  }
  return prefix + "#" + doc.id;
}
function displayDateTime(value?: string) {
  return value ? value.slice(0, 16).replace("T", " ") : "—";
}
const combinedPlan = computed(() =>
  maintenancePlan.value?.plan.groupId ? maintenancePlan.value : undefined,
);
const engineeringDispatch = computed(() => {
  const id = combinedPlan.value?.repair?.orderId;
  if (!id) return undefined;
  const rows = history(id);
  return rows.find((row) => ["ASSIGNED", "STARTED"].includes(row.status)) || rows.at(-1);
});
const maintenanceBranch = computed(() => {
  const detail = combinedPlan.value;
  if (!detail) return undefined;
  const visits = detail.visits || [];
  const completedVisits = visits.filter(
    (visit) => visit.serviceReportId || visit.status === "COMPLETED",
  ).length;
  const latestReported = [...visits].reverse().find((visit) => visit.serviceReportId);
  const nextVisit =
    visits.find((visit) => ["ASSIGNED", "STARTED", "IN_PROGRESS"].includes(visit.dispatchStatus || "")) ||
    visits.find((visit) => !visit.serviceReportId) ||
    latestReported;
  const latestReport = latestReported
    ? dispatchSummary.value?.serviceReports.find(
        (report) => report.id === latestReported.serviceReportId,
      )
    : undefined;
  const total = detail.plan.totalVisits || visits.length;
  const status =
    completedVisits >= total && total > 0
      ? t("已完成", "已完成", "Completed")
      : nextVisit?.dispatchStatus === "STARTED"
        ? t("施工中", "施工中", "In progress")
        : nextVisit?.dispatchStatus === "ASSIGNED"
          ? t("已安排", "已安排", "Scheduled")
          : completedVisits > 0
            ? t("進行中", "進行中", "In progress") + ` · ${completedVisits}/${total}`
            : t("待安排", "待安排", "Pending schedule");
  return {
    status,
    reportNo: latestReport ? paperNumber(latestReport, "SR-") : "—",
    completedAt: latestReported?.submittedAt,
    technician: nextVisit?.technicianName || "—",
    appointment: nextVisit?.startAt || nextVisit?.scheduledDate,
  };
});
function readinessText(id?: number) {
  const status = id ? mrReadiness.value[id] : undefined;
  if (status === "ALL_RELEASED" || status === "FULLY_ISSUED")
    return t("全部備齊 · 可安排施工", "全部備齊 · 可安排施工", "All materials ready · schedule work");
  if (status === "PARTIAL_RELEASED")
    return t("階段備齊 · 可安排首階段", "階段備齊 · 可安排首階段", "Stage ready · schedule first stage");
  return t("待倉庫確認備齊", "待倉庫確認備齊", "Awaiting warehouse readiness");
}
function readinessTone(id?: number) {
  const status = id ? mrReadiness.value[id] : undefined;
  return status === "ALL_RELEASED" || status === "FULLY_ISSUED"
    ? "success"
    : status === "PARTIAL_RELEASED"
      ? "warning"
      : "info";
}
async function loadMrReadiness(rows: DispatchMainRow[]) {
  const ids = [
    ...new Set(
      rows
        .filter((row): row is Extract<DispatchMainRow, { kind: "order" }> => row.kind === "order")
        .map((row) => row.order.mrId)
        .filter((id): id is number => !!id),
    ),
  ].filter((id) => !(id in mrReadiness.value) && !pendingMrReadiness.has(id));
  await Promise.all(
    ids.map(async (id) => {
      pendingMrReadiness.add(id);
      try {
        const result = await api<MrReadiness>("mrs/" + id);
        mrReadiness.value = { ...mrReadiness.value, [id]: result.status || "UNKNOWN" };
      } catch {
        mrReadiness.value = { ...mrReadiness.value, [id]: "UNKNOWN" };
      } finally {
        pendingMrReadiness.delete(id);
      }
    }),
  );
}
function dispatchDocumentBody(contentJson: string) {
  try {
    const parsed: unknown = JSON.parse(contentJson);
    if (typeof parsed === "string") return parsed;
    if (parsed && typeof parsed === "object" && "work" in parsed) {
      const details = parsed as Record<string, unknown>;
      const text = (value: unknown) =>
        Array.isArray(value)
          ? value.map(String).join(" / ")
          : typeof value === "string"
            ? value
            : "";
      const fields: [string, unknown][] = [
        [t("施工日期", "施工日期", "Work date"), details.day],
        [t("紙單號", "紙單號", "Paper no."), details.paperNo],
        ["系統", details.systemTypes],
        [t("工作目的", "工作目的", "Purpose"), details.workPurposes],
        [t("工作內容", "工作內容", "Work"), details.work],
        [t("需跟進事項", "需跟進事項", "Follow-up"), details.followUpNote],
        [t("材料使用備註", "材料使用備註", "Material notes"), details.materialUsedNote],
        [t("簽署人", "簽署人", "Signed by"), details.signerName],
        [t("滿意度", "滿意度", "Satisfaction"), details.satisfaction],
        [
          t("簽交方式", "簽交方式", "Sign-off method"),
          details.paperMode === "PHYSICAL"
            ? t("實體正本", "實體正本", "Physical original")
            : details.paperMode
              ? t("電子", "電子", "Electronic")
              : "",
        ],
      ];
      const lines = fields
        .map(([name, value]) => [name, text(value)] as const)
        .filter(([, value]) => value.trim())
        .map(([name, value]) => name + " · " + value);
      return lines.length ? lines.join("\n") : JSON.stringify(parsed);
    }
    return JSON.stringify(parsed);
  } catch {
    return contentJson;
  }
}
function dispatchQuoteItems(contentJson?: string) {
  if (!contentJson) return [];
  try {
    const parsed: unknown = JSON.parse(contentJson);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) => {
        if (!item || typeof item !== "object") return "";
        const detail = item as Record<string, unknown>;
        return [detail.name, detail.model, detail.location]
          .filter((value): value is string => typeof value === "string" && !!value.trim())
          .join(" · ");
      })
      .filter(Boolean);
  } catch {
    return [];
  }
}
function dispatchTravelMode(value: string) {
  return (
    ({
      FPS: t("轉數快 FPS", "轉數快 FPS", "FPS"),
      CASH: t("現金", "現金", "Cash"),
      TRANSFER: t("轉帳", "轉帳", "Transfer"),
      CHEQUE: t("支票", "支票", "Cheque"),
      MTR: t("地鐵", "地鐵", "MTR"),
      TAXI: t("的士", "的士", "Taxi"),
      VAN: t("客貨車", "客貨車", "Van"),
      BUS: t("巴士", "巴士", "Bus"),
      OTHER: t("其他", "其他", "Other"),
    }) as Record<string, string>
  )[value] || value;
}
async function loadOverviewContract(order: Order) {
  const request = ++overviewContractRequest;
  overviewContract.value = undefined;
  if (!order.contractNo) return;
  try {
    const rows = await api<ContractOverview[]>(
      "contracts/search?q=" + encodeURIComponent(order.contractNo),
    );
    if (request === overviewContractRequest && active.value === order.id)
      overviewContract.value = rows.find(
        (contract) => contract.contract_no === order.contractNo,
      );
  } catch {
    if (request === overviewContractRequest) overviewContract.value = undefined;
  }
}
const phases = computed(() =>
  orders.value.filter((o) => o.id === active.value),
);
const region = ref(""),
  kind = ref(""),
  worker = ref<number>(),
  editing = ref<number>();
function edit(r: Task) {
  const order = orders.value.find((row) => row.id === r.orderId);
  if (order) openTaskProcessing(order, r);
}
function openTaskProcessing(order: Order, row?: Task, asRequeue = false) {
  error.value = "";
  active.value = order.id;
  processingOrder.value = order;
  void loadOverviewContract(order);
  choice.value = key(row?.orderId ?? order.id, row?.stageId ?? order.stageId);
  editing.value = row && !asRequeue ? row.id : undefined;
  tech.value = row?.technicianId;
  if (row && asRequeue) {
    start.value = today() + "T" + (row.startAt || "").slice(11, 16);
    end.value = today() + "T" + (row.endAt || "").slice(11, 16);
  } else {
    start.value = row?.startAt.slice(0, 16) || today() + "T09:00";
    end.value = row?.endAt.slice(0, 16) || today() + "T10:00";
  }
  processing.value = true;
}
function closeTaskProcessing() {
  if (busy.value) return;
  processing.value = false;
  processingOrder.value = undefined;
  editing.value = undefined;
}
async function cancel(r: Task) {
  try {
    await ElMessageBox.confirm(
      r.orderNo + " · " + r.technicianName,
      t("取消派工？", "取消派工？", "Cancel assignment?"),
    );
    await api("dispatches/" + r.id + "/cancel", "POST");
    editing.value = undefined;
    await refresh();
  } catch (e) {
    if (e instanceof Error) error.value = "ERROR";
  }
}
const technician = ref<Tech>(),
  techQ = ref(""),
  availability = ref(""),
  origin = ref(""),
  operator = ref("");
const direct = ref({
  contractId: undefined as number | undefined,
  customerId: undefined as number | undefined,
  customerName: "",
  contractNo: "",
  contactName: "",
  phone: "",
  address: "",
  region: "HK",
  problem: "",
  priority: "NORMAL",
});
const directContactSelection = ref(""),
  directCustomerRows = ref<Customer[]>([]),
  directCustomerPicker = ref(false),
  directCustomerQuery = ref(""),
  directCustomerLoading = ref(false),
  directContractLoading = ref(false),
  directCustomerError = ref(""),
  directContractError = ref("");
let directCustomerRequest = 0;
const selectedDirectCustomer = computed(() =>
  directCustomerRows.value.find((row) => row.id === direct.value.customerId),
);
const directContacts = computed<DirectContact[]>(() => {
  const customer = selectedDirectCustomer.value;
  if (!customer) return [];
  return [
    { name: customer.contact, phone: customer.phone, whatsapp: customer.whatsapp },
    ...(customer.contacts_json ?? []).filter((contact) => !contact.primary),
  ].filter((contact) => contact.name || contact.phone || contact.whatsapp);
});
const directCustomerMatches = computed(() => {
  const query = directCustomerQuery.value.trim().toLowerCase();
  return directCustomerRows.value
    .filter((customer) => customer.enabled !== false)
    .filter(
      (customer) =>
        !query ||
        [
          customer.name,
          customer.name_en,
          customer.primary_contract_no,
          customer.contact,
          customer.phone,
          customer.region,
          ...(customer.contacts_json ?? []).flatMap((contact) => [
            contact.name,
            contact.phone,
            contact.whatsapp,
          ]),
        ]
          .join(" ")
          .toLowerCase()
          .includes(query),
    );
});
const legacyRegions: RegionOption[] = [
  { itemCode: "HK", nameCn: "港岛", nameHk: "港島" },
  { itemCode: "KLN", nameCn: "九龙", nameHk: "九龍" },
  { itemCode: "NT", nameCn: "新界", nameHk: "新界" },
];
const regionOptions = ref<RegionOption[]>([...legacyRegions]);
async function loadRegionOptions() {
  try {
    const dictionaries = await api<Record<string, RegionOption[]>>(
      "dicts/active",
    );
    const options = new Map(
      (dictionaries.REGION ?? []).map((item) => [item.itemCode, item]),
    );
    for (const item of legacyRegions)
      if (!options.has(item.itemCode)) options.set(item.itemCode, item);
    regionOptions.value = Array.from(options.values());
  } catch {
    regionOptions.value = [...legacyRegions];
  }
}
function regionName(code?: string) {
  if (!code) return "—";
  const item = regionOptions.value.find(
    (option) =>
      option.itemCode === code ||
      option.nameHk === code ||
      option.nameCn === code,
  );
  if (!item) return code;
  const english: Record<string, string> = {
    HK: "HK Island",
    KLN: "Kowloon",
    NT: "New Territories",
  };
  return t(item.nameCn, item.nameHk, english[item.itemCode] ?? item.itemCode);
}
function regionChineseName(code?: string) {
  if (!code) return "—";
  const item = regionOptions.value.find(
    (option) =>
      option.itemCode === code ||
      option.nameHk === code ||
      option.nameCn === code,
  );
  return item?.nameHk || item?.nameCn || code;
}
async function openDirectCustomerPicker() {
  directCustomerQuery.value = "";
  directCustomerError.value = "";
  directCustomerPicker.value = true;
  if (directCustomerRows.value.length || directCustomerLoading.value) return;
  directCustomerLoading.value = true;
  try {
    directCustomerRows.value = await api<Customer[]>("customers");
  } catch {
    directCustomerError.value = t(
      "读取客户资料失败，请重试。",
      "讀取客戶資料失敗，請重試。",
      "Could not load customers.",
    );
  } finally {
    directCustomerLoading.value = false;
  }
}
function chooseDirectContact(selection: string) {
  if (selection === "__manual__") {
    direct.value.contactName = "";
    direct.value.phone = "";
    return;
  }
  const contact = directContacts.value[Number(selection)];
  direct.value.contactName = contact?.name || "";
  direct.value.phone = contact?.phone || contact?.whatsapp || "";
}
async function selectDirectCustomer(customer: Customer) {
  const request = ++directCustomerRequest;
  directCustomerPicker.value = false;
  directContractError.value = "";
  directContractLoading.value = true;
  direct.value.customerId = customer.id;
  direct.value.customerName = customer.name;
  direct.value.contractId = undefined;
  direct.value.contractNo = customer.primary_contract_no || "";
  direct.value.region = customer.region || "HK";
  const address =
    customer.addresses_json?.find((row) => row.region === customer.region) ||
    customer.addresses_json?.[0];
  direct.value.address =
    address?.address || address?.addressEn || customer.address || customer.building_address || "";
  directContactSelection.value = directContacts.value.length ? "0" : "__manual__";
  const firstContact = directContacts.value[0];
  direct.value.contactName = firstContact?.name || "";
  direct.value.phone = firstContact?.phone || firstContact?.whatsapp || "";
  try {
    const query = customer.primary_contract_no || customer.name;
    const matches = await api<Contract[]>(
      "contracts/search?q=" + encodeURIComponent(query),
    );
    if (request !== directCustomerRequest) return;
    const owned = matches.filter((contract) => contract.customer_id === customer.id);
    const contract =
      owned.find((item) => item.contract_no === customer.primary_contract_no) ||
      owned[0];
    if (contract) {
      direct.value.contractId = contract.id;
      direct.value.contractNo = contract.contract_no;
    } else {
      directContractError.value = t(
        "此客户没有可用于建单的 EC 合约。",
        "此客戶沒有可用於建單的 EC 合約。",
        "No usable EC contract was found for this customer.",
      );
    }
  } catch {
    if (request === directCustomerRequest)
      directContractError.value = t(
        "读取客户合约失败，请重试。",
        "讀取客戶合約失敗，請重試。",
        "Could not load the customer contract.",
      );
  } finally {
    if (request === directCustomerRequest) directContractLoading.value = false;
  }
}
function openDirectAssignment() {
  directCustomerRequest += 1;
  directContractLoading.value = false;
  source.value = undefined;
  direct.value = {
    contractId: undefined,
    customerId: undefined,
    customerName: "",
    contractNo: "",
    contactName: "",
    phone: "",
    address: "",
    region: "HK",
    problem: "",
    priority: "NORMAL",
  };
  directContactSelection.value = "";
  directCustomerError.value = "";
  directContractError.value = "";
  creating.value = true;
}
function availabilityOf(u: Tech) {
  return u.onLeave
    ? "leave"
    : start.value &&
        end.value &&
        rows.value.some(
          (r) =>
            r.technicianId === u.id &&
            r.id !== editing.value &&
            ["ASSIGNED", "IN_PROGRESS"].includes(r.status) &&
            r.startAt.slice(0, 16) < end.value &&
            r.endAt.slice(0, 16) > start.value,
        )
      ? "busy"
      : "free";
}
const availabilityLabels = computed(() => ({
  leave: t("请假", "請假", "On leave"),
  busy: t("时段冲突", "時段衝突", "Busy"),
  free: t("空闲", "空閒", "Available"),
}));
const options = computed(() =>
  techs.value.filter(
    (u) =>
      (!availability.value || availability.value === availabilityOf(u)) &&
      [u.displayName, u.skills]
        .join(" ")
        .toLowerCase()
        .includes(techQ.value.toLowerCase()),
  ),
);
const matches = computed(() =>
  all.value.filter(
    (o) =>
      (!operator.value || o.operatorName === operator.value) &&
      (!origin.value ||
        origin.value ===
          (o.callId ? "CALL" : o.mrId ? "MR" : o.planId ? "M" : "DIRECT")) &&
      (!region.value || region.value === o.regionCode) &&
      (!kind.value || kind.value === o.orderType) &&
      (!worker.value ||
        history(o.id).some((r) => r.technicianId === worker.value)) &&
      (!date.value ||
        history(o.id).some((r) => r.startAt?.startsWith(date.value))) &&
      [
        o.orderNo,
        o.contractNo,
        o.customerName,
        o.problem,
        ...history(o.id).flatMap((r) => [r.customerName, r.technicianName]),
      ]
        .join(" ")
        .toLowerCase()
        .includes(query.value.trim().toLowerCase()),
  ),
);
function match(o: Order, code: string) {
  const pending =
    o.status === "BLOCKED_REQUEUE" ||
    (o.status === "SCHEDULED" &&
      !history(o.id).some((r) => r.status === "ASSIGNED"));
  return (
    !code ||
    (code === "pending"
      ? pending
      : code === "assigned"
        ? !pending && o.status !== "COMPLETED"
        : o.status === code)
  );
}
const pendingSources = computed(() =>
  sources.value.filter(
    (s) => {
      const call = s.callId
        ? callDetails.value.find((row) => row.id === s.callId)
        : undefined;
      return (
        (!origin.value || origin.value === (s.callId ? "CALL" : "MR")) &&
        [s.sourceNo, s.contractNo, call?.customerNameSnap, call?.description]
          .join(" ")
          .toLowerCase()
          .includes(query.value.trim().toLowerCase()) &&
        !worker.value &&
        !operator.value &&
        !date.value &&
        !region.value &&
        !kind.value
      );
    },
  ),
);
async function loadPendingCallDetails(sourceRows: Source[]) {
  const callIds = new Set(
    sourceRows.map((row) => row.callId).filter((id): id is number => !!id),
  );
  if (!callIds.size) return [];
  const found: CallRow[] = [];
  let before = "9223372036854775807";
  for (;;) {
    const params = new URLSearchParams({ status: "ROUTED_DISPATCH", before });
    const chunk = await api<CallRow[]>("calls?" + params.toString());
    found.push(...chunk.filter((call) => callIds.has(call.id)));
    if (found.length >= callIds.size || chunk.length < 50) break;
    before = String(chunk.at(-1)!.id);
  }
  return found;
}
const mainRows = computed<DispatchMainRow[]>(() => {
  const sourceRows =
    !metric.value || metric.value === "pending"
      ? pendingSources.value.map((source): DispatchMainRow => ({
          kind: "source",
          key: "source:" + (source.callId ?? source.mrId),
          source,
          call: source.callId
            ? callDetails.value.find((call) => call.id === source.callId)
            : undefined,
        }))
      : [];
  return [
    ...sourceRows,
    ...filtered.value.map((order): DispatchMainRow => ({
      kind: "order",
      key: `order:${order.id}:${order.stageId ?? "none"}`,
      order,
    })),
  ];
});
const pageRows = computed(() =>
  mainRows.value.slice((page.value - 1) * 10, page.value * 10),
);
const exportRows = computed(() =>
  mainRows.value.map((row) =>
    row.kind === "source"
      ? {
          orderNo: row.call?.callNo || row.source.sourceNo,
          customerName: row.call?.customerNameSnap || "—",
          contractNo: row.source.contractNo,
          orderType: row.call?.callType || (row.source.mrId ? "MR" : "CALL"),
          status: "PENDING_ROUTE",
          operatorName: "—",
        }
      : {
          orderNo: row.order.orderNo,
          customerName: row.order.customerName,
          contractNo: row.order.contractNo,
          orderType: row.order.orderType,
          status: row.order.status,
          operatorName: row.order.operatorName,
        },
  ),
);
function callTypeLabel(value?: string) {
  return (
    ({
      M: t("维修", "維修", "Repair"),
      P: t("保养", "保養", "Maintenance"),
      "M+P": t("保养及维修", "保養及維修", "Repair & maintenance"),
    }) as Record<string, string>
  )[value || ""] || value || "—";
}
function orderSourceLabel(order: Order) {
  if (order.orderType === "INSPECTION")
    return t("自主分派", "自主分派", "Direct");
  if (order.orderType === "CM") return "CM";
  if (order.planId) return t("保养", "保養", "PM");
  if (order.callId) return "CALL";
  if (order.mrId) return "MR";
  return order.orderType;
}
function processSource(row: DispatchMainRow) {
  if (row.kind !== "source" || busy.value) return;
  source.value = row.source;
  creating.value = true;
  void refresh("create");
}
function openMainRow(row: DispatchMainRow) {
  if (row.kind === "order") inspect(row.order);
}
const cards = computed(() =>
  ["", "pending", "assigned", "COMPLETED"].map((code, i) => ({
    code,
    count:
      matches.value.filter((o) => match(o, code)).length +
      (!code || code === "pending" ? pendingSources.value.length : 0),
    title: [
      t("全部", "全部", "All"),
      t("待处理", "待處理", "Pending"),
      t("已分派", "已分派", "Assigned"),
      t("已完成", "已完成", "Completed"),
    ][i],
  })),
);
const filtered = computed(() =>
  matches.value.filter((o) => match(o, metric.value)),
);
function inspect(o: Order) {
  if (busy.value && !creating.value) return;
  active.value = o.id;
  maintenancePlan.value = undefined;
  maintenancePlanId.value = undefined;
  void loadOverviewContract(o);
  const first = phases.value.find((p) => p.stageStatus !== "DONE");
  choice.value = first ? key(first.id, first.stageId) : "";
  tech.value = undefined;
  editing.value = undefined;
  pane.value = "overview";
  panel.value = true;
}
// [F14~F15/门禁5] 写入成功后刷新来源、阶段及调度记录。
async function refresh(action?: "create" | "schedule") {
  if (busy.value) return;
  busy.value = true;
  error.value = "";
  notice.value = "";
  try {
    let created = 0;
    if (action === "create" && !source.value) {
      if (
        !direct.value.contractId ||
        !direct.value.address.trim() ||
        !direct.value.problem.trim()
      )
        return;
      created = await api<number>(
        "work-orders/direct",
        "POST",
        {
          contractId: direct.value.contractId,
          region: direct.value.region,
          problem: direct.value.problem.trim(),
          priority: direct.value.priority,
        },
        crypto.randomUUID(),
      );
      direct.value.problem = "";
      notice.value = "create";
    } else if (action === "create" && source.value) {
      const { callId, mrId } = source.value;
      created = await api<number>(
        "work-orders",
        "POST",
        { callId, mrId },
        crypto.randomUUID(),
      );
      source.value = undefined;
      notice.value = "create";
    }
    if (action === "schedule" && selected.value) {
      const o = selected.value;
      await saveSchedule(
        editing.value
          ? "dispatches/" + editing.value
          : "work-orders/" + o.id + "/dispatches",
        editing.value ? "PUT" : "POST",
        {
          stageId: o.stageId,
          technicianId: tech.value,
          startAt: start.value,
          endAt: end.value,
        },
        crypto.randomUUID(),
      );
      editing.value = undefined;
      date.value = "";
      processing.value = false;
      processingOrder.value = undefined;

      notice.value = "schedule";
    }
    if (props.write) {
      [sources.value, orders.value, techs.value] = await Promise.all([
        api<Source[]>("work-orders/sources"),
        api<Order[]>("work-orders"),
        api<Tech[]>("technicians"),
      ]);
      callDetails.value = await loadPendingCallDetails(sources.value).catch(
        () => [],
      );
      const first = orders.value.find((o) => o.id === created);
      if (first) {
        creating.value = false;
        openTaskProcessing(first);
      }
    }
    if (!props.write) orders.value = await api<Order[]>("work-orders");
    rows.value = await api<Task[]>("dispatches");
  } catch (e) {
    if (e === "cancel" || e === "close") return;
    error.value = (e as { code: string }).code || "ERROR";
  } finally {
    busy.value = false;
  }
}
async function refreshCompletionSummary() {
  await refresh();
  if (active.value) await loadDispatchSummary(active.value, true);
}
// [F14~F15/门禁5] 带入原派工信息，主管确认新时段后另建记录。
function requeue(r: Task) {
  editing.value = undefined;
  if (r.orderType === "CM") {
    cm.value?.open(r);
    return;
  }
  const order = orders.value.find((item) => item.id === r.orderId);
  if (order) openTaskProcessing(order, r, true);
}
onPageRefresh(() => refresh());
onMounted(async () => {
  await Promise.all([refresh(), loadRegionOptions()]);
  if (route().tab === "cm") cm.value?.open();
  const row = orders.value.find((o) => o.id === route().id);
  if (row) {
    inspect(row);
    if (props.completion && route().tab === "summary") pane.value = "summary";
  }
});
syncDrawer("dispatch", panel, () => active.value);
const page = ref(1);
watch(pageRows, (rows) => void loadMrReadiness(rows), { immediate: true });
watch([active, pane], ([id, tab]) => {
  const order = orders.value.find((row) => row.id === id);
  if (id && order?.planId) {
    void loadMaintenancePlan(order.planId);
    void loadDispatchSummary(id);
  }
  if (id && (tab === "materials" || tab === "summary"))
    void loadDispatchSummary(id);
});
watch(mainRows, (rows) => {
  page.value = Math.min(page.value, Math.max(1, Math.ceil(rows.length / 10)));
});
</script>
<template>
  <el-drawer
    :model-value="!!technician"
    @close="technician = undefined"
    :title="technician?.displayName"
    ><p>{{ technician?.phone }} · {{ technician?.email }}</p>
    {{ technician?.skills || "—" }}</el-drawer
  >
  <section class="work-list">
    <el-tabs
      :model-value="metric || 'all'"
      @tab-change="
        (n) => {
          metric = n === 'all' ? '' : String(n);
          page = 1;
        }
      "
      ><el-tab-pane
        v-for="c in cards"
        :name="c.code || 'all'"
        :label="c.title + ' (' + c.count + ')'"
    /></el-tabs>
    <div class="work-tools dispatch-tools">
      <div class="dispatch-filters">
      <el-select
        class="dispatch-region-filter"
        clearable
        v-model="region"
        :placeholder="t('区域', '區域', 'Region')"
        ><el-option
          v-for="z in [
            ...new Set(all.map((o) => o.regionCode).filter(Boolean)),
          ]"
          :value="z!"
      /></el-select>
      <el-select
        class="dispatch-kind-filter"
        clearable
        v-model="kind"
        :placeholder="t('类型', '類型')"
        ><el-option
          v-for="z in [...new Set(all.map((o) => o.orderType))]"
          :value="z"
          :label="label(z, simple)"
      /></el-select>
      <el-select
        class="dispatch-worker-filter"
        clearable
        v-model="worker"
        :placeholder="t('师傅', '師傅')"
        ><el-option
          v-for="[id, name] in new Map(
            rows.map((r) => [r.technicianId, r.technicianName]),
          )"
          :value="id"
          :label="name"
      /></el-select>
      <el-input
        class="dispatch-search-filter"
        clearable
        v-model="query"
        :placeholder="
          t('工单 / 合同 / 客户 / 师傅', '工單 / 合同 / 客戶 / 師傅')
        "
      />
      <el-select
        class="dispatch-origin-filter"
        clearable
        v-model="origin"
        :placeholder="t('分派来源', '分派來源', 'Source')"
        ><el-option
          v-for="x in ['CALL', 'MR', 'M', 'DIRECT']"
          :value="x"
          :label="
            x === 'DIRECT' ? t('自主分派', '自主分派', 'Direct') : x
          " /></el-select
      ><el-select
        class="dispatch-operator-filter"
        clearable
        v-model="operator"
        :placeholder="t('分派人员', '分派人員', 'Operator')"
        ><el-option
          v-for="x in new Set(all.map((o) => o.operatorName).filter(Boolean))"
          :value="x!" /></el-select
      ><el-date-picker
        class="dispatch-date-filter"
        clearable
        value-format="YYYY-MM-DD"
        v-model="date"
        :title="t('派工日期', '派工日期')"
      />
      </div>
      <el-button
        class="dispatch-reset"
        @click="
          region = kind = query = origin = operator = date = metric = '';
          worker = undefined;
          page = 1;
        "
      >{{ t("重置", "重置", "Reset") }}</el-button>
      <div class="work-actions dispatch-actions">
        <CsvExport
          name="排期派工"
          :rows="exportRows"
          columns="工单号=orderNo 客户=customerName 合同=contractNo 类型=orderType 状态=status 建单人=operatorName"
        />
        <CmDirect
          v-if="write"
          ref="cm"
          :techs="techs"
          @saved="
            (day: string) => {
              date = day;
              metric = '';
              query = '';
              panel = false;
              refresh();
            }
          "
        />
        <el-button
          v-if="write"
          type="primary"
          @click="openDirectAssignment"
          >{{ t("新增分派", "新增分派", "New assignment") }}</el-button
        >
      </div>
    </div>
    <p role="alert" v-if="error">{{ label(error, simple) }}</p>
    <p role="status" v-if="notice">
      {{
        notice === "create"
          ? t("工单已创建", "工單已建立")
          : t("派工已保存", "派工已儲存")
      }}
    </p>
    <el-table
      :data="pageRows"
      @row-click="openMainRow"
    >
      <el-table-column
        min-width="165"
        :label="t('工单号', '工單號')"
        ><template #default="{ row }">{{
          row.kind === "source"
            ? row.call?.callNo || row.source.sourceNo
            : row.order.orderNo
        }}</template></el-table-column
      >
      <el-table-column :label="t('来源', '來源', 'Source')" width="100"
        ><template #default="{ row }"
          ><el-tag>{{
            row.kind === "source"
              ? row.source.callId
                ? "CALL"
                : row.source.mrId
                  ? "MR"
                  : "—"
              : orderSourceLabel(row.order)
          }}</el-tag></template
        ></el-table-column
      >
      <el-table-column
        show-overflow-tooltip
        :label="t('问题描述', '問題描述', 'Problem')"
        min-width="94"
        ><template #default="{ row }">
          <div class="dispatch-problem-summary">{{
            row.kind === "source"
              ? row.call?.description || "—"
              : row.order.problem || "—"
          }}</div>
          <el-tag
            v-if="row.kind === 'order' && row.order.mrId"
            class="dispatch-readiness-tag"
            size="small"
            effect="light"
            :type="readinessTone(row.order.mrId)"
          >{{ readinessText(row.order.mrId) }}</el-tag>
        </template></el-table-column
      >
      <el-table-column
        :label="t('客户', '客戶')"
        min-width="96"
        ><template #default="{ row }">{{
          row.kind === "source"
            ? row.call?.customerNameSnap || "—"
            : row.order.customerName || "—"
        }}</template></el-table-column
      >
      <el-table-column
        min-width="110"
        :label="t('合同号', '合同號')"
        ><template #default="{ row }">{{
          row.kind === "source" ? row.source.contractNo : row.order.contractNo
        }}</template></el-table-column
      >
      <el-table-column :label="t('类型', '類型')" min-width="108"
        ><template #default="{ row }"
          >{{
            row.kind === "source"
              ? row.source.callId
                ? callTypeLabel(row.call?.callType)
                : "—"
              : label(row.order.orderType, simple)
          }}
          <StatusTag
            v-if="row.kind === 'order' && history(row.order.id).some((r) => r.priority === 'URGENT')"
            status="URGENT"
            >{{ t("紧急", "緊急") }}</StatusTag
          ></template
        ></el-table-column
      >
      <el-table-column min-width="115" :label="t('最近排期', '最近排期')"
        ><template #default="{ row }">{{
          row.kind === "source"
            ? "—"
            : (history(row.order.id).at(-1)?.startAt || "—")
                .slice(0, 16)
                .replace("T", " ")
        }}</template></el-table-column
      >
      <el-table-column min-width="102" :label="t('师傅', '師傅')"
        ><template #default="{ row }">{{
          row.kind === "source"
            ? "—"
            : history(row.order.id).at(-1)?.technicianName || "—"
        }}</template></el-table-column
      >
      <el-table-column width="116" :label="t('状态', '狀態')"
        ><template #default="{ row }"
          ><StatusTag :status="row.kind === 'source' ? 'PENDING_ROUTE' : row.order.status">{{
            row.kind === "source"
              ? t("待处理", "待處理", "Pending")
              : match(row.order, "pending")
                ? t("待派工")
                : label(row.order.status, simple)
          }}</StatusTag></template
        ></el-table-column
      >
      <el-table-column width="270" align="right" fixed="right" :label="t('操作')"
        ><template #default="{ row }">
          <el-button
            v-if="write && row.kind === 'order' && match(row.order, 'pending')"
            type="primary"
            @click.stop="openTaskProcessing(row.order)"
          >{{ t("派工 / 處理", "派工 / 處理", "Assign / process") }}</el-button>
          <el-button
            link
            type="primary"
            :disabled="row.kind === 'source' && busy"
            @click.stop="
              row.kind === 'source'
                ? processSource(row as DispatchMainRow)
                : inspect(row.order)
            "
          >{{ row.kind === "source" ? t("处理", "處理", "Process") : t("查看詳情", "查看詳情", "Details") }}</el-button>
        </template></el-table-column
      >
    </el-table>
    <el-pagination
      v-model:current-page="page"
      layout="total, prev, pager, next"
      :total="mainRows.length"
      :page-size="10"
    />
  </section>
  <el-dialog
    v-model="creating"
    class="ec-dialog-lg"
    append-to-body
    destroy-on-close
    :title="source ? t('按來源建工單', '按來源建工單', 'Create from source') : t('新增分派', '新增分派', 'New assignment')"
    :close-on-click-modal="!busy"
    :close-on-press-escape="!busy"
    :show-close="!busy"
  >
    <div v-if="source" class="dispatch-source-create">
      <strong>{{ source.sourceNo }}</strong>
      <span>{{ source.contractNo }}</span>
    </div>
    <el-form
      v-else
      id="dispatch-create-form"
      class="dispatch-create-form direct-assignment-form"
      label-position="top"
      :disabled="busy"
      @submit.prevent="refresh('create')"
    >
      <section class="direct-assignment-section">
        <div class="direct-assignment-heading">
          <h3>{{ t("客戶與服務地址", "客戶與服務地址", "Customer & service address") }}</h3>
          <span>{{ t("選擇既有客戶並確認服務地點", "選擇既有客戶並確認服務地點", "Select a customer and confirm the service location") }}</span>
        </div>
        <div class="direct-assignment-grid">
          <el-form-item required :label="t('客戶名稱', '客戶名稱', 'Customer name')">
            <el-input
              :model-value="direct.customerName"
              readonly
              :placeholder="t('請選擇客戶', '請選擇客戶', 'Choose a customer')"
            >
              <template #append>
                <el-button :icon="Search" :disabled="busy" @click="openDirectCustomerPicker">
                  {{ t("選擇客戶", "選擇客戶", "Choose") }}
                </el-button>
              </template>
            </el-input>
          </el-form-item>
          <el-form-item :label="t('EC 合約編號', 'EC 合約編號', 'EC contract no.')">
            <el-input
              :model-value="direct.contractNo"
              readonly
              :placeholder="directContractLoading ? t('正在讀取合約…', '正在讀取合約…', 'Loading contract…') : t('選擇客戶後自動帶出', '選擇客戶後自動帶出', 'Filled after choosing a customer')"
            />
            <small v-if="directContractError" class="direct-assignment-error" role="alert">{{ directContractError }}</small>
          </el-form-item>
          <el-form-item :label="t('聯絡人', '聯絡人', 'Contact')">
            <el-select
              v-model="directContactSelection"
              :disabled="!direct.customerId"
              :placeholder="direct.customerId ? t('選擇聯絡人', '選擇聯絡人', 'Choose a contact') : t('請先選擇客戶', '請先選擇客戶', 'Choose a customer first')"
              style="width: 100%"
              @change="chooseDirectContact"
            >
              <el-option
                v-for="(contact, index) in directContacts"
                :key="'direct-contact-' + index"
                :value="String(index)"
                :label="[contact.name, contact.phone || contact.whatsapp].filter(Boolean).join(' · ')"
              />
              <el-option :value="'__manual__'" :label="t('自行填寫', '自行填寫', 'Enter manually')" />
            </el-select>
            <el-input
              v-if="directContactSelection === '__manual__'"
              v-model.trim="direct.contactName"
              class="direct-assignment-contact-manual"
              :placeholder="t('輸入聯絡人姓名', '輸入聯絡人姓名', 'Enter contact name')"
            />
          </el-form-item>
          <el-form-item :label="t('聯絡電話', '聯絡電話', 'Phone')">
            <el-input
              v-model.trim="direct.phone"
              type="tel"
              :placeholder="t('選擇聯絡人後自動帶出，可修改', '選擇聯絡人後自動帶出，可修改', 'Filled from contact; editable')"
            />
          </el-form-item>
          <el-form-item :label="t('區域', '區域', 'Region')">
            <el-input
              :model-value="direct.customerId ? regionName(direct.region) : ''"
              readonly
              :placeholder="t('選擇客戶後自動帶出', '選擇客戶後自動帶出', 'Filled after choosing a customer')"
            />
          </el-form-item>
          <el-form-item required :label="t('服務地址', '服務地址', 'Service address')">
            <el-input
              v-model.trim="direct.address"
              :placeholder="t('選擇客戶後自動帶出，可修改', '選擇客戶後自動帶出，可修改', 'Filled from customer; editable')"
            />
          </el-form-item>
        </div>
      </section>
      <section class="direct-assignment-section">
        <div class="direct-assignment-heading">
          <h3>{{ t("任務與派工安排", "任務與派工安排", "Task & assignment") }}</h3>
        </div>
        <div class="direct-assignment-grid">
          <el-form-item :label="t('分派來源', '分派來源', 'Assignment source')">
            <el-input :model-value="t('自主分派', '自主分派', 'Direct assignment')" readonly />
          </el-form-item>
          <el-form-item :label="t('優先級', '優先級', 'Priority')">
            <el-select v-model="direct.priority" style="width: 100%">
              <el-option value="NORMAL" :label="t('普通', '普通', 'Normal')" />
              <el-option value="URGENT" :label="t('緊急', '緊急', 'Urgent')" />
            </el-select>
          </el-form-item>
          <el-form-item class="direct-assignment-wide" required :label="t('任務內容', '任務內容', 'Task details')">
            <el-input
              v-model.trim="direct.problem"
              type="textarea"
              :rows="5"
              maxlength="1000"
              show-word-limit
              :placeholder="t('請描述需要安排的工作內容', '請描述需要安排的工作內容', 'Describe the work to be assigned')"
            />
          </el-form-item>
        </div>
      </section>
    </el-form>
    <template #footer>
      <el-button :disabled="busy" @click="creating = false">{{ t("取消", "取消", "Cancel") }}</el-button>
      <el-button
        type="primary"
        :native-type="source ? 'button' : 'submit'"
        :form="source ? undefined : 'dispatch-create-form'"
        :loading="busy"
        :disabled="!source && (!direct.customerId || !direct.contractId || !direct.address.trim() || !direct.problem.trim() || directContractLoading)"
        @click="source && refresh('create')"
      >{{ t("建立工單", "建立工單", "Create order") }}</el-button>
    </template>
  </el-dialog>
  <el-dialog
    v-model="directCustomerPicker"
    class="ec-dialog-md"
    append-to-body
    destroy-on-close
    :title="t('選擇客戶', '選擇客戶', 'Choose a customer')"
    :close-on-click-modal="!directCustomerLoading"
    :close-on-press-escape="!directCustomerLoading"
  >
    <div class="direct-customer-picker">
      <el-input
        v-model.trim="directCustomerQuery"
        clearable
        :prefix-icon="Search"
        :placeholder="t('搜尋客戶名稱、合約或聯絡人', '搜尋客戶名稱、合約或聯絡人', 'Search customer, contract, or contact')"
      />
      <p v-if="directCustomerError" class="direct-assignment-error" role="alert">{{ directCustomerError }}</p>
      <el-table
        v-if="directCustomerMatches.length"
        :data="directCustomerMatches"
        height="360"
        :empty-text="t('沒有符合的客戶', '沒有符合的客戶', 'No matching customers')"
      >
        <el-table-column prop="name" :label="t('客戶名稱', '客戶名稱', 'Customer')" min-width="180" />
        <el-table-column prop="primary_contract_no" :label="t('EC 合約編號', 'EC 合約編號', 'EC contract')" min-width="145" />
        <el-table-column :label="t('區域', '區域', 'Region')" width="110">
          <template #default="{ row }">{{ regionName(row.region) }}</template>
        </el-table-column>
        <el-table-column :label="t('聯絡資料', '聯絡資料', 'Contact')" min-width="150">
          <template #default="{ row }">{{ [row.contact, row.phone].filter(Boolean).join(' · ') || '—' }}</template>
        </el-table-column>
        <el-table-column :label="t('操作', '操作', 'Action')" width="100" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="selectDirectCustomer(row as Customer)">{{ t("選擇", "選擇", "Select") }}</el-button>
          </template>
        </el-table-column>
      </el-table>
      <el-empty
        v-else-if="!directCustomerLoading"
        :description="t('沒有符合的客戶', '沒有符合的客戶', 'No matching customers')"
      />
      <div v-else class="direct-customer-loading">{{ t("正在讀取客戶資料…", "正在讀取客戶資料…", "Loading customers…") }}</div>
    </div>
    <template #footer>
      <el-button @click="directCustomerPicker = false">{{ t("取消", "取消", "Cancel") }}</el-button>
    </template>
  </el-dialog>
  <el-dialog
    v-model="processing"
    class="ec-dialog-lg"
    append-to-body
    destroy-on-close
    :title="t('任務處理與排期', '任務處理與排期', 'Task processing & scheduling')"
    :close-on-click-modal="!busy"
    :close-on-press-escape="!busy"
    :show-close="!busy"
    @close="closeTaskProcessing"
  >
    <section v-if="processingOrder" class="dispatch-task-summary-card">
      <div class="dispatch-detail-heading">
        <div>
          <h3>{{ t("任務資料", "任務資料", "Task details") }}</h3>
          <p>{{ t("此區資料只讀，請在下方設定排期及師傅。", "此區資料只讀，請在下方設定排期及師傅。", "Task information is read-only. Set the schedule and technician below.") }}</p>
        </div>
      </div>
      <dl class="dispatch-task-summary-grid">
        <div>
          <dt>{{ t("來源", "來源", "Source") }}</dt>
          <dd>{{ processingOrder.callId ? "CALL" : processingOrder.mrId ? "MR" : processingOrder.planId ? t("保養計劃", "保養計劃", "Maintenance plan") : processingOrder.orderType === "CM" ? "CM" : t("自主分派", "自主分派", "Direct") }}</dd>
        </div>
        <div>
          <dt>{{ t("客戶名稱", "客戶名稱", "Customer") }}</dt>
          <dd>{{ processingOrder.customerName || "—" }}</dd>
        </div>
        <div>
          <dt>{{ t("EC 合約編號", "EC 合約編號", "EC contract") }}</dt>
          <dd>{{ processingOrder.contractNo || "—" }}</dd>
        </div>
        <div>
          <dt>{{ t("區域", "區域", "Region") }}</dt>
          <dd>{{ regionName(processingOrder.regionCode) }}</dd>
        </div>
        <div>
          <dt>{{ t("優先級", "優先級", "Priority") }}</dt>
          <dd>{{ processingDispatch?.priority === "URGENT" ? t("緊急", "緊急", "Urgent") : processingDispatch?.priority === "HIGH" ? t("優先", "優先", "High") : t("普通", "普通", "Normal") }}</dd>
        </div>
        <div class="dispatch-task-summary-wide">
          <dt>{{ t("服務地址", "服務地址", "Service address") }}</dt>
          <dd>{{ processingDispatch?.address || overviewContract?.address || "—" }}</dd>
        </div>
        <div class="dispatch-task-summary-wide">
          <dt>{{ t("任務內容", "任務內容", "Task details") }}</dt>
          <dd>{{ processingOrder.problem || processingDispatch?.problem || "—" }}</dd>
        </div>
      </dl>
    </section>
    <p v-if="error" class="dispatch-process-error" role="alert">{{ label(error, simple) }}</p>
    <el-form
      id="dispatch-task-process-form"
      class="dispatch-schedule-form dispatch-task-process-form"
      label-position="top"
      :disabled="busy"
      ref="editor"
      @submit.prevent="refresh('schedule')"
    >
      <section class="dispatch-detail-card dispatch-schedule-settings">
        <div class="dispatch-detail-heading">
          <div>
            <h3>{{ t("排期設定", "排期設定", "Schedule settings") }}</h3>
          </div>
        </div>
        <div class="dispatch-schedule-settings-grid">
          <el-form-item required :label="t('工單與階段', '工單與階段', 'Work order & stage')">
            <el-select v-model="choice" :disabled="!!editing" style="width: 100%">
              <el-option
                v-for="o in phases"
                :key="key(o.id, o.stageId)"
                :value="key(o.id, o.stageId)"
                :disabled="o.orderType === 'CM' || o.status === 'COMPLETED' || o.stageStatus === 'DONE'"
                :label="[o.orderNo, o.contractNo, o.stageName, label(o.stageStatus || o.orderType, simple)].filter(Boolean).join(' · ')"
              />
            </el-select>
          </el-form-item>
          <el-form-item required :label="t('開始時間', '開始時間', 'Start time')">
            <el-date-picker v-model="start" type="datetime" value-format="YYYY-MM-DDTHH:mm" style="width: 100%" />
          </el-form-item>
          <el-form-item required :label="t('結束時間', '結束時間', 'End time')">
            <el-date-picker v-model="end" type="datetime" value-format="YYYY-MM-DDTHH:mm" style="width: 100%" />
          </el-form-item>
        </div>
      </section>
      <section class="dispatch-detail-card dispatch-technician-card">
        <div class="dispatch-detail-heading">
          <div>
            <h3>{{ t("選擇師傅", "選擇師傅", "Choose a technician") }}</h3>
            <p>{{ t("忙碌或與現有排期撞期的師傅不可選。", "忙碌或與現有排期撞期的師傅不可選。", "Busy technicians and schedule conflicts cannot be selected.") }}</p>
          </div>
        </div>
        <div class="dispatch-technician-filters">
          <el-input v-model="techQ" clearable :placeholder="t('師傅 / 技能', '師傅 / 技能', 'Technician / skill')" />
          <el-select v-model="availability" clearable :placeholder="t('狀態', '狀態', 'Status')">
            <el-option v-for="(name, code) in availabilityLabels" :key="code" :value="code" :label="name" />
          </el-select>
        </div>
        <el-table
          :data="options"
          class="dispatch-technician-table"
          :empty-text="t('暫無可用師傅', '暫無可用師傅', 'No technicians available')"
        >
          <el-table-column :label="t('師傅', '師傅', 'Technician')" min-width="140">
            <template #default="{ row }"><el-button link type="primary" @click="technician = row as Tech">{{ row.displayName }}</el-button></template>
          </el-table-column>
          <el-table-column prop="skills" :label="t('技能', '技能', 'Skills')" min-width="170" show-overflow-tooltip />
          <el-table-column :label="t('區域', '區域', 'Region')" width="145">
            <template #default="{ row }">{{ regionChineseName(row.regionCode) }}</template>
          </el-table-column>
          <el-table-column prop="todayCount" :label="t('今日負載', '今日負載', 'Today')" width="115" />
          <el-table-column :label="t('狀態', '狀態', 'Status')" width="155">
            <template #default="{ row }">
              <el-tag v-if="availabilityOf(row as Tech) === 'busy'" type="warning">{{ t("時段撞期", "時段撞期", "Schedule conflict") }}</el-tag>
              <el-tag v-else-if="availabilityOf(row as Tech) === 'leave'" type="info">{{ availabilityLabels.leave }}</el-tag>
              <el-tag v-else type="success">{{ availabilityLabels.free }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column :label="t('操作', '操作', 'Action')" width="110" align="right" fixed="right">
            <template #default="{ row }">
              <el-button link type="primary" :disabled="availabilityOf(row as Tech) !== 'free'" @click="tech = row.id">{{ tech === row.id ? t("已選中", "已選中", "Selected") : t("選中", "選中", "Select") }}</el-button>
            </template>
          </el-table-column>
        </el-table>
      </section>
    </el-form>
    <template #footer>
      <el-button :disabled="busy" @click="closeTaskProcessing">{{ t("取消", "取消", "Cancel") }}</el-button>
      <el-button
        type="primary"
        native-type="submit"
        form="dispatch-task-process-form"
        :loading="busy"
        :disabled="busy || !selected || selected.stageStatus === 'DONE' || !tech || end <= start"
      >{{ editing ? t("保存改派", "儲存改派", "Save changes") : t("確認派工", "確認派工", "Confirm assignment") }}</el-button>
    </template>
  </el-dialog>
  <el-drawer
    v-model="panel"
    :title="phases[0]?.orderNo"
    size="min(1080px,96vw)"
    :close-on-click-modal="false"
    destroy-on-close
  >
    <p v-if="error" role="alert">{{ label(error, simple) }}</p>
    <el-tabs v-model="pane">
      <el-tab-pane
        name="overview"
        :label="t('概览与来源', '概覽與來源', 'Overview & source')"
      >
        <div v-if="phases[0]" class="dispatch-overview">
          <section class="dispatch-overview-card">
            <h3>{{ t("工單與來源", "工單與來源", "Order & source") }}</h3>
            <dl class="dispatch-overview-fields">
              <div>
                <dt>{{ t("工單編號", "工單編號", "Work order") }}</dt>
                <dd class="dispatch-overview-strong">{{ phases[0].orderNo }}</dd>
              </div>
              <div>
                <dt>{{ t("狀態", "狀態", "Status") }}</dt>
                <dd><StatusTag :status="phases[0].status">{{ label(phases[0].status, simple) }}</StatusTag></dd>
              </div>
              <div>
                <dt>{{ t("來源", "來源", "Source") }}</dt>
                <dd class="dispatch-overview-source">
                  <template v-if="phases[0].callId">
                    CALL <EntityLink module="calls" :id="phases[0].callId" />
                  </template>
                  <template v-if="phases[0].mrId">
                    <span v-if="phases[0].callId"> · </span>
                    MR <EntityLink module="warehouse" :id="phases[0].mrId" />
                  </template>
                  <template v-if="phases[0].planId">
                    <span v-if="phases[0].callId || phases[0].mrId"> · </span>
                    <EntityLink
                      module="maintenance"
                      :id="phases[0].planId"
                      :number="t('保養計劃', '保養計劃', 'Maintenance plan')"
                    />
                  </template>
                  <span v-if="!phases[0].callId && !phases[0].mrId && !phases[0].planId">
                    {{ phases[0].orderType === "CM" ? "CM" : t("自主分派", "自主分派", "Direct") }}
                  </span>
                </dd>
              </div>
              <div>
                <dt>{{ t("類型", "類型", "Type") }}</dt>
                <dd>{{ label(phases[0].orderType, simple) }}</dd>
              </div>
            </dl>
          </section>

          <section
            v-if="combinedPlan"
            class="dispatch-overview-card dispatch-overview-full dispatch-branch-progress"
          >
            <h3>{{ t("組合單支線進度", "組合單支線進度", "Combined order progress") }}</h3>
            <div class="dispatch-branch-grid">
              <article class="dispatch-branch-card">
                <h4>M 保養支線 (SR)</h4>
                <dl class="dispatch-branch-fields">
                  <div>
                    <dt>{{ t("支線狀態", "支線狀態", "Branch status") }}</dt>
                    <dd>{{ maintenanceBranch?.status || t("讀取中", "讀取中", "Loading") }}</dd>
                  </div>
                  <div>
                    <dt>SR</dt>
                    <dd>{{ maintenanceBranch?.reportNo || "—" }}</dd>
                  </div>
                  <div>
                    <dt>{{ t("完工時間", "完工時間", "Completed at") }}</dt>
                    <dd>{{ displayDateTime(maintenanceBranch?.completedAt) }}</dd>
                  </div>
                  <div>
                    <dt>{{ t("施工師傅", "施工師傅", "Technician") }}</dt>
                    <dd>{{ maintenanceBranch?.technician || "—" }}</dd>
                  </div>
                  <div class="dispatch-branch-wide">
                    <dt>{{ t("預約時間", "預約時間", "Appointment") }}</dt>
                    <dd>{{ displayDateTime(maintenanceBranch?.appointment) }}</dd>
                  </div>
                </dl>
              </article>
              <article class="dispatch-branch-card">
                <h4>P 工程支線 (CP)</h4>
                <dl class="dispatch-branch-fields">
                  <div>
                    <dt>{{ t("支線狀態", "支線狀態", "Branch status") }}</dt>
                    <dd>{{ label(combinedPlan.repair?.orderStatus || phases[0].status, simple) }}</dd>
                  </div>
                  <div>
                    <dt>CP</dt>
                    <dd>{{ paperNumber(combinedRepairSummaryOrderId === combinedPlan.repair?.orderId ? combinedRepairSummary?.completionPaper : undefined, "CP-") }}</dd>
                  </div>
                  <div>
                    <dt>{{ t("完工時間", "完工時間", "Completed at") }}</dt>
                    <dd>{{ displayDateTime(combinedRepairSummaryOrderId === combinedPlan.repair?.orderId ? combinedRepairSummary?.completionPaper?.submittedAt : undefined) }}</dd>
                  </div>
                  <div>
                    <dt>{{ t("施工師傅", "施工師傅", "Technician") }}</dt>
                    <dd>{{ engineeringDispatch?.technicianName || "—" }}</dd>
                  </div>
                  <div class="dispatch-branch-wide">
                    <dt>{{ t("預約時間", "預約時間", "Appointment") }}</dt>
                    <dd v-if="engineeringDispatch?.startAt">
                      {{ displayDateTime(engineeringDispatch.startAt) }}
                      <span v-if="engineeringDispatch.endAt">– {{ displayDateTime(engineeringDispatch.endAt) }}</span>
                    </dd>
                    <dd v-else>—</dd>
                  </div>
                </dl>
              </article>
            </div>
          </section>

          <section class="dispatch-overview-card">
            <h3>{{ t("客戶與合約", "客戶與合約", "Customer & contract") }}</h3>
            <dl class="dispatch-overview-fields">
              <div>
                <dt>{{ t("客戶名稱", "客戶名稱", "Customer") }}</dt>
                <dd>{{ phases[0].customerName || "—" }}</dd>
              </div>
              <div>
                <dt>{{ t("合約編號", "合約編號", "Contract") }}</dt>
                <dd>{{ phases[0].contractNo || "—" }}</dd>
              </div>
              <div>
                <dt>{{ t("區域", "區域", "Region") }}</dt>
                <dd>{{ regionName(phases[0].regionCode) }}</dd>
              </div>
              <div>
                <dt>{{ t("聯絡人與電話", "聯絡人與電話", "Contact & phone") }}</dt>
                <dd>{{ currentDispatch?.contact || overviewContract?.contact || "—" }}<span v-if="currentDispatch?.phone || overviewContract?.phone"> · {{ currentDispatch?.phone || overviewContract?.phone }}</span></dd>
              </div>
              <div class="dispatch-overview-full">
                <dt>{{ t("樓宇地址", "樓宇地址", "Building address") }}</dt>
                <dd>{{ currentDispatch?.address || overviewContract?.address || "—" }}</dd>
              </div>
            </dl>
          </section>

          <section class="dispatch-overview-card">
            <h3>{{ t("負責人與排期", "負責人與排期", "Owner & schedule") }}</h3>
            <dl class="dispatch-overview-fields">
              <div>
                <dt>{{ t("負責主管", "負責主管", "Responsible supervisor") }}</dt>
                <dd>{{ phases[0].operatorName || "—" }}</dd>
              </div>
              <div>
                <dt>{{ t("當前師傅與排期", "當前師傅與排期", "Technician & schedule") }}</dt>
                <dd v-if="currentDispatch">
                  {{ currentDispatch.technicianName || "—" }}
                  <span v-if="currentDispatch.startAt">
                    · {{ currentDispatch.startAt.slice(0, 16).replace("T", " ") }}
                    – {{ currentDispatch.endAt.slice(0, 16).replace("T", " ") }}
                  </span>
                </dd>
                <dd v-else>{{ t("尚未分派", "尚未分派", "Not assigned") }}</dd>
              </div>
            </dl>
          </section>

          <section class="dispatch-overview-card dispatch-overview-description">
            <h3>{{ t("問題描述", "問題描述", "Problem description") }}</h3>
            <p>{{ phases[0].problem || "—" }}</p>
            <p role="alert" v-if="phases[0].photoWarning" class="dispatch-photo-warning">
              {{ t("不可拍照", "不可拍照", "No photos") }} · {{ phases[0].photoWarning }}
            </p>
          </section>
          <p v-if="notice === 'schedule'" class="dispatch-schedule-notice" role="status">
            {{ t("派工已保存", "派工已儲存") }}
          </p>
          <p v-if="phases[0].planId" class="dispatch-overview-note">
            {{ t("請到「保養與 M+P」按期次派工或回排。", "請到「保養與 M+P」按期次派工或回排。") }}
          </p>
        </div>
      </el-tab-pane>
      <el-tab-pane
        name="materials"
        :label="t('物料与阶段', '物料與階段', 'Materials & stages')"
        lazy
      >
        <section v-if="active" class="dispatch-detail-card dispatch-material-card">
          <div class="dispatch-detail-heading">
            <div>
              <h3>{{ t("物料與階段", "物料與階段", "Materials & stages") }}</h3>
              <p>{{ t("檢視施工階段及關聯物料需求。", "檢視施工階段及關聯物料需求。", "Review work stages and related material requirements.") }}</p>
            </div>
          </div>
          <div v-if="dispatchSummaryLoading" class="dispatch-detail-loading">
            {{ t("正在讀取工單資料…", "正在讀取工單資料…", "Loading work order details…") }}
          </div>
          <el-empty
            v-else-if="dispatchSummaryError"
            :description="dispatchSummaryError"
          />
          <template v-else-if="dispatchSummary">
            <section class="dispatch-detail-subsection">
              <h4>{{ t("施工階段", "施工階段", "Work stages") }}</h4>
              <el-table v-if="dispatchSummary.stages.length" :data="dispatchSummary.stages">
                <el-table-column prop="name" :label="t('階段名稱', '階段名稱', 'Stage')" min-width="180" />
                <el-table-column :label="t('狀態', '狀態', 'Status')" width="150">
                  <template #default="{ row }">
                    <StatusTag :status="row.status">{{ label(row.status, simple) }}</StatusTag>
                  </template>
                </el-table-column>
              </el-table>
              <el-empty
                v-else
                :image-size="52"
                :description="t('此工單暫無施工階段', '此工單暫無施工階段', 'No work stages for this order')"
              />
            </section>
            <section class="dispatch-detail-subsection">
              <h4>{{ t("關聯物料需求", "關聯物料需求", "Related material requirements") }}</h4>
              <el-table v-if="dispatchSummary.materials.length" :data="dispatchSummary.materials">
                <el-table-column :label="t('物料', '物料', 'Material')" min-width="220">
                  <template #default="{ row }">{{ [row.name, row.model].filter(Boolean).join(" · ") }}</template>
                </el-table-column>
                <el-table-column prop="qty" :label="t('數量', '數量', 'Quantity')" width="130" />
              </el-table>
              <el-empty
                v-else
                :image-size="52"
                :description="t('此工單暫無關聯物料需求', '此工單暫無關聯物料需求', 'No material requirements are linked to this work order')"
              />
            </section>
          </template>
        </section>
      </el-tab-pane>
      <el-tab-pane
        name="schedule"
        :label="t('排期記錄', '排期記錄', 'Schedule history')"
      >
        <section class="dispatch-detail-card dispatch-history-card">
          <div class="dispatch-detail-heading dispatch-history-heading">
            <div>
              <h3>{{ t("排期記錄", "排期記錄", "Schedule history") }}</h3>
              <p>{{ t("查看過往派工與執行狀態。需要改派或改期時，請使用記錄中的操作。", "查看過往派工與執行狀態。需要改派或改期時，請使用記錄中的操作。", "Review assignment history. Use the row actions to reschedule or reassign.") }}</p>
            </div>
            <el-button
              v-if="write && phases[0]?.orderType === 'CM' && phases[0].status === 'BLOCKED_REQUEUE' && !visible.some((row) => row.status === 'BLOCKED_REQUEUE')"
              type="primary"
              @click="cm?.open({ orderId: phases[0].id, orderNo: phases[0].orderNo, problem: phases[0].problem })"
            >{{ t("發起回排", "發起回排", "Reschedule") }}</el-button>
          </div>
          <el-table v-if="visible.length" :data="visible" class="dispatch-history-table">
            <el-table-column :label="t('排期時間', '排期時間', 'Schedule')" min-width="190">
              <template #default="{ row }">{{ (row.startAt || "").slice(0, 16).replace("T", " ") }}<br />{{ (row.endAt || "").slice(0, 16).replace("T", " ") }}</template>
            </el-table-column>
            <el-table-column :label="t('工單與階段', '工單與階段', 'Order & stage')" min-width="180" show-overflow-tooltip>
              <template #default="{ row }">{{ row.orderNo }}<span v-if="row.stageName"> · {{ row.stageName }}</span></template>
            </el-table-column>
            <el-table-column prop="technicianName" :label="t('師傅', '師傅', 'Technician')" min-width="120" />
            <el-table-column :label="t('狀態', '狀態', 'Status')" width="120">
              <template #default="{ row }"><StatusTag :status="row.status">{{ label(row.status, simple) }}</StatusTag></template>
            </el-table-column>
            <el-table-column :label="t('任務內容', '任務內容', 'Task')" min-width="190" show-overflow-tooltip>
              <template #default="{ row }"><StatusTag v-if="row.priority === 'URGENT'" status="URGENT">{{ t("緊急", "緊急") }}</StatusTag> {{ row.problem || row.blockedReason || "—" }}</template>
            </el-table-column>
            <el-table-column v-if="write" :label="t('操作', '操作', 'Actions')" width="200" fixed="right">
              <template #default="{ row }">
                <el-button v-if="row.status === 'ASSIGNED' && row.orderStatus !== 'COMPLETED'" link type="primary" @click="edit(row as Task)">{{ t("改派 / 改期", "改派 / 改期", "Reschedule") }}</el-button>
                <el-button v-if="row.status === 'ASSIGNED' && row.orderStatus !== 'COMPLETED'" link type="danger" @click="cancel(row as Task)">{{ t("取消", "取消", "Cancel") }}</el-button>
                <el-button v-if="!row.visitId && row.status === 'BLOCKED_REQUEUE' && phases[0]?.status === 'BLOCKED_REQUEUE'" link type="primary" @click="requeue(row as Task)">{{ t("發起回排", "發起回排", "Reschedule") }}</el-button>
              </template>
            </el-table-column>
          </el-table>
          <el-empty
            v-else
            :image-size="68"
            :description="t('暫無排期記錄', '暫無排期記錄', 'No schedule history yet')"
          />
        </section>
      </el-tab-pane>
      <el-tab-pane
        name="summary"
        :label="t('完工单据与返修', '完工單據與返修', 'Documents & rework')"
        lazy
      >
        <div v-if="active" class="dispatch-completion-page">
          <div v-if="dispatchSummary && !dispatchSummaryLoading && !dispatchSummaryError" class="dispatch-completion-grid">
            <section class="dispatch-detail-card dispatch-completion-card">
              <div class="dispatch-detail-heading">
                <div>
                  <h3>{{ t("服務單與完工紙", "服務單與完工紙", "Service reports & completion paper") }}</h3>
                  <p>{{ t("查看現場提交內容、簽交資料及附件。", "查看現場提交內容、簽交資料及附件。", "Review submitted work, sign-off details, and files.") }}</p>
                </div>
              </div>
              <div v-if="dispatchDocuments.length" class="dispatch-completion-records">
                <article v-for="record in dispatchDocuments" :key="record.type + record.doc.id" class="dispatch-completion-record">
                  <div class="dispatch-completion-record-heading">
                    <strong>{{ record.type === 'service_reports' ? t("服務單", "服務單", "Service report") : t("完工紙", "完工紙", "Completion paper") }} #{{ record.doc.id }}</strong>
                    <span>{{ (record.doc.submittedAt || "").replace("T", " ").slice(0, 16) || "—" }}</span>
                  </div>
                  <p class="dispatch-completion-document-body">{{ dispatchDocumentBody(record.doc.contentJson) }}</p>
                  <p v-if="record.doc.missingReason" class="dispatch-completion-note">
                    {{ t("缺簽原因", "缺簽原因", "Missing signature reason") }} · {{ record.doc.missingReason }}
                  </p>
                  <p v-if="record.doc.paidOnSite" class="dispatch-completion-note">
                    {{ t("已現場收款 · 免二次收款", "已現場收款 · 免二次收款", "Collected on site") }} · HK$ {{ Number(record.doc.paymentAmount || 0).toFixed(2) }} · {{ dispatchTravelMode(record.doc.paymentMethod || "") || "—" }}<span v-if="record.doc.paymentNote"> · {{ record.doc.paymentNote }}</span>
                  </p>
                  <div v-if="dispatchQuoteItems(record.doc.quoteItemsJson).length" class="dispatch-completion-quote">
                    <strong>{{ t("現場報價", "現場報價", "On-site quote") }}</strong>
                    <p v-for="(item, index) in dispatchQuoteItems(record.doc.quoteItemsJson)" :key="index">{{ item }}</p>
                  </div>
                  <div v-if="dispatchSummary.files.some((file) => file.entityType === record.type && file.entityId === record.doc.id)" class="dispatch-completion-files">
                    <a
                      v-for="file in dispatchSummary.files.filter((item) => item.entityType === record.type && item.entityId === record.doc.id)"
                      :key="file.fileId"
                      :href="'/api/v1/files/' + file.fileId"
                    >{{ file.category === 'PAYMENT' ? t("收款憑證", "收款憑證", "Payment proof") : file.category === 'ORIGINAL' ? t("已簽署正本", "已簽署正本", "Signed original") : file.category === 'PHOTO' ? t("照片", "照片", "Photo") : t("簽字", "簽字", "Signature") }} · {{ file.originalName }}</a>
                  </div>
                </article>
              </div>
              <el-empty
                v-else
                :image-size="60"
                :description="t('暫無服務單或完工紙記錄', '暫無服務單或完工紙記錄', 'No service reports or completion papers yet')"
              />
            </section>
            <section class="dispatch-detail-card dispatch-completion-card">
              <div class="dispatch-detail-heading">
                <div>
                  <h3>{{ t("車資與修訂", "車資與修訂", "Travel & revisions") }}</h3>
                  <p>{{ t("查看車資項目及其修訂關係。", "查看車資項目及其修訂關係。", "Review travel expenses and their revision history.") }}</p>
                </div>
              </div>
              <div v-if="dispatchSummary.travelExpenses.length" class="dispatch-completion-records">
                <article v-for="expense in dispatchSummary.travelExpenses" :key="expense.id" class="dispatch-completion-record">
                  <div class="dispatch-completion-record-heading">
                    <strong><span v-if="expense.prevId">#{{ expense.prevId }} → </span>#{{ expense.id }}</strong>
                    <strong>HK$ {{ Number(expense.amount || 0).toFixed(2) }}</strong>
                  </div>
                  <p>{{ dispatchTravelMode(expense.transportMode) }}<span v-if="expense.remark"> · {{ expense.remark }}</span></p>
                  <div v-if="dispatchSummary.files.some((file) => file.entityType === 'travel_expenses' && file.entityId === expense.id)" class="dispatch-completion-files">
                    <a
                      v-for="file in dispatchSummary.files.filter((item) => item.entityType === 'travel_expenses' && item.entityId === expense.id)"
                      :key="file.fileId"
                      :href="'/api/v1/files/' + file.fileId"
                    >{{ t("收據", "收據", "Receipt") }} · {{ file.originalName }}</a>
                  </div>
                </article>
              </div>
              <el-empty
                v-else
                :image-size="60"
                :description="t('暫無車資或修訂記錄', '暫無車資或修訂記錄', 'No travel expenses or revisions yet')"
              />
            </section>
            <section class="dispatch-detail-card dispatch-completion-card dispatch-reworks-card">
              <div class="dispatch-detail-heading">
                <div>
                  <h3>{{ t("關聯返修", "關聯返修", "Related rework") }}</h3>
                  <p>{{ t("查看由此工單建立的返修工單。", "查看由此工單建立的返修工單。", "Review rework orders created from this work order.") }}</p>
                </div>
              </div>
              <div v-if="dispatchSummary.reworks.length" class="dispatch-completion-records">
                <article v-for="child in dispatchSummary.reworks" :key="child.id" class="dispatch-completion-record dispatch-rework-record">
                  <EntityLink module="dispatch" :id="child.id" :number="child.orderNo" />
                  <StatusTag :status="child.status">{{ label(child.status, simple) }}</StatusTag>
                </article>
              </div>
              <el-empty
                v-else
                :image-size="60"
                :description="t('暫無關聯返修工單', '暫無關聯返修工單', 'No related rework orders')"
              />
              <div v-if="write && dispatchSummary.order.status === 'COMPLETED'" class="dispatch-rework-controller">
                <CompletionDetails
                  :key="active"
                  :order-id="active"
                  :write="write"
                  @refresh="refreshCompletionSummary"
                />
              </div>
            </section>
          </div>
          <div v-else-if="dispatchSummaryLoading" class="dispatch-detail-loading">
            {{ t("正在讀取工單資料…", "正在讀取工單資料…", "Loading work order details…") }}
          </div>
          <el-empty
            v-else
            :description="dispatchSummaryError || t('暫無工單詳情', '暫無工單詳情', 'No work order details available')"
          />
        </div>
      </el-tab-pane>
      <el-tab-pane
        name="travel"
        :label="t('车资记录', '車資記錄', 'Travel')"
        lazy
        ><JobSummary
          v-if="active"
          :id="active"
          section="travel"
          :simple="simple"
      /></el-tab-pane>
      <el-tab-pane
        name="history"
        :label="t('流转时间线', '流轉時間線', 'Timeline')"
        ><JobSummary
          v-if="active && pane === 'history'"
          :id="active"
          section="history"
          :simple="simple" /></el-tab-pane></el-tabs
  ></el-drawer>
</template>
<style scoped>
.el-form,
article {
  display: flex;
  align-items: end;
  flex-wrap: wrap;
  gap: 14px;

  margin-bottom: 10px;
}
article {
  justify-content: space-between;
  align-items: center;
  overflow-wrap: anywhere;
}
label {
  font-size: 14px;
}
label {
  max-width: 100%;
  display: grid;
  gap: 6px;
}
.el-select {
  width: 260px;
  max-width: 100%;
}
.dispatch-tools {
  flex-wrap: wrap;
  align-items: center;
  overflow: visible;
  gap: 6px;
}
.dispatch-filters {
  display: flex;
  align-items: center;
  flex: 1 1 620px;
  min-width: 0;
  flex-wrap: wrap;
  gap: 4px;
}
.dispatch-filters .el-select,
.dispatch-filters .el-input,
.dispatch-filters .el-date-editor {
  flex: none;
}
.dispatch-region-filter {
  width: 86px;
}
.dispatch-kind-filter {
  width: 94px;
}
.dispatch-worker-filter {
  width: 100px;
}
.dispatch-search-filter {
  width: 170px;
}
.dispatch-origin-filter {
  width: 102px;
}
.dispatch-operator-filter {
  width: 110px;
}
.dispatch-date-filter {
  width: 134px;
}
.dispatch-tools > .dispatch-reset,
.dispatch-actions {
  flex: none;
}
.dispatch-actions {
  margin-left: auto;
  gap: 6px;
  flex-wrap: nowrap;
  white-space: nowrap;
}
.dispatch-source-create {
  display: flex;
  align-items: baseline;
  gap: 10px;
  padding: 12px 14px;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  color: var(--ec-ink);
  overflow-wrap: anywhere;
}
.dispatch-source-create span {
  color: var(--ec-muted);
}
.dispatch-create-form {
  display: block;
}
.direct-assignment-form {
  display: grid;
  gap: 16px;
}
.direct-assignment-section {
  min-width: 0;
  padding: 18px;
  border: 1px solid var(--ec-border);
  border-radius: 12px;
  background: var(--ec-surface);
}
.direct-assignment-heading {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 5px 12px;
  margin-bottom: 14px;
}
.direct-assignment-heading h3 {
  margin: 0;
  color: var(--ec-ink);
  font-size: 15px;
}
.direct-assignment-heading span {
  color: var(--ec-muted);
  font-size: 12px;
}
.direct-assignment-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 18px;
}
.direct-assignment-grid .el-form-item,
.direct-assignment-grid .el-input,
.direct-assignment-grid .el-select {
  min-width: 0;
  width: 100%;
}
.direct-assignment-wide {
  grid-column: 1 / -1;
}
.direct-assignment-contact-manual {
  margin-top: 8px;
}
.direct-assignment-error {
  display: block;
  margin-top: 5px;
  color: var(--el-color-danger);
  font-size: 12px;
  line-height: 1.5;
}
.direct-customer-picker {
  display: grid;
  gap: 12px;
}
.direct-customer-picker .el-table {
  width: 100%;
}
.direct-customer-loading {
  padding: 28px 12px;
  color: var(--ec-muted);
  text-align: center;
}
.dispatch-schedule-page,
.dispatch-completion-page {
  display: grid;
  gap: 16px;
}
.dispatch-schedule-form {
  display: grid;
  gap: 16px;
  margin: 0;
}
.dispatch-detail-card {
  min-width: 0;
  padding: 18px;
  border: 1px solid var(--ec-border);
  border-radius: 12px;
  background: var(--ec-surface);
  box-shadow: 0 2px 8px rgb(15 23 42 / 4%);
}
.dispatch-task-summary-card {
  margin-bottom: 16px;
  padding: 18px;
  border: 1px solid var(--ec-border);
  border-radius: 12px;
  background: var(--ec-surface);
}
.dispatch-task-summary-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px 18px;
  margin: 0;
}
.dispatch-task-summary-grid > div {
  min-width: 0;
}
.dispatch-task-summary-grid dt {
  margin-bottom: 5px;
  color: var(--ec-muted);
  font-size: 12px;
}
.dispatch-task-summary-grid dd {
  min-width: 0;
  margin: 0;
  color: var(--ec-ink);
  line-height: 1.55;
  overflow-wrap: anywhere;
}
.dispatch-task-summary-grid .dispatch-task-summary-wide {
  grid-column: 1 / -1;
}
.dispatch-task-process-form {
  margin: 0;
}
.dispatch-process-error {
  margin: 0 0 12px;
  color: var(--el-color-danger);
}
.dispatch-detail-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
}
.dispatch-detail-heading h3 {
  margin: 0;
  color: var(--ec-ink);
  font-size: 15px;
  font-weight: 650;
}
.dispatch-detail-heading p {
  margin: 5px 0 0;
  color: var(--ec-muted);
  font-size: 12px;
  line-height: 1.5;
}
.dispatch-schedule-settings-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0 16px;
}
.dispatch-schedule-settings-grid .el-form-item,
.dispatch-schedule-settings-grid .el-select,
.dispatch-schedule-settings-grid .el-date-editor {
  min-width: 0;
  width: 100%;
}
.dispatch-technician-filters {
  display: grid;
  grid-template-columns: minmax(220px, 1fr) minmax(180px, 250px);
  gap: 10px;
  margin: 0 0 12px;
}
.dispatch-technician-filters .el-input,
.dispatch-technician-filters .el-select,
.dispatch-technician-table,
.dispatch-history-table {
  width: 100%;
  min-width: 0;
}
.dispatch-schedule-actions {
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 16px;
}
.dispatch-schedule-actions .el-button--primary {
  min-width: 140px;
}
.dispatch-history-heading {
  margin-bottom: 12px;
}
.dispatch-schedule-notice,
.dispatch-schedule-guidance {
  margin: 0;
}
.dispatch-schedule-guidance {
  padding: 11px 14px;
  border-radius: 8px;
  color: var(--ec-muted);
  background: var(--ec-canvas);
}
.dispatch-detail-subsection + .dispatch-detail-subsection {
  margin-top: 20px;
}
.dispatch-detail-subsection h4 {
  margin: 0 0 10px;
  color: var(--ec-ink);
  font-size: 13px;
}
.dispatch-detail-loading {
  padding: 28px 12px;
  color: var(--ec-muted);
  text-align: center;
}
.dispatch-detail-card :deep(.el-empty) {
  padding: 12px 0 4px;
}
.dispatch-completion-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  align-items: start;
  gap: 16px;
}
.dispatch-completion-card:first-child {
  grid-column: 1 / -1;
}
.dispatch-completion-records {
  display: grid;
  gap: 10px;
}
.dispatch-completion-record {
  display: block;
  min-width: 0;
  margin: 0;
  padding: 13px 14px;
  border: 1px solid var(--ec-border);
  border-radius: 9px;
  background: var(--ec-canvas);
  overflow-wrap: anywhere;
}
.dispatch-completion-record-heading {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 4px 12px;
  color: var(--ec-ink);
}
.dispatch-completion-record-heading span {
  color: var(--ec-muted);
  font-size: 12px;
}
.dispatch-completion-record p {
  margin: 8px 0 0;
  line-height: 1.6;
}
.dispatch-completion-document-body {
  white-space: pre-line;
}
.dispatch-completion-note {
  color: var(--ec-muted);
  font-size: 12px;
}
.dispatch-completion-quote {
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px solid var(--ec-border);
  font-size: 12px;
}
.dispatch-completion-quote p {
  margin-top: 5px;
}
.dispatch-completion-files {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 12px;
  margin-top: 9px;
}
.dispatch-completion-files a {
  color: var(--ec-brand-text);
  font-size: 12px;
  overflow-wrap: anywhere;
}
.dispatch-rework-record {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.dispatch-rework-controller {
  margin-top: 14px;
  padding-top: 14px;
  border-top: 1px solid var(--ec-border);
}
.dispatch-rework-controller :deep(.details > :not(form)) {
  display: none;
}
.dispatch-rework-controller :deep(.details > form) {
  display: grid;
  gap: 4px;
  margin: 0;
}
.dispatch-rework-controller :deep(.details > form .el-button) {
  justify-self: end;
}
.dispatch-overview {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  align-items: start;
  gap: 14px;
  padding: 4px 2px 12px;
}
.dispatch-overview-card {
  min-width: 0;
  padding: 18px;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  background: #fff;
  box-shadow: 0 2px 8px rgb(15 23 42 / 3%);
}
.dispatch-overview-card h3 {
  margin: 0 0 16px;
  color: var(--ec-ink);
  font-size: 15px;
}
.dispatch-overview-fields {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px 18px;
  margin: 0;
}
.dispatch-overview-fields > div {
  min-width: 0;
}
.dispatch-overview-fields dt {
  margin-bottom: 5px;
  color: var(--ec-muted);
  font-size: 12px;
}
.dispatch-overview-fields dd {
  min-width: 0;
  margin: 0;
  color: var(--ec-ink);
  overflow-wrap: anywhere;
  line-height: 1.6;
}
.dispatch-overview-fields .dispatch-overview-strong {
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.dispatch-overview-source {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 4px;
}
.dispatch-problem-summary {
  white-space: normal;
  overflow-wrap: anywhere;
}
.dispatch-readiness-tag {
  height: auto;
  margin-top: 7px;
  white-space: normal;
  line-height: 1.35;
}
.dispatch-branch-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
.dispatch-branch-card {
  min-width: 0;
  padding: 14px;
  border: 1px solid #dbe5ee;
  border-radius: 10px;
  background: #f8fafc;
}
.dispatch-branch-card h4 {
  margin: 0 0 12px;
  color: var(--ec-ink);
  font-size: 14px;
}
.dispatch-branch-fields {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px 14px;
  margin: 0;
}
.dispatch-branch-fields > div {
  min-width: 0;
}
.dispatch-branch-fields dt {
  margin-bottom: 4px;
  color: var(--ec-muted);
  font-size: 12px;
}
.dispatch-branch-fields dd {
  margin: 0;
  color: var(--ec-ink);
  overflow-wrap: anywhere;
  line-height: 1.5;
}
.dispatch-branch-wide {
  grid-column: 1 / -1;
}
.dispatch-overview-full,
.dispatch-overview-description {
  grid-column: 1 / -1;
}
.dispatch-overview-description p {
  margin: 0;
  line-height: 1.7;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.dispatch-overview-description .dispatch-photo-warning {
  margin-top: 12px;
  padding: 10px 12px;
  border-radius: 8px;
  color: #9a3412;
  background: #fff7ed;
}
.dispatch-schedule-notice,
.dispatch-overview-note {
  grid-column: 1 / -1;
  margin: 0;
}
.dispatch-overview-note {
  color: var(--ec-muted);
}
@media (max-width: 680px) {
  .direct-assignment-grid,
  .dispatch-overview,
  .dispatch-overview-fields,
  .dispatch-branch-grid,
  .dispatch-branch-fields,
  .dispatch-task-summary-grid,
  .dispatch-schedule-settings-grid,
  .dispatch-technician-filters,
  .dispatch-completion-grid {
    grid-template-columns: minmax(0, 1fr);
  }
  .dispatch-completion-card:first-child {
    grid-column: auto;
  }
  .direct-assignment-wide,
  .dispatch-task-summary-wide,
  .dispatch-overview-full,
  .dispatch-overview-description,
  .dispatch-schedule-notice,
  .dispatch-overview-note {
    grid-column: auto;
  }
  .dispatch-branch-wide {
    grid-column: auto;
  }
}
</style>
