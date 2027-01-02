<script setup lang="ts">
import CsvExport from "../components/CsvExport.vue";
import EntityLink from "../components/EntityLink.vue";
import OperationLog, { type OperationLogRow } from "../components/OperationLog.vue";
import DetailDrawerHeader, {
  drawerWidthOf,
  type DrawerSizeMode,
} from "../components/DetailDrawerHeader.vue";
import SupplierPickerModal, {
  type SupplierPickerChoice,
} from "../components/SupplierPickerModal.vue";
import {
  route,
  openEntity,
  syncDrawer,
  onPageRefresh,
  warehouseMrApplicationTitle,
  type Related,
} from "../navigation";
import StatusTag from "../../../shared/StatusTag.vue";
import ECPrintLetterhead from "../components/ECPrintLetterhead.vue";
import { watch, ref, computed, onMounted } from "vue";
import {
  ElPagination,
  ElDatePicker,
  ElMessageBox,
  ElDrawer,
  ElCard,
  ElIcon,
  ElEmpty,
  ElCheckbox,
  ElButton,
  ElRadioGroup,
  ElRadioButton,
  ElInput,
  ElInputNumber,
  ElSelect,
  ElOption,
  ElTable,
  ElTableColumn,
  ElTabs,
  ElTabPane,
  ElSteps,
  ElStep,
  ElTag,
  ElTooltip,
  ElForm,
  ElFormItem,
  ElDialog,
  ElMessage,
} from "element-plus";
import { api } from "../../../shared/api";
import { simple, t } from "../language";
import {
  label as orderStatusLabel,
  type Task as DispatchTask,
} from "../../../shared/field";
import type {
  Notice,
  Issue,
  Balance,
  Mr,
  Demand,
  Detail,
  PoLine,
  StockLot,
  StockMovement,
} from "../types/warehouse";
type MrListRow = Mr & {
  manualContractId?: number;
  manualType?: string;
  contractNo?: string;
  customerName?: string;
  itemCount?: number;
  orderNos?: string;
};
type MrDetail = Detail & {
  manualContractId?: number;
  manualType?: string;
  remark?: string | null;
  note?: string | null;
};
type MrMetadata = { type: string; source: string; site: string };
type KitRow = {
  mrId: number;
  stageId: number;
  mrNo: string;
  batchNo: string;
  stageName: string;
  releasedAt: string;
  releasedQty: number;
  issuedQty: number;
  returnedQty: number;
  customerName?: string;
  orderNo?: string;
  workOrderNo?: string;
  materialName?: string;
  itemName?: string;
  skuCode?: string;
  unit?: string;
};
type MrIssueRow = {
  stageId: number;
  mrLineId: number;
  batchIds: number[];
  releasedQty: number;
  availableQty: number;
  issuedQty: number;
  returnedQty: number;
  statusCode: string;
  status: string;
};
type Recipient = { id: number; name: string; assigned: boolean };
const props = defineProps<{ write: boolean; manual: boolean }>();
const skuFilter = ref("");
const stock = ref<Balance[]>([]),
  mrs = ref<MrListRow[]>([]),
  mr = ref<MrDetail>(),
  busy = ref(false),
  q = ref(""),
  more = ref(false);
const workOrderDispatches = ref<DispatchTask[]>([]),
  workOrderDispatchesReadable = ref(true);
const mode = ref(""),
  line = ref<Demand>(),
  balanceId = ref<number>(),
  qty = ref(1),
  poId = ref(0),
  poLine = ref<PoLine>();
const warehouse = ref(""),
  sku = ref(""),
  name = ref(""),
  model = ref(""),
  stage = ref<number>(),
  supplier = ref(""),
  clientRef = ref(""),
  purchaseSupplierContact = ref(""),
  purchaseSupplierPhone = ref(""),
  supplierPickerOpen = ref(false),
  supplierPickerTarget = ref<"price" | "purchase" | "directory">("price");
const orderQty = ref<Record<number, number>>({});
const canEdit = computed(
  () =>
    props.write &&
    ["PENDING_CHECK", "PREPARING"].includes(mr.value?.status || ""),
);
const titles = computed<Record<string, string>>(() => ({
  stock: t("维护库存", "維護庫存"),
  lines: t("添加需求", "新增需求"),
  reserve: t("预留旧货", "預留舊貨"),
  pos: t("新建采购单", "新增採購單"),
  receipts: t("登记到货", "登記到貨"),
}));
function actionName(action: string) {
  const names: Record<string, string> = {
    CREATE: t("建立 MR", "建立 MR", "Create MR"),
    MANUAL_MR: t("建立 MR", "建立 MR", "Create MR"),
    DEMAND: t("新增物料需求", "新增物料需求", "Add material demand"),
    PAIR: t("绑定物料", "綁定物料", "Link material"),
    RESERVE: t("预留库存", "預留庫存", "Reserve stock"),
    CREATE_PO: t("转采购", "轉採購", "Create PO"),
    RECEIVE: t("收货入库", "收貨入庫", "Receive into stock"),
    RELEASE: t("阶段放行", "階段放行", "Release stage"),
    ISSUE: t("领料出库", "領料出庫", "Issue materials"),
    RETURN: t("退料入库", "退料入庫", "Return materials"),
    STOCK: t("库存调整", "庫存調整", "Stock adjustment"),
    UPDATE: t("资料更新", "資料更新", "Update"),
    DELETE: t("删除价目", "刪除價目", "Delete price"),
  };
  return names[action] || t("其他操作", "其他操作", "Other action");
}
const operationLogRows = computed<OperationLogRow[]>(() =>
  (mr.value?.history || []).map((entry) => {
    const action = entry.action.toUpperCase();
    return {
      ...entry,
      action:
        ["CREATE", "MANUAL_MR", "CREATE_PO"].includes(action)
          ? "CREATE"
          : action === "DELETE"
            ? "DELETE"
            : ["RELEASE", "ISSUE", "RETURN"].includes(action)
              ? action
              : "UPDATE",
      detail: actionName(entry.action),
    };
  }),
);
function state(s: string) {
  if (s === "PARTIAL_RELEASED") return t("部分放行");
  if (s === "ALL_RELEASED") return t("全部放行");
  if (s === "FULLY_ISSUED") return t("已领完", "已領完");
  return s === "PREPARING"
    ? t("备料中", "備料中")
    : s === "PENDING_CHECK"
      ? t("待核库", "待核庫")
      : t("已处理", "已處理");
}
async function run(fn: () => Promise<void>) {
  if (busy.value) return;
  busy.value = true;
  try {
    await fn();
  } catch (e) {
    const messages: Record<string, string> = {
      PO_INCOMPLETE: t(
        "采购单未到齐，整单禁止放行",
        "採購單未到齊，整單禁止放行",
      ),
      ISSUE_LIMIT: t(
        "超过剩余可领量，请等待下一批放行",
        "超過剩餘可領量，請等待下一批放行",
      ),
      RETURN_LIMIT: t("超过可退数量", "超過可退數量"),
      RELEASE_LIMIT: t("来源余量不足，请刷新", "來源餘量不足，請重新整理"),
      INVALID_RECIPIENT: t("请选择有效领料人", "請選擇有效領料人"),
      STOCK_INSUFFICIENT: t(
        "库存不足或实存低于预留量",
        "庫存不足或實存低於預留量",
      ),
      DEMAND_OVERFLOW: t("数量超过剩余缺口", "數量超過剩餘缺口"),
      RECEIPT_OVERFLOW: t("到货量超过未收数量", "到貨量超過未收數量"),
      DUPLICATE_PO_ITEM: t("同一庫位的 SKU 只能新增一行", "同一庫位的 SKU 只能新增一行", "Use one line for each SKU at a location"),
      SKU_MISMATCH: t("物料编码不匹配", "物料編碼不匹配"),
      MR_STATE: t("当前状态无法备料", "當前狀態無法備料"),
      HTTP_400: t("请检查必填项与数量", "請檢查必填項與數量"),
    };
    ElMessage.error(
      messages[(e as { code: string }).code] ||
        t("操作失败，请刷新后重试", "操作失敗，請重新整理後再試"),
    );
  } finally {
    busy.value = false;
  }
}
async function list(append = false) {
  const rows = await api<MrListRow[]>(
    "mrs?status=" +
      encodeURIComponent(filter.value || "") +
      "&q=" +
      encodeURIComponent(q.value) +
      (append ? "&before=" + mrs.value[mrs.value.length - 1].id : ""),
  );
  mrs.value = append ? [...mrs.value, ...rows] : rows;
  more.value = rows.length === 50;
}
const mrMetadata = ref<Record<number, MrMetadata>>({});
const pendingMrMetadata = new Set<number>();
const mrCategoryCache = new Map<string, Promise<string | undefined>>();
const contractAddressCache = new Map<string, Promise<string | undefined>>();
function categoryLabel(value?: string) {
  return value === "M"
    ? t("M 保養", "M 保養", "M Maintenance")
    : value === "P"
      ? t("P", "P", "P")
      : value === "I"
        ? t("I 內部自用", "I 內部自用", "I Internal use")
        : value === "MP" || value === "M+P"
          ? "M+P"
          : "—";
}
function requestSource(row: MrListRow) {
  return row.tenderId
    ? t("中標標書", "中標標書", "Won tender")
    : row.quotationId
      ? t("成交報價", "成交報價", "Accepted quotation")
      : t("倉管自主新增", "倉管自主新增", "Warehouse created");
}
function categoryFor(row: MrListRow) {
  if (row.manualType) return Promise.resolve(row.manualType);
  const key = row.tenderId
    ? "tender:" + row.tenderId
    : row.quotationId
      ? "quotation:" + row.quotationId
      : "manual:" + row.id;
  let request = mrCategoryCache.get(key);
  if (!request) {
    request = row.tenderId
      ? api<{ winCategory?: string; tenderCategory?: string }>(
          "tenders/" + row.tenderId,
        )
          .then((result) => result.winCategory || result.tenderCategory)
          .catch(() => undefined)
      : row.quotationId
        ? api<{ category?: string }>("quotations/" + row.quotationId)
            .then((result) => result.category)
            .catch(() => undefined)
        : Promise.resolve(undefined);
    mrCategoryCache.set(key, request);
  }
  return request;
}
function siteFor(row: MrListRow) {
  const key = row.contractNo || "";
  if (!key) return Promise.resolve(undefined);
  let request = contractAddressCache.get(key);
  if (!request) {
    request = api<
      { contract_no?: string; contractNo?: string; address?: string }[]
    >("contracts/search?q=" + encodeURIComponent(key))
      .then((contracts) => {
        const match = contracts.find(
          (contract) => (contract.contract_no || contract.contractNo) === key,
        );
        return match?.address;
      })
      .catch(() => undefined);
    contractAddressCache.set(key, request);
  }
  return request;
}
async function loadMrMetadata(rows: MrListRow[]) {
  const ids = rows
    .map((row) => row.id)
    .filter((id) => !(id in mrMetadata.value) && !pendingMrMetadata.has(id));
  await Promise.all(
    ids.map(async (id) => {
      const row = rows.find((item) => item.id === id)!;
      pendingMrMetadata.add(id);
      try {
        const [category, site] = await Promise.all([
          categoryFor(row),
          siteFor(row),
        ]);
        mrMetadata.value = {
          ...mrMetadata.value,
          [id]: {
            type: categoryLabel(category),
            source: requestSource(row),
            site: site?.trim() || "—",
          },
        };
      } finally {
        pendingMrMetadata.delete(id);
      }
    }),
  );
}
async function loadStock() {
  const all: Balance[] = [];
  let page: Balance[];
  do {
    page = await api<Balance[]>(
      "stock" + (all.length ? "?before=" + all[all.length - 1].id : ""),
    );
    all.push(...page);
  } while (page.length === 50);
  return all;
}
async function open(id: number) {
  const [detail, items] = await Promise.all([
    api<MrDetail>("mrs/" + id),
    loadStock(),
  ]);
  await loadMrMetadata([
    {
      ...detail,
      contractNo: detail.header?.contractNo,
      customerName: detail.header?.customerName,
    },
  ]);
  let dispatches: DispatchTask[] = [];
  workOrderDispatchesReadable.value = true;
  if (detail.workOrders.length) {
    try {
      dispatches = await api<DispatchTask[]>("dispatches");
    } catch {
      workOrderDispatchesReadable.value = false;
    }
  }
  workOrderDispatches.value = dispatches.filter((task) =>
    detail.workOrders.some((order) => order.id === task.orderId),
  );
  quantities.value = {};
  recipient.value = undefined;
  recipients.value = [];
  recipientsByStage.value = {};
  recipientByStage.value = {};
  if (props.write) {
    const stageIds = [...new Set(detail.releases.map((batch) => batch.stageId))];
    const rows = await Promise.all(
      stageIds.map(async (stageId) => [
        stageId,
        await api<Recipient[]>(
          "warehouse/recipients?mrId=" + id + "&stageId=" + stageId,
        ),
      ] as const),
    );
    recipientsByStage.value = Object.fromEntries(rows);
    recipientByStage.value = Object.fromEntries(
      rows.map(([stageId, people]) => [
        stageId,
        people.find((person) => person.assigned)?.id,
      ]),
    );
  }
  mr.value = detail;
  stock.value = items;
}
async function loadPage() {
    stock.value = await loadStock();
    if (route().tab?.startsWith("low:")) {
      page.value = "stock";
      low.value = true;
      skuFilter.value = route().tab!.slice(4);
    }
    if (page.value !== "mr") await list();
    await extras();
    if (route().id) {
      await open(route().id);
      panel.value = "mr";
    }
    await refreshNotices();
}
onPageRefresh(() => run(loadPage));
onMounted(() => run(loadPage));
function round(n: number) {
  return Math.round(n * 1000) / 1000;
}
function reserved(id: number) {
  return round(
    mr
      .value!.reservations.filter((r) => r.mrLineId === id)
      .reduce((n, r) => n + r.qty, 0),
  );
}
function ordered(id: number) {
  return round(
    mr
      .value!.pos.flatMap((p) => p.lines)
      .filter((r) => r.mrLineId === id)
      .reduce((n, r) => n + r.orderedQty, 0),
  );
}
function gap(l: Demand) {
  return round(l.requiredQty - reserved(l.id) - ordered(l.id));
}
function material(id?: number | null) {
  if (!id) return "—";
  const l = mr.value?.mrLines.find((i) => i.id === id);
  return l ? l.skuCode + " · " + l.itemName : "—";
}
function phase(id: number) {
  return mr.value?.stages.find((s) => s.id === id)?.name;
}
function dispatchesFor(orderId: number) {
  return workOrderDispatches.value.filter((task) => task.orderId === orderId);
}
function dispatchStatusName(status: string) {
  const names: Record<string, string> = {
    ASSIGNED: t("已派工", "已派工", "Assigned"),
    STARTED: t("已开工", "已開工", "Started"),
    BLOCKED_REQUEUE: t("待回排", "待回排", "Needs reschedule"),
  };
  return names[status] || t("其他狀態", "其他狀態", "Other status");
}
function scheduleRange(startAt?: string, endAt?: string) {
  if (!startAt) return t("未排期", "未排期", "Not scheduled");
  const from = startAt.slice(0, 16).replace("T", " ");
  const to = endAt?.slice(0, 16).replace("T", " ") || "—";
  return from + " – " + to;
}
function warehouseLabel(code?: string) {
  if (!code) return "—";
  const names: Record<string, string> = {
    "HK-MAIN": t("香港主仓", "香港主倉", "Hong Kong main warehouse"),
    RETURN: t("退料仓", "退料倉", "Returns warehouse"),
  };
  return names[code] ? code + " · " + names[code] : code;
}
function movementLocation(location?: string, skuCode?: string) {
  if (!location) return "—";
  if (!/^(?:PO|MR)-/i.test(location)) return warehouseLabel(location);
  const candidates = Array.from(
    new Set(
      stock.value
        .filter((balance) => balance.skuCode === skuCode && balance.warehouseCode !== "RETURN")
        .map((balance) => balance.warehouseCode)
        .filter(Boolean),
    ),
  );
  return candidates.length ? candidates.map(warehouseLabel).join(" / ") : "—";
}
function quantityPrecision(unit?: string) {
  const normalized = (unit || "").trim().toLowerCase();
  return [
    "m", "米", "cm", "mm", "m²", "m2", "m³", "m3", "kg", "公斤", "g", "克",
    "l", "升", "ml", "liter", "litre",
  ].includes(normalized)
    ? 3
    : 0;
}
function quantityStep(unit?: string) {
  return quantityPrecision(unit) ? 0.1 : 1;
}
function quantityMin(unit?: string) {
  return quantityPrecision(unit) ? 0.001 : 1;
}
function quantityText(value: number | undefined, unit?: string) {
  if (value == null || !Number.isFinite(Number(value))) return "—";
  return new Intl.NumberFormat("en-HK", {
    maximumFractionDigits: quantityPrecision(unit),
  }).format(Number(value));
}
function unitForSku(skuCode?: string) {
  return skuCode ? stock.value.find((balance) => balance.skuCode === skuCode)?.unit || "" : "";
}
function unitForMrLine(mrLineId?: number | null) {
  const demand = mr.value?.mrLines.find((item) => item.id === mrLineId);
  return unitForSku(demand?.skuCode);
}
const available = computed(() =>
  stock.value.filter(
    (b) => b.skuCode === line.value?.skuCode && b.availableQty > 0,
  ),
);
function start(
  action: string,
  b?: Balance,
  l?: Demand,
  p?: number,
  r?: PoLine,
) {
  stockId.value = b?.id;
  editing.value = false;
  unitPrices.value = {};
  mode.value = action;
  extra.value = {
    origin: b?.origin || "",
    salesPrice: b?.salesPrice || 0,
    category: b?.category || "",
    brand: b?.brand || "",
    unit: b?.unit || "",
    model: b?.model || "",
    referenceCost: b?.referenceCost || 0,
    safetyQty: b?.safetyQty || 0,
    method: "COUNT",
    reason: "",
  };
  grn.value = expectedDate.value = "";
  line.value = l;
  poId.value = p || 0;
  poLine.value = r;
  warehouse.value = b?.warehouseCode || "";
  sku.value = b?.skuCode || "";
  name.value = b?.itemName || "";
  model.value = "";
  stage.value = mr.value?.stages[0]?.id;
  balanceId.value = available.value[0]?.id;
  qty.value =
    b?.onHandQty ??
    (l
      ? Math.min(gap(l), available.value[0]?.availableQty || 0)
      : r
        ? round(r.orderedQty - r.receivedQty)
        : 1);
  supplier.value = "";
  purchaseSupplierContact.value = "";
  purchaseSupplierPhone.value = "";
  clientRef.value = "";
  orderQty.value = {};
}
const pending = computed(
  () => mr.value?.mrLines.filter((l) => gap(l) > 0) || [],
);
const purchaseDetailReady = computed(
  () => !!purchaseMrId.value && mr.value?.id === purchaseMrId.value && mode.value === "pos",
);
const items = computed(() =>
  pending.value
    .filter((l) => orderQty.value[l.id] > 0)
    .map((l) => ({
      mrLineId: l.id,
      unitPrice: unitPrices.value[l.id] ?? 0,
      orderedQty: orderQty.value[l.id],
    })),
);
const maximum = computed(() =>
  mode.value === "reserve"
    ? Math.min(
        gap(line.value!),
        available.value.find((b) => b.id === balanceId.value)?.availableQty ||
          0,
      )
    : mode.value === "receipts"
      ? round(poLine.value!.orderedQty - poLine.value!.receivedQty)
      : Number.MAX_SAFE_INTEGER,
);
function save() {
  run(async () => {
    if (purchaseStartOpen.value && purchaseMode.value === "regular") {
      if (!expectedDate.value || expectedDate.value < hkDay()) {
        ElMessage.error(
          t(
            "請填寫今天或以後的到貨日",
            "請填寫今天或以後的到貨日",
            "Arrival must be today or later",
          ),
        );
        return;
      }
      if (!regularPurchaseReady.value) return;
      await api(
        "warehouse/pos",
        "POST",
        {
          expectedDate: expectedDate.value,
          supplierName: supplier.value.trim(),
          clientPoRef: clientRef.value.trim() || null,
          lines: regularItems.value,
        },
        crypto.randomUUID(),
      );
      purchaseStartOpen.value = false;
      purchaseMrId.value = undefined;
      regularPurchaseLines.value = [];
      mode.value = "";
      await extras();
      ElMessage.success(t("已建立常规补货 PO", "已建立常規補貨 PO", "Regular PO created"));
      return;
    }
    const action = mode.value;
    if (
      action === "pos" &&
      (!expectedDate.value || expectedDate.value < hkDay())
    ) {
      ElMessage.error(
        t(
          "请填写今天或以后的到货日",
          "請填寫今天或以後的到貨日",
          "Arrival must be today or later",
        ),
      );
      return;
    }
    const path =
      action === "stock"
        ? "stock"
        : action === "receipts"
          ? "pos/" + poId.value + "/receipts"
          : "mrs/" + mr.value!.id + "/" + action;
    const common = { skuCode: sku.value.trim(), itemName: name.value.trim() };
    const bodies: Record<string, unknown> = {
      stock: {
        ...extra.value,
        method:
          stockId.value && !editing.value ? extra.value.method : undefined,
        ...common,
        warehouseCode: warehouse.value.trim(),
        onHandQty: qty.value,
      },
      lines: {
        ...common,
        model: model.value,
        stageId: stage.value,
        requiredQty: qty.value,
      },
      reserve: {
        items: [
          {
            balanceId: balanceId.value,
            mrLineId: line.value?.id,
            qty: qty.value,
          },
        ],
      },
      pos: {
        expectedDate: expectedDate.value || null,
        supplierName: supplier.value,
        clientPoRef: clientRef.value,
        lines: items.value,
      },
      receipts: {
        grn: grn.value,
        lines: [{ poLineId: poLine.value?.id, receivedQty: qty.value }],
      },
    };
    await api(
      editing.value ? "stock/" + stockId.value : path,
      editing.value ? "PUT" : "POST",
      bodies[action],
      action === "pos" ? crypto.randomUUID() : undefined,
    );
    if (action === "pos" && purchaseStartOpen.value) {
      purchaseStartOpen.value = false;
      purchaseMrId.value = undefined;
    }
    mode.value = "";
    await extras();
    if (action === "stock") {
      const editedId = stockId.value;
      stock.value = await loadStock();
      if (editedId) {
        selectedStock.value =
          stock.value.find((balance) => balance.id === editedId) ||
          selectedStock.value;
      }
      stockDetailEditing.value = false;
      editing.value = false;
    } else if (mr.value) {
      const currentMrId = mr.value.id;
      await open(currentMrId);
      if (action === "reserve" || action === "receipts")
        await autoReleaseReadyStages();
      const row = mrs.value.find((m) => m.id === currentMrId);
      if (row) row.status = mr.value.status;
    } else stock.value = await loadStock();
    ElMessage.success(t("已保存", "已儲存"));
  });
}
const notices = ref<Notice[]>([]),
  recipients = ref<Recipient[]>([]);
const recipientsByStage = ref<Record<number, Recipient[]>>({}),
  recipientByStage = ref<Record<number, number | undefined>>({});
function stageRecipients(stageId: number) {
  return recipientsByStage.value[stageId] || [];
}
function activeStageRecipients(stageId: number) {
  return stageRecipients(stageId).filter((person) => person.assigned);
}
const quantities = ref<Record<string, number>>({}),
  recipient = ref<number>();
const mayPrepare = computed(
  () =>
    canEdit.value || (props.write && mr.value?.status === "PARTIAL_RELEASED"),
);
async function refreshNotices() {
  notices.value = await api<Notice[]>("releases/notices");
}
function sources(stageId: number) {
  const d = mr.value!;
  const all = [
    ...d.reservations.map((r) => ({
      mrLineId: r.mrLineId,
      sourceId: r.id,
      sourceType: "STOCK",
      qty: r.qty,
      lockedQty: 0,
    })),
    ...d.pos.flatMap((p) =>
      p.lines.map((l) => ({
        mrLineId: l.mrLineId,
        sourceId: p.id,
        sourceType: "PO",
        qty: l.receivedQty,
        lockedQty: round(Math.max(0, l.orderedQty - l.receivedQty)),
      })),
    ),
  ];
  return all
    .filter((s) =>
      d.mrLines.some((l) => l.id === s.mrLineId && l.stageId === stageId),
    )
    .map((s) => {
      const used = d.releases
        .flatMap((b) => b.lines)
        .filter(
          (l) =>
            l.sourceType === s.sourceType &&
            l.sourceId === s.sourceId &&
            l.mrLineId === s.mrLineId,
        )
        .reduce((n, l) => n + l.releasedQty, 0);
      return {
        ...s,
        qty: round(Math.max(0, s.qty - used)),
      };
    })
    .filter((s) => s.qty > 0 || s.lockedQty > 0);
}
function releasedQty(mrLineId: number) {
  return round(
    (mr.value?.releases || [])
      .flatMap((batch) => batch.lines)
      .filter((line) => line.mrLineId === mrLineId)
      .reduce((sum, line) => sum + line.releasedQty, 0),
  );
}
function stageReadiness(stageId: number) {
  const detail = mr.value;
  const demands = (detail?.mrLines || []).filter(
    (demand) => demand.stageId === stageId,
  );
  const stageSources = sources(stageId);
  const items: {
    mrLineId: number;
    sourceType: "STOCK" | "PO";
    sourceId: number;
    qty: number;
  }[] = [];
  const lines = demands.map((demand) => {
    const released = releasedQty(demand.id);
    const remaining = round(Math.max(0, demand.requiredQty - released));
    const availableSources = stageSources.filter(
      (source) => source.mrLineId === demand.id && source.qty > 0,
    );
    const lockedSources = stageSources.filter(
      (source) => source.mrLineId === demand.id && source.lockedQty > 0,
    );
    const availableQty = round(
      availableSources.reduce((sum, source) => sum + source.qty, 0),
    );
    const lockedQty = round(
      lockedSources.reduce((sum, source) => sum + source.lockedQty, 0),
    );
    const needsStockCheck =
      gap(demand) > 0 &&
      stock.value.some(
        (balance) =>
          balance.skuCode === demand.skuCode && balance.availableQty > 0,
      );
    let remainingToRelease = remaining;
    for (const source of availableSources) {
      const qty = round(Math.min(remainingToRelease, source.qty));
      if (qty > 0) {
        items.push({
          mrLineId: demand.id,
          sourceType: source.sourceType as "STOCK" | "PO",
          sourceId: source.sourceId,
          qty,
        });
        remainingToRelease = round(remainingToRelease - qty);
      }
    }
    return {
      demand,
      released,
      remaining,
      availableQty,
      lockedQty,
      ready: remaining <= availableQty,
      stateCode:
        remaining === 0
          ? "RELEASED"
          : remaining <= availableQty
            ? "READY"
            : needsStockCheck
              ? "CHECK"
              : "PURCHASE",
      stateName:
        remaining === 0
          ? t("已放行", "已放行", "Released")
          : remaining <= availableQty
            ? t("可放行", "可放行", "Ready to release")
            : needsStockCheck
              ? t("待核庫", "待核庫", "Check stock")
              : t("待採購", "待採購", "Purchase required"),
    };
  });
  const requiredQty = round(
    demands.reduce((sum, demand) => sum + demand.requiredQty, 0),
  );
  const totalReleased = round(lines.reduce((sum, line) => sum + line.released, 0));
  const complete = lines.length > 0 && lines.every((line) => line.remaining === 0);
  const ready =
    lines.length > 0 && !complete && lines.every((line) => line.ready);
  const needsStockCheck = lines.some((line) => line.stateCode === "CHECK");
  const lockedQty = round(lines.reduce((sum, line) => sum + line.lockedQty, 0));
  const stateCode = !lines.length
    ? "EMPTY"
    : complete
      ? "RELEASED"
      : ready
        ? "READY"
        : needsStockCheck
          ? "CHECK"
          : "PURCHASE";
  const stateName: Record<string, string> = {
    EMPTY: t("無物料需求", "無物料需求", "No material demand"),
    RELEASED: t("已放行", "已放行", "Released"),
    READY: t("可放行", "可放行", "Ready to release"),
    CHECK: t("待核庫", "待核庫", "Check stock"),
    PURCHASE: t("待採購", "待採購", "Purchase required"),
  };
  const reason = needsStockCheck
    ? t(
        "仍有未預留需求；請先到需求與預留頁核庫並預留可用庫存。",
        "仍有未預留需求；請先到需求與預留頁核庫並預留可用庫存。",
        "Unreserved demand remains. Check stock and reserve available quantities first.",
      )
    : lockedQty > 0
      ? !ready
        ? t(
            "本阶段仍有采购数量未到；已预留及已收货数量已计入覆盖，补齐剩余需求后即可放行。",
            "本階段仍有採購數量未到；已預留及已收貨數量已計入覆蓋，補齊剩餘需求後即可放行。",
            "Some quantities for this stage are still in transit. Reserved and received quantities count toward coverage; release when the remaining demand is covered.",
          )
        : ""
      : stateCode === "PURCHASE"
        ? t(
            "物料未齐套；请先将缺口转采购并完成收货。",
            "物料未齊套；請先將缺口轉採購並完成收貨。",
            "Materials are incomplete. Order and receive the shortage first.",
          )
        : "";
  return {
    stateCode,
    stateName: stateName[stateCode],
    requiredQty,
    totalReleased,
    complete,
    ready,
    reason,
    items,
    lines,
  };
}
const releaseStages = computed(() =>
  (mr.value?.stages || []).map((stage) => ({
    ...stage,
    ...stageReadiness(stage.id),
  })),
);
const mrIssueRows = computed<MrIssueRow[]>(() => {
  const detail = mr.value;
  if (!detail) return [];
  const grouped = new Map<string, MrIssueRow>();
  for (const batch of detail.releases) {
    for (const line of batch.lines) {
      const key = batch.stageId + ":" + line.mrLineId;
      const row = grouped.get(key) || {
        stageId: batch.stageId,
        mrLineId: line.mrLineId,
        batchIds: [],
        releasedQty: 0,
        availableQty: 0,
        issuedQty: 0,
        returnedQty: 0,
        statusCode: "PENDING_ROUTE",
        status: t("待派工", "待派工", "Awaiting assignment"),
      };
      if (!row.batchIds.includes(batch.id)) row.batchIds.push(batch.id);
      row.releasedQty = round(row.releasedQty + line.releasedQty);
      row.availableQty = round(row.availableQty + line.remainingQty);
      row.issuedQty = round(row.issuedQty + line.issuedQty);
      row.returnedQty = round(
        row.returnedQty +
          line.issues.reduce(
            (sum, issue) =>
              sum + issue.returns.reduce((total, entry) => total + entry.returnedQty, 0),
            0,
          ),
      );
      grouped.set(key, row);
    }
  }
  const stageOrder = new Map(detail.stages.map((stage, index) => [stage.id, index]));
  return [...grouped.values()]
    .map((row) => {
      const fullyIssued = row.releasedQty > 0 && row.issuedQty >= row.releasedQty;
      const ready = props.write
        ? activeStageRecipients(row.stageId).length > 0
        : workOrderDispatches.value.some(
            (task) =>
              task.stageId === row.stageId &&
              ["ASSIGNED", "STARTED"].includes(task.status),
          );
      return {
        ...row,
        statusCode: fullyIssued ? "FULLY_ISSUED" : ready ? "PREPARING" : "PENDING_ROUTE",
        status: fullyIssued
          ? t("已领完", "已領完", "Fully issued")
          : ready
            ? t("可领料", "可領料", "Ready to issue")
            : t("待派工", "待派工", "Awaiting assignment"),
      };
    })
    .sort(
      (a, b) =>
        (stageOrder.get(a.stageId) ?? Number.MAX_SAFE_INTEGER) -
          (stageOrder.get(b.stageId) ?? Number.MAX_SAFE_INTEGER) ||
        a.mrLineId - b.mrLineId,
    );
});
async function autoReleaseReadyStages() {
  const id = mr.value?.id;
  if (!id) return;
  const ready = releaseStages.value.filter(
    (stage) => stage.ready && stage.items.length > 0,
  );
  if (!ready.length) return;
  for (const stage of ready) {
    await api(
      "stages/" + stage.id + "/releases",
      "POST",
      { items: stage.items },
      crypto.randomUUID(),
    );
  }
  await open(id);
}
const partialArrivalPo = computed(() =>
  mr.value?.pos.find(
    (po) =>
      po.lines.some((line) => line.receivedQty > 0) &&
      po.lines.some((line) => line.receivedQty < line.orderedQty),
  ),
);
const workflowSteps = computed(() => [
  t("核库预留", "核庫預留", "Check & reserve"),
  t("缺料采购", "缺料採購", "Purchase shortage"),
  partialArrivalPo.value
    ? t("到货入库（部分已到）", "到貨入庫（部分已到）", "Partially received")
    : t("到货入库", "到貨入庫", "Receive goods"),
  t("领料出库", "領料出庫", "Issue materials"),
]);
const workflowNext = computed(() => {
  const detail = mr.value;
  if (!detail) return { step: 1, action: "none" as const };

  const activeRelease = detail.releases.find((batch) =>
    batch.lines.some((line) => line.remainingQty > 0),
  );
  if (partialArrivalPo.value)
    return {
      step: 3,
      action: "partial" as const,
      poId: partialArrivalPo.value.id,
      batchId: activeRelease?.id,
    };
  if (activeRelease)
    return { step: 4, action: "issue" as const, batchId: activeRelease.id };

  const availableDemand = detail.mrLines.find(
    (demand) =>
      gap(demand) > 0 &&
      stock.value.some(
        (balance) =>
          balance.skuCode === demand.skuCode && balance.availableQty > 0,
      ),
  );
  if (availableDemand)
    return { step: 1, action: "reserve" as const, demandId: availableDemand.id };

  const receivablePo = detail.pos.find(
    (po) =>
      po.status !== "COMPLETED" &&
      po.lines.some((line) => line.receivedQty < line.orderedQty),
  );
  if (receivablePo)
    return { step: 3, action: "receive" as const, poId: receivablePo.id };

  if (pending.value.length) return { step: 2, action: "purchase" as const };

  if (detail.releases.length) return { step: 4, action: "none" as const };

  return { step: 1, action: "none" as const };
});
const workflowTarget = ref<
  { tab: "po" | "issue"; id: number } | undefined
>();
let workflowHighlightToken = 0;
function highlightWorkflowTarget(tabName: "po" | "issue", id: number) {
  const token = ++workflowHighlightToken;
  workflowTarget.value = { tab: tabName, id };
  window.setTimeout(() => {
    if (token === workflowHighlightToken) workflowTarget.value = undefined;
  }, 4000);
}
function isWorkflowTarget(tabName: "po" | "issue", id: number) {
  return workflowTarget.value?.tab === tabName && workflowTarget.value.id === id;
}
function mrIssueRowClass({ row }: { row: MrIssueRow }) {
  return workflowTarget.value?.tab === "issue" &&
    row.batchIds.includes(workflowTarget.value.id)
    ? "warehouse-mr-issue-target"
    : "";
}
function goToPartialArrivalTab(tabName: "po" | "issue") {
  const next = workflowNext.value;
  if (next.action !== "partial") return;
  tab.value = tabName;
  const id = tabName === "po" ? next.poId : next.batchId;
  if (id) highlightWorkflowTarget(tabName, id);
}
function goToWorkflowNext() {
  const next = workflowNext.value;
  if (next.action === "reserve") {
    const demand = mr.value?.mrLines.find((line) => line.id === next.demandId);
    if (demand) start("reserve", undefined, demand);
  } else if (next.action === "purchase") {
    start("pos");
  } else if (next.action === "receive") {
    tab.value = "po";
    highlightWorkflowTarget("po", next.poId);
  } else if (next.action === "issue") {
    tab.value = "issue";
    highlightWorkflowTarget("issue", next.batchId);
  }
}
function postLedger(path: string, body: unknown) {
  run(async () => {
    const id = mr.value!.id;
    await api(path, "POST", body, crypto.randomUUID());
    quantities.value = {};
    recipient.value = undefined;
    ElMessage.success(t("已保存", "已儲存"));
    await open(id);
    const row = mrs.value.find((m) => m.id === id);
    if (row) row.status = mr.value!.status;
    await refreshNotices();
  });
}
function refundable(i: Issue) {
  return round(i.issuedQty - i.returns.reduce((n, r) => n + r.returnedQty, 0));
}
import {
  List,
  Timer,
  Box,
  Finished,
  Search,
} from "@element-plus/icons-vue";
const panel = ref(""),
  mrDetailSize = ref<DrawerSizeMode>("default"),
  tab = ref("lines"),
  filter = ref(
    ["PENDING_CHECK", "PREPARING"].includes(route().tab || "")
      ? route().tab!
      : "",
  ),
  draft = ref("");
const mrDrawerSize = computed(() =>
  drawerWidthOf(mrDetailSize.value, "min(750px,96vw)"),
);
function cycleMrDetailSize() {
  mrDetailSize.value =
    mrDetailSize.value === "default"
      ? "threeQuarter"
      : mrDetailSize.value === "threeQuarter"
        ? "full"
        : "default";
}
const states = [
  "PENDING_CHECK",
  "PREPARING",
  "PARTIAL_RELEASED",
  "ALL_RELEASED",
  "FULLY_ISSUED",
];
const metrics = computed(() =>
  [
    { code: "", title: warehouseMrApplicationTitle(), icon: List },
    { code: states[0], title: state(states[0]), icon: Timer },
    { code: states[1], title: state(states[1]), icon: Box },
    {
      code: states[3],
      title: t("全部放行 · 待领料", "全部放行 · 待領料"),
      icon: Finished,
    },
  ].map((m) => ({
    ...m,
    count: mrs.value.filter((r) => !m.code || r.status === m.code).length,
  })),
);
const visible = computed(() =>
  mrs.value.filter(
    (r) =>
      (!filter.value || filter.value === r.status) &&
      (!mrType.value ||
        mrType.value === (r.quotationId ? "Q" : r.tenderId ? "T" : "M")),
  ),
);
syncDrawer("warehouse", panel, () =>
  panel.value === "mr" ? mr.value?.id : undefined,
);
function inspect(row: Mr) {
  run(async () => {
    await open(row.id);
    tab.value = "lines";
    panel.value = "mr";
  });
}
function search() {
  if (searchTimer) window.clearTimeout(searchTimer);
  const execute = () => {
    if (busy.value) {
      searchTimer = window.setTimeout(execute, 100);
      return;
    }
    run(async () => {
      q.value = draft.value.trim();
      await list();
    });
  };
  searchTimer = window.setTimeout(execute, 220);
}
let searchTimer: number | undefined;

import type { Contract } from "../../../shared/api";
const page = ref(
    (
      {
        sp: "sp",
        stock: "stock",
        prices: "prices",
        po: "po",
        kit: "kit",
        flow: "flow",
        incoming: "po",
        partial: "po",
        low: "stock",
        returns: "flow",
        notices: "notices",
      } as Record<string, string>
    )[route().tab || ""] || "mr",
  ),
  low = ref(route().tab === "low"),
  extra = ref({
    origin: "",
    salesPrice: 0,
    category: "",
    model: "",
    brand: "",
    unit: "",
    safetyQty: 0,
    referenceCost: 0,
    method: "COUNT",
    reason: "",
  }),
  expectedDate = ref(""),
  grn = ref("");
const formatTime = (_: unknown, __: unknown, s: string) =>
  s?.slice(0, 16).replace("T", " ") || "—";
const currency = new Intl.NumberFormat("en-HK", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const money = (value: number | undefined, prefix = "HK$ ") =>
  prefix + currency.format(Number(value || 0));
const hkd = (value: number | undefined) => money(value, "HKD ");
const priceOpen = ref(false),
  editingPrice = ref(false),
  editingPriceDetail = ref(false);
const emptyPrice = () => ({
    id: undefined as number | undefined,
    name: "",
    phone: "",
    contact: "",
    skuCode: "",
    unitPrice: 0,
  }),
  price = ref(emptyPrice()),
  prices = ref<(typeof price.value)[]>([]),
  flow = ref<StockMovement[]>([]),
  stockId = ref<number>(),
  editing = ref(false),
  unitPrices = ref<Record<number, number>>({});
const supplierPickerRows = computed<SupplierPickerChoice[]>(() => {
  const byName = new Map<string, SupplierPickerChoice>();
  for (const row of prices.value) {
    const key = row.name.trim().toLocaleLowerCase();
    if (!key) continue;
    const current = byName.get(key);
    byName.set(key, {
      name: current?.name || row.name.trim(),
      contact: current?.contact || row.contact || "",
      phone: current?.phone || row.phone || "",
    });
  }
  return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name, "zh-Hant"));
});
type SupplierSummary = SupplierPickerChoice & { priceCount: number };
const supplierTab = ref<"prices" | "suppliers">("prices");
const supplierRows = computed<SupplierSummary[]>(() => {
  const byName = new Map<string, SupplierSummary>();
  for (const row of prices.value) {
    const name = row.name.trim();
    const key = name.toLocaleLowerCase();
    if (!key) continue;
    const current = byName.get(key);
    byName.set(key, {
      name: current?.name || name,
      contact: current?.contact || row.contact || "",
      phone: current?.phone || row.phone || "",
      priceCount: (current?.priceCount || 0) + 1,
    });
  }
  return [...byName.values()]
    .filter((row) => matches(row))
    .sort((a, b) => a.name.localeCompare(b.name, "zh-Hant"));
});
const supplierDetail = ref<SupplierSummary>();
const pendingDirectorySupplierName = ref("");
const supplierDirectoryPrices = computed(() =>
  supplierDetail.value
    ? prices.value.filter(
        (row) =>
          row.name.trim().toLocaleLowerCase() ===
          supplierDetail.value?.name.trim().toLocaleLowerCase(),
      )
    : [],
);
function summarizeSupplier(name: string): SupplierSummary | undefined {
  const rows = prices.value.filter(
    (row) => row.name.trim().toLocaleLowerCase() === name.trim().toLocaleLowerCase(),
  );
  if (!rows.length) return undefined;
  return {
    name: rows[0].name.trim(),
    contact: rows.find((row) => row.contact)?.contact || "",
    phone: rows.find((row) => row.phone)?.phone || "",
    priceCount: rows.length,
  };
}
type PO = Detail["pos"][number] & {
  createdAt?: string;
  mrId?: number | null;
  mrNo?: string | null;
  supplier: string;
  totalAmount: number;
  receivedLines: number;
  totalLines: number;
};
type PurchaseMrOption = Mr & {
  customerName?: string;
  contractNo?: string;
  itemCount?: number;
};
const pos = ref<PO[]>([]),
  kit = ref<KitRow[]>([]),
  kitAssignedByStage = ref<Record<number, boolean | null>>({}),
  keyword = ref(""),
  facet = ref(""),
  date = ref(""),
  poStatus = ref(route().tab === "partial" ? "PARTIAL_LOCKED" : ""),
  pageNo = ref(1),
  skuHistory = ref(""),
  returnNotes = ref<Record<number, string>>({});
const purchaseStartOpen = ref(false),
  purchaseMrId = ref<number>(),
  purchaseOptions = ref<PurchaseMrOption[]>([]),
  purchaseMode = ref<"mr" | "regular">("mr");
type RegularPurchaseLine = {
  id: number;
  skuCode: string;
  itemName: string;
  model: string;
  unit: string;
  warehouseCode: string;
  orderedQty: number;
  unitPrice: number;
};
const regularPurchaseLines = ref<RegularPurchaseLine[]>([]);
let regularPurchaseLineId = 0;
const regularSkuOptions = computed(() => {
  const bySku = new Map<string, Balance>();
  for (const balance of stock.value) {
    if (!bySku.has(balance.skuCode)) bySku.set(balance.skuCode, balance);
  }
  return [...bySku.values()];
});
const selectedDemandSku = computed(() =>
  regularSkuOptions.value.find((balance) => balance.skuCode === sku.value),
);
function selectDemandSku(value: unknown) {
  const selectedSku = typeof value === "string" ? value : "";
  const selected = regularSkuOptions.value.find(
    (balance) => balance.skuCode === selectedSku,
  );
  name.value = selected?.itemName || "";
  model.value = selected?.model || "";
}
const regularItems = computed(() =>
  regularPurchaseLines.value
    .filter((line) => line.skuCode.trim() && line.itemName.trim() && line.warehouseCode.trim() && line.orderedQty > 0)
    .map(({ id: _id, ...line }) => ({ ...line })),
);
const regularPurchaseReady = computed(
  () =>
    purchaseMode.value === "regular" &&
    !!supplier.value.trim() &&
    !!expectedDate.value &&
    expectedDate.value >= hkDay() &&
    regularPurchaseLines.value.length > 0 &&
    regularItems.value.length === regularPurchaseLines.value.length,
);
const arrival = ref<Detail["pos"][number]>(),
  received = ref<Record<number, number>>({}),
  memo = ref("");
const kitAction = ref<"issue" | "return" | "">(""),
  kitActionMrId = ref<number>(),
  kitActionStageId = ref<number>(),
  kitActionBatchNo = ref(""),
  kitIssueLineId = ref<number>(),
  kitReturnIssueId = ref<number>();
const kitIssueLines = computed(() =>
  (mr.value?.releases || []).filter((batch) => batch.stageId === kitActionStageId.value && (!kitActionBatchNo.value || batch.batchNo === kitActionBatchNo.value)).flatMap((batch) =>
    batch.lines
      .filter((line) => line.remainingQty > 0)
      .map((line) => ({
        batchId: batch.id,
        batchNo: batch.batchNo,
        lineId: line.id,
        mrLineId: line.mrLineId,
        sourceType: line.sourceType,
        sourceId: line.sourceId,
        qty: line.remainingQty,
      })),
  ),
);
const kitReturnIssues = computed(() =>
  (mr.value?.releases || []).filter((batch) => batch.stageId === kitActionStageId.value && (!kitActionBatchNo.value || batch.batchNo === kitActionBatchNo.value)).flatMap((batch) =>
    batch.lines.flatMap((line) =>
      line.issues
        .map((issue) => ({
          batchNo: batch.batchNo,
          mrLineId: line.mrLineId,
          issue,
          remaining: refundable(issue),
        }))
        .filter((entry) => entry.remaining > 0),
    ),
  ),
);
const kitSelectedIssueLine = computed(() =>
  kitIssueLines.value.find((line) => line.lineId === kitIssueLineId.value),
);
const kitSelectedIssueDemand = computed(() =>
  mr.value?.mrLines.find((line) => line.id === kitSelectedIssueLine.value?.mrLineId),
);
const kitSelectedReturn = computed(() =>
  kitReturnIssues.value.find(
    (entry) => entry.issue.id === kitReturnIssueId.value,
  ),
);
const kitLots = ref<StockLot[]>([]);
const kitLotQuantities = ref<Record<number, number>>({});
const kitLotsLoading = ref(false);
let kitLotsLoadVersion = 0;
const kitLotAllocationTotal = computed(() =>
  round(
    Object.values(kitLotQuantities.value).reduce(
      (total, qty) => total + Number(qty || 0),
      0,
    ),
  ),
);
const kitLotAllocations = computed(() =>
  kitLots.value
    .map((lot) => ({ lotId: lot.id, qty: round(Number(kitLotQuantities.value[lot.id] || 0)) }))
    .filter((allocation) => allocation.qty > 0),
);
const kitLotAllocationReady = computed(
  () =>
    !kitLotsLoading.value &&
    kitLotAllocations.value.length > 0 &&
    kitLotAllocationTotal.value === round(Number(quantities.value.kitIssue || 0)),
);
watch(kitIssueLineId, () => {
  quantities.value.kitIssue = kitSelectedIssueLine.value?.qty || 0;
});
watch(
  () => quantities.value.kitIssue,
  () => prefillKitLotQuantities(),
);
watch(kitReturnIssueId, () => {
  quantities.value.kitReturn = kitSelectedReturn.value?.remaining || 0;
});
const inbound = computed(
  () =>
    arrival.value?.lines
      .filter((l) => received.value[l.id] > 0)
      .map((l) => ({ poLineId: l.id, receivedQty: received.value[l.id] })) ||
    [],
);
function receiveAll(p: Detail["pos"][number]) {
  run(async () => {
    pos.value = await api("warehouse/pos");
    const latest = pos.value.find((x) => x.id === p.id);
    if (!latest || latest.status === "COMPLETED") return;
    if (latest.mrId) await open(latest.mrId);
    p = latest;
    arrival.value = p;
    memo.value = "";
    received.value = Object.fromEntries(
      p.lines.map((l) => [l.id, round(l.orderedQty - l.receivedQty)]),
    );
    const day = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Hong_Kong" })
      .format(new Date())
      .replaceAll("-", "");
    const prefix = "GRN-" + day + "-";
    const all = [
      ...pos.value,
      ...(p.mrId && mr.value?.id === p.mrId ? mr.value.pos : []),
    ];
    grn.value =
      prefix +
      String(
        1 +
          Math.max(
            0,
            ...all.flatMap((x) =>
              x.receipts.map((r) =>
                r.grn?.startsWith(prefix)
                  ? Number(r.grn.slice(prefix.length)) || 0
                  : 0,
              ),
            ),
          ),
      ).padStart(3, "0");
  });
}
function showPoReceipts(poId: number) {
  document
    .getElementById(`warehouse-po-receipts-${poId}`)
    ?.scrollIntoView({ behavior: "smooth", block: "start" });
}
function inspectPo(row: PO) {
  run(async () => {
    if (row.mrId) await open(row.mrId);
    poInfo.value = {
      ...row,
      ...(mr.value?.pos.find((p) => p.id === row.id) || {}),
    };
    poDetailTab.value = "items";
  });
}
function newPurchase() {
  run(async () => {
    const all: PurchaseMrOption[] = [];
    while (true) {
      const rows = await api<PurchaseMrOption[]>(
        "mrs?status=&q=" +
          (all.length ? "&before=" + all[all.length - 1].id : ""),
      );
      all.push(...rows);
      if (rows.length < 50) break;
    }
    purchaseOptions.value = all.filter((row) =>
      ["PENDING_CHECK", "PREPARING", "PARTIAL_RELEASED"].includes(row.status),
    );
    purchaseMode.value = purchaseOptions.value.length ? "mr" : "regular";
    regularPurchaseLines.value = [];
    expectedDate.value = hkDay();
    mode.value = "";
    purchaseStartOpen.value = true;
    const first = purchaseOptions.value[0];
    if (first) {
      purchaseMrId.value = first.id;
      await loadPurchaseMr(first.id);
    } else {
      purchaseMrId.value = undefined;
      addRegularPurchaseLine();
      if (supplierPickerRows.value.length) setPurchaseSupplier(supplierPickerRows.value[0].name);
    }
  });
}
let purchaseLoadVersion = 0;
function defaultPurchaseSupplier() {
  const names = supplierPickerRows.value.map((row) => row.name);
  const coversAll = names.find((name) =>
    pending.value.every((line) =>
      prices.value.some((row) => row.name === name && row.skuCode === line.skuCode),
    ),
  );
  return (
    coversAll ||
    names.find((name) =>
      pending.value.some((line) =>
        prices.value.some((row) => row.name === name && row.skuCode === line.skuCode),
      ),
    ) ||
    names[0] ||
    ""
  );
}
function setPurchaseSupplier(name: string, picked?: SupplierPickerChoice) {
  supplier.value = name;
  const details = picked || supplierPickerRows.value.find((row) => row.name === name);
  purchaseSupplierContact.value = details?.contact || "";
  purchaseSupplierPhone.value = details?.phone || "";
  if (purchaseMode.value === "regular") {
    regularPurchaseLines.value = regularPurchaseLines.value.map((line) => ({
      ...line,
      unitPrice:
        prices.value.find((row) => row.name === name && row.skuCode === line.skuCode)
          ?.unitPrice || 0,
    }));
    return;
  }
  unitPrices.value = Object.fromEntries(
    pending.value.map((line) => [
      line.id,
      prices.value.find((row) => row.name === name && row.skuCode === line.skuCode)
        ?.unitPrice || 0,
    ]),
  );
}
async function loadPurchaseMr(id: number) {
  const version = ++purchaseLoadVersion;
  purchaseMrId.value = id;
  mode.value = "";
  await open(id);
  if (version !== purchaseLoadVersion || purchaseMrId.value !== id) return;
  start("pos");
  expectedDate.value = hkDay();
  orderQty.value = Object.fromEntries(pending.value.map((line) => [line.id, gap(line)]));
  setPurchaseSupplier(defaultPurchaseSupplier());
}
function addRegularPurchaseLine() {
  regularPurchaseLineId += 1;
  regularPurchaseLines.value.push({
    id: regularPurchaseLineId,
    skuCode: "",
    itemName: "",
    model: "",
    unit: "",
    warehouseCode: "",
    orderedQty: 1,
    unitPrice: 0,
  });
}
function removeRegularPurchaseLine(id: number) {
  regularPurchaseLines.value = regularPurchaseLines.value.filter((line) => line.id !== id);
}
function chooseRegularSku(line: RegularPurchaseLine) {
  const balance = stock.value.find((row) => row.skuCode === line.skuCode);
  if (!balance) return;
  line.itemName = balance.itemName;
  line.model = balance.model || "";
  line.unit = balance.unit || "";
  if (!line.warehouseCode) line.warehouseCode = balance.warehouseCode;
  line.unitPrice =
    prices.value.find((row) => row.name === supplier.value && row.skuCode === line.skuCode)
      ?.unitPrice || 0;
}
function changePurchaseMode(value: string | number | boolean | undefined) {
  if (value !== "mr" && value !== "regular") return;
  purchaseMode.value = value;
  if (value === "regular") {
    mode.value = "";
    if (!expectedDate.value) expectedDate.value = hkDay();
    if (!regularPurchaseLines.value.length) addRegularPurchaseLine();
    if (!supplier.value && supplierPickerRows.value.length)
      setPurchaseSupplier(supplierPickerRows.value[0].name);
  } else if (purchaseMrId.value) {
    run(() => loadPurchaseMr(purchaseMrId.value!));
  }
}
function selectPurchaseMr(id?: number) {
  if (!id) return;
  run(() => loadPurchaseMr(id));
}
function openSupplierPicker(target: "price" | "purchase" | "directory") {
  supplierPickerTarget.value = target;
  supplierPickerOpen.value = true;
}
function chooseSupplier(choice: SupplierPickerChoice) {
  if (supplierPickerTarget.value === "price") {
    price.value.name = choice.name;
    price.value.contact = choice.contact || "";
    price.value.phone = choice.phone || "";
    return;
  }
  if (supplierPickerTarget.value === "directory") {
    const existing = summarizeSupplier(choice.name);
    if (existing) {
      inspectSupplier(existing);
      return;
    }
    pendingDirectorySupplierName.value = choice.name;
    price.value = { ...emptyPrice(), ...choice };
    editingPrice.value = false;
    supplierTab.value = "prices";
    priceOpen.value = true;
    ElMessage.info(
      t(
        "供應商資料會隨首個物料價目保存，請補上 SKU 和單價。",
        "供應商資料會隨首個物料價目保存，請補上 SKU 和單價。",
        "Supplier details are saved with the first material price. Add an SKU and unit price.",
      ),
    );
    return;
  }
  setPurchaseSupplier(choice.name, choice);
}
function receiveBatch() {
  run(async () => {
    const mrId = arrival.value?.mrId;
    await api("pos/" + arrival.value!.id + "/receipts", "POST", {
      grn: grn.value,
      remark: memo.value,
      lines: inbound.value,
    });
    arrival.value = undefined;
    await extras();
    stock.value = await loadStock();
    if (mrId) {
      await open(mrId);
      await autoReleaseReadyStages();
    }
    ElMessage.success(t("已保存", "已儲存"));
  });
}
function openKitAction(
  action: "issue" | "return",
  row: KitRow,
  targetMrLineId?: number,
) {
  run(async () => {
    await open(row.mrId);
    kitAction.value = action;
    kitActionMrId.value = row.mrId;
    kitActionStageId.value = row.stageId;
    kitActionBatchNo.value = row.batchNo;
    quantities.value = {};
    if (action === "issue") {
      const selectedLine =
        kitIssueLines.value.find((line) => line.mrLineId === targetMrLineId) ||
        kitIssueLines.value[0];
      kitIssueLineId.value = selectedLine?.lineId;
      quantities.value.kitIssue = selectedLine?.qty || 0;
      recipients.value = activeStageRecipients(row.stageId);
      recipient.value = recipients.value[0]?.id;
      await loadKitLotsForIssueLine();
    } else {
      const selectedReturn =
        kitReturnIssues.value.find(
          (entry) => entry.mrLineId === targetMrLineId,
        ) || kitReturnIssues.value[0];
      kitReturnIssueId.value = selectedReturn?.issue.id;
    }
  });
}
function openMrKitAction(action: "issue" | "return", row: MrIssueRow) {
  const detail = mr.value;
  if (!detail) return;
  openKitAction(
    action,
    {
      mrId: detail.id,
      stageId: row.stageId,
      mrNo: detail.mrNo,
      stageName: phase(row.stageId) || "",
      batchNo: "",
      releasedAt: "",
      releasedQty: row.releasedQty,
      issuedQty: row.issuedQty,
      returnedQty: row.returnedQty,
    },
    row.mrLineId,
  );
}
function issueLotLocations(line: (typeof kitIssueLines.value)[number], skuCode: string) {
  if (line.sourceType === "STOCK") {
    const reservation = mr.value?.reservations.find((row) => row.id === line.sourceId);
    const balance = stock.value.find((row) => row.id === reservation?.balanceId);
    if (balance) return [balance.warehouseCode];
  }
  const locations = [
    ...new Set(
      stock.value
        .filter((row) => row.skuCode === skuCode && row.onHandQty > 0)
        .map((row) => row.warehouseCode),
    ),
  ];
  return locations.length ? locations : [""];
}
function prefillKitLotQuantities() {
  if (!kitLots.value.length || !kitSelectedIssueLine.value) {
    kitLotQuantities.value = {};
    return;
  }
  let remaining = Math.max(0, round(Number(quantities.value.kitIssue || 0)));
  const next: Record<number, number> = {};
  for (const lot of kitLots.value) {
    const quantity = round(Math.min(lot.remainingQty, remaining));
    next[lot.id] = quantity;
    remaining = round(remaining - quantity);
  }
  kitLotQuantities.value = next;
}
async function loadKitLotsForIssueLine() {
  const selected = kitSelectedIssueLine.value;
  const demand = kitSelectedIssueDemand.value;
  const version = ++kitLotsLoadVersion;
  kitLots.value = [];
  kitLotQuantities.value = {};
  kitLotsLoading.value = false;
  if (!selected || !demand?.skuCode) return;
  kitLotsLoading.value = true;
  const locations = issueLotLocations(selected, demand.skuCode);
  try {
    const groups = await Promise.all(
      locations.map((location) => {
        const query = new URLSearchParams({ sku: demand.skuCode, onlyAvailable: "true" });
        if (location) query.set("location", location);
        return api<StockLot[]>("warehouse/lots?" + query.toString());
      }),
    );
    if (version !== kitLotsLoadVersion || selected.lineId !== kitIssueLineId.value) return;
    const unique = new Map<number, StockLot>();
    for (const lot of groups.flat()) unique.set(lot.id, lot);
    kitLots.value = [...unique.values()].sort(
      (a, b) => b.receivedAt.localeCompare(a.receivedAt),
    );
    prefillKitLotQuantities();
  } catch {
    if (version === kitLotsLoadVersion) {
      kitLots.value = [];
      kitLotQuantities.value = {};
      ElMessage.error(t("載入庫存批次失敗，請重新整理後再試", "載入庫存批次失敗，請重新整理後再試", "Could not load stock lots. Refresh and retry."));
    }
  } finally {
    if (version === kitLotsLoadVersion) kitLotsLoading.value = false;
  }
}
function selectKitIssueLine() {
  quantities.value.kitIssue = kitSelectedIssueLine.value?.qty || 0;
  void loadKitLotsForIssueLine();
}
function stockTabChanged(name: string | number) {
  if (name !== "lots" || !selectedStock.value) return;
  const selected = selectedStock.value;
  const version = ++stockLotsLoadVersion;
  stockLotsLoading.value = true;
  const query = new URLSearchParams({
    sku: selected.skuCode,
    location: selected.warehouseCode,
    onlyAvailable: "false",
  });
  void api<StockLot[]>("warehouse/lots?" + query.toString())
    .then((rows) => {
      if (version !== stockLotsLoadVersion || selectedStock.value?.id !== selected.id) return;
      stockLots.value = rows.sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
    })
    .catch(() => {
      if (version === stockLotsLoadVersion)
        ElMessage.error(t("載入庫存批次失敗，請重新整理後再試", "載入庫存批次失敗，請重新整理後再試", "Could not load stock lots. Refresh and retry."));
    })
    .finally(() => {
      if (version === stockLotsLoadVersion) stockLotsLoading.value = false;
    });
}
function lotSourceName(sourceType: string) {
  const names: Record<string, string> = {
    OPENING: t("期初入库", "期初入庫", "Opening stock"),
    GRN: t("采购入库", "採購入庫", "Purchase receipt"),
    RETURN: t("退料入库", "退料入庫", "Return"),
    ADJUST: t("盘盈入库", "盤盈入庫", "Adjustment"),
    PO: t("采购入库", "採購入庫", "Purchase receipt"),
    STOCK: t("期初入库", "期初入庫", "Opening stock"),
  };
  return names[sourceType] || sourceType;
}
function submitKitAction() {
  run(async () => {
    if (kitAction.value === "issue") {
      const selectedLine = kitIssueLines.value.find(
        (line) => line.lineId === kitIssueLineId.value,
      );
      const qty = quantities.value.kitIssue;
      if (!selectedLine || !recipient.value || !qty) return;
      await api("releases/" + selectedLine.batchId + "/issues", "POST", {
        issuedTo: recipient.value,
        items: [
          {
            releaseLineId: selectedLine.lineId,
            qty,
            lotAllocations: kitLotAllocations.value,
          },
        ],
      });
    } else if (kitAction.value === "return") {
      const selectedIssue = kitReturnIssues.value.find(
        (entry) => entry.issue.id === kitReturnIssueId.value,
      );
      const qty = quantities.value.kitReturn;
      if (!selectedIssue || !qty) return;
      await api("issues/" + selectedIssue.issue.id + "/returns", "POST", {
        qty,
        remark: returnNotes.value[selectedIssue.issue.id],
      });
    } else return;
    const id = kitActionMrId.value;
    kitAction.value = "";
    quantities.value = {};
    ElMessage.success(t("已保存", "已儲存"));
    if (id) await open(id);
    await refreshNotices();
    await extras();
  });
}
function matches(x: object, excludedFacet?: string) {
  return Object.entries(x)
    .filter(([key]) => key !== excludedFacet)
    .map(([, value]) => value)
    .join(" ")
    .toLowerCase()
    .includes(keyword.value.trim().toLowerCase());
}
const poRows = computed(() =>
  pos.value.filter(
    (x) =>
      matches(x, "supplier") &&
      (!facet.value || x.supplier === facet.value) &&
      (!poStatus.value || x.status === poStatus.value),
  ),
);
const priceRows = computed(() =>
  prices.value.filter(
    (x) =>
      (!priceCategory.value ||
        product(x.skuCode)?.category === priceCategory.value) &&
      matches(x, "name") &&
      (!facet.value || x.name === facet.value),
  ),
);
const kitRows = computed(() => kit.value.filter((row) => matches(row))),
  noticeRows = computed(() => notices.value.filter((row) => matches(row)));
const paged = <T,>(xs: T[]) =>
  xs.slice((pageNo.value - 1) * 10, pageNo.value * 10);
const mrPageRows = computed(() => paged(visible.value));
const kitPageRows = computed(() => paged(kitRows.value));
const pendingKitAssignments = new Set<number>();
const pendingKitDetails = new Set<number>();
const kitDetails = ref<Record<number, Detail>>({});
function kitIssueReady(stageId: number) {
  return kitAssignedByStage.value[stageId] === true;
}
function kitCustomer(row: KitRow) {
  return row.customerName || kitDetails.value[row.mrId]?.header?.customerName || "—";
}
function kitWorkOrders(row: KitRow) {
  const direct = row.workOrderNo || row.orderNo;
  if (direct) return direct;
  return kitDetails.value[row.mrId]?.workOrders.map((order) => order.orderNo).filter(Boolean).join("、") || "—";
}
function kitMaterials(row: KitRow) {
  const direct = row.materialName || row.itemName;
  if (direct) return direct;
  return kitDetails.value[row.mrId]?.mrLines
    .filter((line) => line.stageId === row.stageId)
    .map((line) => [line.itemName, line.model, line.skuCode].filter(Boolean).join(" · "))
    .join("、") || "—";
}
function kitIssueStatus(row: KitRow) {
  if (row.releasedQty > 0 && row.issuedQty >= row.releasedQty)
    return t("已领完", "已領完", "Fully issued");
  return kitIssueReady(row.stageId)
    ? t("可领料", "可領料", "Ready to issue")
    : t("待派工", "待派工", "Awaiting assignment");
}
function kitIssueDisabledReason(row: KitRow) {
  if (row.releasedQty > 0 && row.issuedQty >= row.releasedQty)
    return t("此批次已领完", "此批次已領完", "This batch is fully issued");
  if (kitAssignedByStage.value[row.stageId] === false)
    return t("工单尚未分派师傅，待主管派工后可领料", "工單尚未分派師傅，待主管派工後可領料", "Assign a technician before issuing materials");
  if (kitAssignedByStage.value[row.stageId] === null)
    return t("正在读取派工状态", "正在讀取派工狀態", "Checking assignment status");
  return t("尚未完成派工", "尚未完成派工", "Assignment is not ready");
}
async function loadKitDetails(rows: KitRow[]) {
  const ids = [...new Set(rows.map((row) => row.mrId))].filter(
    (id) => !kitDetails.value[id] && !pendingKitDetails.has(id),
  );
  await Promise.all(
    ids.map(async (id) => {
      pendingKitDetails.add(id);
      try {
        const detail = await api<Detail>("mrs/" + id);
        kitDetails.value = { ...kitDetails.value, [id]: detail };
      } catch {
        // The table still uses any descriptive fields supplied by the kitting endpoint.
      } finally {
        pendingKitDetails.delete(id);
      }
    }),
  );
}
async function loadKitAssignments(rows: KitRow[]) {
  if (!props.write) return;
  const stages = [...new Map(rows.map((row) => [row.stageId, row.mrId]))];
  const ids = stages.filter(
    ([stageId]) =>
      !(stageId in kitAssignedByStage.value) &&
      !pendingKitAssignments.has(stageId),
  );
  await Promise.all(
    ids.map(async ([stageId, mrId]) => {
      pendingKitAssignments.add(stageId);
      kitAssignedByStage.value = { ...kitAssignedByStage.value, [stageId]: null };
      try {
        const people = await api<Recipient[]>(
          "warehouse/recipients?mrId=" + mrId + "&stageId=" + stageId,
        );
        kitAssignedByStage.value = {
          ...kitAssignedByStage.value,
          [stageId]: people.some((person) => person.assigned),
        };
      } catch {
        kitAssignedByStage.value = {
          ...kitAssignedByStage.value,
          [stageId]: null,
        };
      } finally {
        pendingKitAssignments.delete(stageId);
      }
    }),
  );
}
const total = computed(
  () =>
    (
      ({
        sp: provision.value,
        mr: visible.value,
        stock: stockRows.value,
        prices: supplierTab.value === "suppliers" ? supplierRows.value : priceRows.value,
        po: poRows.value,
        kit: kitRows.value,
        flow: movementRows.value,
        notices: noticeRows.value,
      }) as Record<string, unknown[]>
    )[page.value]?.length || 0,
);
watch(page, () => {
  keyword.value = facet.value = date.value = "";
  pageNo.value = 1;
});
watch(
  [page, mrPageRows],
  ([current]) => {
    if (current === "mr") void loadMrMetadata(mrPageRows.value);
  },
  { immediate: true },
);
watch(
  [page, kitPageRows, () => props.write],
  ([current, rows, enabled]) => {
    if (current === "kit") {
      void loadKitDetails(rows as KitRow[]);
      if (enabled) void loadKitAssignments(rows as KitRow[]);
    }
  },
  { immediate: true },
);
watch(
  [keyword, facet, date, filter, q, poStatus, low, skuFilter],
  () => (pageNo.value = 1),
);
watch(supplierTab, () => (pageNo.value = 1));
watch(filter, () => search());
watch(draft, () => search());
watch(supplier, () => {
  unitPrices.value = Object.fromEntries(
    pending.value.map((l) => [
      l.id,
      prices.value.find(
        (p) => p.name === supplier.value && p.skuCode === l.skuCode,
      )?.unitPrice || 0,
    ]),
  );
});
function historyOf(b: Balance, initialTab: "basic" | "flow" = "basic") {
  run(async () => {
    flow.value = await api("stock/movements");
    stockLotsLoadVersion += 1;
    stockLotsLoading.value = false;
    selectedStock.value = b;
    stockLots.value = [];
    stockDetailEditing.value = false;
    stockFlowTab.value = initialTab;
    skuHistory.value = b.skuCode;
  });
}
function beginStockDetailEdit() {
  if (!selectedStock.value) return;
  start("stock", selectedStock.value);
  editing.value = true;
  stockDetailEditing.value = true;
}
function cancelStockDetailEdit() {
  stockDetailEditing.value = false;
  editing.value = false;
  mode.value = "";
}
function closeStockDetail() {
  skuHistory.value = "";
  if (stockDetailEditing.value) {
    mode.value = "";
    editing.value = false;
  }
  stockDetailEditing.value = false;
}
function beginPriceDetailEdit() {
  if (!supplierInfo.value) return;
  price.value = { ...supplierInfo.value };
  editingPriceDetail.value = true;
}
function cancelPriceDetailEdit() {
  editingPriceDetail.value = false;
  if (supplierInfo.value) price.value = { ...supplierInfo.value };
}
function inspectPrice(row: typeof price.value) {
  supplierInfo.value = { ...row };
  price.value = { ...row };
  editingPriceDetail.value = false;
}
function inspectPriceById(id?: number) {
  if (id === undefined) return;
  const row = prices.value.find((item) => item.id === id);
  if (row) inspectPrice(row);
}
function inspectSupplier(row: SupplierSummary) {
  supplierDetail.value = { ...row };
}
function inspectSupplierByName(name: string) {
  const row = summarizeSupplier(name);
  if (row) inspectSupplier(row);
}
function addPriceForSupplier() {
  const selected = supplierDetail.value;
  if (!selected) return;
  supplierDetail.value = undefined;
  supplierTab.value = "prices";
  price.value = {
    ...emptyPrice(),
    name: selected.name,
    contact: selected.contact || "",
    phone: selected.phone || "",
  };
  editingPrice.value = false;
  priceOpen.value = true;
}
function closeSupplierDetail() {
  supplierDetail.value = undefined;
}
function savePriceDetail() {
  if (!price.value.id) return;
  run(async () => {
    const id = price.value.id!;
    await api("stock/prices/" + id, "PUT", price.value);
    await extras();
    supplierInfo.value = prices.value.find((row) => row.id === id);
    editingPriceDetail.value = false;
    ElMessage.success(t("已保存", "已儲存", "Saved"));
  });
}
async function removePrice(id: number) {
  if (
    !(await ElMessageBox.confirm(
      t("删除此价目？", "刪除此價目？", "Delete price?"),
    ).catch(() => false))
  )
    return;
  run(async () => {
    await api("stock/prices/" + id, "DELETE");
    await extras();
    if (supplierInfo.value?.id === id) {
      supplierInfo.value = undefined;
      editingPriceDetail.value = false;
    }
  });
}
function pickSku(l: (typeof draftMr.value.items)[number]) {
  const b = stock.value.find((x) => x.skuCode === l.skuCode);
  if (b) {
    l.itemName = b.itemName;
    l.model = b.model || "";
  }
}
async function extras() {
  if (page.value === "mr") await list();
  if (page.value === "po") pos.value = await api("warehouse/pos");
  if (page.value === "kit") {
    kit.value = await api("warehouse/kitting");
    kitAssignedByStage.value = {};
  }
  if (props.write) prices.value = await api("stock/prices");
  if (page.value === "flow") flow.value = await api("stock/movements");
  if (page.value === "notices") await refreshNotices();
}
function savePrice() {
  run(async () => {
    const directorySupplierName = pendingDirectorySupplierName.value;
    await api(
      editingPrice.value ? "stock/prices/" + price.value.id : "stock/prices",
      editingPrice.value ? "PUT" : "POST",
      price.value,
    );
    pendingDirectorySupplierName.value = "";
    priceOpen.value = false;
    await extras();
    ElMessage.success("已保存");
    if (directorySupplierName) {
      keyword.value = "";
      facet.value = "";
      supplierTab.value = "suppliers";
      const summary = summarizeSupplier(directorySupplierName);
      if (summary) inspectSupplier(summary);
    }
  });
}
function fillPriceSupplier(name: string) {
  const existing = prices.value.find((row) => row.name === name);
  price.value.contact = existing?.contact || "";
  price.value.phone = existing?.phone || "";
}

const pair = ref<Demand>(),
  matchId = ref<number>(),
  contracts = ref<Contract[]>([]),
  creating = ref(false),
  draftMr = ref({
    contractId: undefined as number | undefined,
    type: "P",
    stages: ["施工"],
    items: [{ stage: 1, skuCode: "", itemName: "", model: "", qty: 1 }],
  });
const selectedDraftContract = computed(() =>
  contracts.value.find((contract) => contract.id === draftMr.value.contractId),
);
function newMr() {
  run(async () => {
    draftMr.value = {
      contractId: undefined,
      type: "P",
      stages: ["施工"],
      items: [{ stage: 1, skuCode: "", itemName: "", model: "", qty: 1 }],
    };
    const list: Contract[] = [];
    while (true) {
      const rows = await api<Contract[]>(
        "contracts/search?q=" +
          (list.length ? "&before=" + list.at(-1)!.id : ""),
      );
      list.push(...rows);
      if (rows.length < 50) break;
    }
    contracts.value = list;
    creating.value = true;
  });
}
function createMr() {
  run(async () => {
    const id = await api<number>(
      "mrs",
      "POST",
      draftMr.value,
      crypto.randomUUID(),
    );
    creating.value = false;
    tab.value = "lines";
    pageNo.value = 1;
    await list();
    await open(id);
    panel.value = "mr";
  });
}
function mapLine() {
  run(async () => {
    const id = mr.value!.id;
    await api("mrs/" + id + "/lines/" + pair.value!.id + "/pair", "POST", {
      balanceId: matchId.value,
    });
    pair.value = undefined;
    await open(id);
  });
}
const stockRows = computed(() =>
  stock.value
    .map((balance) => {
      if (balance.warehouseCode !== "RETURN") return balance;
      const source = stock.value.find(
        (candidate) =>
          candidate.skuCode === balance.skuCode && candidate.warehouseCode !== "RETURN",
      );
      return {
        ...balance,
        category: balance.category || source?.category || "",
        model: balance.model || source?.model || "",
        brand: balance.brand || source?.brand || "",
      };
    })
    .filter(
      (b) =>
      [b.skuCode, b.itemName, b.brand, b.model]
        .join(" ")
        .toLowerCase()
        .includes(skuFilter.value.toLowerCase()) &&
      (!facet.value || b.category === facet.value) &&
      (!low.value || b.availableQty < b.safetyQty),
    ),
);
const movementRows = computed(() =>
  flow.value.filter(
    (x) =>
      matches(x, "kind") &&
      (!facet.value || x.kind === facet.value) &&
      (!date.value || x.createdAt.startsWith(date.value)) &&
      (route().tab !== "returns" || x.kind === "RETURN"),
  ).map((row) => ({
    ...row,
    location: movementLocation(row.location, row.skuCode),
    displayQty: quantityText(row.qty, unitForSku(row.skuCode)),
  })),
);
const mrType = ref(""),
  priceCategory = ref(""),
  selectedStock = ref<Balance>(),
  stockDetailEditing = ref(false),
  stockFlowTab = ref("basic"),
  stockLots = ref<StockLot[]>([]),
  stockLotsLoading = ref(false),
  supplierInfo = ref<typeof price.value>(),
  poInfo = ref<PO>(),
  poDetailTab = ref("items"),
  poPrintOpen = ref(false);
const poSupplierContact = computed(() =>
  poInfo.value ? summarizeSupplier(poInfo.value.supplier) : undefined,
);
let stockLotsLoadVersion = 0;
const product = (sku: string) => stock.value.find((b) => b.skuCode === sku);
const provision = computed(() =>
  mrs.value.filter((r) => (r.quotationId || r.tenderId) && matches(r)),
);
function resetFilters() {
  q.value =
    draft.value =
    filter.value =
    skuFilter.value =
    facet.value =
    keyword.value =
    poStatus.value =
    date.value =
    priceCategory.value =
    mrType.value =
      "";
  low.value = false;
  pageNo.value = 1;
  run(extras);
}
function methodName(x: string) {
  return (
    (
      {
        PENDING: t("待收货", "待收貨", "Pending"),
        PARTIAL_LOCKED: t(
          "部分到货 · 已锁定",
          "部分到貨 · 已鎖定",
          "Partial · locked",
        ),
        COMPLETED: t("已完成", "已完成", "Completed"),
        ISSUE: t("领料", "領料", "Issue"),
        RETURN: t("退库", "退庫", "Return"),
        RECEIVE: t("采购入库", "採購入庫", "Receipt"),
        GAIN: t("盘盈", "盤盈", "Gain"),
        LOSS: t("盘亏", "盤虧", "Loss"),
        COUNT: t("盘点", "盤點", "Count"),
        INITIAL: t("期初", "期初", "Opening"),
      } as Record<string, string>
    )[x] || t("库存调整", "庫存調整", "Adjustment")
  );
}
const hkDay = () =>
  new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Hong_Kong" });
const emitSection = defineEmits<{ section: [name: string] }>();
watch(page, (value) => emitSection("section", value), { immediate: true });
const poDetailSize = ref<DrawerSizeMode>("default");
const poDrawerSize = computed(() =>
  drawerWidthOf(poDetailSize.value, "min(680px,96vw)"),
);
function cyclePoDetailSize() {
  poDetailSize.value =
    poDetailSize.value === "default"
      ? "threeQuarter"
      : poDetailSize.value === "threeQuarter"
        ? "full"
        : "default";
}
function printPurchaseOrder() {
  window.print();
}
function poCreatedDate(po: PO) {
  if (po.createdAt) return po.createdAt.slice(0, 10);
  const encoded = po.poNo.match(/^PO-(\d{4})(\d{2})(\d{2})-/);
  return encoded ? `${encoded[1]}-${encoded[2]}-${encoded[3]}` : "—";
}
const priceDetailSize = ref<DrawerSizeMode>("default");
const priceDrawerSize = computed(() =>
  drawerWidthOf(priceDetailSize.value, "min(680px,96vw)"),
);
const supplierDirectorySize = ref<DrawerSizeMode>("default");
const supplierDirectoryDrawerSize = computed(() =>
  drawerWidthOf(supplierDirectorySize.value, "min(760px,96vw)"),
);
function cyclePriceDetailSize() {
  priceDetailSize.value =
    priceDetailSize.value === "default"
      ? "threeQuarter"
      : priceDetailSize.value === "threeQuarter"
        ? "full"
        : "default";
}
function cycleSupplierDirectorySize() {
  supplierDirectorySize.value =
    supplierDirectorySize.value === "default"
      ? "threeQuarter"
      : supplierDirectorySize.value === "threeQuarter"
        ? "full"
        : "default";
}
const stockFlowDetailSize = ref<DrawerSizeMode>("default");
const stockFlowDrawerSize = computed(() =>
  drawerWidthOf(stockFlowDetailSize.value, "min(680px,96vw)"),
);
function cycleStockFlowDetailSize() {
  stockFlowDetailSize.value =
    stockFlowDetailSize.value === "default"
      ? "threeQuarter"
      : stockFlowDetailSize.value === "threeQuarter"
        ? "full"
        : "default";
}
</script>
<template>
  <el-drawer
    :model-value="!!supplierInfo"
    @close="supplierInfo = undefined; editingPriceDetail = false"
    :size="priceDrawerSize"
  >
    <template #header>
      <DetailDrawerHeader
        :title="supplierInfo?.name || ''"
        :subtitle="supplierInfo ? supplierInfo.skuCode + ' · ' + (product(supplierInfo.skuCode)?.itemName || '') : ''"
        :size-mode="priceDetailSize"
        @cycle-size="cyclePriceDetailSize"
      />
    </template>
    <el-form
      v-if="supplierInfo && editingPriceDetail"
      id="warehouse-price-detail-form"
      class="warehouse-price-form"
      label-position="top"
      @submit.prevent="savePriceDetail"
    >
      <el-form-item :label="t('供应商', '供應商', 'Supplier')" required>
        <el-input v-model.trim="price.name" />
      </el-form-item>
      <el-form-item :label="t('联系人', '聯絡人', 'Contact')">
        <el-input v-model.trim="price.contact" />
      </el-form-item>
      <el-form-item :label="t('电话', '電話', 'Phone')">
        <el-input v-model.trim="price.phone" />
      </el-form-item>
      <el-form-item label="SKU" required>
        <el-select v-model="price.skuCode" filterable style="width: 100%">
          <el-option
            v-for="balance in stock"
            :key="balance.skuCode"
            :label="balance.skuCode + ' · ' + balance.itemName"
            :value="balance.skuCode"
          />
        </el-select>
      </el-form-item>
      <el-form-item :label="t('单价 HK$', '單價 HK$', 'Unit price HK$')" required>
        <el-input-number
          v-model="price.unitPrice"
          :min="0"
          :precision="2"
          :controls="false"
          style="width: 100%"
        />
      </el-form-item>
    </el-form>
    <div v-else-if="supplierInfo" class="warehouse-price-detail-grid">
      <div class="warehouse-price-detail-card">
        <span>{{ t("供應商", "供應商", "Supplier") }}</span>
        <strong>{{ supplierInfo.name || "—" }}</strong>
      </div>
      <div class="warehouse-price-detail-card">
        <span>SKU</span>
        <strong>{{ supplierInfo.skuCode || "—" }}</strong>
      </div>
      <div class="warehouse-price-detail-card">
        <span>{{ t("物料名稱", "物料名稱", "Material") }}</span>
        <strong>{{ product(supplierInfo.skuCode)?.itemName || "—" }}</strong>
      </div>
      <div class="warehouse-price-detail-card">
        <span>{{ t("聯絡人", "聯絡人", "Contact") }}</span>
        <strong>{{ supplierInfo.contact || "—" }}</strong>
      </div>
      <div class="warehouse-price-detail-card">
        <span>{{ t("電話", "電話", "Phone") }}</span>
        <strong>{{ supplierInfo.phone || "—" }}</strong>
      </div>
      <div class="warehouse-price-detail-card">
        <span>{{ t("單價", "單價", "Unit price") }}</span>
        <strong>{{ money(supplierInfo.unitPrice) }}</strong>
      </div>
    </div>
    <template #footer>
      <div class="warehouse-detail-footer">
        <template v-if="editingPriceDetail">
          <el-button :disabled="busy" @click="cancelPriceDetailEdit">{{ t("取消编辑", "取消編輯", "Cancel edit") }}</el-button>
          <el-button
            type="primary"
            native-type="submit"
            form="warehouse-price-detail-form"
            :loading="busy"
            :disabled="!price.name.trim() || !price.skuCode || !(price.unitPrice >= 0)"
          >{{ t("保存", "儲存", "Save") }}</el-button>
        </template>
        <template v-else-if="write && supplierInfo">
          <el-button type="danger" plain :disabled="busy" @click="removePrice(supplierInfo.id!)">{{ t("删除", "刪除", "Delete") }}</el-button>
          <el-button type="primary" :disabled="busy" @click="beginPriceDetailEdit">{{ t("编辑", "編輯", "Edit") }}</el-button>
        </template>
      </div>
    </template>
  </el-drawer
  ><el-drawer
    :model-value="!!supplierDetail"
    @close="closeSupplierDetail"
    :size="supplierDirectoryDrawerSize"
  >
    <template #header>
      <DetailDrawerHeader
        :title="supplierDetail?.name || ''"
        :subtitle="supplierDetail ? t('名下价目', '名下價目', 'Price entries') + ' · ' + supplierDirectoryPrices.length : ''"
        :size-mode="supplierDirectorySize"
        @cycle-size="cycleSupplierDirectorySize"
      />
    </template>
    <template v-if="supplierDetail">
      <div class="warehouse-price-detail-grid">
        <div class="warehouse-price-detail-card">
          <span>{{ t("供应商名称", "供應商名稱", "Supplier") }}</span>
          <strong>{{ supplierDetail.name }}</strong>
        </div>
        <div class="warehouse-price-detail-card">
          <span>{{ t("联系人", "聯絡人", "Contact") }}</span>
          <strong>{{ supplierDetail.contact || "—" }}</strong>
        </div>
        <div class="warehouse-price-detail-card">
          <span>{{ t("电话", "電話", "Phone") }}</span>
          <strong>{{ supplierDetail.phone || "—" }}</strong>
        </div>
        <div class="warehouse-price-detail-card">
          <span>{{ t("价目数", "價目數", "Price entries") }}</span>
          <strong>{{ supplierDirectoryPrices.length }}</strong>
        </div>
      </div>
      <h3 class="warehouse-supplier-price-heading">{{ t("供应商价目", "供應商價目", "Supplier prices") }}</h3>
      <el-table :data="supplierDirectoryPrices" class="warehouse-supplier-detail-table">
        <el-table-column prop="skuCode" label="SKU" min-width="130" />
        <el-table-column :label="t('物料名称', '物料名稱', 'Material')" min-width="210">
          <template #default="{ row }">{{ product(row.skuCode)?.itemName || "—" }}</template>
        </el-table-column>
        <el-table-column :label="t('规格', '規格', 'Model')" min-width="130">
          <template #default="{ row }">{{ product(row.skuCode)?.model || "—" }}</template>
        </el-table-column>
        <el-table-column :label="t('单位', '單位', 'Unit')" width="90">
          <template #default="{ row }">{{ product(row.skuCode)?.unit || "—" }}</template>
        </el-table-column>
        <el-table-column prop="unitPrice" align="right" :label="t('单价 HK$', '單價 HK$', 'Unit price HK$')" width="145">
          <template #default="{ row }">{{ money(row.unitPrice) }}</template>
        </el-table-column>
      </el-table>
    </template>
    <template #footer>
      <div class="warehouse-detail-footer">
        <el-button v-if="write && supplierDetail" type="primary" @click="addPriceForSupplier">{{ t("新增价目", "新增價目", "Add price") }}</el-button>
      </div>
    </template>
  </el-drawer
  ><el-drawer
    :model-value="!!poInfo"
    @close="poInfo = undefined"
    :size="poDrawerSize"
  >
    <template #header>
      <DetailDrawerHeader
        :title="poInfo?.poNo || ''"
        :subtitle="poInfo?.supplier || ''"
        :status="poInfo ? methodName(poInfo.status) : ''"
        :size-mode="poDetailSize"
        @cycle-size="cyclePoDetailSize"
      />
    </template>
    <template v-if="poInfo">
      <div class="warehouse-po-print-actions">
        <el-button type="primary" @click="poPrintOpen = true">{{ t("打印采购单", "列印採購單", "Print purchase order") }}</el-button>
      </div>
      <div class="warehouse-po-summary-grid">
        <div class="warehouse-price-detail-card">
          <span>{{ t("预计到货日", "預計到貨日", "Expected arrival") }}</span>
          <strong>{{ poInfo.expectedDate || "—" }}</strong>
        </div>
        <div class="warehouse-price-detail-card">
          <span>{{ t("采购总额", "採購總額", "PO total") }}</span>
          <strong>{{ money(poInfo.totalAmount) }}</strong>
        </div>
        <div class="warehouse-price-detail-card">
          <span>{{ t("客户参考", "客戶參考", "Client reference") }}</span>
          <strong>{{ poInfo.clientPoRef || "—" }}</strong>
        </div>
        <div class="warehouse-price-detail-card">
          <span>{{ t("关联材料需求", "關聯材料需求", "Material request") }}</span>
          <el-button
            v-if="poInfo.mrId && poInfo.mrNo"
            link
            type="primary"
            class="ec-act-primary"
            @click="inspect({ id: poInfo.mrId } as Mr); poInfo = undefined"
          >{{ poInfo.mrNo }}</el-button>
          <strong v-else>{{ t("常规补货", "常規補貨", "Regular replenishment") }}</strong>
        </div>
      </div>
      <el-tabs v-model="poDetailTab">
        <el-tab-pane name="items" :label="t('采购明细', '採購明細', 'Purchase details')">
          <div class="warehouse-po-table-scroll">
            <el-table :data="poInfo.lines" class="warehouse-po-detail-table">
              <el-table-column :label="t('物料', '物料', 'Material')" min-width="260">
        <template #default="{ row }">{{ row.itemName || (row.mrLineId ? material(row.mrLineId) : row.skuCode || "—") }}</template>
              </el-table-column>
              <el-table-column align="right" prop="orderedQty" :label="t('订购数量', '訂購數量', 'Ordered')" width="120" />
              <el-table-column align="right" prop="receivedQty" :label="t('已收数量', '已收數量', 'Received')" width="120" />
              <el-table-column align="right" :label="t('单价 HK$', '單價 HK$', 'Unit price HK$')" width="145">
                <template #default="{ row }">{{ money(row.unitPrice) }}</template>
              </el-table-column>
              <el-table-column align="right" :label="t('小计 HK$', '小計 HK$', 'Subtotal HK$')" width="145">
                <template #default="{ row }">{{ money(row.orderedQty * (row.unitPrice || 0)) }}</template>
              </el-table-column>
            </el-table>
          </div>
        </el-tab-pane>
        <el-tab-pane :name="'receipts'" :label="t('收货记录', '收貨記錄', 'Receipt history') + ' (' + poInfo.receipts.length + ')'">
          <div class="warehouse-po-table-scroll">
            <el-table :data="poInfo.receipts" class="warehouse-po-detail-table" :empty-text="t('暂无收货记录', '暫無收貨記錄', 'No receipt records')">
              <el-table-column prop="grn" label="GRN" min-width="170" />
              <el-table-column prop="receivedAt" :formatter="formatTime" :label="t('收货时间', '收貨時間', 'Received at')" width="170" />
              <el-table-column :label="t('物料', '物料', 'Material')" min-width="260">
                <template #default="{ row }">
                  {{ poInfo.lines.find((line) => line.id === row.poLineId)?.itemName || material(poInfo.lines.find((line) => line.id === row.poLineId)?.mrLineId) }}
                </template>
              </el-table-column>
              <el-table-column align="right" prop="receivedQty" :label="t('收货数量', '收貨數量', 'Quantity')" width="120" />
              <el-table-column prop="remark" :label="t('备注', '備註', 'Note')" min-width="180" show-overflow-tooltip />
            </el-table>
          </div>
        </el-tab-pane>
      </el-tabs>
    </template></el-drawer
  ><el-dialog
    v-model="poPrintOpen"
    append-to-body
    class="warehouse-po-print-dialog"
    width="min(960px, 96vw)"
    :title="(poInfo?.poNo || '') + ' · PURCHASE ORDER'"
  >
    <div v-if="poPrintOpen && poInfo" class="ec-print-stage">
      <article class="ec-print-document ec-po-document">
        <ECPrintLetterhead title="PURCHASE ORDER">
          <span>PO No.: {{ poInfo.poNo }}</span><br />
          <span>Date: {{ poCreatedDate(poInfo) }}</span><br />
          <span>Expected arrival: {{ poInfo.expectedDate || "—" }}</span><br />
          <span>Material request: {{ poInfo.mrNo || "Regular replenishment" }}</span>
        </ECPrintLetterhead>
        <section class="ec-print-box ec-po-supplier">
          <strong class="ec-print-box-title">To Supplier</strong>
          <div class="ec-print-box-body">
            <strong>{{ poInfo.supplier || "—" }}</strong>
            <p>Contact: {{ poSupplierContact?.contact || "—" }}</p>
            <p>Tel: {{ poSupplierContact?.phone || "—" }}</p>
            <p v-if="poInfo.clientPoRef">Client PO reference: {{ poInfo.clientPoRef }}</p>
          </div>
        </section>
        <table class="ec-po-lines">
          <colgroup><col class="ec-po-item-col" /><col /><col class="ec-po-qty-col" /><col class="ec-po-price-col" /><col class="ec-po-amount-col" /></colgroup>
          <thead><tr><th>Item</th><th>SKU &amp; Description</th><th>Qty</th><th>Unit Price (HK$)</th><th>Amount (HK$)</th></tr></thead>
          <tbody>
            <tr v-for="(line, index) in poInfo.lines" :key="line.id">
              <td>{{ index + 1 }}</td>
              <td>
                <strong>{{ line.skuCode || "—" }}</strong>
                <div>{{ line.itemName || (line.mrLineId ? material(line.mrLineId) : "—") }}</div>
                <div v-if="line.model">Model: {{ line.model }}</div>
                <div v-if="line.warehouseCode">Delivery location: {{ line.warehouseCode }}</div>
              </td>
              <td>{{ line.orderedQty }} {{ line.unit || "" }}</td>
              <td>{{ money(line.unitPrice || 0) }}</td>
              <td>{{ money(line.orderedQty * (line.unitPrice || 0)) }}</td>
            </tr>
            <tr v-if="!poInfo.lines.length"><td colspan="5">No purchase order lines recorded.</td></tr>
          </tbody>
        </table>
        <p class="ec-print-total">Total: <span class="ec-print-double-underline">HK$ {{ money(poInfo.totalAmount) }}</span></p>
        <div class="ec-po-approval-grid">
          <section><strong>Remarks / Terms</strong><p>—</p></section>
          <section class="ec-po-approval-signature">
            <strong>For and on behalf of EC InfoTech Limited</strong>
            <div class="ec-print-stamp-slot">Company seal</div>
            <div class="ec-po-sign-line">Authorized Signature / Date</div>
          </section>
        </div>
        <div class="ec-print-badge-strip">Company certifications and authorised partner badges</div>
        <footer class="ec-print-footer">
          Unit D, 3/F, Block 2, Camel Paint Building, 62 Hoi Yuen Road, Kwun Tong, Kowloon, Hong Kong<br />
          Tel: 2876 2990 &nbsp; Fax: 3101 0616 &nbsp; Email: cs@ecinfohk.com &nbsp; Website: www.ecinfohk.com
        </footer>
      </article>
    </div>
    <template #footer>
      <el-button @click="poPrintOpen = false">{{ t("关闭", "關閉", "Close") }}</el-button>
      <el-button type="primary" @click="printPurchaseOrder">{{ t("打印 / 导出 PDF", "列印 / 導出 PDF", "Print / PDF") }}</el-button>
    </template>
  </el-dialog
  ><el-dialog
    :model-value="purchaseStartOpen"
    class="ec-dialog-lg"
    append-to-body
    destroy-on-close
    :title="t('新增采购单', '新增採購單', 'New purchase order')"
    :close-on-click-modal="!busy"
    :close-on-press-escape="!busy"
    :show-close="!busy"
    @close="purchaseStartOpen = false; mode = ''; purchaseMrId = undefined"
  >
    <el-form id="warehouse-purchase-start-form" class="warehouse-purchase-form" label-position="top" @submit.prevent="save">
      <div class="warehouse-purchase-mode">
        <el-radio-group v-model="purchaseMode" :disabled="busy" @change="changePurchaseMode">
          <el-radio-button label="mr">{{ t("关联缺口 MR", "關聯缺口 MR", "Shortage MR") }}</el-radio-button>
          <el-radio-button label="regular">{{ t("常规补货", "常規補貨", "Regular replenishment") }}</el-radio-button>
        </el-radio-group>
      </div>
      <div class="warehouse-purchase-head">
        <el-form-item v-if="purchaseMode === 'mr'" required :label="t('关联缺口 MR', '關聯缺口 MR', 'Shortage MR')">
          <el-select
            v-model="purchaseMrId"
            filterable
            :disabled="busy || !purchaseOptions.length"
            @change="selectPurchaseMr"
            :placeholder="purchaseOptions.length ? t('选择有采购缺口的 MR', '選擇有採購缺口的 MR') : t('暂无可采购的 MR', '暫無可採購的 MR')"
            style="width: 100%"
          >
            <el-option
              v-for="request in purchaseOptions"
              :key="request.id"
              :value="request.id"
              :label="[request.mrNo, request.customerName, request.contractNo, state(request.status)].filter(Boolean).join(' · ')"
            />
          </el-select>
        </el-form-item>
        <el-form-item required :label="t('供应商', '供應商', 'Supplier')">
          <div class="warehouse-supplier-control">
            <el-select
              :model-value="supplier"
              filterable
              allow-create
              :disabled="busy || (purchaseMode === 'mr' && !purchaseDetailReady)"
              :placeholder="t('选择或输入供应商', '選擇或輸入供應商', 'Select or enter a supplier')"
              style="width: 100%"
              @change="setPurchaseSupplier"
            >
              <el-option v-for="option in supplierPickerRows" :key="option.name" :value="option.name" :label="option.name" />
            </el-select>
            <el-button link type="primary" :disabled="busy || (purchaseMode === 'mr' && !purchaseDetailReady)" @click="openSupplierPicker('purchase')">🔍 {{ t("选择供应商", "選擇供應商", "Find supplier") }}</el-button>
          </div>
        </el-form-item>
        <el-form-item :label="t('联系人', '聯絡人', 'Contact')">
          <el-input v-model.trim="purchaseSupplierContact" :disabled="busy || (purchaseMode === 'mr' && !purchaseDetailReady)" maxlength="120" />
        </el-form-item>
        <el-form-item :label="t('电话', '電話', 'Phone')">
          <el-input v-model.trim="purchaseSupplierPhone" :disabled="busy || (purchaseMode === 'mr' && !purchaseDetailReady)" maxlength="80" />
        </el-form-item>
        <el-form-item required :label="t('预计到货日', '預計到貨日', 'Expected arrival')">
          <el-date-picker
            v-model="expectedDate"
            value-format="YYYY-MM-DD"
            :disabled="busy || (purchaseMode === 'mr' && !purchaseDetailReady)"
            :disabled-date="(d: Date) => d.toLocaleDateString('sv-SE') < hkDay()"
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item :label="t('客户 PO 参考号（选填）', '客戶 PO 參考號（選填）', 'Client PO reference (optional)')">
          <el-input v-model.trim="clientRef" :disabled="busy || (purchaseMode === 'mr' && !purchaseDetailReady)" maxlength="128" />
        </el-form-item>
      </div>
      <div v-if="purchaseMode === 'mr' && purchaseDetailReady" class="warehouse-purchase-lines">
        <div class="warehouse-purchase-context">
          <strong>{{ mr?.mrNo }}</strong>
          <span>{{ mr?.header?.customerName || purchaseOptions.find((row) => row.id === purchaseMrId)?.customerName || "—" }}</span>
          <span>{{ t('缺口明細', '缺口明細', 'Shortage lines') }} · {{ pending.length }}</span>
        </div>
        <el-empty
          v-if="!pending.length"
          :description="t('此 MR 目前沒有可採購缺口', '此 MR 目前沒有可採購缺口', 'This MR has no outstanding shortage')"
        />
        <template v-else>
          <div class="warehouse-po-table-scroll">
            <el-table
              class="warehouse-mr-purchase-table"
              :data="pending"
              table-layout="fixed"
            >
              <el-table-column :label="t('阶段', '階段', 'Stage')" width="110">
                <template #default="{ row }">{{ phase(row.stageId) || "—" }}</template>
              </el-table-column>
              <el-table-column :label="t('物料 / SKU', '物料 / SKU', 'Material / SKU')" min-width="220">
                <template #default="{ row }">
                  <div class="warehouse-mr-purchase-material">
                    <strong>{{ row.itemName || "—" }}</strong>
                    <span>{{ [row.model, row.skuCode].filter(Boolean).join(" · ") || "—" }}</span>
                  </div>
                </template>
              </el-table-column>
              <el-table-column align="right" :label="t('待采购量', '待採購量', 'Shortage')" width="110">
                <template #default="{ row }">{{ gap(row as Demand) }} {{ unitForSku(row.skuCode) }}</template>
              </el-table-column>
              <el-table-column align="right" :label="t('本次采购量', '本次採購量', 'Order quantity')" width="150">
                <template #default="{ row }">
                  <el-input-number
                    v-model="orderQty[row.id]"
                    :min="0"
                    :max="gap(row as Demand)"
                    :step="quantityStep(unitForSku(row.skuCode))"
                    :precision="quantityPrecision(unitForSku(row.skuCode))"
                    :controls="false"
                    style="width: 110px"
                  />
                </template>
              </el-table-column>
              <el-table-column align="right" :label="t('单价 (HK$)', '單價 (HK$)', 'Unit price (HK$)')" width="150">
                <template #default="{ row }">
                  <el-input-number
                    v-model="unitPrices[row.id]"
                    :min="0"
                    :precision="2"
                    :controls="false"
                    style="width: 120px"
                  />
                </template>
              </el-table-column>
              <el-table-column align="right" :label="t('小计 (HK$)', '小計 (HK$)', 'Subtotal (HK$)')" width="150">
                <template #default="{ row }">{{
                  money((orderQty[row.id] || 0) * (unitPrices[row.id] || 0))
                }}</template>
              </el-table-column>
            </el-table>
          </div>
          <p class="warehouse-po-total">{{ t("合计", "合計", "Total") }} {{ money(items.reduce((total, item) => total + item.orderedQty * item.unitPrice, 0)) }}</p>
        </template>
      </div>
      <div v-else-if="purchaseMode === 'regular'" class="warehouse-purchase-lines">
        <div class="warehouse-purchase-context">
          <strong>{{ t("常规补货", "常規補貨", "Regular replenishment") }}</strong>
          <span>{{ t("此 PO 不关联 MR；收货后将按指定库位增加库存。", "此 PO 不關聯 MR；收貨後將按指定庫位增加庫存。", "This PO has no MR; receipts increase stock at the selected location.") }}</span>
        </div>
        <div class="warehouse-regular-po-heading">
          <span>{{ t("物料明细", "物料明細", "Material lines") }}</span>
          <el-button type="primary" plain :disabled="busy" @click="addRegularPurchaseLine">+ {{ t("新增物料", "新增物料", "Add material") }}</el-button>
        </div>
        <div class="warehouse-regular-po-lines">
          <section v-for="(line, index) in regularPurchaseLines" :key="line.id" class="warehouse-regular-po-line">
            <div class="warehouse-regular-po-line-head">
              <strong>{{ t("物料", "物料", "Material") }} {{ index + 1 }}</strong>
              <el-button link type="danger" :disabled="busy || regularPurchaseLines.length === 1" @click="removeRegularPurchaseLine(line.id)">{{ t("移除", "移除", "Remove") }}</el-button>
            </div>
            <div class="warehouse-regular-po-fields">
              <el-form-item required label="SKU">
                <el-select v-model="line.skuCode" filterable allow-create default-first-option style="width: 100%" @change="chooseRegularSku(line)">
                  <el-option v-for="item in regularSkuOptions" :key="item.skuCode" :value="item.skuCode" :label="item.skuCode + ' · ' + item.itemName" />
                </el-select>
              </el-form-item>
              <el-form-item required :label="t('物料名称', '物料名稱', 'Material name')">
                <el-input v-model.trim="line.itemName" maxlength="200" />
              </el-form-item>
              <el-form-item :label="t('规格型号', '規格型號', 'Model')">
                <el-input v-model.trim="line.model" maxlength="120" />
              </el-form-item>
              <el-form-item :label="t('单位', '單位', 'Unit')">
                <el-input v-model.trim="line.unit" maxlength="30" />
              </el-form-item>
              <el-form-item required :label="t('入库库位', '入庫庫位', 'Warehouse location')">
                <el-input v-model.trim="line.warehouseCode" maxlength="80" />
              </el-form-item>
              <el-form-item required :label="t('采购数量', '採購數量', 'Order quantity')">
                <el-input-number v-model="line.orderedQty" :min="quantityMin(line.unit)" :step="quantityStep(line.unit)" :precision="quantityPrecision(line.unit)" style="width: 100%" />
              </el-form-item>
              <el-form-item :label="t('单价 HK$', '單價 HK$', 'Unit price HK$')">
                <el-input-number v-model="line.unitPrice" :min="0" :precision="2" :controls="false" style="width: 100%" />
              </el-form-item>
            </div>
          </section>
        </div>
        <p class="warehouse-po-total">{{ t("合计", "合計", "Total") }} {{ money(regularItems.reduce((total, item) => total + item.orderedQty * (item.unitPrice || 0), 0)) }}</p>
      </div>
      <el-empty v-else-if="purchaseMode === 'mr' && purchaseMrId && busy" :description="t('正在載入 MR 明細…', '正在載入 MR 明細…', 'Loading MR details…')" />
      <el-empty v-else-if="purchaseMode === 'mr' && !purchaseOptions.length" :description="t('目前沒有可採購的 MR', '目前沒有可採購的 MR', 'No purchaseable MR is available')" />
    </el-form>
    <template #footer>
      <el-button
        type="primary"
        native-type="submit"
        form="warehouse-purchase-start-form"
        :loading="busy"
        :disabled="purchaseMode === 'mr' ? (!purchaseDetailReady || !pending.length || !expectedDate || expectedDate < hkDay() || !supplier.trim() || !items.length) : !regularPurchaseReady"
      >{{ t("建立采购单", "建立採購單", "Create purchase order") }}</el-button>
    </template>
  </el-dialog
  ><section class="work-list warehouse-page">
  <div class="work-tools warehouse-toolbar" v-if="page === 'sp'">
    <el-button @click="resetFilters">{{ t("重置", "重置", "Reset") }}</el-button>
  </div>
  <template v-if="page === 'sp'"
    ><h3>{{ t("备货管理", "備貨管理", "Provisioning") }} · SP</h3>
    <el-button
      @click="
        page = 'po';
        run(extras);
      "
      >{{ t("采购收货", "採購收貨", "Purchases") }}</el-button
    >
    <el-table :data="paged(provision)" @row-click="inspect"
      ><el-table-column prop="mrNo" label="MR" min-width="175" /><el-table-column
        :label="t('来源', '來源', 'Source')"
        min-width="150"
        ><template #default="{ row }"
          >{{
            row.quotationId
              ? t("报价", "報價", "Quote")
              : t("标书", "標書", "Tender")
          }}
          #{{ row.quotationId || row.tenderId }}</template
        ></el-table-column
      ><el-table-column :label="t('备货进度', '備貨進度', 'Progress')" min-width="130"
        ><template #default="{ row }">{{
          row.status === "PENDING_CHECK"
            ? t("待备货", "待備貨", "Pending")
            : ["FULLY_ISSUED", "ALL_RELEASED"].includes(row.status)
              ? t("已就绪", "已就緒", "Ready")
              : t("备货中", "備貨中", "Preparing")
        }}</template></el-table-column
      ></el-table
    ></template
  >
  <div
    class="work-tools warehouse-toolbar"
    v-if="['po', 'kit', 'flow'].includes(page)"
  >
    <div class="warehouse-filter-group">
      <el-input
        v-model="keyword"
        clearable
        :placeholder="t('关键词', '關鍵詞', 'Search')"
      />
    <el-select
      v-if="['po', 'flow'].includes(page) || (page === 'prices' && supplierTab === 'prices')"
      v-model="facet"
      filterable
      clearable
      :placeholder="page === 'flow' ? t('方式') : t('供应商', '供應商')"
      ><el-option
        v-for="x in new Set(
          page === 'flow'
            ? flow.map((r) => r.kind)
            : page === 'po'
              ? pos.map((r) => r.supplier)
              : prices.map((r) => r.name),
        )"
        :value="x"
        :label="page === 'flow' ? methodName(x) : x"
    /></el-select>
    <el-select
      v-if="page === 'prices' && supplierTab === 'prices'"
      clearable
      v-model="priceCategory"
      :placeholder="t('分类', '分類', 'Category')"
      ><el-option
        v-for="x in new Set(stock.map((b) => b.category).filter(Boolean))"
        :value="x"
    /></el-select>
    <el-select
      v-if="page === 'po'"
      v-model="poStatus"
      clearable
      :placeholder="t('状态', '狀態')"
      ><el-option
        v-for="x in new Set(pos.map((p) => p.status))"
        :label="methodName(x)"
        :value="x"
    /></el-select>
    <el-date-picker
      v-if="page === 'flow'"
      v-model="date"
      value-format="YYYY-MM-DD"
    />
    </div>
    <el-button @click="resetFilters">{{ t("重置", "重置", "Reset") }}</el-button>
    <div class="work-actions">
      <CsvExport
        v-if="page === 'po'"
        name="PO"
        :rows="poRows"
        columns="PO=poNo MR=mrNo 供应商=supplier 状态=status 金额=totalAmount 到货日=expectedDate 客户参考=clientPoRef"
      />
      <CsvExport
        v-if="page === 'flow'"
        name="出入库流水"
        :rows="movementRows"
        columns="时间=createdAt SKU=skuCode 库位=location 批次号=lotNo 方式=kind 数量=qty 原因=reason 经办人=actor"
      />
      <el-button v-if="page === 'po' && write" type="primary" @click="newPurchase">
        + {{ t("新增采购单", "新增採購單", "New purchase order") }}
      </el-button>
      <el-button
        v-if="page === 'kit'"
        @click="
          page = 'flow';
          run(extras);
        "
      >{{ t("出入庫流水", "出入庫流水", "Movements") }}</el-button>
      <el-button
        v-if="page === 'flow'"
        @click="
          page = 'kit';
          run(extras);
        "
      >{{ t("備料領退", "備料領退", "Kitting") }}</el-button>
    </div>
  </div>
  <el-table
    v-if="page === 'po'"
    :data="paged(poRows)"
    @row-click="inspectPo"
  >
    <el-table-column
      :label="t('状态', '狀態')"
      width="115"
      ><template #default="{ row }"
        ><StatusTag :status="row.status">{{
          row.status === "COMPLETED"
            ? t("已到齐", "已到齊", "Received")
            : row.status === "PARTIAL_LOCKED"
              ? t("部分到货", "部分到貨", "Partial")
              : t("待到货", "待到貨", "Pending")
        }}</StatusTag>
        · {{ row.receivedLines }}/{{ row.totalLines }}</template
      ></el-table-column
    >
    <el-table-column prop="poNo" label="PO" min-width="175" /><el-table-column
      label="MR"
      min-width="175"
    ><template #default="{ row }">{{ row.mrNo || t("常规补货", "常規補貨", "Regular") }}</template></el-table-column><el-table-column
      prop="supplier"
      :label="t('供应商', '供應商')"
      min-width="180"
    /><el-table-column
      prop="clientPoRef"
      :label="t('客户参考', '客戶參考', 'Reference')"
      min-width="200"
    /><el-table-column
      prop="expectedDate"
      :label="t('预计到货日', '預計到貨日', 'Expected arrival')"
      width="160"
      min-width="160"
    /><el-table-column label="HK$" width="130"
      ><template #default="{ row }">{{ money(row.totalAmount) }}</template></el-table-column
    >
    <el-table-column label="GRN" min-width="160"
      ><template #default="{ row }">{{
        [...new Set(row.receipts.map((r: { grn: string }) => r.grn))].join(", ")
      }}</template></el-table-column
    >
    <el-table-column :label="t('操作')" fixed="right" width="190"
      ><template #default="{ row }">
        <div class="ec-table-actions">
          <el-button
            v-if="row.status === 'COMPLETED'"
            link
            type="primary"
            @click.stop="inspectPo(row as PO)"
            >{{ t("详情", "詳情", "Details") }}</el-button
          ><el-button
            v-else-if="write"
            link
            type="primary"
            class="ec-act-primary"
            @click.stop="receiveAll(row as PO)"
            >{{ t("收货", "收貨", "Receive") }}</el-button>
        </div>
      </template></el-table-column
    ></el-table
  >
  <el-table
    v-if="page === 'kit'"
    class="warehouse-kit-table"
    :data="kitPageRows"
    :row-style="{ height: '58px' }"
    @row-click="(r) => inspect({ id: r.mrId } as Mr)"
  >
    <el-table-column :label="t('领料状态', '領料狀態', 'Issue status')" width="125">
      <template #default="{ row }">
        <StatusTag :status="row.releasedQty > 0 && row.issuedQty >= row.releasedQty ? 'FULLY_ISSUED' : kitIssueReady(row.stageId) ? 'PREPARING' : 'PENDING_ROUTE'">{{ kitIssueStatus(row as KitRow) }}</StatusTag>
      </template>
    </el-table-column>
    <el-table-column prop="mrNo" label="MR" min-width="155" />
    <el-table-column prop="batchNo" :label="t('批次')" width="105" />
    <el-table-column prop="stageName" :label="t('阶段', '階段')" min-width="130" />
    <el-table-column :label="t('客户', '客戶', 'Customer')" min-width="150">
      <template #default="{ row }">{{ kitCustomer(row as KitRow) }}</template>
    </el-table-column>
    <el-table-column :label="t('关联工单', '關聯工單', 'Work orders')" min-width="230" show-overflow-tooltip>
      <template #default="{ row }">{{ kitWorkOrders(row as KitRow) }}</template>
    </el-table-column>
    <el-table-column :label="t('物料', '物料', 'Materials')" min-width="280" show-overflow-tooltip>
      <template #default="{ row }">{{ kitMaterials(row as KitRow) }}</template>
    </el-table-column>
    <el-table-column align="right" prop="releasedQty" :label="t('已放行')" width="105" />
    <el-table-column align="right" prop="issuedQty" :label="t('已领', '已領')" width="95" />
    <el-table-column align="right" prop="returnedQty" :label="t('已退仓', '已退倉')" width="105" />
    <el-table-column v-if="write" fixed="right" width="150" :label="t('操作')">
      <template #default="{ row }">
        <div class="ec-table-actions">
          <el-tooltip
            :content="kitIssueDisabledReason(row as KitRow)"
            :disabled="kitIssueReady(row.stageId) && row.issuedQty < row.releasedQty"
            placement="top"
          >
            <span>
              <el-button
                link
                type="primary"
                class="ec-act-primary"
                :disabled="!kitIssueReady(row.stageId) || row.releasedQty <= 0 || row.issuedQty >= row.releasedQty"
                @click.stop="openKitAction('issue', row as KitRow)"
              >{{ t("领料", "領料", "Issue") }}</el-button>
            </span>
          </el-tooltip>
          <el-button
            link
            type="primary"
            class="ec-act-primary"
            :disabled="row.issuedQty <= row.returnedQty"
            @click.stop="openKitAction('return', row as KitRow)"
          >{{ t("退料", "退料", "Return") }}</el-button>
        </div>
      </template>
    </el-table-column>
  </el-table>
  <el-dialog
    :model-value="!!arrival"
    @close="arrival = undefined"
    class="ec-dialog-md"
    append-to-body
    destroy-on-close
    :title="arrival?.poNo"
    :close-on-click-modal="!busy"
    :close-on-press-escape="!busy"
    ><el-form id="warehouse-grn-form" label-position="top" @submit.prevent="receiveBatch"
      ><el-button
        @click="
          arrival?.lines.forEach(
            (l) => (received[l.id] = round(l.orderedQty - l.receivedQty)),
          )
        "
        >{{
          t("一键填满尚欠数", "一鍵填滿尚欠數", "Fill outstanding")
        }}</el-button
      ><el-form-item label="GRN"
        ><el-input v-model="grn" maxlength="128" /></el-form-item
      ><el-form-item
        v-for="l in arrival?.lines"
        :key="l.id"
        :label="
          (l.itemName || material(l.mrLineId)) +
          ' · ' +
          (l.orderedQty - l.receivedQty)
        "
        ><el-input-number
          v-model="received[l.id]"
          :min="0"
          :max="round(l.orderedQty - l.receivedQty)"
          :step="quantityStep(unitForSku(l.skuCode) || l.unit || unitForMrLine(l.mrLineId))"
          :precision="quantityPrecision(unitForSku(l.skuCode) || l.unit || unitForMrLine(l.mrLineId))" /></el-form-item
      ><el-form-item :label="t('备注', '備註')"
        ><el-input v-model="memo" maxlength="500" /></el-form-item
      ></el-form>
    <template #footer>
      <el-button :disabled="busy" @click="arrival = undefined">{{ t("取消", "取消", "Cancel") }}</el-button>
      <el-button
        type="primary"
        native-type="submit"
        form="warehouse-grn-form"
        :loading="busy"
        :disabled="!grn.trim() || !inbound.length"
        >{{ t("确认收货", "確認收貨", "Confirm receipt") }}</el-button>
    </template></el-dialog
  >
  <el-dialog
    :model-value="!!kitAction"
    class="ec-dialog-md"
    append-to-body
    destroy-on-close
    :title="kitAction === 'issue' ? t('領料', '領料', 'Issue') : t('退倉', '退倉', 'Return')"
    :close-on-click-modal="!busy"
    :close-on-press-escape="!busy"
    @close="kitAction = ''"
  >
    <el-form id="warehouse-kit-action-form" label-position="top" @submit.prevent="submitKitAction">
      <template v-if="kitAction === 'issue'">
        <el-form-item required :label="t('領料人', '領料人', 'Recipient')">
          <el-select v-model="recipient" filterable style="width: 100%">
            <el-option
              v-for="person in recipients"
              :key="person.id"
              :value="person.id"
              :label="person.name + ' · ' + t('当前派工师傅', '目前派工師傅', 'Current assignee')"
            />
          </el-select>
        </el-form-item>
        <el-form-item required :label="t('放行物料', '放行物料', 'Released item')">
          <el-select v-model="kitIssueLineId" style="width: 100%" @change="selectKitIssueLine">
            <el-option
              v-for="entry in kitIssueLines"
              :key="entry.lineId"
              :value="entry.lineId"
              :label="entry.batchNo + ' · ' + material(entry.mrLineId) + ' · ' + t('可領', '可領') + ' ' + entry.qty"
            />
          </el-select>
        </el-form-item>
        <el-form-item required :label="t('領料數量', '領料數量', 'Issue quantity')">
          <el-input-number
            v-model="quantities.kitIssue"
            :min="quantityMin(unitForMrLine(kitSelectedIssueLine?.mrLineId))"
            :max="kitSelectedIssueLine?.qty || 0.001"
            :step="quantityStep(unitForMrLine(kitSelectedIssueLine?.mrLineId))"
            :precision="quantityPrecision(unitForMrLine(kitSelectedIssueLine?.mrLineId))"
            style="width: 100%"
          />
        </el-form-item>
        <div class="warehouse-kit-lot-allocation">
          <div class="warehouse-kit-lot-heading">
            <strong>{{ t("批次分配", "批次分配", "Lot allocation") }}</strong>
            <span>{{ t("已分配合計 / 本次領料數", "已分配合計 / 本次領料數", "Allocated / issue quantity") }}: {{ kitLotAllocationTotal }} / {{ quantities.kitIssue || 0 }}</span>
          </div>
          <p v-if="kitLotsLoading" class="warehouse-kit-lot-hint">{{ t("正在載入可用批次…", "正在載入可用批次…", "Loading available lots…") }}</p>
          <el-table
            v-if="kitLots.length"
            :data="kitLots"
            size="small"
            :empty-text="t('暫無可用批次', '暫無可用批次', 'No available lots')"
          >
            <el-table-column prop="lotNo" :label="t('批次號', '批次號', 'Lot')" min-width="125" />
            <el-table-column prop="sourceNo" :label="t('來源單號', '來源單號', 'Source')" min-width="145" />
            <el-table-column prop="remainingQty" align="right" :label="t('剩餘可用量', '剩餘可用量', 'Remaining')" width="115" />
            <el-table-column align="right" :label="t('本次出庫', '本次出庫', 'Issue now')" width="160">
              <template #default="{ row }">
                <el-input-number
                  v-model="kitLotQuantities[row.id]"
                  :min="0"
                  :max="row.remainingQty"
                  :step="quantityStep(unitForMrLine(kitSelectedIssueLine?.mrLineId))"
                  :precision="quantityPrecision(unitForMrLine(kitSelectedIssueLine?.mrLineId))"
                  :controls="false"
                  style="width: 130px"
                />
              </template>
            </el-table-column>
          </el-table>
          <el-empty
            v-else-if="!kitLotsLoading"
            :description="t('此物料沒有可用庫存批次', '此物料沒有可用庫存批次', 'No available stock lots for this material')"
          />
          <p class="warehouse-kit-lot-hint">{{ t("系統按最新入庫批次優先預填；可逐行調整分配。", "系統按最新入庫批次優先預填；可逐行調整分配。", "Latest lots are prefilled first; adjust each allocation as needed.") }}</p>
        </div>
      </template>
      <template v-else-if="kitAction === 'return'">
        <el-form-item required :label="t('領料記錄', '領料記錄', 'Issue record')">
          <el-select v-model="kitReturnIssueId" style="width: 100%">
            <el-option
              v-for="entry in kitReturnIssues"
              :key="entry.issue.id"
              :value="entry.issue.id"
              :label="entry.batchNo + ' · ' + material(entry.mrLineId) + ' · ' + entry.issue.issuedAt.slice(0, 10) + ' · ' + t('可退', '可退') + ' ' + entry.remaining"
            />
          </el-select>
        </el-form-item>
        <el-form-item required :label="t('退倉數量', '退倉數量', 'Return quantity')">
          <el-input-number
            v-model="quantities.kitReturn"
            :min="quantityMin(unitForMrLine(kitSelectedReturn?.mrLineId))"
            :max="kitSelectedReturn?.remaining || 0.001"
            :step="quantityStep(unitForMrLine(kitSelectedReturn?.mrLineId))"
            :precision="quantityPrecision(unitForMrLine(kitSelectedReturn?.mrLineId))"
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item :label="t('備註', '備註', 'Note')">
          <el-input v-model="returnNotes[kitReturnIssueId || 0]" maxlength="500" />
        </el-form-item>
      </template>
    </el-form>
    <template #footer>
      <el-button :disabled="busy" @click="kitAction = ''">{{ t("取消", "取消", "Cancel") }}</el-button>
      <el-button
        type="primary"
        native-type="submit"
        form="warehouse-kit-action-form"
        :loading="busy"
        :disabled="kitAction === 'issue' ? (!recipient || !kitSelectedIssueLine || !quantities.kitIssue || !kitLotAllocationReady) : (!kitSelectedReturn || !quantities.kitReturn)"
      >{{ kitAction === "issue" ? t("確認領料", "確認領料", "Confirm issue") : t("確認退倉", "確認退倉", "Confirm return") }}</el-button>
    </template>
  </el-dialog>
  <el-drawer
    :model-value="!!skuHistory"
    @close="closeStockDetail"
    :size="stockFlowDrawerSize"
  >
    <template #header>
      <DetailDrawerHeader
        :title="skuHistory"
        :subtitle="selectedStock?.itemName || ''"
        :size-mode="stockFlowDetailSize"
        @cycle-size="cycleStockFlowDetailSize"
      />
    </template>
    <el-tabs v-model="stockFlowTab" @tab-change="stockTabChanged">
      <el-tab-pane name="basic" :label="t('基本资料', '基本資料', 'Overview')">
        <el-form
          v-if="selectedStock && stockDetailEditing"
          id="warehouse-stock-detail-form"
          class="warehouse-material-grid warehouse-stock-detail-form"
          label-position="top"
          @submit.prevent="save"
        >
          <el-form-item :label="t('库位', '庫位', 'Location')">
            <el-input :model-value="warehouseLabel(warehouse)" disabled />
          </el-form-item>
          <el-form-item label="SKU">
            <el-input v-model="sku" disabled />
          </el-form-item>
          <el-form-item required :label="t('物料名称', '物料名稱', 'Material name')">
            <el-input v-model.trim="name" maxlength="200" />
          </el-form-item>
          <el-form-item :label="t('分类', '分類', 'Category')">
            <el-select filterable v-model="extra.category" style="width: 100%">
              <el-option
                v-for="category in [...new Set([...stock.map((b) => b.category).filter(Boolean), '設備', '配件', '耗材', '其他'])]"
                :key="category"
                :value="category"
              />
            </el-select>
          </el-form-item>
          <el-form-item :label="t('规格型号', '規格型號', 'Model')">
            <el-input v-model.trim="extra.model" maxlength="120" />
          </el-form-item>
          <el-form-item :label="t('品牌', '品牌', 'Brand')">
            <el-input v-model.trim="extra.brand" maxlength="100" />
          </el-form-item>
          <el-form-item :label="t('单位', '單位', 'Unit')">
            <el-select filterable v-model="extra.unit" style="width: 100%">
              <el-option v-for="unitName in ['件', '個', '套', '箱', '米', '卷', '包', '台', '支']" :key="unitName" :value="unitName" />
            </el-select>
          </el-form-item>
          <el-form-item :label="t('安全库存', '安全庫存', 'Safety stock')">
            <el-input-number :min="0" v-model="extra.safetyQty" :step="quantityStep(extra.unit)" :precision="quantityPrecision(extra.unit)" style="width: 100%" />
          </el-form-item>
          <el-form-item :label="t('参考成本', '參考成本', 'Reference cost')">
            <el-input-number :min="0" v-model="extra.referenceCost" :precision="2" style="width: 100%" />
          </el-form-item>
          <el-form-item :label="t('销售单价', '銷售單價', 'Sale price')">
            <el-input-number v-model="extra.salesPrice" :min="0" :precision="2" style="width: 100%" />
          </el-form-item>
          <el-form-item :label="t('产地', '產地', 'Origin')">
            <el-input v-model.trim="extra.origin" maxlength="80" />
          </el-form-item>
        </el-form>
        <div v-else-if="selectedStock" class="warehouse-stock-info-grid">
          <div
            v-for="(labelText, key) in {
              skuCode: '產品編號',
              itemName: '貨品名稱',
              category: '分類',
              brand: '品牌',
              model: '規格',
              unit: '單位',
              origin: '產地',
              salesPrice: '銷售單價',
              referenceCost: '參考成本',
              safetyQty: '安全庫存',
              warehouseCode: '庫位',
              onHandQty: '現有量',
              reservedQty: '已預留',
              availableQty: '可用量',
            }"
            :key="key"
            class="warehouse-stock-info-card"
          >
            <span>{{ t(labelText) }}</span>
            <strong>{{
              ["salesPrice", "referenceCost"].includes(String(key))
                ? hkd(Number(selectedStock[key]))
                : key === "warehouseCode"
                  ? warehouseLabel(selectedStock.warehouseCode)
                  : selectedStock[key] ?? "—"
            }}</strong>
          </div>
        </div>
      </el-tab-pane>
      <el-tab-pane name="lots" :disabled="stockDetailEditing" :label="t('库存批次', '庫存批次', 'Stock lots')">
        <div class="warehouse-stock-flow-scroll">
          <el-table
            class="warehouse-stock-flow-table"
            :data="stockLots"
            :empty-text="stockLotsLoading ? t('正在載入批次…', '正在載入批次…', 'Loading lots…') : t('暫無庫存批次', '暫無庫存批次', 'No stock lots')"
          >
            <el-table-column prop="lotNo" :label="t('批次號', '批次號', 'Lot number')" min-width="150" />
            <el-table-column :label="t('來源', '來源', 'Source')" width="130">
              <template #default="{ row }">{{ lotSourceName(row.sourceType) }}</template>
            </el-table-column>
            <el-table-column prop="sourceNo" :label="t('來源單號', '來源單號', 'Source number')" min-width="170" />
            <el-table-column prop="receivedAt" :formatter="formatTime" :label="t('入庫時間', '入庫時間', 'Received at')" width="170" />
            <el-table-column prop="receivedQty" align="right" :label="t('入庫量', '入庫量', 'Received')" width="110" />
            <el-table-column prop="remainingQty" align="right" :label="t('剩餘可用量', '剩餘可用量', 'Remaining')" width="130" />
            <el-table-column align="right" :label="t('採購單價', '採購單價', 'Unit cost')" width="140">
              <template #default="{ row }">{{ row.unitCost == null ? "—" : money(row.unitCost) }}</template>
            </el-table-column>
          </el-table>
        </div>
      </el-tab-pane>
      <el-tab-pane name="flow" :disabled="stockDetailEditing" :label="t('出入库流水', '出入庫流水', 'Movements')">
        <div class="warehouse-stock-flow-scroll">
          <el-table class="warehouse-stock-flow-table" :data="flow.filter((x) => x.skuCode === skuHistory)">
            <el-table-column prop="createdAt" :formatter="formatTime" :label="t('时间', '時間')" width="150" />
            <el-table-column :label="t('库位', '庫位', 'Location')" min-width="175">
              <template #default="{ row }">{{ movementLocation(row.location, row.skuCode) }}</template>
            </el-table-column>
            <el-table-column :label="t('批次号', '批次號', 'Lot number')" min-width="150">
              <template #default="{ row }">{{ row.lotNo || '—' }}</template>
            </el-table-column>
            <el-table-column prop="kind" :formatter="(_r: any, _c: any, v: string) => methodName(v)" :label="t('方式')" min-width="120" />
            <el-table-column :label="t('数量', '數量')" width="100" align="right">
              <template #default="{ row }">{{ quantityText(row.qty, unitForSku(row.skuCode)) }}</template>
            </el-table-column>
            <el-table-column prop="reason" :label="t('原因')" min-width="240" show-overflow-tooltip />
          </el-table>
        </div>
      </el-tab-pane>
    </el-tabs>
    <template #footer>
      <div v-if="write && selectedStock && stockFlowTab === 'basic'" class="warehouse-detail-footer">
        <template v-if="stockDetailEditing">
          <el-button :disabled="busy" @click="cancelStockDetailEdit">{{ t("取消编辑", "取消編輯", "Cancel edit") }}</el-button>
          <el-button
            type="primary"
            native-type="submit"
            form="warehouse-stock-detail-form"
            :loading="busy"
            :disabled="!name.trim()"
          >{{ t("保存", "儲存", "Save") }}</el-button>
        </template>
        <template v-else>
          <el-button type="primary" :disabled="busy" @click="beginStockDetailEdit">{{ t("编辑", "編輯", "Edit") }}</el-button>
          <el-button type="primary" :disabled="busy" @click="start('stock', selectedStock)">{{ t("盘点", "盤點", "Count") }}</el-button>
        </template>
      </div>
    </template>
  </el-drawer>
  <el-dialog
    :model-value="!!pair"
    @close="pair = undefined"
    :title="t('配对物料', '配對物料')"
    ><el-select v-model="matchId" filterable
      ><el-option
        v-for="b in stock"
        :value="b.id"
        :label="b.skuCode + ' · ' + b.itemName" /></el-select
    ><el-button @click="mapLine" :disabled="!matchId">{{
      t("确认配对", "確認配對")
    }}</el-button></el-dialog
  >
  <el-dialog
    v-model="creating"
    class="ec-dialog-lg"
    append-to-body
    destroy-on-close
    :title="t('新建 MR', '新建 MR', 'New MR')"
    :close-on-click-modal="!busy"
    :close-on-press-escape="!busy"
    :show-close="!busy"
  >
    <el-form
      id="warehouse-mr-form"
      class="warehouse-mr-form"
      label-position="top"
      @submit.prevent="createMr"
    >
      <div class="warehouse-mr-head">
        <el-form-item required :label="t('合同', '合同', 'Contract')">
          <el-select v-model="draftMr.contractId" filterable style="width: 100%">
            <el-option
              v-for="c in contracts"
              :key="c.id"
              :label="c.contract_no + ' · ' + c.name"
              :value="c.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item required :label="t('物料类型', '物料類型', 'Material type')">
          <el-select v-model="draftMr.type" style="width: 100%">
            <el-option value="P" label="P" />
            <el-option value="M" label="M · 維護" />
            <el-option value="I" label="I · 安裝" />
          </el-select>
        </el-form-item>
        <el-form-item :label="t('客户名称', '客戶名稱', 'Customer')">
          <el-input :model-value="selectedDraftContract?.name || ''" readonly />
        </el-form-item>
        <el-form-item :label="t('服务地址', '服務地址', 'Service address')">
          <el-input :model-value="selectedDraftContract?.address || ''" readonly />
        </el-form-item>
      </div>
      <section class="warehouse-mr-stages">
        <h3>{{ t("施工階段", "施工階段", "Stages") }}</h3>
        <div class="warehouse-mr-stage-grid">
          <label
            v-for="(_, i) in draftMr.stages"
            :key="'stage-' + i"
            class="warehouse-mr-stage-field"
          >
            <span>{{ t('階段名稱', '階段名稱', 'Stage name') }} {{ i + 1 }}</span>
            <el-input v-model.trim="draftMr.stages[i]" maxlength="120" />
          </label>
          <el-button class="warehouse-mr-add-stage" @click="draftMr.stages.push('')">
            + {{ t("新增階段", "新增階段", "Add stage") }}
          </el-button>
        </div>
      </section>
      <section class="warehouse-mr-lines">
        <h3>{{ t("需求物料", "需求物料", "Required materials") }}</h3>
        <el-table :data="draftMr.items" class="warehouse-mr-demand-table" border table-layout="fixed">
          <el-table-column :label="t('階段', '階段', 'Stage')" width="145">
            <template #default="{ row }">
              <el-select v-model="row.stage" style="width: 100%">
                <el-option
                  v-for="(n, j) in draftMr.stages"
                  :key="'stage-option-' + j"
                  :value="j + 1"
                  :label="n || t('階段', '階段') + ' ' + (j + 1)"
                />
              </el-select>
            </template>
          </el-table-column>
          <el-table-column :label="t('SKU（選填）', 'SKU（選填）', 'SKU (optional)')" min-width="220">
            <template #default="{ row }">
              <el-select
                v-model="row.skuCode"
                filterable
                clearable
                style="width: 100%"
                @change="pickSku(row as any)"
              >
                <el-option
                  v-for="b in stock"
                  :key="b.id"
                  :value="b.skuCode"
                  :label="b.skuCode + ' · ' + b.itemName + ' · ' + warehouseLabel(b.warehouseCode) + ' · ' + t('可用量') + ' ' + b.availableQty"
                />
              </el-select>
            </template>
          </el-table-column>
          <el-table-column :label="t('品名', '品名', 'Item name')" min-width="190">
            <template #default="{ row }">
              <el-input v-model.trim="row.itemName" maxlength="200" />
            </template>
          </el-table-column>
          <el-table-column :label="t('規格型號', '規格型號', 'Model')" min-width="150">
            <template #default="{ row }">
              <el-input v-model.trim="row.model" maxlength="120" />
            </template>
          </el-table-column>
          <el-table-column :label="t('需求數量', '需求數量', 'Quantity')" width="130" align="right">
            <template #default="{ row }">
              <el-input-number
                v-model="row.qty"
                :min="quantityMin(unitForSku(row.skuCode))"
                :step="quantityStep(unitForSku(row.skuCode))"
                :precision="quantityPrecision(unitForSku(row.skuCode))"
                :controls="false"
                style="width: 100%"
              />
            </template>
          </el-table-column>
          <el-table-column fixed="right" :label="t('操作', '操作', 'Action')" width="78" align="center">
            <template #default="{ $index }">
              <el-button
                link
                type="danger"
                :disabled="draftMr.items.length < 2"
                @click="draftMr.items.splice($index, 1)"
              >{{ t("刪除", "刪除", "Remove") }}</el-button>
            </template>
          </el-table-column>
        </el-table>
        <el-button
          @click="draftMr.items.push({ stage: 1, skuCode: '', itemName: '', model: '', qty: 1 })"
        >+ {{ t("新增物料", "新增物料", "Add item") }}</el-button>
      </section>
    </el-form>
    <template #footer>
      <div class="warehouse-dialog-footer">
        <el-button
          type="primary"
          native-type="submit"
          form="warehouse-mr-form"
          :loading="busy"
          :disabled="!draftMr.contractId || draftMr.stages.some((s) => !s.trim()) || !draftMr.items.length || draftMr.items.some((l) => !l.itemName.trim() || !(l.qty > 0))"
        >{{ t("建立 MR", "建立 MR", "Create MR") }}</el-button>
      </div>
    </template>
  </el-dialog>
  <div class="ledger" v-if="page === 'prices'">
    <el-dialog
      v-model="priceOpen"
      class="ec-dialog-md warehouse-price-dialog"
      append-to-body
      destroy-on-close
      @close="pendingDirectorySupplierName = ''"
      :close-on-click-modal="!busy"
      :close-on-press-escape="!busy"
      :show-close="!busy"
      :title="
        editingPrice ? t('编辑价目', '編輯價目') : t('新增价目', '新增價目')
      "
    >
      <el-form
        id="warehouse-price-form"
        class="warehouse-price-form"
        label-position="top"
        @submit.prevent="savePrice"
      >
        <el-form-item :label="t('供应商', '供應商', 'Supplier')" required>
          <div class="warehouse-supplier-control">
            <el-select
              v-model="price.name"
              filterable
              allow-create
              default-first-option
              style="width: 100%"
              @change="fillPriceSupplier"
            >
              <el-option
                v-for="option in supplierPickerRows"
                :key="option.name"
                :label="option.name"
                :value="option.name"
              />
            </el-select>
            <el-button link type="primary" @click="openSupplierPicker('price')">🔍 {{ t("选择供应商", "選擇供應商", "Find supplier") }}</el-button>
          </div>
        </el-form-item>
        <el-form-item :label="t('联系人', '聯絡人', 'Contact')">
          <el-input v-model.trim="price.contact" />
        </el-form-item>
        <el-form-item :label="t('电话', '電話', 'Phone')">
          <el-input v-model.trim="price.phone" />
        </el-form-item>
        <el-form-item label="SKU" required>
          <el-select filterable v-model="price.skuCode" style="width: 100%">
            <el-option
              v-for="b in stock"
              :label="b.skuCode + ' · ' + b.itemName"
              :value="b.skuCode"
            />
          </el-select>
        </el-form-item>
        <el-form-item :label="t('单价 HK$', '單價 HK$', 'Unit price HK$')" required>
          <el-input-number v-model="price.unitPrice" :min="0" :precision="2" :controls="false" style="width: 100%" />
        </el-form-item>
      </el-form>
      <template #footer>
        <div class="warehouse-dialog-footer">
          <el-button
            type="primary"
            native-type="submit"
            form="warehouse-price-form"
            :loading="busy"
          >{{ t("保存价目", "儲存價目", "Save price") }}</el-button>
        </div>
      </template>
    </el-dialog
    >
    <div class="work-tabs-toolbar warehouse-supplier-tabs-toolbar">
      <el-tabs v-model="supplierTab" class="warehouse-supplier-tabs">
        <el-tab-pane name="prices" :label="t('供应商价目', '供應商價目', 'Supplier prices')" />
        <el-tab-pane name="suppliers" :label="t('供应商', '供應商', 'Suppliers')" />
      </el-tabs>
      <div class="work-actions">
        <CsvExport
          v-if="supplierTab === 'prices'"
          name="供应商价目"
          :rows="priceRows"
          columns="供应商=name 联系人=contact 电话=phone SKU=skuCode 单价=unitPrice"
        />
        <el-button
          v-if="supplierTab === 'prices' && write"
          type="primary"
          @click="price = emptyPrice(); editingPrice = false; priceOpen = true"
        >{{ t("新增价目", "新增價目") }}</el-button>
        <el-button
          v-if="supplierTab === 'suppliers' && write"
          type="primary"
          @click="openSupplierPicker('directory')"
        >+ {{ t("新增供应商", "新增供應商", "Add supplier") }}</el-button>
      </div>
    </div>
    <div class="work-tools warehouse-toolbar warehouse-price-toolbar">
      <div class="warehouse-filter-group">
        <el-input
          v-model="keyword"
          clearable
          :placeholder="t('关键词', '關鍵詞', 'Search')"
        />
        <el-select
          v-if="supplierTab === 'prices'"
          v-model="facet"
          filterable
          clearable
          :placeholder="t('供应商', '供應商')"
        >
          <el-option
            v-for="name in new Set(prices.map((row) => row.name))"
            :key="name"
            :value="name"
            :label="name"
          />
        </el-select>
        <el-select
          v-if="supplierTab === 'prices'"
          v-model="priceCategory"
          clearable
          :placeholder="t('分类', '分類', 'Category')"
        >
          <el-option
            v-for="category in new Set(stock.map((balance) => balance.category).filter(Boolean))"
            :key="category"
            :value="category"
            :label="category"
          />
        </el-select>
      </div>
      <el-button @click="resetFilters">{{ t("重置", "重置", "Reset") }}</el-button>
    </div>
    <el-table v-if="supplierTab === 'prices'" :data="paged(priceRows)" @row-click="inspectPriceById($event.id)"
      ><el-table-column
        prop="name"
        :label="t('供应商', '供應商')"
        min-width="180"
      /><el-table-column
        v-for="(title, key) in {
          itemName: '货品名称',
          model: '规格',
          unit: '单位',
          category: '类型',
        }"
        :label="t(title, key === 'itemName' ? '貨品名稱' : key === 'model' ? '規格' : key === 'unit' ? '單位' : '類型')"
        :min-width="key === 'itemName' ? 220 : key === 'model' ? 150 : key === 'unit' ? 90 : 120"
        ><template #default="{ row }">{{
          product(row.skuCode)?.[key] || "—"
        }}</template></el-table-column
      /><el-table-column
        prop="contact"
        :label="t('联系人', '聯繫人')"
        min-width="150"
      /><el-table-column
        prop="phone"
        :label="t('电话', '電話')"
      min-width="175"
      /><el-table-column prop="skuCode" label="SKU" min-width="130" /><el-table-column
        prop="unitPrice"
        :label="t('单价 HK$', '單價 HK$')"
        width="130"
        :formatter="(_row: any, _column: any, value: number) => money(value)"
      /><el-table-column :label="t('操作')" fixed="right" width="120"
        ><template #default="{ row }">
          <div class="ec-table-actions">
            <el-button link type="primary" class="ec-act-primary" @click.stop="inspectPriceById(row.id)">{{
              t("详情", "詳情", "Details")
            }}</el-button>
          </div>
        </template></el-table-column
      ></el-table>
    <el-table v-else :data="paged(supplierRows)" @row-click="inspectSupplierByName($event.name)">
      <el-table-column prop="name" :label="t('供应商名称', '供應商名稱', 'Supplier')" min-width="220" />
      <el-table-column prop="contact" :label="t('联系人', '聯絡人', 'Contact')" min-width="170">
        <template #default="{ row }">{{ row.contact || "—" }}</template>
      </el-table-column>
      <el-table-column prop="phone" :label="t('电话', '電話', 'Phone')" min-width="170">
        <template #default="{ row }">{{ row.phone || "—" }}</template>
      </el-table-column>
      <el-table-column prop="priceCount" align="right" :label="t('价目数', '價目數', 'Price entries')" width="120" />
      <el-table-column :label="t('操作', '操作', 'Action')" fixed="right" width="120">
        <template #default="{ row }">
          <div class="ec-table-actions">
            <el-button link type="primary" class="ec-act-primary" @click.stop="inspectSupplierByName(row.name)">{{ t("详情", "詳情", "Details") }}</el-button>
          </div>
        </template>
      </el-table-column>
    </el-table>
  </div>
  <el-table v-if="page === 'flow'" :data="paged(movementRows)"
    ><el-table-column
      v-for="(n, k) in {
        createdAt: '时间',
        skuCode: 'SKU',
        location: '库位',
        kind: '方式',
        qty: '数量',
        reason: '原因 / GRN',
        actor: '经办人',
      }"
      :label="t(n)"
      :prop="k === 'qty' ? 'displayQty' : k"
      :min-width="k === 'createdAt' ? 150 : k === 'reason' ? 180 : k === 'skuCode' ? 130 : 110"
      :formatter="
        k === 'createdAt'
          ? formatTime
          : k === 'kind'
            ? (_r: any, _c: any, v: string) => methodName(v)
            : undefined
      "
  /><el-table-column :label="t('批次号', '批次號', 'Lot number')" prop="lotNo" min-width="150">
      <template #default="{ row }">{{ row.lotNo || '—' }}</template>
    </el-table-column></el-table>
  <template v-if="page === 'mr'">
    <div class="ledger">
      <div class="work-tools warehouse-toolbar">
        <div class="warehouse-filter-group">
        <el-input
          clearable
          v-model="draft"
          :prefix-icon="Search"
          @clear="search"
          :placeholder="
            t(
              'MR / 合同 / 客户',
              'MR / 合同 / 客戶',
              'MR / contract / customer',
            )
          " />
          <el-select
            clearable
            v-model="mrType"
            :placeholder="t('申料类型', '申料類型', 'Source')"
            ><el-option value="Q" :label="t('报价', '報價', 'Quote')" /><el-option
              value="T"
              :label="t('标书', '標書', 'Tender')" /><el-option
              value="M"
              :label="t('手工', '手工', 'Manual')"
          /></el-select>
        <el-select
          v-model="filter"
          clearable
          :placeholder="t('全部状态', '全部狀態')"
          ><el-option v-for="s in states" :key="s" :value="s" :label="state(s)"
        /></el-select>
        </div>
        <el-button @click="resetFilters">{{ t("重置", "重置", "Reset") }}</el-button>
        <div class="work-actions">
          <CsvExport
            :name="warehouseMrApplicationTitle()"
            :rows="visible"
            columns="MR=mrNo 客户=customerName 合同=contractNo 项数=itemCount 工单=orderNos 来源报价=quotationId 标书=tenderId 手工类型=manualType 创建时间=createdAt 状态=status"
          />
          <el-button type="primary" v-if="manual" @click="newMr">{{
            t("新建 MR")
          }}</el-button>
        </div>
      </div>
      <el-table
        :data="mrPageRows"
        @row-click="inspect"
        highlight-current-row
      >
        <el-table-column :label="t('状态', '狀態')" min-width="110"
          ><template #default="{ row }"
            ><StatusTag :status="row.status">{{
              state(row.status)
            }}</StatusTag></template
          ></el-table-column
        >
        <el-table-column
          prop="mrNo"
          min-width="175"
          :label="t('MR申请单号', 'MR 申請單號', 'MR request No.')"
        />
        <el-table-column
          prop="customerName"
          :label="t('客户', '客戶')"
          min-width="200"
        /><el-table-column
          prop="contractNo"
          min-width="165"
          class-name="mr-contract-column"
          :label="t('合同')"
        /><el-table-column
          prop="itemCount"
          :label="t('项数', '項數', 'Items')"
          width="90"
        /><el-table-column
          prop="orderNos"
          min-width="210"
          class-name="mr-order-column"
          :label="t('关联工单', '關聯工單', 'Orders')"
        /><el-table-column :label="t('类型', '類型', 'Type')" min-width="130"
          ><template #default="{ row }">{{
            mrMetadata[row.id]?.type ||
            (row.manualType ? categoryLabel(row.manualType) : t("读取中", "讀取中", "Loading"))
          }}</template></el-table-column
        ><el-table-column :label="t('申料來源', '申料來源', 'Request source')" min-width="150"
          ><template #default="{ row }">{{
            mrMetadata[row.id]?.source || requestSource(row as MrListRow)
          }}</template></el-table-column
        ><el-table-column :label="t('場地', '場地', 'Site')" min-width="190" show-overflow-tooltip
          ><template #default="{ row }">{{
            mrMetadata[row.id]?.site || t("读取中", "讀取中", "Loading")
          }}</template></el-table-column
        ><el-table-column :label="t('來源單據', '來源單據', 'Source record')" min-width="130"
          ><template #default="{ row }"
            ><EntityLink
              v-if="row.tenderId"
              module="tenders"
              :id="row.tenderId" /><span v-else-if="row.manualContractId"
              >手工 MR · {{ row.manualType }}</span
            ><EntityLink
              v-else
              module="quotes"
              :id="row.quotationId" /></template
        ></el-table-column>
        <el-table-column :label="t('创建时间', '建立時間')" width="150"
          ><template #default="{ row }">{{
            (row.createdAt || "—").replace("T", " ").slice(0, 16)
          }}</template></el-table-column
        >
        <el-table-column align="right" fixed="right" width="120" :label="t('操作')"
          ><template #default="{ row }">
            <div class="ec-table-actions">
              <el-button
                link
                type="primary"
                :disabled="busy"
                @click.stop="inspect(row as Mr)"
                >{{ t("详情", "詳情", "Details") }}</el-button>
            </div>
          </template></el-table-column
        ></el-table
      >
      <div class="summary">
        <el-button v-if="more" :loading="busy" @click="run(() => list(true))">{{
          t("加载更多", "載入更多")
        }}</el-button>
      </div>
    </div>
  </template>
  <div v-if="page === 'stock'">
    <div class="work-tools warehouse-toolbar">
      <div class="warehouse-filter-group">
      <el-input
        clearable
        v-model="skuFilter"
        :placeholder="
          t(
            'SKU / 名称 / 型号 / 品牌',
            'SKU / 名稱 / 型號 / 品牌',
            'SKU / name / model / brand',
          )
        "
        style="width: 200px"
      /><el-select
        style="width: 150px"
        v-model="facet"
        clearable
        :placeholder="t('分类', '分類')"
        ><el-option
          v-for="x in new Set(stock.map((b) => b.category).filter(Boolean))"
          :value="x" /></el-select
      ><el-checkbox v-model="low">{{ t("仅低库存", "僅低庫存") }}</el-checkbox>
      </div>
      <el-button @click="resetFilters">{{ t("重置", "重置", "Reset") }}</el-button>
      <div class="work-actions">
        <CsvExport
          name="库存"
          :rows="stockRows"
          columns="库位=warehouseCode SKU=skuCode 品名=itemName 实存=onHandQty 安全库存=safetyQty 预留=reservedQty 可用=availableQty 分类=category 品牌=brand 型号=model 单位=unit 参考成本=referenceCost 售价=salesPrice 产地=origin"
        />
        <el-button v-if="write" type="primary" @click="start('stock')">{{
          t("新增物料")
        }}</el-button>
      </div>
    </div>
    <el-table class="warehouse-stock-ledger-table" :data="paged(stockRows)" @row-click="(row) => historyOf(row as Balance)">
      <el-table-column prop="skuCode" label="SKU" min-width="130" />
      <el-table-column prop="itemName" :label="t('物料名称', '物料名稱')" min-width="220" />
      <el-table-column prop="category" :label="t('分类', '分類')" min-width="120" />
      <el-table-column prop="model" :label="t('型号', '型號')" min-width="150" />
      <el-table-column prop="brand" :label="t('品牌')" min-width="130" />
      <el-table-column :label="t('库位', '庫位')" min-width="175">
        <template #default="{ row }">{{ warehouseLabel(row.warehouseCode) }}</template>
      </el-table-column>
      <el-table-column align="right" :label="t('可用量')" width="160" min-width="160">
        <template #default="{ row }">
          {{ quantityText(row.availableQty, row.unit) }}
          <el-tag
            v-if="row.availableQty < row.safetyQty"
            class="low-stock-tag"
            type="warning"
            :title="t('安全库存', '安全庫存') + ': ' + quantityText(row.safetyQty, row.unit)"
          >{{ t("低库存", "低庫存") }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column align="right" :label="t('现有量', '現有量')" width="110">
        <template #default="{ row }">{{ quantityText(row.onHandQty, row.unit) }}</template>
      </el-table-column>
      <el-table-column align="right" :label="t('已预留', '已預留')" width="110">
        <template #default="{ row }">{{ quantityText(row.reservedQty, row.unit) }}</template>
      </el-table-column>
      <el-table-column align="right" :label="t('销售单价', '銷售單價', 'Sale price')" width="130">
        <template #default="{ row }">{{ hkd(row.salesPrice) }}</template>
      </el-table-column>
      <el-table-column prop="unit" :label="t('单位', '單位')" width="90" />
      <el-table-column fixed="right" :label="t('操作')" width="150" class-name="stock-actions">
        <template #default="{ row }">
          <div class="ec-table-actions">
            <el-button link type="primary" class="ec-act-primary" @click.stop="historyOf(row as Balance, 'basic')">{{ t("详情", "詳情", "Details") }}</el-button>
            <el-button link type="primary" class="ec-act-primary" @click.stop="historyOf(row as Balance, 'flow')">{{ t("流水", "流水", "Movements") }}</el-button>
          </div>
        </template>
      </el-table-column>
    </el-table>
  </div>
  <div v-else-if="page === 'notices'">
    <div class="work-tools warehouse-toolbar">
      <el-button @click="resetFilters">{{ t("重置", "重置", "Reset") }}</el-button>
      <el-button :loading="busy" @click="run(refreshNotices)">{{
        t("刷新", "重新整理")
      }}</el-button>
      <div class="work-actions">
        <CsvExport
          name="放行通知"
          :rows="noticeRows"
          columns="MR=mrNo 阶段=stageName 批次=batchNo 时间=releasedAt 施工范围=scopeNote"
        />
      </div>
    </div>
    <el-table :data="paged(noticeRows)"
      ><el-table-column
        prop="scopeNote"
        min-width="220"
        :label="t('施工范围', '施工范圍')" /><el-table-column
        prop="mrNo"
        min-width="175"
        :label="t('需求单号', '需求單號')" /><el-table-column
        prop="stageName"
        min-width="150"
        :label="t('已放行阶段', '已放行階段')" /><el-table-column
        prop="batchNo"
        min-width="130"
        :label="t('批次')" /><el-table-column
        prop="releasedAt"
        :formatter="formatTime"
        width="150"
        :label="t('放行时间', '放行時間')"
    /></el-table>
  </div>
  <el-pagination
    v-model:current-page="pageNo"
    layout="total,prev,pager,next"
    :total="total"
    :page-size="10"
  />
  <el-drawer
    :model-value="!!panel"
    :size="mrDrawerSize"
    :before-close="
      (done: () => void) => {
        if (!busy) done();
      }
    "
    @closed="
      panel = '';
      mr = undefined;
    "
    @update:model-value="
      (v) => {
        if (!v) panel = '';
      }
    "
  >
    <template #header>
      <DetailDrawerHeader
        :title="mr?.mrNo || ''"
        :status="mr ? state(mr.status) : ''"
        :size-mode="mrDetailSize"
        @cycle-size="cycleMrDetailSize"
      />
    </template>
    <template v-if="mr">
      <div class="warehouse-mr-workflow" :aria-label="t('MR流程进度', 'MR 流程進度', 'MR workflow progress')">
        <div class="warehouse-mr-workflow-steps">
          <el-steps
            :active="workflowNext.step - 1"
            finish-status="success"
            process-status="process"
            align-center
          >
            <el-step v-for="label in workflowSteps" :key="label" :title="label" />
          </el-steps>
        </div>
        <div
          v-if="workflowNext.action === 'partial'"
          class="warehouse-mr-workflow-actions"
        >
          <el-button
            plain
            :disabled="busy"
            @click="goToPartialArrivalTab('po')"
          >{{ t("继续收货", "繼續收貨", "Continue receiving") }}</el-button>
          <el-button
            type="primary"
            :disabled="busy"
            @click="goToPartialArrivalTab('issue')"
          >{{ t("领料出库", "領料出庫", "Issue materials") }}</el-button>
        </div>
        <el-button
          v-else-if="workflowNext.action !== 'none'"
          class="warehouse-mr-workflow-next"
          type="primary"
          :disabled="busy"
          @click="goToWorkflowNext"
        >{{
          workflowNext.action === 'reserve'
            ? t('核库 / 预留', '核庫 / 預留', 'Check / reserve')
            : workflowNext.action === 'purchase'
              ? t('缺料转采购 · 新建 PO', '缺料轉採購 · 新建 PO', 'Order shortage')
              : workflowNext.action === 'receive'
                ? t('去收货', '去收貨', 'Go to receiving')
                : t('去领料与退库', '去領料與退庫', 'Go to issue & return')
        }}</el-button>
      </div>
      <el-tabs v-model="tab">
        <el-tab-pane name="lines" :label="t('需求与预留', '需求與預留')">
          <div
            class="warehouse-mr-info-grid"
            :aria-label="t('MR 单据基础信息', 'MR 單據基本資料', 'MR basic information')"
          >
            <div class="warehouse-mr-info-card">
              <span>{{ t("MR 编号", "MR 編號", "MR number") }}</span>
              <strong>{{ mr.mrNo || "—" }}</strong>
            </div>
            <div class="warehouse-mr-info-card">
              <span>{{ t("申料类型（M / P / M+P）", "申料類型（M / P / M+P）", "Request type (M / P / M+P)") }}</span>
              <strong>{{ mrMetadata[mr.id]?.type || (mr.manualType ? categoryLabel(mr.manualType) : "—") }}</strong>
            </div>
            <div class="warehouse-mr-info-card">
              <span>{{ t("来源单据", "來源單據", "Source record") }}</span>
              <strong>
                <EntityLink v-if="mr.tenderId" module="tenders" :id="mr.tenderId" />
                <EntityLink v-else-if="mr.quotationId" module="quotes" :id="mr.quotationId" />
                <span v-else-if="mr.manualContractId">{{ t("手工 MR", "手工 MR", "Manual MR") }}</span>
                <span v-else>—</span>
              </strong>
            </div>
            <div class="warehouse-mr-info-card">
              <span>{{ t("客户名称", "客戶名稱", "Customer") }}</span>
              <strong>{{ mr.header?.customerName || "—" }}</strong>
            </div>
            <div class="warehouse-mr-info-card">
              <span>{{ t("合同编号", "合約編號", "Contract number") }}</span>
              <strong>{{ mr.header?.contractNo || "—" }}</strong>
            </div>
            <div class="warehouse-mr-info-card">
              <span>{{ t("服务地址", "服務地址", "Service address") }}</span>
              <strong>{{ mrMetadata[mr.id]?.site || "—" }}</strong>
            </div>
            <div class="warehouse-mr-info-card">
              <span>{{ t("负责人 / 建立人", "負責人 / 建立人", "Owner / created by") }}</span>
              <strong>{{ mr.header?.ownerName || "—" }}</strong>
            </div>
            <div class="warehouse-mr-info-card">
              <span>{{ t("建立时间", "建立時間", "Created at") }}</span>
              <strong>{{ mr.createdAt?.replace("T", " ").slice(0, 16) || "—" }}</strong>
            </div>
            <div class="warehouse-mr-info-card warehouse-mr-info-notes">
              <span>{{ t("备注", "備註", "Notes") }}</span>
              <strong>{{ mr.remark?.trim() || mr.note?.trim() || "—" }}</strong>
            </div>
          </div>
          <div class="warehouse-mr-demand-actions">
            <el-button
              v-if="mayPrepare && pending.length"
              type="primary"
              :disabled="busy"
              @click="start('pos')"
              >{{ t("缺料转采购 · 新建 PO", "缺料轉採購 · 新建 PO", "Order shortage") }}</el-button
            >
          </div>
          <div class="warehouse-mr-table-scroll">
            <el-table class="warehouse-mr-demand-table" :data="mr.mrLines" show-overflow-tooltip table-layout="fixed">
            <el-table-column :label="t('阶段', '階段')"
              width="110"
              ><template #default="{ row }">{{
                phase(row.stageId)
              }}</template></el-table-column
            >
            <el-table-column
              :label="t('物料 / 型号 / SKU', '物料 / 型號 / SKU')"
              min-width="250"
              class-name="mr-sku-column"
              ><template #default="{ row }"
                ><b>{{ row.itemName }}</b>
                <div>
                  {{ row.model }} · {{ row.skuCode
                  }}<el-button
                    link
                    type="primary"
                    class="ec-act-primary"
                    v-if="write && !reserved(row.id) && !ordered(row.id)"
                    @click="
                      pair = row as Demand;
                      matchId = undefined;
                    "
                    >{{
                      row.skuCode.startsWith("TMP-") ? "待配對" : "配對"
                    }}</el-button
                  >
                </div></template
              ></el-table-column
            ><el-table-column
              align="right"
              prop="requiredQty"
              :label="t('需求量')"
              width="90"
            />
            <el-table-column align="right" :label="t('已预留', '已預留')" width="90"
              ><template #default="{ row }">{{
                reserved(row.id)
              }}</template></el-table-column
            >
            <el-table-column align="right" :label="t('已订购', '已訂購')" width="90"
              ><template #default="{ row }">{{
                ordered(row.id)
              }}</template></el-table-column
            >
            <el-table-column align="right" :label="t('缺口')" width="90"
              ><template #default="{ row }">{{
                gap(row as Demand)
              }}</template></el-table-column
            >
            <el-table-column fixed="right" width="132" :label="t('操作')" v-if="mayPrepare"
              ><template #default="{ row }">
                <div class="ec-table-actions">
                  <el-button
                    link
                    type="primary"
                    class="ec-act-primary"
                    :disabled="busy || gap(row as Demand) <= 0"
                    @click="start('reserve', undefined, row as Demand)"
                    >{{ t("核库 / 预留", "核庫 / 預留", "Check / reserve") }}</el-button>
                </div>
              </template></el-table-column
            >
            </el-table>
          </div>
        </el-tab-pane
        ><el-tab-pane
          name="po"
          :label="t('采购与到货', '採購與到貨') + ' (' + mr.pos.length + ')'"
        >
          <el-empty
            v-if="!mr.pos.length"
            :description="t('暂无采购单', '暫無採購單')"
          />
          <section
            v-for="p in mr.pos"
            :key="p.id"
            class="warehouse-mr-po-card"
            :class="{ 'warehouse-workflow-target': isWorkflowTarget('po', p.id) }"
          >
            <header class="warehouse-mr-po-head">
              <div class="warehouse-mr-po-summary">
                <div class="warehouse-mr-po-title">
                  <strong>{{ p.poNo }}</strong>
                  <StatusTag :status="p.status">{{
                    p.status === "COMPLETED"
                      ? t("已到齐", "已到齊")
                      : p.status === "PARTIAL_LOCKED"
                        ? t("部分到货", "部分到貨") + " · " + p.progress
                        : t("待到货", "待到貨")
                  }}</StatusTag>
                </div>
                <div class="warehouse-mr-po-meta">
                  <span><b>{{ t("供应商", "供應商") }}</b>{{ p.supplierName || "—" }}</span>
                  <span><b>{{ t("预计到货", "預計到貨") }}</b>{{ p.expectedDate || "—" }}</span>
                  <span v-if="p.clientPoRef"><b>{{ t("客户 PO", "客戶 PO") }}</b>{{ p.clientPoRef }}</span>
                </div>
              </div>
              <el-button
                v-if="write && p.status !== 'COMPLETED'"
                type="primary"
                :class="{ 'warehouse-workflow-action': isWorkflowTarget('po', p.id) }"
                @click="receiveAll(p)"
              >{{ t("整单收货", "整單收貨", "Receive all") }}</el-button>
              <el-button
                v-else-if="write"
                type="primary"
                plain
                @click="showPoReceipts(p.id)"
              >{{ t("详情", "詳情", "Details") }}</el-button>
            </header>
            <div class="warehouse-mr-po-section-head">
              <h4>{{ t("采购明细", "採購明細", "Purchase details") }}</h4>
            </div>
            <div class="warehouse-po-table-scroll">
              <el-table class="warehouse-po-detail-table" :data="p.lines" table-layout="fixed">
                <el-table-column :label="t('物料')" min-width="230">
                  <template #default="{ row }">{{ row.itemName || material(row.mrLineId) }}</template>
                </el-table-column>
                <el-table-column align="right" :label="t('单价 (HK$)', '單價 (HK$)', 'Unit price (HK$)')" width="120">
                  <template #default="{ row }">{{ money(row.unitPrice) }}</template>
                </el-table-column>
                <el-table-column prop="orderedQty" :label="t('应到', '應到')" width="90" />
                <el-table-column align="right" prop="receivedQty" :label="t('已到')" width="90" />
                <el-table-column :label="t('收货状态', '收貨狀態', 'Receipt status')" width="120">
                  <template #default="{ row }">
                    <el-tag
                      :type="row.receivedQty >= row.orderedQty ? 'success' : row.receivedQty > 0 ? 'warning' : 'info'"
                    >{{
                      row.receivedQty >= row.orderedQty
                        ? t('已收齐', '已收齊', 'Complete')
                        : row.receivedQty > 0
                          ? t('部分到货', '部分到貨', 'Partial')
                          : t('待收货', '待收貨', 'Pending')
                    }}</el-tag>
                  </template>
                </el-table-column>
                <el-table-column v-if="write" fixed="right" width="100" :label="t('操作')">
                  <template #default="{ row }">
                    <div class="ec-table-actions">
                      <el-button
                        link
                        type="primary"
                        class="ec-act-primary"
                        :disabled="busy || row.receivedQty >= row.orderedQty"
                        @click="start('receipts', undefined, undefined, p.id, row as PoLine)"
                      >{{ t("收货", "收貨", "Receive") }}</el-button>
                    </div>
                  </template>
                </el-table-column>
              </el-table>
            </div>
            <div
              :id="'warehouse-po-receipts-' + p.id"
              class="warehouse-mr-po-section-head warehouse-mr-po-receipts-head"
            >
              <h4>{{ t("收货记录", "收貨記錄", "Receipt records") }}</h4>
            </div>
            <div v-if="p.receipts.length" class="warehouse-po-table-scroll">
              <el-table class="warehouse-po-receipts-table" :data="p.receipts" table-layout="fixed">
                <el-table-column prop="grn" label="GRN" width="150" />
                <el-table-column :label="t('收货时间', '收貨時間', 'Received at')" width="170">
                  <template #default="{ row }">{{ (row.receivedAt || '').replace('T', ' ').slice(0, 19) }}</template>
                </el-table-column>
                <el-table-column :label="t('物料', '物料', 'Material')" min-width="230">
                  <template #default="{ row }">{{
                    p.lines.find((purchaseLine) => purchaseLine.id === row.poLineId)?.itemName ||
                    material(p.lines.find((purchaseLine) => purchaseLine.id === row.poLineId)?.mrLineId)
                  }}</template>
                </el-table-column>
                <el-table-column align="right" prop="receivedQty" :label="t('收货数量', '收貨數量', 'Received qty')" width="110" />
                <el-table-column prop="remark" :label="t('备注', '備註', 'Remark')" min-width="170" show-overflow-tooltip />
              </el-table>
            </div>
            <el-empty
              v-else
              :image-size="48"
              :description="t('暂无收货记录', '暫無收貨記錄', 'No receipt records')"
            />
          </section> </el-tab-pane
        ><el-tab-pane name="issue" :label="t('领料与退库', '領料與退庫')">
          <el-empty
            v-if="!mrIssueRows.length"
            :description="t('暂无领料记录', '暫無領料記錄', 'No material issue records')"
          />
          <div v-else class="warehouse-mr-table-scroll">
            <el-table
              class="warehouse-mr-issue-table"
              :data="mrIssueRows"
              :row-class-name="mrIssueRowClass"
              table-layout="fixed"
              show-overflow-tooltip
            >
              <el-table-column :label="t('阶段', '階段')" width="110">
                <template #default="{ row }">{{ phase(row.stageId) || "—" }}</template>
              </el-table-column>
              <el-table-column :label="t('物料 / SKU', '物料 / SKU')" min-width="220">
                <template #default="{ row }">{{ material(row.mrLineId) }}</template>
              </el-table-column>
              <el-table-column align="right" :label="t('可领', '可領')" width="90">
                <template #default="{ row }">{{ row.availableQty }}</template>
              </el-table-column>
              <el-table-column align="right" :label="t('已领', '已領')" width="90">
                <template #default="{ row }">{{ row.issuedQty }}</template>
              </el-table-column>
              <el-table-column align="right" :label="t('已退', '已退')" width="90">
                <template #default="{ row }">{{ row.returnedQty }}</template>
              </el-table-column>
              <el-table-column :label="t('状态', '狀態')" width="120">
                <template #default="{ row }">
                  <StatusTag :status="row.statusCode">{{ row.status }}</StatusTag>
                </template>
              </el-table-column>
              <el-table-column v-if="write" fixed="right" :label="t('操作', '操作')" width="145">
                <template #default="{ row }">
                  <div class="ec-table-actions">
                    <el-tooltip
                      :content="t('待主管派工后可领料', '待主管派工後可領料', 'Waiting for supervisor assignment')"
                      :disabled="row.statusCode !== 'PENDING_ROUTE'"
                      placement="top"
                    >
                      <span>
                        <el-button
                          link
                          type="primary"
                          class="ec-act-primary"
                          :disabled="busy || row.availableQty <= 0 || row.statusCode !== 'PREPARING'"
                          @click="openMrKitAction('issue', row as MrIssueRow)"
                        >{{ t("领料", "領料", "Issue") }}</el-button>
                      </span>
                    </el-tooltip>
                    <el-button
                      link
                      type="primary"
                      class="ec-act-primary"
                      :disabled="busy || row.issuedQty <= row.returnedQty"
                      @click="openMrKitAction('return', row as MrIssueRow)"
                    >{{ t("退料", "退料", "Return") }}</el-button>
                  </div>
                </template>
              </el-table-column>
            </el-table>
          </div>
        </el-tab-pane
        ><el-tab-pane
          name="orders"
          :label="t('关联工单与派工', '關聯工單與派工', 'Work orders')"
        >
          <el-empty
            v-if="!mr.workOrders.length"
            :description="t('暂无关联工单', '暫無關聯工單', 'No linked work orders')"
          />
          <div v-else class="warehouse-work-orders">
            <el-card
              v-for="order in mr.workOrders"
              :key="order.id"
              class="warehouse-work-order-card"
            >
              <div class="warehouse-work-order-head">
                <EntityLink
                  module="dispatch"
                  :id="order.id"
                  :number="order.orderNo"
                />
                <StatusTag :status="order.status">{{
                  orderStatusLabel(order.status, simple)
                }}</StatusTag>
              </div>
              <p v-if="!workOrderDispatchesReadable" class="summary">
                {{
                  t(
                    '派工排期详情不可读取；关联师傅：',
                    '派工排期詳情不可讀取；關聯師傅：',
                    'Dispatch details unavailable. Linked technicians:',
                  )
                }}
                {{ order.technicians || '—' }}
              </p>
              <p v-else-if="!dispatchesFor(order.id).length" class="summary">
                {{ t('暂无有效派工', '暫無有效派工', 'No active assignment') }}
                · {{ order.technicians || '—' }}
              </p>
              <div v-else class="warehouse-work-order-dispatches">
                <article
                  v-for="task in dispatchesFor(order.id)"
                  :key="task.id"
                  class="warehouse-work-order-dispatch"
                >
                  <div>
                    <span>{{ t('阶段', '階段', 'Stage') }}</span>
                    <strong>{{ task.stageName || t('未分阶段', '未分階段', 'No stage') }}</strong>
                  </div>
                  <div>
                    <span>{{ t('师傅', '師傅', 'Technician') }}</span>
                    <strong>{{ task.technicianName || '—' }}</strong>
                  </div>
                  <div>
                    <span>{{ t('排期时间', '排期時間', 'Schedule') }}</span>
                    <strong>{{ scheduleRange(task.startAt, task.endAt) }}</strong>
                  </div>
                  <el-tag :type="task.status === 'BLOCKED_REQUEUE' ? 'warning' : 'success'">
                    {{ dispatchStatusName(task.status) }}
                  </el-tag>
                </article>
              </div>
            </el-card>
          </div>
        </el-tab-pane
        >
        <el-tab-pane
          name="cost"
          :label="t('成本与流转日志', '成本與流轉日誌', 'Cost & history')"
          >
          <div class="warehouse-mr-cost-summary-grid">
            <article class="warehouse-mr-cost-card">
              <span>{{ t("参考预算", "參考預算", "Budget") }}</span>
              <strong>{{ money(mr.budget) }}</strong>
            </article>
            <article class="warehouse-mr-cost-card">
              <span>{{ t("采购成本", "採購成本", "Ordered cost") }}</span>
              <strong>{{ money(mr.actualCost) }}</strong>
            </article>
          </div>
          <OperationLog :rows="operationLogRows" />
        </el-tab-pane
        ></el-tabs
      ></template
    >
    <template
      v-if="panel === 'mr' && mr && ((canEdit && tab === 'lines') || (mayPrepare && tab === 'po'))"
      #footer
    >
      <template v-if="panel === 'mr' && mr">
        <el-button
          v-if="canEdit && tab === 'lines'"
          type="primary"
          :disabled="busy"
          @click="start('lines')"
        >{{ titles.lines }}</el-button>
        <el-button
          v-else-if="mayPrepare && tab === 'po'"
          type="primary"
          :disabled="busy || !pending.length"
          @click="start('pos')"
        >{{ titles.pos }}</el-button>
      </template>
    </template>
  </el-drawer>
  <el-dialog
    :model-value="!!mode && !purchaseStartOpen && !stockDetailEditing"
    class="ec-dialog-md"
    append-to-body
    destroy-on-close
    :title="
      mode === 'stock'
        ? editing
          ? t('編輯物料', '編輯物料', 'Edit material')
          : stockId
            ? t('盤點調整', '盤點調整', 'Stock adjustment')
            : t('新增物料', '新增物料', 'Add material')
        : titles[mode]
    "
    :close-on-click-modal="!busy"
    :close-on-press-escape="!busy"
    :show-close="!busy"
    @close="mode = stockDetailEditing ? mode : ''"
  >
    <el-form
      id="warehouse-material-form"
      class="warehouse-material-form"
      label-position="top"
      @submit.prevent="save"
    >
      <div v-if="mode === 'stock' && (!stockId || editing)" class="warehouse-material-grid">
        <el-form-item required :label="t('庫位', '庫位', 'Location')">
          <el-input :disabled="!!stockId" v-model.trim="warehouse" maxlength="80" />
        </el-form-item>
        <el-form-item required label="SKU">
          <el-input :disabled="!!stockId" v-model.trim="sku" maxlength="80" />
        </el-form-item>
        <el-form-item required :label="t('物料名稱', '物料名稱', 'Material name')">
          <el-input :disabled="!!stockId && !editing" v-model.trim="name" maxlength="200" />
        </el-form-item>
        <el-form-item :label="t('分類', '分類', 'Category')">
          <el-select filterable v-model="extra.category" style="width: 100%">
            <el-option
              v-for="category in [...new Set([...stock.map((b) => b.category).filter(Boolean), '設備', '配件', '耗材', '其他'])]"
              :key="category"
              :value="category"
            />
          </el-select>
        </el-form-item>
        <el-form-item :label="t('規格型號', '規格型號', 'Model')">
          <el-input v-model.trim="extra.model" maxlength="120" />
        </el-form-item>
        <el-form-item :label="t('品牌', '品牌', 'Brand')">
          <el-input v-model.trim="extra.brand" maxlength="100" />
        </el-form-item>
        <el-form-item :label="t('單位', '單位', 'Unit')">
          <el-select filterable v-model="extra.unit" style="width: 100%">
            <el-option v-for="unitName in ['件', '個', '套', '箱', '米', '卷', '包', '台', '支']" :key="unitName" :value="unitName" />
          </el-select>
        </el-form-item>
        <el-form-item :label="t('安全庫存', '安全庫存', 'Safety stock')">
          <el-input-number :min="0" v-model="extra.safetyQty" :step="quantityStep(extra.unit)" :precision="quantityPrecision(extra.unit)" style="width: 100%" />
        </el-form-item>
        <el-form-item :label="t('參考成本', '參考成本', 'Reference cost')">
          <el-input-number :min="0" v-model="extra.referenceCost" :precision="2" style="width: 100%" />
        </el-form-item>
        <el-form-item :label="t('銷售單價', '銷售單價', 'Sale price')">
          <el-input-number v-model="extra.salesPrice" :min="0" :precision="2" style="width: 100%" />
        </el-form-item>
        <el-form-item :label="t('產地', '產地', 'Origin')">
          <el-input v-model.trim="extra.origin" maxlength="80" />
        </el-form-item>
        <el-form-item
          v-if="!stockId"
          required
          :label="t('初始現有量', '初始現有量', 'Initial on-hand quantity')"
        >
          <el-input-number v-model="qty" :min="0" :step="quantityStep(extra.unit)" :precision="quantityPrecision(extra.unit)" style="width: 100%" />
        </el-form-item>
      </div>
      <div v-else-if="mode === 'lines'" class="warehouse-material-grid">
        <el-form-item required :label="t('階段', '階段', 'Stage')">
          <el-select v-model="stage" style="width: 100%">
            <el-option v-for="s in mr?.stages" :key="s.id" :value="s.id" :label="s.name" />
          </el-select>
        </el-form-item>
        <el-form-item required :label="t('SKU', 'SKU', 'SKU')">
          <el-select
            v-model="sku"
            filterable
            allow-create
            default-first-option
            reserve-keyword
            style="width: 100%"
            @change="selectDemandSku"
          >
            <el-option
              v-for="balance in regularSkuOptions"
              :key="balance.skuCode"
              :value="balance.skuCode"
              :label="balance.skuCode + ' · ' + balance.itemName + (balance.model ? ' · ' + balance.model : '')"
            />
          </el-select>
        </el-form-item>
        <el-form-item required :label="t('物料名稱', '物料名稱', 'Material name')">
          <el-input v-model.trim="name" :disabled="!!selectedDemandSku" maxlength="200" />
        </el-form-item>
        <el-form-item :label="t('規格型號（選填）', '規格型號（選填）', 'Model (optional)')">
          <el-input v-model.trim="model" :disabled="!!selectedDemandSku" maxlength="120" />
        </el-form-item>
      </div>
      <div v-else-if="mode === 'reserve'" class="warehouse-material-grid">
        <el-empty
          v-if="!available.length"
          :description="t('目前没有可用库存，请将缺口转采购。', '目前沒有可用庫存，請將缺口轉採購。', 'No stock is available. Convert the shortage to a PO.')"
        />
        <template v-else>
        <el-form-item required :label="t('库位 / 可用量', '庫位 / 可用量', 'Location / available')">
            <el-select v-model="balanceId" style="width: 100%">
              <el-option
                v-for="b in available"
                :key="b.id"
                :value="b.id"
                :label="warehouseLabel(b.warehouseCode) + ' / ' + b.availableQty"
              />
            </el-select>
          </el-form-item>
          <el-form-item required :label="t('预留数量', '預留數量', 'Reserve quantity')">
            <el-input-number v-model="qty" :min="quantityMin(unitForMrLine(line?.id))" :max="maximum" :step="quantityStep(unitForMrLine(line?.id))" :precision="quantityPrecision(unitForMrLine(line?.id))" style="width: 100%" />
          </el-form-item>
        </template>
      </div>
      <div v-else-if="mode === 'stock' && stockId && !editing" class="warehouse-material-grid">
        <el-form-item required :label="t('調整方式', '調整方式', 'Adjustment type')">
          <el-select v-model="extra.method" @change="qty = 0" style="width: 100%">
            <el-option v-for="(label, method) in { COUNT: '實盤', GAIN: '盤盈', LOSS: '盤虧' }" :key="method" :value="method" :label="label" />
          </el-select>
        </el-form-item>
        <el-form-item required :label="t('調整原因', '調整原因', 'Reason')">
          <el-input v-model.trim="extra.reason" maxlength="500" />
        </el-form-item>
        <el-form-item required :label="t('調整後現有量', '調整後現有量', 'New on-hand quantity')">
          <el-input-number v-model="qty" :min="0" :max="maximum" :step="quantityStep(extra.unit)" :precision="quantityPrecision(extra.unit)" style="width: 100%" />
        </el-form-item>
      </div>
      <div v-else-if="mode === 'receipts'" class="warehouse-material-grid">
        <el-form-item required :label="t('GRN 入庫單號', 'GRN 入庫單號', 'GRN')">
          <el-input v-model.trim="grn" maxlength="128" />
        </el-form-item>
        <el-form-item :label="t('尚欠數量', '尚欠數量', 'Outstanding quantity')">
          <el-input-number v-model="qty" :min="quantityMin(unitForSku(poLine?.skuCode) || poLine?.unit || unitForMrLine(poLine?.mrLineId))" :max="maximum" :step="quantityStep(unitForSku(poLine?.skuCode) || poLine?.unit || unitForMrLine(poLine?.mrLineId))" :precision="quantityPrecision(unitForSku(poLine?.skuCode) || poLine?.unit || unitForMrLine(poLine?.mrLineId))" style="width: 100%" />
          <el-button class="fill-outstanding" @click="qty = maximum">{{ t("填滿尚欠數", "填滿尚欠數", "Fill outstanding") }}</el-button>
        </el-form-item>
      </div>
      <div v-else-if="mode === 'pos'" class="warehouse-material-form-content">
        <div class="warehouse-material-grid">
          <el-form-item required :label="t('预计到货日', '預計到貨日', 'Expected arrival')">
            <el-date-picker
              value-format="YYYY-MM-DD"
              v-model="expectedDate"
              :disabled-date="(d: Date) => d.toLocaleDateString('sv-SE') < hkDay()"
              style="width: 100%"
            />
          </el-form-item>
          <el-form-item required :label="t('供應商', '供應商', 'Supplier')">
            <el-select v-model="supplier" filterable allow-create style="width: 100%">
              <el-option v-for="n in new Set(prices.map((p) => p.name))" :key="n" :value="n" />
            </el-select>
          </el-form-item>
          <el-form-item :label="t('客戶 PO 參考號（選填）', '客戶 PO 參考號（選填）', 'Client PO reference (optional)')">
            <el-input v-model.trim="clientRef" maxlength="128" />
          </el-form-item>
        </div>
        <p>{{ t("先預留舊貨，再填寫本次採購量。留空跳過該行。", "先預留舊貨，再填寫本次採購量。留空跳過該行。") }}</p>
        <div class="warehouse-po-lines">
          <div v-for="l in pending" :key="l.id" class="warehouse-po-line">
            <strong>{{ phase(l.stageId) }} · {{ material(l.id) }} · {{ t('缺口', '缺口') }} {{ gap(l) }}</strong>
            <el-form-item :label="t('本次採購數量', '本次採購數量', 'Order quantity')">
              <el-input-number v-model="orderQty[l.id]" :min="0" :max="gap(l)" :step="quantityStep(unitForSku(l.skuCode))" :precision="quantityPrecision(unitForSku(l.skuCode))" style="width: 100%" />
            </el-form-item>
            <el-form-item :label="t('單價 HK$', '單價 HK$', 'Unit price HK$')">
              <el-input-number v-model="unitPrices[l.id]" :min="0" :precision="2" :controls="false" style="width: 100%" />
            </el-form-item>
          </div>
        </div>
        <p class="warehouse-po-total">{{ t("合計", "合計", "Total") }} {{ money(items.reduce((n, i) => n + i.orderedQty * i.unitPrice, 0)) }}</p>
      </div>
      <div v-else-if="mode !== 'pos' && mode !== 'receipts' && mode !== 'reserve' && mode !== 'stock' && mode !== 'lines'" class="warehouse-material-grid">
        <el-form-item required :label="t('本次數量', '本次數量', 'Quantity')">
          <el-input-number v-model="qty" :min="quantityMin(unitForSku(sku))" :max="maximum" :step="quantityStep(unitForSku(sku))" :precision="quantityPrecision(unitForSku(sku))" style="width: 100%" />
        </el-form-item>
      </div>
      <el-form-item v-if="mode === 'lines'" required :label="t('需求數量', '需求數量', 'Required quantity')">
        <el-input-number v-model="qty" :min="quantityMin(unitForSku(sku))" :step="quantityStep(unitForSku(sku))" :precision="quantityPrecision(unitForSku(sku))" style="width: 100%" />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button :disabled="busy" @click="mode = ''">{{ t("取消", "取消", "Cancel") }}</el-button>
      <el-button
        v-if="mode === 'reserve' && !available.length && pending.length"
        :disabled="busy"
        @click="start('pos')"
      >{{ t("缺料转采购 · 新建 PO", "缺料轉採購 · 新建 PO", "Order shortage") }}</el-button>
      <el-button
        type="primary"
        native-type="submit"
        form="warehouse-material-form"
        :loading="busy"
        :disabled="
          (mode === 'pos' && (!expectedDate || expectedDate < hkDay() || !items.length || !supplier.trim())) ||
          (mode === 'stock' && (!name.trim() || !warehouse.trim() || !sku.trim() || (!!stockId && !editing && !extra.reason.trim()))) ||
          (mode === 'receipts' && !grn.trim()) ||
          (mode === 'reserve' && (!balanceId || !(qty > 0))) ||
          (mode === 'lines' && (!(qty > 0) || !name.trim()))
        "
      >{{ mode === 'pos' ? t("建立采购单", "建立採購單", "Create purchase order") : mode === 'receipts' ? t("确认收货", "確認收貨", "Confirm receipt") : t("确认保存", "確認儲存", "Save") }}</el-button>
    </template>
  </el-dialog>
      <SupplierPickerModal
        v-model="supplierPickerOpen"
        :suppliers="supplierPickerRows"
        @select="chooseSupplier"
      />
      </section>
    </template>
<style scoped>
:deep(.el-table__header .cell) {
  white-space: nowrap;
}
:deep(.el-table__body-wrapper .el-scrollbar__wrap) {
  scroll-behavior: smooth;
}
.product {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 12px;
  margin: 20px 0;
}
.kpis strong.risk {
  color: var(--el-color-danger);
}
.kpis {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 14px;
  margin-bottom: 18px;
}
.kpis .el-card {
  cursor: pointer;
  color: var(--ec-muted);
  border-radius: 12px;
  font-size: 14px;
}
.kpis [aria-pressed="true"] {
  border-color: var(--ec-brand);
  box-shadow: inset 0 3px var(--ec-brand);
}
.kpis strong {
  display: block;
  color: var(--ec-ink);
  font-size: 30px;
  margin-top: 6px;
}
.kpis i {
  float: right;
  background: var(--ec-brand-soft);
  color: var(--ec-brand-text);
  border-radius: 12px;
  width: 44px;
  height: 44px;
}
.tools {
  display: flex;
  gap: 10px;
  margin-bottom: 18px;
  flex-wrap: wrap;
}
.tools .el-input {
  max-width: 300px;
}
.tools .el-select {
  width: 156px;
}
.tools button {
  margin: 0;
}
.summary {
  font-size: 13px;
  color: var(--ec-muted);
  margin-top: 16px;
}
.ledger :deep(.el-table__row) {
  cursor: pointer;
  height: 55px;
}
.el-table,
strong {
  font-variant-numeric: tabular-nums;
}
section,
.el-tabs {
  margin-top: 16px;
}
.warehouse-toolbar {
  flex-wrap: nowrap;
  overflow-x: auto;
  scrollbar-width: thin;
}
.warehouse-filter-group {
  display: flex;
  align-items: center;
  flex: none;
  gap: 8px;
}
.warehouse-toolbar .warehouse-filter-group > .el-input {
  width: 190px;
  max-width: 190px;
  flex: none;
}
.warehouse-toolbar .warehouse-filter-group > .el-select {
  width: 150px;
  flex: none;
}
.warehouse-toolbar > .el-button,
.warehouse-toolbar .work-actions {
  flex: none;
}
.warehouse-toolbar .work-actions {
  margin-left: auto;
}
:deep(.work-tools .el-button) {
  height: 32px;
  min-height: 32px;
  padding-block: 0;
}
.ec-table-actions {
  display: inline-flex;
  align-items: center;
  flex-wrap: nowrap;
  gap: 10px;
  white-space: nowrap;
}
.ec-act-primary {
  font-weight: 600;
}
.ec-act-muted {
  color: var(--ec-muted) !important;
}
.warehouse-mr-form {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.warehouse-mr-head,
.warehouse-material-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 18px;
}
.warehouse-mr-stage-grid {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.warehouse-mr-stage-field {
  display: flex;
  align-items: center;
  flex: 1 1 230px;
  gap: 8px;
  min-width: 0;
  color: var(--ec-text, var(--ec-ink));
  font-size: 13px;
  white-space: nowrap;
}
.warehouse-mr-stage-field > span {
  flex: none;
}
.warehouse-mr-stage-field :deep(.el-input) {
  flex: 1;
  min-width: 0;
  width: auto;
}
.warehouse-mr-head .el-form-item,
.warehouse-material-grid .el-form-item {
  min-width: 0;
}
.warehouse-mr-stages,
.warehouse-mr-lines {
  margin-top: 4px;
}
.warehouse-mr-stages h3,
.warehouse-mr-lines h3 {
  margin: 4px 0 12px;
  color: var(--ec-ink);
  font-size: 15px;
}
.warehouse-mr-demand-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  margin-bottom: 12px;
}
.warehouse-mr-po-card {
  padding: 14px;
  border: 1px solid var(--ec-border);
  border-radius: 9px;
  background: var(--ec-surface);
}
.warehouse-mr-po-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--ec-border);
}
.warehouse-mr-po-summary {
  display: grid;
  min-width: 0;
  gap: 8px;
}
.warehouse-mr-po-title,
.warehouse-mr-po-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 14px;
}
.warehouse-mr-po-title strong {
  font-size: 15px;
}
.warehouse-mr-po-meta {
  color: var(--ec-ink);
  font-size: 13px;
}
.warehouse-mr-po-meta span {
  display: inline-flex;
  align-items: baseline;
  gap: 6px;
}
.warehouse-mr-po-meta b {
  color: var(--ec-muted);
  font-weight: 500;
}
.warehouse-mr-po-section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 12px 0 8px;
}
.warehouse-mr-po-section-head h4 {
  margin: 0;
  color: var(--ec-ink);
  font-size: 13px;
}
.warehouse-mr-po-receipts-head {
  margin-top: 16px;
}
:deep(.mr-sku-column .cell) {
  white-space: nowrap;
}
.warehouse-release-stages,
.warehouse-work-orders {
  display: grid;
  gap: 12px;
}
:deep(.warehouse-release-card .el-card__body),
:deep(.warehouse-work-order-card .el-card__body) {
  display: grid;
  gap: 12px;
}
.warehouse-release-head,
.warehouse-work-order-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.warehouse-release-head h3 {
  margin: 0;
}
.warehouse-release-head .summary {
  margin: 4px 0 0;
}
.warehouse-release-lines,
.warehouse-work-order-dispatches {
  display: grid;
  gap: 8px;
}
.warehouse-release-line {
  display: grid;
  grid-template-columns: minmax(0, 1.4fr) repeat(3, minmax(100px, auto)) auto;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  border: 1px solid var(--ec-border);
  border-radius: 8px;
}
.warehouse-release-material {
  display: grid;
  gap: 3px;
  min-width: 0;
}
.warehouse-release-material span,
.warehouse-work-order-dispatch span {
  color: var(--ec-muted);
  font-size: 12px;
}
.warehouse-release-reason {
  margin: 0;
  color: #b45309;
  font-size: 13px;
}
.warehouse-release-button {
  justify-self: end;
}
.warehouse-work-order-dispatch {
  display: grid;
  grid-template-columns: minmax(100px, 1fr) minmax(120px, 1fr) minmax(220px, 2fr) auto;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  border: 1px solid var(--ec-border);
  border-radius: 8px;
}
.warehouse-work-order-dispatch > div {
  display: grid;
  gap: 3px;
  min-width: 0;
}
.warehouse-mr-add-stage {
  align-self: center;
  margin: 0;
}
.warehouse-mr-demand-table :deep(.el-input-number) {
  width: 100%;
}
.warehouse-mr-table-scroll,
.warehouse-stock-flow-scroll,
.warehouse-po-table-scroll {
  width: 100%;
  overflow-x: auto;
  overscroll-behavior-x: contain;
  scrollbar-width: thin;
}
.warehouse-mr-table-scroll :deep(.el-table) {
  min-width: 850px;
}
.warehouse-mr-issue-table :deep(.warehouse-mr-issue-target td) {
  background: color-mix(in srgb, var(--ec-brand) 10%, var(--ec-surface));
}
.warehouse-mr-table-scroll :deep(.el-scrollbar__wrap),
.warehouse-stock-flow-scroll :deep(.el-scrollbar__wrap) {
  scroll-behavior: smooth;
}
.warehouse-stock-flow-scroll :deep(.el-table) {
  min-width: 780px;
}
.warehouse-po-detail-table {
  min-width: 800px;
}
.warehouse-po-receipts-table {
  min-width: 800px;
}
.warehouse-mr-cost-summary-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 16px;
}
.warehouse-mr-cost-card {
  display: grid;
  gap: 6px;
  min-width: 0;
  margin: 0;
  padding: 14px 16px;
  border: 1px solid var(--ec-border);
  border-radius: 9px;
  background: var(--ec-surface);
}
.warehouse-mr-cost-card > span {
  color: var(--ec-muted);
  font-size: 12px;
}
.warehouse-mr-cost-card > strong {
  color: var(--ec-text, var(--ec-ink));
  font-size: 18px;
  font-variant-numeric: tabular-nums;
}
.warehouse-stock-info-grid,
.warehouse-po-summary-grid,
.warehouse-price-detail-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  margin-top: 8px;
}
.warehouse-stock-info-card,
.warehouse-price-detail-card {
  display: grid;
  gap: 5px;
  min-width: 0;
  padding: 12px 14px;
  border: 1px solid var(--ec-border);
  border-radius: 8px;
  background: var(--ec-surface);
  color: var(--ec-text, var(--ec-ink));
}
.warehouse-stock-info-card > span,
.warehouse-price-detail-card > span {
  color: var(--ec-muted);
  font-size: 12px;
}
.warehouse-stock-info-card > strong,
.warehouse-price-detail-card > strong {
  overflow-wrap: anywhere;
}
.warehouse-stock-detail-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 16px;
}
.warehouse-detail-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
.warehouse-supplier-tabs-toolbar :deep(.el-tabs) {
  margin-top: 0;
}
.warehouse-supplier-price-heading {
  margin: 20px 0 10px;
  color: var(--ec-text, var(--ec-ink));
  font-size: 15px;
  font-weight: 600;
}
.warehouse-supplier-detail-table {
  min-width: 760px;
}
.warehouse-purchase-form {
  display: grid;
  gap: 8px;
}
.warehouse-purchase-mode {
  display: flex;
  justify-content: flex-start;
  padding-bottom: 4px;
}
.warehouse-purchase-head {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  column-gap: 18px;
}
.warehouse-purchase-head .el-form-item {
  min-width: 0;
}
.warehouse-purchase-lines {
  margin-top: 4px;
}
.warehouse-mr-purchase-table {
  min-width: 890px;
}
.warehouse-mr-purchase-material {
  display: grid;
  gap: 2px;
  min-width: 0;
}
.warehouse-mr-purchase-material > strong {
  color: var(--ec-text, var(--ec-ink));
  font-size: 13px;
}
.warehouse-mr-purchase-material > span {
  color: var(--ec-muted);
  font-size: 12px;
}
.warehouse-purchase-context {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 16px;
  padding: 10px 12px;
  border: 1px solid var(--ec-border);
  border-radius: 8px;
  background: var(--ec-surface);
  color: var(--ec-text, var(--ec-ink));
}
.warehouse-purchase-context span {
  color: var(--ec-muted);
}
.warehouse-purchase-lines > p {
  color: var(--ec-muted);
}
.warehouse-regular-po-heading,
.warehouse-regular-po-line-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.warehouse-regular-po-heading {
  margin: 14px 0 10px;
  font-weight: 700;
}
.warehouse-regular-po-lines {
  display: grid;
  gap: 12px;
}
.warehouse-regular-po-line {
  padding: 12px;
  border: 1px solid var(--ec-line, #e2e8f0);
  border-radius: 8px;
}
.warehouse-regular-po-fields {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  column-gap: 14px;
}
.warehouse-regular-po-fields .el-form-item {
  min-width: 0;
  margin-bottom: 8px;
}
.warehouse-kit-table :deep(.el-table__row) {
  height: 58px;
}
.warehouse-price-form {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  column-gap: 18px;
}
.warehouse-price-form .el-form-item {
  min-width: 0;
}
.warehouse-supplier-control {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
}
.warehouse-supplier-control > .el-select {
  flex: 1;
  min-width: 0;
}
.warehouse-supplier-control > .el-button {
  flex: none;
}
.warehouse-dialog-footer {
  display: flex;
  justify-content: flex-end;
}
.warehouse-mr-info-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
  margin-bottom: 14px;
}
.warehouse-mr-info-card {
  display: grid;
  align-content: start;
  gap: 5px;
  min-width: 0;
  padding: 10px 12px;
  border: 1px solid var(--ec-border);
  border-radius: 8px;
  background: var(--ec-surface);
}
.warehouse-mr-info-card > span {
  color: var(--ec-muted);
  font-size: 12px;
  line-height: 1.3;
}
.warehouse-mr-info-card > strong {
  color: var(--ec-text, var(--ec-ink));
  font-size: 13px;
  font-weight: 600;
  overflow-wrap: anywhere;
}
.warehouse-mr-info-notes {
  grid-column: 1 / -1;
}
.warehouse-mr-workflow {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 14px;
  margin: 12px 0 16px;
  padding: 10px 12px;
  border: 1px solid var(--ec-border);
  border-radius: 9px;
  background: var(--ec-surface);
}
.warehouse-mr-workflow-steps {
  width: 100%;
  min-width: 0;
  height: auto;
  overflow: visible;
}
.warehouse-mr-workflow-steps :deep(.el-steps) {
  min-width: 0;
  height: auto;
  overflow: visible;
}
.warehouse-mr-workflow-steps :deep(.el-step__title) {
  font-size: 12px;
  line-height: 1.3;
  white-space: normal;
}
.warehouse-mr-workflow-next {
  white-space: nowrap;
}
.warehouse-mr-workflow-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 8px;
}
.warehouse-workflow-target {
  border-radius: 8px;
  outline: 2px solid var(--ec-brand);
  outline-offset: 2px;
  animation: warehouse-workflow-pulse 1.2s ease-in-out 3;
}
.warehouse-workflow-action {
  outline: 3px solid color-mix(in srgb, var(--ec-brand) 45%, transparent);
  outline-offset: 3px;
  animation: warehouse-workflow-pulse 1.2s ease-in-out 3;
}
@keyframes warehouse-workflow-pulse {
  50% {
    box-shadow: 0 0 0 4px color-mix(in srgb, var(--ec-brand) 22%, transparent);
  }
}
.warehouse-material-grid .el-input-number,
.warehouse-material-grid .el-select,
.warehouse-material-grid .el-date-editor {
  width: 100%;
}
.warehouse-material-form-content > p,
.warehouse-po-total {
  color: var(--ec-muted);
}
.warehouse-po-lines {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
}
.warehouse-po-line {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(120px, 1fr) minmax(120px, 1fr);
  align-items: start;
  gap: 12px;
  padding: 12px;
  border: 1px solid var(--ec-line, #e2e8f0);
  border-radius: 8px;
}
.warehouse-po-line strong {
  padding-top: 8px;
}
.warehouse-po-line .el-form-item {
  margin-bottom: 8px;
}
.warehouse-kit-lot-allocation {
  display: grid;
  gap: 8px;
  margin-top: 8px;
}
.warehouse-kit-lot-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 6px 12px;
}
.warehouse-kit-lot-hint {
  margin: 0;
  color: var(--ec-muted);
}
.fill-outstanding {
  margin-left: 8px;
}
:deep(.mr-contract-column .cell),
:deep(.mr-order-column .cell) {
  white-space: nowrap;
}
:deep(.low-stock-tag) {
  margin-left: 6px;
  border-color: #eab308 !important;
  background: #fff2b3 !important;
  color: #854d0e !important;
  font-weight: 700;
}
article {
  flex-wrap: wrap;
  margin-bottom: 12px;
}
.optional :deep(label) {
  color: var(--ec-muted);
}
@media (max-width: 950px) {
  .kpis {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .warehouse-mr-info-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 720px) {
  .warehouse-mr-demand-actions,
  .warehouse-mr-po-head,
  .warehouse-release-head,
  .warehouse-work-order-head {
    align-items: stretch;
    flex-direction: column;
  }
  .warehouse-mr-workflow {
    grid-template-columns: minmax(0, 1fr);
  }
  .warehouse-mr-workflow-steps {
    padding-bottom: 2px;
  }
  .warehouse-mr-workflow-next,
  .warehouse-mr-workflow-actions {
    justify-self: end;
  }
  .warehouse-mr-head,
  .warehouse-material-grid,
  .warehouse-po-line,
  .warehouse-release-line,
  .warehouse-work-order-dispatch {
    grid-template-columns: minmax(0, 1fr);
  }
  .warehouse-mr-stage-field {
    flex-basis: 100%;
  }
  .warehouse-price-detail-grid,
  .warehouse-mr-cost-summary-grid,
  .warehouse-price-form,
  .warehouse-stock-info-grid,
  .warehouse-po-summary-grid,
  .warehouse-purchase-head,
  .warehouse-regular-po-fields {
    grid-template-columns: minmax(0, 1fr);
  }
  .warehouse-release-button {
    justify-self: stretch;
  }
  .fill-outstanding {
    margin: 8px 0 0;
  }
}
@media (max-width: 540px) {
  .warehouse-mr-info-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>

<style scoped>
:deep(.warehouse-po-print-actions) {
  display: flex;
  justify-content: flex-end;
  margin: 0 0 12px;
}
.ec-po-document {
  font-size: 8pt;
}
.ec-po-supplier {
  width: 76%;
  margin-bottom: 4mm;
}
.ec-po-lines {
  margin-top: 3mm;
  font-size: 8pt;
}
.ec-po-lines th {
  text-align: center;
}
.ec-po-lines td:nth-child(n + 3) {
  text-align: right;
  white-space: nowrap;
}
.ec-po-item-col {
  width: 8%;
}
.ec-po-qty-col {
  width: 13%;
}
.ec-po-price-col,
.ec-po-amount-col {
  width: 17%;
}
.ec-po-approval-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 7mm;
  margin-top: 9mm;
}
.ec-po-approval-grid > section {
  min-height: 40mm;
  padding-top: 2mm;
  border-top: 0.3mm solid #444;
}
.ec-po-approval-grid p {
  margin-top: 2mm;
  white-space: pre-line;
}
.ec-po-approval-signature {
  text-align: right;
}
.ec-po-sign-line {
  margin-top: 6mm;
  padding-top: 1mm;
  border-top: 0.25mm solid #444;
  text-align: left;
}
:deep(.stock-actions .cell) {
  display: flex;
  gap: 6px;
  align-items: center;
  flex-wrap: nowrap;
}
:deep(.stock-actions .el-button) {
  margin: 0;
  white-space: nowrap;
}
</style>
