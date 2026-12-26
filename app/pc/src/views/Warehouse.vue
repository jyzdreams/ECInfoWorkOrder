<script setup lang="ts">
import { ref, computed, onMounted } from "vue";
import {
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
import type { Balance, Mr, Demand, Detail, PoLine } from "../types/warehouse";
const props = defineProps<{ write: boolean }>();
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
  mr.value = detail;
  stock.value = items;
}
onMounted(() =>
  run(async () => {
    stock.value = await loadStock();
    await list();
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
    .map((l) => ({ mrLineId: l.id, orderedQty: orderQty.value[l.id] })),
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
        supplierName: supplier.value,
        clientPoRef: clientRef.value,
        lines: items.value,
      },
      receipts: {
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
    ElMessage.success(t("已保存", "已儲存"));
    if (mr.value) {
      await open(mr.value.id);
      const row = mrs.value.find((m) => m.id === mr.value?.id);
      if (row) row.status = mr.value.status;
    } else stock.value = await loadStock();
  });
}
</script>
<template>
  <section>
    <el-tabs>
      <el-tab-pane :label="t('库存台账（旧货管理）', '庫存台帳（舊貨管理）')">
        <el-button v-if="write" type="primary" @click="start('stock')">{{
          titles.stock
        }}</el-button>
        <el-table :data="stock">
          <el-table-column
            prop="warehouseCode"
            :label="t('库位', '庫位')"
          /><el-table-column prop="skuCode" label="SKU" /><el-table-column
            prop="itemName"
            :label="t('物料名称', '物料名稱')"
          />
          <el-table-column
            prop="onHandQty"
            :label="t('现有量', '現有量')"
          /><el-table-column
            prop="reservedQty"
            :label="t('已预留', '已預留')"
          /><el-table-column prop="availableQty" label="可用量" />
          <el-table-column v-if="write"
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
      </el-tab-pane>
      <el-tab-pane
        :label="t('材料需求 MR 核库 / 采购收货', '材料需求 MR 核庫 / 採購收貨')"
      >
        <template v-if="!mr">
          <el-form class="search" @submit.prevent="run(() => list())"
            ><el-input
              v-model="q"
              clearable
              :placeholder="t('搜索 MR 单号', '搜尋 MR 單號')"
            /><el-button native-type="submit" :loading="busy">{{
              t("查询", "查詢")
            }}</el-button></el-form
          >
          <el-table :data="mrs"
            ><el-table-column
              prop="mrNo"
              :label="t('需求单号', '需求單號')"
            /><el-table-column :label="t('状态', '狀態')"
              ><template #default="{ row }">{{
                state(row.status)
              }}</template></el-table-column
            ><el-table-column
              ><template #default="{ row }"
                ><el-button
                  link
                  type="primary"
                  :disabled="busy"
                  @click="run(() => open(row.id))"
                  >{{ t("查看详情", "查看詳情") }}</el-button
                ></template
              ></el-table-column
            ></el-table
          >
          <el-button
            v-if="more"
            :loading="busy"
            @click="run(() => list(true))"
            >{{ t("加载更多", "載入更多") }}</el-button
          >
        </template>
        <template v-else>
          <article>
            <el-button :disabled="busy" @click="mr = undefined">{{
              t("返回列表", "返回清單")
            }}</el-button><strong>{{ mr.mrNo }}</strong
            ><el-tag>{{ state(mr.status) }}</el-tag>
            <template v-if="canEdit"
              ><el-button :disabled="busy" @click="start('lines')">{{
                titles.lines
              }}</el-button
              ><el-button
                type="primary"
                :disabled="busy || !pending.length"
                @click="start('pos')"
                >{{ titles.pos }}</el-button
              ></template
            >
          </article>
          <p>
            {{ t("阶段", "階段") }} ·
            {{ mr.stages.map((s) => s.name).join(" / ") }}
          </p>
          <el-table :data="mr.mrLines">
            <el-table-column :label="t('阶段', '階段')"
              ><template #default="{ row }">{{
                phase(row.stageId)
              }}</template></el-table-column
            >
            <el-table-column prop="skuCode" label="SKU" /><el-table-column
              prop="itemName"
              label="物料"
            /><el-table-column
              prop="model"
              :label="t('型号', '型號')"
            /><el-table-column prop="requiredQty" label="需求量" />
            <el-table-column :label="t('已预留', '已預留')"
              ><template #default="{ row }">{{
                reserved(row.id)
              }}</template></el-table-column
            >
            <el-table-column :label="t('已订购', '已訂購')"
              ><template #default="{ row }">{{
                ordered(row.id)
              }}</template></el-table-column
            >
            <el-table-column label="缺口"
              ><template #default="{ row }">{{
                gap(row as Demand)
              }}</template></el-table-column
            >
            <el-table-column v-if="canEdit"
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
          </el-table>
          <section v-for="p in mr.pos" :key="p.id">
            <article>
              <strong>{{ p.poNo }}</strong>{{ p.supplierName }}
              {{ p.clientPoRef }}
              <el-tag
                :type="
                  p.status === 'COMPLETED'
                    ? 'success'
                    : p.status === 'PARTIAL_LOCKED'
                      ? 'danger'
                      : 'warning'
                "
                >{{
                  p.status === "COMPLETED"
                    ? t("已到齐（待放行）", "已到齊（待放行）")
                    : p.status === "PARTIAL_LOCKED"
                      ? t("部分到货（锁定 ", "部分到貨（鎖定 ") +
                        p.progress +
                        "）"
                      : t("待到货", "待到貨")
                }}</el-tag
              >
            </article>
            <el-table :data="p.lines"
              ><el-table-column label="物料"
                ><template #default="{ row }">{{
                  material(row.mrLineId)
                }}</template></el-table-column
              ><el-table-column
                prop="orderedQty"
                :label="t('应到', '應到')"
              /><el-table-column
                prop="receivedQty"
                label="已到"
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
          </section>
        </template>
      </el-tab-pane>
    </el-tabs>
    <el-dialog
      :model-value="!!mode"
      :title="titles[mode]"
      width="520px"
      @close="mode = ''"
    >
      <el-form label-position="top" @submit.prevent="save">
        <el-form-item v-if="mode === 'stock'" :label="t('库位', '庫位')"
          ><el-input v-model="warehouse" required maxlength="80"
        /></el-form-item>
        <el-form-item v-if="mode === 'lines'" :label="t('阶段', '階段')"
          ><el-select v-model="stage"
            ><el-option
              v-for="s in mr?.stages"
              :key="s.id"
              :value="s.id"
              :label="s.name" /></el-select
        ></el-form-item>
        <template v-if="mode === 'stock' || mode === 'lines'">
          <el-form-item label="SKU"
            ><el-input v-model="sku" required maxlength="80"
          /></el-form-item>
          <el-form-item :label="t('物料名称', '物料名稱')"
            ><el-input v-model="name" required maxlength="200"
          /></el-form-item>
          <el-form-item v-if="mode === 'lines'" :label="t('型号', '型號')"
            ><el-input v-model="model" maxlength="120" /></el-form-item
        ></template>
        <el-form-item
          v-if="mode === 'reserve'"
          :label="t('库位 / 可用量', '庫位 / 可用量')"
          ><el-select v-model="balanceId"
            ><el-option
              v-for="b in available"
              :key="b.id"
              :value="b.id"
              :label="b.warehouseCode + ' / ' + b.availableQty" /></el-select
        ></el-form-item>
        <template v-if="mode === 'pos'">
          <el-form-item :label="t('供应商', '供應商')"
            ><el-input v-model="supplier" required maxlength="200"
          /></el-form-item>
          <el-form-item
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
  </section>
</template>
<style scoped>
section section {
  margin-top: 20px;
}
article {
  flex-wrap: wrap;
  margin-bottom: 12px;
}
</style>
