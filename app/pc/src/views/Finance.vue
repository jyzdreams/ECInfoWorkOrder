<script setup lang="ts">
import EntityLink from "../components/EntityLink.vue";
import { route, openEntity, syncDrawer, type Related } from "../navigation";
import { computed, onMounted, ref } from "vue";
import {
  ElButton,
  ElTable,
  ElTableColumn,
  ElDrawer,
  ElDialog,
  ElInput,
  ElSelect,
  ElOption,
  ElCheckbox,
  ElDatePicker,
  ElTabs,
  ElTabPane,
  ElMessage,
} from "element-plus";
import { api } from "../../../shared/api";
import { t } from "../language";
import {
  money,
  cents,
  valid,
  type Entry,
  type Ledger,
  type Target,
  type Docs,
  type Option,
} from "../types/finance";
import Metrics from "../components/Metrics.vue";
import CompletionDetails from "../components/CompletionDetails.vue";
import StatusTag from "../../../shared/StatusTag.vue";
const props = defineProps<{ write: boolean }>();
const reversal = ref<Ledger["reversals"][number]>();
const showReversal = ref(false);
const ledger = ref<Ledger>(),
  busy = ref(false),
  loading = ref(false),
  query = ref(""),
  tab = ref("INVOICE"),
  dueOnly = ref(false),
  open = ref(false),
  mode = ref<"issue" | "receive" | "detail">("detail"),
  focus = ref<Entry>(),
  type = ref<Target>("INVOICE"),
  red = ref(false);
const cards = computed(() => [
  {
    code: "INVOICE",
    title: t("总开票净额", "總開票淨額"),
    count: ledger.value ? money(ledger.value.invoiced) : "—",
  },
  {
    code: "PAYMENT",
    title: t("已收净额", "已收淨額"),
    count: ledger.value ? money(ledger.value.received) : "—",
  },
  {
    code: "DUE",
    title: t("应收余额", "應收餘額"),
    count: ledger.value ? money(ledger.value.outstanding) : "—",
  },
  {
    code: "RED",
    title: t("已红冲笔数", "已紅沖筆數"),
    count: ledger.value?.reversals.length ?? "—",
  },
]);
function select(code: string) {
  dueOnly.value = code === "DUE";
  tab.value = dueOnly.value ? "INVOICE" : code;
  query.value = "";
}
const names = computed<Record<string, string>>(() => ({
  INVOICE: t("发票", "發票"),
  PAYMENT: "收款",
  ALLOCATION: t("分摊", "分攤"),
  UNPAID: "未收",
  PARTIAL: "部分收款",
  PAID: t("已结清", "已結清"),
  REVERSED: t("已红冲", "已紅沖"),
  BANK: t("银行转账", "銀行轉賬"),
  FIELD: t("现场收款", "現場收款"),
  CASH: t("现金", "現金"),
  CHEQUE: "支票",
  PENDING: "待交款",
  RECEIVED: t("已交款", "已交款"),
}));
const exempt = computed(() =>
  t("已现场收款 · 免二次收款", "已現場收款 · 免二次收款"),
);
const has = (s: string) =>
  s.toLowerCase().includes(query.value.trim().toLowerCase());
const outstanding = computed(
  () =>
    ledger.value?.invoices.filter((i) => cents(i.totals.balance) > 0n) || [],
);
const list = computed(
  () =>
    (tab.value === "PAYMENT"
      ? ledger.value?.payments
      : dueOnly.value
        ? outstanding.value
        : ledger.value?.invoices
    )?.filter((i) =>
      has(
        [
          i.original.invoiceNo,
          i.original.channel,
          i.original.referenceNo,
          i.original.orderId,
          i.original.contractId,
        ].join(" "),
      ),
    ) || [],
);
function numberOf(kind: string, id: number): string {
  const all =
    kind === "INVOICE"
      ? ledger.value?.invoices
      : kind === "PAYMENT"
        ? ledger.value?.payments
        : ledger.value?.allocations;
  const o = all?.find((x) => x.original.id === id)?.original;
  return (
    o?.invoiceNo ||
    (o?.referenceNo ? o.channel + " · " + o.referenceNo : "#" + id)
  );
}
const reversals = computed(
  () =>
    ledger.value?.reversals.filter((r) =>
      has(numberOf(r.targetType, r.targetId) + " " + r.reason),
    ) || [],
);
const links = computed(
  () =>
    ledger.value?.allocations.filter((a) =>
      type.value === "INVOICE"
        ? a.original.invoiceId === focus.value?.original.id
        : a.original.paymentId === focus.value?.original.id,
    ) || [],
);
const contracts = ref<Option[]>([]),
  orders = ref<Option[]>([]),
  quotes = ref<Option[]>([]),
  docs = ref<Docs>();
function fail(e: unknown) {
  const code = (e as { code?: string }).code || "NETWORK";
  const msg: Record<string, string> = {
    ALLOC_DUP: t("该流水已分摊到此票", "該流水已分攤到此票"),
    ALLOC_LIMIT: t("超过可分摊余额", "超過可分攤餘額"),
    REVERSAL_LIMIT: t(
      "超过可冲金额，请先冲回相关分摊",
      "超過可沖金額，請先沖回相關分攤",
    ),
    INVOICE_DUP: t("发票号已存在", "發票號已存在"),
    PAYMENT_DUP: t("渠道与流水号重复", "渠道與流水號重複"),
    WAIVER_REQUIRED: t("请填写特批原因", "請填寫特批原因"),
  };
  ElMessage.error(
    msg[code] || t("请刷新后重试", "請重新整理後重試") + " · " + code,
  );
}
async function load() {
  loading.value = true;
  try {
    ledger.value = await api<Ledger>("finance/ledger");
  } catch (e) {
    ledger.value = undefined;
    fail(e);
  } finally {
    loading.value = false;
  }
}
onMounted(async () => {
  await load();
  const { tab: t, id } = route();
  if (t === "payments") tab.value = "PAYMENT";
  const item = (
    t === "payments" ? ledger.value?.payments : ledger.value?.invoices
  )?.find((x) => x.original.id === id);
  if (item) inspect(item);
});
syncDrawer(
  "finance",
  open,
  () => focus.value?.original.id,
  () => (tab.value === "PAYMENT" ? "payments" : "invoices"),
);
function blank() {
  return {
    invoiceNo: "",
    contractId: undefined as number | undefined,
    orderId: undefined as number | undefined,
    quotationId: undefined as number | undefined,
    dueDate: "",
    amount: "",
    missingDocs: false,
    missingDescription: "",
    waiverReason: "",
  };
}
function receipt() {
  return {
    channel: "",
    referenceNo: "",
    amount: "",
    sourceType: "BANK",
    receivedAt: "",
    handoverStatus: "RECEIVED",
    remark: "",
  };
}
const bill = ref(blank()),
  pay = ref(receipt()),
  amounts = ref<Record<number, string>>({}),
  reason = ref(""),
  amount = ref(""),
  target = ref<Entry>(),
  kind = ref<Target>("INVOICE");
let revision = 0;
async function check(contractId?: number, orderId?: number) {
  const seq = ++revision;
  docs.value = undefined;
  if (!contractId) return;
  try {
    const data = await api<Docs>(
      "finance/documents?contractId=" +
        contractId +
        (orderId ? "&orderId=" + orderId : ""),
    );
    if (seq === revision) docs.value = data;
  } catch (e) {
    fail(e);
  }
}
async function change() {
  const f = bill.value;
  f.orderId = f.quotationId = undefined;
  orders.value = [];
  quotes.value = [];
  const id = f.contractId;
  check(id);
  try {
    const pair = await Promise.all([
      api<Option[]>("finance/orders?contractId=" + id),
      api<Option[]>("finance/quotes?contractId=" + id),
    ]);
    if (f === bill.value && id === f.contractId)
      [orders.value, quotes.value] = pair;
  } catch (e) {
    fail(e);
  }
}
let last = "",
  key = "";
async function start() {
  last = "";
  focus.value = undefined;
  bill.value = blank();
  pay.value = receipt();
  docs.value = undefined;
  revision++;
  mode.value = tab.value === "INVOICE" ? "issue" : "receive";
  open.value = true;
  if (mode.value === "issue")
    try {
      contracts.value = await api<Option[]>("finance/contracts");
    } catch (e) {
      fail(e);
    }
}
function inspect(row: Entry) {
  bill.value = blank();
  last = "";
  mode.value = "detail";
  type.value = tab.value === "PAYMENT" ? "PAYMENT" : "INVOICE";
  focus.value = row;
  if (row.original.contractId)
    api<Option[]>("finance/contracts")
      .then((x) => (contracts.value = x))
      .catch(fail);
  open.value = true;
  amounts.value = {};
  check(row.original.contractId, row.original.orderId);
}
const available = computed(() =>
  outstanding.value.filter(
    (i) => !links.value.some((a) => a.original.invoiceId === i.original.id),
  ),
);
const lines = computed(() =>
  Object.entries(amounts.value)
    .filter(([, v]) => v)
    .map(([id, amount]) => ({ invoiceId: Number(id), amount })),
);
const ready = computed(() => {
  if (mode.value === "issue") {
    const f = bill.value;
    return (
      docs.value &&
      f.invoiceNo.trim() &&
      valid(f.amount) &&
      f.dueDate &&
      (!f.missingDocs || f.waiverReason.trim())
    );
  }
  if (mode.value === "receive") {
    const f = pay.value;
    return (
      f.channel.trim() &&
      f.referenceNo.trim() &&
      valid(f.amount) &&
      f.receivedAt
    );
  }
  return (
    lines.value.length &&
    lines.value.every(
      (l) =>
        valid(l.amount) &&
        cents(l.amount) <=
          cents(
            available.value.find((i) => i.original.id === l.invoiceId)?.totals
              .balance || "0",
          ),
    ) &&
    lines.value.reduce((s, l) => s + cents(l.amount), 0n) <=
      cents(focus.value!.totals.balance)
  );
});
const limit = computed(() => {
  const e = target.value;
  if (!e) return "0";
  return kind.value === "ALLOCATION" || e.original.fieldPaidExempt
    ? e.totals.net
    : e.totals.balance;
});
function reverse(k: Target, row: Entry) {
  kind.value = k;
  target.value = row;
  reason.value = amount.value = "";
  red.value = true;
}
async function save(path: string, body: unknown) {
  if (!props.write || busy.value) return;
  const token = path + JSON.stringify(body);
  if (last !== token) {
    last = token;
    key = crypto.randomUUID();
  }
  busy.value = true;
  try {
    await api(path, "POST", body, key);
    red.value = open.value = false;
    ElMessage.success(t("已入账", "已入賬"));
    await load();
  } catch (e) {
    fail(e);
  } finally {
    busy.value = false;
  }
}
function submit() {
  if (mode.value === "issue") return save("invoices", bill.value);
  if (mode.value === "receive") return save("payments", pay.value);
  return save("finance/allocations", {
    paymentId: focus.value!.original.id,
    allocations: lines.value,
  });
}
const title = computed(() =>
  mode.value === "issue"
    ? t("核对资料与开票", "核對資料與開票")
    : mode.value === "receive"
      ? t("登记收款", "登記收款")
      : names.value[type.value] +
        " · " +
        numberOf(type.value, focus.value?.original.id || 0),
);
const time = (s?: string) => s?.slice(0, 16).replace("T", " ");
const splitState = computed<Record<string, string>>(() => ({
  UNPAID: t("未分摊", "未分攤"),
  PARTIAL: t("部分分摊", "部分分攤"),
  PAID: t("已分摊", "已分攤"),
}));
</script>
<template>
  <div class="finance">
    <p v-if="!write" class="note">
      {{
        t(
          "管理员只读 · 可查阅账目与红冲记录",
          "管理員唯讀 · 可查閱賬目與紅沖記錄",
        )
      }}
    </p>
    <Metrics
      :items="cards"
      :model-value="dueOnly ? 'DUE' : tab"
      @update:model-value="select"
    />
    <section class="work-list">
      <el-tabs :model-value="tab" @update:model-value="select(String($event))"
        ><el-tab-pane
          name="INVOICE"
          :label="t('发票台账', '發票台賬')" /><el-tab-pane
          name="PAYMENT"
          :label="t('收款与分摊', '收款與分攤')" /><el-tab-pane
          name="RED"
          :label="t('红冲记录', '紅沖記錄')"
      /></el-tabs>
      <div class="work-tools">
        <el-input
          v-model="query"
          style="width: 260px"
          clearable
          :placeholder="t('搜索单号、流水号或原因', '搜尋單號、流水號或原因')"
        />
        <el-button v-if="dueOnly" @click="select('INVOICE')">{{
          t("仅未结清 ×", "僅未結清 ×")
        }}</el-button>
        <el-button :loading="loading" @click="load">{{
          t("刷新", "重新整理")
        }}</el-button>
        <small>HK$</small>
        <el-button
          v-if="write && tab !== 'RED'"
          type="primary"
          style="margin-left: auto"
          @click="start"
          >{{
            tab === "INVOICE"
              ? t("＋ 开具发票", "＋ 開具發票")
              : t("＋ 登记收款", "＋ 登記收款")
          }}</el-button
        >
      </div>
      <el-table
        v-if="tab !== 'RED'"
        :data="list"
        @row-click="inspect"
        :key="tab"
      >
        <el-table-column
          :label="
            tab === 'INVOICE'
              ? t('发票号', '發票號')
              : t('渠道 / 流水号', '渠道 / 流水號')
          "
          min-width="190"
          ><template #default="{ row }"
            ><b>{{ numberOf(tab, row.original.id) }}</b>
            <div>
              {{ row.original.customerName || "—" }} ·
              {{ row.original.operatorName }}
            </div>
            <div v-if="row.original.fieldPaidExempt" class="flag">
              {{ exempt }}
            </div>
            <div v-if="row.original.missingDocs">
              {{ t("欠件特批", "欠件特批") }}
            </div></template
          ></el-table-column
        >
        <el-table-column
          :label="
            tab === 'INVOICE'
              ? t('到期日', '到期日')
              : t('收款时间', '收款時間')
          "
          min-width="150"
          ><template #default="{ row }">{{
            row.original.dueDate || time(row.original.receivedAt)
          }}</template></el-table-column
        >
        <el-table-column
          :label="t('原额', '原額')"
          align="right"
          min-width="115"
          ><template #default="{ row }">{{
            money(row.original.amount)
          }}</template></el-table-column
        >
        <el-table-column
          :label="t('净额', '淨額')"
          align="right"
          min-width="115"
          ><template #default="{ row }">{{
            money(row.totals.net)
          }}</template></el-table-column
        >
        <el-table-column
          :label="t('净分摊', '淨分攤')"
          align="right"
          min-width="115"
          ><template #default="{ row }">{{
            money(row.totals.allocated)
          }}</template></el-table-column
        >
        <el-table-column
          :label="
            tab === 'INVOICE'
              ? t('应收余额', '應收餘額')
              : t('可分摊', '可分攤')
          "
          align="right"
          min-width="122"
          ><template #default="{ row }"
            ><b>{{ money(row.totals.balance) }}</b></template
          ></el-table-column
        >
        <el-table-column
          v-if="tab === 'PAYMENT'"
          :label="t('交款状态', '交款狀態')"
          width="112"
          ><template #default="{ row }"
            ><StatusTag :status="row.original.handoverStatus">{{
              names[row.original.handoverStatus] || row.original.handoverStatus
            }}</StatusTag></template
          ></el-table-column
        >
        <el-table-column
          :label="
            tab === 'PAYMENT' ? t('分摊状态', '分攤狀態') : t('状态', '狀態')
          "
          width="134"
          align="center"
          ><template #default="{ row }"
            ><StatusTag :status="row.totals.status">{{
              tab === "PAYMENT" && row.totals.status !== "REVERSED"
                ? splitState[row.totals.status]
                : names[row.totals.status]
            }}</StatusTag></template
          ></el-table-column
        >
        <el-table-column fixed="right" width="116" align="right" label="操作"
          ><template #default="{ row }"
            ><el-button
              link
              type="primary"
              @click.stop="inspect(row as Entry)"
              >{{ t("查看详情", "查看詳情") }}</el-button
            ></template
          ></el-table-column
        ></el-table
      >
      <el-table v-else :data="reversals">
        <el-table-column :label="t('红冲对象', '紅沖對象')" min-width="190"
          ><template #default="{ row }"
            >{{ names[row.targetType] }} ·
            <EntityLink
              v-if="row.targetType !== 'ALLOCATION'"
              module="finance"
              :id="row.targetId"
              :number="numberOf(row.targetType, row.targetId)"
              :tab="row.targetType === 'PAYMENT' ? 'payments' : 'invoices'"
            /><span v-else
              >{{ t("分摊记录", "分攤記錄") }} {{ row.targetId }}</span
            >
            <div>{{ row.customerName || "—" }}</div></template
          ></el-table-column
        >
        <el-table-column
          :label="t('红字金额', '紅字金額')"
          align="right"
          width="150"
          ><template #default="{ row }"
            ><b class="negative">−{{ money(row.amount) }}</b></template
          ></el-table-column
        >
        <el-table-column
          prop="reason"
          label="原因"
          min-width="200"
        /><el-table-column
          prop="operatorName"
          :label="t('经办人', '經辦人')"
          width="115"
        />
        <el-table-column :label="t('时间', '時間')" width="175"
          ><template #default="{ row }">{{
            time(row.createdAt)
          }}</template></el-table-column
        ><el-table-column width="116" fixed="right" align="right" label="操作"
          ><template #default="{ row }"
            ><el-button
              type="primary"
              link
              @click="
                reversal = row as Ledger['reversals'][number];
                showReversal = true;
              "
              >{{ t("查看详情", "查看詳情") }}</el-button
            ></template
          ></el-table-column
        ></el-table
      >
    </section>
    <el-drawer v-model="showReversal" :title="t('红冲详情', '紅沖詳情')">
      <template v-if="reversal"
        ><h3>{{ reversal.customerName }} · {{ names[reversal.targetType] }}</h3>
        <p>{{ reversal.operatorName }} · {{ time(reversal.createdAt) }}</p>
        <b class="negative">−HK$ {{ money(reversal.amount) }}</b>
        <p>{{ reversal.reason }}</p></template
      ></el-drawer
    >
    <el-drawer
      v-model="open"
      :title="title"
      size="min(750px,96vw)"
      :close-on-click-modal="false"
      destroy-on-close
    >
      <div class="ledger">
        <div class="fields" v-if="mode === 'issue'">
          <label
            >合同<el-select
              v-model="bill.contractId"
              filterable
              @change="change"
              ><el-option
                v-for="o in contracts"
                :key="o.id"
                :label="o.number"
                :value="o.id" /></el-select
          ></label>
          <label
            >{{ t("关联工单", "關聯工單")
            }}<el-select
              v-model="bill.orderId"
              :disabled="!bill.contractId"
              filterable
              clearable
              @change="check(bill.contractId, bill.orderId)"
              ><el-option
                v-for="o in orders"
                :key="o.id"
                :label="o.number"
                :value="o.id" /></el-select
          ></label>
          <label
            >{{ t("关联报价", "關聯報價")
            }}<el-select
              v-model="bill.quotationId"
              :disabled="!bill.contractId"
              clearable
              filterable
              ><el-option
                v-for="o in quotes"
                :key="o.id"
                :label="o.number"
                :value="o.id" /></el-select
          ></label>
          <label
            >{{ t("发票号", "發票號")
            }}<el-input v-model="bill.invoiceNo" maxlength="128"
          /></label>
          <label
            >HK$<el-input
              v-model="bill.amount"
              inputmode="decimal"
              placeholder="0.00" /></label
          ><label
            >到期日<el-date-picker
              v-model="bill.dueDate"
              value-format="YYYY-MM-DD"
          /></label>
        </div>
        <div class="fields" v-if="mode === 'receive'">
          <label
            >{{ t("收款来源", "收款來源")
            }}<el-select v-model="pay.sourceType"
              ><el-option
                v-for="s in ['BANK', 'FIELD', 'CASH', 'CHEQUE']"
                :key="s"
                :value="s"
                :label="names[s]" /></el-select
          ></label>
          <label
            >{{ t("交款状态", "交款狀態")
            }}<el-select v-model="pay.handoverStatus"
              ><el-option
                v-for="s in ['PENDING', 'RECEIVED']"
                :key="s"
                :value="s"
                :label="names[s]" /></el-select
          ></label>
          <label>渠道<el-input v-model="pay.channel" maxlength="64" /></label
          ><label
            >{{ t("流水号", "流水號")
            }}<el-input v-model="pay.referenceNo" maxlength="128"
          /></label>
          <label
            >HK$<el-input
              v-model="pay.amount"
              inputmode="decimal"
              placeholder="0.00"
          /></label>
          <label
            >{{ t("收款时间", "收款時間")
            }}<el-date-picker
              v-model="pay.receivedAt"
              type="datetime"
              value-format="YYYY-MM-DDTHH:mm:ss"
          /></label>
          <label
            >{{ t("备注", "備註")
            }}<el-input v-model="pay.remark" maxlength="500"
          /></label>
        </div>
        <template v-if="focus">
          <div class="note">
            {{ t("原额", "原額") }} HK$ {{ money(focus.original.amount) }}　{{
              t("净额", "淨額")
            }}
            {{ money(focus.totals.net) }}　{{ t("余额", "餘額") }}
            {{ money(focus.totals.balance) }}
            <el-button
              v-if="write && cents(focus.totals.net) > 0n"
              type="danger"
              link
              @click="reverse(type, focus)"
              >{{ t("人工红冲", "人工紅沖") }}</el-button
            >
          </div>
          <p>
            {{ focus.original.customerName || "—" }} ·
            {{ time(focus.original.createdAt) }} · {{ t("经办人", "經辦人") }}
            {{ focus.original.operatorName }}
          </p>
          <p v-if="focus.original.contractId">
            合同
            {{
              contracts.find((c) => c.id === focus?.original.contractId)
                ?.number || "—"
            }}　{{ t("工单", "工單") }}
            <EntityLink module="dispatch" :id="focus.original.orderId" />　{{
              t("报价", "報價")
            }}
            <EntityLink module="quotes" :id="focus.original.quotationId" />
          </p>
          <p v-if="focus.original.sourceType">
            {{ names[focus.original.sourceType] }} · {{ focus.original.remark }}
          </p>
          <p v-if="focus.original.missingDocs">
            {{ t("欠件特批", "欠件特批") }} ·
            {{ focus.original.missingDescription }} /
            {{ focus.original.waiverReason }}
          </p>
          <h3>{{ t("分摊明细", "分攤明細") }}</h3>
          <el-table :data="links"
            ><el-table-column
              label="ID"
              prop="original.id"
              width="70"
            /><el-table-column
              :label="names[type === 'PAYMENT' ? 'INVOICE' : 'PAYMENT']"
              min-width="175"
              ><template #default="{ row }"
                ><EntityLink
                  module="finance"
                  :id="
                    type === 'PAYMENT'
                      ? row.original.invoiceId
                      : row.original.paymentId
                  "
                  :number="
                    type === 'PAYMENT'
                      ? numberOf('INVOICE', row.original.invoiceId)
                      : numberOf('PAYMENT', row.original.paymentId)
                  "
                  :tab="
                    type === 'PAYMENT' ? 'invoices' : 'payments'
                  " /></template
            ></el-table-column>
            <el-table-column align="right" :label="t('原额', '原額')"
              ><template #default="{ row }">{{
                money(row.original.amount)
              }}</template></el-table-column
            >
            <el-table-column align="right" :label="t('净额', '淨額')"
              ><template #default="{ row }">{{
                money(row.totals.net)
              }}</template></el-table-column
            >
            <el-table-column v-if="write" width="85"
              ><template #default="{ row }"
                ><el-button
                  link
                  type="danger"
                  v-if="cents(row.totals.net) > 0n"
                  @click="reverse('ALLOCATION', row as Entry)"
                  >{{ t("红冲", "紅沖") }}</el-button
                ></template
              ></el-table-column
            ></el-table
          >
          <template
            v-if="
              type === 'PAYMENT' && write && cents(focus.totals.balance) > 0n
            "
          >
            <h3>{{ t("按票分摊 · 留空不分摊", "按票分攤 · 留空不分攤") }}</h3>
            <label class="split" v-for="i in available" :key="i.original.id"
              ><b>{{ i.original.invoiceNo }}</b
              ><span>{{ t("应收", "應收") }} {{ money(i.totals.balance) }}</span
              ><el-input
                v-model="amounts[i.original.id]"
                inputmode="decimal"
                placeholder="0.00"
            /></label>
            <p v-if="!available.length">
              {{ t("暂无可分摊发票", "暫無可分攤發票") }}
            </p></template
          ></template
        >
        <template v-if="docs"
          ><h3>{{ t("资料核对", "資料核對") }}</h3>
          <div class="note">
            {{ t("完工纸", "完工紙") }} {{ docs.papers.join(", ") || "—" }}　SR
            {{ docs.reports.join(", ") || "—" }}　{{ t("客户", "客戶") }} PO
            {{ docs.clientPos.join(", ") || "—" }}　{{ t("照片", "照片") }}
            <a
              v-for="id in docs.photos"
              :key="id"
              :href="'/api/v1/files/' + id"
              target="_blank"
              rel="noopener"
              >#{{ id }} </a
            >{{ docs.photos.length ? "" : "—" }}
          </div>
          <p v-if="docs.fieldPaidExempt" class="flag">{{ exempt }}</p>
          <template v-if="mode === 'issue'"
            ><el-checkbox v-model="bill.missingDocs">{{
              t("欠件特批开票", "欠件特批開票")
            }}</el-checkbox>
            <div class="fields" v-if="bill.missingDocs">
              <el-input
                v-model="bill.missingDescription"
                maxlength="500"
                :placeholder="t('欠件说明', '欠件說明')"
              /><el-input
                v-model="bill.waiverReason"
                maxlength="500"
                :placeholder="t('特批原因（必填）', '特批原因（必填）')"
              /></div
          ></template>
          <details v-if="bill.orderId || focus?.original.orderId">
            <summary>{{ t("查看工单原始资料", "查看工單原始資料") }}</summary>
            <CompletionDetails
              :key="bill.orderId || focus?.original.orderId"
              :order-id="(bill.orderId || focus?.original.orderId)!"
              :write="false"
            />
          </details>
        </template>
      </div>
      <template #footer
        ><el-button
          type="primary"
          v-if="
            write &&
            (mode !== 'detail' ||
              (type === 'PAYMENT' && focus && cents(focus.totals.balance) > 0n))
          "
          :loading="busy"
          :disabled="!ready"
          @click="submit"
          >{{
            mode === "issue"
              ? t("确认开票", "確認開票")
              : mode === "receive"
                ? t("确认登记", "確認登記")
                : t("确认分摊", "確認分攤")
          }}</el-button
        ></template
      ></el-drawer
    >
    <el-dialog
      v-model="red"
      :title="t('人工红字冲销', '人工紅字沖銷')"
      width="480px"
      ><div v-if="target" class="ledger">
        <b>{{ names[kind] }} · {{ numberOf(kind, target.original.id) }}</b>
        <div>{{ t("可红冲金额", "可紅沖金額") }} HK$ {{ money(limit) }}</div>
        <p>
          {{
            t(
              "原账永久保留，已分摊金额请先冲回分摊。",
              "原賬永久保留，已分攤金額請先沖回分攤。",
            )
          }}
        </p>
        <el-input
          v-model="amount"
          inputmode="decimal"
          :placeholder="t('红冲金额 HK$', '紅沖金額 HK$')"
        /><el-input
          v-model="reason"
          type="textarea"
          maxlength="500"
          :placeholder="t('原因（必填）', '原因（必填）')"
        />
      </div>
      <template #footer
        ><el-button
          type="danger"
          :loading="busy"
          :disabled="
            !valid(amount) || cents(amount) > cents(limit) || !reason.trim()
          "
          @click="
            save('finance/reversals', {
              targetType: kind,
              targetId: target!.original.id,
              amount,
              reason,
            })
          "
          >{{ t("确认红冲", "確認紅沖") }}</el-button
        ></template
      ></el-dialog
    >
  </div>
</template>
<style scoped>
.finance,
.ledger {
  font-variant-numeric: tabular-nums;
}
.finance :deep(.metrics strong) {
  text-align: left;
  font-size: clamp(18px, 1.65vw, 27px);
  clear: both;
  overflow-wrap: anywhere;
}
.finance :deep(.el-tabs) {
  padding: 0 0 16px;
}
.finance :deep(.el-tabs__header) {
  margin-bottom: 0;
}
.note {
  padding: 15px 18px;
  background: var(--ec-brand-soft);
  color: var(--ec-brand-text);
  border-radius: 10px;
  line-height: 1.8;
}
.flag {
  color: var(--ec-brand-text);
  font-size: 13px;
}
.negative {
  color: var(--el-color-danger);
}
.fields,
.ledger,
.split {
  display: grid;
  gap: 16px;
}
.fields {
  grid-template-columns: 1fr 1fr;
}
.fields label {
  display: grid;
  gap: 8px;
  font-size: 14px;
}
.split {
  grid-template-columns: 1fr 1fr 160px;
  align-items: center;
}
.ledger p,
.ledger h3 {
  margin: 0;
}
.ledger summary {
  cursor: pointer;
  color: var(--ec-brand-text);
}
.ledger a {
  color: inherit;
}
.ledger {
  overflow-wrap: anywhere;
}
</style>
