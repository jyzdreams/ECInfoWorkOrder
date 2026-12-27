<script setup lang="ts">
import { t } from "../shared/preferences";
import { showToast } from "vant";
import type { UploaderFileListItem } from "vant";
import { ref, computed, nextTick, watch, onMounted } from "vue";
import { api } from "../shared/api";
import { today, label, type Task } from "../shared/field";
const props = defineProps<{
  simple: boolean;
  task: Task;
  expenseOnly?: boolean;
  revisionId?: number;
}>();
const emit = defineEmits(["saved"]);

const fareFailed = ref(false);
const step = ref(0),
  expanded = ref(false),
  day = ref(today()),
  before = ref<UploaderFileListItem[]>([]),
  fare = ref(false),
  fareAmount = ref(""),
  fareType = ref("MTR"),
  receipt = ref<UploaderFileListItem[]>([]);
let fareKey = "";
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
  transport = ref("MTR");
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
  materials = ref<{ name: string; model: string; qty: number }[]>([]);
const physical = computed(
  () =>
    mode.value === "completion-paper" && form.value.paperMode === "PHYSICAL",
);
const systems = [
  "Access Control",
  "CCTV",
  "PA",
  "Intercom",
  "Fire",
  "HVAC",
  "其他",
];
const purposes = computed(() => ({
  保养: t("保养", "保養"),
  维修: t("维修", "維修"),
  检查: t("检查", "檢查"),
  安装: t("安装", "安裝"),
  调试: t("调试", "調試"),
}));
const ratings = computed(() => ({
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
    transport.value = entry.transportMode;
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
  fare,
  fareType,
  fareAmount,
};
function persist(manual = false) {
  if (!dialog.value || !mode.value || travel.value || busy.value) return;
  const data = Object.fromEntries(
    Object.entries(fields).map(([k, v]) => [k, v.value]),
  );
  try {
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
watch(Object.values(fields), () => persist(), { deep: true, flush: "sync" });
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
  fare.value = false;
  fareAmount.value = "";
  fareType.value = "MTR";
  receipt.value = [];
  fareKey = crypto.randomUUID();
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
  transport.value = "MTR";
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
      tip.value = t("已恢复草稿，请补附件和签名", "已恢復草稿，請補附件和簽名");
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
    if (step.value === 1 && fare.value) {
      if (!validAmount(fareAmount.value)) {
        error.value = "PAYMENT_REQUIRED";
        return;
      }
      if (fareType.value === "TAXI" && !receipt.value[0]?.file) {
        error.value = "RECEIPT_REQUIRED";
        return;
      }
    }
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
        ["Before", before.value.flatMap((x) => (x.file ? [x.file] : []))],
        ["After", selected],
      ] as const) {
        for (const file of photos)
          photoFileIds.push(await upload(file, prefix + "-"));
      }
      body = {
        content: { ...form.value, day: day.value, work: content.value },
        originalFileId:
          physical.value && original.value[0]?.file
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
        localStorage.removeItem(draftKey(mode.value));
        if (props.task.orderType === "CM")
          localStorage.removeItem(
            draftKey(mode.value === "sr" ? "completion-paper" : "sr"),
          );
      } catch {}
      scan();
    }
    if (!travel.value && fare.value) {
      try {
        await api(
          base.value + "travel-expenses",
          "POST",
          {
            transportMode: fareType.value,
            amount: Number(fareAmount.value),
            receiptFileId: receipt.value[0]?.file
              ? await upload(receipt.value[0].file)
              : undefined,
          },
          fareKey,
        );
      } catch {
        fareFailed.value = true;
      }
    }
    last = "";
    if (travel.value) fareFailed.value = false;
    notice.value = true;
    dialog.value = false;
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
    <p role="alert" v-if="fareFailed">
      {{
        t("已交单，车资未保存，请单独后补", "已交單，車資未儲存，請單獨後補")
      }}
    </p>
    <van-button
      block
      v-if="allowed"
      type="primary"
      @click="open(expenseOnly ? 'travel-expenses' : draft || defaultMode)"
    >
      {{
        expenseOnly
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
    :close-on-click-overlay="!busy"
    @closed="mode = ''"
  >
    <van-form v-if="mode" @submit="submit">
      <h2>{{ title }}</h2>
      <p v-if="tip">{{ tip }}</p>
      <details v-if="mode === 'completion-paper'">
        <summary>
          {{ t("成交维修 / 物料清单", "成交維修 / 物料清單") }} ({{
            materials.length
          }})
        </summary>
        <p v-for="(m, i) in materials" :key="i">
          {{ m.name }} · {{ m.model }} × {{ m.qty }}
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
              <van-radio name="MTR">{{ t("地铁", "地鐵") }}</van-radio>
              <van-radio name="BUS">{{ t("巴士") }}</van-radio>
              <van-radio name="TAXI"
                >{{ t("出租车", "計程車") }} (Taxi)</van-radio
              >
              <van-radio name="VAN">{{ t("客货车", "客貨車") }}</van-radio>
              <van-radio name="OTHER">{{ t("其他") }}</van-radio>
            </van-radio-group></label
          >
          <label
            >{{ t("金额", "金額")
            }}<van-field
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
            }}<van-uploader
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
            <van-field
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
              >{{ t("工作内容", "工作內容")
              }}<van-field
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
            <h4>{{ t("涉及系统", "涉及系統") }}</h4>
            <div class="chips">
              <label v-for="s in systems" :key="s"
                ><input
                  type="checkbox"
                  v-model="form.systemTypes"
                  :value="s"
                />{{ s === "其他" ? t(s) : s }}</label
              >
            </div>
            <h4>{{ t("工作目的") }}</h4>
            <div class="chips">
              <label v-for="(caption, s) in purposes" :key="s"
                ><input
                  type="checkbox"
                  v-model="form.workPurposes"
                  :value="s"
                />{{ caption }}</label
              >
            </div>
            <van-field
              type="textarea"
              rows="2"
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
                >{{ t("已签署正本照片（必填）", "已簽署正本照片（必填）")
                }}<van-uploader
                  v-model="original"
                  accept="image/*,.pdf"
                  :max-count="1" /></label
            ></template>
            <div class="photos">
              <label
                >{{ t("施工前 · Before")
                }}<van-uploader
                  v-model="before"
                  multiple
                  accept="image/png,image/jpeg"
              /></label>
              <label
                >{{ t("施工后", "施工後") }} · After<van-uploader
                  v-model="files"
                  multiple
                  accept="image/png,image/jpeg"
              /></label>
            </div>
            <van-checkbox v-model="fare">{{
              t("同时登记车资", "同時登記車資")
            }}</van-checkbox>
            <template v-if="fare"
              ><van-radio-group
                v-model="fareType"
                direction="horizontal"
                class="methods"
                ><van-radio name="MTR">{{ t("地铁", "地鐵") }}</van-radio
                ><van-radio name="BUS">{{ t("巴士") }}</van-radio
                ><van-radio name="TAXI">{{ t("出租车", "計程車") }}</van-radio
                ><van-radio name="VAN">{{ t("客货车", "客貨車") }}</van-radio
                ><van-radio name="OTHER">{{
                  t("其他")
                }}</van-radio></van-radio-group
              >
              <van-field
                v-model="fareAmount"
                type="number"
                required
                :label="t('车资金额', '車資金額')"
                placeholder="HKD"
              />
              <label
                >{{ t("收据（出租车必填）", "收據（計程車必填）")
                }}<van-uploader
                  v-model="receipt"
                  :max-count="1"
                  accept="image/png,image/jpeg"
              /></label> </template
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
              <van-checkbox v-else v-model="quote">{{
                t("现场需要报价", "現場需要報價")
              }}</van-checkbox>
              <template v-if="quote"
                ><div v-for="(row, i) in items" :key="i">
                  <van-field
                    :rules="[{ required: true }]"
                    v-model.trim="row.name"
                    :placeholder="t('货品名', '貨品名')"
                  />
                  <van-field
                    v-model="row.model"
                    :placeholder="t('型号', '型號')"
                  />
                  <van-field v-model="row.location" :placeholder="t('位置')" />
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
              :label="t('客户签署人', '客戶簽署人')"
              maxlength="80"
              v-model="form.signerName"
            />
            <h4>{{ t("客户满意度", "客戶滿意度") }}</h4>
            <van-radio-group direction="horizontal" v-model="form.satisfaction"
              ><van-radio v-for="(caption, s) in ratings" :key="s" :name="s">{{
                caption
              }}</van-radio></van-radio-group
            >
            <p v-if="physical">{{ t("已使用实体正本", "已使用實體正本") }}</p>
            <template v-else
              ><van-checkbox v-model="missing">{{
                t("缺客户签字", "缺客戶簽字")
              }}</van-checkbox>
              <label v-if="missing"
                >{{ t("缺签原因", "缺簽原因")
                }}<van-field
                  type="textarea"
                  rows="2"
                  v-model="reason"
                  :rules="[{ required: true }]"
                  maxlength="500"
              /></label>
              <div v-show="!missing">
                {{ t("客户签字", "客戶簽字")
                }}<canvas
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
                : (dialog = false)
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
