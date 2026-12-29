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
const overviewContract = ref<ContractOverview>();
let overviewContractRequest = 0;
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
  editing.value = r.id;
  tech.value = r.technicianId;
  start.value = r.startAt.slice(0, 16);
  end.value = r.endAt.slice(0, 16);
  choice.value = key(r.orderId, r.stageId);
  editor.value?.$el.scrollIntoView({ block: "center" });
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
        inspect(first);
        pane.value = "schedule";
        creating.value = false;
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
// [F14~F15/门禁5] 带入原派工信息，主管确认新时段后另建记录。
function requeue(r: Task) {
  editing.value = undefined;
  if (r.orderType === "CM") {
    cm.value?.open(r);
    return;
  }
  pane.value = "schedule";
  choice.value = key(r.orderId, r.stageId);
  tech.value = r.technicianId;
  start.value = today() + "T" + (r.startAt || "").slice(11, 16);
  end.value = today() + "T" + (r.endAt || "").slice(11, 16);
  const form: HTMLFormElement | undefined = editor.value?.$el;
  form?.scrollIntoView({ block: "center" });
  form
    ?.querySelector<HTMLInputElement>('input[type="datetime-local"]')
    ?.focus();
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
      <el-table-column :label="t('来源', '來源', 'Source')" width="78"
        ><template #default="{ row }"
          ><el-tag>{{
            row.kind === "source"
              ? row.source.callId
                ? "CALL"
                : row.source.mrId
                  ? "MR"
                  : "—"
              : row.order.orderType === "CM"
              ? "CM"
              : row.order.planId
                ? t("保养", "保養", "PM")
                : row.order.callId
                  ? "CALL"
                  : row.order.mrId
                    ? "MR"
                    : row.order.orderType
          }}</el-tag></template
        ></el-table-column
      >
      <el-table-column
        show-overflow-tooltip
        :label="t('问题描述', '問題描述', 'Problem')"
        min-width="94"
        ><template #default="{ row }">{{
          row.kind === "source"
            ? row.call?.description || "—"
            : row.order.problem || "—"
        }}</template></el-table-column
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
      <el-table-column width="104" align="right" :label="t('操作')"
        ><template #default="{ row }"
          ><el-button
            link
            type="primary"
            :disabled="row.kind === 'source' && busy"
            @click.stop="
              row.kind === 'source'
                ? processSource(row as DispatchMainRow)
                : inspect(row.order)
            "
            >{{
              row.kind === "source"
                ? t("处理", "處理", "Process")
                : t("查看详情", "查看詳情")
            }}</el-button></template
        ></el-table-column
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
        ><JobSummary
          v-if="active"
          :id="active"
          section="materials"
          :simple="simple"
      /></el-tab-pane>
      <el-tab-pane
        name="schedule"
        :label="t('排期与派工', '排期與派工', 'Scheduling')"
      >
        <el-form
          v-if="
            editing ||
            (write &&
              !phases[0]?.planId &&
              phases[0]?.orderType !== 'CM' &&
              phases[0]?.status !== 'COMPLETED')
          "
          class="ec-card"
          ref="editor"
          @submit.prevent="refresh('schedule')"
        >
          <label
            >{{ t("工单与阶段", "工單與階段")
            }}<el-select
              :placeholder="t('选择工单', '選擇工單')"
              v-model="choice"
              :disabled="!!editing"
            >
              <el-option
                v-for="o in phases"
                :key="key(o.id, o.stageId)"
                :value="key(o.id, o.stageId)"
                :disabled="
                  o.orderType === 'CM' ||
                  o.status === 'COMPLETED' ||
                  o.stageStatus === 'DONE'
                "
                :label="
                  [
                    o.orderNo,
                    o.contractNo,
                    o.customerName,
                    o.problem,
                    o.stageName,
                    label(o.stageStatus || o.orderType, simple),
                  ].join(' · ')
                "
              /> </el-select
          ></label>
          <label
            >{{ t("师傅", "師傅")
            }}<el-input
              v-model="techQ"
              clearable
              :placeholder="
                t('师傅 / 技能', '師傅 / 技能', 'Technician / skill')
              "
            /><el-select
              clearable
              v-model="availability"
              :placeholder="t('状态', '狀態', 'Status')"
              ><el-option
                v-for="(n, k) in availabilityLabels"
                :value="k"
                :label="n" /></el-select
            ><el-table :data="options" max-height="255"
              ><el-table-column :label="t('师傅', '師傅', 'Name')"
                ><template #default="{ row }"
                  ><el-button link @click="technician = row as Tech">{{
                    row.displayName
                  }}</el-button></template
                ></el-table-column
              ><el-table-column
                prop="skills"
                :label="t('技能')"
              /><el-table-column
                prop="regionCode"
                :label="t('区域', '區域', 'Region')"
              /><el-table-column
                prop="todayCount"
                :label="t('今日负载', '今日負載', 'Today')"
              /><el-table-column :label="t('状态', '狀態', 'Status')"
                ><template #default="{ row }">{{
                  availabilityLabels[availabilityOf(row as Tech)]
                }}</template></el-table-column
              ><el-table-column :label="t('操作')"
                ><template #default="{ row }"
                  ><el-button
                    link
                    :disabled="availabilityOf(row as Tech) !== 'free'"
                    @click="tech = row.id"
                    >{{
                      tech === row.id ? "✓" : t("选中", "選中", "Select")
                    }}</el-button
                  ></template
                ></el-table-column
              ></el-table
            ></label
          >
          <label
            >{{ t("开始", "開始")
            }}<el-date-picker
              type="datetime"
              value-format="YYYY-MM-DDTHH:mm"
              required
              v-model="start"
          /></label>
          <label
            >{{ t("结束", "結束")
            }}<el-date-picker
              type="datetime"
              value-format="YYYY-MM-DDTHH:mm"
              required
              v-model="end"
          /></label>
          <el-button
            type="primary"
            native-type="submit"
            :disabled="
              busy ||
              !selected ||
              selected.stageStatus === 'DONE' ||
              !tech ||
              end <= start
            "
          >
            {{
              editing
                ? t("保存改派", "儲存改派", "Save changes")
                : t("确认派工", "確認派工")
            }}
          </el-button>
          <el-button v-if="editing" @click="editing = undefined">{{
            t("取消")
          }}</el-button></el-form
        >
        <el-button
          v-if="
            write &&
            phases[0]?.orderType === 'CM' &&
            phases[0].status === 'BLOCKED_REQUEUE' &&
            !visible.some((r) => r.status === 'BLOCKED_REQUEUE')
          "
          @click="
            cm?.open({
              orderId: phases[0].id,
              orderNo: phases[0].orderNo,
              problem: phases[0].problem,
            })
          "
          >{{ t("发起回排", "發起回排", "Reschedule") }}</el-button
        >
        <el-empty
          v-if="!visible.length"
          :description="t('暂无派工记录', '暫無派工記錄')"
        />
        <article class="ec-card" v-for="r in visible" :key="r.id">
          <div
            v-if="
              write && r.status === 'ASSIGNED' && r.orderStatus !== 'COMPLETED'
            "
          >
            <el-button @click="edit(r)">{{
              t("改派 / 改期", "改派 / 改期", "Reassign / reschedule")
            }}</el-button><el-button type="danger" plain @click="cancel(r)">{{
              t("取消派工", "取消派工", "Cancel assignment")
            }}</el-button>
          </div>
          <div>
            <strong
              >{{ (r.startAt || "").slice(0, 16).replace("T", " ") }} –
              {{ (r.endAt || "").slice(0, 16).replace("T", " ") }} ·
              {{ r.technicianName }}</strong
            >
            <div>
              <EntityLink
                module="dispatch"
                :id="r.orderId"
                :number="r.orderNo"
              />
              · {{ r.contractNo }} · {{ r.customerName }}
            </div>
            <div>
              <StatusTag v-if="r.priority === 'URGENT'" status="URGENT">{{
                t("紧急", "緊急")
              }}</StatusTag>
              {{ r.problem }}
              {{ r.stageName }}
              <StatusTag :status="r.stageStatus">{{
                label(r.stageStatus || r.orderType, simple)
              }}</StatusTag>
              ·
              <StatusTag :status="r.status">{{
                label(r.status, simple)
              }}</StatusTag>
              {{ r.blockedReason }}
            </div>
          </div>
          <el-button
            v-if="
              write &&
              !r.visitId &&
              r.status === 'BLOCKED_REQUEUE' &&
              phases[0]?.status === 'BLOCKED_REQUEUE'
            "
            @click="requeue(r)"
          >
            {{ t("发起回排", "發起回排") }}
          </el-button>
        </article>
      </el-tab-pane>
      <el-tab-pane
        name="summary"
        :label="t('完工单据与返修', '完工單據與返修', 'Documents & rework')"
        lazy
      >
        <CompletionDetails
          v-if="active && pane === 'summary'"
          :key="active"
          :order-id="active"
          :write="write"
          @refresh="refresh()"
        />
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
  flex-wrap: nowrap;
  align-items: center;
  overflow-x: auto;
  scrollbar-width: thin;
  gap: 6px;
}
.dispatch-filters {
  display: flex;
  align-items: center;
  flex: none;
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
  .dispatch-overview-fields {
    grid-template-columns: minmax(0, 1fr);
  }
  .direct-assignment-wide,
  .dispatch-overview-full,
  .dispatch-overview-description,
  .dispatch-schedule-notice,
  .dispatch-overview-note {
    grid-column: auto;
  }
}
</style>
