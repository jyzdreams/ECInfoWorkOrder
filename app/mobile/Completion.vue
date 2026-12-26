<script setup lang="ts">
import type { UploaderFileListItem } from "vant";
import { ref, computed, nextTick } from "vue";
import { api } from "../shared/api";
import { today, label, type Task } from "../shared/field";
const props = defineProps<{ simple: boolean; task: Task }>();
const emit = defineEmits(["saved"]);
const t = (a: string, b: string) => (props.simple ? a : b);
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
async function open(action: string) {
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
async function submit() {
  if (busy.value) return;
  if (!travel.value && step.value < 2) {
    if (step.value === 0 && (!day.value || !content.value.trim())) {
      error.value = "WORK_REQUIRED";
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
  if (!travel.value) {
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
      if (!missing.value) {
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
        content: day.value + " · " + content.value,
        missingSignature: missing.value,
        missingReason: missing.value ? reason.value : undefined,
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
      type="primary"
      v-if="task.status === 'STARTED'"
      @click="open('sr')"
    >
      {{ t("填交服务单 (SR)", "填交服務單 (SR)") }}
    </van-button>
    <van-button
      type="primary"
      v-if="
        task.orderType !== 'M' &&
        task.orderType !== 'INSPECTION' &&
        (task.orderType !== 'P_INSTANT' || task.parentOrderId) &&
        task.orderStatus !== 'COMPLETED'
      "
      @click="open('completion-paper')"
    >
      {{ t("填交完工纸", "填交完工紙") }}
    </van-button>
    <van-button type="default" @click="open('travel-expenses')">
      {{ t("车资登记 / 后补", "車資登記 / 後補") }}
    </van-button>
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
      <template v-if="!travel">
        <van-button
          block
          native-type="button"
          :icon="expanded ? 'arrow-up' : 'arrow-down'"
          @click="expanded = !expanded"
          >{{
            task.visitId
              ? "第 " + task.visitNo + "/" + task.totalVisits + " 期 · "
              : ""
          }}{{ task.customerName }} · {{ task.orderNo }}</van-button
        >
        <p v-if="expanded">{{ task.contractNo }} · {{ task.address }}</p>
        <van-steps :active="step" active-color="var(--ec-brand)"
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
              <van-radio name="BUS">巴士</van-radio>
              <van-radio name="TAXI"
                >{{ t("出租车", "計程車") }} (Taxi)</van-radio
              >
              <van-radio name="VAN">{{ t("客货车", "客貨車") }}</van-radio>
              <van-radio name="OTHER">其他</van-radio>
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
              v-model="mode"
              direction="horizontal"
              @change="quote = false"
              ><van-radio name="sr">{{ t("服务单", "服務單") }} SR</van-radio
              ><van-radio name="completion-paper">{{
                t("完工纸", "完工紙")
              }}</van-radio></van-radio-group
            >
            <van-field
              v-model="day"
              type="date"
              required
              :label="t('施工日期', '施工日期')"
            />
            <label
              >{{ t("工作内容", "工作內容")
              }}<van-field
                type="textarea"
                :rules="[{ required: true }]"
                rows="3"
                v-model.trim="content"
              />
            </label>
          </template>
          <template v-if="step === 1">
            <div class="photos">
              <label
                >施工前 · Before<van-uploader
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
                ><van-radio name="BUS">巴士</van-radio
                ><van-radio name="TAXI">{{ t("出租车", "計程車") }}</van-radio
                ><van-radio name="VAN">{{ t("客货车", "客貨車") }}</van-radio
                ><van-radio name="OTHER">其他</van-radio></van-radio-group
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
                    }}</van-radio><van-radio name="TRANSFER">{{
                      t("转账", "轉帳")
                    }}</van-radio
                    ><van-radio name="CHEQUE">支票</van-radio
                    ><van-radio name="OTHER">其他</van-radio>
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
                  <van-field v-model="row.location" placeholder="位置" />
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
            <van-checkbox v-model="missing">{{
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
              /><van-button type="default" native-type="button" @click="clear">
                {{ t("重签", "重簽") }}
              </van-button>
            </div>
          </div></template
        >
        <p v-if="error" role="alert">{{ label(error, simple) }}</p>
        <footer>
          <van-button
            type="default"
            native-type="button"
            @click="
              !travel && step > 0
                ? (step--, (signed = false), (error = ''))
                : (dialog = false)
            "
            >{{
              !travel && step > 0 ? "上一步" : "取消"
            }}</van-button><van-button type="primary" native-type="submit">
            {{
              busy
                ? t("处理中…", "處理中…")
                : !travel && step < 2
                  ? "下一步"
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
  background: white;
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
  display: grid;
  gap: 8px;
  margin-top: 12px;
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
