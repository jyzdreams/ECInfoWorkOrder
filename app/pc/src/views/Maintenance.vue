<script setup lang="ts">
import { schedule as saveSchedule } from "../scheduling";
import CsvExport from "../components/CsvExport.vue";
import EntityLink from "../components/EntityLink.vue";
import DetailDrawerHeader, {
  drawerWidthOf,
  type DrawerSizeMode,
} from "../components/DetailDrawerHeader.vue";
import {
  route,
  openEntity,
  syncDrawer,
  onPageRefresh,
  type Related,
} from "../navigation";
import { computed, onMounted, ref, watch } from "vue";
import {
  ElButton,
  ElPagination,
  ElTabs,
  ElTabPane,
  ElDialog,
  ElDrawer,
  ElTable,
  ElTableColumn,
  ElSelect,
  ElOption,
  ElInput,
  ElInputNumber,
  ElSwitch,
  ElDatePicker,
  ElMessage,
  ElForm,
  ElFormItem,
} from "element-plus";
import Metrics from "../components/Metrics.vue";
import StatusTag from "../../../shared/StatusTag.vue";
import { api } from "../../../shared/api";
import { today, label } from "../../../shared/field";
import { simple, t } from "../language";
defineProps<{ write: boolean }>();
type Plan = {
  region?: string;
  latestSr?: number;
  amount?: number;
  id: number;
  planNo: string;
  customerName: string;
  operatorName: string;
  workOrderId: number;
  contractNo: string;
  orderNo: string;
  groupId?: string;
  cycleDescription: string;
  startDate: string;
  endDate: string;
  completedVisits: number;
  totalVisits: number;
  status: string;
};
type Period = {
  missingSignature?: boolean;
  id: number;
  visitNo: number;
  scheduledDate: string;
  status: string;
  dispatchStatus?: string;
  technicianName?: string;
  startAt?: string;
  serviceReportId?: number;
  submittedAt?: string;
  quoteNo?: string;
  quoteId?: number;
};
type Detail = {
  bills: { seq: number; dueDate: string; amount: number; invoiceNo?: string }[];
  history: { time: string; operator: string; action: string }[];
  plan: Plan;
  visits: Period[];
  repair?: {
    mrId: number;
    orderId: number;
    mrNo: string;
    mrStatus: string;
    orderNo: string;
    orderStatus: string;
    paperId?: number;
  };
};
type RegionDictionaryItem = {
  itemCode: string;
  nameCn: string;
  nameHk: string;
};
const root = "maintenance-plans",
  rows = ref<Plan[]>([]),
  detail = ref<Detail>(),
  drawer = ref(false),
  detailSize = ref<DrawerSizeMode>("default"),
  metric = ref(
    /^[A-Z_]+$|^pending$/.test(route().tab || "") ? route().tab! : "",
  ),
  query = ref(""),
  busy = ref(false),
  creating = ref(false),
  assigning = ref(false);
const maintenanceDrawerSize = computed(() =>
  drawerWidthOf(detailSize.value, "min(920px,96vw)"),
);
function cycleDetailSize() {
  detailSize.value =
    detailSize.value === "default"
      ? "threeQuarter"
      : detailSize.value === "threeQuarter"
        ? "full"
        : "default";
}
const states = computed<Record<string, string>>(() => ({
  "": t("全部计划", "全部計劃"),
  ACTIVE: t("执行中", "執行中"),
  EXPIRED_INCOMPLETE: t("合约过期 / 服务未全完成", "合約過期 / 服務未全完成"),
  COMPLETED: t("已完成"),
}));
const regionDictionary = ref<RegionDictionaryItem[]>([]);
async function loadRegions() {
  try {
    const dictionaries = await api<Record<string, RegionDictionaryItem[]>>(
      "dicts/active",
    );
    regionDictionary.value = dictionaries.REGION ?? [];
  } catch {
    regionDictionary.value = [];
  }
}
function regionName(code?: string) {
  if (!code) return "—";
  const item = regionDictionary.value.find(
    (region) => region.itemCode === code || region.nameHk === code,
  );
  if (item) {
    const english: Record<string, string> = {
      HK: "Hong Kong Island",
      KLN: "Kowloon",
      NT: "New Territories",
    };
    return t(item.nameCn, item.nameHk, english[item.itemCode] ?? item.nameCn);
  }
  const legacy: Record<string, string> = {
    HK: t("港岛", "港島", "Hong Kong Island"),
    KLN: t("九龙", "九龍", "Kowloon"),
    NT: t("新界", "新界", "New Territories"),
  };
  return legacy[code] ?? code;
}
function money(value?: number) {
  if (value == null || !Number.isFinite(value)) return "—";
  return `HK$ ${new Intl.NumberFormat("en-HK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)}`;
}
function mrStatusLabel(code: string) {
  const labels: Record<string, string> = {
    PENDING_CHECK: t("待核库", "待核庫", "Checking"),
    PREPARING: t("备料中", "備料中", "Preparing"),
    PARTIAL_RELEASED: t("部分放行", "部分放行", "Partially released"),
    ALL_RELEASED: t("全部放行", "全部放行", "Released"),
    FULLY_ISSUED: t("已领完", "已領完", "Issued"),
  };
  return labels[code] || label(code, simple.value);
}
const cards = computed(() =>
  Object.entries(states.value).map(([code, title]) => ({
    code,
    title,
    count: rows.value.filter((r) => !code || r.status === code).length,
  })),
);
const kind = ref(""),
  changing = ref<Period>(),
  newDate = ref("");
const cycles = computed<Record<number, string>>(() => ({
  1: t("按月", "按月", "Monthly"),
  2: t("每两月", "每兩月", "Every 2 months"),
  3: t("按季", "按季", "Quarterly"),
  6: t("按半年", "按半年", "Half-yearly"),
  12: t("按年", "按年", "Yearly"),
}));
function fill(months: number) {
  const f = form.value;
  if (!f.startDate) return;
  const start = new Date(f.startDate + "T00:00:00Z");
  f.scheduledDates = Array.from({ length: f.totalVisits }, (_, i) => {
    const end = new Date(
      Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + i * months + 1, 0),
    );
    end.setUTCDate(Math.min(start.getUTCDate(), end.getUTCDate()));
    return end.toISOString().slice(0, 10);
  });
  f.cycleDescription = cycles.value[months];
}
async function reschedule() {
  if (!changing.value || !detail.value) return;
  busy.value = true;
  try {
    await api("maintenance/visits/" + changing.value.id + "/schedule", "PUT", {
      scheduledDate: newDate.value,
    });
    changing.value = undefined;
    await show(detail.value.plan);
    ElMessage.success(t("已改期", "已改期"));
  } catch (e) {
    failure(e);
  } finally {
    busy.value = false;
  }
}
const customer = ref(""),
  frequency = ref(""),
  period = ref<string[]>([]),
  material = ref<import("../types/warehouse").Detail>();
const batchOpen = ref(false),
  batch = ref<{
    visit: Period;
    tech?: number;
    range: string[];
    key: string;
    error?: string;
  }[]>([]),
  batchSuccesses = ref<number[]>([]);
function outside(range: string[]) {
  const p = detail.value?.plan;
  return (
    p &&
    range?.length &&
    p.status !== "EXPIRED_INCOMPLETE" &&
    (range[1].slice(0, 10) > p.endDate || range[0].slice(0, 10) < p.startDate)
  );
}
async function batchStart() {
  try {
    techs.value = await api("technicians");
    batchSuccesses.value = [];
    batch.value = detail
      .value!.visits.filter(
        (v) => v.status === "PLANNED" || v.dispatchStatus === "BLOCKED_REQUEUE",
      )
      .map((visit) => ({
        visit,
        range: [
          visit.scheduledDate + "T09:00:00",
          visit.scheduledDate + "T10:00:00",
        ],
        key: crypto.randomUUID(),
      }));
    batchOpen.value = true;
  } catch (e) {
    failure(e);
  }
}
async function batchSave() {
  const plan = detail.value!.plan;
  const chosen = batch.value.filter((r) => r.tech);
  if (
    !chosen.length ||
    chosen.some(
      (r) => !r.range?.[1] || outside(r.range) || r.range[0] >= r.range[1],
    )
  )
    return ElMessage.error(
      t(
        "请选择师傅及合约内的有效时间",
        "請選擇師傅及合約內的有效時間",
        "Select technicians and valid times within the contract",
      ),
    );
  busy.value = true;
  const completed: number[] = [];
  const failed: { visitNo: number; reason: string }[] = [];
  try {
    for (const r of chosen) {
      try {
        await saveSchedule(
          root + "/" + plan.id + "/visits/" + r.visit.id + "/dispatch",
          "POST",
          { technicianId: r.tech, startAt: r.range[0], endAt: r.range[1] },
          r.key,
        );
        completed.push(r.visit.visitNo);
        batchSuccesses.value.push(r.visit.visitNo);
        batch.value = batch.value.filter((x) => x !== r);
      } catch (e) {
        const reason = batchFailureReason(e);
        r.error = reason;
        failed.push({ visitNo: r.visit.visitNo, reason });
      }
    }
    if (!failed.length && !batch.value.length) {
      batchOpen.value = false;
      ElMessage.success(
        t(
          `已成功排期 ${completed.length} 期：${completed.join("、")}`,
          `已成功排期 ${completed.length} 期：${completed.join("、")}`,
          `Scheduled visits ${completed.join(", ")}`,
        ),
      );
    } else if (failed.length) {
      ElMessage.warning(
        t(
          `成功 ${completed.length} 期，失败 ${failed.length} 期；失败期次保留在列表，可修正后重试。`,
          `成功 ${completed.length} 期，失敗 ${failed.length} 期；失敗期次保留在清單，可修正後重試。`,
          `${completed.length} scheduled; ${failed.length} failed. Failed visits remain for correction and retry.`,
        ),
      );
    }
  } finally {
    busy.value = false;
    await Promise.all([load(), show(plan)]);
  }
}
function batchFailureReason(error: unknown) {
  if (error === "cancel" || error === "close")
    return t("已取消冲突确认", "已取消衝突確認", "Conflict confirmation cancelled");
  const code = (error as { code?: string })?.code;
  const known: Record<string, string> = {
    SCHEDULE_CONFLICT: t("师傅时段冲突", "師傅時段衝突", "Technician time conflict"),
    CONTRACT_PERIOD: t("排期超出合约服务期间", "排期超出合約服務期間", "Outside contract service period"),
    INVALID_STAGE: t("期次状态已变化，不能派工", "期次狀態已變化，不能派工", "Visit status changed"),
  };
  if (code) return `${known[code] || t("服务器拒绝排期", "伺服器拒絕排期", "Server rejected schedule")}（${code}）`;
  return error instanceof Error && error.message
    ? error.message
    : t("网络错误", "網絡錯誤", "Network error");
}
const filtered = computed(() =>
  rows.value.filter(
    (r) =>
      (!customer.value || r.customerName?.includes(customer.value)) &&
      (!frequency.value || r.cycleDescription === frequency.value) &&
      (!period.value?.length ||
        (r.endDate >= period.value[0] && r.startDate <= period.value[1])) &&
      (!kind.value || (r.groupId ? "MP" : "M") === kind.value) &&
      (!metric.value || metric.value === r.status) &&
      [r.contractNo, r.planNo, r.orderNo]
        .join(" ")
        .toLowerCase()
        .includes(query.value.trim().toLowerCase()),
  ),
);
function failure(e: unknown) {
  if (e === "cancel" || e === "close") return;
  ElMessage.error(
    t("操作失败，请检查资料或刷新重试", "操作失敗，請檢查資料或刷新重試") +
      " · " +
      ((e as { code?: string }).code || "NETWORK"),
  );
}
async function load() {
  try {
    rows.value = await api<Plan[]>(root);
  } catch (e) {
    failure(e);
  }
}
onPageRefresh(() => load());
onMounted(() => {
  void loadRegions();
  load();
  if (route().id) show({ id: route().id });
});
syncDrawer("maintenance", drawer, () => detail.value?.plan.id);
async function show(row: { id: number }) {
  try {
    detail.value = await api<Detail>(root + "/" + row.id);
    material.value = undefined;
    const mrId = detail.value.repair?.mrId;
    if (mrId)
      material.value = await api<import("../types/warehouse").Detail>(
        "mrs/" + mrId,
      ).catch(() => undefined);
    drawer.value = true;
  } catch (e) {
    failure(e);
  }
}
const contracts = ref<{ id: number; name: string; contractNo: string }[]>([]),
  mrs = ref<{ id: number; mrNo: string }[]>([]),
  techs = ref<
    {
      id: number;
      displayName: string;
      regionCode: string;
      todayCount: number;
    }[]
  >([]);
function blank() {
  return {
    contractId: undefined as number | undefined,
    startDate: today(),
    endDate: "",
    totalVisits: 4,
    cycleDescription: "",
    scheduledDates: Array<string>(4).fill(""),
    combined: false,
    mrId: undefined as number | undefined,
  };
}
const form = ref(blank()),
  visit = ref<Period>(),
  tech = ref<number>(),
  range = ref<string[]>([]);
watch(
  () => form.value.totalVisits,
  (n) => {
    if (n > 0 && n <= 1000) form.value.scheduledDates.length = n;
  },
);
let searchId = 0;
async function search(q: string) {
  const id = ++searchId;
  try {
    const list = await api<typeof contracts.value>(
      "work-orders/cm/contracts?q=" + encodeURIComponent(q),
    );
    if (id === searchId) contracts.value = list;
  } catch (e) {
    failure(e);
  }
}
watch(
  () => [form.value.contractId, form.value.combined] as const,
  async ([id, on]) => {
    form.value.mrId = undefined;
    mrs.value = [];
    if (id && on)
      try {
        const list = await api<typeof mrs.value>(
          root + "/mrs?contractId=" + id,
        );
        if (form.value.contractId === id && form.value.combined)
          mrs.value = list;
      } catch (e) {
        failure(e);
      }
  },
);
const valid = computed(() => {
  const f = form.value;
  return (
    f.contractId &&
    f.startDate &&
    f.endDate &&
    f.cycleDescription.trim() &&
    f.totalVisits === f.scheduledDates.length &&
    Array.from(f.scheduledDates).every(
      (d) => d && d >= f.startDate && d <= f.endDate,
    )
  );
});
let key = "",
  last = "";
function open() {
  form.value = blank();
  creating.value = true;
  last = "";
  search("");
}
async function assign(v: Period) {
  visit.value = v;
  tech.value = undefined;
  range.value = [];
  last = "";
  try {
    techs.value = await api<typeof techs.value>("technicians");
    assigning.value = true;
  } catch (e) {
    failure(e);
  }
}
async function save(isNew: boolean) {
  if (busy.value) return;
  if (!isNew && outside(range.value))
    return void ElMessage.error(
      t("超出合约期间", "超出合約期間", "Outside contract period"),
    );
  const path = isNew
    ? root
    : root +
      "/" +
      detail.value!.plan.id +
      "/visits/" +
      visit.value!.id +
      "/dispatch";
  const body = isNew
    ? form.value
    : {
        technicianId: tech.value,
        startAt: range.value[0],
        endAt: range.value[1],
      };
  const token = path + JSON.stringify(body);
  if (token !== last) {
    last = token;
    key = crypto.randomUUID();
  }
  busy.value = true;
  try {
    const res = await saveSchedule<{ id: number }>(path, "POST", body, key);
    creating.value = assigning.value = false;
    await Promise.all([load(), show(isNew ? res : detail.value!.plan)]);
  } catch (e) {
    failure(e);
  } finally {
    busy.value = false;
  }
}
const time = (v?: string) => v?.replace("T", " ").slice(0, 16) || "—";
const page = ref(1);
</script>
<template>
  <section class="work-list">
    <el-dialog
      :model-value="!!changing"
      @close="changing = undefined"
      class="ec-dialog-md"
      append-to-body
      destroy-on-close
      :title="t('修改计划日期', '修改計劃日期')"
      :close-on-click-modal="!busy"
      :close-on-press-escape="!busy"
      :show-close="!busy"
    >
      <el-form
        id="maintenance-reschedule-form"
        label-position="top"
        :disabled="busy"
        @submit.prevent="reschedule"
      >
        <el-form-item required :label="t('新计划日期', '新計劃日期', 'New scheduled date')">
          <el-date-picker
            v-model="newDate"
            value-format="YYYY-MM-DD"
            style="width: 100%"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button :disabled="busy" @click="changing = undefined">
          {{ t("取消", "取消", "Cancel") }}
        </el-button>
        <el-button
          type="primary"
          :disabled="!newDate"
          :loading="busy"
          native-type="submit"
          form="maintenance-reschedule-form"
        >{{ t("确认改期", "確認改期", "Confirm reschedule") }}</el-button>
      </template>
    </el-dialog>
    <div class="work-tools maintenance-tools">
      <div class="maintenance-filters">
        <el-input
          class="maintenance-search-filter"
          v-model="query"
          clearable
          :placeholder="t('搜索合同、计划或工单号', '搜尋合同、計劃或工單號')"
        />
        <el-input
          class="maintenance-customer-filter"
          v-model="customer"
          clearable
          :placeholder="t('客户', '客戶', 'Customer')"
        />
        <el-select
          class="maintenance-frequency-filter"
          clearable
          v-model="frequency"
          :placeholder="t('开单频率', '開單頻率', 'Frequency')"
        >
          <el-option
            v-for="x in new Set(rows.map((r) => r.cycleDescription))"
            :key="x"
            :value="x"
          />
        </el-select>
        <el-date-picker
          class="maintenance-period-filter"
          v-model="period"
          type="daterange"
          value-format="YYYY-MM-DD"
          :start-placeholder="t('合约开始', '合約開始', 'From')"
          :end-placeholder="t('合约结束', '合約結束', 'To')"
        />
        <el-select
          class="maintenance-kind-filter"
          v-model="kind"
          :placeholder="t('全部类型', '全部類型')"
        >
          <el-option value="" :label="t('全部类型', '全部類型')" />
          <el-option value="M" :label="t('M 保养', 'M 保養')" />
          <el-option value="MP" :label="t('M+P 组合', 'M+P 組合')" />
        </el-select>
      </div>
      <el-button
        class="maintenance-reset"
        @click="
          query = kind = metric = frequency = customer = '';
          period = [];
          page = 1;
        "
      >
        {{ t("重置", "重置", "Reset") }}
      </el-button>
      <div class="work-actions maintenance-actions">
        <CsvExport
          name="保养计划"
          :rows="filtered"
          columns="计划编号=planNo 客户=customerName 合同=contractNo 开始=startDate 结束=endDate 已完成=completedVisits 总期数=totalVisits 状态=status"
        />
        <el-button v-if="write" type="primary" @click="open"
          >＋ {{ t("新建保养计划", "新建保養計劃") }}</el-button
        >
      </div>
    </div>
    <el-table
      :data="filtered.slice((page - 1) * 10, page * 10)"
      @row-click="show"
    >
      <el-table-column
        :label="t('保养状态', '保養狀態')"
        min-width="180"
        show-overflow-tooltip
        ><template #default="{ row }"
          ><StatusTag :status="row.status">{{
            states[row.status]
          }}</StatusTag></template
        ></el-table-column
      >
      <el-table-column
        prop="planNo"
        :label="t('计划编号', '計劃編號')"
        min-width="165"
      />
      <el-table-column
        prop="customerName"
        :label="t('客户', '客戶')"
        min-width="200"
      /><el-table-column prop="contractNo" :label="t('合同')" min-width="165" />
      <el-table-column :label="t('类型', '類型')" width="100"
        ><template #default="{ row }">{{
          row.groupId ? "M+P" : "M"
        }}</template></el-table-column
      >
      <el-table-column :label="t('计划周期', '計劃週期')" min-width="184"
        ><template #default="{ row }"
          >{{ row.startDate }} {{ t("至") }} {{ row.endDate }}</template
        ></el-table-column
      >
      <el-table-column :label="t('区域', '區域', 'Region')" min-width="160">
        <template #default="{ row }">{{ regionName(row.region) }}</template>
      </el-table-column>
      <el-table-column
        prop="latestSr"
        :label="t('最新 SR', '最新 SR', 'Latest SR')"
        min-width="165"
      />
      <el-table-column
        :label="t('开单频率 / 金额', '開單頻率 / 金額', 'Billing')"
        min-width="196"
      >
        <template #default="{ row }">
          <div class="maintenance-billing-cell">
            <span>{{ row.cycleDescription }}</span>
            <strong>{{ money(row.amount) }}</strong>
          </div>
        </template>
      </el-table-column>
      <el-table-column :label="t('已完成')" width="100"
        ><template #default="{ row }"
          ><b>{{ row.completedVisits }}/{{ row.totalVisits }}</b></template
        ></el-table-column
      >
      <el-table-column fixed="right" width="110" align="right" :label="t('操作')"
        ><template #default="{ row }">
          <div class="ec-table-actions">
            <el-button link type="primary" @click.stop="show({ id: row.id })">{{
              t("详情", "詳情", "Details")
            }}</el-button>
          </div>
        </template
        ></el-table-column
      ></el-table
    >
    <el-pagination
      v-model:current-page="page"
      layout="total, prev, pager, next"
      :total="filtered.length"
      :page-size="10"
    />
  </section>
  <el-drawer
    v-model="drawer"
    class="maintenance-plan-detail ec-dialog-lg"
    append-to-body
    destroy-on-close
    :size="maintenanceDrawerSize"
    :title="detail?.plan.planNo + ' · ' + detail?.plan.contractNo"
    :close-on-click-modal="false"
  >
    <template #header>
      <DetailDrawerHeader
        :title="detail?.plan.planNo || ''"
        :subtitle="detail ? [detail.plan.customerName, detail.plan.contractNo].filter(Boolean).join(' · ') : ''"
        :status="detail ? states[detail.plan.status] || detail.plan.status : ''"
        :size-mode="detailSize"
        @cycle-size="cycleDetailSize"
      />
    </template>
    <template v-if="detail"
      ><el-tabs
        ><el-tab-pane
          :label="t('计划与双轨概览', '計劃與雙軌概覽', 'Plan overview')"
          ><div class="tracks">
            <article>
              <b
                >M · {{ t("周期保养", "週期保養") }}　{{
                  detail.plan.completedVisits
                }}/{{ detail.plan.totalVisits }}</b
              >
              <p>
                {{ detail.plan.customerName }} ·
                {{ detail.plan.operatorName }} ·
                <EntityLink
                  module="dispatch"
                  :id="detail.plan.workOrderId"
                  :number="detail.plan.orderNo"
                />
                · {{ detail.plan.cycleDescription }}
              </p>
              <StatusTag :status="detail.plan.status">{{
                states[detail.plan.status]
              }}</StatusTag>　余
              {{ detail.plan.totalVisits - detail.plan.completedVisits }} 期
            </article>
            <article v-if="detail.repair">
              <b
                >P · {{ t("维修", "維修") }}　<EntityLink
                  module="dispatch"
                  :id="detail.repair.orderId"
                  :number="detail.repair.orderNo"
              /></b>
              <p>
                <EntityLink
                  module="warehouse"
                  :id="detail.repair.mrId"
                  :number="detail.repair.mrNo"
                />
                ·
                {{ mrStatusLabel(detail.repair.mrStatus) }}
              </p>
              <StatusTag :status="detail.repair.orderStatus">{{
                label(detail.repair.orderStatus, simple)
              }}</StatusTag>　{{ t("完工纸", "完工紙") }}
              {{
                detail.repair.paperId
                  ? "#" + detail.repair.paperId
                  : t("未交", "未交")
              }}
            </article>
          </div> </el-tab-pane
        ><el-tab-pane :label="t('保养期次排期', '保養期次排期', 'Visits')">
          <h3>{{ t("期次与服务记录", "期次與服務記錄") }}</h3>
          <el-button v-if="write" @click="batchStart">{{
            t("多期批量排程", "多期批量排程", "Batch schedule")
          }}</el-button><el-table :data="detail.visits"
            ><el-table-column :label="t('欠签', '欠簽', 'Unsigned')" width="100"
              ><template #default="{ row }">{{
                row.missingSignature ? "⚠ SR" : "—"
              }}</template></el-table-column
            ><el-table-column
              prop="visitNo"
              :label="t('期')"
              width="165"
            /><el-table-column
              prop="scheduledDate"
              :label="t('计划日期', '計劃日期')"
              width="115"
            />
            <el-table-column
              :label="t('派工时间 / 师傅', '派工時間 / 師傅')"
              min-width="165"
              ><template #default="{ row }"
                >{{ time(row.startAt) }}<br />{{ row.technicianName }}
                {{
                  row.dispatchStatus
                    ? label(row.dispatchStatus, simple)
                    : t("待派工", "待派工")
                }}</template
              ></el-table-column
            >
            <el-table-column
              :label="t('实交 SR / 报价', '實交 SR / 報價')"
              min-width="180"
              ><template #default="{ row }"
                >{{ time(row.submittedAt) }}<br /><el-button
                  link
                  class="ec-act-muted"
                  v-if="row.serviceReportId"
                  @click="
                    openEntity('field-reports', row.serviceReportId, 'SR')
                  "
                  >SR #{{ row.serviceReportId }}</el-button
                >
                <EntityLink
                  v-if="row.quoteNo"
                  module="quotes"
                  :id="row.quoteId"
                  :number="row.quoteNo" /></template
            ></el-table-column>
            <el-table-column fixed="right" :label="t('操作')" width="210"
              ><template #default="{ row }">
                <div class="ec-table-actions">
                  <el-button
                    v-if="row.status !== 'PLANNED' || row.dispatchStatus"
                    link
                    type="primary"
                    class="ec-act-primary"
                    @click.stop="openEntity('dispatch', detail.plan.workOrderId, 'schedule')"
                    >{{ t("详情 / 改期", "詳情 / 改期", "Details / reschedule") }}</el-button
                  >
                  <el-button
                    v-if="write && row.status === 'PLANNED'"
                    link
                    type="primary"
                    class="ec-act-primary"
                    @click="
                      changing = row as Period;
                      newDate = row.scheduledDate;
                    "
                    >{{ t("改期") }}</el-button
                  ><el-button
                    v-if="
                      row.status === 'PLANNED' ||
                      row.dispatchStatus === 'BLOCKED_REQUEUE'
                    "
                    link
                    type="primary"
                    class="ec-act-primary"
                    @click="assign(row as Period)"
                    >{{
                      row.dispatchStatus
                        ? t("回排", "回排", "Reschedule")
                        : t("派工", "派工", "Assign")
                    }}</el-button>
                </div>
              </template
              ></el-table-column
            ></el-table
          >
        </el-tab-pane>
        <el-tab-pane
          :label="
            t('P 维修与物料 (M+P)', 'P 維修與物料 (M+P)', 'Repair & materials')
          "
        >
          <template v-if="material"
            ><h3>{{ material.mrNo }} · {{ label(material.status, simple) }}</h3>
            <p v-for="stage in material.stages">
              {{ stage.name }} ·
              {{
                material.releases
                  .filter((r) => r.stageId === stage.id)
                  .map((r) => r.batchNo)
                  .join(", ") || t("未放行")
              }}
            </p>
            <el-table :data="material.mrLines"
              ><el-table-column prop="skuCode" label="SKU" min-width="130" /><el-table-column
                prop="itemName"
                :label="t('物料')"
                min-width="220"
              /><el-table-column
                prop="model"
                :label="t('规格', '規格', 'Model')"
                min-width="150"
              /><el-table-column
                prop="requiredQty"
                :label="t('需求量')"
                width="110"
              /></el-table
          ></template>
          <p v-if="detail.repair">
            <EntityLink
              module="dispatch"
              :id="detail.repair.orderId"
              :number="detail.repair.orderNo"
            />
            · {{ label(detail.repair.orderStatus, simple) }}<br /><EntityLink
              module="warehouse"
              :id="detail.repair.mrId"
              :number="detail.repair.mrNo"
            />
            · {{ mrStatusLabel(detail.repair.mrStatus) }}
          </p>
          <p v-else>—</p>
        </el-tab-pane>
        <el-tab-pane
          :label="t('分期账单与开票', '分期帳單與開票', 'Billing & invoices')"
          ><el-table :data="detail.bills"
            ><el-table-column
              :label="t('服务期间', '服務期間', 'Service period')"
              min-width="220"
              ><template #default="{ row }"
                >{{ row.startDate }} – {{ row.endDate }}</template
              ></el-table-column
            ><el-table-column prop="seq" :label="t('期')" width="90" /><el-table-column
              prop="dueDate"
              :label="t('到期日')" width="115" /><el-table-column
              prop="amount"
              label="HK$"
              width="130"
            /><el-table-column
              prop="invoiceNo"
              :label="t('发票', '發票', 'Invoice')"
              min-width="175"
            /></el-table
        ></el-tab-pane>
        <el-tab-pane :label="t('变更记录', '變更記錄', 'Changes')"
          ><p v-for="e in detail.history">
            {{ time(e.time) }} · {{ e.operator }} · {{ e.action }}
          </p></el-tab-pane
        ></el-tabs
      >
    </template>
  </el-drawer>
  <el-dialog
    v-model="creating"
    class="ec-dialog-lg"
    append-to-body
    destroy-on-close
    :title="t('新建保养计划', '新建保養計劃')"
    :close-on-click-modal="!busy"
    :close-on-press-escape="!busy"
    :show-close="!busy"
  >
    <el-form
      id="maintenance-plan-form"
      class="maintenance-create-form"
      label-position="top"
      :disabled="busy"
      @submit.prevent="save(true)"
    >
      <div class="fields">
        <el-form-item required :label="t('合同', '合同', 'Contract')">
          <el-select
            v-model="form.contractId"
            filterable
            remote
            :remote-method="search"
            :placeholder="t('搜索合同', '搜尋合同')"
            style="width: 100%"
          >
            <el-option
              v-for="c in contracts"
              :key="c.id"
              :value="c.id"
              :label="c.contractNo + ' · ' + c.name"
            />
          </el-select>
        </el-form-item>
        <div class="maintenance-create-row">
          <el-form-item required :label="t('开始日期', '開始日期', 'Start date')">
            <el-date-picker
              v-model="form.startDate"
              value-format="YYYY-MM-DD"
              style="width: 100%"
            />
          </el-form-item>
          <el-form-item required :label="t('结束日期', '結束日期', 'End date')">
            <el-date-picker
              v-model="form.endDate"
              value-format="YYYY-MM-DD"
              style="width: 100%"
            />
          </el-form-item>
        </div>
        <div class="maintenance-create-row">
          <el-form-item required :label="t('总期数', '總期數', 'Total visits')">
            <el-input-number
              v-model="form.totalVisits"
              :min="1"
              :max="1000"
              :precision="0"
              style="width: 100%"
            />
          </el-form-item>
          <el-form-item :label="t('M+P 组合', 'M+P 組合', 'M+P plan')">
            <el-switch v-model="form.combined" />
          </el-form-item>
        </div>
        <el-form-item
          v-if="form.combined"
          :label="t('关联 MR（选填）', '關聯 MR（選填）', 'Related MR (optional)')"
        >
          <el-select
            v-model="form.mrId"
            clearable
            :placeholder="
              t('留空新建 MR / 关联已有 MR', '留空新建 MR / 關聯已有 MR')
            "
            style="width: 100%"
          >
            <el-option
              v-for="m in mrs"
              :key="m.id"
              :value="m.id"
              :label="m.mrNo"
            />
          </el-select>
        </el-form-item>
        <el-form-item
          required
          :label="t('周期说明', '週期說明', 'Billing frequency')"
        >
          <el-input v-model="form.cycleDescription" maxlength="200" />
        </el-form-item>
        <el-form-item :label="t('快速周期', '快速週期', 'Quick cycle')">
          <div class="maintenance-cycle-presets">
            <el-button
              style="margin: 0"
              v-for="(n, k) in cycles"
              :key="k"
              @click="fill(Number(k))"
              >{{ n }}</el-button
            >
          </div>
        </el-form-item>
        <div class="maintenance-create-row">
          <el-form-item
            v-for="(_, i) in form.scheduledDates"
            :key="i"
            required
            :label="t('第 ' + (i + 1) + ' 期计划日', '第 ' + (i + 1) + ' 期計劃日')"
          >
            <el-date-picker
              v-model="form.scheduledDates[i]"
              value-format="YYYY-MM-DD"
              :placeholder="t('周期内计划日', '週期內計劃日')"
              style="width: 100%"
            />
          </el-form-item>
        </div>
      </div>
    </el-form>
    <template #footer>
      <el-button :disabled="busy" @click="creating = false">
        {{ t("取消", "取消", "Cancel") }}
      </el-button>
      <el-button
        type="primary"
        native-type="submit"
        form="maintenance-plan-form"
        :loading="busy"
        :disabled="!valid"
      >
        {{ t("创建计划", "建立計劃", "Create plan") }}
      </el-button>
    </template>
  </el-dialog>
  <el-dialog
    v-model="batchOpen"
    class="ec-dialog-lg"
    append-to-body
    destroy-on-close
    :title="t('多期批量排程', '多期批量排程', 'Batch schedule')"
    :close-on-click-modal="!busy"
    :close-on-press-escape="!busy"
    :show-close="!busy"
  >
    <p v-if="!batch.length">
      {{ t("没有待排期次", "沒有待排期次", "No pending visits") }}
    </p>
    <p v-if="batchSuccesses.length" class="maintenance-batch-success" role="status">
      {{ t("已成功期次：", "已成功期次：", "Scheduled visits: ") }}
      {{ batchSuccesses.join("、") }}
    </p>
    <el-form class="maintenance-batch-form" label-position="top" :disabled="busy">
      <section v-for="r in batch" :key="r.key" class="maintenance-batch-item">
        <h3>{{ t("第", "第") }}{{ r.visit.visitNo }}{{ t("期", "期") }}</h3>
        <div class="maintenance-batch-fields">
          <el-form-item
            :required="!!r.tech"
            :label="t('師傅', '師傅', 'Technician')"
          >
            <el-select
              v-model="r.tech"
              clearable
              @change="r.error = undefined"
              :placeholder="t('選擇師傅', '選擇師傅', 'Select technician')"
              style="width: 100%"
            >
              <el-option
                v-for="u in techs"
                :key="u.id"
                :value="u.id"
                :label="u.displayName + ' · ' + regionName(u.regionCode)"
              />
            </el-select>
          </el-form-item>
          <el-form-item
            :required="!!r.tech"
            :label="t('派工時間', '派工時間', 'Dispatch time')"
          >
            <el-date-picker
              v-model="r.range"
              type="datetimerange"
              value-format="YYYY-MM-DDTHH:mm:ss"
              @change="r.error = undefined"
              style="width: 100%"
            />
          </el-form-item>
        </div>
        <strong role="alert" v-if="outside(r.range)">
          {{ t("超出合约期间", "超出合約期間", "Outside contract period") }}
        </strong>
        <strong role="alert" v-if="r.error" class="maintenance-batch-error">
          {{ t("排期失败：", "排期失敗：", "Schedule failed: ") }}{{ r.error }}
        </strong>
      </section>
    </el-form>
    <template #footer>
      <el-button :disabled="busy" @click="batchOpen = false">
        {{ t("取消", "取消", "Cancel") }}
      </el-button>
      <el-button
        type="primary"
        :loading="busy"
        :disabled="!batch.some((r) => r.tech)"
        @click="batchSave"
      >{{ t("确认派工", "確認派工", "Confirm assignment") }}</el-button>
    </template>
  </el-dialog>
  <el-dialog
    v-model="assigning"
    class="ec-dialog-md"
    append-to-body
    destroy-on-close
    :title="'第 ' + visit?.visitNo + ' 期 · 派工'"
    :close-on-click-modal="!busy"
    :close-on-press-escape="!busy"
    :show-close="!busy"
  >
    <el-form
      id="maintenance-assignment-form"
      class="maintenance-assignment-form"
      label-position="top"
      :disabled="busy"
      @submit.prevent="save(false)"
    >
      <el-form-item required :label="t('師傅', '師傅', 'Technician')">
        <el-select v-model="tech" :placeholder="t('選擇師傅', '選擇師傅', 'Select technician')" style="width: 100%">
          <el-option
            v-for="u in techs"
            :key="u.id"
            :value="u.id"
            :label="u.displayName + ' · ' + regionName(u.regionCode) + ' · ' + t('今日', '今日', 'Today') + ' ' + u.todayCount + t(' 單', ' 單', ' jobs')"
          />
        </el-select>
      </el-form-item>
      <el-form-item required :label="t('開始與結束時間', '開始與結束時間', 'Start and end time')">
        <el-date-picker
          v-model="range"
          type="datetimerange"
          value-format="YYYY-MM-DDTHH:mm:ss"
          :start-placeholder="t('開始', '開始', 'Start')"
          :end-placeholder="t('結束', '結束', 'End')"
          style="width: 100%"
        />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button :disabled="busy" @click="assigning = false">
        {{ t("取消", "取消", "Cancel") }}
      </el-button>
      <el-button
        type="primary"
        :loading="busy"
        :disabled="!tech || !range?.[1] || range[0] >= range[1]"
        native-type="submit"
        form="maintenance-assignment-form"
      >{{ t("确认派工", "確認派工", "Confirm assignment") }}</el-button>
    </template>
  </el-dialog>
</template>
<style scoped>
:deep(.el-table__header .cell) {
  white-space: nowrap;
}
:deep(.el-table__body-wrapper .el-scrollbar__wrap) {
  scroll-behavior: smooth;
}
.maintenance-tools {
  flex-wrap: wrap;
  gap: 6px;
  overflow-x: visible;
  scrollbar-width: thin;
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
.maintenance-filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  flex: none;
  gap: 4px;
}
.maintenance-filters .el-input,
.maintenance-filters .el-select,
.maintenance-filters .el-date-editor {
  flex: none;
}
.maintenance-customer-filter {
  width: 120px;
}
.maintenance-frequency-filter {
  width: 130px;
}
.maintenance-period-filter {
  width: 215px;
}
.maintenance-kind-filter {
  width: 125px;
}
.maintenance-search-filter {
  width: 210px;
}
.maintenance-reset,
.maintenance-actions {
  flex: none;
}
.maintenance-actions {
  margin-left: auto;
  gap: 6px;
}
.maintenance-billing-cell {
  display: grid;
  gap: 4px;
  line-height: 1.45;
}
.maintenance-billing-cell strong {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.maintenance-create-form {
  display: block;
}
.maintenance-create-form .el-form-item {
  min-width: 0;
  margin-bottom: 16px;
}
.maintenance-create-row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 18px;
}
.maintenance-cycle-presets {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.maintenance-batch-form,
.maintenance-assignment-form {
  display: grid;
  gap: 12px;
}
.maintenance-batch-item {
  padding: 14px;
  border: 1px solid var(--ec-border);
  border-radius: 10px;
  background: var(--ec-canvas);
}
.maintenance-batch-item h3 {
  margin: 0 0 10px;
  color: var(--ec-ink);
  font-size: 14px;
}
.maintenance-batch-success {
  color: var(--el-color-success);
}
.maintenance-batch-error {
  color: var(--el-color-danger);
}
.maintenance-batch-fields {
  display: grid;
  grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.2fr);
  gap: 0 14px;
}
.maintenance-batch-fields .el-form-item {
  min-width: 0;
}
:global(.el-drawer.maintenance-plan-detail) {
  display: flex;
  flex-direction: column;
  height: auto;
  min-height: 420px;
  max-height: 82vh;
  overflow: hidden;
}
:global(.el-drawer.maintenance-plan-detail .el-drawer__body) {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  scrollbar-width: thin;
}
:global(.el-drawer.maintenance-plan-detail .el-drawer__footer) {
  flex: none;
  padding: 12px 20px;
  border-top: 1px solid var(--ec-border);
  text-align: right;
}
.fields,
.dates,
.tracks {
  display: grid;
  gap: 16px;
}
.dates {
  grid-template-columns: 1fr 1fr;
}
.tracks {
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
}
.tracks article {
  display: block;
  line-height: 1.6;
  padding: 18px;
  background: var(--el-fill-color-light);
  border-radius: 10px;
  overflow-wrap: anywhere;
}
article b {
  color: var(--el-color-primary);
}
article p {
  font-size: 14px;
}
.push {
  margin-left: auto;
}
@media (max-width: 680px) {
  .maintenance-create-row {
    grid-template-columns: minmax(0, 1fr);
  }
  .maintenance-batch-fields {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
