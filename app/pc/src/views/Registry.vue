<script setup lang="ts">
import { ref, computed, onMounted, watch, nextTick } from "vue";
import {
  ElButton,
  ElDrawer,
  ElTable,
  ElTableColumn,
  ElInput,
  ElSelect,
  ElOption,
  ElDialog,
  ElMessage,
  ElMessageBox,
  ElPagination,
  ElTag,
  ElTabs,
  ElTabPane,
  ElForm,
  ElFormItem,
  ElEmpty,
  ElAlert,
  ElSkeleton,
  ElSwitch,
} from "element-plus";
import { api, type Customer, type Contract } from "../../../shared/api";
import type { Order } from "../../../shared/field";
import { listCustomers, addContract, removeRecord, saveCustomer } from "../api";
import {
  route,
  openEntity,
  syncDrawer,
  onPageRefresh,
  type Related,
} from "../navigation";
import { t } from "../language";
import { regionLabel as regionName } from "../regionName";
import CsvExport from "../components/CsvExport.vue";
import ExcelImport from "../components/ExcelImport.vue";
import StatusTag from "../../../shared/StatusTag.vue";
import CustomerEditor from "../components/CustomerEditor.vue";
import DetailDrawerHeader, {
  drawerWidthOf,
  type DrawerSizeMode,
} from "../components/DetailDrawerHeader.vue";
import OperationLog, { type OperationLogRow } from "../components/OperationLog.vue";
const props = defineProps<{
  write: boolean;
  canImport: boolean;
  canWorkOrders: boolean;
}>();
const clients = ref<Customer[]>([]),
  contracts = ref<Contract[]>([]),
  regions = ref<string[]>([]),
  finance = ref<string[]>([]),
  registryLoadState = ref<"idle" | "loading" | "ready" | "error">("idle"),
  registryLoaded = ref(false),
  registryRefreshFailed = ref(false);
let registryRequestId = 0;
const areas = computed(() =>
  Array.from(
    new Set([
      ...regions.value,
      ...clients.value.map((x) => x.region).filter((x): x is string => !!x),
    ]),
  ),
);
const category = ref(""),
  detailTab = ref("info"),
  customerHistory = ref<OperationLogRow[]>([]),
  contractHistory = ref<OperationLogRow[]>([]),
  customerHistoryState = ref<"idle" | "loading" | "ready" | "error">("idle"),
  contractHistoryState = ref<"idle" | "loading" | "ready" | "error">("idle"),
  contactDialog = ref(false),
  contactEditing = ref(false),
  contactDraft = ref({
    name: "",
    phone: "",
    whatsapp: "",
    email: "",
    position: "",
    notes: "",
    default_contact: false,
  }),
  contactEditingId = ref<number>(),
  contactNameError = ref(false),
  contactNameInput = ref<{ focus: () => void }>();
const mode = ref("contracts"),
  query = ref(route().tab?.startsWith("search:") ? route().tab!.slice(7) : ""),
  kind = ref(""),
  zone = ref(""),
  page = ref(1),
  size = ref(10);
const panel = ref(false),
  editing = ref(false),
  creatingContract = ref(false),
  importing = ref(false),
  source = ref<Customer>(),
  contractCreateSource = ref<Customer>(),
  selected = ref<number>(),
  busy = ref(false);
type DetailDrawerSize = DrawerSizeMode;
const customerDrawerSize = ref<DetailDrawerSize>("default");
const contractDrawerSize = ref<DetailDrawerSize>("default");
function cycleDetailDrawerSize(target: "customer" | "contract") {
  const size = target === "customer" ? customerDrawerSize : contractDrawerSize;
  size.value =
    size.value === "default"
      ? "threeQuarter"
      : size.value === "threeQuarter"
        ? "full"
        : "default";
}
const c = computed(() => clients.value.find((x) => x.id === selected.value));
const linked = computed(() =>
  contracts.value.filter((x) => x.customer_id === selected.value),
);
type ContractRelated = Related & {
  createdAt?: string;
  contractNo: string;
  summary: string;
};
const contractDialog = ref(false),
  activeContract = ref<Contract>(),
  contractTab = ref("contract"),
  contractRelated = ref<ContractRelated[]>([]),
  contractOrders = ref<Order[]>([]),
  contractRelatedState = ref<"idle" | "loading" | "ready" | "error">("idle"),
  contractOrdersState = ref<
    "idle" | "loading" | "ready" | "error" | "restricted"
  >("idle");
let contractLoadId = 0;
type InlineContact = {
  name: string;
  phone?: string;
  whatsapp?: string;
  email?: string;
  position?: string;
  notes?: string;
};
type ContractDraft = {
  contract_no: string;
  eca_code: string;
  legacy_no: string;
  contact_id?: number;
  use_default_contact: boolean;
  new_contact?: InlineContact;
};
const blankContractDraft = (): ContractDraft => ({
  contract_no: "",
  eca_code: "",
  legacy_no: "",
  contact_id: -1,
  use_default_contact: true,
});
const contractEditorDialog = ref(false),
  contractEditorCustomerId = ref<number>(),
  contractEditorTarget = ref<Contract>(),
  contractEditorDraft = ref<ContractDraft>(blankContractDraft()),
  contractEditorNewContact = ref(false),
  contractEditorNumberError = ref(false),
  contractEditorNumberInput = ref<{ focus: () => void }>(),
  contractEditorContactError = ref(false),
  contractEditorNewContactNameInput = ref<{ focus: () => void }>();
let generatedEditorContractNo = "";
const contractEditorCustomer = computed(() =>
  clients.value.find((x) => x.id === contractEditorCustomerId.value),
);
const contractEditorContacts = computed(
  () => contractEditorCustomer.value?.contacts_json || [],
);
const contractSelectableContacts = computed(() =>
  contractEditorContacts.value.filter((contact) => contact.id),
);
const number = t.bind(null, "EC 合约编号", "EC 合約編號", "EC Contract No");
const typeName = (x?: string) => (x === "GOVERNMENT" ? t("政府") : t("私人"));
const date = (s?: string) => s?.slice(0, 16).replace("T", " ") || "—";
const ids = computed(() => new Map(clients.value.map((x) => [x.id, x])));
type ListRow = Customer & {
  clientId: number;
  contract_no?: string;
  typeName?: string;
  regionText?: string;
  categoryText?: string;
  statusText?: string;
  eca_code?: string;
  legacy_no?: string;
};
const filtered = computed<ListRow[]>(() => {
  const q = query.value.trim().toLowerCase();
  const match = (...values: (string | undefined)[]) =>
    values.some((x) => x?.toLowerCase().includes(q));
  const fits = (x?: Customer) =>
    !!x &&
    (!category.value || category.value === x.business_category) &&
    (!kind.value || kind.value === x.customer_type) &&
    (!zone.value || zone.value === x.region);
  const rows = contracts.value.filter(
    (x) =>
      fits(ids.value.get(x.customer_id)) &&
      match(
        x.name,
        x.contract_no,
        x.eca_code,
        x.legacy_no,
        x.contact,
        x.phone,
        ids.value.get(x.customer_id)?.name_en,
      ),
  );
  if (mode.value === "contracts")
    return rows.map((x) => {
      const customer = ids.value.get(x.customer_id);
      return {
        ...x,
        clientId: x.customer_id,
        enabled: customer?.enabled !== false,
        customer_type: customer?.customer_type,
        eca_code: customer?.customer_type === "GOVERNMENT" ? x.eca_code : "",
        typeName: typeName(customer?.customer_type),
        regionText: regionName(customer?.region || "—"),
        categoryText: customer?.business_category || "—",
        statusText: customer?.enabled
          ? t("启用", "啟用", "Enabled")
          : t("停用", "停用", "Disabled"),
      };
    });
  const hits = new Set(rows.map((x) => x.customer_id));
  return clients.value
    .filter(
      (x) =>
        fits(x) &&
        (hits.has(x.id) ||
          match(x.name, x.name_en, x.gov_contract_no, x.primary_contract_no)),
    )
    .map((x) => ({
      ...x,
      clientId: x.id,
      contract_no: x.primary_contract_no,
      typeName: typeName(x.customer_type),
      regionText: regionName(x.region || "—"),
      categoryText: x.business_category || "—",
      statusText: x.enabled
        ? t("启用", "啟用", "Enabled")
        : t("停用", "停用", "Disabled"),
    }));
});
const csvRows = computed(() =>
  filtered.value.map((row) => {
    const customer = ids.value.get(row.clientId);
    const enabled = customer?.enabled ?? row.enabled;
    return {
      ...row,
      typeName: typeName(customer?.customer_type ?? row.customer_type),
      regionText: regionName(customer?.region ?? row.region ?? "—"),
      categoryText: customer?.business_category ?? row.business_category ?? "—",
      statusText: enabled
        ? t("启用", "啟用", "Enabled")
        : t("停用", "停用", "Disabled"),
    };
  }),
);
watch([mode, query, kind, zone, category, size], () => (page.value = 1));
watch(
  filtered,
  (rows) =>
    (page.value = Math.min(
      page.value,
      Math.max(1, Math.ceil(rows.length / size.value)),
    )),
);
function reset() {
  category.value = query.value = kind.value = zone.value = "";
  page.value = 1;
}
function suggestedContractNoFor(customer?: Customer) {
  if (!customer) return "";
  const rawRegion = customer.contract_area_code?.replace(/\s/g, "").toUpperCase();
  const region = customer.region || "";
  const area = /^[1-9][區区]$/.test(region) ? region[0] : rawRegion;
  if (!area || !customer.business_category) return "";
  const categoryCode = customer.business_category === "M" ? "M" : "P";
  const year = new Intl.DateTimeFormat("en", {
    timeZone: "Asia/Hong_Kong",
    year: "2-digit",
  }).format(new Date());
  const prefixYear = `${area}${categoryCode}${year}`.toUpperCase();
  const last = contracts.value.reduce((max, row) => {
    const contractNo = row.contract_no.trim().toUpperCase();
    if (!contractNo.startsWith(prefixYear)) return max;
    const sequence = contractNo.slice(prefixYear.length);
    return /^\d{5}$/.test(sequence) ? Math.max(max, Number(sequence)) : max;
  }, 0);
  return `${prefixYear}${String(last + 1).padStart(5, "0")}`;
}
function syncEditorSuggestedContractNo() {
  const suggestion = suggestedContractNoFor(contractEditorCustomer.value);
  if (
    suggestion &&
    (!contractEditorDraft.value.contract_no ||
      contractEditorDraft.value.contract_no === generatedEditorContractNo)
  )
    contractEditorDraft.value.contract_no = suggestion;
  generatedEditorContractNo = suggestion;
}
watch([contractEditorCustomerId, contracts], syncEditorSuggestedContractNo);
watch(contractEditorCustomerId, (current, previous) => {
  if (current !== previous && !contractEditorTarget.value) {
    contractEditorDraft.value.contact_id = -1;
    contractEditorNewContact.value = false;
    contractEditorDraft.value.new_contact = undefined;
  }
  if (contractEditorCustomer.value?.customer_type !== "GOVERNMENT")
    contractEditorDraft.value.eca_code = "";
});
async function loadContracts() {
  const all: Contract[] = [];
  for (;;) {
    const chunk = await api<Contract[]>(
      "contracts/search?includeDisabled=true&q=" +
        (all.length ? "&before=" + all.at(-1)!.id : ""),
    );
    all.push(...chunk);
    if (chunk.length < 50) break;
  }
  return all;
}
async function reload() {
  const requestId = ++registryRequestId;
  if (!registryLoaded.value) registryLoadState.value = "loading";
  try {
    const [nextClients, nextContracts] = await Promise.all([
      listCustomers(),
      loadContracts(),
    ]);
    if (requestId !== registryRequestId) return;
    clients.value = nextClients;
    contracts.value = nextContracts;
    registryLoaded.value = true;
    registryLoadState.value = "ready";
    registryRefreshFailed.value = false;
  } catch (error) {
    if (requestId !== registryRequestId) return;
    if (registryLoaded.value) {
      registryLoadState.value = "ready";
      registryRefreshFailed.value = true;
    } else {
      registryLoadState.value = "error";
    }
    throw error;
  }
}
const failure = () =>
  ElMessage.error(t("操作失败，请核对资料", "操作失敗，請核對資料"));
const refreshFailure = () =>
  ElMessage.warning(
    t(
      "资料已保存，列表刷新失败请点击重试",
      "資料已保存，列表刷新失敗請點擊重試",
    ),
  );
async function retryRegistryLoad() {
  try {
    await reload();
  } catch {
    if (registryLoaded.value) refreshFailure();
    else failure();
  }
}
onMounted(async () => {
  try {
    await reload();
    if (route().id) inspect(route().id);
    regions.value = await api("customers/regions");
    if (props.write)
      finance.value = await api<string[]>("customers/finance-contacts").catch(
        () => [],
      );
  } catch {
    failure();
  }
});
syncDrawer("registry", panel, () => selected.value);
function inspect(id: number) {
  if (!ids.value.has(id)) return;
  detailTab.value = "info";
  customerDrawerSize.value = "default";
  selected.value = id;
  panel.value = true;
}
let customerHistoryRequest = 0;
async function loadCustomerHistory(id: number) {
  const request = ++customerHistoryRequest;
  customerHistoryState.value = "loading";
  try {
    const rows = await api<OperationLogRow[]>("customers/" + id + "/history");
    if (request === customerHistoryRequest && selected.value === id)
      customerHistory.value = rows;
    if (request === customerHistoryRequest) customerHistoryState.value = "ready";
  } catch {
    if (request === customerHistoryRequest) customerHistoryState.value = "error";
  }
}
let contractHistoryRequest = 0;
async function loadContractHistory(id: number) {
  const request = ++contractHistoryRequest;
  contractHistoryState.value = "loading";
  try {
    const rows = await api<OperationLogRow[]>("contracts/" + id + "/history");
    if (request === contractHistoryRequest && activeContract.value?.id === id)
      contractHistory.value = rows;
    if (request === contractHistoryRequest) contractHistoryState.value = "ready";
  } catch {
    if (request === contractHistoryRequest) contractHistoryState.value = "error";
  }
}
watch([panel, selected, detailTab], () => {
  if (panel.value && selected.value && detailTab.value === "history")
    void loadCustomerHistory(selected.value);
});
watch([contractDialog, activeContract, contractTab], () => {
  if (
    contractDialog.value &&
    activeContract.value &&
    contractTab.value === "history"
  )
    void loadContractHistory(activeContract.value.id);
});
function loadContractAssociations(row: Contract) {
  contractRelated.value = [];
  contractOrders.value = [];
  contractRelatedState.value = "loading";
  contractOrdersState.value = props.canWorkOrders ? "loading" : "restricted";
  const requestId = ++contractLoadId;
  void api<ContractRelated[]>("customers/" + row.customer_id + "/related")
    .then((items) => {
      if (requestId !== contractLoadId) return;
      contractRelated.value = items.filter(
        (item) => item.contractNo === row.contract_no,
      );
      contractRelatedState.value = "ready";
    })
    .catch(() => {
      if (requestId === contractLoadId) contractRelatedState.value = "error";
    });
  if (props.canWorkOrders)
    void api<Order[]>("work-orders")
      .then((items) => {
        if (requestId !== contractLoadId) return;
      contractOrders.value = Array.from(
        new Map(
          items
            .filter((item) => item.contractNo === row.contract_no)
            .map((item) => [item.id, item]),
        ).values(),
      );
        contractOrdersState.value = "ready";
      })
      .catch(() => {
        if (requestId === contractLoadId) contractOrdersState.value = "error";
      });
}
function showContract(id: number) {
  const row = contracts.value.find((x) => x.id === id);
  if (!row) return;
  contractDrawerSize.value = "default";
  activeContract.value = row;
  contractTab.value = "contract";
  contractDialog.value = true;
  loadContractAssociations(row);
}
onPageRefresh(async () => {
  await reload();
  const row = contracts.value.find((x) => x.id === activeContract.value?.id);
  if (contractDialog.value && row) {
    activeContract.value = row;
    loadContractAssociations(row);
  }
});
function edit(id?: number) {
  source.value = id ? ids.value.get(id) : undefined;
  if (id) {
    selected.value = id;
    detailTab.value = "info";
    panel.value = true;
  } else {
    selected.value = undefined;
    panel.value = false;
  }
  editing.value = true;
}
async function saved(id: number) {
  editing.value = false;
  ElMessage.success(t("已保存", "已儲存"));
  try {
    await reload();
    inspect(id);
  } catch {
    refreshFailure();
  }
}
async function imported() {
  importing.value = false;
  ElMessage.success(t("已保存", "已儲存"));
  try {
    await reload();
  } catch {
    refreshFailure();
  }
}
async function change(
  action: () => Promise<unknown>,
  afterWrite?: () => void,
): Promise<boolean> {
  if (busy.value) return false;
  busy.value = true;
  try {
    await action();
  } catch (e) {
    if ((e as { code?: string }).code === "DUPLICATE_CONTRACT_NO")
      ElMessage.error(
        t("合同编号重复", "合同編號重複", "Duplicate contract number"),
      );
    else if (e instanceof Error && e.message === "409")
      ElMessage.error(t("已有关联业务，不能删除", "已有關聯業務，不能刪除"));
    else failure();
    busy.value = false;
    return false;
  }
  afterWrite?.();
  ElMessage.success(t("已保存", "已儲存"));
  try {
    await reload();
    if (panel.value && selected.value && detailTab.value === "history")
      void loadCustomerHistory(selected.value);
    if (contractDialog.value && activeContract.value && contractTab.value === "history")
      void loadContractHistory(activeContract.value.id);
  } catch {
    refreshFailure();
  } finally {
    busy.value = false;
  }
  return true;
}
function openContractEditor(customerId?: number, row?: Contract) {
  contractEditorCustomerId.value = customerId;
  contractEditorTarget.value = row;
  contractEditorNewContact.value = false;
  contractEditorNumberError.value = false;
  contractEditorContactError.value = false;
  contractEditorDraft.value = {
    ...blankContractDraft(),
    contract_no: row?.contract_no || "",
    eca_code: row?.eca_code || "",
    legacy_no: row?.legacy_no || "",
    contact_id: row?.contact_id || -1,
    use_default_contact: !row?.contact_id,
  };
  generatedEditorContractNo = "";
  contractEditorDialog.value = true;
  syncEditorSuggestedContractNo();
}
function toggleContractEditorContactMode() {
  contractEditorNewContact.value = !contractEditorNewContact.value;
  if (contractEditorNewContact.value && !contractEditorDraft.value.new_contact)
    contractEditorDraft.value.new_contact = { name: "" };
  contractEditorContactError.value = false;
}
function openAddContract() {
  openCreateContractDialog(selected.value);
}
function openCreateContractDialog(customerId?: number) {
  contractCreateSource.value = customerId
    ? ids.value.get(customerId)
    : undefined;
  creatingContract.value = true;
}
function closeCreateContractDialog() {
  creatingContract.value = false;
  contractCreateSource.value = undefined;
}
async function createContractFromEditor(
  customer: Customer,
  draft: {
    contract_no: string;
    contact_id?: number;
    use_default_contact: boolean;
    new_contact?: {
      name: string;
      phone?: string;
      whatsapp?: string;
      email?: string;
      position?: string;
      notes?: string;
    };
  },
) {
  if (customer.id > 0) {
    const current = clients.value.find((row) => row.id === customer.id);
    const editableFields: (keyof Customer)[] = [
      "contact",
      "phone",
      "whatsapp",
      "email",
      "accounting_contact",
      "building_address",
      "address",
      "addresses_json",
      "contacts_json",
    ];
    const customerChanged = editableFields.some(
      (key) => JSON.stringify(customer[key] ?? null) !== JSON.stringify(current?.[key] ?? null),
    );
    if (busy.value) throw new Error("Unable to create contract");
    busy.value = true;
    try {
      if (customerChanged) await saveCustomer(customer);
      await addContract(customer.id, {
        contract_no: draft.contract_no,
        eca_code: customer.customer_type === "GOVERNMENT" ? customer.gov_prefix || "" : "",
        legacy_no: "",
        contact_id: draft.contact_id,
        use_default_contact: draft.use_default_contact,
        new_contact: draft.new_contact,
      });
    } catch (error) {
      if ((error as { code?: string }).code === "DUPLICATE_CONTRACT_NO")
        ElMessage.error(t("合同编号重复", "合同編號重複", "Duplicate contract number"));
      else failure();
      throw error;
    } finally {
      busy.value = false;
    }
    return customer.id;
  }

  const created = await api<{ id: number; contract_no: string }>(
    "customers",
    "POST",
    { ...customer, auto_contract: true },
  );
  return created.id;
}
async function contractCreated() {
  closeCreateContractDialog();
  ElMessage.success(t("合约已建立", "合約已建立", "Contract created"));
  try {
    await reload();
  } catch {
    refreshFailure();
  }
}
function closeContractEditor() {
  contractEditorDialog.value = false;
  contractEditorCustomerId.value = undefined;
  contractEditorTarget.value = undefined;
  contractEditorDraft.value = blankContractDraft();
  contractEditorNewContact.value = false;
  contractEditorNumberError.value = false;
  contractEditorContactError.value = false;
  generatedEditorContractNo = "";
}
async function submitContractEditor() {
  const customerId = contractEditorCustomerId.value;
  const draft = contractEditorDraft.value;
  if (!customerId) {
    ElMessage.warning(t("请先选择客户", "請先選擇客戶"));
    return;
  }
  if (!draft.contract_no.trim()) {
    contractEditorNumberError.value = true;
    ElMessage.warning(t("请填写合约编号", "請填寫合約編號"));
    await nextTick();
    contractEditorNumberInput.value?.focus();
    return;
  }
  contractEditorNumberError.value = false;
  if (contractEditorNewContact.value && !draft.new_contact?.name.trim()) {
    contractEditorContactError.value = true;
    ElMessage.warning(t("请填写联系人姓名", "請填寫聯絡人姓名"));
    await nextTick();
    contractEditorNewContactNameInput.value?.focus();
    return;
  }
  contractEditorContactError.value = false;
  const contact = {
    contact_id:
      contractEditorNewContact.value || !draft.contact_id || draft.contact_id < 0
        ? undefined
        : draft.contact_id,
    use_default_contact:
      !contractEditorNewContact.value &&
      (!draft.contact_id || draft.contact_id < 0),
    new_contact:
      contractEditorNewContact.value && draft.new_contact
        ? { ...draft.new_contact, name: draft.new_contact.name.trim() }
        : undefined,
  };
  const fields = {
    contract_no: draft.contract_no.trim(),
    eca_code:
      contractEditorCustomer.value?.customer_type === "GOVERNMENT"
        ? draft.eca_code
        : "",
    legacy_no: draft.legacy_no,
    ...contact,
  };
  const target = contractEditorTarget.value;
  const didSave = target
    ? await change(
        () => api("contracts/" + target.id, "PUT", fields),
        closeContractEditor,
      )
    : await change(() => addContract(customerId, fields), closeContractEditor);
  if (didSave) {
    if (target && contractDialog.value) {
      const refreshed = contracts.value.find((row) => row.id === target.id);
      if (refreshed) {
        activeContract.value = refreshed;
        loadContractAssociations(refreshed);
      }
    }
  }
}
function openContactEditor(row?: NonNullable<Customer["contacts_json"]>[number]) {
  contactEditing.value = !!row;
  contactEditingId.value = row?.id;
  contactDraft.value = {
    name: row?.name || "",
    phone: row?.phone || "",
    whatsapp: row?.whatsapp || "",
    email: row?.email || "",
    position: row?.position || "",
    notes: row?.notes || "",
    default_contact: !!(row?.default_contact || row?.primary),
  };
  contactNameError.value = false;
  contactDialog.value = true;
}
async function saveContact() {
  if (!selected.value) return;
  if (!contactDraft.value.name.trim()) {
    contactNameError.value = true;
    ElMessage.warning(t("请填写联系人姓名", "請填寫聯絡人姓名"));
    await nextTick();
    contactNameInput.value?.focus();
    return;
  }
  contactNameError.value = false;
  const path = "customers/" + selected.value + "/contacts";
  const id = contactEditingId.value;
  await change(
    () =>
      api(
        id ? path + "/" + id : path,
        id ? "PUT" : "POST",
        {
          ...contactDraft.value,
          default_contact: !!contactDraft.value.default_contact,
        },
      ),
    () => (contactDialog.value = false),
  );
}
async function removeContact(row: NonNullable<Customer["contacts_json"]>[number]) {
  if (!selected.value || !row.id) return;
  try {
    await ElMessageBox.confirm(
      t("确定删除", "確定刪除") + "?",
      t("确认删除", "確認刪除"),
      { type: "warning" },
    );
  } catch {
    return;
  }
  await change(() => api("customers/" + selected.value + "/contacts/" + row.id, "DELETE"));
}
async function remove(table: "customers" | "contracts", id: number): Promise<boolean> {
  try {
    await ElMessageBox.confirm(
      t("确定删除", "確定刪除") + "?",
      t("确认删除", "確認刪除"),
      { type: "warning" },
    );
  } catch {
    return false;
  }
  const removed = await change(async () => {
    await removeRecord({ table, id });
    if (table === "customers") panel.value = false;
  });
  return removed;
}
async function removeActiveContract() {
  const id = activeContract.value?.id;
  if (!id) return;
  if (await remove("contracts", id)) {
    contractDialog.value = false;
    activeContract.value = undefined;
  }
}
const info = computed(() => {
  const x = c.value;
  if (!x) return [];
  return [
    [number(), x.primary_contract_no],
    [t("客户类型", "客戶類型"), typeName(x.customer_type)],
    [t("类别", "類別", "Category"), x.business_category],
    [t("区域", "區域"), regionName(x.region || "")],
    [
      t("客户等级", "客戶等級", "Grade"),
      x.grade === "重要" ? t("重要", "重要", "Priority") : t(x.grade || ""),
    ],
    [
      t("客户状态", "客戶狀態", "Status"),
      x.enabled ? t("启用", "啟用") : t("停用"),
    ],
    [
      t("Peachtree 客户编号", "Peachtree 客戶編號", "Peachtree ID"),
      x.peachtree_id,
    ],
    [t("建立时间", "建立時間", "Created"), date(x.created_at)],
    [t("建立人", "建立人", "Created by"), x.created_by_name],
    ...(x.customer_type === "GOVERNMENT"
      ? [
          [
            t("政府工单前缀", "政府工單前綴", "Government prefix"),
            x.gov_prefix,
          ],
          [
            t("政府合约编号", "政府合約編號", "Government contract"),
            x.gov_contract_no,
          ],
          ["J Number", x.j_number],
        ]
      : []),
  ];
});
const states = computed<Record<string, string>>(() => ({
  CANCELLED: t("已取消", "已取消", "Cancelled"),
  PENDING_ROUTE: t("待分流"),
  CLOSED_ON_SPOT: t("即场关闭", "即場關閉"),
  ROUTED_QUOTE: t("已转报价", "已轉報價"),
  ROUTED_DISPATCH: t("已转派工", "已轉派工"),
  OPEN_POOL: t("待认领", "待認領"),
  IN_PROGRESS: t("跟进中", "跟進中"),
  CLIENT_ACCEPTED: t("客户已接受", "客戶已接受"),
  WON: t("已中单", "已中單"),
  LOST_CLOSED: t("已丢单", "已丟單"),
}));
const contractCalls = computed(() =>
  contractRelated.value.filter((x) => x.module === "calls"),
);
const contractQuotes = computed(() =>
  contractRelated.value.filter((x) => x.module === "quotes"),
);
const contractCustomer = computed(() =>
  activeContract.value
    ? ids.value.get(activeContract.value.customer_id)
    : undefined,
);
const contractFacts = computed(() => {
  const row = activeContract.value;
  const customer = contractCustomer.value;
  if (!row) return [];
  return [
    [number(), row.contract_no],
    [t("客户名称", "客戶名稱"), customer?.name || row.name],
    [t("客户类型", "客戶類型"), typeName(customer?.customer_type)],
    [t("区域", "區域"), regionName(customer?.region || "—")],
    [t("类别", "類別", "Category"), customer?.business_category || "—"],
    ...(customer?.customer_type === "GOVERNMENT"
      ? [[t("政府 ECA / ECB"), row.eca_code || "—"]]
      : []),
    [t("历史纸单编号", "歷史紙單編號"), row.legacy_no || "—"],
    [t("客户状态", "客戶狀態"), customer?.enabled ? t("启用", "啟用") : t("停用", "停用")],
    [t("合同联系人", "合約聯絡人", "Contract contact"), row.contact || customer?.contact || "—"],
    [t("电话", "電話"), row.phone || customer?.phone || "—"],
    ["WhatsApp", row.whatsapp || customer?.whatsapp || "—"],
    [t("电邮", "電郵", "Email"), row.email || customer?.email || "—"],
  ];
});
const addressNames = computed<Record<string, string>>(() => ({
  HK: t("港岛", "港島"),
  KLN: t("九龙", "九龍"),
  NT: t("新界"),
}));
</script>
<template>
  <section class="work-list">
    <el-dialog
      v-model="contractEditorDialog"
      class="ec-dialog-md contract-editor-dialog"
      append-to-body
      destroy-on-close
      width="min(720px,92vw)"
      :title="
        contractEditorTarget
          ? t('编辑合约', '編輯合約', 'Edit contract')
          : t('新增合约', '新增合約', 'Add contract')
      "
      :close-on-click-modal="!busy"
      :close-on-press-escape="!busy"
      :show-close="!busy"
    >
      <el-form
        id="contract-editor-form"
        class="contract-create-form"
        novalidate
        label-position="top"
        @submit.prevent="submitContractEditor"
      >
        <el-form-item
          v-if="!contractEditorTarget && (!selected || selected !== contractEditorCustomerId)"
          class="contract-customer-field"
          required
          :label="t('所属客户', '所屬客戶', 'Customer')"
        >
          <el-select
            v-model="contractEditorCustomerId"
            filterable
            :disabled="busy"
            :placeholder="t('选择客户', '選擇客戶', 'Select a customer')"
          >
            <el-option
              v-for="client in clients"
              :key="client.id"
              :value="client.id"
              :label="
                [client.name, client.region ? regionName(client.region) : '', client.business_category]
                  .filter(Boolean)
                  .join(' · ')
              "
            />
          </el-select>
        </el-form-item>
        <el-form-item
          required
          :error="contractEditorNumberError ? t('请填写合约编号', '請填寫合約編號') : ''"
          :label="number()"
        >
          <el-input
            ref="contractEditorNumberInput"
            v-model.trim="contractEditorDraft.contract_no"
            required
            maxlength="128"
            @input="contractEditorNumberError = !contractEditorDraft.contract_no.trim()"
            :disabled="busy || !contractEditorCustomerId"
          />
        </el-form-item>
        <el-form-item
          v-if="contractEditorCustomer?.customer_type === 'GOVERNMENT'"
          :label="t('政府 ECA / ECB')"
        >
          <el-input
            v-model="contractEditorDraft.eca_code"
            maxlength="128"
            :disabled="busy || !contractEditorCustomerId"
          />
        </el-form-item>
        <el-form-item :label="t('历史纸单编号', '歷史紙單編號')">
          <el-input
            v-model="contractEditorDraft.legacy_no"
            maxlength="128"
            :disabled="busy || !contractEditorCustomerId"
          />
        </el-form-item>
        <el-form-item
          class="contract-contact-field"
          :error="contractEditorContactError ? t('请填写联系人姓名', '請填寫聯絡人姓名') : ''"
          :label="t('合同联系人', '合約聯絡人', 'Contract contact')"
        >
          <el-select
            v-if="!contractEditorNewContact"
            v-model="contractEditorDraft.contact_id"
            filterable
            :disabled="busy || !contractEditorCustomerId"
          >
            <el-option
              :value="-1"
              :label="
                t('使用默认联系人', '使用預設聯絡人', 'Use default contact') +
                (contractEditorCustomer?.contact
                  ? ' · ' + contractEditorCustomer.contact
                  : '')
              "
            />
            <el-option
              v-for="contact in contractSelectableContacts"
              :key="contact.id"
              :value="contact.id || -2"
              :label="[contact.name, contact.phone].filter(Boolean).join(' · ')"
            />
          </el-select>
          <div v-else class="contract-inline-contact">
            <el-input
              ref="contractEditorNewContactNameInput"
              v-model.trim="contractEditorDraft.new_contact!.name"
              required
              maxlength="100"
              @input="contractEditorContactError = !contractEditorDraft.new_contact?.name.trim()"
              :placeholder="t('姓名')"
            />
            <el-input
              v-model="contractEditorDraft.new_contact!.phone"
              maxlength="40"
              :placeholder="t('电话', '電話')"
            />
            <el-input
              v-model="contractEditorDraft.new_contact!.whatsapp"
              maxlength="40"
              placeholder="WhatsApp"
            />
            <el-input
              v-model="contractEditorDraft.new_contact!.email"
              type="email"
              maxlength="160"
              placeholder="Email"
            />
            <el-input
              v-model="contractEditorDraft.new_contact!.position"
              maxlength="100"
              :placeholder="t('职位', '職位')"
            />
            <el-input
              v-model="contractEditorDraft.new_contact!.notes"
              maxlength="500"
              :placeholder="t('备注', '備註')"
            />
          </div>
          <el-button
            link
            type="primary"
            :disabled="busy || !contractEditorCustomerId"
            @click="toggleContractEditorContactMode"
          >
            {{
              contractEditorNewContact
                ? t('选择已有联系人', '選擇現有聯絡人', 'Choose saved contact')
                : '+ ' + t('新增联系人', '新增聯絡人', 'New contact')
            }}
          </el-button>
        </el-form-item>
      </el-form>
      <template #footer>
        <div class="contract-create-actions">
          <el-button
            type="primary"
            native-type="submit"
            form="contract-editor-form"
            :loading="busy"
            :disabled="!contractEditorCustomerId"
          >{{
            contractEditorTarget
              ? t("保存", "儲存", "Save")
              : t("建立合约", "建立合約", "Create contract")
          }}</el-button>
        </div>
      </template>
    </el-dialog>
    <el-dialog
      v-model="importing"
      destroy-on-close
      width="min(1140px,95vw)"
      :title="t('客户导入', '客戶匯入', 'Customer import')"
      ><ExcelImport customer-only @saved="imported"
    /></el-dialog>
    <div class="work-tabs-toolbar">
      <el-tabs v-model="mode"
        ><el-tab-pane
          name="contracts"
          :label="t('合约列表', '合約列表', 'Contracts')" /><el-tab-pane
          name="clients"
          :label="t('客户列表', '客戶列表', 'Clients')"
      /></el-tabs>
      <div class="work-actions">
        <el-button v-if="write && canImport && mode === 'clients'" @click="importing = true">{{
          t("导入客户", "匯入客戶", "Import customers")
        }}</el-button>
        <CsvExport
          :name="t('客户', '客戶')"
          :rows="csvRows"
          :columns="
            mode === 'clients'
              ? 'EC=contract_no 客戶=name English=name_en 類型=typeName 區域=regionText 聯絡人=contact 電話=phone 類別=categoryText 等級=grade 狀態=statusText Peachtree=peachtree_id 會計部聯絡人=accounting_contact 政府前綴=gov_prefix 政府號=gov_contract_no JNumber=j_number'
              : 'EC=contract_no 客戶=name 類別=categoryText 區域=regionText 客戶類型=typeName 狀態=statusText 政府號=eca_code 紙單=legacy_no'
          "
        />
        <el-button
          v-if="write && mode === 'contracts'"
          type="primary"
          @click="openCreateContractDialog()"
          >+ {{ t("新增合约", "新增合約", "Add contract") }}</el-button
        >
        <el-button
          v-else-if="write && mode === 'clients'"
          type="primary"
          @click="edit()"
          >+ {{ t("新增客户", "新增客戶", "Add client") }}</el-button
        >
      </div>
    </div>
    <div class="work-tools">
      <el-input
        v-model="query"
        clearable
        :placeholder="
          t('客户名称/合约号', '客戶名稱/合約號', 'Client / contract no.')
        "
      />
      <el-select
        v-model="kind"
        clearable
        :placeholder="t('客户类型', '客戶類型')"
        ><el-option value="" :label="t('全部')" /><el-option
          v-for="k in ['GOVERNMENT', 'PRIVATE']"
          :value="k"
          :label="typeName(k)"
      /></el-select>
      <el-select v-model="zone" clearable :placeholder="t('区域', '區域')"
        ><el-option v-for="x in areas" :value="x" :label="regionName(x)"
      /></el-select>
      <el-select
        style="width: 112px"
        clearable
        v-model="category"
        :placeholder="t('类别', '類別', 'Category')"
        ><el-option v-for="x in ['M', 'P', 'M+P']" :value="x" :label="x"
      /></el-select>
      <el-button @click="reset">{{ t("重置") }}</el-button>
    </div>
    <el-skeleton
      v-if="!registryLoaded && registryLoadState !== 'error'"
      :rows="6"
      animated
    />
    <el-alert
      v-else-if="!registryLoaded && registryLoadState === 'error'"
      type="error"
      :closable="false"
      show-icon
      :title="t('客户资料加载失败', '客戶資料載入失敗', 'Customer data failed to load')"
    >
      <el-button size="small" @click="retryRegistryLoad">{{ t("重试", "重試", "Retry") }}</el-button>
    </el-alert>
    <template v-else>
      <el-alert
        v-if="registryRefreshFailed"
        type="warning"
        :closable="false"
        show-icon
        :title="t('列表刷新失败，当前显示的是上次成功加载的资料', '列表刷新失敗，現正顯示上次成功載入的資料', 'Refresh failed; showing the last loaded data')"
      >
        <el-button size="small" @click="retryRegistryLoad">{{ t("重试", "重試", "Retry") }}</el-button>
      </el-alert>
      <el-empty
        v-if="!filtered.length"
        :description="t('没有符合条件的记录', '沒有符合條件的記錄', 'No matching records')"
      />
      <template v-else>
    <el-table
      :data="filtered.slice((page - 1) * size, page * size)"
      @row-click="(row) => inspect(row.clientId)"
    >
      <el-table-column
        :label="t('状态', '狀態')"
        width="96"
        min-width="105"
      >
        <template #default="{ row }">
          <el-tag :type="row.enabled !== false ? 'success' : 'info'">{{ row.enabled !== false ? t("启用", "啟用") : t("停用") }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column :label="number()" min-width="170" align="left"
        ><template #default="{ row }"
          ><el-button class="contract-number-link" link type="primary" @click.stop="inspect(row.clientId)">{{
            row.contract_no || "—"
          }}</el-button></template
        ></el-table-column
      >
      <el-table-column :label="t('客户名称', '客戶名稱')" min-width="200"
        ><template #default="{ row }"
          ><b>{{ row.name }}</b
          ><small>{{ ids.get(row.clientId)?.name_en }}</small></template
        ></el-table-column
      >
      <template v-if="mode === 'clients'">
        <el-table-column
          :label="t('客户类型', '客戶類型')"
          prop="typeName"
          width="100"
        min-width="120" />
        <el-table-column
          :label="t('类别', '類別', 'Category')"
          prop="business_category"
          width="85"
        min-width="110" />
        <el-table-column :label="t('区域', '區域')" min-width="110"
          ><template #default="{ row }">{{
            regionName(row.region || "—")
          }}</template></el-table-column
        >
        <el-table-column
          :label="t('联系人', '聯絡人')"
          prop="contact"
          min-width="120"
        />
        <el-table-column
          :label="t('电话', '電話')"
          prop="phone"
          min-width="138"
        />
      </template
      >
      <template v-else
        ><el-table-column
          :label="t('类别', '類別', 'Category')"
          prop="categoryText"
          width="85"
        min-width="110" /><el-table-column
          :label="t('区域', '區域')"
          prop="regionText"
          min-width="110"
        /><el-table-column
          :label="t('客户类型', '客戶類型')"
          prop="typeName"
          width="100"
        min-width="120" /><el-table-column
          :label="t('政府号', '政府號')"
          min-width="170" ><template #default="{ row }">{{ row.customer_type === 'GOVERNMENT' ? row.eca_code || '—' : '—' }}</template></el-table-column
        /><el-table-column
          :label="t('合同联系人', '合約聯絡人')"
          prop="contact"
          min-width="130"
        /><el-table-column
          :label="t('电话', '電話')"
          prop="phone"
          min-width="130"
      /></template>
      <el-table-column
        :label="t('操作')"
        width="110"
        align="right"
        fixed="right"
        min-width="110"
      ><template #default="{ row }"
          ><div class="ec-table-actions">
            <el-button
              v-if="mode === 'contracts'"
              link
              type="primary"
              @click.stop="showContract(row.id)"
              >{{ t("详情", "詳情", "Details") }}</el-button>
            <el-button
              v-else
              link
              :type="write ? undefined : 'primary'"
              :class="{ 'ec-act-muted': write }"
              @click.stop="inspect(row.clientId)"
              >{{ t("详情", "詳情", "Details") }}</el-button>
          </div></template
        ></el-table-column
      >
    </el-table>
    <div class="pager">
      <span
        >{{ t("共", "共", "Total") }} {{ filtered.length }}
        {{ t("条记录", "條記錄", "records") }}</span
      ><el-pagination
        v-model:current-page="page"
        v-model:page-size="size"
        :total="filtered.length"
        :page-sizes="[10, 20, 50]"
        layout="sizes,prev,pager,next"
      />
    </div>
      </template>
    </template>
  </section>
  <el-drawer
    v-model="panel"
    :size="drawerWidthOf(customerDrawerSize, 'min(860px, 92vw)')"
    :close-on-click-modal="false"
  >
    <template #header>
      <DetailDrawerHeader
        :title="c?.name || ''"
        :subtitle="c ? [c.name_en, c.primary_contract_no].filter(Boolean).join(' · ') : ''"
        :status="c ? (c.enabled === false ? t('停用', '停用', 'Disabled') : t('启用', '啟用', 'Enabled')) : ''"
        :size-mode="customerDrawerSize"
        @cycle-size="cycleDetailDrawerSize('customer')"
      />
    </template>
    <el-tabs v-if="c && !editing" v-model="detailTab"
      ><el-tab-pane name="info" :label="t('客户信息', '客戶資訊')"
        ><div class="detail">
          <section>
            <h3>{{ t("客户信息", "客戶資訊") }}</h3>
            <div class="facts">
              <div v-for="[k, val] in info">
                <small>{{ k }}</small>{{ val || "—" }}
              </div>
            </div>
          </section>
          <section>
            <h3>
              {{ t("联系人与地址", "聯絡人與地址", "Contacts & addresses") }}
            </h3>
            <div class="facts">
              <div
                v-for="[k, val] in [
                  [t('主联系人', '主聯絡人', 'Main contact'), c.contact],
                  [t('电话', '電話'), c.phone],
                  ['WhatsApp', c.whatsapp],
                  [t('电邮', '電郵', 'Email'), c.email],
                  [
                    t('会计部联系人', '會計部聯絡人', 'Accounting contact'),
                    c.accounting_contact,
                  ],
                  [
                    t('楼宇地址', '樓宇地址', 'Building address'),
                    c.building_address || c.address,
                  ],
                ]"
              >
                <small>{{ k }}</small>{{ val || "—" }}
              </div>
            </div>
            <div class="facts address" v-for="a in c.addresses_json">
              <div v-if="a.defaultTl">
                <small>{{
                  t("默认主管", "預設主管", "Default supervisor")
                }}</small>{{ a.defaultTl }}
              </div>
              <div>
                <small>{{ t("中文地址") }}</small>{{
                  addressNames[a.region] || a.region
                }}
                {{ a.address }}
              </div>
              <div>
                <small>{{ t("英文地址") }}</small>{{ a.addressEn || "—" }}
              </div>
              <div>
                <el-tag v-if="a.noPhoto" type="danger">{{
                  t("不可拍照")
                }}</el-tag><small v-else>{{ t("不可拍照") }}</small
                >{{
                  a.noPhoto
                    ? t("是", "是", "Yes") + " · " + a.reason
                    : t("否", "否", "No")
                }}
              </div>
            </div>
          </section>
        </div></el-tab-pane
      >
      <el-tab-pane
        name="contacts"
        :label="t('联系人', '聯絡人') + ' (' + (c.contacts_json?.length || 0) + ')'"
      >
        <div class="contracts-toolbar">
          <el-button v-if="write" type="primary" @click="openContactEditor()">
            + {{ t("新增联系人", "新增聯絡人", "Add contact") }}
          </el-button>
        </div>
        <el-table :data="c.contacts_json || []">
          <el-table-column :label="t('姓名')" prop="name" min-width="130" />
          <el-table-column :label="t('电话', '電話')" prop="phone" min-width="130" />
          <el-table-column label="WhatsApp" prop="whatsapp" min-width="130" />
          <el-table-column :label="t('电邮', '電郵', 'Email')" prop="email" min-width="160" />
          <el-table-column :label="t('职位', '職位')" prop="position" min-width="120" />
          <el-table-column :label="t('备注', '備註')" prop="notes" min-width="150" show-overflow-tooltip />
          <el-table-column :label="t('默认联系人', '預設聯絡人')" width="115" min-width="120">
            <template #default="{ row }">
              <el-tag v-if="row.default_contact || row.primary" type="success">{{ t("默认", "預設", "Default") }}</el-tag>
              <span v-else>—</span>
            </template>
          </el-table-column>
          <el-table-column v-if="write" :label="t('操作')" width="130" align="right" fixed="right" min-width="130">
            <template #default="{ row }">
              <div class="ec-table-actions">
                <el-button link type="primary" @click="openContactEditor(row)">{{ t("编辑", "編輯") }}</el-button>
                <el-button link type="danger" @click="removeContact(row)">{{ t("删除", "刪除") }}</el-button>
              </div>
            </template>
          </el-table-column>
        </el-table>
        <el-empty v-if="!c.contacts_json?.length" :description="t('暂无联系人', '暫無聯絡人', 'No contacts')" />
      </el-tab-pane>
      <el-tab-pane
        name="contracts"
        :label="t('名下合同') + ' (' + linked.length + ')'"
      >
        <div class="contracts-toolbar">
          <el-button v-if="write" type="primary" @click="openAddContract">
            + {{ t("新增合同", "新增合約", "Add contract") }}
          </el-button>
        </div>
        <el-table :data="linked">
          <el-table-column :label="number()" prop="contract_no" min-width="170" />
          <el-table-column v-if="c.customer_type === 'GOVERNMENT'" :label="t('政府号', '政府號')" prop="eca_code" min-width="170" />
          <el-table-column :label="t('历史纸单号', '歷史紙單號')" prop="legacy_no" min-width="170" />
          <el-table-column :label="t('合同联系人', '合約聯絡人')" prop="contact" min-width="140" />
          <el-table-column :label="t('电话', '電話')" prop="phone" min-width="140" />
          <el-table-column :label="t('操作')" width="110" align="right"
            fixed="right" min-width="110"><template #default="{ row }">
              <div class="ec-table-actions">
                <el-button link type="primary" @click="showContract(row.id)">{{ t("详情", "詳情", "Details") }}</el-button>
              </div>
            </template
            ></el-table-column
          ></el-table
        >
      </el-tab-pane>
      <el-tab-pane
        name="history"
        :label="t('操作日志', '操作日誌', 'Operation log')"
      >
        <el-skeleton v-if="customerHistoryState === 'idle' || customerHistoryState === 'loading'" :rows="3" animated />
        <el-alert
          v-else-if="customerHistoryState === 'error'"
          type="error"
          :closable="false"
          :title="t('操作记录暂时无法加载', '操作記錄暫時無法載入', 'Operation history is unavailable')"
        />
        <OperationLog v-else :rows="customerHistory" />
      </el-tab-pane>
    </el-tabs>
    <CustomerEditor
      v-else-if="c && editing"
      inline
      :source="source"
      :areas="regions"
      :finance="finance"
      @close="editing = false"
      @saved="saved"
    />
    <template v-if="write && detailTab === 'info' && !editing" #footer
      ><div class="line">
        <el-button
          plain
          type="danger"
          @click="remove('customers', selected!)"
          >{{ t("删除", "刪除") }}</el-button><span
          ><el-button type="primary" @click="edit(selected)">{{
            t("编辑", "編輯")
          }}</el-button></span
        >
      </div></template
    >
  </el-drawer>
  <el-dialog
    v-model="contactDialog"
    class="ec-dialog-sm"
    append-to-body
    width="min(620px,92vw)"
    :title="contactEditing ? t('编辑联系人', '編輯聯絡人') : t('新增联系人', '新增聯絡人')"
    :close-on-click-modal="!busy"
    :show-close="!busy"
  >
    <el-form
      id="customer-contact-form"
      class="contact-editor-form"
      novalidate
      label-position="top"
      @submit.prevent="saveContact"
    >
      <el-form-item
        required
        :error="contactNameError ? t('请填写联系人姓名', '請填寫聯絡人姓名') : ''"
        :label="t('姓名')"
      >
        <el-input
          ref="contactNameInput"
          v-model.trim="contactDraft.name"
          required
          maxlength="100"
          @input="contactNameError = !contactDraft.name.trim()"
        />
      </el-form-item>
      <el-form-item :label="t('电话', '電話')">
        <el-input v-model="contactDraft.phone" maxlength="40" />
      </el-form-item>
      <el-form-item label="WhatsApp">
        <el-input v-model="contactDraft.whatsapp" maxlength="40" />
      </el-form-item>
      <el-form-item :label="t('电邮', '電郵', 'Email')">
        <el-input v-model="contactDraft.email" type="email" maxlength="160" />
      </el-form-item>
      <el-form-item :label="t('职位', '職位')">
        <el-input v-model="contactDraft.position" maxlength="100" />
      </el-form-item>
      <el-form-item :label="t('备注', '備註')">
        <el-input v-model="contactDraft.notes" maxlength="500" />
      </el-form-item>
      <el-form-item class="contact-default-field" :label="t('默认联系人', '預設聯絡人')">
        <el-switch v-model="contactDraft.default_contact" />
      </el-form-item>
    </el-form>
    <template #footer>
      <div class="contract-create-actions">
        <el-button type="primary" native-type="submit" form="customer-contact-form" :loading="busy">{{ t("保存", "儲存", "Save") }}</el-button>
      </div>
    </template>
  </el-dialog>
  <el-drawer
    v-model="contractDialog"
    class="contract-detail-drawer"
    append-to-body
    destroy-on-close
    :size="drawerWidthOf(contractDrawerSize, 'min(900px, 92vw)')"
    :close-on-click-modal="false"
  >
    <template #header>
      <DetailDrawerHeader
        :title="activeContract ? t('合同详情', '合同詳情', 'Contract details') + ' · ' + activeContract.contract_no : t('合同详情', '合同詳情', 'Contract details')"
        :subtitle="activeContract ? contractCustomer?.name || activeContract.name : ''"
        :status="activeContract ? (activeContract.enabled === false ? t('已停用', '已停用', 'Disabled') : t('有效', '有效', 'Active')) : ''"
        :size-mode="contractDrawerSize"
        @cycle-size="cycleDetailDrawerSize('contract')"
      />
    </template>
    <el-tabs v-if="activeContract" v-model="contractTab">
      <el-tab-pane name="contract" :label="t('合同资料', '合同資料', 'Contract')">
        <div class="detail">
          <section>
            <h3>{{ t("合同资料", "合同資料", "Contract") }}</h3>
            <div class="facts">
              <div v-for="[key, value] in contractFacts" :key="key">
                <small>{{ key }}</small>{{ value || "—" }}
              </div>
            </div>
          </section>
          <section v-if="contractCustomer">
            <h3>{{ t("客户地址", "客戶地址", "Customer address") }}</h3>
            <div class="facts">
              <div>
                <small>{{ t("楼宇地址", "樓宇地址") }}</small
                >{{ contractCustomer.building_address || contractCustomer.address || "—" }}
              </div>
              <div>
                <small>Email</small>{{ contractCustomer.email || "—" }}
              </div>
              <div>
                <small>WhatsApp</small>{{ contractCustomer.whatsapp || "—" }}
              </div>
            </div>
          </section>
        </div>
      </el-tab-pane>
      <el-tab-pane
        name="calls"
        :label="t('关联 CALL', '關聯 CALL', 'Calls') + ' (' + contractCalls.length + ')'"
      >
        <el-table v-if="contractCalls.length" :data="contractCalls">
          <el-table-column
            prop="number"
            :label="t('CALL 编号', 'CALL 編號', 'CALL no.')"
            min-width="170"
          />
          <el-table-column
            prop="summary"
            :label="t('问题摘要', '問題摘要', 'Summary')"
            min-width="240"
            show-overflow-tooltip
          />
          <el-table-column :label="t('建立时间', '建立時間', 'Created')" width="160" min-width="160">
            <template #default="{ row }">{{ date(row.createdAt) }}</template>
          </el-table-column>
          <el-table-column :label="t('状态', '狀態', 'Status')" width="130" min-width="130">
            <template #default="{ row }">
              <StatusTag :status="row.status">{{ states[row.status] || row.status }}</StatusTag>
            </template>
          </el-table-column>
          <el-table-column :label="t('操作')" width="110" fixed="right" min-width="110">
            <template #default="{ row }">
              <div class="ec-table-actions">
                <el-button link type="primary" @click="openEntity(row.module, row.id)">{{ t("详情", "詳情", "Details") }}</el-button>
              </div>
            </template>
          </el-table-column>
        </el-table>
        <el-empty
          v-else
          :description="
            contractRelatedState === 'loading'
              ? t('加载中…', '載入中…')
              : contractRelatedState === 'error'
                ? t('关联资料暂时无法加载', '關聯資料暫時無法載入')
                : t('暂无关联 CALL', '暫無關聯 CALL')
          "
        />
      </el-tab-pane>
      <el-tab-pane
        name="quotes"
        :label="t('关联报价', '關聯報價', 'Quotes') + ' (' + contractQuotes.length + ')'"
      >
        <el-table v-if="contractQuotes.length" :data="contractQuotes">
          <el-table-column
            prop="number"
            :label="t('报价编号', '報價編號', 'Quote no.')"
            min-width="170"
          />
          <el-table-column
            prop="summary"
            :label="t('类别', '類別', 'Category')"
            min-width="180"
          />
          <el-table-column :label="t('建立时间', '建立時間', 'Created')" width="160" min-width="160">
            <template #default="{ row }">{{ date(row.createdAt) }}</template>
          </el-table-column>
          <el-table-column :label="t('状态', '狀態', 'Status')" width="130" min-width="130">
            <template #default="{ row }">
              <StatusTag :status="row.status">{{ states[row.status] || row.status }}</StatusTag>
            </template>
          </el-table-column>
          <el-table-column :label="t('操作')" width="110" fixed="right" min-width="110">
            <template #default="{ row }">
              <div class="ec-table-actions">
                <el-button link type="primary" @click="openEntity(row.module, row.id)">{{ t("详情", "詳情", "Details") }}</el-button>
              </div>
            </template>
          </el-table-column>
        </el-table>
        <el-empty
          v-else
          :description="
            contractRelatedState === 'loading'
              ? t('加载中…', '載入中…')
              : contractRelatedState === 'error'
                ? t('关联资料暂时无法加载', '關聯資料暫時無法載入')
                : t('暂无关联报价', '暫無關聯報價')
          "
        />
      </el-tab-pane>
      <el-tab-pane
        name="orders"
        :label="t('关联工单', '關聯工單', 'Work orders') + ' (' + contractOrders.length + ')'"
      >
        <el-table v-if="contractOrders.length" :data="contractOrders">
          <el-table-column
            prop="orderNo"
            :label="t('工单号', '工單號', 'Order no.')"
            min-width="170"
          />
          <el-table-column prop="orderType" :label="t('类型', '類型', 'Type')" width="130" min-width="130"/>
          <el-table-column
            prop="problem"
            :label="t('问题摘要', '問題摘要', 'Summary')"
            min-width="240"
            show-overflow-tooltip
          />
          <el-table-column :label="t('状态', '狀態', 'Status')" width="130" min-width="130">
            <template #default="{ row }">
              <StatusTag :status="row.status">{{ states[row.status] || row.status }}</StatusTag>
            </template>
          </el-table-column>
          <el-table-column
            prop="operatorName"
            :label="t('建立人', '建立人', 'Created by')"
            min-width="130"
          />
          <el-table-column :label="t('操作')" width="110" fixed="right" min-width="110">
            <template #default="{ row }">
              <div class="ec-table-actions">
                <el-button link type="primary" @click="openEntity('dispatch', row.id)">{{ t("详情", "詳情", "Details") }}</el-button>
              </div>
            </template>
          </el-table-column>
        </el-table>
        <el-empty
          v-else
          :description="
            contractOrdersState === 'loading'
              ? t('加载中…', '載入中…')
              : contractOrdersState === 'restricted'
                ? t('此账号没有工单查看权限', '此帳號沒有工單檢視權限')
                : contractOrdersState === 'error'
                  ? t('工单资料暂时无法加载', '工單資料暫時無法載入')
                  : t('暂无关联工单', '暫無關聯工單')
          "
        />
      </el-tab-pane>
      <el-tab-pane
        name="history"
        :label="t('操作日志', '操作日誌', 'Operation log')"
      >
        <el-skeleton v-if="contractHistoryState === 'idle' || contractHistoryState === 'loading'" :rows="3" animated />
        <el-alert
          v-else-if="contractHistoryState === 'error'"
          type="error"
          :closable="false"
          :title="t('操作记录暂时无法加载', '操作記錄暫時無法載入', 'Operation history is unavailable')"
        />
        <OperationLog v-else :rows="contractHistory" />
      </el-tab-pane>
    </el-tabs>
    <template v-if="write" #footer>
      <div class="line contract-detail-actions">
        <el-button plain type="danger" :disabled="busy" @click="removeActiveContract">{{ t('删除', '刪除', 'Delete') }}</el-button>
        <span class="contract-detail-actions__end">
          <el-button
            v-if="activeContract"
            type="primary"
            @click="openContractEditor(activeContract.customer_id, activeContract)"
          >{{ t('编辑', '編輯', 'Edit') }}</el-button>
        </span>
      </div>
    </template>
  </el-drawer>
  <CustomerEditor
    v-if="creatingContract"
    :source="contractCreateSource"
    contract-mode
    :contracts="contracts"
    :areas="areas"
    :finance="finance"
    :create-contract="createContractFromEditor"
    @close="closeCreateContractDialog"
    @saved="contractCreated"
  />
  <CustomerEditor
    v-if="editing && !panel"
    :source="source"
    :areas="regions"
    :finance="finance"
    @close="editing = false"
    @saved="saved"
  />
</template>
<style scoped>
:global(.contract-editor-dialog.el-dialog) {
  display: flex;
  flex-direction: column;
  height: min(680px, 82vh);
}
:global(.contract-editor-dialog .el-dialog__header),
:global(.contract-editor-dialog .el-dialog__footer) {
  flex: none;
}
:global(.contract-editor-dialog .el-dialog__body) {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
}
:global(.contract-detail-drawer.el-drawer) {
  display: flex;
  flex-direction: column;
  height: 100vh;
}
:global(.contract-detail-drawer .el-drawer__body) {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
}
small {
  display: block;
  color: var(--ec-muted);
  font-size: 12px;
  line-height: 1.7;
}
.pager,
.person,
.line,
h3 {
  display: flex;
  align-items: center;
  gap: 10px;
}
.pager,
.line,
h3 {
  justify-content: space-between;
}
.contracts-toolbar {
  display: flex;
  justify-content: flex-end;
  margin-bottom: 10px;
}
.contract-create-form {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
.contract-create-form :deep(.el-form-item) {
  min-width: 0;
  margin-bottom: 0;
}
.contract-create-form :deep(.el-form-item__label) {
  white-space: nowrap;
}
.contract-contact-field {
  grid-column: 1 / -1;
}
.contract-inline-contact {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}
.contact-editor-form {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
.contact-editor-form :deep(.el-form-item) {
  min-width: 0;
  margin-bottom: 0;
}
.contact-default-field {
  grid-column: 1 / -1;
}
.contract-customer-field,
.contract-create-actions {
  grid-column: 1 / -1;
}
.contract-create-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
@media (max-width: 760px) {
  .contract-create-form,
  .contact-editor-form,
  .contract-inline-contact {
    grid-template-columns: minmax(0, 1fr);
  }
  .contract-customer-field,
  .contract-create-actions,
  .contract-contact-field,
  .contact-default-field {
    grid-column: auto;
  }
}
.pager {
  margin-top: 18px;
  color: var(--ec-muted);
  font-size: 13px;
}
.person i {
  display: grid;
  place-items: center;
  background: var(--ec-brand);
  color: white;
  font: 600 22px system-ui;
  width: 46px;
  height: 46px;
  border-radius: 50%;
  flex: none;
}
.drawer-size-toggle {
  font-size: 18px;
}
.person b {
  font-size: 18px;
  color: var(--ec-ink);
}
.detail {
  display: grid;
  gap: 14px;
  font-size: 14px;
  overflow-wrap: anywhere;
}
h3 {
  margin: 0 0 18px;
  font-size: 16px;
  border-left: 3px solid var(--ec-brand-text);
  padding-left: 10px;
}
.facts {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 15px;
}
.line,
.address {
  padding: 12px 0;
  border-top: 1px solid var(--ec-border);
}
.address {
  margin-top: 12px;
}
.work-list :deep(.el-button.is-link) {
  white-space: normal;
  overflow-wrap: anywhere;
}
.work-list :deep(.contract-number-link) {
  justify-content: flex-start;
  padding-left: 0;
  text-align: left;
}
.contract-detail-actions__end {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
</style>
