<script setup lang="ts">
import CsvExport from "../components/CsvExport.vue";
import EntityLink from "../components/EntityLink.vue";
import { route, openEntity, syncDrawer, type Related } from "../navigation";
import StatusTag from "../../../shared/StatusTag.vue";
import { ref, computed, onMounted } from "vue";
import {
  ElDrawer,
  ElCard,
  ElIcon,
  ElEmpty,
  ElCheckbox,
  ElCheckboxGroup,
  ElButton,
  ElInput,
  ElInputNumber,
  ElSelect,
  ElOption,
  ElTable,
  ElTableColumn,
  ElTabs,
  ElTabPane,
  ElTag,
  ElForm,
  ElFormItem,
  ElDialog,
  ElMessage,
} from "element-plus";
import { api } from "../../../shared/api";
import { t } from "../language";
import type {
  Notice,
  Issue,
  Balance,
  Mr,
  Demand,
  Detail,
  PoLine,
} from "../types/warehouse";
const props = defineProps<{ write: boolean; manual: boolean }>();
const stock = ref<Balance[]>([]),
  mrs = ref<Mr[]>([]),
  mr = ref<Detail>(),
  busy = ref(false),
  q = ref(""),
  more = ref(false);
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
  clientRef = ref("");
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
  const rows = await api<Mr[]>(
    "mrs?q=" +
      encodeURIComponent(q.value) +
      (append ? "&before=" + mrs.value[mrs.value.length - 1].id : ""),
  );
  mrs.value = append ? [...mrs.value, ...rows] : rows;
  more.value = rows.length === 50;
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
    api<Detail>("mrs/" + id),
    loadStock(),
  ]);
  selected.value = [];
  quantities.value = {};
  recipient.value = undefined;
  mr.value = detail;
  stock.value = items;
}
onMounted(() =>
  run(async () => {
    stock.value = await loadStock();
    if (route().tab?.startsWith("low:")) {
      page.value = "stock";
      low.value = true;
      skuFilter.value = route().tab!.slice(4);
    }
    await list();
    await extras();
    if (route().id) {
      await open(route().id);
      panel.value = "mr";
    }
    await refreshNotices();
    if (props.write) recipients.value = await api("releases/recipients");
  }),
);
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
function material(id: number) {
  const l = mr.value?.mrLines.find((i) => i.id === id);
  return l?.skuCode + " · " + l?.itemName;
}
function phase(id: number) {
  return mr.value?.stages.find((s) => s.id === id)?.name;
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
  mode.value = action;
  extra.value = {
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
  clientRef.value = "";
  orderQty.value = {};
}
const pending = computed(
  () => mr.value?.mrLines.filter((l) => gap(l) > 0) || [],
);
const items = computed(() =>
  pending.value
    .filter((l) => orderQty.value[l.id] > 0)
    .map((l) => ({
      mrLineId: l.id,
      unitPrice:
        prices.value.find(
          (p) => p.name === supplier.value && p.skuCode === l.skuCode,
        )?.unitPrice || 0,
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
    const action = mode.value;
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
      path,
      "POST",
      bodies[action],
      action === "pos" ? crypto.randomUUID() : undefined,
    );
    mode.value = "";
    await extras();
    ElMessage.success(t("已保存", "已儲存"));
    if (mr.value) {
      await open(mr.value.id);
      const row = mrs.value.find((m) => m.id === mr.value?.id);
      if (row) row.status = mr.value.status;
    } else stock.value = await loadStock();
  });
}
const notices = ref<Notice[]>([]),
  recipients = ref<{ id: number; name: string }[]>([]);
const selected = ref<string[]>([]),
  quantities = ref<Record<string, number>>({}),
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
      label: t("旧货预留", "舊貨預留") + " #" + r.id,
      qty: r.qty,
      locked: false,
    })),
    ...d.pos.flatMap((p) =>
      p.lines.map((l) => ({
        mrLineId: l.mrLineId,
        sourceId: p.id,
        sourceType: "PO",
        label: p.poNo + " · " + p.progress,
        qty: l.orderedQty,
        locked: p.status !== "COMPLETED",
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
        key: [s.sourceType, s.sourceId, s.mrLineId].join("-"),
        qty: round(s.qty - used),
      };
    })
    .filter((s) => s.qty > 0);
}
function postLedger(path: string, body: unknown) {
  run(async () => {
    const id = mr.value!.id;
    await api(path, "POST", body, crypto.randomUUID());
    selected.value = [];
    quantities.value = {};
    recipient.value = undefined;
    ElMessage.success(t("已保存", "已儲存"));
    await open(id);
    const row = mrs.value.find((m) => m.id === id);
    if (row) row.status = mr.value!.status;
    await refreshNotices();
  });
}
function release(id: number) {
  const items = sources(id)
    .filter((s) => !s.locked && selected.value.includes(s.key))
    .map(({ mrLineId, sourceType, sourceId, qty }) => ({
      mrLineId,
      sourceType,
      sourceId,
      qty,
    }));
  if (items.length)
    postLedger("stages/" + id + "/releases", {
      items,
      scopeNote: notes.value[id],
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
  Refresh,
} from "@element-plus/icons-vue";
const panel = ref(""),
  tab = ref("lines"),
  filter = ref(
    ["PENDING_CHECK", "PREPARING"].includes(route().tab || "")
      ? route().tab!
      : "",
  ),
  draft = ref("");
const states = [
  "PENDING_CHECK",
  "PREPARING",
  "PARTIAL_RELEASED",
  "ALL_RELEASED",
  "FULLY_ISSUED",
];
const metrics = computed(() =>
  [
    { code: "", title: t("全部材料单", "全部材料單"), icon: List },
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
  mrs.value.filter((r) => !filter.value || filter.value === r.status),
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
  run(async () => {
    q.value = draft.value.trim();
    await list();
  });
}

import type { Contract } from "../../../shared/api";
const page = ref(
    (
      { low: "stock", returns: "flow", notices: "notices" } as Record<
        string,
        string
      >
    )[route().tab || ""] || "mr",
  ),
  low = ref(route().tab === "low"),
  notes = ref<Record<number, string>>({}),
  extra = ref({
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
const priceOpen = ref(false),
  editingPrice = ref(false);
const emptyPrice = () => ({
    name: "",
    phone: "",
    contact: "",
    skuCode: "",
    unitPrice: 0,
  }),
  price = ref(emptyPrice()),
  prices = ref<(typeof price.value)[]>([]),
  flow = ref<{ kind: string }[]>([]),
  incoming = ref<
    { mrId: number; poNo: string; status: string; expectedDate: string }[]
  >([]);
async function extras() {
  incoming.value = await api("stock/incoming");
  if (props.write) prices.value = await api("stock/prices");
  if (page.value === "flow") flow.value = await api("stock/movements");
  if (page.value === "notices") await refreshNotices();
}
function savePrice() {
  run(async () => {
    await api("stock/prices", "POST", price.value);
    priceOpen.value = false;
    await extras();
    ElMessage.success("已保存");
  });
}
const skuFilter = ref("");
const pair = ref<Demand>(),
  matchId = ref<number>(),
  contracts = ref<Contract[]>([]),
  creating = ref(false),
  draftMr = ref({
    contractId: undefined as number | undefined,
    type: "P",
    stages: ["施工"],
    items: [{ stage: 1, itemName: "", model: "", qty: 1 }],
  });
function newMr() {
  run(async () => {
    draftMr.value = {
      contractId: undefined,
      type: "P",
      stages: ["施工"],
      items: [{ stage: 1, itemName: "", model: "", qty: 1 }],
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
  stock.value.filter(
    (b) =>
      b.skuCode.includes(skuFilter.value) &&
      (!low.value || b.availableQty < b.safetyQty),
  ),
);
const movementRows = computed(() =>
  flow.value.filter((x) => route().tab !== "returns" || x.kind === "RETURN"),
);
</script>
<template>
  <el-tabs v-model="page" @tab-change="() => run(extras)"
    ><el-tab-pane name="mr" :label="t('MR 材料单', 'MR 材料單')" /><el-tab-pane
      name="stock"
      :label="t('库存与低库存预警', '庫存與低庫存預警')" /><el-tab-pane
      v-if="write"
      name="prices"
      :label="t('供应商价目', '供應商價目')" /><el-tab-pane
      name="flow"
      :label="t('出入库与盘点流水', '出入庫與盤點流水')" /><el-tab-pane
      name="notices"
      :label="t('放行通知')"
  /></el-tabs>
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
  <el-dialog v-model="creating" :title="t('新建 MR')"
    ><el-select v-model="draftMr.contractId" filterable :placeholder="t('合同')"
      ><el-option
        v-for="c in contracts"
        :label="c.contract_no + ' · ' + c.name"
        :value="c.id" /></el-select
    ><el-select v-model="draftMr.type"
      ><el-option v-for="k in ['P', 'M', 'I']" :value="k" /></el-select
    ><el-input
      v-for="(_, i) in draftMr.stages"
      v-model="draftMr.stages[i]"
      :placeholder="t('阶段名称', '階段名稱')"
    /><el-button @click="draftMr.stages.push('')">{{
      t("新增阶段", "新增階段")
    }}</el-button>
    <p style="display: flex" v-for="(l, i) in draftMr.items">
      <el-select v-model="l.stage"
        ><el-option
          v-for="(n, j) in draftMr.stages"
          :value="j + 1"
          :label="n" /></el-select
      ><el-input v-model="l.itemName" :placeholder="t('品名')" /><el-input
        v-model="l.model"
        :placeholder="t('型号', '型號')"
      /><el-input-number v-model="l.qty" :min="0.001" /><el-button
        @click="draftMr.items.splice(i, 1)"
        >{{ t("删除", "刪除") }}</el-button
      >
    </p>
    <el-button
      @click="draftMr.items.push({ stage: 1, itemName: '', model: '', qty: 1 })"
      >{{ t("新增物料") }}</el-button><el-button
      type="primary"
      @click="createMr"
      >{{ t("建立 MR") }}</el-button
    ></el-dialog
  >
  <section class="ledger" v-if="page === 'prices'">
    <div class="work-tools">
      <el-button
        type="primary"
        @click="
          price = emptyPrice();
          editingPrice = false;
          priceOpen = true;
        "
        >{{ t("新增价目", "新增價目") }}</el-button><CsvExport
        name="供应商价目"
        :rows="prices"
        columns="供应商=name 联系人=contact 电话=phone SKU=skuCode 单价=unitPrice"
      />
    </div>
    <el-dialog
      width="440px"
      v-model="priceOpen"
      :title="
        editingPrice ? t('编辑价目', '編輯價目') : t('新增价目', '新增價目')
      "
    >
      <el-form label-width="100px" @submit.prevent="savePrice">
        <el-form-item :label="t('供应商', '供應商')" required
          ><el-input required v-model.trim="price.name"
        /></el-form-item>
        <el-form-item :label="t('联系人', '聯絡人')"
          ><el-input v-model.trim="price.contact"
        /></el-form-item>
        <el-form-item :label="t('电话', '電話')"
          ><el-input v-model.trim="price.phone"
        /></el-form-item>
        <el-form-item label="SKU" required
          ><el-input required v-model.trim="price.skuCode"
        /></el-form-item>
        <el-form-item :label="t('单价 HK$', '單價 HK$')" required
          ><el-input-number v-model="price.unitPrice" :min="0" :precision="2"
        /></el-form-item>
        <el-form-item
          ><el-button @click="priceOpen = false">{{ t("取消") }}</el-button
          ><el-button :loading="busy" type="primary" native-type="submit">{{
            t("保存价目", "儲存價目")
          }}</el-button></el-form-item
        >
      </el-form></el-dialog
    >
    <el-table
      :data="prices"
      @row-click="
        (r) => {
          price = { ...r };
          editingPrice = true;
          priceOpen = true;
        }
      "
      ><el-table-column
        prop="name"
        :label="t('供应商', '供應商')" /><el-table-column
        prop="contact"
        :label="t('联系人', '聯系人')" /><el-table-column
        prop="phone"
        :label="t('电话', '電话')" /><el-table-column
        prop="skuCode"
        label="SKU" /><el-table-column
        prop="unitPrice"
        :label="t('单价 HK$', '單價 HK$')"
    /></el-table>
  </section>
  <CsvExport
    name="出入库流水"
    :rows="movementRows"
    columns="时间=createdAt SKU=skuCode 库位=location 方式=kind 数量=qty 原因=reason 经办人=actor"
    v-if="page === 'flow'"
  /><el-table v-if="page === 'flow'" :data="movementRows"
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
      :prop="k"
      :formatter="k === 'createdAt' ? formatTime : undefined"
  /></el-table>
  <template v-if="page === 'mr'"
    ><div v-if="incoming.length">
      {{ t("待收货 PO", "待收貨 PO") }}
      <el-button
        v-for="p in incoming.filter(
          (p) => route().tab !== 'partial' || p.status === 'PARTIAL_LOCKED',
        )"
        @click="openEntity('warehouse', p.mrId)"
        >{{ p.poNo }} · {{ p.expectedDate || "待定" }}</el-button
      >
    </div>
    <div class="kpis">
      <el-card
        v-for="m in metrics"
        :key="m.code"
        shadow="hover"
        role="button"
        tabindex="0"
        :aria-pressed="filter === m.code"
        @keydown.enter="filter = m.code"
        @click="filter = m.code"
      >
        <el-icon :size="22"><component :is="m.icon" /></el-icon>{{ m.title
        }}<strong :class="{ risk: m.code === states[0] && m.count > 0 }">{{
          m.count
        }}</strong>
      </el-card>
    </div>
    <section class="ledger">
      <el-form @submit.prevent="search" class="tools">
        <el-input
          clearable
          v-model="draft"
          :prefix-icon="Search"
          @clear="search"
          :placeholder="t('搜索 MR 单号', '搜尋 MR 單號')" />
        <el-select
          v-model="filter"
          clearable
          :placeholder="t('全部状态', '全部狀態')"
          ><el-option v-for="s in states" :key="s" :value="s" :label="state(s)"
        /></el-select>
        <el-button native-type="submit" type="primary" :loading="busy">{{
          t("查询", "查詢")
        }}</el-button>
        <el-button type="primary" v-if="manual" @click="newMr">{{
          t("新建 MR")
        }}</el-button>
        <CsvExport
          name="材料单"
          :rows="visible"
          columns="MR=mrNo 来源报价=quotationId 标书=tenderId 手工类型=manualType 创建时间=createdAt 状态=status"
      /></el-form>
      <el-table :data="visible" @row-click="inspect" highlight-current-row>
        <el-table-column
          prop="mrNo"
          min-width="195"
          :label="t('材料需求单号', '材料需求單號')"
        />
        <el-table-column :label="t('来源', '來源')" min-width="130"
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
        <el-table-column :label="t('创建时间', '建立時間')" min-width="170"
          ><template #default="{ row }">{{
            (row.createdAt || "—").replace("T", " ").slice(0, 16)
          }}</template></el-table-column
        >
        <el-table-column :label="t('状态', '狀態')" min-width="110"
          ><template #default="{ row }"
            ><StatusTag :status="row.status">{{
              state(row.status)
            }}</StatusTag></template
          ></el-table-column
        >
        <el-table-column align="right" width="128" :label="t('操作')"
          ><template #default="{ row }"
            ><el-button
              link
              type="primary"
              :disabled="busy"
              @click.stop="inspect(row as Mr)"
              >{{ t("查看详情", "查看詳情") }}</el-button
            ></template
          ></el-table-column
        ></el-table
      >
      <div class="summary">
        {{ t("指标按已加载的搜索结果统计", "指標按已載入的搜尋結果統計") }} ·
        {{ visible.length }} / {{ mrs.length }}
        <el-button v-if="more" :loading="busy" @click="run(() => list(true))">{{
          t("加载更多", "載入更多")
        }}</el-button>
      </div>
    </section>
  </template>
  <div v-if="page === 'stock'">
    <el-button v-if="write" type="primary" @click="start('stock')">{{
      titles.stock
    }}</el-button>
    <el-input
      clearable
      v-model="skuFilter"
      placeholder="SKU"
      style="width: 200px; margin: 0 16px"
    /><el-checkbox v-model="low">{{ t("仅低库存", "僅低庫存") }}</el-checkbox
    ><CsvExport
      name="库存"
      :rows="stockRows"
      columns="库位=warehouseCode SKU=skuCode 品名=itemName 实存=onHandQty 安全库存=safetyQty 预留=reservedQty 可用=availableQty 分类=category 品牌=brand 型号=model 单位=unit 参考成本=referenceCost"
    /><el-table :data="stockRows">
      <el-table-column
        fixed="left"
        prop="warehouseCode"
        :label="t('库位', '庫位')"
      /><el-table-column prop="skuCode" label="SKU" /><el-table-column
        prop="itemName"
        :label="t('物料名称', '物料名稱')"
      />
      <el-table-column
        align="right"
        prop="onHandQty"
        :label="t('现有量', '現有量')"
      /><el-table-column
        align="right"
        prop="reservedQty"
        :label="t('已预留', '已預留')"
      /><el-table-column
        align="right"
        prop="availableQty"
        :label="t('可用量')"
      />
      <el-table-column
        prop="category"
        :label="t('分类', '分類')"
      /><el-table-column
        prop="model"
        :label="t('型号', '型號')"
      /><el-table-column prop="brand" :label="t('品牌')" /><el-table-column
        prop="unit"
        :label="t('单位', '單位')"
      /><el-table-column
        align="right"
        prop="referenceCost"
        :label="t('参考成本', '參考成本')"
      /><el-table-column :label="t('安全库存', '安全庫存')"
        ><template #default="{ row }"
          >{{ row.safetyQty }}
          <el-tag type="danger" v-if="row.availableQty < row.safetyQty">{{
            t("低库存", "低庫存")
          }}</el-tag></template
        ></el-table-column
      ><el-table-column fixed="right" v-if="write"
        ><template #default="{ row }"
          ><el-button
            link
            type="primary"
            @click="start('stock', row as Balance)"
            >{{ t("调整", "調整") }}</el-button
          ></template
        ></el-table-column
      >
    </el-table>
  </div>
  <div v-else-if="page === 'notices'">
    <el-button :loading="busy" @click="run(refreshNotices)">{{
      t("刷新", "重新整理")
    }}</el-button>
    <CsvExport
      name="放行通知"
      :rows="notices"
      columns="MR=mrNo 阶段=stageName 批次=batchNo 时间=releasedAt 施工范围=scopeNote"
    /><el-table :data="notices"
      ><el-table-column
        prop="scopeNote"
        :label="t('施工范围', '施工范圍')" /><el-table-column
        prop="mrNo"
        :label="t('需求单号', '需求單號')" /><el-table-column
        prop="stageName"
        :label="t('已放行阶段', '已放行階段')" /><el-table-column
        prop="batchNo"
        :label="t('批次')" /><el-table-column
        prop="releasedAt"
        :formatter="formatTime"
        :label="t('放行时间', '放行時間')"
    /></el-table>
  </div>
  <el-drawer
    :model-value="!!panel"
    size="min(750px, 100vw)"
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
    :title="mr?.mrNo"
  >
    <template v-if="mr"
      ><div class="doc-summary">
        <b>{{ mr.header?.customerName }}</b> ·
        {{ mr.header?.contractNo || "—" }} · {{ mr.header?.ownerName }} ·
        {{ mr.createdAt?.replace("T", " ").slice(0, 16) }}
        <p>
          <EntityLink
            v-if="mr.tenderId"
            module="tenders"
            :id="mr.tenderId"
          /><EntityLink
            v-if="mr.quotationId"
            module="quotes"
            :id="mr.quotationId"
          />
        </p>
      </div>
      <StatusTag :status="mr.status">{{ state(mr.status) }}</StatusTag> ·
      {{ mr.stages.map((s) => s.name).join(" / ") }}
      <el-tabs v-model="tab">
        <el-tab-pane name="lines" :label="t('需求与预留', '需求與預留')">
          <el-table :data="mr.mrLines" show-overflow-tooltip>
            <el-table-column :label="t('阶段', '階段')"
              ><template #default="{ row }">{{
                phase(row.stageId)
              }}</template></el-table-column
            >
            <el-table-column
              :label="t('物料 / 型号 / SKU', '物料 / 型號 / SKU')"
              min-width="175"
              ><template #default="{ row }"
                ><b>{{ row.itemName }}</b>
                <div>
                  {{ row.model }} · {{ row.skuCode
                  }}<el-button
                    link
                    type="primary"
                    v-if="write && !reserved(row.id) && !ordered(row.id)"
                    @click="
                      pair = row as Demand;
                      matchId = undefined;
                    "
                    >{{
                      row.skuCode.startsWith("TMP-") ? "待配对物料" : "配对物料"
                    }}</el-button
                  >
                </div></template
              ></el-table-column
            ><el-table-column
              align="right"
              prop="requiredQty"
              :label="t('需求量')"
            />
            <el-table-column align="right" :label="t('已预留', '已預留')"
              ><template #default="{ row }">{{
                reserved(row.id)
              }}</template></el-table-column
            >
            <el-table-column align="right" :label="t('已订购', '已訂購')"
              ><template #default="{ row }">{{
                ordered(row.id)
              }}</template></el-table-column
            >
            <el-table-column align="right" :label="t('缺口')"
              ><template #default="{ row }">{{
                gap(row as Demand)
              }}</template></el-table-column
            >
            <el-table-column fixed="right" width="90" v-if="mayPrepare"
              ><template #default="{ row }"
                ><el-button
                  link
                  type="primary"
                  :disabled="
                    busy ||
                    gap(row as Demand) <= 0 ||
                    !stock.some(
                      (b) => b.skuCode === row.skuCode && b.availableQty > 0,
                    )
                  "
                  @click="start('reserve', undefined, row as Demand)"
                  >{{ titles.reserve }}</el-button
                ></template
              ></el-table-column
            >
          </el-table> </el-tab-pane
        ><el-tab-pane
          name="po"
          :label="t('采购与到货', '採購與到貨') + ' (' + mr.pos.length + ')'"
        >
          <el-empty
            v-if="!mr.pos.length"
            :description="t('暂无采购单', '暫無採購單')"
          />
          <section v-for="p in mr.pos" :key="p.id">
            <article>
              <strong>{{ p.poNo }}</strong>{{ p.supplierName }} ·
              {{ p.expectedDate }}
              {{ p.clientPoRef }}
              <StatusTag :status="p.status">{{
                p.status === "COMPLETED"
                  ? t("已到齐", "已到齊")
                  : p.status === "PARTIAL_LOCKED"
                    ? t("部分到货（锁定 ", "部分到貨（鎖定 ") +
                      p.progress +
                      "）"
                    : t("待到货", "待到貨")
              }}</StatusTag>
            </article>
            <el-table :data="p.lines"
              ><el-table-column :label="t('物料')"
                ><template #default="{ row }">{{
                  material(row.mrLineId)
                }}</template></el-table-column
              ><el-table-column
                align="right"
                prop="orderedQty"
                :label="t('应到', '應到')"
              /><el-table-column
                align="right"
                prop="receivedQty"
                :label="t('已到')"
              /><el-table-column v-if="write"
                ><template #default="{ row }"
                  ><el-button
                    link
                    type="primary"
                    :disabled="busy || row.receivedQty >= row.orderedQty"
                    @click="
                      start(
                        'receipts',
                        undefined,
                        undefined,
                        p.id,
                        row as PoLine,
                      )
                    "
                    >{{ titles.receipts }}</el-button
                  ></template
                ></el-table-column
              ></el-table
            >
          </section> </el-tab-pane
        ><el-tab-pane
          v-if="write"
          name="release"
          :label="t('阶段放行', '階段放行')"
        >
          <section v-if="write">
            <h3>{{ t("按阶段放行", "按階段放行") }}</h3>
            <template v-for="s in mr.stages" :key="s.id">
              <article v-if="sources(s.id).length">
                <strong>{{ s.name }}</strong>
                <el-checkbox-group v-model="selected">
                  <el-checkbox
                    v-for="a in sources(s.id)"
                    :key="a.key"
                    :value="a.key"
                    :disabled="busy || a.locked"
                  >
                    {{ a.label }} · {{ material(a.mrLineId) }} × {{ a.qty }}
                    <StatusTag v-if="a.locked" status="LOCKED">{{
                      t("未到齐，整单锁定", "未到齊，整單鎖定")
                    }}</StatusTag>
                  </el-checkbox> </el-checkbox-group
                ><el-input
                  v-model="notes[s.id]"
                  :placeholder="t('施工范围备注', '施工范圍備註')"
                />
                <el-button
                  type="primary"
                  :loading="busy"
                  :disabled="
                    !sources(s.id).some(
                      (a) => selected.includes(a.key) && !a.locked,
                    )
                  "
                  @click="release(s.id)"
                  >{{ t("确认放行", "確認放行") }}</el-button
                >
              </article>
            </template>
          </section> </el-tab-pane
        ><el-tab-pane name="issue" :label="t('领料与退库', '領料與退庫')">
          <el-empty
            v-if="!mr.releases.length"
            :description="t('暂无放行批次', '暫無放行批次')"
          />
          <section v-if="mr.releases.length">
            <h3>{{ t("放行与领退明细", "放行與領退明細") }}</h3>
            <el-select
              v-if="write"
              v-model="recipient"
              filterable
              :placeholder="t('选择领料人', '選擇領料人')"
              style="width: 240px"
            >
              <el-option
                v-for="r in recipients"
                :key="r.id"
                :value="r.id"
                :label="r.name + ' #' + r.id"
              />
            </el-select>
            <section v-for="b in mr.releases" :key="b.id">
              <strong
                >{{ phase(b.stageId) }} · {{ t("放行批次", "放行批次") }} #{{
                  b.batchNo
                }}</strong
              >
              · {{ b.releasedAt.replace("T", " ").slice(0, 16) }}
              <div v-for="l in b.lines" :key="l.id">
                <article>
                  {{ material(l.mrLineId) }} · {{ t("已放行", "已放行") }}
                  {{ l.releasedQty }} · {{ t("已领", "已領") }}
                  {{ l.issuedQty }} · {{ t("可领", "可領") }}
                  {{ l.remainingQty }}
                  <template v-if="write && l.remainingQty > 0">
                    <el-input-number
                      v-model="quantities['i' + l.id]"
                      :min="0.001"
                      :precision="3"
                    />
                    <el-button
                      :loading="busy"
                      :disabled="!recipient || !quantities['i' + l.id]"
                      @click="
                        postLedger('releases/' + b.id + '/issues', {
                          issuedTo: recipient,
                          items: [
                            {
                              releaseLineId: l.id,
                              qty: quantities['i' + l.id],
                            },
                          ],
                        })
                      "
                      >{{ t("领料出库", "領料出庫") }}</el-button
                    >
                  </template>
                </article>
                <div v-for="i in l.issues" :key="i.id">
                  <article>
                    {{ i.issuedAt.replace("T", " ").slice(0, 16) }} ·
                    {{ t("领料人", "領料人") }}
                    {{ recipients.find((r) => r.id === i.issuedTo)?.name }} #{{
                      i.issuedTo
                    }}
                    × {{ i.issuedQty }} · 可退 {{ refundable(i) }}
                    <template v-if="write && refundable(i) > 0">
                      <el-input-number
                        v-model="quantities['r' + i.id]"
                        :min="0.001"
                        :precision="3"
                      />
                      <el-button
                        :loading="busy"
                        :disabled="!quantities['r' + i.id]"
                        @click="
                          postLedger('issues/' + i.id + '/returns', {
                            qty: quantities['r' + i.id],
                          })
                        "
                        >{{ t("余料退仓", "餘料退倉") }}</el-button
                      >
                    </template>
                  </article>
                  <p v-for="r in i.returns" :key="r.id">
                    {{ r.returnedAt.replace("T", " ").slice(0, 16) }} ·
                    {{ t("已退仓", "已退倉") }} {{ r.returnedQty }}
                  </p>
                </div>
              </div>
            </section>
          </section>
        </el-tab-pane></el-tabs
      ></template
    >
    <template #footer
      ><el-button :disabled="busy" @click="panel = ''">{{
        t("关闭", "關閉")
      }}</el-button>
      <template v-if="panel === 'mr' && mr"
        ><el-button
          v-if="canEdit && tab === 'lines'"
          type="primary"
          :disabled="busy"
          @click="start('lines')"
          >{{ titles.lines }}</el-button
        >
        <el-button
          v-else-if="mayPrepare && tab === 'po'"
          type="primary"
          :disabled="busy || !pending.length"
          @click="start('pos')"
          >{{ titles.pos }}</el-button
        >
        <el-button
          v-else
          type="primary"
          :icon="Refresh"
          :loading="busy"
          @click="run(() => open(mr!.id))"
          >{{ t("刷新详情", "重新整理詳情") }}</el-button
        ></template
      ></template
    >
  </el-drawer>
  <el-dialog
    :model-value="!!mode"
    :title="titles[mode]"
    width="520px"
    @close="mode = ''"
  >
    <el-form label-position="top" @submit.prevent="save">
      <el-form-item required v-if="mode === 'stock'" :label="t('库位', '庫位')"
        ><el-input v-model="warehouse" required maxlength="80"
      /></el-form-item>
      <el-form-item required v-if="mode === 'lines'" :label="t('阶段', '階段')"
        ><el-select v-model="stage"
          ><el-option
            v-for="s in mr?.stages"
            :key="s.id"
            :value="s.id"
            :label="s.name" /></el-select
      ></el-form-item>
      <template v-if="mode === 'stock' || mode === 'lines'">
        <el-form-item :required="mode === 'stock'" label="SKU"
          ><el-input v-model="sku" :required="mode === 'stock'" maxlength="80"
        /></el-form-item>
        <el-form-item required :label="t('物料名称', '物料名稱')"
          ><el-input v-model="name" required maxlength="200"
        /></el-form-item>
        <el-form-item
          class="optional"
          v-if="mode === 'lines'"
          :label="t('型号（选填）', '型號（選填）')"
          ><el-input v-model="model" maxlength="120" /></el-form-item
      ></template>
      <el-form-item
        required
        v-if="mode === 'reserve'"
        :label="t('库位 / 可用量', '庫位 / 可用量')"
        ><el-select v-model="balanceId"
          ><el-option
            v-for="b in available"
            :key="b.id"
            :value="b.id"
            :label="b.warehouseCode + ' / ' + b.availableQty" /></el-select
      ></el-form-item>
      <template v-if="mode === 'stock'"
        ><el-input
          v-model="extra.category"
          :placeholder="t('分类', '分類')" /><el-input
          v-model="extra.model"
          :placeholder="t('型号', '型號')" /><el-input
          v-model="extra.brand"
          :placeholder="t('品牌')" /><el-input
          v-model="extra.unit"
          :placeholder="t('单位', '單位')" />{{ t("安全库存", "安全庫存") }}
        <el-input-number :min="0" v-model="extra.safetyQty" />{{
          t("参考成本", "參考成本")
        }}
        <el-input-number :min="0" v-model="extra.referenceCost" /><el-select
          v-model="extra.method"
          @change="qty = 0"
          ><el-option
            v-for="(n, k) in { COUNT: '实盘', GAIN: '盘盈', LOSS: '盘亏' }"
            :value="k"
            :label="n" /></el-select
        ><el-input
          required
          v-model="extra.reason"
          :placeholder="t('调整原因', '調整原因')"
      /></template>
      <template v-if="mode === 'receipts'"
        ><el-input
          :placeholder="t('GRN 入库单号', 'GRN 入庫單號')"
          v-model="grn"
        /><el-button @click="qty = maximum">{{
          t("一键填满尚欠数", "一鍵填滿尚欠數")
        }}</el-button></template
      >
      <template v-if="mode === 'pos'"
        >{{ t("预计到货日", "預計到貨日") }}
        <el-input type="date" v-model="expectedDate" />
        <p v-for="i in items">
          {{ material(i.mrLineId) }} · HK$ {{ i.unitPrice }} ×
          {{ i.orderedQty }}
        </p>
        合计 HK$
        {{
          items.reduce((n, i) => n + i.orderedQty * i.unitPrice, 0).toFixed(2)
        }}
        <el-form-item required :label="t('供应商', '供應商')"
          ><el-select v-model="supplier" filterable allow-create
            ><el-option
              v-for="n in new Set(prices.map((p) => p.name))"
              :value="n" /></el-select
        ></el-form-item>
        <el-form-item
          class="optional"
          :label="t('客户 PO 参考号（选填）', '客戶 PO 參考號（選填）')"
          ><el-input v-model="clientRef" maxlength="128"
        /></el-form-item>
        <p>
          {{
            t(
              "先预留旧货，再填写本次采购量。留空跳过该行。",
              "先預留舊貨，再填寫本次採購量。留空跳過該行。",
            )
          }}
        </p>
        <el-form-item
          v-for="l in pending"
          :key="l.id"
          :label="
            phase(l.stageId) +
            ' · ' +
            material(l.id) +
            ' · ' +
            t('缺口 ', '缺口 ') +
            gap(l)
          "
          ><el-input-number
            v-model="orderQty[l.id]"
            :min="0"
            :max="gap(l)"
            :precision="3"
        /></el-form-item>
      </template>
      <el-form-item
        required
        v-else
        :label="
          mode === 'stock'
            ? t('调整后现有量', '調整後現有量')
            : t('本次数量', '本次數量')
        "
        ><el-input-number
          v-model="qty"
          :min="mode === 'stock' ? 0 : 0.001"
          :max="maximum"
          :precision="3"
      /></el-form-item>
      <el-button
        native-type="submit"
        type="primary"
        :loading="busy"
        :disabled="mode === 'pos' && !items.length"
        >{{ t("确认保存", "確認儲存") }}</el-button
      >
    </el-form>
  </el-dialog>
</template>
<style scoped>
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
}
</style>
