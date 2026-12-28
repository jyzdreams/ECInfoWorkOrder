<script setup lang="ts">
import { t } from "../shared/preferences";
import { provide, watch, onMounted, ref, computed } from "vue";
import { api } from "../shared/api";
import { today, label, type Task } from "../shared/field";
import StatusTag from "../shared/StatusTag.vue";
import JobSummary from "../shared/JobSummary.vue";
import Completion from "./Completion.vue";
provide("draft-files", new Map());
const date = ref(today());
const props = defineProps<{
  simple: boolean;
  account: string;
  screen: number;
}>();

import { showToast, showConfirmDialog } from "vant";
const desk = ref<any>({}),
  pending = ref(0),
  drafts = ref<Task[]>([]),
  editing = ref<any>(),
  work = ref("");
const allTasks = ref<Task[]>([]),
  review = ref<any>(),
  start = ref(""),
  end = ref(""),
  why = ref(""),
  worker = ref<number>();
function branches(r: Task) {
  const ids = desk.value.branches || [],
    group = ids.find((x: any) => x.id === r.orderId)?.groupId;
  return group
    ? allTasks.value.filter(
        (t) =>
          t.orderId !== r.orderId &&
          ids.some((x: any) => x.groupId === group && x.id === t.orderId),
      )
    : [];
}
function prepare(item: any) {
  review.value = item;
  start.value = today() + "T09:00";
  end.value = today() + "T10:00";
  worker.value = undefined;
  why.value = "";
}
async function perform(path: string, body: any = {}) {
  if (busy.value) return;
  busy.value = true;
  const key = crypto.randomUUID();
  try {
    try {
      await api(path, "POST", body, key);
    } catch (e: any) {
      if (e.code !== "SCHEDULE_CONFLICT") throw e;
      const ok = await showConfirmDialog({
        title: t(
          "排期冲突，仍要派工？",
          "排期衝突，仍要派工？",
          "Schedule conflict. Proceed?",
        ),
        message: e.data.conflicts
          .map((x: any) => x.orderNo + " " + x.startAt)
          .join("\n"),
      })
        .then(() => true)
        .catch(() => false);
      if (!ok) return;
      await api(path, "POST", { ...body, confirmConflict: true }, key);
    }
    review.value = undefined;
    await refreshDesk();
    showToast(t("已保存", "已儲存", "Saved"));
  } catch {
    showToast(
      t(
        "操作失败，请检查时段和权限",
        "操作失敗，請檢查時段和權限",
        "Check time and permissions",
      ),
    );
  } finally {
    busy.value = false;
  }
}
function decide(approve: boolean) {
  const r = review.value;
  const times = { startAt: start.value, endAt: end.value };
  if (r.orderNo && r.orderType)
    return perform("work-orders/" + r.id + "/dispatches", {
      ...times,
      stageId: r.stageId,
      technicianId: worker.value,
    });
  return perform(
    "mobile/claims/" + r.id + "/review",
    approve ? { ...times, approve } : { approve, reason: why.value },
  );
}
async function refreshDesk() {
  const data = await api<any>("mobile/desk");
  desk.value = data;
  emit("desk", data);
  if (data.role === "TECH") {
    const [all, fares] = await Promise.all([
      api<Task[]>("dispatches"),
      api<{ history: { orderId: number }[] }>("travel-expenses/mine"),
    ]);
    allTasks.value = all;
    pending.value = new Set(
      all
        .filter(
          (r) =>
            ["STARTED", "SUBMITTED"].includes(r.status) &&
            !fares.history.some((f) => f.orderId === r.orderId),
        )
        .map((r) => r.orderId),
    ).size;
    drafts.value = all.filter((r) =>
      ["sr", "completion-paper"].some((k) =>
        localStorage.getItem(
          ["ec15", r.technicianId, r.orderNo, r.id, k].join(":"),
        ),
      ),
    );
  }
}
watch(
  () => props.screen,
  () => refreshDesk().catch(() => (error.value = "ERROR")),
);
const timeOf = (id: number) =>
  desk.value.times?.find((x: { id: number }) => x.id === id);
async function revise() {
  if (!work.value.trim() || busy.value) return;
  busy.value = true;
  try {
    const r = editing.value;
    await api("mobile/reports/" + r.entity + "/" + r.id, "POST", {
      work: work.value,
    });
    editing.value = undefined;
    await refreshDesk();
    showToast(t("已保存", "已儲存", "Saved"));
  } catch {
    showToast(t("保存失败", "儲存失敗", "Save failed"));
  } finally {
    busy.value = false;
  }
}
const rows = ref<Task[]>([]),
  busy = ref(false),
  error = ref(""),
  selected = ref(0),
  reason = ref(""),
  dialog = ref(false);
// [F14~F15/门禁5] 以香港业务日刷新本人任务，失败保留弹窗内容。
async function run(id?: number, action?: "confirm" | "arrive" | "block") {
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
        (action === "block" ? "dispatches/" : "mobile/tasks/") +
          id +
          "/" +
          action,
        "POST",
        action === "block" ? { reason: reason.value.trim() } : undefined,
      );
      dialog.value = false;
      if (action !== "confirm") current.value = undefined;
    }

    await refreshDesk();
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
    if (canRead.value) await run();
    else await refreshDesk();
  } catch {
    error.value = "ERROR";
  }
});
const canRead = ref(false),
  emit = defineEmits(["contracts", "travel", "role", "desk", "screen"]);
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
    <template v-if="screen === 4"
      ><h2>{{ t("草稿单据", "草稿單據", "Drafts") }} · {{ drafts.length }}</h2>
      <article v-for="r in drafts" :key="r.id">
        {{ r.orderNo
        }}<Completion
          :task="r"
          :simple="simple"
          @travel="emit('travel')"
          @saved="run()"
          @discard="refreshDesk()"
        />
      </article>
      <h2>
        {{ t("已提交", "已提交", "Submitted") }} ·
        {{ desk.documents?.length || 0 }}
      </h2>
      <article v-for="r in desk.documents">
        <b
          >{{
            r.entity === "service_reports"
              ? "SR"
              : t("完工纸", "完工紙", "Completion Paper")
          }}
          #{{ r.id }}</b
        >
        · {{ r.orderNo }}
        <p>
          {{ r.name }} {{ r.work }}
          {{ r.submittedAt?.slice(0, 16).replace("T", " ") }}
        </p>
        <van-button
          v-if="canExecute"
          size="small"
          @click="
            editing = r;
            work = r.work;
          "
          >{{ t("编辑报告", "編輯報告", "Edit report") }}</van-button
        >
      </article>
      <van-popup
        position="bottom"
        round
        style="padding: 18px"
        :show="!!editing"
        @click-overlay="editing = undefined"
        ><h3>{{ t("编辑报告", "編輯報告", "Edit report") }}</h3>
        <van-field
          type="textarea"
          maxlength="4000"
          v-model="work"
          :label="t('工作内容', '工作內容', 'Work')"
        /><van-button type="primary" block :loading="busy" @click="revise">{{
          t("保存修订", "儲存修訂", "Save revision")
        }}</van-button></van-popup
      ></template
    >
    <template v-else>
      <section v-if="desk.role === 'TL' && screen === 0">
        <h2>TL · {{ t("主管工作台", "主管工作台", "Supervisor") }}</h2>
        <h3>
          {{ t("待分派", "待分派", "Pending") }} · {{ desk.sources.length }}
        </h3>
        <p v-for="x in desk.sources">
          {{ x.sourceNo }} · {{ x.contractNo }}
          <van-button
            size="small"
            @click="perform('work-orders', { mrId: x.mrId, callId: x.callId })"
            >{{ t("处理", "處理", "Process") }}</van-button
          >
        </p>
        <details>
          <summary>{{ t("紧急派工", "緊急派工", "Urgent dispatch") }}</summary>
          <p
            v-for="o in desk.orders.filter(
              (x: any) =>
                !x.planId &&
                x.orderType !== 'CM' &&
                x.status !== 'COMPLETED' &&
                x.stageStatus !== 'DONE',
            )"
          >
            {{ o.orderNo }} · {{ o.stageName || o.customerName }}
            <van-button size="small" @click="prepare(o)">{{
              t("分派", "分派", "Assign")
            }}</van-button>
          </p>
        </details>
        <h3>
          {{ t("师傅申领审批", "師傅申領審批", "Claim approval") }} ·
          {{ desk.claims.length }}
        </h3>
        <p v-for="x in desk.claims">
          {{ x.orderNo }} · {{ x.name }}
          <van-button size="small" @click="prepare(x)">{{
            t("审批", "審批", "Review")
          }}</van-button>
        </p>
        <van-popup
          round
          position="bottom"
          :show="!!review"
          @click-overlay="review = undefined"
          style="padding: 18px"
          ><template v-if="review"
            ><h3>{{ review.orderNo }} {{ review.name }}</h3>
            <p v-if="review.photoWarning" role="alert">
              {{ t("不可拍照") }} · {{ review.photoWarning }}
            </p>
            <select v-if="review.orderType" v-model="worker">
              <option
                v-for="u in desk.techs"
                :disabled="u.onLeave || u.regionCode !== desk.profile.region"
                :value="u.id"
              >
                {{ u.displayName }} · {{ u.regionCode }} · {{ u.todayCount }}
              </option></select
            ><van-field
              type="datetime-local"
              v-model="start"
              :label="t('开始', '開始', 'Start')"
            /><van-field
              type="datetime-local"
              v-model="end"
              :label="t('结束', '結束', 'End')"
            /><van-button
              type="primary"
              block
              :disabled="
                !start ||
                !end ||
                start >= end ||
                (!!review.orderType && !worker)
              "
              @click="decide(true)"
              >{{ t("确认派工", "確認派工", "Assign") }}</van-button
            ><template v-if="!review.orderType"
              ><van-field
                v-model="why"
                :label="t('拒绝原因', '拒絕原因', 'Reason')"
              /><van-button
                block
                :disabled="!why.trim()"
                @click="decide(false)"
                >{{ t("不通过", "不通過", "Reject") }}</van-button
              ></template
            ></template
          ></van-popup
        >
        <h3>{{ t("师傅负载", "師傅負載", "Technician load") }}</h3>
        <p v-for="u in desk.techs">
          {{ u.displayName }} · {{ u.regionCode }} · {{ u.todayCount }}
        </p>
        <details>
          <summary>
            {{ t("工单进度", "工單進度", "Progress") }} ·
            {{ desk.orders.length }}
          </summary>
          <p v-for="o in desk.orders">
            {{ o.orderNo }} · {{ o.customerName }} ·
            {{ label(o.status, simple) }}
          </p>
        </details>
      </section>
      <section v-if="desk.role === 'CR'">
        <h2>CR · {{ t("客户关系", "客戶關係", "Customer relations") }}</h2>
        <van-button @click="emit('contracts')">{{
          t("客户及合同速查", "客戶及合同速查", "Customer & contract")
        }}</van-button><van-button @click="emit('screen', 4)"
          >{{ t("报告进度", "報告進度", "Reports") }} ·
          {{ desk.documents.length }}</van-button
        >
        <h3>CALL · {{ desk.calls.length }}</h3>
        <article v-for="x in desk.calls">
          {{ x.callNo }} · {{ x.customer }}
          <p>{{ x.description }}</p>
        </article>
      </section>
      <template v-if="canRead">
        <div class="hero" v-if="screen === 0">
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
        <div class="quick" v-if="canExecute && screen === 0">
          <van-button @click="emit('screen', 4)"
            >{{ t("草稿单据", "草稿單據", "Drafts") }}
            {{ drafts.length }}</van-button
          ><van-button
            @click="
              rows.length
                ? ((current = rows[0]), (pane = 1))
                : emit('screen', 3)
            "
            >{{ t("材料记录", "材料記錄", "Materials") }}</van-button
          ><van-button @click="emit('travel')"
            >{{ t("待填报", "待填報", "Pending") }} {{ pending }}
            {{ t("笔车资", "筆車資", "fares") }}</van-button
          >
        </div>
        <details
          v-if="canExecute && (desk.available?.length || desk.claims?.length)"
        >
          <summary>{{ t("工单申领", "工單申領", "Job claims") }}</summary>
          <p v-for="o in desk.available">
            {{ o.orderNo }} {{ o.urgent ? t("紧急", "緊急", "Urgent") : "" }}
            <van-button
              size="small"
              @click="perform('mobile/claims/' + o.id)"
              >{{ t("申领", "申領", "Claim") }}</van-button
            >
          </p>
          <p v-for="o in desk.claims">
            {{ o.orderNo }} ·
            {{
              o.decision === "PENDING"
                ? t("待审批", "待審批", "Pending")
                : o.decision === "APPROVED"
                  ? t("已批准", "已批准", "Approved")
                  : t("未通过", "未通過", "Rejected")
            }}
            {{ o.reason }}
          </p>
        </details>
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
          <p v-if="timeOf(r.id)">
            {{ t("接单", "接單", "Accepted") }}
            {{ timeOf(r.id).confirmedAt?.slice(0, 16).replace("T", " ") }} ·
            {{ t("到场", "到場", "Arrived") }}
            {{ timeOf(r.id).arrivedAt?.slice(0, 16).replace("T", " ") || "—" }}
          </p>
          <section v-if="branches(r).length">
            <h4>M + P · {{ t("关联任务", "關聯任務", "Related jobs") }}</h4>
            <van-button
              block
              v-for="x in branches(r)"
              @click.stop="
                current = x;
                pane = 0;
              "
              >{{ x.orderType === "M" ? "M" : "P" }} · {{ x.orderNo }} ·
              {{ label(x.status, simple) }}</van-button
            >
          </section>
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
          <van-button block size="small">{{
            t("任务详情", "任務詳情", "Task details")
          }}</van-button>
        </section></template
      ></template
    >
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
          <p v-if="timeOf(r.id)">
            {{ t("接单", "接單", "Accepted") }}
            {{ timeOf(r.id).confirmedAt?.slice(0, 16).replace("T", " ") }} ·
            {{ t("到场", "到場", "Arrived") }}
            {{ timeOf(r.id).arrivedAt?.slice(0, 16).replace("T", " ") || "—" }}
          </p>
          <section v-if="branches(r).length">
            <h4>M + P · {{ t("关联任务", "關聯任務", "Related jobs") }}</h4>
            <van-button
              block
              v-for="x in branches(r)"
              @click.stop="
                current = x;
                pane = 0;
              "
              >{{ x.orderType === "M" ? "M" : "P" }} · {{ x.orderNo }} ·
              {{ label(x.status, simple) }}</van-button
            >
          </section>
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
              @travel="emit('travel')"
              @saved="
                current = undefined;
                run();
              "
            />
            <van-button
              type="primary"
              v-if="r.status === 'ASSIGNED'"
              :disabled="busy"
              @click="
                run(r.id, timeOf(r.id)?.confirmedAt ? 'arrive' : 'confirm')
              "
            >
              {{
                timeOf(r.id)?.confirmedAt
                  ? t("记录到场", "記錄到場", "Record arrival")
                  : t("确认接单", "確認接單", "Accept job")
              }}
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
.desk article {
  display: block;
  overflow-wrap: anywhere;
  padding: 14px;
  background: var(--van-background-2);
  margin: 10px 0;
  border-radius: 12px;
}
.desk summary {
  padding: 10px 0;
  font-weight: bold;
}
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
