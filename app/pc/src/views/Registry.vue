<script setup lang="ts">
import { ref, computed, onMounted, watch } from "vue";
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
} from "element-plus";
import { api, type Customer, type Contract } from "../../../shared/api";
import type { Order } from "../../../shared/field";
import { listCustomers, addContract, removeRecord } from "../api";
import {
  route,
  openEntity,
  syncDrawer,
  onPageRefresh,
  type Related,
} from "../navigation";
import { t } from "../language";
import CsvExport from "../components/CsvExport.vue";
import ExcelImport from "../components/ExcelImport.vue";
import StatusTag from "../../../shared/StatusTag.vue";
import CustomerEditor from "../components/CustomerEditor.vue";
const props = defineProps<{
  write: boolean;
  canImport: boolean;
  canWorkOrders: boolean;
}>();
const clients = ref<Customer[]>([]),
  contracts = ref<Contract[]>([]),
  regions = ref<string[]>([]),
  finance = ref<string[]>([]);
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
  editingContract = ref<Contract>();
const mode = ref("clients"),
  query = ref(route().tab?.startsWith("search:") ? route().tab!.slice(7) : ""),
  kind = ref(""),
  zone = ref(""),
  page = ref(1),
  size = ref(10);
const panel = ref(false),
  editing = ref(false),
  importing = ref(false),
  source = ref<Customer>(),
  selected = ref<number>(),
  busy = ref(false);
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
const blank = () => ({ contract_no: "", eca_code: "", legacy_no: "" });
const extra = ref(blank());
const addingContract = ref(false);
let generatedContractNo = "";
const createContractDialog = ref(false),
  globalContractCustomerId = ref<number>(),
  globalContractDraft = ref(blank());
let generatedGlobalContractNo = "";
const globalContractCustomer = computed(() =>
  clients.value.find((x) => x.id === globalContractCustomerId.value),
);
const number = t.bind(null, "EC 合约编号", "EC 合約編號", "EC Contract No");
const typeName = (x?: string) => (x === "GOVERNMENT" ? t("政府") : t("私人"));
const date = (s?: string) => s?.slice(0, 16).replace("T", " ") || "—";
const regionName = (s: string) =>
  /^[1-8]區$/.test(s) ? t(s.replace("區", "区"), s, "Area " + s[0]) : s;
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
        ids.value.get(x.customer_id)?.name_en,
      ),
  );
  if (mode.value === "contracts")
    return rows.map((x) => {
      const customer = ids.value.get(x.customer_id);
      return {
        ...x,
        clientId: x.customer_id,
        customer_type: customer?.customer_type,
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
  const area = /^[1-8][區区]$/.test(region) ? region[0] : rawRegion;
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
function suggestedContractNo() {
  return suggestedContractNoFor(c.value);
}
function syncSuggestedContractNo() {
  const suggestion = suggestedContractNo();
  if (
    suggestion &&
    (!extra.value.contract_no || extra.value.contract_no === generatedContractNo)
  )
    extra.value.contract_no = suggestion;
  generatedContractNo = suggestion;
}
function syncGlobalSuggestedContractNo() {
  const suggestion = suggestedContractNoFor(globalContractCustomer.value);
  if (
    suggestion &&
    (!globalContractDraft.value.contract_no ||
      globalContractDraft.value.contract_no === generatedGlobalContractNo)
  )
    globalContractDraft.value.contract_no = suggestion;
  generatedGlobalContractNo = suggestion;
}
watch([selected, contracts], syncSuggestedContractNo);
watch([globalContractCustomerId, contracts], syncGlobalSuggestedContractNo);
watch(selected, () => {
  extra.value.contract_no = "";
  generatedContractNo = "";
  syncSuggestedContractNo();
});
watch(globalContractCustomerId, () => {
  globalContractDraft.value = blank();
  generatedGlobalContractNo = "";
  syncGlobalSuggestedContractNo();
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
  [clients.value, contracts.value] = await Promise.all([
    listCustomers(),
    loadContracts(),
  ]);
}
const failure = () =>
  ElMessage.error(t("操作失败，请核对资料", "操作失敗，請核對資料"));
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
  editingContract.value = undefined;
  selected.value = id;
  addingContract.value = false;
  extra.value = blank();
  panel.value = true;
}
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
  editing.value = true;
}
async function saved(id: number) {
  editing.value = false;
  try {
    await reload();
    inspect(id);
    ElMessage.success(t("已保存", "已儲存"));
  } catch {
    failure();
  }
}
async function imported() {
  importing.value = false;
  try {
    await reload();
  } catch {
    failure();
  }
}
async function change(action: () => Promise<unknown>): Promise<boolean> {
  if (busy.value) return false;
  busy.value = true;
  try {
    await action();
    editingContract.value = undefined;
    await reload();
    extra.value = blank();
    generatedContractNo = "";
    syncSuggestedContractNo();
    ElMessage.success(t("已保存", "已儲存"));
    return true;
  } catch (e) {
    if ((e as { code?: string }).code === "DUPLICATE_CONTRACT_NO")
      ElMessage.error(
        t("合同编号重复", "合同編號重複", "Duplicate contract number"),
      );
    else if (e instanceof Error && e.message === "409")
      ElMessage.error(t("已有关联业务，不能删除", "已有關聯業務，不能刪除"));
    else failure();
    return false;
  } finally {
    busy.value = false;
  }
}
function openAddContract() {
  extra.value = blank();
  generatedContractNo = "";
  addingContract.value = true;
  syncSuggestedContractNo();
}
function openCreateContractDialog() {
  globalContractCustomerId.value = undefined;
  globalContractDraft.value = blank();
  generatedGlobalContractNo = "";
  createContractDialog.value = true;
}
function closeCreateContractDialog() {
  createContractDialog.value = false;
  globalContractCustomerId.value = undefined;
  globalContractDraft.value = blank();
  generatedGlobalContractNo = "";
}
function cancelAddContract() {
  addingContract.value = false;
  extra.value = blank();
  generatedContractNo = "";
}
async function submitContract() {
  if (!selected.value) return;
  await change(async () => {
    await addContract(selected.value!, extra.value);
    addingContract.value = false;
  });
}
async function submitGlobalContract() {
  const customerId = globalContractCustomerId.value;
  const draft = { ...globalContractDraft.value };
  if (!customerId || !draft.contract_no.trim()) return;
  if (await change(() => addContract(customerId, draft)))
    closeCreateContractDialog();
}
async function remove(table: "customers" | "contracts", id: number) {
  try {
    await ElMessageBox.confirm(
      t("确定删除", "確定刪除") + "?",
      t("确认删除", "確認刪除"),
      { type: "warning" },
    );
  } catch {
    return;
  }
  await change(async () => {
    await removeRecord({ table, id });
    if (table === "customers") panel.value = false;
  });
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
    [t("政府 ECA / ECB"), row.eca_code || "—"],
    [t("历史纸单编号", "歷史紙單編號"), row.legacy_no || "—"],
    [t("客户状态", "客戶狀態"), customer?.enabled ? t("启用", "啟用") : t("停用", "停用")],
    [t("联系人", "聯絡人"), customer?.contact || "—"],
    [t("电话", "電話"), customer?.phone || "—"],
  ];
});
const addressNames = computed<Record<string, string>>(() => ({
  HK: t("港岛", "港島"),
  KLN: t("九龙", "九龍"),
  NT: t("新界"),
}));
function updateContract() {
  const row = editingContract.value;
  if (!row?.contract_no.trim()) return;
  return change(() =>
    api("contracts/" + row.id, "PUT", {
      contract_no: row.contract_no,
      eca_code: row.eca_code,
      legacy_no: row.legacy_no,
    }),
  );
}
</script>
<template>
  <section class="work-list">
    <el-dialog
      v-model="createContractDialog"
      class="ec-dialog-md"
      append-to-body
      destroy-on-close
      width="min(720px,92vw)"
      :title="t('新增合约', '新增合約', 'Add contract')"
      :close-on-click-modal="!busy"
      :close-on-press-escape="!busy"
      :show-close="!busy"
    >
      <el-form
        class="contract-create-form"
        label-position="top"
        @submit.prevent="submitGlobalContract"
      >
        <el-form-item
          class="contract-customer-field"
          required
          :label="t('所属客户', '所屬客戶', 'Customer')"
        >
          <el-select
            v-model="globalContractCustomerId"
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
        <el-form-item required :label="number()">
          <el-input
            v-model.trim="globalContractDraft.contract_no"
            required
            maxlength="128"
            :disabled="busy || !globalContractCustomerId"
          />
        </el-form-item>
        <el-form-item :label="t('政府 ECA / ECB')">
          <el-input
            v-model="globalContractDraft.eca_code"
            maxlength="128"
            :disabled="busy || !globalContractCustomerId"
          />
        </el-form-item>
        <el-form-item :label="t('历史纸单编号', '歷史紙單編號')">
          <el-input
            v-model="globalContractDraft.legacy_no"
            maxlength="128"
            :disabled="busy || !globalContractCustomerId"
          />
        </el-form-item>
        <div class="contract-create-actions">
          <el-button :disabled="busy" @click="closeCreateContractDialog">{{
            t("取消", "取消", "Cancel")
          }}</el-button>
          <el-button
            type="primary"
            native-type="submit"
            :loading="busy"
            :disabled="!globalContractCustomerId"
          >{{ t("建立合约", "建立合約", "Create contract") }}</el-button>
        </div>
      </el-form>
    </el-dialog>
    <el-dialog
      v-model="importing"
      destroy-on-close
      width="min(1140px,95vw)"
      :title="t('客户导入', '客戶匯入', 'Customer import')"
      ><ExcelImport customer-only @saved="imported"
    /></el-dialog>
    <el-tabs v-model="mode"
      ><el-tab-pane
        name="clients"
        :label="t('客户列表', '客戶列表', 'Clients')" /><el-tab-pane
        name="contracts"
        :label="t('合约列表', '合約列表', 'Contracts')"
    /></el-tabs>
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
      <div class="work-actions">
        <el-button v-if="write && canImport" @click="importing = true">{{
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
          v-if="write"
          type="primary"
          @click="mode === 'contracts' ? openCreateContractDialog() : edit()"
          >+
          {{
            mode === "contracts"
              ? t("新增合约", "新增合約", "Add contract")
              : t("新增客户", "新增客戶", "New client")
          }}</el-button
        >
      </div>
    </div>
    <el-table
      :data="filtered.slice((page - 1) * size, page * size)"
      @row-click="(row) => inspect(row.clientId)"
    >
      <el-table-column :label="number()" min-width="145"
        ><template #default="{ row }"
          ><el-button link type="primary" @click.stop="inspect(row.clientId)">{{
            row.contract_no || "—"
          }}</el-button></template
        ></el-table-column
      >
      <el-table-column :label="t('客户名称', '客戶名稱')" min-width="145"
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
        />
        <el-table-column
          :label="t('类别', '類別', 'Category')"
          prop="business_category"
          width="85"
        />
        <el-table-column :label="t('区域', '區域')" min-width="88"
          ><template #default="{ row }">{{
            regionName(row.region || "—")
          }}</template></el-table-column
        >
        <el-table-column
          :label="t('联系人', '聯絡人')"
          prop="contact"
          min-width="88"
        />
        <el-table-column
          :label="t('电话', '電話')"
          prop="phone"
          min-width="138"
        /><el-table-column :label="t('状态', '狀態')" width="96"
          ><template #default="{ row }"
            ><el-tag :type="row.enabled ? 'success' : 'info'">{{
              row.enabled ? t("启用", "啟用") : t("停用")
            }}</el-tag></template
          ></el-table-column
        ></template
      >
      <template v-else
        ><el-table-column
          :label="t('类别', '類別', 'Category')"
          prop="categoryText"
          width="85"
        /><el-table-column
          :label="t('区域', '區域')"
          prop="regionText"
          min-width="88"
        /><el-table-column
          :label="t('客户类型', '客戶類型')"
          prop="typeName"
          width="100"
        /><el-table-column
          :label="t('政府号', '政府號')"
          prop="eca_code" /><el-table-column
          :label="t('历史纸单号', '歷史紙單號')"
          prop="legacy_no"
      /></template>
      <el-table-column :label="t('操作')" width="150" align="right"
        ><template #default="{ row }"
          ><el-button
            link
            type="primary"
            @click.stop="mode === 'contracts' ? showContract(row.id) : inspect(row.clientId)"
            >{{
            t("详情", "詳情", "Details")
          }}</el-button
          ><el-button
            v-if="write"
            link
            type="primary"
            @click.stop="edit(row.clientId)"
            >{{ t("编辑", "編輯") }}</el-button
          ></template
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
  </section>
  <el-drawer v-model="panel" size="860px">
    <template #header
      ><div class="person" v-if="c">
        <i>{{ c.name.slice(0, 1) }}</i>
        <div>
          <b>{{ c.name }}</b><small>{{
            [c.name_en, c.primary_contract_no].filter(Boolean).join(" · ")
          }}</small>
        </div>
      </div></template
    >
    <el-tabs v-if="c" v-model="detailTab"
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
                    c.building_address,
                  ],
                ]"
              >
                <small>{{ k }}</small>{{ val || "—" }}
              </div>
            </div>
            <div
              class="facts address"
              v-for="x in c.contacts_json?.filter((x) => !x.primary)"
            >
              <div>
                <small>{{ t("联系人", "聯絡人") }}</small>{{ x.name }} ·
                {{ x.position }}
              </div>
              <div>
                <small>{{ t("电话", "電話") }} / WhatsApp</small>{{ x.phone }} ·
                {{ x.whatsapp }}
              </div>
              <div><small>Email</small>{{ x.email }}</div>
            </div>
            <p v-if="!c.addresses_json?.length">{{ c.address }}</p>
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
        name="contracts"
        :label="t('名下合同') + ' (' + linked.length + ')'"
      >
        <div class="contracts-toolbar">
          <el-button v-if="write" type="primary" @click="openAddContract">
            + {{ t("新增合同", "新增合約", "Add contract") }}
          </el-button>
        </div>
        <el-form
          v-if="write && addingContract"
          class="contract-add-form"
          label-position="top"
          @submit.prevent="submitContract"
        >
          <el-form-item required :label="number()">
            <el-input required maxlength="128" v-model.trim="extra.contract_no" />
          </el-form-item>
          <el-form-item :label="t('政府 ECA / ECB')">
            <el-input maxlength="128" v-model="extra.eca_code" />
          </el-form-item>
          <el-form-item :label="t('历史纸单编号', '歷史紙單編號')">
            <el-input maxlength="128" v-model="extra.legacy_no" />
          </el-form-item>
          <div class="contract-add-actions">
            <el-button :disabled="busy" @click="cancelAddContract">{{
              t("取消", "取消", "Cancel")
            }}</el-button>
            <el-button type="primary" native-type="submit" :loading="busy">{{
              t("建立合同", "建立合約", "Create contract")
            }}</el-button>
          </div>
        </el-form>
        <el-table :data="linked">
          <el-table-column
            v-for="(label, key) in {
              contract_no: number(),
              eca_code: t('政府号', '政府號'),
              legacy_no: t('历史纸单号', '歷史紙單號'),
            }"
            :label="label"
            :key="key"
          >
            <template #default="{ row }"
              ><el-input
                v-if="editingContract && editingContract.id === row.id"
                v-model.trim="editingContract[key]"
                maxlength="128"
              /><template v-else>{{ row[key] || "—" }}</template></template
            >
          </el-table-column>
          <el-table-column :label="t('操作')" width="324" align="right"
            ><template #default="{ row }">
              <template v-if="editingContract?.id === row.id"
                ><el-button link @click="editingContract = undefined">{{
                  t("取消")
                }}</el-button
                ><el-button
                  link
                  type="primary"
                  :loading="busy"
                  @click="updateContract"
                  >{{ t("保存", "儲存") }}</el-button
                ></template
              >
              <template v-else>
                <el-button
                  link
                  type="primary"
                  @click="showContract(row.id)"
                  >{{ t("详情", "詳情", "Details") }}</el-button
                >
                <el-button
                  link
                  v-if="write"
                  @click="editingContract = { ...(row as Contract) }"
                  >{{ t("编辑", "編輯") }}</el-button
                >
                <el-button
                  v-if="write"
                  type="danger"
                  link
                  @click="remove('contracts', row.id)"
                  >{{ t("删除", "刪除") }}</el-button
                ></template
              ></template
            ></el-table-column
          ></el-table
        >
      </el-tab-pane>
    </el-tabs>
    <template #footer
      ><div class="line">
        <el-button
          v-if="write"
          plain
          type="danger"
          @click="remove('customers', selected!)"
          >{{ t("删除", "刪除") }}</el-button><span
          ><el-button @click="panel = false">{{ t("关闭", "關閉") }}</el-button
          ><el-button v-if="write" type="primary" @click="edit(selected)">{{
            t("编辑", "編輯")
          }}</el-button></span
        >
      </div></template
    >
  </el-drawer>
  <el-dialog
    v-model="contractDialog"
    class="ec-dialog-lg contract-detail-dialog"
    append-to-body
    destroy-on-close
    width="min(1140px,95vw)"
    top="5vh"
    :title="
      t('合同详情', '合同詳情', 'Contract details') +
      (activeContract ? ' · ' + activeContract.contract_no : '')
    "
  >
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
            min-width="160"
          />
          <el-table-column
            prop="summary"
            :label="t('问题摘要', '問題摘要', 'Summary')"
            min-width="240"
            show-overflow-tooltip
          />
          <el-table-column :label="t('建立时间', '建立時間', 'Created')" width="160">
            <template #default="{ row }">{{ date(row.createdAt) }}</template>
          </el-table-column>
          <el-table-column :label="t('状态', '狀態', 'Status')" width="130">
            <template #default="{ row }">
              <StatusTag :status="row.status">{{ states[row.status] || row.status }}</StatusTag>
            </template>
          </el-table-column>
          <el-table-column :label="t('操作')" width="90">
            <template #default="{ row }">
              <el-button link type="primary" @click="openEntity(row.module, row.id)">{{ t("查看") }}</el-button>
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
            min-width="160"
          />
          <el-table-column
            prop="summary"
            :label="t('类别', '類別', 'Category')"
            min-width="180"
          />
          <el-table-column :label="t('建立时间', '建立時間', 'Created')" width="160">
            <template #default="{ row }">{{ date(row.createdAt) }}</template>
          </el-table-column>
          <el-table-column :label="t('状态', '狀態', 'Status')" width="130">
            <template #default="{ row }">
              <StatusTag :status="row.status">{{ states[row.status] || row.status }}</StatusTag>
            </template>
          </el-table-column>
          <el-table-column :label="t('操作')" width="90">
            <template #default="{ row }">
              <el-button link type="primary" @click="openEntity(row.module, row.id)">{{ t("查看") }}</el-button>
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
            min-width="155"
          />
          <el-table-column prop="orderType" :label="t('类型', '類型', 'Type')" width="130" />
          <el-table-column
            prop="problem"
            :label="t('问题摘要', '問題摘要', 'Summary')"
            min-width="240"
            show-overflow-tooltip
          />
          <el-table-column :label="t('状态', '狀態', 'Status')" width="130">
            <template #default="{ row }">
              <StatusTag :status="row.status">{{ states[row.status] || row.status }}</StatusTag>
            </template>
          </el-table-column>
          <el-table-column
            prop="operatorName"
            :label="t('建立人', '建立人', 'Created by')"
            min-width="130"
          />
          <el-table-column :label="t('操作')" width="90">
            <template #default="{ row }">
              <el-button link type="primary" @click="openEntity('dispatch', row.id)">{{ t("查看") }}</el-button>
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
    </el-tabs>
  </el-dialog>
  <CustomerEditor
    v-if="editing"
    :source="source"
    :areas="regions"
    :finance="finance"
    @close="editing = false"
    @saved="saved"
  />
</template>
<style scoped>
:global(.contract-detail-dialog.el-dialog),
:global(.contract-detail-dialog .el-dialog) {
  display: flex;
  flex-direction: column;
  height: min(820px, 90vh);
}
:global(.contract-detail-dialog .el-dialog__body) {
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
.contract-add-form {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr)) auto;
  align-items: end;
  gap: 12px;
  margin-bottom: 12px;
  padding: 12px;
  border: 1px solid var(--ec-border);
  border-radius: 10px;
  background: var(--ec-canvas);
}
.contract-add-form :deep(.el-form-item) {
  min-width: 0;
  margin-bottom: 0;
}
.contract-add-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  padding-bottom: 1px;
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
  .contract-add-form,
  .contract-create-form {
    grid-template-columns: minmax(0, 1fr);
  }
  .contract-customer-field,
  .contract-create-actions {
    grid-column: auto;
  }
  .contract-add-actions {
    justify-content: flex-end;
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
</style>
