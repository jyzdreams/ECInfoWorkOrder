<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from "vue";
import {
  ElAlert,
  ElDescriptions,
  ElDescriptionsItem,
  ElDrawer,
  ElEmpty,
  ElSkeleton,
  ElTag,
} from "element-plus";
import { api } from "../../../shared/api";
import EntityLink from "./EntityLink.vue";
import DetailDrawerHeader, { type DrawerSizeMode } from "./DetailDrawerHeader.vue";
import { t } from "../language";

type EntityRef = { module: string; id: number; tab?: string };
type StackItem = EntityRef & {
  key: number;
  sizeMode: DrawerSizeMode;
  data?: Record<string, unknown>;
  number?: string;
  failed?: boolean;
  loading: boolean;
};
const stack = ref<StackItem[]>([]);
let sequence = 0;
const names: Record<string, string> = {
  registry: t("客户", "客戶", "Customer"),
  contracts: t("合同", "合約", "Contract"),
  calls: "CALL",
  tenders: t("标书", "標書", "Tender"),
  quotes: t("报价", "報價", "Quote"),
  warehouse: "MR",
  dispatch: t("工单", "工單", "Work order"),
  maintenance: t("保养计划", "保養計劃", "Maintenance plan"),
  finance: t("财务单据", "財務單據", "Finance record"),
  "field-reports": t("现场报告", "現場報告", "Field report"),
};
const fieldLabels: Record<string, string> = {
  title: t("标题", "標題", "Title"),
  tenderNo: t("标书编号", "標書編號", "Tender no."),
  poNo: "PO",
  callNo: "CALL",
  quoteNo: t("报价编号", "報價編號", "Quote no."),
  orderNo: t("工单编号", "工單編號", "Work order"),
  invoiceNo: t("发票编号", "發票編號", "Invoice no."),
  mrNo: "MR",
  customerName: t("客户", "客戶", "Customer"),
  customerNameSnap: t("客户", "客戶", "Customer"),
  contractNo: t("合同", "合約", "Contract"),
  contract_no: t("合同", "合約", "Contract"),
  status: t("状态", "狀態", "Status"),
  description: t("描述", "描述", "Description"),
  projectDescription: t("项目描述", "項目描述", "Project description"),
  remark: t("备注", "備註", "Notes"),
  submissionNote: t("回标备注", "回標備註", "Submission note"),
  createdAt: t("创建时间", "建立時間", "Created"),
  deadlineAt: t("截标时间", "截標時間", "Deadline"),
  receivedDate: t("接标日期", "接標日期", "Received"),
  tenderAmount: t("标书金额", "標書金額", "Tender amount"),
  submittedAmount: t("回标金额", "回標金額", "Submitted amount"),
  priority: t("优先级", "優先級", "Priority"),
  category: t("类别", "類別", "Category"),
  amount: t("金额", "金額", "Amount"),
  summary: t("摘要", "摘要", "Summary"),
  name: t("名称", "名稱", "Name"),
  supplierName: t("供应商", "供應商", "Supplier"),
  receiptNo: t("收据编号", "收據編號", "Receipt no."),
  planNo: t("计划编号", "計劃編號", "Plan no."),
};
const relatedKeys: Record<string, { module: string; label: string; tab?: string }> = {
  callId: { module: "calls", label: "CALL" },
  sourceCallId: { module: "calls", label: "CALL" },
  tenderId: { module: "tenders", label: t("标书", "標書", "Tender") },
  sourceTenderId: { module: "tenders", label: t("标书", "標書", "Tender") },
  quoteId: { module: "quotes", label: t("报价", "報價", "Quote") },
  quotationId: { module: "quotes", label: t("报价", "報價", "Quote") },
  mrId: { module: "warehouse", label: "MR" },
  orderId: { module: "dispatch", label: t("工单", "工單", "Work order") },
  workOrderId: { module: "dispatch", label: t("工单", "工單", "Work order") },
  planId: { module: "maintenance", label: t("保养计划", "保養計劃", "Maintenance plan") },
  invoiceId: { module: "finance", label: t("发票", "發票", "Invoice") },
  poId: { module: "warehouse", label: "PO", tab: "po" },
  customerId: { module: "registry", label: t("客户", "客戶", "Customer") },
  contractId: { module: "contracts", label: t("合同", "合約", "Contract") },
};
function endpoint(entity: EntityRef): string | undefined {
  const { module, id, tab } = entity;
  switch (module) {
    case "registry": return "customers";
    case "contracts": return "contracts/search?q=";
    case "calls": return `calls/${id}`;
    case "tenders": return `tenders/${id}`;
    case "quotes": return `quotations/${id}`;
    case "warehouse": return tab === "po" ? "warehouse/pos" : `mrs/${id}`;
    case "dispatch": return `work-orders/${id}/summary`;
    case "maintenance": return `maintenance-plans/${id}`;
    case "finance": return "finance/ledger";
    case "field-reports": return "field-reports";
    default: return undefined;
  }
}
function unwrap(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object") return {};
  const object = value as Record<string, unknown>;
  if (Array.isArray(object)) return {};
  return object;
}
function headline(item: StackItem) {
  const data = item.data || {};
  const header = unwrap(data.header);
  const order = unwrap(data.order);
  const plan = unwrap(data.plan);
  const value =
    item.number ||
    String(data.tenderNo || data.callNo || data.quoteNo || data.orderNo || data.invoiceNo || data.mrNo || data.poNo || data.planNo || data.contract_no || data.receiptNo || data.reportNo || data.name || order.orderNo || plan.planNo || header.mrNo || "");
  return value || `${names[item.module] || item.module} #${item.id}`;
}
function status(item: StackItem) {
  const data = item.data || {};
  return String(data.status || unwrap(data.header).status || unwrap(data.order).status || unwrap(data.plan).status || "");
}
function subtitle(item: StackItem) {
  const data = item.data || {};
  const header = unwrap(data.header);
  const order = unwrap(data.order);
  const plan = unwrap(data.plan);
  const customer = String(data.customerName || data.customerNameSnap || data.supplierName || header.customerName || order.customerName || plan.customerName || "");
  const contract = String(data.contractNo || data.contract_no || header.contractNo || order.contractNo || plan.contractNo || "");
  return [customer, contract].filter(Boolean).join(" · ");
}
function format(value: unknown) {
  if (value == null || value === "") return "—";
  if (typeof value === "boolean") return value ? t("是", "是", "Yes") : t("否", "否", "No");
  if (Array.isArray(value)) return value.map((entry) => {
    if (entry && typeof entry === "object") {
      const row = entry as Record<string, unknown>;
      return String(row.name || row.stageName || row.itemName || row.number || row.status || "");
    }
    return String(entry);
  }).filter(Boolean).join("、") || `${value.length}`;
  return String(value).replace("T", " ").slice(0, 160);
}
function values(item: StackItem) {
  const result: { key: string; label: string; value: unknown }[] = [];
  const seen = new Set<string>();
  const visit = (record: Record<string, unknown>, prefix = "", depth = 0) => {
    for (const [key, value] of Object.entries(record)) {
      if (["id", "customerId", "contractId", "fileIds", "history", "versions", "quotations"].includes(key)) continue;
      if (key === "header" && value && typeof value === "object") {
        visit(value as Record<string, unknown>, prefix, depth + 1);
        continue;
      }
      if (value && typeof value === "object" && !Array.isArray(value) && depth < 1) {
        visit(value as Record<string, unknown>, prefix, depth + 1);
        continue;
      }
      const label = fieldLabels[key] || key;
      const identity = label + format(value);
      if (!seen.has(identity) && !relatedKeys[key]) {
        seen.add(identity);
        result.push({ key: prefix + key, label, value });
      }
    }
  };
  visit(item.data || {});
  return result.slice(0, 22);
}
function related(item: StackItem) {
  const found = new Map<string, { module: string; id: number; label: string; tab?: string }>();
  const visit = (record: Record<string, unknown>) => {
    for (const [key, value] of Object.entries(record)) {
      const link = relatedKeys[key];
      if (link && typeof value === "number" && value > 0) {
        found.set(`${link.module}:${link.tab || ""}:${value}`, { module: link.module, id: value, label: link.label, tab: link.tab });
      } else if (Array.isArray(value)) {
        const module = key === "quotations" ? "quotes" : key === "pos" ? "warehouse" : key === "workOrders" ? "dispatch" : undefined;
        for (const candidate of value) {
          if (module) {
            const row = unwrap(candidate);
            if (Number(row.id) > 0)
              found.set(`${module}:${module === "warehouse" ? "po" : ""}:${Number(row.id)}`, {
                module,
                id: Number(row.id),
                label: module === "quotes" ? t("报价", "報價", "Quote") : module === "warehouse" ? "PO" : t("工单", "工單", "Work order"),
                tab: module === "warehouse" ? "po" : undefined,
              });
          }
          if (candidate && typeof candidate === "object") visit(candidate as Record<string, unknown>);
        }
      } else if (value && typeof value === "object") visit(value as Record<string, unknown>);
    }
  };
  visit(item.data || {});
  found.delete(`${item.module}::${item.id}`);
  return [...found.values()];
}
function width(item: StackItem, index: number): string {
  const pixels = widthPixels(item, index);
  if (item.sizeMode === "full") return "100vw";
  const minimum = index && item.sizeMode === "threeQuarter" ? 480 : 0;
  return `min(${Math.max(minimum, Math.round(pixels))}px, ${index ? "92vw" : "96vw"})`;
}
function widthPixels(item: StackItem, index: number): number {
  const parent = index ? widthPixels(stack.value[index - 1], index - 1) : 860;
  if (item.sizeMode === "full") return window.innerWidth;
  if (item.sizeMode === "threeQuarter") return index ? Math.max(480, parent * 0.75) : Math.min(645, window.innerWidth * 0.75);
  return index ? parent : Math.min(860, window.innerWidth * 0.96);
}
function cycle(item: StackItem) {
  item.sizeMode = item.sizeMode === "default" ? "threeQuarter" : item.sizeMode === "threeQuarter" ? "full" : "default";
}
function closeFrom(index: number) { stack.value.splice(index); }
async function load(item: StackItem) {
  item.loading = true;
  item.failed = false;
  try {
    const path = endpoint(item);
    if (!path) throw new Error("Unsupported entity detail");
    let data: unknown = await api<unknown>(path);
    if (item.module === "warehouse" && item.tab === "po" && Array.isArray(data)) {
      data = data.find((entry) => Number(unwrap(entry).id) === item.id) || {};
    }
    if (item.module === "finance") {
      const ledger = unwrap(data);
      const rows = item.tab === "payments" ? ledger.payments : ledger.invoices;
      const entries = Array.isArray(rows) ? rows : [];
      const entry = entries.find((candidate) => Number(unwrap(candidate).original && unwrap(unwrap(candidate).original).id) === item.id);
      data = entry ? { ...unwrap(entry), ...unwrap(unwrap(entry).original) } : {};
    }
    if ((item.module === "registry" || item.module === "contracts" || item.module === "field-reports") && Array.isArray(data)) {
      data = data.find((entry) => Number(unwrap(entry).id) === item.id) || {};
    }
    item.data = unwrap(data);
    try { item.number = await api<string>(`entity-number/${item.module}/${item.id}`); } catch { item.number = undefined; }
  } catch {
    item.failed = true;
  } finally {
    item.loading = false;
  }
}
function onOpen(event: Event) {
  const detail = (event as CustomEvent<EntityRef>).detail;
  if (!detail?.module || !detail.id) return;
  if (!stack.value.length) parentHash = location.hash;
  const key = ++sequence;
  const item: StackItem = { ...detail, key, sizeMode: "threeQuarter", loading: true };
  stack.value.push(item);
  void load(item);
}
onMounted(() => window.addEventListener("ec:open-entity-drawer", onOpen));
let parentHash = "";
function onHashChange() {
  if (stack.value.length && location.hash !== parentHash) stack.value = [];
}
onMounted(() => window.addEventListener("hashchange", onHashChange));
onMounted(() => window.addEventListener("ec:entity-route-change", onHashChange));
onUnmounted(() => {
  window.removeEventListener("ec:open-entity-drawer", onOpen);
  window.removeEventListener("hashchange", onHashChange);
  window.removeEventListener("ec:entity-route-change", onHashChange);
});
</script>

<template>
  <el-drawer
    v-for="(item, index) in stack"
    :key="item.key"
    :model-value="true"
    append-to-body
    destroy-on-close
    :size="width(item, index)"
    :z-index="2200 + index * 2"
    :modal="index === stack.length - 1"
    :close-on-click-modal="false"
    @update:model-value="(open) => !open && closeFrom(index)"
  >
    <template #header>
      <DetailDrawerHeader
        :title="headline(item)"
        :subtitle="subtitle(item)"
        :status="status(item)"
        :size-mode="item.sizeMode"
        @cycle-size="cycle(item)"
      />
    </template>
    <el-skeleton v-if="item.loading" :rows="6" animated />
    <el-alert
      v-else-if="item.failed"
      type="error"
      :closable="false"
      :title="t('详情读取失败或当前账号无权查看', '詳情讀取失敗或目前帳號無權查看', 'Could not load details or access is unavailable')"
    />
    <template v-else-if="item.data">
      <el-descriptions v-if="values(item).length" border :column="1" label-width="120px">
        <el-descriptions-item v-for="row in values(item)" :key="row.key" :label="row.label">
          {{ format(row.value) }}
        </el-descriptions-item>
      </el-descriptions>
      <el-empty v-else :image-size="64" :description="t('没有可显示的详情字段', '沒有可顯示的詳情欄位', 'No detail fields available')" />
      <section v-if="related(item).length" class="entity-drawer-related">
        <h3>{{ t("关联单据", "關聯單據", "Linked records") }}</h3>
        <el-tag v-for="ref in related(item)" :key="ref.module + ref.id" effect="plain">
          <span>{{ ref.label }} · </span><EntityLink :module="ref.module" :id="ref.id" :tab="ref.tab" />
        </el-tag>
      </section>
    </template>
  </el-drawer>
</template>

<style scoped>
.entity-drawer-related { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 20px; }
.entity-drawer-related h3 { flex-basis: 100%; margin: 0 0 2px; font-size: 14px; }
</style>
