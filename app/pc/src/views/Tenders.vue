<script setup lang="ts">
import BusinessLinks from "../components/BusinessLinks.vue";
import { watch } from "vue";
import {
  ElDescriptions,
  ElDescriptionsItem,
  ElEmpty,
  ElPagination,
} from "element-plus";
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
import { ElCard, ElRadio, ElRadioGroup, ElMessageBox } from "element-plus";
import { today } from "../../../shared/field";
import { computed, onMounted, onUnmounted, ref } from "vue";
import {
  ElTabs,
  ElTabPane,
  ElUpload,
  type UploadUserFile,
  ElAlert,
  ElInputNumber,
  ElButton,
  ElCheckbox,
  ElDatePicker,
  ElDrawer,
  ElDialog,
  ElForm,
  ElFormItem,
  ElInput,
  ElMessage,
  ElOption,
  ElSelect,
  ElTable,
  ElTableColumn,
} from "element-plus";
import StatusTag from "../../../shared/StatusTag.vue";
import DetailDrawerHeader, {
  type DrawerSizeMode,
} from "../components/DetailDrawerHeader.vue";
import { t } from "../language";
import { detail, list, options, save } from "../api/tender";
import type { Option, Tender as BaseTender, TenderDetail as BaseDetail } from "../types/tender";
type Results = { revealDate?: string; competitorCount?: number };
type Tender = BaseTender & Results;
type TenderDetail = BaseDetail & Results;
import type { Customer } from "../../../shared/api";
const props = defineProps<{ write: boolean }>();
const labels = computed<Record<string, string>>(() => ({
  PENDING_BID: t("待投标", "待投標"),
  SUBMITTED: t("已投标", "已投標"),
  WON: t("已中标", "已中標", "Won"),
  LOST: t("未中标", "未中標"),
  CANCELLED: t("已取消"),
  NO_BID: t("不投标", "不投標"),
}));
const tracks = computed<Record<string, string>>(() => ({
  OPEN_POOL: t("待认领", "待認領"),
  IN_PROGRESS: t("进行中", "進行中"),
  CLIENT_ACCEPTED: t("客户已接受", "客戶已接受"),
  WON: t("已中单", "已中單"),
  LOST_CLOSED: t("已丢单", "已丟單"),
  PLANNED: t("已计划", "已計劃"),
  DONE: t("已完成"),
}));
const rows = ref<Tender[]>([]),
  q = ref(""),
  status = ref(
    /^[A-Z_]+$/.test(route().tab || "") ? route().tab! : "",
  ),
  more = ref(false),
  busy = ref(false),
  loading = ref(false);
const active = ref<TenderDetail>(),
  bidTarget = ref<Tender>(),
  activeFiles = ref<{ id: number; originalName: string }[]>([]),
  filesLoading = ref(false),
  filesError = ref(false),
  panel = ref(false),
  detailSize = ref<DrawerSizeMode>("default"),
  editing = ref(false),
  inlineEditing = ref(false),
  customerPickerVisible = ref(false),
  customer = ref<number>(),
  contract = ref<number>(),
  title = ref(""),
  deadline = ref(""),
  customers = ref<Option[]>([]),
  pickerCustomers = ref<Customer[]>([]),
  contracts = ref<Option[]>([]);
const outcome = ref(""),
  category = ref(""),
  reason = ref(""),
  resultDialog = ref(false);
const drawerSize = computed(() =>
  detailSize.value === "full"
    ? "100vw"
    : detailSize.value === "threeQuarter"
      ? "min(645px,75vw)"
      : "min(860px,96vw)",
);
function cycleDetailSize() {
  detailSize.value =
    detailSize.value === "default"
      ? "threeQuarter"
      : detailSize.value === "threeQuarter"
        ? "full"
        : "default";
}
const results = ["WON", "LOST", "NO_BID", "CANCELLED"];
function report(e: unknown) {
  const errors: Record<string, string> = {
    TENDER_STATE: t("标书状态已变更，请刷新", "標書狀態已變更，請重新整理"),
    TENDER_NOT_WON: t("仅中标后可操作", "僅中標後可操作"),
    INVALID_CONTRACT: t("请选择该客户的合同", "請選擇該客戶的合同"),
    CONTRACT_REQUIRED: t("请先补绑合同", "請先補綁合同"),
  };
  ElMessage.error(
    errors[(e as { code: string }).code] ||
      t("操作失败，请检查输入后重试", "操作失敗，請檢查輸入後重試"),
  );
}
let sequence = 0;
let fileSequence = 0;
async function load(append = false) {
  const seq = ++sequence;
  loading.value = true;
  try {
    const page = await list(
      q.value,
      "",
      append ? rows.value.at(-1)?.id : undefined,
    );
    if (seq === sequence) {
      rows.value = append ? [...rows.value, ...page] : page;
      more.value = page.length === 50;
      if (more.value) await load(true);
    }
  } catch (e) {
    report(e);
  } finally {
    if (seq === sequence) loading.value = false;
  }
}
type Dict = { nameCn: string; nameHk: string; itemCode: string };
const dict = ref<Record<string, Dict[]>>({}),
  size = ref(10),
  source = ref(""),
  owner = ref(""),
  ocr = ref(false),
  hint = ref("");
function dictionaryText(group: string, value?: string) {
  if (!value) return "—";
  const item = (dict.value[group] || []).find(
    (entry) =>
      entry.itemCode === value || entry.nameCn === value || entry.nameHk === value,
  );
  return item ? t(item.nameCn, item.nameHk, item.itemCode) : value;
}
function categoryText(value?: string) {
  return value === "MP" ? "M+P" : value || "—";
}
function money(value?: number | null) {
  return value == null
    ? "—"
    : "HKD " +
        Number(value).toLocaleString("en-HK", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        });
}
function quoteMoney(value?: number) {
  return value == null || !Number.isFinite(value)
    ? "—"
    : "HK$ " +
        new Intl.NumberFormat("en-HK", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        }).format(value);
}
function dateTime(value?: string) {
  return value ? value.replace("T", " ").slice(0, 16) : "—";
}
function date(value?: string) {
  return value ? value.slice(0, 10) : "—";
}
function matchCustomer() {
  extra.value.regionCode = customers.value.find(
    (x) => x.id === customer.value,
  )?.region;
  ownerUserId.value = undefined;
  contract.value = undefined;
  find("", true);
}
const pickerAreas = computed(() =>
  Array.from(
    new Set([
      ...pickerCustomers.value
        .map((row) => row.region)
        .filter((region): region is string => !!region),
      ...(dict.value.REGION || []).map((row) => row.nameHk),
    ]),
  ),
);
async function showCustomerPicker() {
  if (!pickerCustomers.value.length) {
    try {
      pickerCustomers.value = await api<Customer[]>("customers");
    } catch (e) {
      report(e);
      return;
    }
  }
  customerPickerVisible.value = true;
}
function chooseCustomer(row: Customer) {
  customers.value = [{ id: row.id, name: row.name, region: row.region }];
  customer.value = row.id;
  hint.value = "";
  matchCustomer();
}
async function scan(file: UploadUserFile) {
  if (!file.raw || busy.value) return;
  busy.value = true;
  try {
    const body = new FormData();
    body.append("file", file.raw);
    const data = await api<Partial<Tender>>("ocr/tender", "POST", body);
    edit();
    ocr.value = false;
    hint.value = data.customerName || "";
    attachments.value = [file];
    title.value = data.title || "";
    if (data.tenderAmount) tenderAmount.value = Number(data.tenderAmount);
    deadline.value =
      data.deadlineAt?.length === 10
        ? data.deadlineAt + "T17:00:00"
        : data.deadlineAt || "";
    extra.value.tenderCategory = data.tenderCategory || "P";
    if (hint.value) {
      await find(hint.value);
      const matches = customers.value.filter((x) => x.name === hint.value);
      if (matches.length === 1) {
        customer.value = matches[0].id;
        matchCustomer();
      }
    }
  } catch (e) {
    report(e);
  } finally {
    busy.value = false;
  }
}
onPageRefresh(() => load());
onMounted(() => {
  api<Record<string, Dict[]>>("dicts/active")
    .then((d) => (dict.value = d))
    .catch(report);
  load();
  if (props.write && route().tab === "new") edit();
  if (route().id) open(route().id);
});
syncDrawer("tenders", panel, () => active.value?.id);
let lookup = 0;
async function find(term: string, byCustomer = false) {
  const n = ++lookup;
  try {
    const choices = await options(
      term,
      byCustomer ? customer.value : undefined,
    );
    if (n === lookup) (byCustomer ? contracts : customers).value = choices;
  } catch (e) {
    report(e);
  }
}
import { api } from "../../../shared/api";
const owners = ref<Option[]>([]),
  ownerUserId = ref<number>(),
  tenderAmount = ref<number>();
import { detail as quotationDetail, upload } from "../api/quotation";
const tab = ref("base"),
  extra = ref<Partial<Tender>>({}),
  bid = ref<Partial<Tender>>({}),
  bidding = ref(false),
  attachments = ref<UploadUserFile[]>([]);
type TenderMaterialDraft = {
  itemName: string;
  model: string;
  skuCode: string;
  qty: number;
};
type LinkedQuotation = TenderDetail["quotations"][number] & { amount?: number };
const mrDialog = ref(false),
  mrRemark = ref(""),
  mrProgress = ref<{
    pos?: { id: number; poNo: string; supplierName: string; status: string; progress: string; expectedDate?: string }[];
    releases?: { id: number; batchNo: string; stageId: number; releasedAt: string; lines: { itemName?: string; releasedQty: number; issuedQty: number; issues: { issuedQty: number; issuedAt: string; returns?: { returnedQty: number }[] }[] }[] }[];
  }>(),
  mrProgressLoading = ref(false),
  mrStages = ref<string[]>(["施工"]),
  mrMaterials = ref<TenderMaterialDraft[]>([]),
  linkedQuotes = ref<LinkedQuotation[]>([]),
  quotesLoading = ref(false);
let quoteLookup = 0;
function bidForm(row: Tender) {
  bidTarget.value = row;
  bid.value = {
    submittedAmount: row.tenderAmount,
    replyDate: today(),
    receiptNo: "",
    submissionNote: row.submissionNote,
  };
  bidding.value = true;
}
function openResultDialog() {
  outcome.value = category.value = reason.value = "";
  resultDialog.value = true;
}
function hours(d: string) {
  return Math.ceil((Date.parse(d + "+08:00") - Date.now()) / 3600000);
}
function deadlineDistance(value?: string) {
  if (!value) return "—";
  const remaining = hours(value);
  return remaining <= 0
    ? t("已逾期", "已逾期", "Overdue")
    : Math.ceil(remaining / 24) + t(" 天", " 天", " days");
}
const detailSections = computed(() => {
  const row = active.value;
  if (!row) return [];
  return [
    {
      key: "basic",
      title: t("基本资料", "基本資料", "Basic information"),
      items: [
        { label: t("标书编号", "標書編號", "Tender no."), value: row.tenderNo },
        { label: t("标题", "標題", "Title"), value: row.title, span: 2 },
        { label: t("状态", "狀態", "Status"), value: labels.value[row.status] || row.status },
        {
          label: t("客户与合同", "客戶與合約", "Customer & contract"),
          value:
            row.customerName +
            " · " +
            (row.contractNo || t("未绑定合同", "未綁定合約", "No contract")),
          span: 2,
        },
        {
          label: t("项目类型", "項目類型", "Project type"),
          value: row.isGovernment
            ? t("政府项目", "政府項目", "Government")
            : t("非政府项目", "非政府項目", "Private"),
        },
        {
          label: t("类别", "類別", "Category"),
          value: categoryText(row.tenderCategory || row.winCategory),
        },
        { label: t("区域", "區域", "Region"), value: dictionaryText("REGION", row.regionCode) },
        { label: t("EC 负责人", "EC 負責人", "EC owner"), value: row.ownerName || t("未指定", "未指定", "Unassigned") },
        { label: t("来源", "來源", "Source"), value: dictionaryText("TENDER_SOURCE", row.tenderSource) },
      ],
    },
    {
      key: "timing",
      title: t("时间与金额", "時間與金額", "Timing & amounts"),
      items: [
        { label: t("接标日期", "接標日期", "Received date"), value: date(row.receivedDate) },
        { label: t("截标时间", "截標時間", "Deadline"), value: dateTime(row.deadlineAt) },
        { label: t("距离截止", "距離截止", "Time to deadline"), value: deadlineDistance(row.deadlineAt) },
        { label: t("标书金额", "標書金額", "Tender amount"), value: money(row.tenderAmount) },
        { label: t("回标金额", "回標金額", "Submitted amount"), value: money(row.submittedAmount) },
      ],
    },
    {
      key: "return",
      title: t("投标与回标记录", "投標與回標記錄", "Bid & return record"),
      items: [
        { label: t("投标日期", "投標日期", "Bid date"), value: date(row.bidDate) },
        { label: t("揭晓日期", "揭曉日期", "Reveal date"), value: date(row.revealDate) },
        {
          label: t("竞争对手数", "競爭對手數", "Competitor count"),
          value: row.competitorCount == null ? "—" : String(row.competitorCount),
        },
        { label: t("回标时间", "回標時間", "Submitted at"), value: dateTime(row.submittedAt) },
        {
          label: t("回标方式", "回標方式", "Reply method"),
          value: row.replyMethod ? dictionaryText("REPLY_METHOD", row.replyMethod) : "—",
        },
        { label: t("回执号", "回執號", "Receipt no."), value: row.receiptNo || "—" },
      ],
    },
    {
      key: "notes",
      title: t("项目描述与备注", "項目描述與備註", "Project description & notes"),
      items: [
        { label: t("项目描述", "項目描述", "Project description"), value: row.projectDescription || "—", span: 2 },
        { label: t("回标备注", "回標備註", "Submission note"), value: row.submissionNote || "—", span: 2 },
        { label: t("备注", "備註", "Notes"), value: row.remark || "—", span: 2 },
        ...(row.closeReason
          ? [{ label: t("结案原因", "結案原因", "Close reason"), value: row.closeReason, span: 2 }]
          : []),
      ],
    },
  ];
});
function prepareEditDraft(row?: Tender) {
  attachments.value = [];
  hint.value = "";
  extra.value = {
    isGovernment: row?.isGovernment ?? false,
    tenderCategory: row
      ? row.tenderCategory || row.winCategory
      : "P",
    bidDate: row?.bidDate,
    revealDate: row?.revealDate,
    competitorCount: row?.competitorCount,
    projectDescription: row?.projectDescription,
    regionCode: row?.regionCode,
    receivedDate: row?.receivedDate,
    replyMethod: row?.replyMethod,
    tenderSource: row?.tenderSource,
    remark: row?.remark,
  };

  api<Option[]>("tenders/owners")
    .then((data) => (owners.value = data))
    .catch(report);
  ownerUserId.value = row?.ownerUserId;
  tenderAmount.value = row?.tenderAmount;

  customer.value = row?.customerId;
  contract.value = row?.contractId;
  title.value = row?.title ?? "";

  deadline.value = row?.deadlineAt ?? "";
  customers.value = row ? [{ id: row.customerId, name: row.customerName }] : [];
  contracts.value = [];
}
function edit(row?: Tender) {
  prepareEditDraft(row);
  editing.value = true;
  if (!row) active.value = undefined;
}
function startInlineEdit() {
  if (!active.value) return;
  prepareEditDraft(active.value);
  tab.value = "base";
  inlineEditing.value = true;
}
async function open(id: number) {
  tab.value = "base";
  activeFiles.value = [];
  linkedQuotes.value = [];
  filesError.value = false;
  busy.value = true;
  try {
    active.value = await detail(id);
    void loadTenderFiles(id);
    void loadLinkedQuotes(active.value);
    void loadMrProgress(active.value.mrId);
    outcome.value = category.value = reason.value = "";
    panel.value = true;
  } catch (e) {
    report(e);
  } finally {
    busy.value = false;
  }
}
async function loadLinkedQuotes(row: TenderDetail) {
  const request = ++quoteLookup;
  if (!row.quotations.length) {
    linkedQuotes.value = [];
    quotesLoading.value = false;
    return;
  }
  quotesLoading.value = true;
  const quotes = await Promise.all(
    row.quotations.map(async (quote) => {
      try {
        const full = await quotationDetail(quote.id);
        const version =
          full.versions.find((item) => item.id === full.acceptedVersionId) ||
          full.versions.at(-1);
        return { ...quote, amount: version?.totalAmount ?? full.latestAmount };
      } catch {
        return quote;
      }
    }),
  );
  if (request === quoteLookup && active.value?.id === row.id) {
    linkedQuotes.value = quotes;
    quotesLoading.value = false;
  }
}
function openMrDialog() {
  mrRemark.value = active.value?.remark || "";
  mrStages.value = ["施工"];
  mrMaterials.value = [{ itemName: "", model: "", skuCode: "", qty: 1 }];
  mrDialog.value = true;
}
function submitMr() {
  act("mr", {
    items: mrMaterials.value.map((item) => ({
      ...item,
      itemName: item.itemName.trim(),
      model: item.model.trim() || undefined,
      skuCode: item.skuCode.trim() || undefined,
    })),
    stages: mrStages.value.map((stage) => stage.trim()),
  });
}
async function loadTenderFiles(id: number) {
  const seq = ++fileSequence;
  filesLoading.value = true;
  filesError.value = false;
  try {
    const links = await api<{ files?: { id: number; originalName: string }[] }>(
      "tenders/" + id + "/links",
    );
    if (seq === fileSequence) activeFiles.value = links.files || [];
  } catch {
    if (seq === fileSequence) filesError.value = true;
  } finally {
    if (seq === fileSequence) filesLoading.value = false;
  }
}
let mrProgressSequence = 0;
async function loadMrProgress(id?: number) {
  const seq = ++mrProgressSequence;
  mrProgress.value = undefined;
  if (!id) return;
  mrProgressLoading.value = true;
  try {
    const data = await api<NonNullable<typeof mrProgress.value>>("mrs/" + id);
    if (seq === mrProgressSequence && active.value?.mrId === id) mrProgress.value = data;
  } catch {
    if (seq === mrProgressSequence) mrProgress.value = undefined;
  } finally {
    if (seq === mrProgressSequence) mrProgressLoading.value = false;
  }
}
async function act(action: string, body?: unknown) {
  if (busy.value) return;
  busy.value = true;
  try {
    const id = action === "submit" ? bidTarget.value?.id : active.value?.id;
    if (action && !id) throw new Error("Tender action requires a target tender");
    if (action === "mr" && active.value && mrRemark.value.trim() !== (active.value.remark || ""))
      await api("tenders/" + active.value.id, "PUT", { remark: mrRemark.value.trim() });
    if (!action) {
      const fileIds = [];
      for (const f of attachments.value)
        if (f.raw) fileIds.push((await upload(f.raw)).id);
      body = { ...extra.value, ...(body as object), fileIds };
    }
    const result = await save(id, action, body);
    editing.value = bidding.value = resultDialog.value = inlineEditing.value = false;
    ElMessage.success(
      result.reused
        ? t("已复用原 MR", "已復用原 MR") + " " + result.mrNo
        : result.quoteNo || result.mrNo || t("已保存", "已儲存"),
    );
    await load();
    if (action === "submit") bidTarget.value = undefined;
    if (
      id &&
      (action !== "submit" || (panel.value && active.value?.id === id))
    ) {
      active.value = await detail(id);
      void loadMrProgress(active.value.mrId);
      if (action === "decide" && ["LOST", "CANCELLED", "NO_BID"].includes(active.value.status))
        tab.value = "base";
      void loadTenderFiles(id);
      if (action === "mr") mrDialog.value = false;
      if (
        action === "decide" &&
        outcome.value === "WON" &&
        active.value.contractId &&
        !active.value.quotations.length
      ) {
        const yes = await ElMessageBox.confirm(
          t(
            "立即创建关联报价？",
            "立即建立關聯報價？",
            "Create a linked quote now?",
          ),
        ).then(
          () => true,
          () => false,
        );
        if (yes) {
          await save(id, "quote");
          active.value = await detail(id);
          await load();
        }
      }
      outcome.value = category.value = reason.value = "";
      await loadLinkedQuotes(active.value);
    }
  } catch (e) {
    report(e);
  } finally {
    busy.value = false;
  }
}
function submit() {
  act("", {
    customerId: active.value ? undefined : customer.value,
    contractId: contract.value,
    title: title.value.trim(),
    isGovernment: extra.value.isGovernment,

    deadlineAt: deadline.value,
    ...(active.value
      ? {
          clearOwner: !ownerUserId.value,
          clearAmount: tenderAmount.value == null,
          clearRevealDate: !extra.value.revealDate,
          clearCompetitorCount: extra.value.competitorCount == null,
        }
      : {}),
    ownerUserId: ownerUserId.value,
    tenderAmount: tenderAmount.value,
  });
}
watch([size, source, owner, kind, area, q, status], () => (pageNo.value = 1));
let queryTimer: ReturnType<typeof setTimeout> | undefined;
watch(q, () => {
  pageNo.value = 1;
  if (queryTimer) clearTimeout(queryTimer);
  queryTimer = setTimeout(() => load(), 250);
});
onUnmounted(() => {
  if (queryTimer) clearTimeout(queryTimer);
});
const matching = computed(() =>
  rows.value.filter(
    (r) =>
      (!source.value || r.tenderSource === source.value) &&
      (!owner.value || r.ownerName === owner.value) &&
      (!kind.value || kind.value === (r.tenderCategory || r.winCategory)) &&
      (!area.value || area.value === r.regionCode),
  ),
);
const filtered = computed(() =>
  matching.value.filter((r) => !status.value || r.status === status.value),
);
</script>
<template>
  <section class="work-list">
    <div class="work-tabs-toolbar">
      <el-tabs v-model="status"
        ><el-tab-pane
          name=""
          :label="t('全部') + ' · ' + matching.length" /><el-tab-pane
          v-for="(label, key) in labels"
          :name="key"
          :label="
            label + ' · ' + matching.filter((x) => x.status === key).length
          "
      /></el-tabs>
      <div class="work-actions">
        <el-button v-if="write" @click="ocr = true">{{
          t("导入标书", "匯入標書", "Import tender")
        }}</el-button>
        <CsvExport
          name="标书"
          :rows="filtered"
          columns="标书号=tenderNo 标题=title 客户=customerName 合同=contractNo 负责人=ownerName 截止=deadlineAt 金额=tenderAmount 状态=status"
        />
        <el-button
          v-if="write"
          type="primary"
          :disabled="busy"
          @click="edit()"
          >{{ t("新建标书", "新建標書") }}</el-button
        >
      </div>
    </div>
    <div class="work-tools">
      <el-input
        v-model="q"
        clearable
        :placeholder="t('标书编号、标题或客户', '標書編號、標題或客戶', 'Tender no., title or customer')"
      />
      <el-select
        v-model="owner"
        clearable
        :placeholder="t('EC 负责人', 'EC 負責人', 'EC owner')"
        ><el-option
          v-for="o in [
            ...new Set(rows.map((x) => x.ownerName).filter(Boolean)),
          ]"
          :value="o!" /></el-select
      ><el-select
        v-model="source"
        clearable
        :placeholder="t('标书来源', '標書來源', 'Source')"
        ><el-option
          v-for="x in dict.TENDER_SOURCE"
          :value="x.itemCode"
          :label="t(x.nameCn, x.nameHk, x.itemCode)"
      /></el-select>
      <el-select
        clearable
        v-model="kind"
        :placeholder="t('类别', '類別', 'Category')"
        ><el-option
          v-for="x in ['P', 'M', 'MP']"
          :value="x"
          :label="categoryText(x)" /></el-select
      ><el-select
        v-model="area"
        clearable
        :placeholder="t('区域', '區域', 'Region')"
        ><el-option
          v-for="x in [
            ...new Set(rows.map((r) => r.regionCode).filter(Boolean)),
          ]"
          :value="x!" /></el-select
      ><el-button
        @click="
          q = kind = area = source = owner = status = '';
        "
        >{{ t("重置") }}</el-button
      >
    </div>
    <el-table
      :data="filtered.slice((pageNo - 1) * size, pageNo * size)"
      @row-click="(row: Tender) => open(row.id)"
    >
      <el-table-column :label="t('状态', '狀態')" min-width="105">
        <template #default="{ row }">
          <StatusTag tender :status="row.status">{{ labels[row.status] }}</StatusTag>
        </template>
      </el-table-column>
      <el-table-column
        prop="tenderNo"
        :label="t('标书编号', '標書編號', 'Tender No.')"
        min-width="170"
      />
      <el-table-column
        prop="title"
        :label="t('标题', '標題')"
        min-width="200"
      /><el-table-column
        prop="customerName"
        :label="t('客户', '客戶')"
        min-width="200"
      />
      <el-table-column
        prop="tenderAmount"
        :label="t('标书金额', '標書金額', 'Amount')"
        min-width="145"
      ><template #default="{ row }"><span class="tender-amount">{{ money(row.tenderAmount) }}</span></template></el-table-column
      ><el-table-column
        prop="receivedDate"
        :label="t('接标日', '接標日', 'Received')"
        width="105"
      min-width="115" />
      <el-table-column
        :label="t('截标时间', '截標時間', 'Deadline')"
        min-width="150"
        ><template #default="{ row }"
          >{{ dateTime(row.deadlineAt) }}
        </template></el-table-column
      ><el-table-column :label="t('距离截止日期', '距離截止日期', 'Days left')"
        min-width="115" ><template #default="{ row }"
          ><div
            v-if="row.status === 'PENDING_BID'"
            :style="{
              color:
                hours(row.deadlineAt) <= 24
                  ? 'var(--el-color-danger)'
                  : hours(row.deadlineAt) <= 120
                    ? 'var(--el-color-warning)'
                    : '',
            }"
          >
            {{
              hours(row.deadlineAt) <= 0
                ? t("已逾期", "已逾期", "Overdue")
                : Math.ceil(hours(row.deadlineAt) / 24) +
                  t(" 天", " 天", " days")
            }}
          </div></template
        ></el-table-column
      >
      <el-table-column
        prop="ownerName"
        :label="t('负责人', '負責人', 'Owner')"
      min-width="120" />
      <el-table-column
        :label="t('已发出报价编号', '已發出報價編號', 'Quote no.')"
        min-width="170"
        ><template #default="{ row }"
          ><el-button
            link
            v-if="row.linkedQuoteId"
            @click.stop="openEntity('quotes', row.linkedQuoteId)"
            >{{ row.quoteNo }}</el-button
          >{{ row.mrNo }}</template
        ></el-table-column
      >
      <el-table-column :label="t('操作')" width="150"
        fixed="right" min-width="150"><template #default="{ row }"
          ><div class="ec-table-actions">
            <el-button
              v-if="write && row.status === 'PENDING_BID'"
              link
              type="primary"
              @click.stop="bidForm(row as Tender)"
              >{{ t("回标", "回標", "Submit") }}</el-button
            ><el-button
              link
              :type="write && row.status === 'PENDING_BID' ? undefined : 'primary'"
              :class="{ 'ec-act-muted': write && row.status === 'PENDING_BID' }"
              @click.stop="open(row.id)"
              >{{ t("详情", "詳情", "Details") }}</el-button>
          </div></template
        ></el-table-column
      > </el-table
    ><el-pagination
      v-model:current-page="pageNo"
      layout="total,sizes,prev,pager,next"
      :total="filtered.length"
      v-model:page-size="size"
      :page-sizes="[5, 10, 20]"
    />
    <el-button v-if="more" :loading="loading" @click="load(true)">{{
      t("加载更多", "載入更多")
    }}</el-button>
  </section>
  <el-drawer
    v-model="panel"
    :title="active?.tenderNo"
    :size="drawerSize"
    :before-close="
      (done: () => void) => {
        if (!busy) done();
      }
    "
  >
    <template #header>
      <DetailDrawerHeader
        :title="active?.tenderNo || ''"
        :subtitle="active ? [active.customerName, active.contractNo].filter(Boolean).join(' · ') : ''"
        :status="active ? labels[active.status] || active.status : ''"
        :size-mode="detailSize"
        @cycle-size="cycleDetailSize"
      />
    </template>
    <template v-if="active">
      <el-tabs v-model="tab"
        ><el-tab-pane name="base" :label="t('基本信息', '基本資訊', 'Overview')"
          ><el-card
            v-if="inlineEditing"
            shadow="never"
            class="tender-detail-card"
            :header="t('标书基本资料', '標書基本資料', 'Tender details')"
          >
              <el-descriptions border :column="2" label-width="100px" class="tender-locked-details">
                <el-descriptions-item :label="t('标书编号', '標書編號', 'Tender no.')">{{ active.tenderNo }}</el-descriptions-item>
                <el-descriptions-item :label="t('状态', '狀態', 'Status')">{{ labels[active.status] || active.status }}</el-descriptions-item>
                <el-descriptions-item :label="t('客户与合同', '客戶與合約', 'Customer & contract')" :span="2">
                  {{ active.customerName }} · {{ active.contractNo || t("未绑定合同", "未綁定合約", "No contract") }}
                </el-descriptions-item>
              </el-descriptions>
              <el-form
                id="tender-inline-edit-form"
                class="tender-inline-edit"
                label-position="top"
                @submit.prevent="submit"
              >
                <div class="tender-inline-edit-grid">
                  <el-form-item required :label="t('标题', '標題', 'Title')" class="tender-inline-span-2">
                    <el-input v-model.trim="title" maxlength="200" />
                  </el-form-item>
                  <el-form-item required :label="t('项目类型', '項目類型', 'Project type')">
                    <el-select v-model="extra.isGovernment" style="width: 100%">
                      <el-option :value="false" :label="t('非政府项目', '非政府項目', 'Private')" />
                      <el-option :value="true" :label="t('政府项目', '政府項目', 'Government')" />
                    </el-select>
                  </el-form-item>
                  <el-form-item :label="t('类别', '類別', 'Category')">
                    <el-select v-model="extra.tenderCategory" style="width: 100%">
                      <el-option v-for="value in ['M', 'P', 'MP']" :key="value" :value="value" :label="categoryText(value)" />
                    </el-select>
                  </el-form-item>
                  <el-form-item :label="t('区域', '區域', 'Region')">
                    <el-select v-model="extra.regionCode" clearable style="width: 100%" @change="ownerUserId = undefined">
                      <el-option
                        v-if="extra.regionCode && !(dict.REGION || []).some((item) => item.itemCode === extra.regionCode || item.nameHk === extra.regionCode)"
                        :value="extra.regionCode"
                        :label="dictionaryText('REGION', extra.regionCode)"
                      />
                      <el-option
                        v-for="item in dict.REGION || []"
                        :key="item.itemCode"
                        :value="extra.regionCode === item.itemCode ? item.itemCode : item.nameHk"
                        :label="t(item.nameCn, item.nameHk, item.itemCode)"
                      />
                    </el-select>
                  </el-form-item>
                  <el-form-item :label="t('接标日期', '接標日期', 'Received date')">
                    <el-date-picker v-model="extra.receivedDate" value-format="YYYY-MM-DD" style="width: 100%" />
                  </el-form-item>
                  <el-form-item required :label="t('截标时间（香港）', '截標時間（香港）', 'Deadline (Hong Kong)')">
                    <el-date-picker
                      v-model="deadline"
                      type="datetime"
                      value-format="YYYY-MM-DDTHH:mm:ss"
                      :default-time="new Date(2000, 0, 1, 17)"
                      style="width: 100%"
                    />
                  </el-form-item>
                  <el-form-item :label="t('标书金额 HK$', '標書金額 HK$', 'Tender amount HK$')">
                    <el-input-number v-model="tenderAmount" :min="0" :precision="2" :controls="false" style="width: 100%" />
                  </el-form-item>
                  <el-form-item :label="t('投标日期', '投標日期', 'Bid date')">
                    <el-date-picker v-model="extra.bidDate" value-format="YYYY-MM-DD" style="width: 100%" />
                  </el-form-item>
                  <el-form-item :label="t('揭晓日期', '揭曉日期', 'Reveal date')">
                    <el-date-picker v-model="extra.revealDate" value-format="YYYY-MM-DD" style="width: 100%" />
                  </el-form-item>
                  <el-form-item :label="t('竞争对手数', '競爭對手數', 'Competitor count')">
                    <el-input-number v-model="extra.competitorCount" :min="0" :max="2147483647" :precision="0" :controls="false" style="width: 100%" />
                  </el-form-item>
                  <el-form-item :label="t('回标方式', '回標方式', 'Reply method')">
                    <el-select v-model="extra.replyMethod" clearable style="width: 100%">
                      <el-option v-for="item in dict.REPLY_METHOD || []" :key="item.itemCode" :value="item.itemCode" :label="t(item.nameCn, item.nameHk, item.itemCode)" />
                    </el-select>
                  </el-form-item>
                  <el-form-item :label="t('EC 负责人', 'EC 負責人', 'EC owner')">
                    <el-select v-model="ownerUserId" clearable filterable style="width: 100%">
                      <el-option
                        v-for="person in owners.filter((item) => !extra.regionCode || item.region === extra.regionCode || item.id === ownerUserId)"
                        :key="person.id"
                        :value="person.id"
                        :label="person.name"
                      />
                    </el-select>
                  </el-form-item>
                  <el-form-item :label="t('来源', '來源', 'Source')">
                    <el-select v-model="extra.tenderSource" clearable style="width: 100%">
                      <el-option v-for="item in dict.TENDER_SOURCE || []" :key="item.itemCode" :value="item.itemCode" :label="t(item.nameCn, item.nameHk, item.itemCode)" />
                    </el-select>
                  </el-form-item>
                  <el-form-item :label="t('项目描述', '項目描述', 'Project description')" class="tender-inline-span-2">
                    <el-input v-model.trim="extra.projectDescription" type="textarea" :rows="3" maxlength="2000" />
                  </el-form-item>
                  <el-form-item :label="t('备注', '備註', 'Notes')" class="tender-inline-span-2">
                    <el-input v-model.trim="extra.remark" type="textarea" :rows="3" maxlength="1000" />
                  </el-form-item>
                </div>
              </el-form>
          </el-card>
          <div v-else class="tender-detail-sections">
            <el-card
              v-for="section in detailSections"
              :key="section.key"
              shadow="never"
              class="tender-detail-card"
              :class="'tender-detail-card--' + section.key"
              :header="section.title"
            >
              <el-descriptions border :column="2" label-width="100px">
                <el-descriptions-item
                  v-for="item in section.items"
                  :key="item.label"
                  :label="item.label"
                  :span="item.span || 1"
                ><span :class="{ 'tender-amount': item.label === t('标书金额', '標書金額', 'Tender amount') || item.label === t('回标金额', '回標金額', 'Submitted amount') }">{{ item.value || "—" }}</span></el-descriptions-item>
              </el-descriptions>
              <div v-if="section.key === 'return'" class="tender-attachments">
                <strong>{{ t("附件列表", "附件列表", "Attachments") }}</strong>
                <span v-if="filesLoading">{{ t("加载中…", "載入中…", "Loading…") }}</span>
                <el-alert
                  v-else-if="filesError"
                  type="error"
                  :closable="false"
                  :title="t('附件读取失败', '附件讀取失敗', 'Could not load attachments')"
                />
                <el-empty v-else-if="!activeFiles.length" :image-size="48" :description="t('暂无附件', '暫無附件', 'No attachments')" />
                <div v-else class="tender-file-list">
                  <p v-for="file in activeFiles" :key="file.id">
                    <a :href="'/api/v1/files/' + file.id" download>{{ file.originalName }}</a>
                  </p>
                </div>
              </div>
            </el-card>
          </div>
        </el-tab-pane
        ><el-tab-pane
          v-if="!['LOST', 'CANCELLED', 'NO_BID'].includes(active.status)"
          name="quotes"
          :label="t('关联报价', '關聯報價', 'Quotes')"
        >
          <el-card shadow="never" class="tender-related-card">
            <template #header>
              <div class="tender-related-header">
                <div>
                  <h3>{{ t("关联报价", "關聯報價", "Linked quotes") }}</h3>
                  <p>{{ t("报价编号、金额与处理状态", "報價編號、金額與處理狀態", "Quote number, amount, and status") }}</p>
                </div>
                <el-button
                  v-if="write && active.status === 'WON'"
                  type="primary"
                  :loading="busy"
                  :disabled="!active.contractId || active.quotations.some((x) => x.status === 'WON')"
                  @click="act('quote')"
                >+ {{ t("发起关联报价", "發起關聯報價", "Start linked quote") }}</el-button>
              </div>
            </template>
            <el-table v-if="linkedQuotes.length" :data="linkedQuotes" row-key="id" stripe>
              <el-table-column
                prop="quoteNo"
                :label="t('报价号', '報價號', 'Quote no.')"
                min-width="170"
              />
              <el-table-column :label="t('金额', '金額', 'Amount')" width="150" align="right" min-width="150">
                <template #default="{ row }"><span class="tender-amount">{{ quoteMoney(row.amount) }}</span></template>
              </el-table-column>
              <el-table-column :label="t('状态', '狀態', 'Status')" min-width="130">
                <template #default="{ row }">
                  <StatusTag :status="row.status">{{ tracks[row.status] || row.status }}</StatusTag>
                </template>
              </el-table-column>
              <el-table-column :label="t('操作', '操作', 'Action')" width="110" align="right" fixed="right" min-width="110">
                <template #default="{ row }">
                  <div class="ec-table-actions">
                    <el-button link type="primary" @click="openEntity('quotes', row.id)">{{ t("详情", "詳情", "Details") }}</el-button>
                  </div>
                </template>
              </el-table-column>
            </el-table>
            <el-empty
              v-else-if="quotesLoading"
              :image-size="72"
              :description="t('正在读取关联报价…', '正在讀取關聯報價…', 'Loading linked quotes…')"
            />
            <el-empty
              v-else
              :image-size="72"
              :description="active.status === 'WON'
                ? t('尚未关联报价，可从右上角发起', '尚未關聯報價，可從右上角發起', 'No linked quote yet. Start one above.')
                : t('标书中标后可发起关联报价', '標書中標後可發起關聯報價', 'A linked quote can be started after the tender is won.')"
            />
          </el-card>
        </el-tab-pane
        ><el-tab-pane
          v-if="!['LOST', 'CANCELLED', 'NO_BID'].includes(active.status)"
          name="mr"
          :label="t('材料准备', '材料準備', 'Material preparation')"
        >
          <el-card shadow="never" class="tender-related-card">
            <template #header>
              <div class="tender-related-header">
                <div>
                  <h3>{{ t("材料准备", "材料準備", "Material preparation") }}</h3>
                  <p>
                    {{ t("中标类别", "中標類別") }} ·
                    {{ active.winCategory === "MP" ? "M+P" : active.winCategory || "—" }}
                  </p>
                </div>
                <el-button
                  v-if="write && active.status === 'WON' && !active.mrNo"
                  type="primary"
                  @click="openMrDialog"
                >+ {{ t("申料 MR", "申料 MR", "Request MR") }}</el-button>
              </div>
            </template>
            <div v-if="active.status === 'WON' && active.mrNo" class="tender-mr-list">
              <el-card shadow="never" class="tender-mr-card">
                <div class="tender-mr-card-head">
                  <div>
                    <small>{{ t("已关联材料单", "已關聯材料單", "Linked material request") }}</small>
                    <EntityLink module="warehouse" :id="active.mrId" :number="active.mrNo" />
                  </div>
                  <el-tag v-if="active.reused" type="success">{{ t("已复用原 MR", "已復用原 MR", "Reused existing MR") }}</el-tag>
                </div>
                <div v-if="active.stages?.length" class="tender-stage-list">
                  <div v-for="stage in active.stages" :key="stage.id" class="tender-stage-row">
                    <span>{{ stage.name }}</span>
                    <StatusTag :status="stage.status">{{ tracks[stage.status] || stage.status }}</StatusTag>
                  </div>
                </div>
                <el-empty v-else :image-size="56" :description="t('尚未建立施工阶段', '尚未建立施工階段', 'No stages yet')" />
                <div v-if="mrProgressLoading" class="tender-material-progress-loading">
                  {{ t("正在读取采购与出库记录…", "正在讀取採購與出庫記錄…", "Loading purchasing and issue records…") }}
                </div>
                <template v-else-if="mrProgress">
                  <section class="tender-material-progress">
                    <h4>{{ t("采购 / PO", "採購 / PO", "Purchasing / POs") }}</h4>
                    <el-empty
                      v-if="!mrProgress.pos?.length"
                      :image-size="48"
                      :description="t('暂无采购单', '暫無採購單', 'No purchase orders')"
                    />
                    <div v-else class="tender-material-progress-list">
                      <div v-for="po in mrProgress.pos" :key="po.id" class="tender-material-progress-row">
                        <EntityLink module="warehouse" :id="po.id" :number="po.poNo" tab="po" />
                        <span>{{ po.supplierName || "—" }}</span>
                        <StatusTag :status="po.status">{{ po.status }}</StatusTag>
                        <span>{{ po.progress || "—" }}</span>
                        <span>{{ po.expectedDate || "—" }}</span>
                      </div>
                    </div>
                  </section>
                  <section class="tender-material-progress">
                    <h4>{{ t("出库与领料", "出庫與領料", "Outbound and issued materials") }}</h4>
                    <el-empty
                      v-if="!mrProgress.releases?.length"
                      :image-size="48"
                      :description="t('暂无出库记录', '暫無出庫記錄', 'No outbound records')"
                    />
                    <div v-else class="tender-material-progress-list">
                      <div v-for="batch in mrProgress.releases" :key="batch.id" class="tender-material-release">
                        <strong>{{ batch.batchNo }}</strong>
                        <span>{{ active.stages?.find((stage) => stage.id === batch.stageId)?.name || t("施工阶段", "施工階段") }}</span>
                        <span>{{ t("放行", "放行") }} {{ batch.releasedAt?.replace("T", " ").slice(0, 16) || "—" }}</span>
                        <p v-for="(line, lineIndex) in batch.lines" :key="lineIndex">
                          {{ line.itemName || t("物料", "物料") }} · {{ t("放行", "放行") }} {{ line.releasedQty }} · {{ t("已领", "已領") }} {{ line.issuedQty }}
                          <small v-for="(issue, issueIndex) in line.issues" :key="issueIndex">
                            {{ issue.issuedAt?.replace("T", " ").slice(0, 16) }} × {{ issue.issuedQty }}
                            <span v-if="issue.returns?.length"> · {{ t("退回", "退回") }} {{ issue.returns.reduce((sum, entry) => sum + entry.returnedQty, 0) }}</span>
                          </small>
                        </p>
                      </div>
                    </div>
                  </section>
                </template>
                <el-alert
                  v-else-if="active.mrId"
                  class="tender-gated-hint"
                  type="info"
                  :closable="false"
                  :title="t('采购与出库明细暂不可读取', '採購與出庫明細暫不可讀取', 'Purchasing and outbound details are unavailable')"
                />
              </el-card>
            </div>
            <el-empty
              v-else-if="active.status === 'WON'"
              :image-size="72"
              :description="t('尚未关联 MR。点击右上角按钮，按施工阶段填写物料后提交。', '尚未關聯 MR。點擊右上角按鈕，按施工階段填寫物料後提交。', 'No MR linked yet. Use the button above to enter stages and materials.')"
            />
            <el-alert
              v-else
              class="tender-gated-hint"
              type="info"
              :closable="false"
              :title="t('标书中标后方可发起备料与后续交付', '標書中標後方可發起備料與後續交付', 'Material preparation and follow-up delivery can start after the tender is won.')"
            />
          </el-card>
        </el-tab-pane
        ><el-tab-pane
          v-if="!['LOST', 'CANCELLED', 'NO_BID'].includes(active.status)"
          name="orders"
          :label="t('关联工单', '關聯工單', 'Orders')"
          ><div class="tender-orders-tab">
            <el-alert
              v-if="active.status !== 'WON'"
              class="tender-gated-hint"
              type="info"
              :closable="false"
              :title="t('标书中标后方可发起备料与后续交付', '標書中標後方可發起備料與後續交付', 'Material preparation and follow-up delivery can start after the tender is won.')"
            />
            <BusinessLinks
              :record="active"
              kind="orders"
              :path="'tenders/' + active.id"
            />
          </div>
        </el-tab-pane
        ><el-tab-pane
          name="history"
          :label="t('操作日志', '操作日誌', 'History')"
          ><BusinessLinks
            :record="active"
            kind="history"
            :path="'tenders/' + active.id" /></el-tab-pane></el-tabs></template
    ><template #footer>
      <div
        v-if="active && write && ['PENDING_BID', 'SUBMITTED', 'WON'].includes(active.status)"
        class="tender-drawer-footer"
      >
        <template v-if="inlineEditing">
          <el-button :disabled="busy" @click="inlineEditing = false">{{ t("取消", "取消", "Cancel") }}</el-button>
          <el-button
            class="tender-drawer-save"
            type="primary"
            :loading="busy"
            :disabled="!title.trim() || !deadline"
            @click="submit"
          >{{ t("保存", "儲存", "Save") }}</el-button>
        </template>
        <template v-else>
          <el-button :disabled="busy" @click="startInlineEdit">{{ t("编辑", "編輯", "Edit") }}</el-button>
          <div class="tender-drawer-footer-main">
            <el-button
              v-if="active.status === 'PENDING_BID'"
              type="primary"
              :disabled="busy"
              @click="bidForm(active)"
            >{{ t("回标", "回標", "Submit bid") }}</el-button>
            <el-button
              v-else-if="active.status === 'SUBMITTED'"
              type="primary"
              :disabled="busy"
              @click="openResultDialog"
            >{{ t("登记结果", "登記結果", "Register result") }}</el-button>
          </div>
        </template>
      </div>
    </template>
  </el-drawer>
  <el-dialog
    v-model="resultDialog"
    class="ec-dialog-sm tender-result-dialog"
    append-to-body
    destroy-on-close
    :title="t('登记投标结果', '登記投標結果', 'Register bid result')"
    :close-on-click-modal="!busy"
    :close-on-press-escape="!busy"
    :show-close="!busy"
  >
    <el-form label-position="top">
      <el-form-item required :label="t('结果', '結果', 'Result')">
        <el-select v-model="outcome" style="width: 100%">
          <el-option
            v-for="code in results"
            :key="code"
            :value="code"
            :label="labels[code]"
          />
        </el-select>
      </el-form-item>
      <el-form-item
        v-if="outcome === 'WON' && active && !active.tenderCategory"
        required
        :label="t('中标类别', '中標類別', 'Award category')"
      >
        <el-select v-model="category" style="width: 100%">
          <el-option
            v-for="c in ['P', 'M', 'MP']"
            :key="c"
            :value="c"
            :label="c === 'MP' ? 'M+P' : c"
          />
        </el-select>
      </el-form-item>
      <el-form-item
        v-else-if="outcome && outcome !== 'WON'"
        :label="t('归档原因（选填）', '歸檔原因（選填）', 'Close reason (optional)')"
      >
        <el-input v-model="reason" type="textarea" :rows="3" maxlength="500" />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button
        type="primary"
        :disabled="!outcome || (outcome === 'WON' && !active?.tenderCategory && !category)"
        :loading="busy"
        @click="act('decide', {
          status: outcome,
          winCategory: outcome === 'WON' ? active?.tenderCategory || category : undefined,
          closeReason: reason,
        })"
      >{{ t("确认结果", "確認結果", "Confirm result") }}</el-button>
    </template>
  </el-dialog>
  <el-dialog
    v-model="mrDialog"
    class="ec-dialog-lg tender-mr-dialog"
    append-to-body
    destroy-on-close
    top="4vh"
    :title="t('申请材料单 MR', '申請材料單 MR', 'Apply for material request')"
    :close-on-click-modal="!busy"
    :close-on-press-escape="!busy"
    :show-close="!busy"
  >
    <el-form
      id="tender-mr-form"
      class="tender-mr-form"
      label-position="top"
      @submit.prevent="submitMr"
    >
      <el-card v-if="active" shadow="never" class="tender-mr-summary">
        <template #header>{{ t("标书基础信息", "標書基本資料", "Tender details") }}</template>
        <el-descriptions :column="2" border size="small">
          <el-descriptions-item :label="t('标书编号', '標書編號', 'Tender no.')">{{ active.tenderNo }}</el-descriptions-item>
          <el-descriptions-item :label="t('客户与合同', '客戶與合約', 'Customer & contract')">
            {{ active.customerName }} · {{ active.contractNo || t("未绑定合同", "未綁定合約", "No contract") }}
          </el-descriptions-item>
          <el-descriptions-item :label="t('标题', '標題', 'Title')" :span="2">{{ active.title }}</el-descriptions-item>
        </el-descriptions>
      </el-card>
      <el-form-item class="tender-mr-note" :label="t('MR 备注（选填）', 'MR 備註（選填）', 'MR note (optional)')">
        <el-input
          v-model.trim="mrRemark"
          maxlength="200"
          :placeholder="t('填写简短备注', '填寫簡短備註', 'Add a short note')"
        />
        <small>{{ t("保存到标书通用备注字段", "儲存至標書通用備註欄位", "Saved to the tender shared notes field") }}</small>
      </el-form-item>
      <section class="tender-mr-section">
        <div class="tender-mr-section-heading">
          <div>
            <h3>{{ t("施工阶段", "施工階段", "Work stages") }}</h3>
            <p>{{ t("按阶段备料放行，可按需新增阶段", "按階段備料放行，可按需新增階段", "Release materials by stage; add stages as needed") }}</p>
          </div>
          <el-button @click="mrStages.push('')">+ {{ t("新增阶段", "新增階段", "Add stage") }}</el-button>
        </div>
        <div v-for="(_, index) in mrStages" :key="'mr-stage-' + index" class="tender-mr-stage-row">
          <span class="tender-mr-stage-number">{{ index + 1 }}</span>
          <el-input v-model.trim="mrStages[index]" maxlength="120" :placeholder="t('阶段名称', '階段名稱', 'Stage name')" />
          <el-button
            v-if="mrStages.length > 1"
            link
            type="danger"
            @click="mrStages.splice(index, 1)"
          >{{ t("移除", "移除", "Remove") }}</el-button>
        </div>
      </section>
      <section class="tender-mr-section">
        <div class="tender-mr-section-heading">
          <div>
            <h3>{{ t("需求物料", "需求物料", "Required materials") }}</h3>
            <p>{{ t("填写品名、型号、SKU 与数量", "填寫品名、型號、SKU 與數量", "Enter item, model, SKU, and quantity") }}</p>
          </div>
          <el-button @click="mrMaterials.push({ itemName: '', model: '', skuCode: '', qty: 1 })">+ {{ t("新增物料", "新增物料", "Add item") }}</el-button>
        </div>
        <el-table :data="mrMaterials" border size="small" class="tender-mr-materials">
          <el-table-column :label="t('品名 *', '品名 *', 'Item name *')" min-width="180">
            <template #default="{ row }"><el-input v-model.trim="row.itemName" maxlength="200" /></template>
          </el-table-column>
          <el-table-column :label="t('规格型号', '規格型號', 'Model')" min-width="150">
            <template #default="{ row }"><el-input v-model.trim="row.model" maxlength="120" /></template>
          </el-table-column>
          <el-table-column :label="t('SKU（选填）', 'SKU（選填）', 'SKU (optional)')" min-width="130">
            <template #default="{ row }"><el-input v-model.trim="row.skuCode" maxlength="80" /></template>
          </el-table-column>
          <el-table-column :label="t('需求数量 *', '需求數量 *', 'Required qty *')" width="150">
            <template #default="{ row }"><el-input-number v-model="row.qty" :min="0.001" :precision="3" :controls="false" /></template>
          </el-table-column>
          <el-table-column :label="t('操作', '操作', 'Action')" width="100" align="center">
            <template #default="{ $index }">
              <el-button link type="danger" :disabled="mrMaterials.length < 2" @click="mrMaterials.splice($index, 1)">
                {{ t("移除", "移除", "Remove") }}
              </el-button>
            </template>
          </el-table-column>
        </el-table>
      </section>
    </el-form>
    <template #footer>
      <el-button
        type="primary"
        native-type="submit"
        form="tender-mr-form"
        :loading="busy"
        :disabled="!mrStages.length || mrStages.some((stage) => !stage.trim()) || !mrMaterials.length || mrMaterials.some((item) => !item.itemName.trim() || !(item.qty > 0))"
      >{{ t("提交材料单 MR", "提交材料單 MR", "Submit MR") }}</el-button>
    </template>
  </el-dialog>
  <el-dialog
    v-model="bidding"
    class="ec-dialog-md tender-bid-dialog"
    append-to-body
    destroy-on-close
    top="6vh"
    :title="t('回标', '回標', 'Submit bid')"
    :close-on-click-modal="!busy"
    :close-on-press-escape="!busy"
    :show-close="!busy"
  >
    <el-card v-if="bidTarget" shadow="never" class="tender-bid-summary">
      <template #header>{{ t("标书基本信息", "標書基本資料", "Tender details") }}</template>
      <el-descriptions :column="2" border size="small">
        <el-descriptions-item :label="t('标书编号', '標書編號', 'Tender no.')">{{ bidTarget.tenderNo }}</el-descriptions-item>
        <el-descriptions-item :label="t('截标时间', '截標時間', 'Deadline')">{{ dateTime(bidTarget.deadlineAt) }}</el-descriptions-item>
        <el-descriptions-item :label="t('标题', '標題', 'Title')" :span="2">{{ bidTarget.title }}</el-descriptions-item>
        <el-descriptions-item :label="t('客户与合同', '客戶與合約', 'Customer & contract')" :span="2">
          {{ bidTarget.customerName }} · {{ bidTarget.contractNo || t("未绑定合同", "未綁定合約", "No contract") }}
        </el-descriptions-item>
        <el-descriptions-item :label="t('原标书金额', '原標書金額', 'Original tender amount')" :span="2">
          <span class="tender-amount">{{ money(bidTarget.tenderAmount) }}</span>
        </el-descriptions-item>
      </el-descriptions>
    </el-card>
    <el-form id="tender-bid-form" class="tender-bid-form" label-position="top" @submit.prevent="act('submit', bid)">
      <el-form-item :label="t('回标日期', '回標日期', 'Reply date')">
        <el-date-picker v-model="bid.replyDate" value-format="YYYY-MM-DD" style="width: 100%" />
      </el-form-item>
      <el-form-item :label="t('回标金额', '回標金額', 'Amount')">
        <el-input-number v-model="bid.submittedAmount" :min="0" :precision="2" style="width: 100%" />
      </el-form-item>
      <el-form-item :label="t('回执号', '回執號', 'Receipt')">
        <el-input v-model="bid.receiptNo" maxlength="80" />
      </el-form-item>
      <el-form-item :label="t('备注', '備註', 'Note')" class="tender-bid-note">
        <el-input v-model="bid.submissionNote" type="textarea" :rows="2" maxlength="500" />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button type="primary" native-type="submit" form="tender-bid-form" :loading="busy">
        {{ t("确认回标", "確認回標", "Confirm bid") }}
      </el-button>
    </template>
  </el-dialog>
  <el-dialog
    v-model="editing"
    class="ec-dialog-lg"
    append-to-body
    destroy-on-close
    top="5vh"
    :close-on-click-modal="!busy"
    :close-on-press-escape="!busy"
    :show-close="!busy"
    :title="active ? t('编辑标书', '編輯標書') : t('新建标书', '新建標書')"
  >
    <el-form class="tender-edit" label-position="top" @submit.prevent="submit"
      ><el-card
        shadow="never"
        :header="t('基本信息', '基本資訊', 'Basic information')"
        ><div v-if="hint">
          {{ t("请核对客户", "請核對客戶", "Verify customer") }} · {{ hint }}
        </div>
        <el-form-item required :label="t('客户', '客戶', 'Customer')"
          ><div class="tender-customer-line"
            ><el-select
              v-model="customer"
              :disabled="!!active"
              filterable
              remote
              :remote-method="(s: string) => find(s)"
              @change="matchCustomer()"
              ><el-option
                v-for="x in customers"
                :key="x.id"
                :value="x.id"
                :label="x.name + ' #' + x.id" /></el-select
            ><el-button
              v-if="!active"
              type="primary"
              plain
              :icon="Search"
              :aria-label="t('选择客户', '選擇客戶', 'Choose customer')"
              :title="t('选择客户', '選擇客戶', 'Choose customer')"
              @click="showCustomerPicker()"
            /></div
        ></el-form-item>
        <el-form-item :label="t('合同（可后补）', '合同（可後補）')"
          ><el-select
            v-model="contract"
            :disabled="!customer || !!active?.contractId"
            clearable
            filterable
            remote
            :remote-method="(s: string) => find(s, true)"
            ><el-option
              v-for="x in contracts"
              :key="x.id"
              :value="x.id"
              :label="x.name" /></el-select
        ></el-form-item>
        <el-form-item :label="t('EC 负责人', 'EC 負責人')"
          ><el-select filterable clearable v-model="ownerUserId"
            ><el-option
              v-for="o in owners.filter(
                (x) =>
                  !extra.regionCode ||
                  x.region === extra.regionCode ||
                  x.id === ownerUserId,
              )"
              :key="o.id"
              :value="o.id"
              :label="o.name" /></el-select
        ></el-form-item>
        <el-form-item :label="t('标书金额 HK$', '標書金額 HK$')"
          ><el-input-number
            v-model="tenderAmount"
            :min="0"
            :precision="2"
            :controls="false"
        /></el-form-item> </el-card
      ><el-card
        shadow="never"
        :header="t('标书信息', '標書資訊', 'Tender information')"
        ><el-form-item required :label="t('标题', '標題')"
          ><el-input v-model="title" maxlength="200"
        /></el-form-item>
        <el-form-item
          required
          :label="t('截标时间（香港）', '截標時間（香港）')"
          ><el-date-picker
            v-model="deadline"
            type="datetime"
            value-format="YYYY-MM-DDTHH:mm:ss"
            :default-time="new Date(2000, 0, 1, 17)"
        /></el-form-item>
        <el-form-item :label="t('类别', '類別', 'Category')"
          ><el-radio-group v-model="extra.tenderCategory"
            ><el-radio border v-for="v in ['M', 'P', 'MP']" :value="v">{{
              v === "MP" ? "M+P" : v
            }}</el-radio></el-radio-group
          ></el-form-item
        >
        <el-form-item :label="t('接标日', '接標日', 'Received')"
          ><el-date-picker
            v-model="extra.receivedDate"
            value-format="YYYY-MM-DD"
        /></el-form-item>
        <el-form-item :label="t('投标日期', '投標日期', 'Bid date')"
          ><el-date-picker
            value-format="YYYY-MM-DD"
            v-model="extra.bidDate" /></el-form-item>
        <el-form-item :label="t('揭晓日期', '揭曉日期', 'Reveal date')">
          <el-date-picker v-model="extra.revealDate" value-format="YYYY-MM-DD" />
        </el-form-item>
        <el-form-item :label="t('竞争对手数', '競爭對手數', 'Competitor count')">
          <el-input-number v-model="extra.competitorCount" :min="0" :max="2147483647" :precision="0" />
        </el-form-item></el-card
      ><el-card
        shadow="never"
        :header="t('关联信息', '關聯資訊', 'Related information')"
        ><el-form-item :label="t('区域', '區域', 'Region')"
          ><el-select
            v-model="extra.regionCode"
            @change="ownerUserId = undefined"
            ><el-option
              v-for="x in dict.REGION"
              :value="x.nameHk"
              :label="
                t(x.nameCn, x.nameHk, x.nameHk)
              " /></el-select></el-form-item
        ><el-form-item :label="t('来源', '來源')"
          ><el-select v-model="extra.tenderSource"
            ><el-option
              v-for="x in dict.TENDER_SOURCE"
              :value="x.itemCode"
              :label="
                t(x.nameCn, x.nameHk, x.itemCode)
              " /></el-select></el-form-item
        ><el-form-item :label="t('回标方式', '回標方式', 'Reply method')"
          ><el-select v-model="extra.replyMethod"
            ><el-option
              v-for="x in dict.REPLY_METHOD"
              :value="x.itemCode"
              :label="
                t(x.nameCn, x.nameHk, x.itemCode)
              " /></el-select></el-form-item
        ><el-form-item :label="t('项目描述', '項目描述', 'Description')"
          ><el-input
            type="textarea"
            v-model="extra.projectDescription"
            maxlength="2000" /></el-form-item></el-card
      ><el-card
        shadow="never"
        :header="t('备注与附件', '備註與附件', 'Notes & files')"
        ><el-form-item :label="t('备注', '備註')"
          ><el-input v-model="extra.remark" maxlength="1000" /></el-form-item
        ><el-upload
          drag
          multiple
          :auto-upload="false"
          accept=".pdf,.png,.jpg,.jpeg"
          v-model:file-list="attachments"
          >{{
            t("其他相关文件", "其他相關文件", "Other supporting files")
          }}</el-upload
        >
      </el-card></el-form
    >
    <template #footer
      ><el-button
        type="primary"
        :loading="busy"
        :disabled="!customer || !title.trim() || !deadline"
        @click="submit"
        >{{ t("保存", "儲存") }}</el-button
      ></template
    >
  </el-dialog>
  <el-dialog
    v-model="ocr"
    width="480px"
    :title="t('导入标书', '匯入標書', 'Import tender')"
    ><el-upload
      drag
      :disabled="busy"
      :auto-upload="false"
      :show-file-list="false"
      accept=".pdf,.jpg,.jpeg,.png"
      :on-change="scan"
      >{{
        t(
          "拖入文件，识别后请核对",
          "拖入檔案，識別後請核對",
          "Drop a PDF or image, then verify the fields",
        )
      }}</el-upload
    ></el-dialog
  >
  <CustomerPickerModal
    v-model="customerPickerVisible"
    :customers="pickerCustomers"
    :areas="pickerAreas"
    @select="chooseCustomer"
  />
</template>
<style scoped>
.tender-edit {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
.tender-edit :deep(.el-form-item.is-required .el-form-item__label::before) {
  color: var(--el-color-danger);
}
.tender-customer-line {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  width: 100%;
}
.tender-customer-line .el-select {
  min-width: 0;
  flex: 1;
}
.tender-customer-line > .el-button {
  height: 32px;
}
.tender-detail-card {
  margin: 12px 0;
}
.tender-detail-sections {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
}
.tender-detail-sections .tender-detail-card {
  min-width: 0;
  margin: 0;
}
.tender-attachments {
  display: grid;
  gap: 8px;
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid var(--ec-border);
}
.tender-attachments > strong {
  color: var(--ec-ink);
  font-size: 13px;
}
.tender-detail-card :deep(.el-descriptions__label) {
  min-width: 100px;
  white-space: nowrap;
}
.tender-detail-card :deep(.el-descriptions__content) {
  overflow-wrap: anywhere;
}
.tender-drawer-header {
  display: flex;
  align-items: center;
  gap: 14px;
  width: 100%;
  min-width: 0;
}
.tender-drawer-title {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.tender-material-progress {
  margin-top: 18px;
  padding-top: 14px;
  border-top: 1px solid var(--el-border-color-lighter);
}
.tender-material-progress h4 {
  margin: 0 0 10px;
  color: var(--ec-ink, #24343d);
}
.tender-material-progress-list {
  display: grid;
  gap: 8px;
}
.tender-material-progress-row,
.tender-material-release {
  display: grid;
  grid-template-columns: minmax(90px, 1fr) minmax(120px, 1.5fr) auto auto auto;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
}
.tender-material-release {
  grid-template-columns: minmax(90px, 1fr) minmax(100px, 1fr) minmax(160px, 2fr);
}
.tender-material-release p {
  grid-column: 1 / -1;
  margin: 0;
  color: var(--ec-muted, #74838b);
}
.tender-material-release small {
  display: block;
  margin: 4px 0 0 12px;
}
.tender-material-progress-loading {
  margin-top: 14px;
  color: var(--ec-muted, #74838b);
}
.tender-drawer-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
}
.tender-drawer-footer-main {
  display: flex;
  gap: 8px;
  margin-left: auto;
}
.tender-locked-details {
  margin-bottom: 14px;
}
.tender-inline-edit {
  margin-top: 16px;
}
.tender-inline-edit-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 16px;
}
.tender-inline-edit-grid .el-form-item {
  min-width: 0;
}
.tender-inline-span-2 {
  grid-column: 1 / -1;
}
.tender-gated-hint {
  border-color: color-mix(in srgb, var(--el-color-info) 20%, white);
  background: color-mix(in srgb, var(--el-color-info) 7%, white);
}
.tender-orders-tab {
  display: grid;
  gap: 12px;
}
.tender-bid-summary {
  margin-bottom: 16px;
  border-color: var(--ec-border);
  background: var(--ec-surface);
}
.tender-bid-summary :deep(.el-card__header) {
  padding: 12px 16px;
  color: var(--ec-ink);
  font-weight: 600;
}
.tender-bid-summary :deep(.el-descriptions__label) {
  white-space: nowrap;
}
.tender-bid-form {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 16px;
}
.tender-bid-form .el-form-item {
  min-width: 0;
}
.tender-bid-note {
  grid-column: 1 / -1;
}
.tender-related-card {
  margin: 8px 0 16px;
  background: var(--ec-surface);
}
.tender-related-header,
.tender-mr-section-heading,
.tender-mr-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
}
.tender-related-header h3,
.tender-mr-section-heading h3 {
  margin: 0;
  color: var(--ec-ink);
  font-size: 15px;
}
.tender-related-header p,
.tender-mr-section-heading p {
  margin: 4px 0 0;
  color: var(--ec-muted);
  font-size: 12px;
}
.tender-related-card :deep(.el-card__body) {
  padding-top: 8px;
}
.tender-mr-list {
  display: grid;
  gap: 12px;
}
.tender-mr-card {
  border-color: var(--ec-border);
  background: var(--ec-surface);
}
.tender-mr-card-head small {
  display: block;
  margin-bottom: 5px;
  color: var(--ec-muted);
  font-size: 12px;
}
.tender-stage-list {
  display: grid;
  gap: 8px;
  margin-top: 16px;
}
.tender-stage-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 12px;
  border: 1px solid var(--ec-border);
  border-radius: 8px;
  background: var(--ec-canvas);
}
.tender-mr-form {
  display: grid;
  gap: 14px;
}
.tender-mr-summary { margin-bottom: 2px; }
.tender-mr-note { margin: 0; }
.tender-mr-note small {
  display: block;
  width: 100%;
  margin-top: 4px;
  color: var(--ec-muted);
  font-size: 12px;
}
.tender-mr-section {
  display: grid;
  gap: 8px;
}
.tender-mr-stage-row {
  display: grid;
  grid-template-columns: 32px minmax(0, 1fr) auto;
  align-items: center;
  gap: 8px;
}
.tender-mr-stage-number {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: var(--ec-brand-soft);
  color: var(--ec-brand-text);
  font-size: 12px;
  font-weight: 600;
}
.tender-mr-materials { width: 100%; }
.tender-mr-materials :deep(.el-input-number) {
  width: 100%;
}
.tender-mr-materials :deep(.el-input__wrapper),
.tender-mr-materials :deep(.el-input-number .el-input__wrapper) {
  min-height: 32px;
}
.tender-mr-stage-row > .el-input {
  min-width: 0;
}
.tender-mr-dialog :deep(.el-dialog__body) {
  max-height: min(68vh, 680px);
  overflow-y: auto;
}
.tender-mr-dialog :deep(.el-dialog__footer) {
  position: sticky;
  bottom: 0;
  z-index: 1;
  background: var(--ec-surface);
}
.tender-amount {
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.tender-edit .el-radio {
  margin-right: 8px;
}
.tools {
  display: flex;
  gap: 12px;
  align-items: center;
  flex-wrap: wrap;
  margin-bottom: 18px;
}
.tools .el-input {
  max-width: 300px;
}
.tools .el-select {
  width: 160px;
}
.tools .el-button {
  margin: 0;
}
.work-tools .el-input,
.work-tools .el-select,
.work-tools .el-date-editor,
.work-tools .el-input-number {
  margin: 0;
  vertical-align: middle;
}
.el-form {
  margin-top: 18px;
}
.el-textarea,
.el-input {
  margin-bottom: 10px;
}
.tools .el-input,
.el-form-item .el-input {
  margin: 0;
}
h3,
p {
  overflow-wrap: anywhere;
}
@media (max-width: 760px) {
  .tender-edit {
    grid-template-columns: minmax(0, 1fr);
  }
  .tender-drawer-header {
    gap: 8px;
  }
  .tender-material-progress-row,
  .tender-material-release {
    grid-template-columns: minmax(0, 1fr);
    gap: 5px;
  }
  .tender-material-release p {
    grid-column: auto;
  }
  .tender-related-header,
  .tender-mr-section-heading {
    align-items: flex-start;
    flex-direction: column;
  }
  .tender-mr-stage-row { grid-template-columns: 28px minmax(0, 1fr) auto; }
  .tender-bid-form,
  .tender-inline-edit-grid {
    grid-template-columns: minmax(0, 1fr);
  }
  .tender-bid-note {
    grid-column: auto;
  }
  .tender-inline-span-2 {
    grid-column: auto;
  }
}
</style>
