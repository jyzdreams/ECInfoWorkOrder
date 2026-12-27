<script setup lang="ts">
import { t } from "../shared/preferences";
import { onMounted, ref, computed } from "vue";
import { api } from "../shared/api";
import { today, label, type Task } from "../shared/field";
import StatusTag from "../shared/StatusTag.vue";
import JobSummary from "../shared/JobSummary.vue";
import Completion from "./Completion.vue";
const date = ref(today());
const props = defineProps<{ simple: boolean; account: string }>();

const rows = ref<Task[]>([]),
  busy = ref(false),
  error = ref(""),
  selected = ref(0),
  reason = ref(""),
  dialog = ref(false);
// [F14~F15/门禁5] 以香港业务日刷新本人任务，失败保留弹窗内容。
async function run(id?: number, action?: "start" | "block") {
  if (busy.value || !canRead.value) return;
  error.value = "";
  if (action === "block" && !reason.value.trim()) {
    error.value = "REASON_REQUIRED";
    return;
  }
  busy.value = true;
  try {
    if (id) {
      await api(
        "dispatches/" + id + "/" + action,
        "POST",
        action === "block" ? { reason: reason.value.trim() } : undefined,
      );
      dialog.value = false;
      current.value = undefined;
    }

    rows.value = await api<Task[]>(
      "dispatches?dateFrom=" + date.value + "&dateTo=" + date.value,
    );
  } catch (e) {
    error.value = (e as { code: string }).code || "ERROR";
  } finally {
    busy.value = false;
  }
}
const canExecute = ref<boolean>(),
  current = ref<Task>(),
  pane = ref(0);
onMounted(async () => {
  try {
    const access = await api<{ read: boolean; execute: boolean }>(
      "dispatches/access",
    );
    canExecute.value = access.execute;
    canRead.value = access.read;
    emit("role", access.execute);
    await run();
  } catch {
    error.value = "ERROR";
  }
});
const canRead = ref(false),
  emit = defineEmits(["contracts", "travel", "role"]);
const query = ref(""),
  tab = ref(0),
  calendar = ref(false);
const done = (r: Task) =>
  r.status === "SUBMITTED" || r.orderStatus === "COMPLETED";
const complete = computed(() => rows.value.filter(done).length);
const matches = computed(() =>
  rows.value.filter((r) =>
    [r.customerName, r.contractNo, r.orderNo, r.address]
      .join(" ")
      .toLowerCase()
      .includes(query.value.trim().toLowerCase()),
  ),
);
const groups = computed(() => [
  matches.value,
  matches.value.filter((r) => !done(r)),
  matches.value.filter(done),
]);
const captions = computed(() => [
  date.value === today() ? t("今日", "今日") : t("当日", "當日"),
  t("待办", "待辦"),
  t("已完成"),
]);
</script>
<template>
  <div class="desk">
    <p v-if="canExecute === false">
      {{
        t("当前账号仅可查看任务", "目前帳號只可查看任務", "Read-only account")
      }}
    </p>
    <div class="hero">
      <div class="line">
        <strong
          ><van-icon name="user-circle-o" />
          {{
            canExecute ? rows[0]?.technicianName || account : account
          }}</strong
        ><van-button size="small" @click="calendar = !calendar"
          >{{ date }} · {{ t("香港") }} <van-icon name="arrow-down"
        /></van-button>
      </div>
      <div class="counts">
        <div>
          {{ t("待开工", "待開工")
          }}<b>{{ rows.filter((r) => r.status === "ASSIGNED").length }}</b>
        </div>
        <div>
          {{ t("进行中", "進行中")
          }}<b>{{ rows.filter((r) => r.status === "STARTED").length }}</b>
        </div>
        <div>
          {{ t("已完成") }}<b>{{ complete }}</b>
        </div>
      </div>
      <van-progress
        :show-pivot="false"
        color="#7be0c9"
        track-color="#ffffff30"
        :percentage="
          rows.length ? Math.round((100 * complete) / rows.length) : 0
        "
      />
    </div>
    <div class="line" v-if="calendar">
      <label
        >{{ t("任务日期", "任務日期")
        }}<van-field
          type="date"
          v-model="date"
          :disabled="busy"
          @change="date && run()" /></label
      ><van-button type="default" :disabled="busy" @click="run()">
        {{ t("刷新", "重新整理") }}
      </van-button>
    </div>
    <van-search
      v-model="query"
      shape="round"
      background="transparent"
      :placeholder="
        t('搜索客户、地址、合同或工单', '搜尋客戶、地址、合同或工單')
      "
    />
    <div class="quick">
      <van-button icon="records-o" @click="$emit('contracts')">{{
        t("合同查约", "合同查約")
      }}</van-button><van-button
        v-if="canExecute"
        icon="balance-o"
        @click="$emit('travel')"
        >{{ t("车资记录", "車資記錄") }}</van-button
      ><van-button icon="replay" :loading="busy" @click="run()">{{
        t("刷新", "重新整理")
      }}</van-button>
    </div>
    <van-tabs v-model:active="tab" color="var(--ec-brand)" :ellipsis="false"
      ><van-tab
        v-for="(name, i) in captions"
        :key="i"
        :title="name + ' (' + groups[i].length + ')'"
    /></van-tabs>
    <p role="alert" v-if="error">{{ label(error, simple) }}</p>
    <p v-else-if="!busy && !groups[tab].length">
      {{ t("当天暂无任务", "當天暫無任務") }}
    </p>
    <section
      :class="{
        alert: r.status === 'BLOCKED_REQUEUE' || r.priority === 'URGENT',
      }"
      v-for="r in groups[tab]"
      :key="r.id"
      @click="
        current = r;
        pane = 0;
      "
    >
      <div class="line">
        <strong class="time"
          >{{ (r.startAt || "").slice(11, 16) }} –
          {{ (r.endAt || "").slice(11, 16) }}</strong
        ><StatusTag v-if="r.priority === 'URGENT'" status="URGENT">{{
          t("紧急", "緊急")
        }}</StatusTag
        ><StatusTag v-else :status="r.stageStatus || r.status">{{
          label(
            r.stageStatus || (r.parentOrderId ? "INSPECTION" : r.orderType),
            simple,
          )
        }}</StatusTag>
      </div>
      <h3>{{ r.customerName }}</h3>
      <div v-if="r.visitId">
        <strong
          >{{ t("保养", "保養") }} · {{ r.visitNo }}/{{ r.totalVisits }}
        </strong>
        · {{ t("已完成") }} {{ r.completedVisits }}/{{ r.totalVisits }}<br />{{
          t("计划日期", "計劃日期")
        }}
        {{ r.scheduledDate }}
      </div>
      <div>{{ r.contractNo }} · {{ r.orderNo }}</div>
      <p v-if="r.problem" style="overflow-wrap: anywhere">{{ r.problem }}</p>
      <p v-if="r.paidOnSite">
        <StatusTag status="COMPLETED">{{
          t("已现场收款 · 免二次收款", "已現場收款 · 免二次收款")
        }}</StatusTag>
      </p>
      <p
        v-if="r.photoWarning"
        style="
          background: #fff0ed;
          color: #b42318;
          padding: 10px;
          font-weight: bold;
        "
      >
        {{ t("不可拍照") }} · {{ r.photoWarning }}
      </p>
      <p><van-icon name="location-o" /> {{ r.address || "—" }}</p>
      <div>
        {{ r.contact }}
        <a @click.stop v-if="r.phone" :href="'tel:' + r.phone"
          ><van-icon name="phone-o" /> {{ r.phone }}</a
        >
      </div>
      <p>
        {{
          r.stageName ||
          (r.parentOrderId
            ? t("返修", "返修")
            : r.orderType === "CM"
              ? "CM"
              : r.orderType === "M"
                ? "M"
                : "P")
        }}
        ·
        <StatusTag :status="r.status">{{ label(r.status, simple) }}</StatusTag>
      </p>
      <p v-if="r.blockedReason">{{ r.blockedReason }}</p>
      <van-button block size="small">{{
        t("任务详情", "任務詳情", "Task details")
      }}</van-button>
    </section>
  </div>
  <van-popup
    round
    position="bottom"
    closeable
    :show="!!current"
    @close="current = undefined"
    style="
      height: 88vh;
      width: 100%;
      overflow-wrap: anywhere;
      padding: 40px 16px 24px;
      box-sizing: border-box;
    "
  >
    <template v-for="r in current ? [current] : []" :key="r.id">
      <van-tabs v-model:active="pane" :ellipsis="false" color="var(--ec-brand)">
        <van-tab :title="t('任务详情', '任務詳情', 'Details')">
          <p>
            {{ r.startAt.replace("T", " ").slice(0, 16) }} –
            {{ r.endAt.slice(11, 16) }}
          </p>
          <h3>{{ r.customerName }}</h3>
          <div v-if="r.visitId">
            <strong
              >{{ t("保养", "保養") }} · {{ r.visitNo }}/{{ r.totalVisits }}
            </strong>
            · {{ t("已完成") }} {{ r.completedVisits }}/{{ r.totalVisits
            }}<br />{{ t("计划日期", "計劃日期") }}
            {{ r.scheduledDate }}
          </div>
          <div>{{ r.contractNo }} · {{ r.orderNo }}</div>
          <p v-if="r.problem" style="overflow-wrap: anywhere">
            {{ r.problem }}
          </p>
          <p v-if="r.paidOnSite">
            <StatusTag status="COMPLETED">{{
              t("已现场收款 · 免二次收款", "已現場收款 · 免二次收款")
            }}</StatusTag>
          </p>
          <p
            v-if="r.photoWarning"
            style="
              background: #fff0ed;
              color: #b42318;
              padding: 10px;
              font-weight: bold;
            "
          >
            {{ t("不可拍照") }} · {{ r.photoWarning }}
          </p>
          <p><van-icon name="location-o" /> {{ r.address || "—" }}</p>
          <div>
            {{ r.contact }}
            <a @click.stop v-if="r.phone" :href="'tel:' + r.phone"
              ><van-icon name="phone-o" /> {{ r.phone }}</a
            >
          </div>
          <p>
            {{
              r.stageName ||
              (r.parentOrderId
                ? t("返修", "返修")
                : r.orderType === "CM"
                  ? "CM"
                  : r.orderType === "M"
                    ? "M"
                    : "P")
            }}
            ·
            <StatusTag :status="r.status">{{
              label(r.status, simple)
            }}</StatusTag>
          </p>
          <p v-if="r.blockedReason">{{ r.blockedReason }}</p>
          <div
            class="pair"
            :class="{ single: r.status === 'SUBMITTED' }"
            v-if="
              canExecute &&
              ['ASSIGNED', 'STARTED', 'SUBMITTED'].includes(r.status)
            "
          >
            <Completion
              v-if="r.status !== 'ASSIGNED'"
              :task="r"
              :simple="simple"
              @saved="
                current = undefined;
                run();
              "
            />
            <van-button
              type="primary"
              v-if="r.status === 'ASSIGNED'"
              :disabled="busy"
              @click="run(r.id, 'start')"
            >
              {{ t("开工", "開工") }}
            </van-button>
            <van-button
              v-if="r.status !== 'SUBMITTED'"
              type="default"
              :disabled="busy"
              @click="
                selected = r.id;
                reason = '';
                error = '';
                dialog = true;
              "
            >
              {{ t("受阻回排") }}
            </van-button>
          </div>
          <p role="alert" v-if="error">{{ label(error, simple) }}</p>
        </van-tab>
        <van-tab :title="t('物料与阶段', '物料與階段', 'Materials')"
          ><JobSummary :id="r.orderId" section="materials" :simple="simple"
        /></van-tab>
        <van-tab :title="t('已交单据', '已交單據', 'Reports')"
          ><JobSummary
            :id="r.orderId"
            section="docs"
            :tech="canExecute ? r.technicianId : undefined"
            :simple="simple"
        /></van-tab>
        <van-tab :title="t('车资与动态', '車資與動態', 'Activity')"
          ><JobSummary :id="r.orderId" section="activity" :simple="simple"
        /></van-tab> </van-tabs></template
  ></van-popup>
  <van-popup
    round
    v-model:show="dialog"
    :close-on-click-overlay="!busy"
    @close="error = ''"
  >
    <van-form @submit="run(selected, 'block')">
      <label
        >{{ t("受阻原因")
        }}<van-field
          type="textarea"
          :rules="[{ required: true }]"
          maxlength="4000"
          rows="4"
          v-model="reason"
        ></van-field>
      </label>
      <p role="alert" v-if="error">{{ label(error, simple) }}</p>
      <div class="line">
        <van-button
          type="default"
          native-type="button"
          class="secondary"
          :disabled="busy"
          @click="dialog = false"
        >
          {{ t("取消") }}</van-button><van-button
          type="primary"
          native-type="submit"
          :disabled="busy"
          >{{ t("确认回排", "確認回排") }}</van-button
        >
      </div>
    </van-form>
  </van-popup>
</template>
<style scoped>
.pair {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
  gap: 8px;
  margin-top: 12px;
  align-items: start;
}
.pair.single {
  grid-template-columns: 1fr;
}
.pair :deep(.van-button) {
  padding: 0 6px;
  min-width: 0;
}
.desk {
  padding: 14px;
  font-size: 14px;
}
.hero {
  background: linear-gradient(120deg, var(--ec-sidebar-bg), var(--ec-brand));
  padding: 10px 16px 20px;
  border-radius: 16px;
  color: white;
}
.hero strong {
  font-size: 18px;
}
.hero .van-button {
  background: none;
  border: 0;
  color: white;
  padding: 0;
}
.counts,
.quick {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  margin: 10px 0 16px;
}
.counts div {
  background: #ffffff12;
  border-radius: 10px;
  padding: 10px 12px;
  font-size: 12px;
  color: #d7eeea;
}
.counts b {
  display: block;
  color: white;
  font-size: 24px;
}
.quick {
  grid-template-columns: 1.2fr 1.2fr 1fr;
  margin-top: 0;
}
.quick .van-button {
  padding: 0 5px;
  font-size: 13px;
}
.van-search {
  padding: 12px 0;
}
.desk :deep(.van-search__content) {
  background: var(--ec-surface);
  border: 1px solid var(--ec-border);
}
.desk :deep(.van-tabs__nav) {
  border-radius: 10px;
}
.desk :deep(.van-tab--active) {
  color: var(--ec-brand-text);
  font-weight: 700;
}
.time {
  font-size: 18px;
  color: var(--ec-brand-text);
  font-variant-numeric: tabular-nums;
}
h3 {
  font-size: 18px;
}
section p {
  color: var(--ec-muted);
}

section {
  border-left: 3px solid var(--ec-brand);
  padding: 16px;
  margin: 12px 0;
}
section.alert {
  border-left-color: var(--ec-danger);
}
.line > label {
  flex: 1;
  min-width: 0;
}
.line:first-child > label {
  display: flex;
  align-items: center;
  white-space: nowrap;
  gap: 8px;
}
.line {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
h3,
p {
  margin: 10px 0;
}

section button {
  flex: 1;
}
a {
  display: inline-block;
  line-height: 44px;
  color: var(--ec-brand-text);
}
[role="alert"] {
  color: var(--ec-danger);
}
</style>
