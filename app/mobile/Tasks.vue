<script setup lang="ts">
import { t } from "../shared/preferences";
import { provide, watch, onMounted, onBeforeUnmount, ref, computed } from "vue";
import { api } from "../shared/api";
import { today, label, type Task } from "../shared/field";
import { regionName as formatRegionName, type RegionOption } from "./regionNames";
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
const callRows = ref<any[]>([]),
  callWritable = ref(false),
  callsLoading = ref(false),
  callsFailed = ref(false),
  callDetail = ref<any>(),
  callDetailLoading = ref(false),
  callActionBusy = ref(false),
  callNote = ref(""),
  callError = ref(""),
  routeKeyForCall = ref<number>(),
  routeRequestKey = ref("");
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
  if (data.role === "CR" || data.role === "TL") void loadCalls();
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
    drafts.value = all.filter((r) =>
      ["sr", "completion-paper"].some((k) =>
        localStorage.getItem(
          ["ec15", r.technicianId, r.orderNo, r.id, k].join(":"),
        ),
      ),
    );
  }
}
async function loadCalls() {
  callsLoading.value = true;
  callsFailed.value = false;
  const [rowsResult, writeResult] = await Promise.allSettled([
    api<any[]>("calls"),
    api<boolean>("calls/can-write"),
  ]);
  if (rowsResult.status === "fulfilled") callRows.value = rowsResult.value;
  else callsFailed.value = true;
  callWritable.value =
    writeResult.status === "fulfilled" && writeResult.value === true;
  callsLoading.value = false;
}
async function openCall(row: any) {
  callDetail.value = row;
  callNote.value = "";
  callError.value = "";
  callDetailLoading.value = true;
  try {
    callDetail.value = await api<any>("calls/" + row.id);
  } catch (e) {
    callError.value = (e as { code?: string }).code || "ERROR";
  } finally {
    callDetailLoading.value = false;
  }
}
async function saveCallNote() {
  const row = callDetail.value;
  if (!row || !callWritable.value || !callNote.value.trim() || callActionBusy.value)
    return;
  callActionBusy.value = true;
  callError.value = "";
  if (routeKeyForCall.value !== row.id) {
    routeKeyForCall.value = row.id;
    routeRequestKey.value = crypto.randomUUID();
  }
  try {
    await api("calls/" + row.id + "/notes", "POST", {
      note: callNote.value.trim(),
    });
    callNote.value = "";
    callDetail.value = await api<any>("calls/" + row.id);
    await loadCalls();
    showToast(t("跟进已保存", "跟進已儲存", "Follow-up saved"));
  } catch (e) {
    callError.value = (e as { code?: string }).code || "ERROR";
  } finally {
    callActionBusy.value = false;
  }
}
async function routeCallToQuote() {
  const row = callDetail.value;
  if (
    !row ||
    row.status !== "PENDING_ROUTE" ||
    !callWritable.value ||
    callActionBusy.value
  )
    return;
  callActionBusy.value = true;
  callError.value = "";
  try {
    await api(
      "calls/" + row.id + "/route",
      "POST",
      { routeType: "QUOTE_POOL" },
      routeRequestKey.value,
    );
    routeRequestKey.value = "";
    routeKeyForCall.value = undefined;
    callDetail.value = await api<any>("calls/" + row.id);
    await loadCalls();
    showToast(t("已转入报价公共池", "已轉入報價公共池", "Sent to quote pool"));
  } catch (e) {
    callError.value = (e as { code?: string }).code || "ERROR";
  } finally {
    callActionBusy.value = false;
  }
}
watch(
  () => props.screen,
  async (screen) => {
    try {
      await refreshDesk();
      if (screen === 4) await loadDocuments();
      if (screen === 6) await loadMaterials();
    } catch {
      error.value = "ERROR";
    }
  },
);
const timeOf = (id: number) =>
  desk.value.times?.find((x: { id: number }) => x.id === id);
async function revise() {
  if (!work.value.trim() || busy.value) return;
  busy.value = true;
  try {
    const r = editing.value;
    if (!r || !canEditReport(r)) {
      editing.value = undefined;
      showToast(t("已签署单据不可编辑", "已簽署單據不可編輯", "Signed reports cannot be edited"));
      return;
    }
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
    if (action) showToast(label(error.value, props.simple));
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
const regionOptions = ref<RegionOption[]>([]);
async function loadRegions() {
  try {
    const dictionaries = await api<Record<string, RegionOption[]>>("dicts/active");
    regionOptions.value = dictionaries.REGION || [];
  } catch {
    regionOptions.value = [];
  }
}
function regionName(code?: string) {
  return formatRegionName(code, regionOptions.value);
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
  if (r.orderStatus === "COMPLETED" || r.status === "COMPLETED") return 4;
  if (r.status === "SUBMITTED") return needsCompletionPaper(r) ? 3 : 4;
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
function needsCompletionPaper(r: Task) {
  return (
    r.status === "SUBMITTED" &&
    r.orderStatus !== "COMPLETED" &&
    ["P_NORMAL", "P_INSTANT"].includes(r.orderType)
  );
}
function canRecordTravel(r: Task) {
  return done(r) && !needsCompletionPaper(r) && !fareOrders.value.has(r.orderId);
}
const canAct = (r: Task) =>
  canExecute.value &&
  (["ASSIGNED", "STARTED"].includes(r.status) ||
    needsCompletionPaper(r) ||
    canRecordTravel(r));
function taskKind(r: Task) {
  if (
    r.orderType === "M+P" ||
    branches(r).length > 0 ||
    (!!r.planId && r.orderType !== "M")
  )
    return "M+P";
  return r.orderType === "M" || r.visitId ? "M" : "P";
}
function taskProgressCode(r: Task) {
  if (r.orderStatus === "COMPLETED" || r.status === "COMPLETED")
    return "COMPLETED";
  if (r.status === "SUBMITTED")
    return needsCompletionPaper(r) ? "IN_PROGRESS" : "COMPLETED";
  if (r.status === "STARTED") return "IN_PROGRESS";
  return timeOf(r.id)?.confirmedAt ? "SCHEDULED" : "ASSIGNED";
}
function taskProgressText(r: Task) {
  const status = taskProgressCode(r);
  if (status === "COMPLETED") return t("已完成", "已完成", "Completed");
  if (status === "IN_PROGRESS") return t("处理中", "處理中", "In progress");
  if (status === "SCHEDULED") return t("待处理", "待處理", "Pending handling");
  return t("待确认", "待確認", "Pending confirmation");
}
function taskBrief(r: Task) {
  return r.problem?.trim() || r.stageName?.trim() || category(r);
}
function appointmentTime(r: Task) {
  const start = r.startAt || (r.scheduledDate ? String(r.scheduledDate) : "");
  if (!start) return "—";
  const date = start.slice(5, 10);
  const time = start.includes("T") ? start.slice(11, 16) : "";
  return [date, time].filter(Boolean).join(" ") || start;
}
function scheduleRange(r: Task) {
  const start = stamp(r.startAt);
  const end = stamp(r.endAt);
  if (start === "—") return "—";
  return end === "—" ? start : `${start} – ${end}`;
}
function supervisorName(r: Task) {
  return (r as Task & { operatorName?: string }).operatorName || "—";
}
async function progressTask(r: Task) {
  if (busy.value) return;
  const action = timeOf(r.id)?.confirmedAt ? "arrive" : "confirm";
  if (unreleased(r)) {
    showToast(label("NOT_RELEASED", props.simple));
    return;
  }
  if (action === "confirm") {
    const accepted = await showConfirmDialog({
      title: t("确认接单", "確認接單", "Confirm job"),
      message: t(
        "确认接受这项派工？接单后可记录到场。",
        "確認接受這項派工？接單後可記錄到場。",
        "Accept this assignment? You can record arrival next.",
      ),
      confirmButtonText: t("确认接单", "確認接單", "Accept job"),
      cancelButtonText: t("取消", "取消", "Cancel"),
    })
      .then(() => true)
      .catch(() => false);
    if (!accepted) return;
  }
  error.value = "";
  await run(r.id, action);
  if (!error.value)
    showToast(
      action === "confirm"
        ? t("已确认接单", "已確認接單", "Job accepted")
        : t("已记录到场", "已記錄到場", "Arrival recorded"),
    );
}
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
  materialFilterViewport = window.visualViewport || null;
  syncMaterialFilterPopupHeight();
  window.addEventListener("resize", syncMaterialFilterPopupHeight);
  materialFilterViewport?.addEventListener("resize", syncMaterialFilterPopupHeight);
  void loadRegions();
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
onBeforeUnmount(() => {
  window.removeEventListener("resize", syncMaterialFilterPopupHeight);
  materialFilterViewport?.removeEventListener("resize", syncMaterialFilterPopupHeight);
});
const canRead = ref(false),
  emit = defineEmits(["contracts", "travel", "role", "desk", "screen"]);
const query = ref(""),
  tab = ref(0),
  calendar = ref(false);
const done = (r: Task) =>
  r.status === "SUBMITTED" || r.orderStatus === "COMPLETED";
const summaryTasks = computed(() =>
  desk.value.role === "TECH" ? allTasks.value : rows.value,
);
const complete = computed(() => summaryTasks.value.filter(done).length);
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
const docFilter = ref<"ALL" | "DRAFT" | "SUBMITTED" | "SUPPLEMENT">("ALL"),
  kind = ref(0),
  viewing = ref<any>(),
  reportDocuments = ref<any[]>([]),
  reportsLoaded = ref(false),
  reportsLoading = ref(false),
  reportsFailed = ref(false),
  documentUploadBusy = ref(false);
const isSR = (d: any) => d.entity === "service_reports";
const docName = (d: any) =>
  isSR(d)
    ? t("服务单 SR", "服務單 SR", "Service report")
    : t("完工纸", "完工紙", "Completion paper");
const docs = computed<any[]>(() =>
  reportsLoaded.value ? reportDocuments.value : desk.value.documents || [],
);
const missingSignature = (d: any) => d.missing ?? d.missingSignature;
const isSignedReport = (d: any) =>
  d.status === "SIGNED" ||
  d.signatureStatus === "SIGNED" ||
  missingSignature(d) === false;
const canEditReport = (d: any) => canExecute.value && !isSignedReport(d);
function attachmentsOf(d: any) {
  let files = d.attachments ?? [];
  if (typeof files === "string") {
    try {
      files = JSON.parse(files);
    } catch {
      files = [];
    }
  }
  return Array.isArray(files)
    ? files.map((f: any) => ({
        id: f.fileId ?? f.id,
        name: f.originalName ?? f.name ?? "附件",
        category: f.category,
      }))
    : [];
}
const visibleDocs = computed(() =>
  docs.value.filter((d) => {
    const kindMatches = !kind.value || kind.value === (isSR(d) ? 1 : 2);
    const missing = missingSignature(d);
    const statusMatches =
      docFilter.value === "ALL" ||
      (docFilter.value === "SUBMITTED" && missing !== true) ||
      (docFilter.value === "SUPPLEMENT" && missing === true);
    return kindMatches && statusMatches && docFilter.value !== "DRAFT";
  }),
);
const draftKind = (r: Task) =>
  localStorage.getItem(
    ["ec15", r.technicianId, r.orderNo, r.id, "sr"].join(":"),
  )
    ? 1
    : 2;
const visibleDrafts = computed(() =>
  drafts.value.filter(
    (r) =>
      (docFilter.value === "ALL" || docFilter.value === "DRAFT") &&
      (!kind.value || kind.value === draftKind(r)),
  ),
);
const docFilters = computed(() => [
  {
    value: "ALL" as const,
    name: t("全部", "全部", "All"),
    count: docs.value.length + drafts.value.length,
  },
  {
    value: "DRAFT" as const,
    name: t("草稿", "草稿", "Drafts"),
    count: drafts.value.length,
  },
  {
    value: "SUBMITTED" as const,
    name: t("已提交", "已提交", "Submitted"),
    count: docs.value.filter((d) => missingSignature(d) !== true).length,
  },
  {
    value: "SUPPLEMENT" as const,
    name: t("待补件", "待補件", "Needs supplement"),
    count: docs.value.filter((d) => missingSignature(d) === true).length,
  },
]);
const customer = (d: any) =>
  d.name ||
  allTasks.value.find((x) => x.orderNo === d.orderNo)?.customerName ||
  d.orderNo;
function reportWork(d: any) {
  if (d.work) return d.work;
  const content = d.content ?? d.contentJson;
  if (!content) return "";
  try {
    const parsed = typeof content === "string" ? JSON.parse(content) : content;
    return parsed?.work || (typeof parsed === "string" ? parsed : "");
  } catch {
    return content;
  }
}
async function loadDocuments() {
  reportsLoading.value = true;
  reportsFailed.value = false;
  reportsLoaded.value = false;
  try {
    const list =
      desk.value.role === "TECH"
        ? (desk.value.documents || [])
        : await api<any[]>("field-reports");
    if (desk.value.role !== "TECH") {
      reportDocuments.value = list.map((d: any) => ({ ...d, work: reportWork(d) }));
    } else {
      const orderByNumber = new Map(
        allTasks.value.map((task) => [task.orderNo, task.orderId]),
      );
      const ids = [
        ...new Set<number>(
          list.map((d: any) => orderByNumber.get(d.orderNo)).filter(Boolean),
        ),
      ];
      const summaries = new Map<number, any>();
      async function worker() {
        while (ids.length) {
          const id = ids.shift()!;
          try {
            summaries.set(id, await api<any>("work-orders/" + id + "/summary"));
          } catch {
            // Keep the submitted record visible if its optional detail is unavailable.
          }
        }
      }
      await Promise.all([worker(), worker(), worker()]);
      reportDocuments.value = list.map((d: any) => {
        const orderId = orderByNumber.get(d.orderNo);
        const summary = orderId ? summaries.get(orderId) : undefined;
        const item = isSR(d)
          ? summary?.serviceReports?.find((x: any) => x.id === d.id)
          : summary?.completionPaper;
        const files = (summary?.files || []).filter(
          (f: any) => f.entityId === d.id && f.entityType === d.entity,
        );
        return {
          ...d,
          orderId,
          work: reportWork(d),
          missing: item?.missingSignature,
          reason: item?.missingReason,
          attachments: files,
        };
      });
    }
    reportsLoaded.value = true;
  } catch {
    reportsFailed.value = true;
    reportDocuments.value = desk.value.documents || [];
    reportsLoaded.value = true;
  } finally {
    reportsLoading.value = false;
  }
}
async function supplementDocument(upload: any) {
  const row = viewing.value;
  const file: File | undefined = upload?.file || upload?.raw;
  if (!row || !file || documentUploadBusy.value || missingSignature(row) !== true)
    return;
  documentUploadBusy.value = true;
  try {
    const form = new FormData();
    form.append("file", file);
    const uploaded = await api<{ id: number }>("files/upload", "POST", form);
    const kind = isSR(row) ? "SR" : "CP";
    await api(
      "field-reports/" + kind + "/" + row.id + "/supplement",
      "POST",
      { fileId: uploaded.id },
    );
    await loadDocuments();
    viewing.value =
      reportDocuments.value.find(
        (d) => d.id === row.id && d.entity === row.entity,
      ) || { ...row, missing: false, attachments: [...attachmentsOf(row), { id: uploaded.id, name: file.name, category: "ORIGINAL" }] };
    showToast(t("已补传，单据已同步", "已補傳，單據已同步", "Supplement uploaded"));
  } catch (e) {
    showToast(
      t(
        "补传失败，请检查权限与附件后重试",
        "補傳失敗，請檢查權限與附件後重試",
        "Upload failed. Check access and retry.",
      ) + ((e as { code?: string }).code ? " · " + (e as { code: string }).code : ""),
    );
  } finally {
    documentUploadBusy.value = false;
  }
}
type MaterialRow = {
  id: string;
  orderId: number;
  orderNo: string;
  customerName: string;
  orderType: string;
  status: string;
  stageName: string;
  name: string;
  model: string;
  qty: number;
};
const materialRows = ref<MaterialRow[]>([]),
  materialsLoading = ref(false),
  materialsFailed = ref(false),
  materialQuery = ref(""),
  materialType = ref(""),
  materialStatus = ref(""),
  materialFilterOpen = ref(false),
  materialFilterPopupHeight = ref("100dvh");
let materialFilterViewport: VisualViewport | null = null;
function syncMaterialFilterPopupHeight() {
  const height = materialFilterViewport?.height || window.innerHeight;
  if (height > 0) materialFilterPopupHeight.value = `${Math.round(height)}px`;
}
const materialFilterCount = computed(
  () =>
    Number(!!materialQuery.value.trim()) +
    Number(!!materialType.value) +
    Number(!!materialStatus.value),
);
const materialTypes = computed(() => [
  { value: "", name: t("全部类型", "全部類型", "All types") },
  { value: "P_NORMAL", name: t("普通维修", "普通維修", "Repair") },
  { value: "P_INSTANT", name: t("即时维修", "即時維修", "Instant repair") },
  { value: "CM", name: t("紧急维修", "緊急維修", "Emergency repair") },
  { value: "M", name: t("保养", "保養", "Maintenance") },
  { value: "INSPECTION", name: t("检修", "檢修", "Inspection") },
]);
const materialStatuses = computed(() => [
  { value: "", name: t("全部进度", "全部進度", "All progress") },
  { value: "PENDING", name: t("待处理", "待處理", "Pending") },
  { value: "STARTED", name: t("施工中", "施工中", "In progress") },
  { value: "DONE", name: t("已完成", "已完成", "Done") },
]);
const visibleMaterials = computed(() => {
  const term = materialQuery.value.trim().toLowerCase();
  return materialRows.value.filter((item) => {
    const status =
      ["STARTED", "IN_PROGRESS"].includes(item.status)
        ? "STARTED"
        : ["SUBMITTED", "COMPLETED", "DONE"].includes(item.status)
          ? "DONE"
          : "PENDING";
    return (
      (!term ||
        [item.name, item.model, item.orderNo, item.customerName, item.stageName]
          .join(" ")
          .toLowerCase()
          .includes(term)) &&
      (!materialType.value || item.orderType === materialType.value) &&
      (!materialStatus.value || materialStatus.value === status)
    );
  });
});
function clearMaterialFilters() {
  materialQuery.value = "";
  materialType.value = "";
  materialStatus.value = "";
}
async function loadMaterials() {
  materialsLoading.value = true;
  materialsFailed.value = false;
  const source =
    desk.value.role === "TECH"
      ? allTasks.value
      : (desk.value.orders || []).map((order: any) => ({
          ...order,
          orderId: order.id,
        }));
  const byOrder = new Map<number, any>();
  for (const task of source) {
    const id = task.orderId ?? task.id;
    if (id && !byOrder.has(id)) byOrder.set(id, task);
  }
  const queue = [...byOrder.entries()];
  const results: MaterialRow[] = [];
  let failed = false;
  async function worker() {
    while (queue.length) {
      const [orderId, task] = queue.shift()!;
      try {
        const summary = await api<any>("work-orders/" + orderId + "/summary");
        (summary.materials || []).forEach((item: any, index: number) => {
          results.push({
            id: orderId + ":" + index,
            orderId,
            orderNo: task.orderNo || "—",
            customerName: task.customerName || task.name || "—",
            orderType: task.orderType || "",
            status: task.status || "",
            stageName: task.stageName || "",
            name: item.name || "",
            model: item.model || "",
            qty: Number(item.qty || 0),
          });
        });
      } catch {
        failed = true;
      }
    }
  }
  await Promise.all([worker(), worker(), worker()]);
  materialRows.value = results.sort((a, b) =>
    a.orderNo.localeCompare(b.orderNo, "zh-Hant"),
  );
  materialsFailed.value = failed;
  materialsLoading.value = false;
}
watch(
  () => props.screen,
  (n) => {
    if (n !== 4) {
      docFilter.value = "ALL";
      kind.value = 0;
      viewing.value = undefined;
    }
    if (n !== 6) materialFilterOpen.value = false;
  },
);
</script>
<template>
  <div class="desk">
    <div v-if="screen === 4 || screen === 6" class="subpage-heading">
      <van-button plain size="small" icon="arrow-left" @click="emit('screen', 0)">
        {{ t("返回工作台", "返回工作台", "Back to home") }}
      </van-button>
      <h2>{{ screen === 4 ? t("单据", "單據", "Reports") : t("材料记录", "物料記錄", "Materials") }}</h2>
    </div>
    <template v-if="screen === 6">
      <van-search
        v-model="materialQuery"
        shape="round"
        background="transparent"
        :placeholder="t('搜索物料、型号、客户或工单', '搜尋物料、型號、客戶或工單', 'Search materials or jobs')"
      />
      <div class="line material-tools">
        <small>{{ t("共", "共", "Total") }} {{ visibleMaterials.length }} {{ t("项", "項", "items") }}</small>
        <button class="material-filter" @click="materialFilterOpen = true">
          <van-icon name="filter-o" /> {{ t("筛选", "篩選", "Filter") }}
          <b v-if="materialFilterCount">{{ materialFilterCount }}</b>
        </button>
      </div>
      <p v-if="materialsLoading" class="empty-copy">{{ t("正在读取材料", "正在讀取物料", "Loading materials") }}</p>
      <div v-else-if="materialsFailed && !materialRows.length" class="empty-copy">
        <p>{{ t("读取失败，请重试", "讀取失敗，請重試", "Could not load materials") }}</p>
        <van-button size="small" @click="loadMaterials">{{ t("重试", "重試", "Retry") }}</van-button>
      </div>
      <van-empty
        v-else-if="!visibleMaterials.length"
        :description="t('没有符合条件的材料记录', '沒有符合條件的物料記錄', 'No matching materials')"
      >
        <van-button v-if="materialFilterCount || materialQuery" round @click="clearMaterialFilters">{{ t("清除筛选", "清除篩選", "Clear filters") }}</van-button>
      </van-empty>
      <article v-for="item in visibleMaterials" :key="item.id" class="material-card">
        <div class="line"><strong>{{ item.name || t("未命名物料", "未命名物料", "Unnamed material") }}</strong><b>× {{ item.qty }}</b></div>
        <p>{{ item.model || "—" }}</p>
        <div class="line material-meta"><span>{{ item.customerName }}</span><span>{{ item.orderNo }}</span></div>
        <small>{{ item.stageName || category(item as any) }} · {{ label(item.status, simple) }}</small>
      </article>
      <van-popup
        v-model:show="materialFilterOpen"
        class="material-filter-popup"
        position="right"
        :style="{
          height: materialFilterPopupHeight,
          maxHeight: 'none',
          width: 'min(90vw, 360px)',
        }"
      >
        <div class="material-filter-popup__header">
          <h3>{{ t("筛选材料", "篩選物料", "Filter materials") }}</h3>
        </div>
        <div class="material-filter-popup__scroll">
          <van-cell-group :title="t('工单类型', '工單類型', 'Job type')">
            <van-cell
              v-for="option in materialTypes"
              :key="option.value"
              :title="option.name"
              :is-link="materialType !== option.value"
              :value="materialType === option.value ? '✓' : ''"
              @click="materialType = option.value"
            />
          </van-cell-group>
          <van-cell-group :title="t('工单进度', '工單進度', 'Job progress')">
            <van-cell
              v-for="option in materialStatuses"
              :key="option.value"
              :title="option.name"
              :is-link="materialStatus !== option.value"
              :value="materialStatus === option.value ? '✓' : ''"
              @click="materialStatus = option.value"
            />
          </van-cell-group>
        </div>
        <div class="material-filter-actions">
          <van-button @click="clearMaterialFilters">{{ t("清除", "清除", "Clear") }}</van-button>
          <van-button type="primary" @click="materialFilterOpen = false">{{ t("完成", "完成", "Done") }}</van-button>
        </div>
      </van-popup>
    </template>
    <template v-else-if="screen === 4">
      <div class="segments document-filters">
        <button
          v-for="option in docFilters"
          :key="option.value"
          :aria-pressed="docFilter === option.value"
          @click="docFilter = option.value"
        >{{ option.name }} <small>{{ option.count }}</small></button>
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
      <p v-if="reportsLoading" class="empty-copy">{{ t("正在读取单据", "正在讀取單據", "Loading reports") }}</p>
      <p v-else-if="reportsFailed" class="empty-copy">
        {{ t("读取失败，当前显示缓存记录", "讀取失敗，現顯示快取記錄", "Could not refresh reports") }}
        <van-button size="small" @click="loadDocuments">{{ t("重试", "重試", "Retry") }}</van-button>
      </p>
      <van-empty
        v-if="!reportsLoading && !visibleDrafts.length && !visibleDocs.length"
        :description="
          docFilter === 'DRAFT'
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
      <template v-if="docFilter === 'ALL' || docFilter === 'DRAFT'"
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
      <template v-if="docFilter !== 'DRAFT'"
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
            ><small :class="{ warn: missingSignature(r) === true }">{{
              missingSignature(r) === true
                ? t("待补签", "待補簽", "Unsigned")
                : missingSignature(r) === false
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
              t("详情", "詳情", "Details")
            }}</van-button><van-button
              round
              type="primary"
              v-if="canEditReport(r)"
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
      </section>
      <section
        v-if="screen === 0 && ['CR', 'TL'].includes(desk.role)"
        class="call-followups"
      >
        <div class="line">
          <h3>{{ t("CALL 跟进", "CALL 跟進", "CALL follow-up") }}</h3>
          <van-button size="small" :loading="callsLoading" @click="loadCalls">{{ t("刷新", "重新整理", "Refresh") }}</van-button>
        </div>
        <p v-if="callsFailed" class="empty-copy">
          {{ t("CALL 读取失败", "CALL 讀取失敗", "Could not load CALLs") }}
          <van-button size="small" @click="loadCalls">{{ t("重试", "重試", "Retry") }}</van-button>
        </p>
        <article v-for="call in callRows.slice(0, 12)" :key="call.id" class="call-card">
          <div class="line"><strong>{{ call.callNo }}</strong><StatusTag :status="call.status">{{ label(call.status, simple) }}</StatusTag></div>
          <b>{{ call.customerNameSnap }}</b>
          <p>{{ call.contractNo || "—" }}</p>
          <p class="call-description">{{ call.description }}</p>
          <van-button block size="small" @click="openCall(call)">{{ t("查看 CALL 详情 / 跟进", "查看 CALL 詳情 / 跟進", "CALL details & follow-up") }}</van-button>
        </article>
        <van-empty v-if="!callsLoading && !callsFailed && !callRows.length" :description="t('暂无 CALL', '暫無 CALL', 'No CALLs')" />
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
              }}<b>{{ summaryTasks.filter((r) => phase(r) === i).length }}</b>
            </button>
          </div>
          <van-progress
            :show-pivot="false"
            color="#7be0c9"
            track-color="#ffffff30"
            :percentage="
              summaryTasks.length ? Math.round((100 * complete) / summaryTasks.length) : 0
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
              docFilter = 'DRAFT';
              reportsLoaded = false;
              emit('screen', 4);
            "
          >
            <van-icon name="edit" :badge="drafts.length || undefined" />{{
              t("草稿单据", "草稿單據", "Drafts")
            }}
          </button>
          <button
            @click="emit('screen', 6)"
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
        <p v-if="!busy && !displayed.length" class="task-list-empty">
          {{
            screen === 0
              ? t("当天暂无任务", "當天暫無任務")
              : t("暂无匹配任务", "暫無符合的任務", "No matching tasks")
          }}
        </p>
        <button
          type="button"
          class="task-list-card"
          v-for="r in displayed"
          :key="r.id"
          @click="
            current = r;
            pane = 0;
          "
        >
          <span class="task-card-top">
            <span class="task-kind">{{ taskKind(r) }}</span>
            <span class="task-card-number">{{ r.orderNo }}</span>
            <van-icon name="arrow" />
          </span>
          <strong class="task-card-customer">{{ r.customerName }}</strong>
          <span class="task-card-subline">
            <span class="task-card-contract">{{ r.contractNo || "—" }}</span>
            <span aria-hidden="true">·</span>
            <span class="task-card-brief">{{ taskBrief(r) }}</span>
          </span>
          <span class="task-card-bottom">
            <StatusTag :status="taskProgressCode(r)">{{
              taskProgressText(r)
            }}</StatusTag>
            <span class="task-card-meta">
              {{ appointmentTime(r) }} · {{ r.technicianName || "—" }}
            </span>
          </span>
        </button>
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
      <p>{{ viewing.orderNo }}</p>
      <p>
        <b>{{ t("签署状态", "簽署狀態", "Signature") }}：</b>
        <span :class="{ 'signature-waiting': missingSignature(viewing) === true }">
          {{
            missingSignature(viewing) === true
              ? t("待补签", "待補簽", "Needs supplement")
              : missingSignature(viewing) === false
                ? t("已签署", "已簽署", "Signed")
                : t("待核实", "待核實", "Unverified")
          }}
        </span>
      </p>
      <p v-if="viewing.reason">{{ t("缺签原因", "缺簽原因", "Reason") }}：{{ viewing.reason }}</p>
      <p class="document-work">{{ reportWork(viewing) }}</p>
      <p>
        {{ viewing.submittedAt?.slice(0, 16).replace("T", " ") }}
      </p>
      <h4>{{ t("附件", "附件", "Attachments") }}</h4>
      <div v-if="attachmentsOf(viewing).length" class="document-files">
        <a
          v-for="file in attachmentsOf(viewing)"
          :key="file.id"
          :href="'/api/v1/files/' + file.id"
          target="_blank"
          rel="noopener"
        >
          <img
            v-if="/\.(png|jpe?g|gif|webp|heic)$/i.test(file.name)"
            :src="'/api/v1/files/' + file.id"
            :alt="file.name"
          />
          <span>{{ file.name }} · {{ file.category }}</span>
        </a>
      </div>
      <p v-else class="empty-copy">{{ t("暂无附件", "暫無附件", "No attachments") }}</p>
      <div v-if="missingSignature(viewing) === true" class="supplement-upload">
        <p>{{ t("上传已签署正本或签名照片", "上傳已簽署正本或簽名照片", "Upload signed original or signature photo") }}</p>
        <van-uploader
          accept="image/*,.pdf"
          :max-count="1"
          :max-size="10485760"
          :disabled="documentUploadBusy"
          :after-read="supplementDocument"
          @oversize="showToast(t('附件不能超过 10 MB', '附件不能超過 10 MB', 'File must be 10 MB or smaller'))"
        >
          <van-button type="primary" :loading="documentUploadBusy">{{ t("补传附件", "補傳附件", "Upload supplement") }}</van-button>
        </van-uploader>
      </div>
      </template
    ></van-popup
  >
  <van-popup
    position="bottom"
    round
    closeable
    :show="!!callDetail"
    @close="callDetail = undefined"
  >
    <template v-if="callDetail">
      <h3>{{ callDetail.callNo }} · {{ t("CALL 详情", "CALL 詳情", "CALL details") }}</h3>
      <p v-if="callDetailLoading" class="empty-copy">{{ t("正在读取", "正在讀取", "Loading") }}</p>
      <template v-else>
        <dl class="call-detail">
          <dt>{{ t("客户", "客戶", "Customer") }}</dt><dd>{{ callDetail.customerNameSnap || "—" }}</dd>
          <dt>{{ t("合同", "合約", "Contract") }}</dt><dd>{{ callDetail.contractNo || "—" }}</dd>
          <dt>{{ t("状态", "狀態", "Status") }}</dt><dd><StatusTag :status="callDetail.status">{{ label(callDetail.status, simple) }}</StatusTag></dd>
          <dt>{{ t("联系人", "聯絡人", "Contact") }}</dt><dd>{{ callDetail.contactSnap || "—" }} {{ callDetail.phoneSnap || "" }}</dd>
          <dt>{{ t("地址", "地址", "Address") }}</dt><dd>{{ callDetail.addressSnap || "—" }}</dd>
        </dl>
        <h4>{{ t("问题描述", "問題描述", "Description") }}</h4>
        <p class="call-description">{{ callDetail.description }}</p>
        <h4>{{ t("跟进记录", "跟進記錄", "Follow-up history") }}</h4>
        <article v-for="(event, index) in callDetail.history || []" :key="index" class="call-event">
          <b>{{ event.actor || t("系统", "系統", "System") }}</b>
          <small>{{ event.createdAt?.replace("T", " ").slice(0, 16) }}</small>
          <p>{{ event.note || event.action }}</p>
        </article>
        <p v-if="!callDetail.history?.length" class="empty-copy">{{ t("暂无跟进记录", "暫無跟進記錄", "No follow-up history") }}</p>
        <p v-if="callError" role="alert">{{ t("操作失败，请检查权限后重试", "操作失敗，請檢查權限後重試", "Action failed. Check access and retry.") }} · {{ callError }}</p>
        <p v-if="!callWritable" class="empty-copy">{{ t("当前账号可查看 CALL，但没有跟进或转报价权限", "目前帳號可查看 CALL，但沒有跟進或轉報價權限", "This account can read CALLs but cannot add follow-ups or route quotes") }}</p>
        <template v-if="callWritable">
          <van-field
            v-model="callNote"
            type="textarea"
            rows="3"
            maxlength="2000"
            show-word-limit
            :disabled="callActionBusy"
            :label="t('新增跟进', '新增跟進', 'Add follow-up')"
            :placeholder="t('记录联系结果或下一步', '記錄聯絡結果或下一步', 'Record the contact or next step')"
          />
          <van-button block :disabled="!callNote.trim() || callActionBusy" :loading="callActionBusy" @click="saveCallNote">{{ t("保存跟进", "儲存跟進", "Save follow-up") }}</van-button>
          <van-button
            v-if="callDetail.status === 'PENDING_ROUTE'"
            block
            type="primary"
            :disabled="callActionBusy"
            :loading="callActionBusy"
            @click="routeCallToQuote"
          >{{ t("转报价", "轉報價", "Convert to quote") }}</van-button>
        </template>
      </template>
    </template>
  </van-popup>
  <van-popup
    position="bottom"
    round
    closeable
    style="padding: 18px"
    :show="!!editing"
    @click-overlay="editing = undefined"
    @close="editing = undefined"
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
        <i class="handle"></i>
        <small class="sheet-kicker">{{
          t("现场任务详情", "現場任務詳情", "Field job details")
        }}</small>
        <strong>{{ r.orderNo }}</strong>
        <div>
          <span
            class="type-pill"
            :class="{ urgent: r.priority === 'URGENT' || r.orderType === 'CM' }"
            >{{ taskKind(r) }}</span><StatusTag :status="taskProgressCode(r)">{{
            taskProgressText(r)
          }}</StatusTag>
        </div>
      </div>
      <div class="sheet-body" :class="{ 'has-action-dock': canAct(r) }">
        <div class="panel">
          <h3>
            <van-icon name="location-o" />{{
              t("现场资料", "現場資料", "Site details")
            }}
          </h3>
          <dl class="site-details">
            <dt>{{ t("合约编号", "合約編號", "Contract") }}</dt>
            <dd>{{ r.contractNo || "—" }}</dd>
            <dt>{{ t("服务地址", "服務地址", "Service address") }}</dt>
            <dd class="site-value">{{ r.address || "—" }}</dd>
            <dt>{{ t("联系人", "聯絡人", "Contact") }}</dt>
            <dd>{{ r.contact || "—" }}</dd>
            <dt>{{ t("联系电话", "聯絡電話", "Phone") }}</dt>
            <dd>
              <a
                v-if="r.phone"
                class="contact-phone"
                :href="'tel:' + r.phone.replace(/[^+0-9]/g, '')"
                ><van-icon name="phone-o" /> {{ r.phone }}</a
              >
              <span v-else>—</span>
            </dd>
            <dt>{{ t("负责主管", "負責主管", "Supervisor") }}</dt>
            <dd>{{ supervisorName(r) }}</dd>
            <dt>{{ t("施工师傅", "施工師傅", "Technician") }}</dt>
            <dd>{{ r.technicianName || "—" }}</dd>
            <dt>{{ t("预约时间", "預約時間", "Appointment") }}</dt>
            <dd class="site-value">{{ scheduleRange(r) }}</dd>
          </dl>
          <p v-if="r.visitId" class="visit-summary">
            {{ t("保养", "保養", "Maintenance") }} · {{ r.visitNo }}/{{ r.totalVisits }}
            · {{ t("已完成", "已完成", "Done") }}
            {{ r.completedVisits }}/{{ r.totalVisits }} ·
            {{ t("计划日期", "計劃日期", "Planned date") }} {{ r.scheduledDate }}
          </p>
        </div>
        <div class="panel">
          <h3>
            <van-icon name="records-o" />{{
              t("工作内容", "工作內容", "Work details")
            }}
          </h3>
          <p class="work-description">{{ r.problem || r.stageName || category(r) }}</p>
          <p v-if="(r as Task & { dispatchNote?: string }).dispatchNote">
            {{ t("派工备注", "派工備註", "Dispatch note") }} ·
            {{ (r as Task & { dispatchNote?: string }).dispatchNote }}
          </p>
          <p v-if="r.paidOnSite" class="onsite-payment">
            <StatusTag status="COMPLETED">{{
              t("已现场收款 · 免二次收款", "已現場收款 · 免二次收款")
            }}</StatusTag>
          </p>
          <p v-if="r.photoWarning" class="danger">
            <van-icon name="warning-o" /> {{ t("不可拍照") }} · {{ r.photoWarning }}
          </p>
          <p v-if="r.blockedReason" class="danger">{{ r.blockedReason }}</p>
        </div>
        <div class="panel">
          <h3>
            <van-icon name="clock-o" />{{
              t("处理进度", "處理進度", "Progress")
            }}
          </h3>
          <ol class="steps">
            <li
              v-for="(name, i) in steps"
              :key="name"
              :class="{ passed: i <= step(r), now: i === step(r) }"
            >
              <b
                ><van-icon v-if="i < step(r)" name="success" /><template v-else>{{
                  i + 1
                }}</template></b
              >{{ name }}
            </li>
          </ol>
          <dl class="timeline">
            <dt>{{ t("接单", "接單", "Accepted") }}</dt>
            <dd>{{ stamp(timeOf(r.id)?.confirmedAt) }}</dd>
            <dt>{{ t("到场", "到場", "Arrival") }}</dt>
            <dd>{{ stamp(timeOf(r.id)?.arrivedAt) }}</dd>
            <dt>{{ t("完工交单", "完工交單", "Submitted") }}</dt>
            <dd>{{ done(r) ? stamp(reportsFor(r)[0]?.submittedAt) : "—" }}</dd>
          </dl>
        </div>
        <div v-if="branches(r).length" class="panel related-jobs">
          <h3>{{
            t(
              "保养 + 维修 · 关联任务",
              "保養 + 維修 · 關聯任務",
              "Maintenance + repair · Related jobs",
            )
          }}</h3>
          <button
            type="button"
            class="related-job"
            v-for="x in branches(r)"
            :key="x.id"
            @click.stop="
              current = x;
              pane = 0;
            "
          >
            <span>{{ taskKind(x) }} · {{ x.orderNo }} · {{ taskProgressText(x) }}</span>
            <van-icon name="arrow" />
          </button>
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
              {{ t("详情", "詳情", "Details") }}</button
            ><button
              v-if="canEditReport(d)"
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
          <details v-if="snapshot?.history.length">
            <summary>{{ t("更多动态", "更多動態", "More activity") }}</summary>
            <p v-for="e in snapshot.history">
              {{ stamp(e.time) }} · {{ e.operator }} · {{ activity(e.action) }}
            </p>
          </details>
        </div>
      </div>
      <div class="dock" v-if="canAct(r)">
        <van-button
          type="primary"
          v-if="r.status === 'ASSIGNED'"
          :disabled="busy"
          @click="progressTask(r)"
          >{{
            timeOf(r.id)?.confirmedAt
              ? t("记录到场", "記錄到場", "Record arrival")
              : t("确认接单", "確認接單", "Accept job")
          }}</van-button
        >
        <Completion
          v-else-if="r.status === 'STARTED' || needsCompletionPaper(r)"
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
        <Completion
          v-else-if="canRecordTravel(r)"
          expense-only
          :task="r"
          :simple="simple"
          @saved="
            fareVersion++;
            refreshDesk();
          "
          @travel="
            current = undefined;
            emit('travel');
          "
        />
        <van-button
          v-if="r.status !== 'SUBMITTED' && !canRecordTravel(r)"
          class="task-requeue"
          type="default"
          :disabled="busy"
          @click="
            selected = r.id;
            reason = '';
            error = '';
            dialog = true;
          "
          >{{ t("受阻回排", "受阻回排", "Reschedule") }}</van-button
        >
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
.subpage-heading {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 0 0 12px;
}
.subpage-heading h2 {
  margin: 0;
  font-size: 18px;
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
.task-list-empty {
  padding: 18px 10px;
  color: var(--ec-muted);
  text-align: center;
}
.task-list-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 100%;
  min-width: 0;
  margin: 8px 0;
  padding: 10px 12px;
  border: 1px solid var(--ec-border);
  border-radius: 12px;
  background: var(--ec-surface);
  color: var(--ec-ink);
  box-shadow: 0 2px 9px #16364a08;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.task-list-card:focus-visible {
  outline: 3px solid var(--ec-brand-soft);
  outline-offset: 2px;
}
.task-card-top,
.task-card-subline,
.task-card-bottom {
  display: flex;
  align-items: center;
  min-width: 0;
}
.task-card-top {
  gap: 7px;
  min-height: 20px;
}
.task-kind {
  flex: none;
  padding: 2px 7px;
  border-radius: 8px;
  background: var(--ec-brand-soft);
  color: var(--ec-brand-text);
  font-size: 11px;
  font-weight: 700;
}
.task-card-number {
  min-width: 0;
  overflow: hidden;
  color: var(--ec-muted);
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.task-card-top :deep(.van-icon) {
  flex: none;
  margin-left: auto;
  color: #94a3b8;
}
.task-card-customer {
  overflow: hidden;
  font-size: 15px;
  line-height: 1.35;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.task-card-subline {
  gap: 6px;
  color: var(--ec-muted);
  font-size: 12px;
  line-height: 1.35;
}
.task-card-contract {
  flex: none;
  color: var(--ec-brand-text);
}
.task-card-brief {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.task-card-bottom {
  justify-content: space-between;
  gap: 8px;
  padding-top: 5px;
  border-top: 1px solid #eef2f6;
}
.task-card-bottom :deep(.ec-tag) {
  flex: none;
}
.task-card-meta {
  min-width: 0;
  overflow: hidden;
  color: var(--ec-muted);
  font-size: 11px;
  text-align: right;
  text-overflow: ellipsis;
  white-space: nowrap;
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
.sheet-kicker {
  display: block;
  margin: 0 0 1px;
  color: var(--ec-muted);
  font-size: 12px;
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
.sheet-body.has-action-dock {
  padding-bottom: calc(104px + env(safe-area-inset-bottom));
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
.site-details dd.site-value {
  overflow-wrap: anywhere;
}
.contact-phone {
  display: inline-flex !important;
  align-items: center;
  gap: 4px;
  padding: 0 !important;
  border-radius: 0 !important;
  background: transparent !important;
  color: var(--ec-brand-text) !important;
  white-space: nowrap;
}
.work-description {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.visit-summary {
  padding-top: 10px;
  border-top: 1px solid var(--ec-border);
}
.related-job {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
  min-height: 42px;
  border-bottom: 1px solid var(--ec-border) !important;
  color: var(--ec-ink) !important;
  text-align: left;
}
.related-job:last-child {
  border-bottom: 0 !important;
}
.related-job :deep(.van-icon) {
  flex: none;
  color: var(--ec-muted);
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
  align-items: center;
  gap: 10px;
  padding: 12px 16px calc(12px + env(safe-area-inset-bottom));
  border-top: 1px solid var(--ec-border);
  flex: none;
}
.dock > .task-requeue {
  flex: 0 0 auto;
  min-width: 0;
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
.material-heading h2 {
  margin: 4px 0;
  font-size: 19px;
}
.material-tools {
  margin: 4px 2px 12px;
  color: var(--ec-muted);
}
.material-filter {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 38px;
  padding: 0 12px;
  border: 1px solid var(--ec-border);
  border-radius: 10px;
  background: var(--ec-surface);
  color: var(--ec-brand-text);
}
.material-filter b {
  display: inline-grid;
  place-items: center;
  min-width: 18px;
  height: 18px;
  padding: 0 4px;
  border-radius: 10px;
  background: var(--ec-brand);
  color: white;
  font-size: 11px;
}
.material-card {
  border: 1px solid var(--ec-border);
  border-radius: 13px;
  background: var(--ec-surface);
}
.material-card > .line:first-child {
  color: var(--ec-ink);
}
.material-card > .line:first-child b {
  color: var(--ec-brand-text);
  font-variant-numeric: tabular-nums;
}
.material-meta {
  font-size: 13px;
  color: var(--ec-muted);
}
.material-card > small {
  color: var(--ec-muted);
}
.material-filter-actions {
  flex: 0 0 auto;
  display: flex;
  gap: 10px;
  padding: 12px 0 calc(12px + env(safe-area-inset-bottom));
  border-top: 1px solid var(--ec-border);
  background: var(--ec-surface);
}
.material-filter-actions .van-button {
  flex: 1;
}
:global(.van-popup.material-filter-popup) {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  padding: max(12px, env(safe-area-inset-top)) 16px 0;
}
.material-filter-popup__header {
  flex: 0 0 auto;
  padding-bottom: 10px;
}
.material-filter-popup__header h3 {
  margin: 0;
}
.material-filter-popup__scroll {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding-bottom: 8px;
  -webkit-overflow-scrolling: touch;
}
.document-filters {
  gap: 2px;
}
.document-filters button {
  font-size: 12px;
  padding: 0 5px;
}
.document-filters small {
  opacity: 0.72;
}
.document-work {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  padding: 12px;
  border-radius: 10px;
  background: var(--ec-canvas);
  color: var(--ec-ink) !important;
}
.document-files {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}
.document-files a {
  min-width: 0;
  color: var(--ec-brand-text);
  font-size: 12px;
  line-height: 1.4;
  overflow-wrap: anywhere;
  text-decoration: none;
}
.document-files img {
  display: block;
  width: 100%;
  height: 110px;
  object-fit: cover;
  border: 1px solid var(--ec-border);
  border-radius: 8px;
  background: var(--ec-canvas);
}
.signature-waiting {
  color: #a55310;
  font-weight: 700;
}
.supplement-upload {
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px solid var(--ec-border);
}
.call-followups {
  margin-top: 14px;
}
.call-card {
  padding: 13px;
  border: 1px solid var(--ec-border);
  border-radius: 12px;
  background: var(--ec-surface);
}
.call-card > b {
  display: block;
  margin-top: 8px;
}
.call-description {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.call-detail {
  display: grid;
  grid-template-columns: minmax(70px, auto) minmax(0, 1fr);
  gap: 10px;
  margin: 14px 0;
}
.call-detail dt {
  color: var(--ec-muted);
}
.call-detail dd {
  margin: 0;
  overflow-wrap: anywhere;
  text-align: right;
}
.call-event {
  padding: 10px 12px;
  border-left: 2px solid var(--ec-brand);
  border-radius: 0 8px 8px 0;
  background: var(--ec-canvas);
}
.call-event small {
  float: right;
  color: var(--ec-muted);
}
.call-event p {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
</style>
