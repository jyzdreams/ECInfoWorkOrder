<script setup lang="ts">
import { t, language } from "../shared/preferences";
import { showToast, showConfirmDialog } from "vant";
import type { UploaderFileListItem } from "vant";
import { inject, ref, computed, nextTick, watch, onMounted } from "vue";
import { api } from "../shared/api";
import { today, label, type Task } from "../shared/field";
const props = defineProps<{
  simple: boolean;
  task: Task;
  compact?: boolean;
  expenseOnly?: boolean;
  revisionId?: number;
}>();
const emit = defineEmits(["saved", "travel", "discard"]);

const step = ref(0),
  expanded = ref(false),
  day = ref(today()),
  before = ref<UploaderFileListItem[]>([]);
const dialog = ref(false),
  canvas = ref<HTMLCanvasElement>(),
  files = ref<UploaderFileListItem[]>([]);
const mode = ref(""),
  busy = ref(false),
  error = ref(""),
  notice = ref(false);
const content = ref(""),
  missing = ref(false),
  reason = ref(""),
  quote = ref(false),
  signed = ref(false);
const instant = ref(false),
  paid = ref(false),
  method = ref("CASH"),
  note = ref(""),
  proof = ref<UploaderFileListItem[]>([]);
const canRepair = computed(
  () =>
    !props.task.parentOrderId &&
    ["INSPECTION", "P_INSTANT"].includes(props.task.orderType),
);
const quickPhrases = computed(() => [
  t(
    "已更換配件並測試正常",
    "已更换配件并测试正常",
    "Replaced parts and tested; operating normally",
  ),
  t("已清潔保養及復位", "已清洁保养及复位", "Cleaned, serviced, and reset"),
  t(
    "現場檢查系統運行正常",
    "现场检查系统运行正常",
    "On-site system check passed",
  ),
  t(
    "已臨時修復待進一步報價",
    "已临时修复待进一步报价",
    "Temporarily repaired; quotation follow-up needed",
  ),
]);
function appendQuickPhrase(phrase: string) {
  const existing = content.value.trimEnd();
  content.value = existing ? `${existing}\n${phrase}` : phrase;
}
const item = () => ({ name: "", model: "", location: "" });
const items = ref([item()]);
type Expense = {
  id: number;
  prevId: number | null;
  amount: number;
  createdBy: number;
  transportMode: string;
  remark?: string;
};
const revisions = ref<Expense[]>([]),
  prevId = ref<number>(),
  amount = ref<string>(),
  transport = ref("BUS");
const base = computed(() => "work-orders/" + props.task.orderId + "/");
const travel = computed(() => mode.value === "travel-expenses");
const title = computed(() =>
  travel.value
    ? t("车资登记 / 后补", "車資登記 / 後補")
    : mode.value === "sr"
      ? t("填交服务单 (SR)", "填交服務單 (SR)")
      : t("填交完工纸", "填交完工紙"),
);
// [F18] 只列本人可追加的末次车资
function validAmount(value: string) {
  return Number(value) > 0 && /^\d*(\.\d{0,2})?$/.test(value);
}
const empty = () => ({
  paperNo: "",
  otherSystem: "",
  otherPurpose: "",
  decision: "",
  systemTypes: [] as string[],
  workPurposes: [] as string[],
  followUpNote: "",
  materialUsedNote: "",
  signerName: "",
  satisfaction: "",
  paperMode: "ELECTRONIC",
});
const form = ref(empty()),
  original = ref<UploaderFileListItem[]>([]),
  materials = ref<
    {
      name: string;
      model: string;
      qty: number;
      unit?: string;
      amount?: number;
    }[]
  >([]);
const physical = computed(
  () =>
    mode.value === "completion-paper" && form.value.paperMode === "PHYSICAL",
);
const systems = [
  "CCTV",
  "Access Control",
  "Intercom",
  "PA",
  "Alarm",
  "SMATV",
  "IT",
  "Car Park",
  "Doorphone",
  "Others",
];
const purposes = ["Routine Check", "Fault Report", "Emergency Call", "Others"];
const leave = ref(false),
  scanText = ref(""),
  scanning = ref(false);
function exitForm(discard = false) {
  if (discard) {
    localStorage.removeItem(draftKey(mode.value));
    attachments.delete(draftKey(mode.value));
  } else persist(true);
  leave.value = false;
  dialog.value = false;
  scan();
  if (discard) emit("discard");
}
function toggle(list: string[], s: string) {
  const i = list.indexOf(s);
  if (i < 0) list.push(s);
  else list.splice(i, 1);
}
function speak(follow = false) {
  const w = window as any,
    Speech = w.SpeechRecognition || w.webkitSpeechRecognition;
  const unavailable = () =>
    showToast(
      t(
        "无法使用语音，请手动输入",
        "無法使用語音，請手動輸入",
        "Voice unavailable. Please type instead.",
      ),
    );
  if (!Speech) return unavailable();
  try {
    const recognition = new Speech();
    recognition.lang =
      language.value === "zh-HK"
        ? "yue-Hant-HK"
        : language.value === "en"
          ? "en-US"
          : "zh-CN";
    recognition.onerror = unavailable;
    recognition.onresult = (e: any) => {
      const text = e.results[0][0].transcript;
      if (follow) form.value.followUpNote += text;
      else content.value += text;
    };
    recognition.start();
  } catch {
    unavailable();
  }
}
async function recognize(item: UploaderFileListItem | UploaderFileListItem[]) {
  if (Array.isArray(item) || !item.file || scanning.value) return;
  scanning.value = true;
  const data = new FormData();
  data.append("file", item.file);
  try {
    const r = await api<{
      paperNo?: string;
      day?: string;
      work?: string;
      systems: string[];
      source: string;
    }>("mobile/ocr", "POST", data);
    if (r.paperNo) form.value.paperNo = r.paperNo;
    if (r.day) day.value = r.day;
    if (r.work) content.value = r.work;
    form.value.systemTypes = [
      ...new Set([...form.value.systemTypes, ...r.systems]),
    ];
    const result = [r.paperNo, r.day, r.work, ...r.systems]
      .filter(Boolean)
      .join(" · ");
    scanText.value =
      (r.source === "filename"
        ? t("文件名提取", "檔案名稱提取", "Filename")
        : r.source === "pdf"
          ? "PDF"
          : "OCR") +
      " · " +
      (result
        ? t("请核对", "請核對", "Review") + " " + result
        : t(
            "未识别到字段，请手填",
            "未識別到欄位，請手填",
            "No fields recognized. Enter manually.",
          ));
  } catch {
    scanText.value = t(
      "识别失败，请手填",
      "識別失敗，請手填",
      "Recognition failed. Enter manually.",
    );
  } finally {
    scanning.value = false;
  }
}
const ratings = computed(() => ({
  非常满意: t("非常满意", "非常滿意", "Very satisfied"),
  满意: t("满意", "滿意"),
  一般: t("一般", "一般", "Fair"),
  不满意: t("不满意", "不滿意"),
}));
const defaultMode = computed(() =>
  props.task.status === "SUBMITTED" || props.task.orderType === "CM"
    ? "completion-paper"
    : "sr",
);
const allowed = computed(
  () =>
    props.expenseOnly ||
    props.task.status === "STARTED" ||
    (props.task.orderStatus !== "COMPLETED" &&
      ["P_NORMAL", "P_INSTANT"].includes(props.task.orderType)),
);
const draftKey = (action: string) =>
  [
    "ec15",
    props.task.technicianId,
    props.task.orderNo,
    props.task.id,
    action,
  ].join(":");
function cached(action: string) {
  try {
    return localStorage.getItem(draftKey(action));
  } catch {
    return null;
  }
}
const draft = ref(""),
  tip = ref("");
function scan() {
  draft.value =
    [defaultMode.value, "sr", "completion-paper"].find((a) => cached(a)) || "";
}
onMounted(scan);
watch(
  original,
  (photos) => {
    if (photos.length && error.value === "ORIGINAL_REQUIRED") error.value = "";
  },
  { deep: true },
);
watch(prevId, (id) => {
  if (!travel.value || !id) return;
  const entry = revisions.value.find((e) => e.id === id);
  if (entry) {
    amount.value = String(entry.amount);
    transport.value =
      entry.transportMode === "MTR" ? "BUS" : entry.transportMode;
    content.value = entry.remark || "";
  }
});
const fields = {
  form,
  day,
  content,
  missing,
  reason,
  quote,
  items,
  instant,
  paid,
  amount,
  method,
  note,
};
const attachments = inject<Map<string, UploaderFileListItem[][]>>(
  "draft-files",
  new Map(),
);
function persist(manual = false) {
  if (!dialog.value || !mode.value || travel.value || busy.value) return;
  const data = Object.fromEntries(
    Object.entries(fields).map(([k, v]) => [k, v.value]),
  );
  try {
    attachments.set(draftKey(mode.value), [
      before.value,
      files.value,
      original.value,
      proof.value,
    ]);
    localStorage.setItem(draftKey(mode.value), JSON.stringify(data));
    scan();
    if (manual)
      tip.value = t(
        "草稿已暂存，重新打开请补附件和签名",
        "草稿已暫存，重新開啟請補附件和簽名",
      );
  } catch {
    tip.value = t("暂存失败，请勿离开", "暫存失敗，請勿離開");
  }
}
watch(
  [...Object.values(fields), before, files, original, proof],
  () => persist(),
  { deep: true, flush: "sync" },
);
let ink = "";
async function open(action: string) {
  dialog.value = false;
  ink = "";
  form.value = empty();
  original.value = [];
  tip.value = "";
  materials.value = [];
  step.value = 0;
  day.value = (props.task.startAt || "").slice(0, 10) || today();
  expanded.value = false;
  before.value = [];
  scanText.value = "";
  mode.value = action;
  instant.value =
    action === "sr" && canRepair.value && props.task.orderType === "P_INSTANT";
  paid.value = false;
  proof.value = [];
  method.value = "CASH";
  note.value = "";
  notice.value = false;
  error.value = content.value = reason.value = "";
  missing.value = quote.value = signed.value = false;
  items.value = [item()];
  transport.value = "BUS";
  amount.value = undefined;
  prevId.value = 0;
  revisions.value = [];
  await nextTick();
  files.value = [];
  if (action === "completion-paper")
    api<{ materials: typeof materials.value }>(base.value + "summary")
      .then((v) => (materials.value = v.materials))
      .catch(() => (error.value = "ERROR"));
  if (!travel.value && cached(action)) {
    try {
      const data = JSON.parse(cached(action)!);
      for (const [k, v] of Object.entries(fields))
        if (k in data) v.value = data[k];
      const saved = attachments.get(draftKey(action));
      if (saved) {
        [before.value, files.value, original.value, proof.value] = saved;
        if (props.task.photoWarning) {
          before.value = [];
          files.value = [];
        }
      }
      const previous: Record<string, string> = {
        保養: "保养",
        維修: "维修",
        檢查: "检查",
        安裝: "安装",
        調試: "调试",
        滿意: "满意",
        不滿意: "不满意",
      };
      form.value.workPurposes = form.value.workPurposes.map(
        (x) => previous[x] || x,
      );
      form.value.satisfaction =
        previous[form.value.satisfaction] || form.value.satisfaction;
      tip.value = saved
        ? t(
            "已恢复草稿及本次会话附件，请重新签名",
            "已恢復草稿及本次登入附件，請重新簽名",
            "Draft and session files restored. Sign again.",
          )
        : t("已恢复草稿，请补附件和签名", "已恢復草稿，請補附件和簽名");
    } catch {
      tip.value = t("无法恢复草稿", "無法恢復草稿");
    }
  }
  dialog.value = true;
  if (travel.value) {
    busy.value = true;
    try {
      const { travelExpenses: rows } = await api<{ travelExpenses: Expense[] }>(
        base.value + "summary",
      );
      revisions.value = rows.filter(
        (e) =>
          e.createdBy === props.task.technicianId &&
          !rows.some((r) => r.prevId === e.id),
      );
      prevId.value = props.revisionId || 0;
    } catch {
      error.value = "ERROR";
    } finally {
      busy.value = false;
    }
  }
}
// [门禁8] 使用画布实际尺寸换算笔迹
function draw(e: PointerEvent) {
  const c = canvas.value!,
    ctx = c.getContext("2d")!,
    r = c.getBoundingClientRect();
  const x = ((e.clientX - r.left) * c.width) / r.width,
    y = ((e.clientY - r.top) * c.height) / r.height;
  if (e.type === "pointerdown") {
    c.setPointerCapture(e.pointerId);
    ctx.beginPath();
    ctx.moveTo(x, y);
  } else if (c.hasPointerCapture(e.pointerId)) {
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.lineTo(x, y);
    ctx.stroke();
    signed.value = true;
  }
}
function clear() {
  canvas.value?.getContext("2d")?.clearRect(0, 0, 640, 300);
  ink = "";
  signed.value = false;
}
const uploaded = new WeakMap<File, number>();
async function upload(file: File, prefix = "") {
  if (uploaded.has(file)) return uploaded.get(file)!;
  const data = new FormData();
  data.append("file", file, prefix + file.name);
  const { id } = await api<{ id: number }>("files/upload", "POST", data);
  uploaded.set(file, id);
  return id;
}
let last = "",
  key = "";
// [F16~F18] 同一份请求重试沿用幂等键
const workField = ref<HTMLLabelElement>();
async function submit() {
  if (busy.value) return;
  if (!travel.value && step.value < 2) {
    if (step.value === 0 && (!day.value || !content.value.trim())) {
      error.value = "WORK_REQUIRED";
      if (!content.value.trim()) {
        showToast({
          message: t("请填写工作内容", "請填寫工作內容"),
          zIndex: 99999,
        });
        await nextTick();
        workField.value?.querySelector("textarea")?.focus();
        workField.value?.scrollIntoView({ block: "center" });
      }
      return;
    }
    if (step.value === 1 && physical.value && !original.value[0]?.file) {
      error.value = "ORIGINAL_REQUIRED";
      return;
    }
    if (step.value === 0) {
      const f = form.value;
      if (
        !f.paperNo.trim() ||
        !f.followUpNote.trim() ||
        !f.systemTypes.length ||
        !f.workPurposes.length ||
        (f.systemTypes.includes("Others") && !f.otherSystem?.trim()) ||
        (f.workPurposes.includes("Others") && !f.otherPurpose?.trim())
      )
        return void showToast(
          t(
            "请填写纸单号、系统、工作目的和跟进事项",
            "請填寫紙單號、系統、工作目的和跟進事項",
            "Complete paper number, systems, objectives and follow-up",
          ),
        );
    }
    if (
      step.value === 1 &&
      mode.value === "completion-paper" &&
      !props.task.photoWarning &&
      (!before.value.some((x) => x.file) || !files.value.some((x) => x.file))
    )
      return void showToast(
        t(
          "请上传施工前后照片",
          "請上傳施工前後照片",
          "Add before and after photos",
        ),
      );
    error.value = "";
    step.value++;
    if (step.value === 2 && ink && !physical.value) {
      await nextTick();
      const img = new Image();
      img.onload = () => canvas.value?.getContext("2d")?.drawImage(img, 0, 0);
      img.src = ink;
    }
    return;
  }
  if (
    !travel.value &&
    (physical.value || !missing.value) &&
    !form.value.signerName.trim()
  )
    return void showToast(
      t("请填写签署人姓名", "請填寫簽署人姓名", "Enter signer name"),
    );
  if (
    mode.value === "sr" &&
    !instant.value &&
    (!form.value.decision ||
      (quote.value &&
        (!items.value.length ||
          items.value.some(
            (x) => !x.model.trim() || !x.location.trim() || !x.name.trim(),
          ))))
  )
    return void showToast(
      t(
        "请选择是否报价并补齐货品、型号和位置",
        "請選擇是否報價並補齊貨品、型號和位置",
        "Select quote decision and complete item, model and location",
      ),
    );
  const selected = files.value.flatMap((item) =>
    item.file ? [item.file] : [],
  );
  error.value = "";
  if (travel.value && transport.value === "TAXI" && !selected.length) {
    error.value = "RECEIPT_REQUIRED";
    return;
  }
  if (!travel.value && !physical.value) {
    if (!missing.value && !signed.value) {
      error.value = "SIGN_REQUIRED";
      return;
    }
    if (missing.value && !reason.value.trim()) {
      error.value = "MISSING_REASON";
      return;
    }
  }
  busy.value = true;
  try {
    let body;
    if (travel.value) {
      body = {
        transportMode: transport.value,
        amount: Number(amount.value),
        prevId: prevId.value || undefined,
        remark: content.value,
        receiptFileId: selected.length ? await upload(selected[0]) : undefined,
      };
    } else {
      let signatureFileId;
      if (!missing.value && !physical.value) {
        const blob = await new Promise<Blob>((resolve, reject) =>
          canvas.value!.toBlob((b) => (b ? resolve(b) : reject()), "image/png"),
        );
        signatureFileId = await upload(
          new File([blob], "signature.png", { type: "image/png" }),
        );
      }
      const photoFileIds: number[] = [];
      // 日期保存在正文，照片按施工前后命名，沿用文件接口。
      for (const [prefix, photos] of [
        [
          "Before",
          props.task.photoWarning
            ? []
            : before.value.flatMap((x) => (x.file ? [x.file] : [])),
        ],
        ["After", props.task.photoWarning ? [] : selected],
      ] as const) {
        for (const file of photos)
          photoFileIds.push(await upload(file, prefix + "-"));
      }
      body = {
        content: {
          ...form.value,
          satisfaction:
            mode.value === "sr" ? form.value.satisfaction : undefined,
          srOriginal: mode.value === "sr" && !!original.value[0]?.file,
          day: day.value,
          work: content.value,
        },
        originalFileId:
          (physical.value || mode.value === "sr") && original.value[0]?.file
            ? await upload(original.value[0].file, "Original-")
            : undefined,
        missingSignature: !physical.value && missing.value,
        missingReason:
          !physical.value && missing.value ? reason.value : undefined,
        signatureFileId,
        photoFileIds,
        instantRepair: instant.value,
        paidOnSite: instant.value && paid.value,
        ...(instant.value && paid.value
          ? {
              paymentMethod: method.value,
              paymentAmount: Number(amount.value),
              paymentNote: note.value,
              paymentFileId: proof.value[0]?.file
                ? await upload(proof.value[0].file)
                : undefined,
            }
          : {}),
        needQuote: quote.value,
        quoteItems: quote.value ? items.value : undefined,
      };
    }
    const path =
      mode.value === "sr"
        ? "dispatches/" + props.task.id + "/sr"
        : base.value + mode.value;
    const hash = path + JSON.stringify(body);
    if (hash !== last) {
      key = crypto.randomUUID();
      last = hash;
    }
    // 车资是独立单据。签交成功后再提交，失败时保留单独后补入口。
    await api(path, "POST", body, key);
    if (!travel.value) {
      try {
        attachments.delete(draftKey(mode.value));
        localStorage.removeItem(draftKey(mode.value));
        if (props.task.orderType === "CM")
          localStorage.removeItem(
            draftKey(mode.value === "sr" ? "completion-paper" : "sr"),
          );
      } catch {}
      scan();
    }
    last = "";
    const ask = !travel.value;
    notice.value = true;
    dialog.value = false;
    if (
      ask &&
      (await showConfirmDialog({
        message: t(
          "是否立即填报车资？",
          "是否立即填報車資？",
          "Record fare now?",
        ),
        confirmButtonText: t("立即填报", "立即填報", "Record now"),
        cancelButtonText: t("稍后", "稍後", "Later"),
      })
        .then(() => true)
        .catch(() => false))
    )
      emit("travel");
    emit("saved");
  } catch (e) {
    const code = (e as { code: string }).code;
    error.value =
      code === "REASON_REQUIRED" ? "MISSING_REASON" : code || "ERROR";
  } finally {
    busy.value = false;
  }
}
</script>
<template>
  <div class="actions">
    <van-button
      block
      v-if="allowed"
      type="primary"
      @click="open(expenseOnly ? 'travel-expenses' : draft || defaultMode)"
    >
      {{
        compact
          ? t("填报单据", "填報單據", "Fill report")
          : expenseOnly
            ? revisionId
              ? t("修订车资", "修訂車資")
              : t("补报车资", "補報車資")
            : draft
              ? t("有草稿 · 恢复", "有草稿 · 恢復")
              : defaultMode === "sr"
                ? t("填交服务单 (SR)", "填交服務單 (SR)")
                : t("填交完工纸", "填交完工紙")
      }}</van-button
    >
    <span role="status" v-if="notice">{{ t("已提交", "已提交") }}</span>
  </div>
  <van-popup
    class="wizard"
    round
    v-model:show="dialog"
    :close-on-click-overlay="false"
    @click-overlay="!busy && (travel ? (dialog = false) : (leave = true))"
    @closed="mode = ''"
  >
    <van-popup round v-model:show="leave" style="width: 80%; padding: 20px"
      ><van-button block type="primary" @click="exitForm()">{{
        t("保存草稿", "儲存草稿", "Save draft")
      }}</van-button
      ><van-button block @click="leave = false">{{
        t("继续编辑", "繼續編輯", "Keep editing")
      }}</van-button
      ><van-button block @click="exitForm(true)">{{
        t("放弃离开", "放棄離開", "Discard")
      }}</van-button></van-popup
    >
    <van-form v-if="mode" @submit="submit">
      <h2>{{ title }}</h2>
      <p
        v-if="task.photoWarning"
        role="alert"
        style="
          background: #a32727;
          color: white;
          padding: 12px;
          border-radius: 8px;
        "
      >
        {{ t("不可拍照") }} · {{ task.photoWarning }}
      </p>
      <p v-if="tip">{{ tip }}</p>
      <details v-if="mode === 'completion-paper'">
        <summary>
          {{ t("成交维修 / 物料清单", "成交維修 / 物料清單") }} ({{
            materials.length
          }})
        </summary>
        <p v-for="(m, i) in materials" :key="i">
          {{ m.name }} · {{ m.model }} × {{ m.qty }} {{ m.unit }} · HKD
          {{ m.amount ?? "—" }}
        </p>
      </details>
      <template v-if="!travel">
        <van-button
          block
          native-type="button"
          :icon="expanded ? 'arrow-up' : 'arrow-down'"
          @click="expanded = !expanded"
          >{{
            task.visitId
              ? "" + task.visitNo + "/" + task.totalVisits + " · "
              : ""
          }}{{ task.customerName }} · {{ task.orderNo }}</van-button
        >
        <p v-if="expanded">{{ task.contractNo }} · {{ task.address }}</p>
        <van-steps :active="step" active-color="var(--ec-brand-text)"
          ><van-step>{{ t("施工记录", "施工記錄") }}</van-step
          ><van-step>{{ t("照片与单据", "照片與單據") }}</van-step
          ><van-step>{{ t("签认与提交", "簽認與提交") }}</van-step></van-steps
        >
      </template>
      <fieldset :disabled="busy" :inert="busy">
        <template v-if="travel">
          <label
            >{{ t("修订记录", "修訂記錄")
            }}<van-radio-group v-model="prevId"
              ><van-radio :name="0">{{ t("新增车资", "新增車資") }}</van-radio
              ><van-radio v-for="e in revisions" :key="e.id" :name="e.id"
                >#{{ e.id }} · $ {{ e.amount }}</van-radio
              ></van-radio-group
            ></label
          >
          <label
            >{{ t("交通方式", "交通方式")
            }}<van-radio-group direction="horizontal" v-model="transport">
              <van-radio name="TAXI">{{
                t("出租车", "的士", "Taxi")
              }}</van-radio><van-radio name="BUS">{{
                t("公共交通", "公共交通", "Public transport")
              }}</van-radio
              ><van-radio name="VAN">{{
                t("公司车", "公司車", "Company car")
              }}</van-radio
              ><van-radio name="OTHER">{{
                t("步行或其他", "步行或其他", "Walk or other")
              }}</van-radio>
            </van-radio-group></label
          >
          <label
            >{{ t("金额", "金額") }}<span
              class="required-mark"
              aria-hidden="true"
              >*</span
            >
            <van-field
              required
              type="number"
              :rules="[
                {
                  required: true,
                  validator: validAmount,
                  message: t(
                    '请输入大于零且最多两位小数的金额',
                    '請輸入大於零且最多兩位小數的金額',
                  ),
                },
              ]"
              v-model="amount"
          /></label>
          <label
            >{{ t("备注", "備註")
            }}<van-field maxlength="500" v-model="content"
          /></label>
          <label
            >{{ t("收据", "收據")
            }}<span
              v-if="transport === 'TAXI'"
              class="required-mark"
              aria-hidden="true"
              >*</span
            ><van-uploader
              v-model="files"
              :max-count="1"
              accept="image/jpeg,image/png,application/pdf"
          /></label>
        </template>
        <template v-else>
          <template v-if="step === 0">
            <van-radio-group
              v-if="task.orderType === 'CM'"
              :model-value="mode"
              direction="horizontal"
              @update:model-value="(a) => open(String(a))"
              ><van-radio name="sr">{{ t("服务单", "服務單") }} SR</van-radio
              ><van-radio name="completion-paper">{{
                t("完工纸", "完工紙")
              }}</van-radio></van-radio-group
            >
            <template v-if="mode === 'sr'"
              ><van-uploader
                :after-read="recognize"
                accept="image/*,application/pdf"
                ><van-button
                  :loading="scanning"
                  icon="photograph"
                  native-type="button"
                  >{{ t("拍照识别", "拍照識別", "Scan") }} SR · OCR</van-button
                ></van-uploader
              >
              <p role="status">{{ scanText }}</p></template
            >
            <van-field
              required
              v-model="form.paperNo"
              maxlength="100"
              :label="t('纸单号', '紙單號')"
            />
            <van-field
              v-model="day"
              type="date"
              required
              :label="t('施工日期', '施工日期')"
            />
            <label ref="workField"
              >{{ t("工作内容", "工作內容") }}<span
                class="required-mark"
                aria-hidden="true"
                >*</span
              >
              <van-field
                required
                type="textarea"
                :error-message="
                  error === 'WORK_REQUIRED' && !content.trim()
                    ? t('请填写工作内容', '請填寫工作內容')
                    : ''
                "
                rows="3"
                v-model.trim="content"
              />
            </label>
            <div class="quick-phrases">
              <p>
                {{
                  t(
                    "常用故障 / 处理快捷词",
                    "常用故障 / 處理快捷詞",
                    "Quick service phrases",
                  )
                }}
              </p>
              <div
                role="group"
                :aria-label="
                  t(
                    '常用故障 / 处理快捷词',
                    '常用故障 / 處理快捷詞',
                    'Quick service phrases',
                  )
                "
              >
                <button
                  v-for="phrase in quickPhrases"
                  :key="phrase"
                  type="button"
                  class="quick-phrase"
                  @click="appendQuickPhrase(phrase)"
                >
                  {{ phrase }}
                </button>
              </div>
            </div>
            <van-button native-type="button" size="small" @click="speak()"
              >🎤 {{ t("语音输入", "語音輸入", "Dictate") }}</van-button
            >
            <h4>
              {{ t("系统", "系統", "Systems") }}
              <span class="required-mark" aria-hidden="true">*</span>
            </h4>
            <div class="chips">
              <button
                type="button"
                v-for="x in systems"
                :aria-pressed="form.systemTypes.includes(x)"
                @click="toggle(form.systemTypes, x)"
              >
                {{ x }}
              </button>
            </div>
            <van-field
              v-if="form.systemTypes.includes('Others')"
              required
              v-model="form.otherSystem"
              :label="t('其他系统', '其他系統', 'Other system')"
            />
            <h4>
              {{ t("工作目的", "工作目的", "Objective") }}
              <span class="required-mark" aria-hidden="true">*</span>
            </h4>
            <div class="chips">
              <button
                type="button"
                v-for="x in purposes"
                :aria-pressed="form.workPurposes.includes(x)"
                @click="toggle(form.workPurposes, x)"
              >
                {{ x }}
              </button>
            </div>
            <van-field
              v-if="form.workPurposes.includes('Others')"
              required
              v-model="form.otherPurpose"
              :label="t('其他目的', '其他目的', 'Other objective')"
            />
            <van-button native-type="button" size="small" @click="speak(true)"
              >🎤 {{ t("语音输入", "語音輸入", "Dictate") }}</van-button
            >
            <van-field
              type="textarea"
              rows="2"
              required
              :label="t('需跟进事项', '需跟進事項')"
              v-model="form.followUpNote"
            /><van-field
              type="textarea"
              rows="2"
              :label="t('材料使用备注', '材料使用備註')"
              v-model="form.materialUsedNote"
            /> </template
          ><template v-if="step === 1">
            <template v-if="mode === 'completion-paper'"
              ><van-radio-group
                @change="error = ''"
                v-model="form.paperMode"
                direction="horizontal"
                ><van-radio name="ELECTRONIC">{{
                  t("电子完工纸", "電子完工紙")
                }}</van-radio
                ><van-radio name="PHYSICAL">{{
                  t("实体完工纸", "實體完工紙")
                }}</van-radio></van-radio-group
              >
              <label v-if="physical"
                >{{ t("已签署正本", "已簽署正本", "Signed original") }}<span
                  class="required-mark"
                  aria-hidden="true"
                  >*</span
                ><van-uploader
                  v-model="original"
                  accept="image/*,.pdf"
                  :max-count="1" /></label
            ></template>
            <p v-if="task.photoWarning" class="photo-gate" role="status">
              {{
                t(
                  "此地址禁止拍照，已跳过施工前后照片。",
                  "此地址禁止拍照，已跳過施工前後照片。",
                  "Photography is not allowed at this site. Before and after photos are skipped.",
                )
              }}
            </p>
            <div v-else class="photos">
              <label
                >{{ t("施工前 · Before") }}<span
                  v-if="mode === 'completion-paper'"
                  class="required-mark"
                  aria-hidden="true"
                  >*</span
                ><van-uploader
                  v-model="before"
                  multiple
                  accept="image/png,image/jpeg"
              /></label>
              <label
                >{{ t("施工后", "施工後") }} · After<span
                  v-if="mode === 'completion-paper'"
                  class="required-mark"
                  aria-hidden="true"
                  >*</span
                ><van-uploader
                  v-model="files"
                  multiple
                  accept="image/png,image/jpeg"
              /></label>
            </div>
            <label v-if="mode === 'sr'"
              >{{ t("已签署正本", "已簽署正本", "Signed original")
              }}<van-uploader
                v-model="original"
                accept="image/*,application/pdf"
                :max-count="1" /></label
          ></template>
          <div v-if="step === 2">
            <template v-if="mode === 'sr'">
              <van-checkbox
                v-if="canRepair"
                v-model="instant"
                :disabled="task.orderType === 'P_INSTANT'"
                @change="
                  quote = false;
                  paid = false;
                "
                >{{
                  t("现场即时维修（客户已同意）", "現場即時維修（客戶已同意）")
                }}</van-checkbox
              >
              <template v-if="instant">
                <van-checkbox v-model="paid">{{
                  t("现场已收款", "現場已收款")
                }}</van-checkbox>
                <template v-if="paid">
                  <van-field
                    v-model="amount"
                    required
                    type="number"
                    :label="t('收款金额', '收款金額')"
                    placeholder="HKD"
                    :rules="[
                      {
                        required: true,
                        validator: validAmount,
                        message: t(
                          '请输入正数，最多两位小数',
                          '請輸入正數，最多兩位小數',
                        ),
                      },
                    ]"
                  />
                  <van-radio-group
                    v-model="method"
                    direction="horizontal"
                    class="methods"
                  >
                    <van-radio name="CASH">{{
                      t("现金", "現金")
                    }}</van-radio><van-radio name="FPS"
                      >{{ t("转数快", "轉數快") }} FPS</van-radio
                    ><van-radio name="TRANSFER">{{
                      t("转账", "轉帳")
                    }}</van-radio
                    ><van-radio name="CHEQUE">{{ t("支票") }}</van-radio
                    ><van-radio name="OTHER">{{ t("其他") }}</van-radio>
                  </van-radio-group>
                  <van-field
                    v-model="note"
                    :label="t('收款备注', '收款備註')"
                    maxlength="500"
                  />
                  <label
                    >{{ t("收款凭证", "收款憑證")
                    }}<van-uploader
                      v-model="proof"
                      :max-count="1"
                      accept="image/jpeg,image/png,application/pdf"
                  /></label>
                  <p>
                    {{
                      t("已现场收款 · 免二次收款", "已現場收款 · 免二次收款")
                    }}
                  </p>
                </template></template
              >
              <label v-else
                >{{ t("是否需要报价", "是否需要報價", "Quote required") }}<span
                  class="required-mark"
                  aria-hidden="true"
                  >*</span
                >
                <select
                  v-model="form.decision"
                  @change="quote = form.decision === 'yes'"
                >
                  <option disabled value="">
                    {{ t("请选择", "請選擇", "Choose") }}
                  </option>
                  <option value="yes">{{ t("是", "是", "Yes") }}</option>
                  <option value="no">{{ t("否", "否", "No") }}</option>
                </select></label
              >
              <template v-if="quote"
                ><div v-for="(row, i) in items" :key="i">
                  <van-field
                    required
                    :rules="[{ required: true }]"
                    v-model.trim="row.name"
                    :label="t('货品名', '貨品名', 'Item')"
                    :placeholder="t('货品名', '貨品名')"
                  />
                  <van-field
                    required
                    :rules="[{ required: true }]"
                    v-model="row.model"
                    :label="t('型号', '型號', 'Model')"
                    :placeholder="t('型号', '型號')"
                  />
                  <van-field
                    required
                    :rules="[{ required: true }]"
                    v-model="row.location"
                    :label="t('位置', '位置', 'Location')"
                    :placeholder="t('位置')"
                  />
                  <van-button
                    type="danger"
                    plain
                    native-type="button"
                    v-if="items.length > 1"
                    @click="items.splice(i, 1)"
                  >
                    {{ t("删除", "刪除") }}
                  </van-button>
                </div>
                <van-button
                  type="default"
                  native-type="button"
                  @click="items.push(item())"
                >
                  {{ t("添加货品", "新增貨品") }}
                </van-button></template
              >
            </template>
            <van-field
              :required="physical || !missing"
              :label="t('客户签署人', '客戶簽署人', 'Customer signer')"
              maxlength="80"
              v-model="form.signerName"
            />
            <template v-if="mode === 'sr'"
              ><h4>{{ t("客户满意度", "客戶滿意度") }}</h4>
              <van-radio-group
                direction="horizontal"
                v-model="form.satisfaction"
                ><van-radio
                  v-for="(caption, s) in ratings"
                  :key="s"
                  :name="s"
                  >{{ caption }}</van-radio
                ></van-radio-group
              >
            </template>
            <p v-if="physical">{{ t("已使用实体正本", "已使用實體正本") }}</p>
            <template v-else
              ><van-checkbox v-model="missing">{{
                t("缺客户签字", "缺客戶簽字")
              }}</van-checkbox>
              <label v-if="missing"
                >{{ t("缺签原因", "缺簽原因") }}<span
                  class="required-mark"
                  aria-hidden="true"
                  >*</span
                ><van-field
                  type="textarea"
                  rows="2"
                  v-model="reason"
                  required
                  :rules="[{ required: true }]"
                  maxlength="500"
              /></label>
              <div v-show="!missing">
                {{ t("客户签字", "客戶簽字", "Customer signature") }}<span
                  class="required-mark"
                  aria-hidden="true"
                  >*</span
                ><canvas
                  ref="canvas"
                  width="640"
                  height="300"
                  @pointerdown="draw"
                  @pointermove="draw"
                /><van-button
                  type="default"
                  native-type="button"
                  @click="clear"
                >
                  {{ t("重签", "重簽") }}
                </van-button>
              </div>
            </template>
          </div></template
        >
        <p v-if="error" role="alert">{{ label(error, simple) }}</p>
        <footer>
          <van-button
            v-if="!travel"
            native-type="button"
            @click="persist(true)"
            >{{ t("存草稿", "存草稿") }}</van-button
          >
          <van-button
            type="default"
            native-type="button"
            @click="
              !travel && step > 0
                ? ((ink = canvas?.toDataURL() || ink), step--, (error = ''))
                : travel
                  ? (dialog = false)
                  : (leave = true)
            "
            >{{
              !travel && step > 0 ? t("上一步") : t("取消")
            }}</van-button><van-button type="primary" native-type="submit">
            {{
              busy
                ? t("处理中…", "處理中…")
                : !travel && step < 2
                  ? t("下一步")
                  : t("确认提交", "確認提交")
            }}
          </van-button>
        </footer>
      </fieldset>
    </van-form>
  </van-popup>
</template>
<style scoped>
.required-mark {
  color: var(--ec-danger);
  font-weight: 700;
  margin-left: 3px;
}
:global(html.dark) .required-mark {
  color: #ff8585;
}
.quick-phrases {
  margin: 8px 0 12px;
}
.quick-phrases p {
  margin: 0 0 6px;
  color: var(--ec-muted);
  font-size: 12px;
}
.quick-phrases [role="group"] {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.quick-phrase {
  min-height: 42px;
  max-width: 100%;
  padding: 7px 10px;
  border: 1px solid var(--ec-border);
  border-radius: 999px;
  color: var(--ec-brand-text);
  background: var(--ec-brand-soft);
  font: inherit;
  font-size: 12px;
  line-height: 1.35;
  overflow-wrap: anywhere;
  text-align: left;
}
.photo-gate {
  padding: 10px 12px;
  border-radius: 8px;
  color: var(--ec-ink);
  background: var(--ec-brand-soft);
  overflow-wrap: anywhere;
}
.chips button,
select {
  padding: 8px 10px;
  border: 1px solid var(--ec-border);
  border-radius: 8px;
  color: inherit;
  background: transparent;
}
.chips button[aria-pressed="true"] {
  background: var(--ec-brand);
  color: white;
}
.wizard :deep(.van-field__label label) {
  margin: 0;
}
.wizard :deep(.van-field__label) {
  display: flex;
  align-items: center;
  gap: 4px;
}
.wizard :deep(.van-cell) {
  background: var(--ec-canvas);
  border-radius: 8px;
}
.wizard :deep(.van-button--block) {
  height: auto;
  padding: 8px;
  overflow-wrap: anywhere;
}

.photos {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}
.photos label {
  background: var(--ec-canvas);
  padding: 10px;
  border-radius: 10px;
}
.photos :deep(.van-uploader) {
  display: block;
  margin-top: 10px;
}
.wizard footer {
  position: sticky;
  bottom: -14px;
  z-index: 4;
  background: var(--ec-surface);
  padding: 12px 0;
  border-top: 1px solid var(--ec-border);
}
.wizard footer button {
  flex: 1;
}
.wizard h2 {
  font-size: 18px;
}
.wizard :deep(.van-steps) {
  margin: 12px 0;
}

.methods {
  flex-wrap: wrap;
}
.actions {
  min-width: 0;
}
.actions :deep(button) {
  width: 100%;
  padding: 0 4px;
}
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.chips label {
  display: flex;
  align-items: center;
  min-height: 44px;
  background: var(--ec-brand-soft);
  padding: 0 8px;
  border-radius: 9px;
  font-size: 13px;
  margin: 0;
}
.chips input {
  accent-color: var(--ec-brand);
}
.wizard h4 {
  margin: 12px 0 6px;
}
.wizard footer button {
  padding: 0 6px;
  min-height: 44px;
}
.wizard summary {
  min-height: 44px;
  color: var(--ec-brand-text);
}
fieldset {
  border: none;
  padding: 0;
  margin: 0;
  min-width: 0;
}
canvas {
  width: 100%;
  display: block;
  min-height: 44px;
  border: 1px solid #abc0d7;
  border-radius: 8px;
  font: inherit;
}
canvas {
  touch-action: none;
  background: #f6faff;
}
.mobile .check,
footer {
  display: flex;
  align-items: center;
  gap: 8px;
}

footer {
  margin-top: 12px;
  justify-content: space-between;
}
[role="alert"] {
  color: var(--ec-danger);
}
</style>
