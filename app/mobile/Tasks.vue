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
const urgentOrders = computed(() =>
  (desk.value.orders || []).filter(
    (x: any) =>
      !x.planId &&
      x.orderType !== "CM" &&
      x.status !== "COMPLETED" &&
      x.stageStatus !== "DONE",
  ),
);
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
  if (data.role !== "TECH") emit("desk", data);
  if (data.role === "TECH") {
    const [all, fares] = await Promise.all([
      api<Task[]>("dispatches"),
      api<{
        history: {
          orderId: number;
          id: number;
          prevId?: number;
          amount: number;
          createdAt: string;
        }[];
      }>("travel-expenses/mine"),
    ]);
    allTasks.value = all;
    fareOrders.value = new Set(fares.history.map((x) => x.orderId));
    pending.value = new Set(
      all
        .filter(
          (r) =>
            ["STARTED", "SUBMITTED"].includes(r.status) &&
            !fares.history.some((f) => f.orderId === r.orderId),
        )
        .map((r) => r.orderId),
    ).size;
    const month = today().slice(0, 7);
    const replaced = new Set(fares.history.map((x) => x.prevId));
    const completed = new Set(
      all
        .filter(
          (r) =>
            done(r) &&
            data.documents.some(
              (d: any) =>
                d.orderNo === r.orderNo && d.submittedAt.startsWith(month),
            ),
        )
        .map((r) => r.orderId),
    ).size;
    emit("desk", {
      ...data,
      pending: pending.value,
      completed,
      fares: fares.history
        .filter((x) => !replaced.has(x.id) && x.createdAt.startsWith(month))
        .reduce((n, x) => n + Number(x.amount), 0)
        .toFixed(2),
    });
    if (props.screen === 4) void signatures(desk.value, all);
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
    reportVersion.value++;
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
      if (action === "block") current.value = undefined;
    }

    await refreshDesk();
    if (current.value && (action === "confirm" || action === "arrive")) {
      const latest = allTasks.value.find((x) => x.id === id);
      if (latest) current.value = latest;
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
const reportVersion = ref(0),
  fareVersion = ref(0);
function transport(mode: string) {
  return (
    (
      {
        TAXI: t("出租车", "的士", "Taxi"),
        BUS: t("公共交通", "公共交通", "Transit"),
        VAN: t("公司车", "公司車", "Company van"),
        MTR: t("地铁", "地鐵", "Metro"),
      } as Record<string, string>
    )[mode] || t("其他", "其他", "Other")
  );
}
function regionName(code?: string) {
  if (!code) return "—";
  return (
    (
      {
        HK: t("香港", "香港", "Hong Kong"),
        KLN: t("九龙", "九龍", "Kowloon"),
        NT: t("新界", "新界", "New Territories"),
      } as Record<string, string>
    )[code] || t("其他区域", "其他區域", "Other region")
  );
}
type Snapshot = {
  materials: { name: string; model: string; qty: number }[];
  stages: { name: string; status: string }[];
  serviceReports: { id: number }[];
  completionPaper?: { id: number };
  travelExpenses: {
    transportMode: string;
    amount: number;
    remark?: string;
    prevId?: number;
    id: number;
  }[];
  history: { time: string; operator: string; action: string }[];
};
const snapshot = ref<Snapshot>(),
  loadFailed = ref(false);
watch([current, fareVersion, reportVersion], async ([task], _, cleanup) => {
  let stale = false;
  cleanup(() => {
    stale = true;
  });
  snapshot.value = undefined;
  loadFailed.value = false;
  if (!task) return;
  try {
    const data = await api<Snapshot>(
      "work-orders/" + task.orderId + "/summary",
    );
    if (!stale) snapshot.value = data;
  } catch {
    if (!stale) loadFailed.value = true;
  }
});
const latestFares = computed(
  () =>
    snapshot.value?.travelExpenses.filter(
      (e) => !snapshot.value?.travelExpenses.some((x) => x.prevId === e.id),
    ) || [],
);
function activity(key: string) {
  return (
    (
      {
        VISIT_ASSIGN: t("保养派工", "保養派工", "Visit assigned"),
        ORDER_CREATE: t("建立工单", "建立工單", "Order created"),
        DISPATCH: t("派工", "派工", "Dispatched"),
        START: t("开工", "開工", "Started"),
        SR_SUBMIT: t("服务单提交", "服務單提交", "Service report submitted"),
        CP_SUBMIT: t("完工纸提交", "完工紙提交", "Completion paper submitted"),
        BLOCK: t("受阻回排", "受阻回排", "Blocked"),
      } as Record<string, string>
    )[key] || t("工单更新", "工單更新", "Order updated")
  );
}
const fareOrders = ref(new Set<number>());
const stamp = (value?: string) => value?.slice(0, 16).replace("T", " ") || "—";
const steps = computed(() => [
  t("待接单", "待接單", "Pending"),
  t("已接单", "已接單", "Accepted"),
  t("已到场", "已到場", "Arrived"),
  t("施工填报", "施工填報", "Report"),
  t("已完工", "已完工", "Done"),
]);
function step(r: Task) {
  if (done(r)) return 4;
  if (r.status === "STARTED")
    return drafts.value.some((d) => d.id === r.id) ? 3 : 2;
  return timeOf(r.id)?.confirmedAt ? 1 : 0;
}
function category(r: Task) {
  if (r.parentOrderId) return t("返修", "返修", "Follow-up repair");
  if (r.orderType === "M") return t("保养", "保養", "Maintenance");
  if (r.orderType === "CM")
    return t("紧急维修", "緊急維修", "Emergency repair");
  if (r.orderType === "P_INSTANT")
    return t("即时维修", "即時維修", "Instant repair");
  return /安裝|安装|install/i.test(r.stageName || "")
    ? t("安装", "安裝", "Installation")
    : t("维修", "維修", "Repair");
}
const unreleased = (r: Task) =>
  !!r.stageId &&
  !["RELEASED", "IN_PROGRESS", "DONE", "COMPLETED"].includes(
    r.stageStatus || "",
  );
const reportsFor = (r: Task) =>
  docs.value.filter((d) => d.orderNo === r.orderNo);
const canAct = (r: Task) =>
  canExecute.value &&
  (["ASSIGNED", "STARTED"].includes(r.status) ||
    (r.status === "SUBMITTED" &&
      r.orderStatus !== "COMPLETED" &&
      ["P_NORMAL", "P_INSTANT"].includes(r.orderType)));
function focusMaterials() {
  if (pane.value === 1)
    document
      .querySelector(".execution .materials")
      ?.scrollIntoView({ block: "start" });
}
const touch = ref(0);
function dismiss(e: TouchEvent) {
  if (e.changedTouches[0].clientY - touch.value > 55) current.value = undefined;
}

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
  (desk.value.role === "TECH" ? allTasks.value : rows.value).filter((r) =>
    [r.customerName, r.contractNo, r.orderNo, r.address]
      .join(" ")
      .toLowerCase()
      .includes(query.value.trim().toLowerCase()),
  ),
);
const phase = (r: Task) => (done(r) ? 3 : r.status === "STARTED" ? 2 : 1);
const groups = computed(() => [
  [...matches.value].sort((a, b) => Number(done(a)) - Number(done(b))),
  ...[1, 2, 3].map((i) => matches.value.filter((r) => phase(r) === i)),
]);
const displayed = computed(() =>
  props.screen === 0
    ? [...rows.value]
        .sort((a, b) => Number(done(a)) - Number(done(b)))
        .slice(0, 3)
    : groups.value[tab.value],
);
function showTasks(index: number) {
  query.value = "";
  tab.value = index;
  calendar.value = false;
  emit("screen", 3);
}
const captions = computed(() => [
  t("全部", "全部", "All"),
  t("待处理", "待處理", "Pending"),
  t("进行中", "進行中", "Active"),
  t("已完成", "已完成", "Done"),
]);
const draftMode = ref(false),
  kind = ref(0),
  viewing = ref<any>();
const isSR = (d: any) => d.entity === "service_reports";
const docName = (d: any) =>
  isSR(d)
    ? t("服务单 SR", "服務單 SR", "Service report")
    : t("完工纸", "完工紙", "Completion paper");
const docs = computed<any[]>(() => desk.value.documents || []);
const visibleDocs = computed(() =>
  docs.value.filter((d) => !kind.value || kind.value === (isSR(d) ? 1 : 2)),
);
const draftKind = (r: Task) =>
  localStorage.getItem(
    ["ec15", r.technicianId, r.orderNo, r.id, "sr"].join(":"),
  )
    ? 1
    : 2;
const visibleDrafts = computed(() =>
  drafts.value.filter((r) => !kind.value || kind.value === draftKind(r)),
);
const customer = (d: any) =>
  d.name ||
  allTasks.value.find((x) => x.orderNo === d.orderNo)?.customerName ||
  d.orderNo;
async function signatures(data: any, all: Task[]) {
  const orders = new Map(all.map((x) => [x.orderNo, x.orderId]));
  const ids = [
    ...new Set<number>(
      data.documents.map((d: any) => orders.get(d.orderNo)).filter(Boolean),
    ),
  ];
  async function worker() {
    while (ids.length && desk.value === data && props.screen === 4) {
      const id = ids.shift();
      try {
        const summary = await api<any>("work-orders/" + id + "/summary");
        if (desk.value !== data) return;
        for (const d of docs.value.filter(
          (d) => orders.get(d.orderNo) === id,
        )) {
          const item = isSR(d)
            ? summary.serviceReports.find((x: any) => x.id === d.id)
            : summary.completionPaper;
          if (item?.id === d.id) d.missing = item.missingSignature;
        }
      } catch {
        /* unavailable summaries keep an explicit unknown status */
      }
    }
  }
  await Promise.all([worker(), worker(), worker()]);
}
watch(
  () => props.screen,
  (n) => {
    if (n !== 4) {
      draftMode.value = false;
      kind.value = 0;
      viewing.value = undefined;
    }
  },
);
</script>
<template>
  <div class="desk">
    <template v-if="screen === 4"
      ><div class="segments">
        <button :aria-pressed="!draftMode" @click="draftMode = false">
          {{ t("已提交单据", "已提交單據", "Submitted") }} ({{
            docs.length
          }})</button
        ><button :aria-pressed="draftMode" @click="draftMode = true">
          {{ t("草稿箱", "草稿箱", "Drafts") }} ({{ drafts.length }})
        </button>
      </div>
      <div class="filters">
        <button
          v-for="(name, i) in [
            captions[0],
            t('服务单 SR', '服務單 SR', 'Service SR'),
            t('完工纸', '完工紙', 'Completion paper'),
          ]"
          :aria-pressed="kind === i"
          @click="kind = i"
        >
          {{ name }}
        </button>
      </div>
      <van-empty
        v-if="!(draftMode ? visibleDrafts : visibleDocs).length"
        :description="
          draftMode
            ? t(
                '暂无草稿，未完成的单据会保存在这里',
                '暫無草稿，未完成的單據會保存在這裡',
                'No drafts yet. Unfinished reports appear here.',
              )
            : t('暂无已提交单据', '暫無已提交單據', 'No submitted reports')
        "
        ><van-button round type="primary" @click="emit('screen', 3)">{{
          t("前往任务页", "前往任務頁", "Go to tasks")
        }}</van-button></van-empty
      >
      <template v-if="draftMode"
        ><article v-for="r in visibleDrafts" :key="r.id">
          <strong>{{ r.customerName }}</strong>
          <p>
            {{
              draftKind(r) === 1
                ? "SR"
                : t("完工纸", "完工紙", "Completion paper")
            }}
            · {{ r.orderNo }}
          </p>
          <Completion
            :task="r"
            :simple="simple"
            @travel="emit('travel')"
            @saved="run()"
            @discard="refreshDesk()"
          /></article
      ></template>
      <template v-else
        ><article
          class="report"
          v-for="r in visibleDocs"
          :key="r.entity + r.id"
        >
          <div class="line">
            <b
              ><span :class="{ paper: !isSR(r) }">{{ docName(r) }}</span>
              {{
                r.number ||
                (isSR(r) ? "SR-" : "WG-") + String(r.id).padStart(6, "0")
              }}</b
            ><small :class="{ warn: r.missing }">{{
              r.missing === true
                ? t("待补签", "待補簽", "Unsigned")
                : r.missing === false
                  ? t("已签署", "已簽署", "Signed")
                  : t("签署待核实", "簽署待核實", "Unverified")
            }}</small>
          </div>
          <h3>{{ customer(r) }}</h3>
          <p>{{ r.orderNo }}</p>
          <p>
            <van-icon name="clock-o" />
            {{ r.submittedAt?.slice(0, 16).replace("T", " ") }}
          </p>
          <footer>
            <van-button round @click="viewing = r">{{
              t("查看详情", "查看詳情", "Details")
            }}</van-button><van-button
              round
              type="primary"
              v-if="canExecute"
              @click="
                editing = r;
                work = r.work;
              "
              >{{ t("编辑报告", "編輯報告", "Edit report") }}</van-button
            >
          </footer>
        </article></template
      >
    </template>
    <template v-else>
      <section v-if="desk.role === 'TL' && screen === 0">
        <h2>{{ t("主管工作台", "主管工作台", "Supervisor workspace") }}</h2>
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
        <p v-if="!desk.sources?.length" class="empty-copy">
          {{
            t("暂无待分派工单", "暫無待分派工單", "No work orders to assign")
          }}
        </p>
        <details>
          <summary>{{ t("紧急派工", "緊急派工", "Urgent dispatch") }}</summary>
          <p v-for="o in urgentOrders">
            {{ o.orderNo }} · {{ o.stageName || o.customerName }}
            <van-button size="small" @click="prepare(o)">{{
              t("分派", "分派", "Assign")
            }}</van-button>
          </p>
          <p v-if="!urgentOrders.length" class="empty-copy">
            {{ t("暂无待派工单", "暫無待派工單", "No urgent work orders") }}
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
        <p v-if="!desk.claims?.length" class="empty-copy">
          {{ t("暂无待审批申领", "暫無待審批申領", "No claims to review") }}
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
            <label v-if="review.orderType" class="required-select">
              {{ t("施工师傅", "施工師傅", "Technician") }}
              <span class="required-mark" aria-hidden="true">*</span>
              <select v-model="worker">
                <option disabled :value="undefined">
                  {{ t("请选择", "請選擇", "Choose") }}
                </option>
                <option
                  v-for="u in desk.techs"
                  :disabled="u.onLeave || u.regionCode !== desk.profile.region"
                  :value="u.id"
                >
                  {{ u.displayName }} · {{ regionName(u.regionCode) }} ·
                  {{ u.todayCount }}
                </option>
              </select>
            </label>
            <van-field
              type="datetime-local"
              v-model="start"
              required
              :label="t('开始', '開始', 'Start')"
            /><van-field
              type="datetime-local"
              v-model="end"
              required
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
                required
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
          {{ u.displayName }} · {{ regionName(u.regionCode) }} ·
          {{ u.todayCount }}
        </p>
        <p v-if="!desk.techs?.length" class="empty-copy">
          {{ t("暂无师傅数据", "暫無師傅資料", "No technician data") }}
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
          <p v-if="!desk.orders?.length" class="empty-copy">
            {{ t("暂无工单进度", "暫無工單進度", "No work order progress") }}
          </p>
        </details>
      </section>
      <section v-if="desk.role === 'CR'">
        <h2>{{ t("客户关系工作台", "客戶關係工作台", "Customer relations") }}</h2>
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
        <p v-if="!desk.calls?.length" class="empty-copy">
          {{
            t("暂无待跟进来电", "暫無待跟進來電", "No calls to follow up")
          }}
        </p>
      </section>
      <template v-if="canRead">
        <div class="hero" v-if="screen === 0">
          <div class="line">
            <strong
              ><van-icon name="user-circle-o" />
              {{ desk.profile?.name || account }}</strong
            ><van-button size="small" @click="calendar = !calendar"
              >{{ date }} · {{ regionName(desk.profile?.region) }}
              <van-icon name="arrow-down"
            /></van-button>
          </div>
          <div class="counts">
            <button v-for="i in [1, 2, 3]" @click="showTasks(i)">
              {{ i === 1 ? t("待开工", "待開工", "Pending") : captions[i]
              }}<b>{{ rows.filter((r) => phase(r) === i).length }}</b>
            </button>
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
        <div class="line" v-if="calendar && screen === 0">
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
        <div class="shortcuts" v-if="screen === 0">
          <button v-if="canExecute" @click="emit('travel')">
            <van-icon name="balance-o" :badge="pending || undefined" />{{
              t("车资报销", "車資報銷", "Fares")
            }}
          </button>
          <button
            @click="
              draftMode = true;
              emit('screen', 4);
            "
          >
            <van-icon name="edit" :badge="drafts.length || undefined" />{{
              t("草稿单据", "草稿單據", "Drafts")
            }}
          </button>
          <button
            @click="
              rows.length
                ? ((current = rows[0]), (pane = 1))
                : emit('screen', 3)
            "
          >
            <van-icon name="goods-collect-o" />{{
              t("材料记录", "材料記錄", "Materials")
            }}
          </button>
          <button @click="emit('contracts')">
            <van-icon name="description-o" />{{
              t("合同查约", "合同查約", "Contracts")
            }}
          </button>
        </div>
        <van-search
          v-else
          v-model="query"
          shape="round"
          background="transparent"
          :placeholder="
            t('搜索客户、地址、合同或工单', '搜尋客戶、地址、合同或工單')
          "
        />
        <div class="line today" v-if="screen === 0">
          <strong>{{
            date === today() ? t("今日任务", "今日任務", "Today's tasks") : date
          }}</strong><button @click="showTasks(0)">
            {{ t("查看全部", "查看全部", "View all") }}
            <van-icon name="arrow" />
          </button>
        </div>
        <van-tabs
          v-else
          v-model:active="tab"
          color="var(--ec-brand)"
          :ellipsis="false"
          ><van-tab
            v-for="(name, i) in captions"
            :key="i"
            :title="name + ' (' + groups[i].length + ')'"
        /></van-tabs>
        <p role="alert" v-if="error">{{ label(error, simple) }}</p>
        <p v-else-if="!busy && !displayed.length">
          {{
            screen === 0
              ? t("当天暂无任务", "當天暫無任務")
              : t("暂无匹配任务", "暫無符合的任務", "No matching tasks")
          }}
        </p>
        <section
          :class="{
            alert: r.status === 'BLOCKED_REQUEUE' || r.priority === 'URGENT',
          }"
          v-for="r in displayed"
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
              r.stageStatus ? label(r.stageStatus, simple) : category(r)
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
            <h4>
              {{
                t(
                  "保养 + 维修 · 关联任务",
                  "保養 + 維修 · 關聯任務",
                  "Maintenance + repair · Related jobs",
                )
              }}
            </h4>
            <van-button
              block
              v-for="x in branches(r)"
              @click.stop="
                current = x;
                pane = 0;
              "
              >{{ category(x) }} · {{ x.orderNo }} ·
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
            {{ r.stageName || category(r) }}
            ·
            <StatusTag :status="r.status">{{
              label(r.status, simple)
            }}</StatusTag>
          </p>
          <p v-if="r.blockedReason">{{ r.blockedReason }}</p>
          <van-button
            v-if="canExecute && r.status === 'ASSIGNED'"
            type="primary"
            block
            :disabled="busy"
            @click.stop="
              run(r.id, timeOf(r.id)?.confirmedAt ? 'arrive' : 'confirm')
            "
            >{{
              timeOf(r.id)?.confirmedAt
                ? t("记录到场", "記錄到場", "Record arrival")
                : t("确认接单", "確認接單", "Accept job")
            }}</van-button
          >
          <div v-else-if="canExecute && r.status === 'STARTED'" @click.stop>
            <Completion
              compact
              :task="r"
              :simple="simple"
              @saved="run()"
              @travel="emit('travel')"
            />
          </div>
          <van-button v-else block size="small">{{
            t("任务详情", "任務詳情", "Task details")
          }}</van-button>
        </section>
        <details
          v-if="
            screen === 0 &&
            canExecute &&
            (desk.available?.length || desk.claims?.length)
          "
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
      </template></template
    >
  </div>
  <van-popup
    position="bottom"
    round
    closeable
    :show="!!viewing"
    @close="viewing = undefined"
    ><template v-if="viewing"
      ><h3>{{ docName(viewing) }} · {{ customer(viewing) }}</h3>
      {{ viewing.orderNo }}
      <p>{{ viewing.work }}</p>
      <p>
        {{ viewing.submittedAt?.slice(0, 16).replace("T", " ") }}
      </p></template
    ></van-popup
  >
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
  >
  <van-popup
    class="execution"
    position="bottom"
    round
    closeable
    :show="!!current"
    @close="current = undefined"
    @opened="focusMaterials"
  >
    <template v-for="r in current ? [current] : []" :key="r.id">
      <div
        class="sheet-head"
        @touchstart="touch = $event.touches[0].clientY"
        @touchend="dismiss"
      >
        <i class="handle"></i><strong>{{ r.orderNo }}</strong>
        <div>
          <span
            class="type-pill"
            :class="{ urgent: r.priority === 'URGENT' || r.orderType === 'CM' }"
            >{{ category(r) }}</span><StatusTag :status="r.status">{{
            r.status === "ASSIGNED" ? steps[step(r)] : label(r.status, simple)
          }}</StatusTag>
        </div>
      </div>
      <div class="sheet-body">
        <ol class="steps">
          <li
            v-for="(name, i) in steps"
            :class="{ passed: i <= step(r), now: i === step(r) }"
          >
            <b
              ><van-icon v-if="i < step(r)" name="success" /><template v-else>{{
                i + 1
              }}</template></b
            >{{ name }}
          </li>
        </ol>
        <div class="panel">
          <div v-if="r.photoWarning" class="danger">
            <van-icon name="warning-o" /> {{ t("不可拍照") }} ·
            {{ r.photoWarning }}
          </div>
          <h3>
            <van-icon name="location-o" />{{
              t("客户与现场资讯", "客戶與現場資訊", "Customer & site")
            }}
          </h3>
          <strong>{{ r.customerName }}</strong>
          <dl>
            <dt>{{ t("合同号", "合約編號", "Contract") }}</dt>
            <dd>{{ r.contractNo }}</dd>
            <dt>{{ t("计划时段", "計劃時段", "Schedule") }}</dt>
            <dd>{{ stamp(r.startAt) }} – {{ r.endAt.slice(11, 16) }}</dd>
            <dt>{{ t("现场地址", "現場地址", "Address") }}</dt>
            <dd><van-icon name="location-o" /> {{ r.address || "—" }}</dd>
            <dt>{{ t("联系人", "聯絡人", "Contact") }}</dt>
            <dd>
              {{ r.contact || "—" }}
              <a v-if="r.phone" :href="'tel:' + r.phone.replace(/[^+0-9]/g, '')"
                ><van-icon name="phone-o" /> {{ r.phone }}</a
              >
            </dd>
            <dt>{{ t("问题描述", "問題描述", "Problem") }}</dt>
            <dd>{{ r.problem || "—" }}</dd>
            <dt>{{ t("派工备注", "派工備註", "Dispatch note") }}</dt>
            <dd>
              {{ (r as Task & { dispatchNote?: string }).dispatchNote || "—" }}
            </dd>
          </dl>
          <p v-if="r.paidOnSite">
            {{ t("已现场收款 · 免二次收款", "已現場收款 · 免二次收款") }}
          </p>
          <p class="danger" v-if="r.blockedReason">{{ r.blockedReason }}</p>
          <section v-if="branches(r).length">
            <h4>
              {{
                t(
                  "保养 + 维修 · 关联任务",
                  "保養 + 維修 · 關聯任務",
                  "Maintenance + repair · Related jobs",
                )
              }}
            </h4>
            <van-button
              block
              v-for="x in branches(r)"
              @click.stop="
                current = x;
                pane = 0;
              "
              >{{ category(x) }} · {{ x.orderNo }} ·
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
        </div>
        <div class="panel materials">
          <h3>
            <van-icon name="goods-collect-o" />{{
              t("施工阶段与物料清单", "施工階段與物料清單", "Stage & materials")
            }}
          </h3>
          <div class="line">
            <b>{{ r.stageName || category(r) }}</b><small
              v-if="r.stageId"
              :class="{ danger: unreleased(r) }"
              >{{
                unreleased(r)
                  ? label("NOT_RELEASED", simple)
                  : label(r.stageStatus!, simple)
              }}</small
            >
          </div>
          <p v-if="!snapshot">
            {{ loadFailed ? t("读取失败", "讀取失敗", "Unable to load") : "…" }}
          </p>
          <template v-else
            ><p
              v-for="stage in snapshot.stages.filter(
                (x) => x.name !== r.stageName,
              )"
            >
              {{ stage.name }} · {{ label(stage.status, simple) }}
            </p>
            <p v-if="!snapshot.materials.length">
              {{ t("本单暂无物料", "本單暫無物料", "No materials listed") }}
            </p>
            <p class="line" v-for="item in snapshot.materials">
              <span>{{ item.name }} {{ item.model }}</span
              ><b>× {{ item.qty }}</b>
            </p></template
          >
        </div>
        <div class="panel">
          <h3>
            <van-icon name="records-o" />{{
              t("已交单据与报告", "已交單據與報告", "Submitted reports")
            }}
          </h3>
          <div class="line" v-for="d in reportsFor(r)">
            <button @click="viewing = d">
              {{ docName(d) }} #{{ d.id }} ·
              {{ t("查看详情", "查看詳情", "Details") }}</button
            ><button
              v-if="canExecute"
              @click="
                editing = d;
                work = d.work;
              "
            >
              {{ t("编辑报告", "編輯報告", "Edit") }}
            </button>
          </div>
          <p v-if="!reportsFor(r).length && canExecute">
            {{
              t(
                "暂无本人提交的报告",
                "暫無本人提交的報告",
                "No reports submitted by you",
              )
            }}
          </p>
          <JobSummary
            v-if="snapshot?.serviceReports.length || snapshot?.completionPaper"
            :key="reportVersion"
            :id="r.orderId"
            section="docs"
            :tech="canExecute ? r.technicianId : undefined"
            :simple="simple"
          />
        </div>
        <div class="panel">
          <h3>
            <van-icon name="balance-o" />{{
              t("车资与流转动态", "車資與流轉動態", "Travel & activity")
            }}
          </h3>
          <p v-if="snapshot && !latestFares.length">
            {{ t("暂无车资记录", "暫無車資記錄", "No travel expenses") }}
          </p>
          <p v-for="e in latestFares">
            {{ transport(e.transportMode) }} · HK$ {{ e.amount.toFixed(2) }}
            {{ e.remark }}
          </p>
          <Completion
            v-if="
              canExecute &&
              ['STARTED', 'SUBMITTED'].includes(r.status) &&
              !fareOrders.has(r.orderId)
            "
            expense-only
            :task="r"
            :simple="simple"
            @saved="
              fareVersion++;
              refreshDesk();
            "
          />
          <dl class="timeline">
            <dt>{{ t("接单", "接單", "Accepted") }}</dt>
            <dd>{{ stamp(timeOf(r.id)?.confirmedAt) }}</dd>
            <dt>{{ t("到场", "到場", "Arrival") }}</dt>
            <dd>{{ stamp(timeOf(r.id)?.arrivedAt) }}</dd>
            <dt>{{ t("完工交单", "完工交單", "Submitted") }}</dt>
            <dd>{{ done(r) ? stamp(reportsFor(r)[0]?.submittedAt) : "—" }}</dd>
          </dl>
          <details v-if="snapshot?.history.length">
            <summary>{{ t("更多动态", "更多動態", "More activity") }}</summary>
            <p v-for="e in snapshot.history">
              {{ stamp(e.time) }} · {{ e.operator }} · {{ activity(e.action) }}
            </p>
          </details>
        </div>
      </div>
      <div class="dock" v-if="canAct(r)">
        <p v-if="error" role="alert">{{ label(error, simple) }}</p>
        <van-button
          v-if="r.status !== 'SUBMITTED'"
          :disabled="busy"
          @click="
            selected = r.id;
            reason = '';
            error = '';
            dialog = true;
          "
          >{{ t("受阻回排") }}</van-button
        >
        <van-button
          type="primary"
          v-if="r.status === 'ASSIGNED'"
          :disabled="busy || unreleased(r)"
          @click="run(r.id, timeOf(r.id)?.confirmedAt ? 'arrive' : 'confirm')"
          >{{
            timeOf(r.id)?.confirmedAt
              ? t("记录到场", "記錄到場", "Record arrival")
              : t("确认接单", "確認接單", "Accept job")
          }}</van-button
        >
        <Completion
          v-else
          :task="r"
          :simple="simple"
          @travel="
            current = undefined;
            emit('travel');
          "
          @saved="
            current = undefined;
            run();
          "
        />
      </div> </template
  ></van-popup>
  <van-popup
    round
    v-model:show="dialog"
    :close-on-click-overlay="!busy"
    @close="error = ''"
  >
    <van-form @submit="run(selected, 'block')">
      <label
        >{{ t("受阻原因", "受阻原因", "Block reason") }}<span
          class="required-mark"
          aria-hidden="true"
          >*</span
        ><van-field
          type="textarea"
          required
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
.desk {
  padding: 14px;
  font-size: 14px;
  width: 100%;
  min-width: 0;
  box-sizing: border-box;
}
.desk * {
  min-width: 0;
  box-sizing: border-box;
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
.counts button {
  border: none;
  cursor: pointer;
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
  flex-wrap: wrap;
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

.shortcuts,
.segments,
.filters,
.report footer {
  display: flex;
  gap: 8px;
}
.filters {
  flex-wrap: wrap;
}
.filters button {
  max-width: 100%;
  overflow-wrap: anywhere;
}
.empty-copy {
  color: var(--ec-muted);
}
.required-mark {
  color: var(--ec-danger);
  font-weight: 700;
  margin-left: 3px;
}
:global(html.dark) .required-mark {
  color: #ff8585;
}
.required-select {
  display: block;
  margin: 8px 0;
  color: var(--ec-ink);
}
.required-select select {
  display: block;
  width: 100%;
  max-width: 100%;
  min-height: 44px;
  margin-top: 6px;
  padding: 8px 10px;
  border: 1px solid var(--ec-border);
  border-radius: 8px;
  color: var(--ec-ink);
  background: var(--ec-surface);
  font: inherit;
}
.shortcuts {
  margin: 18px 0;
  justify-content: space-around;
}
.shortcuts button,
.filters button,
.segments button {
  border: 0;
  background: none;
  color: var(--ec-ink);
  font-size: 13px;
  padding: 0;
  cursor: pointer;
}
.shortcuts button {
  display: grid;
  justify-items: center;
  gap: 7px;
  flex: 1;
}
.shortcuts .van-icon {
  display: grid;
  place-items: center;
  width: 48px;
  height: 48px;
  border-radius: 16px;
  font-size: 25px;
  color: var(--ec-brand-text);
  background: var(--ec-surface);
  box-shadow: 0 3px 10px #123b5210;
}
.shortcuts button:nth-child(2) .van-icon {
  color: #497ed8;
}
.shortcuts button:nth-child(3) .van-icon {
  color: #cf8327;
}
.shortcuts button:last-child .van-icon {
  color: #8a64cf;
}
.desk > details {
  font-size: 13px;
  color: var(--ec-muted);
  margin-bottom: 6px;
}
.desk > section,
.segments,
.report {
  border-radius: 16px;
  box-shadow: 0 3px 14px #1739530a;
}
.desk > section p,
.report p {
  margin: 7px 0;
  color: var(--ec-muted);
  font-size: 13px;
}
.desk h3 {
  margin: 10px 0 5px;
}
.desk > section > .van-button {
  border-radius: 11px;
  margin-top: 9px;
}
.segments {
  padding: 5px;
  background: var(--ec-surface);
  border-radius: 13px;
}
.segments button {
  flex: 1;
  height: 41px;
  font-size: 15px;
  font-weight: 600;
  border-radius: 10px;
}
.segments button[aria-pressed="true"] {
  background: var(--ec-brand);
  color: white;
}
.filters {
  margin: 16px 0;
}
.filters button {
  border-radius: 22px;
  padding: 8px 15px;
  background: var(--ec-surface);
}
.filters button[aria-pressed="true"],
.report b span,
.report small {
  background: var(--ec-brand-soft);
  color: var(--ec-brand-text);
}
.report b span,
.report small {
  display: inline-block;
  font-size: 12px;
  padding: 4px 8px;
  border-radius: 8px;
  margin-right: 4px;
}
.report b span.paper {
  background: #e7efff;
  color: #275cb4;
}
.report small.warn {
  background: #fff1dd;
  color: #a55310;
}
.report footer {
  border-top: 1px solid var(--ec-border);
  justify-content: flex-end;
  margin-top: 15px;
  padding-top: 12px;
}
.desk :deep(.van-tab) {
  padding: 0 3px;
  font-size: 13px;
}

.mobile .execution {
  display: flex;
  flex-direction: column;
  height: 92dvh;
  max-height: 92dvh;
  padding: 0;
  overflow: hidden;
  background: var(--ec-canvas);
  color: var(--ec-ink);
  font-size: 14px;
}
.sheet-head,
.dock,
.steps,
.panel {
  background: var(--ec-surface);
}
.sheet-head {
  padding: 9px 44px 13px 18px;
  flex: none;
  border-bottom: 1px solid var(--ec-border);
  touch-action: none;
}
.handle {
  display: block;
  background: var(--ec-border);
  width: 42px;
  height: 5px;
  border-radius: 5px;
  margin: 0 auto 10px;
  position: relative;
  left: 13px;
}
.sheet-head strong {
  font-size: 19px;
  letter-spacing: 0.25px;
}
.sheet-head > div {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 5px;
}
.type-pill,
.panel a {
  display: inline-block;
  border-radius: 20px;
  padding: 4px 10px;
  color: var(--ec-brand-text);
  background: var(--ec-brand-soft);
  font-weight: 600;
  font-size: 13px;
  text-decoration: none;
}
.urgent,
.danger {
  background: #ffebe8;
  color: #b2211b;
  padding: 8px;
  border-radius: 8px;
  font-weight: 600;
}
.sheet-body {
  flex: 1;
  min-height: 0;
  overflow: auto;
  overscroll-behavior: contain;
  padding: 0 14px 16px;
  scroll-padding: 12px;
}
.steps {
  display: flex;
  margin: 0 -14px 12px;
  padding: 16px 4px;
  list-style: none;
}
.steps li {
  flex: 1;
  text-align: center;
  position: relative;
  font-size: 12px;
  color: var(--ec-muted);
}
.steps li + li:before {
  content: "";
  position: absolute;
  width: calc(100% - 26px);
  left: calc(-50% + 13px);
  top: 12px;
  height: 2px;
  background: var(--ec-border);
}
.steps b {
  display: grid;
  place-items: center;
  width: 25px;
  height: 25px;
  margin: 0 auto 7px;
  background: var(--ec-canvas);
  border-radius: 50%;
}
.steps .passed b,
.steps li.passed:before {
  background: var(--ec-brand);
  color: white;
}
.steps .now {
  color: var(--ec-brand-text);
  font-weight: 700;
}
.now b {
  box-shadow: 0 0 0 4px var(--ec-brand-soft);
}
.panel {
  padding: 15px;
  margin-top: 12px;
  border-radius: 16px;
  box-shadow: 0 2px 9px #16364a08;
}
.panel h3 {
  font-size: 16px;
  display: flex;
  align-items: center;
  gap: 8px;
  border-bottom: 1px solid var(--ec-border);
  margin: 0 0 12px;
  padding-bottom: 10px;
}
.panel h3 i {
  font-size: 20px;
  color: var(--ec-brand-text);
}
.panel strong {
  font-size: 16px;
}
.panel dl {
  display: grid;
  grid-template-columns: auto 1fr;
  align-items: center;
  gap: 10px 14px;
  margin: 10px 0;
}
.panel dt,
.panel p,
.panel :deep(.job-summary p) {
  color: var(--ec-muted);
  font-size: 13px;
}
.panel dd {
  margin: 0;
  text-align: right;
  font-size: 13px;
}
.panel .danger + h3 {
  margin-top: 12px;
}
.panel button:not(.van-button) {
  border: none;
  background: none;
  color: var(--ec-brand-text);
  padding: 9px 0;
}
.timeline dt:before {
  content: "";
  display: inline-block;
  width: 7px;
  height: 7px;
  background: var(--ec-brand);
  border-radius: 50%;
  margin-right: 8px;
}
.dock {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  padding: 12px 16px calc(12px + env(safe-area-inset-bottom));
  border-top: 1px solid var(--ec-border);
  flex: none;
}
.dock > p {
  width: 100%;
  margin: 0;
  color: var(--ec-danger);
}
.dock > .van-button:first-of-type {
  min-width: 32%;
}
.dock > .van-button--primary,
.dock > :deep(.actions) {
  flex: 1;
  min-width: 0;
}
.today strong {
  font-size: 17px;
}
.today button {
  color: var(--ec-brand-text);
  background: transparent;
  border: 0;
  font-size: 14px;
  padding: 10px 0 10px 12px;
  cursor: pointer;
}
</style>
