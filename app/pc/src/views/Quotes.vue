<script setup lang="ts">
import BusinessLinks from "../components/BusinessLinks.vue";
import { watch } from "vue";
import { ElPagination } from "element-plus";
const pageNo = ref(1),
  kind = ref(""),
  area = ref("");
import CsvExport from "../components/CsvExport.vue";
import EntityLink from "../components/EntityLink.vue";
import CustomerPickerModal from "../components/CustomerPickerModal.vue";
import { Search } from "@element-plus/icons-vue";
import {
  route,
  openEntity,
  syncDrawer,
  onPageRefresh,
  type Related,
} from "../navigation";
import QuoteComposer from "../components/QuoteComposer.vue";
import QuoteDocuments from "../components/QuoteDocuments.vue";
import DetailDrawerHeader, {
  drawerWidthOf,
  type DrawerSizeMode,
} from "../components/DetailDrawerHeader.vue";
import { today } from "../../../shared/field";
import InstantArchive from "../components/InstantArchive.vue";
import StatusTag from "../../../shared/StatusTag.vue";
import { computed, nextTick, ref, onMounted, onUnmounted } from "vue";
import {
  ElCard,
  ElButton,
  ElDrawer,
  ElDialog,
  ElTabs,
  ElTabPane,
  ElSpace,
  ElTag,
  ElEmpty,
  ElForm,
  ElInput,
  ElInputNumber,
  ElOption,
  ElSelect,
  ElTable,
  ElTableColumn,
  ElUpload,
  ElMessage,
  ElMessageBox,
  type UploadUserFile,
} from "element-plus";
import { t } from "../language";
import { options } from "../api/quotation";
import { list, detail, save, upload } from "../api/quotation";
import type { Access, Quote, Detail, Item } from "../types/quotation";
import CustomerEditor from "../components/CustomerEditor.vue";
import QuoteTerms from "../components/QuoteTerms.vue";
import { api, type Customer } from "../../../shared/api";
const customerPickerVisible = ref(false),
  pickerCustomers = ref<Customer[]>([]);
const inline = ref(false),
  regions = ref<string[]>([]),
  terms = ref<Partial<Quote>>({}),
  proof = ref<UploadUserFile[]>([]);
async function createCustomer(data: Customer) {
  const created = await api<{ id: number; contract_no: string }>(
    "quotations/customers",
    "POST",
    data,
  );
  await search(created.contract_no);
  contractId.value = contracts.value.find(
    (c) => c.contractNo === created.contract_no,
  )?.id;
  inline.value = false;
  return created.id;
}
async function updateTerms() {
  const row = current.value;
  if (!row) return;
  busy.value = true;
  try {
    await api("quotations/" + row.id, "PUT", {
      ...terms.value,
      ...(row.category === "P" ? {} : period.value),
    });
    current.value = await detail(row.id);
    await refresh();
    ElMessage.success(t("已保存", "已儲存"));
  } catch (e) {
    message(e);
  } finally {
    busy.value = false;
  }
}
const missingPeriod = computed(
  () =>
    current.value?.category !== "P" &&
    (!current.value?.serviceEveryMonths ||
      !current.value?.contractStart ||
      !current.value?.contractEnd),
);
const props = defineProps<{ access: Access }>();
const scopes = computed(() => ({
  pool: t("公共待办池", "公共待辦池"),
  mine: t("我接手的", "我接手的"),
  all: t("全部报价", "全部報價"),
}));
const states = computed<Record<string, string>>(() => ({
  OPEN_POOL: t("待认领", "待認領"),
  IN_PROGRESS: t("跟进中", "跟進中"),
  CLIENT_ACCEPTED: t("客户已接受", "客戶已接受"),
  WON: t("已中单", "已中單"),
  LOST_CLOSED: t("丢单关闭", "丟單關閉"),
}));
const creating = ref(false),
  pane = ref("versions"),
  scope = ref("all"),
  q = ref(""),
  status = ref(
    route().tab === "instant"
      ? "instant"
      : /^[A-Z_]+$/.test(route().tab || "")
        ? route().tab!
        : "",
  ),
  rows = ref<Quote[]>([]),
  more = ref(false),
  busy = ref(false),
  current = ref<Detail & { stages?: string[] }>(),
  visible = ref(false),
  detailSize = ref<DrawerSizeMode>("default"),
  revisionAnchor = ref<HTMLElement>();
const contracts = ref<Awaited<ReturnType<typeof options>>>([]),
  contractId = ref<number>(),
  category = ref("P");
const sourceVisible = ref(false);
const fresh = () => ({
  serviceEveryMonths: undefined as number | undefined,
  contractStart: "",
  contractEnd: "",
});
const period = ref(fresh());
const acceptance = ref({
  customerAcceptedAt: "",
  customerPoNo: "",
  acceptanceNote: "",
});
function subtotal(i: Item) {
  return (
    (Math.round(
      (Math.round((i.qty || 0) * 1000) * Math.round((i.unitPrice || 0) * 100)) /
        1000,
    ) -
      (i.discountPercent == null
        ? Math.round((i.discount || 0) * 100)
        : Math.round(
            (Math.round(i.qty * i.unitPrice * 100) * i.discountPercent) / 100,
          ))) /
    100
  );
}
const line = (): Item => ({
  itemName: "",
  itemType: "MATERIAL",
  unit: "",
  model: "",
  qty: 1,
  unitPrice: 0,
  discount: 0,
});
const items = ref([line()]),
  discount = ref(0),
  remark = ref(""),
  files = ref<UploadUserFile[]>([]),
  reason = ref("");
const owner = computed(
  () => props.access.write && current.value?.ownerId === props.access.actor,
);
const quoteDrawerSize = computed(() =>
  drawerWidthOf(detailSize.value, "min(860px,96vw)"),
);
function cycleDetailSize() {
  detailSize.value =
    detailSize.value === "default"
      ? "threeQuarter"
      : detailSize.value === "threeQuarter"
        ? "full"
        : "default";
}
function message(e: unknown) {
  const errors: Record<string, string> = {
    INVALID_PERIOD: t(
      "请填写周期及完整合约日期，结束日不可早于开始日",
      "請填寫週期及完整合約日期，結束日不可早於開始日",
    ),
    MR_EXISTS: t("原材料单已关联其他中单报价", "原材料單已關聯其他中單報價"),
    OWNER_ONLY: t("仅当前接手人可操作此报价", "僅當前接手人可操作此報價"),
    QUOTE_ALREADY_CLAIMED: t(
      "报价已被认领，请刷新",
      "報價已被認領，請重新整理",
    ),
    INVALID_FILE: t(
      "请上传 10 MB 以内的 PDF、PNG 或 JPEG",
      "請上傳 10 MB 以內的 PDF、PNG 或 JPEG",
    ),
    INVALID_AMOUNT: t("请检查金额和折扣", "請檢查金額和折扣"),
  };
  ElMessage.error(
    errors[(e as { code: string }).code] ||
      t("操作失败，请检查输入并刷新重试", "操作失敗，請檢查輸入並重新整理重試"),
  );
}
let sequence = 0;
async function refresh(append = false) {
  const n = ++sequence;
  const filter: Record<string, string> = {
    scope: scope.value,
    q: q.value,
    status: "",
  };

  if (append) filter.before = String(rows.value.at(-1)?.id);
  else {
    rows.value = [];
    more.value = false;
  }
  try {
    const page = await list(filter);
    if (n === sequence) {
      rows.value.push(...page);
      more.value = page.length === 50;
      if (more.value) await refresh(true);
    }
  } catch (e) {
    message(e);
  }
}
onPageRefresh(() => refresh());
onMounted(() => {
  if (props.access.write)
    api<string[]>("quotations/finance-contacts")
      .then((x) => (finance.value = x))
      .catch(message);
  if (props.access.write)
    api<string[]>("customers/regions")
      .then((x) => (regions.value = x))
      .catch(message);
  const tab = route().tab || "";
  if (tab.startsWith("new:") && !props.access.write && props.access.callWrite) {
    q.value = tab.slice(4);
    creating.value = true;
  }
  refresh();
  if ((tab === "new" || tab.startsWith("new:")) && props.access.write) {
    creating.value = true;
    const no = tab.slice(4);
    search(no).then(() => {
      if (no)
        contractId.value = contracts.value.find((c) => c.contractNo === no)?.id;
    });
  }
  if (route().id) open(route().id);
});
syncDrawer("quotes", visible, () => current.value?.id);
function reset() {
  const row = current.value;
  const v = row?.versions.at(-1);
  items.value = v ? JSON.parse(v.itemsJson) : [line()];
  proof.value = [];
  terms.value = {
    title: row?.title,
    validUntil: row?.validUntil,
    paymentTerms: row?.paymentTerms,
    leadTime: row?.leadTime,
    warrantyPeriod: row?.warrantyPeriod,
    remark: row?.remark,
  };
  period.value = {
    serviceEveryMonths: current.value?.serviceEveryMonths,
    contractStart: current.value?.contractStart || "",
    contractEnd: current.value?.contractEnd || "",
  };
  acceptance.value = {
    customerAcceptedAt: "",
    customerPoNo: "",
    acceptanceNote: "",
  };
  discount.value = 0;
  remark.value = "";
  files.value = [];

  reason.value = "";
}
async function open(id: number) {
  if (busy.value) return;
  busy.value = true;
  try {
    current.value = await detail(id);
    pane.value = "base";
    reset();
    visible.value = true;
  } catch (e) {
    message(e);
  } finally {
    busy.value = false;
  }
}
let previous = "",
  key = "";
async function submit(
  action: string,
  body: unknown = {},
  id = current.value?.id,
) {
  if (busy.value) return;
  busy.value = true;
  try {
    const path = action ? "/" + id + "/" + action : "";
    if (action === "versions") {
      const attachmentFileIds: number[] = [];
      for (const f of files.value)
        if (f.raw) attachmentFileIds.push((await upload(f.raw)).id);
      body = {
        items: items.value,
        ...(current.value?.category === "P" ? {} : period.value),
        discount: discount.value,
        remark: remark.value,
        attachmentFileIds,
      };
    }
    if (action === "confirm") {
      const confirmFileIds = [];
      for (const f of proof.value)
        if (f.raw) confirmFileIds.push((await upload(f.raw)).id);
      body = { ...(body as object), confirmFileIds };
    }
    const fingerprint = JSON.stringify([path, body]);
    if (previous !== fingerprint) {
      key = crypto.randomUUID();
      previous = fingerprint;
    }
    const result = await save(
      path,
      body,
      action === "confirm" ? key : undefined,
    );
    if (action === "confirm" && result.reused)
      ElMessage.success(t("已复用原 MR", "已復用原 MR") + " " + result.mrNo);
    previous = "";
    creating.value = false;
    winning.value = false;
    pane.value = action === "confirm" ? "actions" : "versions";
    if (action === "claim") scope.value = "mine";
    await refresh();
    current.value = await detail(id!);
    reset();

    visible.value = true;
  } catch (e) {
    message(e);
  } finally {
    busy.value = false;
  }
}
async function confirmAction(action: string, body: unknown) {
  try {
    await ElMessageBox.confirm(t("确认执行此操作？", "確認執行此操作？"), {
      confirmButtonText: t("确认", "確認"),
      cancelButtonText: t("取消", "取消"),
    });
  } catch {
    return;
  }
  await submit(action, body);
}
let queryId = 0;
async function search(q: string) {
  const n = ++queryId;
  try {
    const result = await options(q);
    if (n === queryId) {
      const selected = contracts.value.find((c) => c.id === contractId.value);
      contracts.value =
        selected && !result.some((c) => c.id === selected.id)
          ? [selected, ...result]
          : result;
    }
  } catch (e) {
    message(e);
  }
}
async function showCustomerPicker() {
  if (!pickerCustomers.value.length) {
    try {
      pickerCustomers.value = await api<Customer[]>("customers");
    } catch (e) {
      message(e);
      return;
    }
  }
  customerPickerVisible.value = true;
}
async function chooseQuoteCustomer(customer: Customer) {
  contractId.value = undefined;
  await search(customer.primary_contract_no || customer.name);
  const exact = contracts.value.find(
    (contract) => contract.contractNo === customer.primary_contract_no,
  );
  const named = contracts.value.filter(
    (contract) => contract.name === customer.name,
  );
  contractId.value = exact?.id ?? (named.length === 1 ? named[0].id : undefined);
}
onMounted(() => {
  if (props.access.write)
    api<string[]>("quotations/finance-contacts")
      .then((x) => (finance.value = x))
      .catch(message);
  if (props.access.write && !creating.value) search("");
});
const sources = computed<Record<string, string>>(() => ({
  DIRECT: t("直接新建", "直接新增"),
  CALL: t("来电", "來電"),
  TENDER: t("标书", "標書"),
  SR: t("服务报告", "服務報告"),
}));
const size = ref(10),
  pending = ref(0),
  archived = ref(0),
  winning = ref(false),
  versionId = ref<number>(),
  finance = ref<string[]>([]);
const tabs = computed<Record<string, string>>(() => ({
  "": t("全部"),
  OPEN_POOL: t("待认领", "待認領", "Pending claim"),
  IN_PROGRESS: t("跟进中", "跟進中", "In progress"),
  WON: t("已中单", "已中單", "Won"),
  LOST_CLOSED: t("丢单", "丟單", "Lost"),
  instant: t("待后补归档", "待後補歸檔", "To archive"),
  archived: t("已后补归档", "已後補歸檔", "Archived"),
}));
function matches(r: Quote, k: string) {
  return (
    !k ||
    r.status === k ||
    (k === "IN_PROGRESS" && r.status === "CLIENT_ACCEPTED")
  );
}
function count(k: string) {
  return k === "instant"
    ? pending.value
    : k === "archived"
      ? archived.value
      : matching.value.filter((r) => matches(r, k)).length;
}
function win(id: number) {
  versionId.value = id;
  acceptance.value.customerAcceptedAt = today();
  winning.value = true;
}
function reviseQuote() {
  if (!owner.value || current.value?.status !== "IN_PROGRESS") return;
  pane.value = "versions";
  nextTick(() =>
    revisionAnchor.value?.scrollIntoView({ behavior: "smooth", block: "start" }),
  );
}
function markCurrentWon() {
  const quote = current.value;
  if (
    !owner.value ||
    !quote ||
    !["IN_PROGRESS", "CLIENT_ACCEPTED"].includes(quote.status) ||
    missingPeriod.value
  )
    return;
  const version = quote.acceptedVersionId || quote.versions.at(-1)?.id;
  if (version) win(version);
}
async function created(id: number) {
  creating.value = false;
  contractId.value = undefined;
  area.value = kind.value = status.value = q.value = "";
  scope.value = "all";
  await refresh();
  await open(id);
}
const mrNames = computed<Record<string, string>>(() => ({
  PENDING_CHECK: t("待核库", "待核庫", "Checking"),
  PREPARING: t("备料中", "備料中", "Preparing"),
  RESERVED: t("已预留", "已預留", "Reserved"),
  PARTIAL_RELEASED: t("部分放行", "部分放行", "Partially released"),
  ALL_RELEASED: t("已放行", "已放行", "Released"),
  RELEASED: t("已放行", "已放行", "Released"),
  FULLY_ISSUED: t("已领完", "已領完", "Issued"),
  READY: t("已备齐", "已備齊", "Ready"),
  NOT_REQUIRED: t("无需备货", "無需備貨", "Not required"),
  NOT_NEEDED: t("无需备货", "無需備貨", "Not required"),
}));

function formatAmount(value?: number) {
  if (value == null) return "—";
  return (
    "HK$ " +
    new Intl.NumberFormat("en-HK", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value)
  );
}
const businessLinkStatus = computed<Record<string, string>>(() => ({
  SCHEDULED: t("已排期", "已排期", "Scheduled"),
  IN_PROGRESS: t("施工中", "施工中", "In progress"),
  BLOCKED_REQUEUE: t("受阻待回排", "受阻待回排", "Blocked"),
  COMPLETED: t("已完工", "已完工", "Completed"),
  CANCELLED: t("已取消", "已取消", "Cancelled"),
  UNPAID: t("未收", "未收", "Unpaid"),
  PARTIAL: t("部分收款", "部分收款", "Partially paid"),
  PAID: t("已结清", "已結清", "Paid"),
  REVERSED: t("已红冲", "已紅沖", "Reversed"),
}));

watch([size, kind, area, q, status], () => (pageNo.value = 1));
let queryTimer: ReturnType<typeof setTimeout> | undefined;
watch(q, () => {
  pageNo.value = 1;
  clearTimeout(queryTimer);
  queryTimer = setTimeout(() => refresh(), 250);
}, { flush: "sync" });
function resetFilters() {
  status.value = kind.value = area.value = q.value = "";
  scope.value = "all";
  clearTimeout(queryTimer);
  refresh();
}
onUnmounted(() => clearTimeout(queryTimer));
const matching = computed(() =>
  rows.value.filter(
    (r) =>
      (!kind.value || kind.value === r.category) &&
      (!area.value || r.region === area.value) &&
      (route().tab !== "following" ||
        ["IN_PROGRESS", "CLIENT_ACCEPTED"].includes(r.status)),
  ),
);
const filtered = computed(() =>
  matching.value.filter((r) => matches(r, status.value)),
);
</script>
<template>
  <CustomerEditor
    v-if="inline"
    :areas="regions"
    :finance="finance"
    :create="createCustomer"
    @close="inline = false"
  />
  <section class="work-list">
    <el-dialog
      v-model="creating"
      class="ec-dialog-lg quote-composer-dialog"
      top="3vh"
      destroy-on-close
      :title="t('新建报价', '新建報價')"
    >
      <QuoteComposer
        v-if="access.write"
        :region="contracts.find((x) => x.id === contractId)?.region"
        :contract-id="contractId"
        :references="rows"
        @created="created"
      >
        <div class="quote-contract-picker">
          <el-select
            v-model="contractId"
            remote
            filterable
            :remote-method="search"
            :placeholder="t('搜索合同或客户', '搜尋合同或客戶')"
          >
            <el-option
              v-for="c in contracts"
              :key="c.id"
              :value="c.id"
              :label="c.contractNo + ' · ' + c.name"
            />
          </el-select>
          <el-button
            type="primary"
            plain
            :icon="Search"
            :aria-label="t('选择客户', '選擇客戶', 'Choose customer')"
            :title="t('选择客户', '選擇客戶', 'Choose customer')"
            @click="showCustomerPicker()"
          />
        </div>
        <el-button link type="primary" @click="inline = true"
          >+ {{ t("新增客户", "新增客戶", "New customer") }}</el-button
        ></QuoteComposer
      ><template v-else-if="access.callWrite">
        <p>
          {{ q }} ·
          {{
            t(
              "客服请通过 CALL 转报价公共池",
              "客服請透過 CALL 轉報價公共池",
              "Route this contract to the quote pool via a call.",
            )
          }}
        </p>
        <el-button
          type="primary"
          @click="openEntity('calls', undefined, 'quote:' + q)"
          >{{ t("转报价公共池", "轉報價公共池") }}</el-button
        >
      </template>
    </el-dialog>
    <CustomerPickerModal
      v-if="access.write"
      v-model="customerPickerVisible"
      :customers="pickerCustomers"
      :areas="regions"
      @select="chooseQuoteCustomer"
    />
    <div class="work-tabs-toolbar">
      <el-tabs v-model="status"
        ><el-tab-pane
          v-for="(label, k) in tabs"
          :name="k"
          :label="label + ' · ' + count(k)" /></el-tabs
      ><div v-if="!['instant', 'archived'].includes(status)" class="work-actions">
        <CsvExport
          name="报价"
          :rows="filtered"
          columns="报价号=quoteNo 客户=customerName 标题=title 类别=category 金额=latestAmount CALL=callNo 合同=contractNo 来源=sourceType 接手人=ownerName 状态=status MR=mrNo"
        />
        <el-button
          v-if="access.write"
          type="primary"
          @click="
            creating = true;
            search('');
          "
          >{{ t("新建报价", "新建報價") }}</el-button
        >
      </div>
    </div>
    <InstantArchive
      v-if="access.write"
      :mode="status"
      @counts="
        (a, b) => {
          pending = a;
          archived = b;
        }
      "
    /><template v-if="!['instant', 'archived'].includes(status)"
      ><div class="work-tools">
        <el-input
          v-model="q"
          clearable
          style="width: 200px"
          :placeholder="t('报价号或合同号', '報價號或合同號')"
        />
        <el-select v-model="scope" @change="refresh()"
          ><el-option
            v-for="(label, k) in scopes"
            :key="k"
            :value="k"
            :label="label"
        /></el-select>
        <el-select
          clearable
          v-model="kind"
          :placeholder="t('类别', '類別', 'Category')"
          ><el-option v-for="x in ['P', 'M', 'MP']" :value="x" /></el-select
        ><el-select
          v-model="area"
          filterable
          clearable
          :placeholder="t('区域', '區域', 'Region')"
          ><el-option
            v-for="name in [
              ...new Set(rows.map((r) => r.region).filter(Boolean)),
            ]"
            :value="name!" /></el-select
        ><el-button
          @click="resetFilters"
          >{{ t("重置", "重設", "Reset") }}</el-button>
      </div>
      <el-table
        :data="filtered.slice((pageNo - 1) * size, pageNo * size)"
        @row-click="(row: Quote) => open(row.id)"
      >
        <el-table-column :label="t('状态', '狀態')" width="102" min-width="105">
          <template #default="{ row }">
            <StatusTag :status="row.status">{{ states[row.status] }}</StatusTag>
          </template>
        </el-table-column>
        <el-table-column
          prop="quoteNo"
          :label="t('报价号', '報價號')"
          min-width="170"
        />
        <el-table-column
          prop="contractNo"
          :label="t('合同号', '合同號')"
          min-width="170"
        />
        <el-table-column
          prop="title"
          :label="t('标题', '標題', 'Title')"
          min-width="200"
          show-overflow-tooltip
        /><el-table-column
          prop="customerName"
          :label="t('客户名称', '客戶名稱', 'Customer')"
          min-width="200"
          show-overflow-tooltip
        /><el-table-column
          :label="t('类别', '類別', 'Type')"
          width="72"
          min-width="110"
        ><template #default="{ row }">{{ row.category === 'MP' ? 'M+P' : row.category || '—' }}</template></el-table-column><el-table-column
          prop="latestAmount"
          :label="t('金额', '金額', 'Amount')"
          width="160"
          min-width="160"
          align="right"
          ><template #default="{ row }">{{ formatAmount(row.latestAmount) }}</template></el-table-column
        ><el-table-column label="CALL" width="190"
          min-width="190" ><template #default="{ row }"
            ><el-button
              link
              v-if="row.sourceCallId"
              @click.stop="openEntity('calls', row.sourceCallId)"
              >{{ row.callNo }}</el-button
            ><span v-else>{{ sources[row.sourceType] }}</span></template
          ></el-table-column
        ><el-table-column
          :label="t('报价日期', '報價日期', 'Quote date')"
          :formatter="(r) => r.quoteDate || r.createdAt?.slice(0, 10)"
        min-width="150" /><el-table-column
          :label="t('备货状态', '備貨狀態', 'Stock status')"
          min-width="164"
          ><template #default="{ row }">
            <div class="quote-stock-cell">
              <span>{{ mrNames[row.mrStatus] || row.mrStatus || "—" }}</span>
              <EntityLink
                v-if="row.mrId"
                module="warehouse"
                :id="row.mrId"
                :number="row.mrNo"
              />
            </div>
          </template></el-table-column
        ><el-table-column prop="ownerName" :label="t('接手人', '接手人')" min-width="120"/>
        <el-table-column fixed="right" width="140" align="right" :label="t('操作')"
          min-width="140" ><template #default="{ row }"
            ><div class="ec-table-actions">
              <el-button
                link
                :type="access.write && row.status === 'OPEN_POOL' ? undefined : 'primary'"
                :class="{ 'ec-act-muted': access.write && row.status === 'OPEN_POOL' }"
                @click.stop="open(row.id)"
                >{{ t("详情", "詳情", "Details") }}</el-button
              ><el-button
                v-if="access.write && row.status === 'OPEN_POOL'"
                link
                type="primary"
                :disabled="busy"
                @click.stop="submit('claim', {}, row.id)"
                >{{ t("认领", "認領") }}</el-button>
            </div></template
          ></el-table-column
        > </el-table
      ><el-pagination
        v-model:current-page="pageNo"
        layout="total,sizes,prev,pager,next"
        :total="filtered.length"
        v-model:page-size="size"
        :page-sizes="[10, 20, 50]"
      />
      <el-button v-if="more" @click="refresh(true)">{{
        t("加载更多", "載入更多")
      }}</el-button>
    </template>
  </section>
  <el-drawer
    v-model="visible"
    class="quote-detail-drawer"
    :size="quoteDrawerSize"
    :title="current?.quoteNo"
    :show-close="!busy"
    :close-on-click-modal="!busy"
    :close-on-press-escape="!busy"
  >
    <template #header>
      <DetailDrawerHeader
        :title="current?.quoteNo || ''"
        :subtitle="current ? [current.customerName, current.contractNo].filter(Boolean).join(' · ') : ''"
        :status="current ? states[current.status] || current.status : ''"
        :size-mode="detailSize"
        @cycle-size="cycleDetailSize"
      >
        <QuoteDocuments
          v-if="current"
          class="quote-detail-document-actions"
          :quote="current"
          :owner="owner"
        />
      </DetailDrawerHeader>
    </template>
    <template v-if="current">
      <el-tabs v-model="pane">
        <el-tab-pane
          name="overview"
          :label="t('概览', '概覽', 'Overview')"
        >
      <div class="quote-detail-cards">
        <el-card
          shadow="never"
          class="quote-detail-card"
          :header="t('客户资料', '客戶資料', 'Customer data')"
        >
          <div class="quote-detail-summary">
            <div>
              <small>{{ t("客户名称", "客戶名稱", "Customer") }}</small>
              <strong>{{ current.customerName || "—" }}</strong>
            </div>
            <div>
              <small>{{ t("合同编号", "合約編號", "Contract") }}</small>
              <strong>{{ current.contractNo || "—" }}</strong>
            </div>
          </div>
        </el-card>
        <el-card
          shadow="never"
          class="quote-detail-card"
          :header="t('基本资料', '基本資料', 'Basic information')"
        >
          <div class="quote-detail-summary">
            <div>
              <small>{{ t("报价号", "報價號", "Quote no.") }}</small>
              <strong>{{ current.quoteNo }}</strong>
            </div>
            <div>
              <small>{{ t("状态", "狀態", "Status") }}</small>
              <StatusTag :status="current.status">{{ states[current.status] }}</StatusTag>
            </div>
            <div>
              <small>{{ t("金额", "金額", "Amount") }}</small>
              <strong>{{ formatAmount(current.versions.at(-1)?.totalAmount ?? current.latestAmount) }}</strong>
            </div>
            <div>
              <small>{{ t("接手人", "接手人", "Owner") }}</small>
              <span>{{ current.ownerName || t("未认领", "未認領") }}</span>
            </div>
          </div>
          <div class="quote-detail-meta">
            <span>{{ t("类别", "類別") }} · {{ current.category || "—" }}</span>
            <span>
              {{ t("建立时间", "建立時間", "Created") }} ·
              {{ current.createdAt?.replace("T", " ").slice(0, 16) || "—" }}
            </span>
          </div>
          <el-tag v-if="current.splitBilling" class="quote-detail-split-tag">
            {{ t("分拆到会计部", "分拆到會計部", "Split for accounting") }} ·
            {{ current.serviceEveryMonths || "—" }}
            {{ t("个月", "個月", "months") }}
          </el-tag>
          <p v-if="current.callSummary" class="quote-detail-call-summary">
            {{ current.callSummary }}
          </p>
        </el-card>
        <el-card
          shadow="never"
          class="quote-detail-card"
          :header="t('关联资料', '關聯資料', 'Related information')"
        >
          <div class="quote-detail-summary">
            <div>
              <small>{{ t("来源", "來源", "Source") }}</small>
              <span>{{ sources[current.sourceType] || current.sourceType || "—" }}</span>
            </div>
            <div v-if="current.sourceCallId">
              <small>CALL</small>
              <EntityLink
                module="calls"
                :id="current.sourceCallId"
                :number="current.callNo"
              />
            </div>
          </div>
          <div class="quote-detail-related-list">
            <p v-if="current.projectJobNo">
              Project Job No · {{ current.projectJobNo }}　EMSD · {{ current.emsdRef || "—" }}
            </p>
            <p v-if="current.sourceSrId">
              <el-button link type="primary" @click="sourceVisible = true">
                SR-{{ current.sourceSrId }}
              </el-button>
              <el-dialog
                v-model="sourceVisible"
                append-to-body
                :title="t('来源服务报告', '來源服務報告') + ' · SR-' + current.sourceSrId"
                width="460px"
              >
                <p>{{ current.customerName }} · {{ current.contractNo }}</p>
                <p>
                  {{ t("提交时间", "提交時間") }} ·
                  {{ current.sourceSubmittedAt?.replace("T", " ").slice(0, 16) || "—" }}
                </p>
                <EntityLink
                  v-if="access.dispatch"
                  module="dispatch"
                  tab="summary"
                  :id="current.sourceOrderId"
                  :number="current.sourceOrderNo"
                /><span v-else>{{ current.sourceOrderNo || "—" }}</span>
              </el-dialog>
            </p>
            <p v-if="current.sourceTenderId">
              <EntityLink module="tenders" :id="current.sourceTenderId" />
            </p>
            <p v-if="current.serviceEveryMonths">
              {{ current.contractStart || "—" }} — {{ current.contractEnd || "—" }} ·
              {{ t("每", "每") }} {{ current.serviceEveryMonths }} {{ t("个月", "個月") }}
            </p>
            <p v-if="current.status === 'WON'">
              {{ t("客户接受", "客戶接受") }}
              {{ current.customerAcceptedAt?.slice(0, 16).replace("T", " ") || "—" }} ·
              PO {{ current.customerPoNo || "—" }} · {{ current.acceptanceNote || "—" }}
            </p>
          </div>
          <p v-if="current.rejectReason" class="quote-reject-reason">
            <b>{{ t("拒绝原因", "拒絕原因", "Rejection reason") }}：</b>
            {{ current.rejectReason }}
          </p>
        </el-card>
      </div>
        </el-tab-pane>
        <el-tab-pane
          name="base"
          :label="t('基本信息与条款', '基本資訊與條款', 'Terms')"
        >
          <el-button
            v-if="access.write && current.status === 'OPEN_POOL'"
            :disabled="busy"
            @click="submit('claim')"
            >{{ t("认领", "認領") }}</el-button
          >
          <el-form
            label-position="top"
            :disabled="
              busy ||
              !(
                (access.write && current.status === 'OPEN_POOL') ||
                (owner && current.status === 'IN_PROGRESS')
              )
            "
          >
            <QuoteTerms v-model="terms" />
            <div class="period" v-if="current.category !== 'P'">
              <label
                >{{ t("保养周期（月）", "保養週期（月）", "Interval (months)")
                }}<el-input-number
                  v-model="period.serviceEveryMonths"
                  :min="1"
                  :max="120" /></label
              ><label
                >{{ t("合约开始", "合約開始")
                }}<el-input type="date" v-model="period.contractStart" /></label
              ><label
                >{{ t("合约结束", "合約結束")
                }}<el-input type="date" v-model="period.contractEnd"
              /></label>
            </div>
            <el-button
              v-if="
                (access.write && current.status === 'OPEN_POOL') ||
                (owner && current.status === 'IN_PROGRESS')
              "
              type="primary"
              @click="updateTerms"
              >{{ t("保存条款", "儲存條款", "Save terms") }}</el-button
            ></el-form
          ></el-tab-pane
        ><el-tab-pane name="versions" :label="t('版本历史 / 附件', '版本歷史 / 附件', 'Version history / attachments')"
          ><el-empty
            v-if="!current.versions.length"
            :description="t('暂无报价版本', '暫無報價版本')"
          />
          <section v-for="v in current.versions" :key="v.id">
            <b
              >V{{ v.versionNo }} · {{ t("合计", "合計") }}
              {{ v.totalAmount }} · {{ t("整单折扣", "整單折扣") }}
              {{ v.discount }}</b
            >
            <el-table :data="JSON.parse(v.itemsJson)">
              <el-table-column
                :label="t('名称 / 类型', '名稱 / 類型')"
                min-width="125"
                ><template #default="{ row }"
                  >{{ row.itemName || row.model }} ·
                  {{ row.itemType === "SERVICE" ? t("服务", "服務") : "物料" }}
                  {{ row.unit }}</template
                ></el-table-column
              ><el-table-column
                prop="model"
                :label="t('型号', '型號')" min-width="120"/><el-table-column
                align="right"
                prop="qty"
                :label="t('数量', '數量')" min-width="95"/><el-table-column
                align="right"
                prop="unitPrice"
                :label="t('单价', '單價')" min-width="135"/><el-table-column
                align="right"
                prop="discount"
                :label="t('折扣')"
            min-width="135" /></el-table>
            <p>{{ v.remark }}</p>
            <a
              v-for="f in v.attachments"
              :key="f.id"
              :href="'/api/v1/files/' + f.id"
              >{{ f.originalName }}
            </a>
            <strong v-if="current.acceptedVersionId === v.id">{{
              t("客户已接受", "客戶已接受")
            }}</strong>
            <el-button
              v-if="owner && current.status === 'IN_PROGRESS'"
              :disabled="busy || missingPeriod"
              :title="
                missingPeriod
                  ? t(
                      '请先保存保养周期',
                      '請先儲存保養週期',
                      'Save maintenance terms first',
                    )
                  : ''
              "
              @click="win(v.id)"
              >{{ t("标记中单", "標記中單", "Mark won") }} V{{
                v.versionNo
              }}</el-button
            >
          </section>
          <div
            v-if="owner && current.status === 'IN_PROGRESS'"
            ref="revisionAnchor"
            class="quote-revision-anchor"
          />
          <el-form v-if="owner" :disabled="busy" @submit.prevent>
            <template v-if="current.status === 'IN_PROGRESS'">
              <h3>
                {{ t("新增版本", "新增版本") }} V{{
                  current.versions.length + 1
                }}
              </h3>
              <div class="period" v-if="current.category !== 'P'">
                <label
                  >{{ t("周期（月）", "週期（月）")
                  }}<el-input-number
                    :min="1"
                    :max="120"
                    :precision="0"
                    v-model="period.serviceEveryMonths"
                /></label>
                <label
                  >{{ t("合约开始", "合約開始")
                  }}<el-input type="date" v-model="period.contractStart"
                /></label>
                <label
                  >{{ t("合约结束", "合約結束")
                  }}<el-input type="date" v-model="period.contractEnd"
                /></label>
              </div>
              <template v-for="(i, k) in items" :key="k">
                <div class="item">
                  <el-input
                    v-model="i.itemName"
                    maxlength="200"
                    :placeholder="t('名称', '名稱')"
                  /><el-select v-model="i.itemType"
                    ><el-option value="MATERIAL" :label="t('物料')" /><el-option
                      value="SERVICE"
                      :label="t('服务 / 工时', '服務 / 工時')" /></el-select
                  ><el-input
                    v-model="i.unit"
                    maxlength="30"
                    :placeholder="t('单位', '單位')"
                  /><b
                    >{{ t("小计", "小計") }} HK$ {{ subtotal(i).toFixed(2) }}</b
                  >
                </div>
                <div class="pair">
                  <el-input
                    v-model="i.location"
                    :placeholder="t('具体位置', '具體位置', 'Location')"
                  /><el-input
                    v-model="i.lineNote"
                    :placeholder="t('行备注', '行備註', 'Notes')"
                  />
                </div>
                <div class="lines">
                  {{ t("型号", "型號") }}<span>{{ t("数量", "數量") }}</span
                  ><span>{{ t("单价", "單價") }}</span
                  ><span>{{ t("折扣 %", "折扣 %", "Discount %") }}</span>
                </div>
                <div class="lines">
                  <el-input v-model="i.model" maxlength="120" /><el-input-number
                    v-model="i.qty"
                    :min="0.001"
                    :precision="3"
                    :controls="false"
                  /><el-input-number
                    v-model="i.unitPrice"
                    :min="0"
                    :precision="2"
                    :controls="false"
                  /><el-input-number
                    v-model="i.discountPercent"
                    :max="100"
                    @change="i.discount = 0"
                    :min="0"
                    :precision="2"
                    :controls="false"
                  /><el-button
                    :disabled="items.length === 1"
                    @click="items.splice(k, 1)"
                    >−</el-button
                  >
                </div> </template
              ><span
                >{{ t("行合计", "行合計") }} HK$
                {{ items.reduce((sum, i) => sum + subtotal(i), 0).toFixed(2) }}
                · </span
              ><strong
                >{{ t("合计", "合計") }} HK$
                {{
                  (
                    items.reduce((sum, i) => sum + subtotal(i), 0) -
                    (discount || 0)
                  ).toFixed(2)
                }}</strong
              >
              <div class="bar">
                <el-button @click="items.push(line())">{{
                  t("添加明细", "新增明細")
                }}</el-button>{{ t("整单折扣金额", "整單折扣金額")
                }}<el-input-number v-model="discount" :min="0" :precision="2" />
              </div>
              <el-input v-model="remark" :placeholder="t('备注', '備註')" />
              <el-upload
                multiple
                v-model:file-list="files"
                :auto-upload="false"
                accept=".pdf,.png,.jpg,.jpeg"
                ><el-button>{{
                  t("选择确认附件（可选）", "選擇確認附件（可選）")
                }}</el-button></el-upload
              >
              <el-button
                type="primary"
                :disabled="
                  items.some(
                    (i) => !i.itemName.trim() || !i.qty || i.unitPrice == null,
                  )
                "
                @click="submit('versions')"
                >{{ t("保存新版本", "儲存新版本") }}</el-button
              >
            </template>
          </el-form></el-tab-pane
        ><el-tab-pane
          name="actions"
          :label="t('交付与备料', '交付與備料', 'Delivery')"
        >
          <p v-if="current.mrNo">
            {{ t("MR 编号", "MR 編號") }}：<EntityLink
              module="warehouse"
              :id="current.mrId"
              :number="current.mrNo"
            />
          </p>
          <el-space v-if="current.stages?.length" wrap>
            {{ t("施工阶段", "施工階段") }}
            <el-tag v-for="(name, index) in current.stages" :key="index">{{
              name
            }}</el-tag>
          </el-space>
          <BusinessLinks
            :record="current"
            kind="orders"
            :path="'quotations/' + current.id"
            :status-labels="businessLinkStatus"
            :format-amount="formatAmount"
          /><el-form v-if="owner" :disabled="busy" @submit.prevent
            ><div
              class="bar"
              v-if="['IN_PROGRESS', 'CLIENT_ACCEPTED'].includes(current.status)"
            >
              <el-input
                style="flex: 1"
                v-model="reason"
                maxlength="500"
                :placeholder="t('丢单原因', '丟單原因')"
              /><el-button
                type="danger"
                :disabled="!reason.trim()"
                @click="confirmAction('reject', { reason })"
                >{{ t("拒绝丢单", "拒絕丟單") }}</el-button
              >
            </div>
          </el-form></el-tab-pane
        ><el-tab-pane
          name="finance"
          :label="t('财务与发票', '財務與發票', 'Invoices')"
          ><BusinessLinks
            :record="current"
            kind="invoices"
            :path="'quotations/' + current.id"
            :status-labels="businessLinkStatus"
            :format-amount="formatAmount" /></el-tab-pane
        ><el-tab-pane
          name="history"
          :label="t('操作日志', '操作日誌', 'Operation log')"
          ><BusinessLinks
            :record="current"
            kind="history"
            :path="'quotations/' + current.id" /></el-tab-pane
      ></el-tabs>
    </template>
    <template #footer>
      <div v-if="current && ['IN_PROGRESS', 'CLIENT_ACCEPTED'].includes(current.status)" class="quote-detail-footer">
        <el-button
          :disabled="busy || !owner || current.status !== 'IN_PROGRESS'"
          @click="reviseQuote"
        >{{ t("修订报价", "修訂報價", "Revise quote") }}</el-button>
        <el-button
          type="primary"
          :loading="busy"
          :disabled="
            busy ||
            !owner ||
            !['IN_PROGRESS', 'CLIENT_ACCEPTED'].includes(current.status) ||
            !current.versions.length ||
            missingPeriod
          "
          @click="markCurrentWon"
        >{{ t("标记中单", "標記中單", "Mark won") }}</el-button>
      </div>
    </template>
  </el-drawer
  ><el-dialog
    v-model="winning"
    width="510px"
    :title="t('确认中单', '確認中單', 'Confirm win')"
    ><el-form v-if="current" label-position="top"
      ><el-select v-model="versionId" :disabled="!!current.acceptedVersionId"
        ><el-option
          v-for="v in current.versions"
          :label="'V' + v.versionNo + ' · HKD ' + v.totalAmount"
          :value="v.id" /></el-select
      ><label
        >{{ t("确认日期", "確認日期", "Confirmed on")
        }}<el-input
          type="date"
          v-model="acceptance.customerAcceptedAt" /></label
      ><el-input
        v-model="acceptance.customerPoNo"
        maxlength="128"
        :placeholder="t('客户 PO', '客戶 PO', 'Customer PO')"
      /><el-input
        type="textarea"
        maxlength="500"
        v-model="acceptance.acceptanceNote"
        :placeholder="t('接受依据', '接受依據', 'Acceptance evidence')"
      /><el-upload
        multiple
        drag
        :auto-upload="false"
        :limit="30"
        v-model:file-list="proof"
        >{{ t("上传附件", "上傳附件", "Upload files") }}</el-upload
      ><el-button
        type="primary"
        :loading="busy"
        :disabled="
          !versionId ||
          !acceptance.customerAcceptedAt ||
          !acceptance.acceptanceNote.trim()
        "
        @click="submit('confirm', { versionId, ...acceptance })"
        >{{ t("确认中单", "確認中單", "Confirm win") }}</el-button
      ></el-form
    ></el-dialog
  >
</template>
<style scoped>
.quote-reject-reason {
  margin: 12px 0;
  padding: 10px 12px;
  border-left: 3px solid var(--el-color-danger);
  background: var(--el-color-danger-light-9);
}
.period,
.item {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  margin: 12px 0;
  width: 100%;
  align-items: center;
}
.item {
  grid-template-columns: 2fr 1.4fr 1fr 1.6fr;
}
.period :deep(.el-input-number) {
  width: 100%;
}
.bar,
.lines {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 16px 0;
  flex-wrap: wrap;
}
.lines {
  display: grid;
  grid-template-columns: 2fr repeat(3, 1fr) 48px;
}
.lines :deep(.el-input-number) {
  width: 100%;
}
section,
.el-upload,
.el-textarea,
a {
  margin: 12px 0;
}
a {
  display: block;
  color: var(--ec-brand);
}
.quote-contract-picker {
  display: flex;
  align-items: center;
  gap: 8px;
  width: min(420px, 100%);
}
.quote-contract-picker .el-select {
  min-width: 0;
  flex: 1;
}
.quote-contract-picker > .el-button {
  width: 32px;
  min-width: 32px;
  height: 32px;
  padding: 8px;
}
.quote-stock-cell {
  display: grid;
  justify-items: start;
  gap: 2px;
  white-space: nowrap;
}
.quote-detail-summary {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 8px;
  margin: 0 0 12px;
}
.quote-detail-summary > div {
  display: grid;
  align-content: start;
  gap: 5px;
  min-width: 0;
  padding: 10px 12px;
  border: 1px solid var(--ec-border);
  border-radius: 8px;
  background: var(--ec-surface);
}
.quote-detail-summary small {
  color: var(--ec-muted);
  font-size: 12px;
}
.quote-detail-summary strong,
.quote-detail-summary span {
  overflow-wrap: anywhere;
}
.quote-detail-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  width: 100%;
  min-width: 0;
}
.quote-detail-header > strong {
  flex: 0 0 auto;
  overflow-wrap: anywhere;
}
.quote-detail-document-actions {
  min-width: 0;
  margin: 0;
  flex-wrap: wrap;
  justify-content: flex-end;
}
:global(.quote-detail-drawer .quote-detail-document-actions > .el-button:first-child) {
  color: var(--el-color-white);
  background: var(--el-color-primary);
  border-color: var(--el-color-primary);
}
.quote-detail-cards {
  display: grid;
  gap: 12px;
  margin-bottom: 16px;
}
.quote-detail-card {
  min-width: 0;
}
.quote-detail-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 16px;
  color: var(--ec-muted);
  font-size: 13px;
}
.quote-detail-split-tag {
  margin-top: 10px;
}
.quote-detail-call-summary {
  margin: 10px 0 0;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}
.quote-detail-related-list {
  display: grid;
  gap: 8px;
}
.quote-detail-related-list p {
  margin: 0;
  overflow-wrap: anywhere;
}
.quote-revision-anchor {
  scroll-margin-top: 20px;
}
.quote-detail-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 8px;
}
:global(.quote-detail-drawer .el-drawer__footer) {
  flex: 0 0 auto;
  padding: 12px 20px max(12px, env(safe-area-inset-bottom));
  border-top: 1px solid var(--ec-border);
  background: var(--ec-surface);
}
@media (max-width: 640px) {
  .quote-detail-header {
    align-items: flex-start;
    flex-direction: column;
    gap: 6px;
  }
  .quote-detail-document-actions {
    justify-content: flex-start;
  }
  .quote-detail-footer > .el-button {
    flex: 1 1 120px;
  }
}
:global(.quote-composer-dialog .el-dialog__body) {
  display: block;
  overflow-y: auto;
}
:global(.quote-composer-dialog .composer) {
  height: auto;
}
</style>
