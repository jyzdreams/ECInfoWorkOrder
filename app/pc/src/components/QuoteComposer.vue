<script setup lang="ts">
import { computed, ref, onMounted } from "vue";
import {
  ElCard,
  ElSelect,
  ElOption,
  ElButton,
  ElInput,
  ElDatePicker,
  ElInputNumber,
  ElSwitch,
  ElTable,
  ElTableColumn,
  ElAutocomplete,
  ElMessage,
  ElTag,
} from "element-plus";
import { api } from "../../../shared/api";
import { today } from "../../../shared/field";
import { t } from "../language";
import { detail, save } from "../api/quotation";
import type { Quote, Item } from "../types/quotation";
const props = withDefaults(defineProps<{
  contractId?: number;
  region?: string;
  references: Quote[];
  showActions?: boolean;
}>(), { showActions: true });
const emit = defineEmits<{
  created: [id: number];
  busy: [value: boolean];
}>();
const draft = ref({
  title: "",
  category: "P",
  validUntil: "",
  paymentTerms: "",
  warrantyPeriod: "",
  remark: "",
});
const invite = ref(false),
  emsd = ref(""),
  reply = ref(""),
  date = ref(today()),
  start = ref(""),
  end = ref(""),
  cycle = ref(1),
  split = ref(false),
  min = ref(1),
  max = ref(2),
  unit = ref("week"),
  busy = ref(false),
  person = ref(""),
  reference = ref<number>();
const payments = ref<{ nameCn: string; nameHk: string; itemCode: string }[]>(
  [],
);
onMounted(async () => {
  person.value = (
    await api<{ displayName: string }>("auth/profile")
  ).displayName;
  payments.value = (
    await api<{ PAYMENT: typeof payments.value }>("dicts/active")
  ).PAYMENT;
});
function blank(): Item {
  return {
    itemName: "",
    itemType: "MATERIAL",
    unit: "pcs",
    model: "",
    qty: 1,
    unitPrice: 0,
    discount: 0,
    discountPercent: 0,
    location: "",
    lineNote: "",
  };
}
const lines = ref([blank()]);
function cents(x: Item) {
  const gross = Math.round(
    (Math.round(x.qty * 1000) * Math.round(x.unitPrice * 100)) / 1000,
  );
  return (
    gross -
    (x.discountPercent == null
      ? Math.round(x.discount * 100)
      : Math.round((gross * Math.round(x.discountPercent * 100)) / 10000))
  );
}
const total = computed(() => lines.value.reduce((n, x) => n + cents(x), 0));
const maintenance = computed(() => draft.value.category !== "P");
const periods = computed(() => {
  if (
    !maintenance.value ||
    !start.value ||
    !end.value ||
    end.value < start.value
  )
    return [];
  const dates: string[] = [];
  const first = new Date(start.value);
  for (let i = 0; i < 600; i++) {
    const d = new Date(first);
    d.setUTCMonth(first.getUTCMonth() + cycle.value * i, 1);
    const last = new Date(d);
    last.setUTCMonth(last.getUTCMonth() + 1, 0);
    d.setUTCDate(Math.min(first.getUTCDate(), last.getUTCDate()));
    const iso = d.toISOString().slice(0, 10);
    if (iso > end.value) break;
    dates.push(iso);
  }
  return dates.map((date, i) => ({
    date,
    amount: (
      (Math.floor(total.value / dates.length) +
        (i < total.value % dates.length ? 1 : 0)) /
      100
    ).toFixed(2),
  }));
});
type Stock = {
  itemName: string;
  skuCode: string;
  price?: number;
  available: number;
};
async function suggest(
  q: string,
  done: (v: (Stock & { value: string })[]) => void,
) {
  try {
    done(
      (await api<Stock[]>("quotations/stock?q=" + encodeURIComponent(q))).map(
        (x) => ({ ...x, value: x.itemName }),
      ),
    );
  } catch {
    done([]);
  }
}
function select(i: Item, x: Record<string, any>) {
  i.itemName = x.itemName;
  i.model = i.skuCode = x.skuCode;
  i.unitPrice = Number(x.price || 0);
  i.available = Number(x.available);
}
async function copy(id: number) {
  try {
    const v = (await detail(id)).versions.at(-1);
    if (v) lines.value = JSON.parse(v.itemsJson);
    else ElMessage.warning(t("暂无版本", "暫無版本", "No revision"));
  } catch {
    ElMessage.error(t("读取失败", "讀取失敗", "Read failed"));
  }
}
let fingerprint = "",
  key = "";
async function create(generateTender: boolean) {
  if (busy.value) return;
  if (
    !props.contractId ||
    !draft.value.title.trim() ||
    !date.value ||
    !min.value ||
    max.value < min.value ||
    (generateTender && !reply.value) ||
    (maintenance.value && !periods.value.length) ||
    lines.value.some(
      (i) =>
        !i.location?.trim() ||
        !i.itemName?.trim() ||
        !(i.qty > 0) ||
        i.unitPrice == null,
    )
  )
    return ElMessage.warning(
      t("请检查必填项", "請檢查必填項", "Check required fields"),
    );
  const body = {
    quote: {
      ...draft.value,
      contractId: props.contractId,
      leadTime: [min.value + "–" + max.value, unit.value].join(" "),
      ...(maintenance.value
        ? {
            contractStart: start.value,
            contractEnd: end.value,
            serviceEveryMonths: cycle.value,
          }
        : {}),
    },
    version: { items: lines.value.map(({ available, ...i }) => i) },
    quoteDate: date.value,
    replyDue: reply.value || undefined,
    inviteTender: invite.value,
    generateTender,
    emsdRef: emsd.value,
    splitBilling: split.value,
  };
  const json = JSON.stringify(body);
  if (json !== fingerprint) {
    key = crypto.randomUUID();
    fingerprint = json;
  }
  busy.value = true;
  emit("busy", true);
  try {
    const row = await save("/complete", body, key);
    emit("created", row.id);
  } catch {
    ElMessage.error(
      t(
        "报价保存失败，请核对资料",
        "報價儲存失敗，請核對資料",
        "Check quote details and retry",
      ),
    );
  } finally {
    busy.value = false;
    emit("busy", false);
  }
}
defineExpose({ create });
</script>
<template>
  <div class="composer">
    <div class="composer-scroll">
    <el-card
      shadow="never"
      :header="t('1. 关联信息', '1. 關聯資訊', '1. Links')"
      ><slot />
      <div class="fields">
        <label>{{ t("区域", "區域") }} · {{ region || "—" }}</label
        ><label>{{ t("邀请标书", "邀請標書", "Invite tender") }} <el-switch v-model="invite" /></label
        ><label v-if="invite"
          >Project Job No · {{ t("自动生成", "自動生成", "Automatic") }}</label
        ><el-input
          v-if="invite"
          v-model="emsd"
          maxlength="100"
          :placeholder="t('EMSD 参考号', 'EMSD 參考號', 'EMSD reference')"
        /><el-select
          filterable
          v-model="reference"
          @change="copy"
          :placeholder="
            t('复制参考报价', '複製參考報價', 'Copy reference quote')
          "
          ><el-option
            v-for="x in references"
            :value="x.id"
            :label="x.quoteNo + ' · ' + x.customerName"
        /></el-select></div
    ></el-card>
    <el-card
      shadow="never"
      :header="t('2. 基本信息', '2. 基本資訊', '2. Quote details')"
      ><div class="fields">
        <label
          >{{ t("标题", "標題") }} <span class="required-mark">*</span><el-input
            required
            maxlength="200"
            v-model="draft.title" /></label
        ><label
          >{{ t("类别", "類別")
          }}<el-select v-model="draft.category"
            ><el-option
              v-for="x in ['M', 'P', 'MP']"
              :value="x"
              :label="x === 'MP' ? 'M+P' : x" /></el-select
        ></label>
        <label
          >{{ t("负责人", "負責人")
          }}<el-input readonly :model-value="person" /></label
        ><label
          >{{ t("报价日期", "報價日期", "Quote date") }} <span class="required-mark">*</span><el-date-picker
            required
            value-format="YYYY-MM-DD"
            v-model="date" /></label
        ><label
          >{{ t("回复截止日", "回覆截止日", "Reply by")
          }}<el-date-picker value-format="YYYY-MM-DD" v-model="reply" /></label
        ><label
          >{{ t("有效期至", "有效期至", "Valid until")
          }}<el-date-picker
            value-format="YYYY-MM-DD"
            v-model="draft.validUntil"
        /></label>
        <label
          >{{ t("货期", "貨期", "Lead time")
          }}<span class="lead"
            ><el-input-number
              :controls="false"
              :min="1"
              :precision="0"
              v-model="min" />–<el-input-number
              :controls="false"
              :min="min"
              :precision="0"
              v-model="max" /><el-select v-model="unit"
              ><el-option
                v-for="(label, k) in {
                  day: t('天', '天', 'Days'),
                  week: t('周', '週', 'Weeks'),
                  month: t('月', '月', 'Months'),
                }"
                :value="k"
                :label="label" /></el-select></span
        ></label>
        <label
          >{{ t("付款方式")
          }}<el-select v-model="draft.paymentTerms"
            ><el-option
              v-for="x in payments"
              :value="x.nameHk"
              :label="t(x.nameCn, x.nameHk, x.itemCode)" /></el-select></label
        ><label
          >{{ t("保固期", "保固期", "Warranty")
          }}<el-select v-model="draft.warrantyPeriod"
            ><el-option
              v-for="x in [0, 3, 6, 12, 24, 36]"
              :value="x + ' months'"
              :label="x + t('个月', '個月', ' months')" /></el-select></label
        ><el-input
          class="quote-note-field"
          maxlength="1000"
          :placeholder="t('备注', '備註')"
          v-model="draft.remark"
        /></div
    ></el-card>
    <el-card
      shadow="never"
      :header="t('3. 物料明细', '3. 物料明細', '3. Line items')"
    >
      <el-table :data="lines" class="line-grid"
        ><el-table-column
          min-width="190"
          :label="t('货品 / SKU', '貨品 / SKU', 'Item / SKU')"
          ><template #default="{ row }"
            ><div class="line-item-cell"><el-autocomplete
                v-model="row.itemName"
                :fetch-suggestions="suggest"
                @input="
                  row.skuCode = row.available = undefined;
                  row.model = '';
                "
                @select="(x) => select(row as Item, x)"
              ><template #default="{ item }"
                >{{ item.skuCode }} · {{ item.value }}</template
              ></el-autocomplete
              ><small v-if="row.skuCode" class="line-sku">{{ row.skuCode }}</small>
              <el-select v-model="row.itemType" style="width: 100%">
                <el-option
                  value="MATERIAL"
                  :label="t('材料', '材料', 'Material')" /><el-option
                  value="SERVICE"
                  :label="t('服务', '服務', 'Service')" />
              </el-select></div></template
        ></el-table-column>
        <el-table-column
          min-width="120"
          ><template #header
            >{{ t("具体位置", "具體位置", "Location") }}
            <span class="required-mark">*</span></template
          ><template #default="{ row }"
            ><el-input
              required
              v-model="row.location"
              maxlength="200" /></template></el-table-column
        ><el-table-column :label="t('单位', '單位', 'Unit')" min-width="76"
          ><template #default="{ row }"
            ><el-select v-model="row.unit"
              ><el-option
                v-for="u in ['pcs', 'set', 'm', 'lot', 'hr']"
                :value="u" /></el-select></template
        ></el-table-column>
        <el-table-column
          v-for="(name, k) in {
            qty: t('数量', '數量'),
            unitPrice: t('单价', '單價', 'Unit price'),
            discountPercent: t('折扣 %', '折扣 %', 'Discount %'),
          }"
          :label="name"
          min-width="84"
          ><template #default="{ row }"
            ><el-input-number
              v-model="row[k]"
              :controls="false"
              :min="k === 'qty' ? 0.001 : 0"
              :max="k === 'discountPercent' ? 100 : undefined"
              :precision="k === 'qty' ? 3 : 2" /></template
        ></el-table-column>
        <el-table-column
          :label="t('库存判定', '庫存判定', 'Stock')"
          min-width="90"
          ><template #default="{ row }"
            ><el-tag
              v-if="row.itemType === 'MATERIAL'"
              :type="
                row.available == null
                  ? 'info'
                  : row.qty > row.available
                    ? 'warning'
                    : 'success'
              "
              >{{
                row.available == null
                  ? t("未知", "未知", "Unknown")
                  : row.qty > row.available
                    ? t("不足", "不足", "Low")
                    : t("充足", "充足", "In stock")
              }}</el-tag
            ></template
          ></el-table-column
        >
        <el-table-column :label="t('备注', '備註')" min-width="110"
          ><template #default="{ row }"
            ><el-input v-model="row.lineNote" maxlength="500" /></template
        ></el-table-column>
        <el-table-column label="HKD" min-width="110"
          ><template #default="{ row }"
            ><span class="line-amount">{{ (cents(row as Item) / 100).toFixed(2) }}</span></template
          ></el-table-column
        ><el-table-column :label="t('删除', '刪除', 'Remove')" width="62" align="center"
          ><template #default="{ $index }"><el-button
              class="line-remove"
              link
              :disabled="lines.length === 1"
              :aria-label="t('删除明细', '刪除明細', 'Remove line')"
              @click="lines.splice($index, 1)"
              >×</el-button
            ></template></el-table-column
        ></el-table
      >
      <el-button @click="lines.push(blank())"
        >+ {{ t("新增明细", "新增明細", "Add line") }}</el-button
      >　<strong>HKD {{ (total / 100).toFixed(2) }}</strong></el-card
    >
    <el-card
      shadow="never"
      :header="t('4. 保养与分拆', '4. 保養與分拆', '4. Service & billing')"
      ><div class="fields">
        <template v-if="maintenance"
          ><label
            >{{ t("保养频次", "保養頻次", "Frequency")
            }}<el-select v-model="cycle"
              ><el-option
                v-for="(name, k) in {
                  1: t('每月', '每月', 'Monthly'),
                  3: t('每季', '每季', 'Quarterly'),
                  6: t('每半年', '每半年', 'Half-yearly'),
                  12: t('每年', '每年', 'Yearly'),
                }"
                :value="Number(k)"
                :label="name" /></el-select></label
          ><label
            >{{ t("合约开始", "合約開始")
            }}<el-date-picker
              value-format="YYYY-MM-DD"
              v-model="start" /></label
          ><label
            >{{ t("合约结束", "合約結束")
            }}<el-date-picker
              value-format="YYYY-MM-DD"
              v-model="end" /></label></template
        ><label
          >{{ t("分拆到会计部", "分拆到會計部", "Split for accounting") }}
          <el-switch v-model="split"
        /></label>
      </div>
      <el-table v-if="maintenance" :data="periods"
        ><el-table-column
          prop="date"
          :label="
            t('每期待开票预览', '每期待開票預覽', 'Proposed billing dates')
          " /><el-table-column prop="amount" label="HKD" /></el-table
    ></el-card>
    </div>
    <div v-if="showActions" class="actions">
      <el-button :loading="busy" @click="create(true)">{{
        t("新建报价并生成标书", "新建報價並生成標書", "Create quote and tender")
      }}</el-button><el-button
        type="primary"
        :loading="busy"
        @click="create(false)"
        >{{ t("新建报价", "新建報價", "Create quote") }}</el-button
      >
    </div>
  </div>
</template>
<style scoped>
.composer {
  display: block;
  width: 100%;
}
.composer-scroll {
  display: flex;
  flex-direction: column;
  gap: 12px;
  overflow: visible;
  padding: 2px 4px 10px 2px;
}
.composer-scroll > * {
  flex: 0 0 auto;
}
.fields {
  margin-top: 12px;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(185px, 1fr));
  gap: 12px;
  align-items: end;
}
.fields label {
  line-height: 1.9;
}
.fields .quote-note-field {
  grid-column: 1 / -1;
}
.lead,
.actions {
  display: flex;
  align-items: center;
  gap: 6px;
}
.lead > * {
  min-width: 0;
}
.actions {
  justify-content: flex-end;
  flex: none;
  padding-top: 12px;
  border-top: 1px solid var(--ec-border);
  background: var(--ec-surface);
}
.line-grid :deep(.el-input-number) {
  width: 100%;
}
.line-item-cell {
  display: grid;
  gap: 6px;
  min-width: 0;
}
.line-sku {
  color: var(--ec-muted);
  font-size: 11px;
  line-height: 1.2;
}
.line-amount {
  display: block;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
  text-align: right;
}
.line-remove {
  min-width: 30px;
  min-height: 30px;
  padding: 0;
  font-size: 20px;
}
.required-mark {
  color: #ef4444;
  font-weight: 700;
}
.line-grid {
  margin-bottom: 12px;
}
</style>
