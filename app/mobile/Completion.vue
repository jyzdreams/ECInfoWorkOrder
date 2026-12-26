<script setup lang="ts">
import { ref, computed, nextTick } from "vue";
import { api } from "../shared/api";
import { label, type Task } from "../shared/field";
const props = defineProps<{ simple: boolean; task: Task }>();
const emit = defineEmits(["saved"]);
const t = (a: string, b: string) => (props.simple ? a : b);
const dialog = ref<HTMLDialogElement>(),
  canvas = ref<HTMLCanvasElement>(),
  files = ref<HTMLInputElement>();
const mode = ref(""),
  busy = ref(false),
  error = ref(""),
  notice = ref(false);
const content = ref(""),
  missing = ref(false),
  reason = ref(""),
  quote = ref(false),
  signed = ref(false);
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
  amount = ref<number>(),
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
async function open(action: string) {
  mode.value = action;
  notice.value = false;
  error.value = content.value = reason.value = "";
  missing.value = quote.value = signed.value = false;
  items.value = [item()];
  transport.value = "MTR";
  amount.value = prevId.value = undefined;
  revisions.value = [];
  await nextTick();
  dialog.value?.showModal();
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
async function upload(file: File) {
  if (uploaded.has(file)) return uploaded.get(file)!;
  const data = new FormData();
  data.append("file", file);
  const { id } = await api<{ id: number }>("files/upload", "POST", data);
  uploaded.set(file, id);
  return id;
}
let last = "",
  key = "";
// [F16~F18] 同一份请求重试沿用幂等键
async function submit() {
  if (busy.value) return;
  const selected = Array.from(files.value?.files ?? []);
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
        amount: amount.value,
        prevId: prevId.value,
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
      for (const file of selected) photoFileIds.push(await upload(file));
      body = {
        content: content.value,
        missingSignature: missing.value,
        missingReason: missing.value ? reason.value : undefined,
        signatureFileId,
        photoFileIds,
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
    await api(path, "POST", body, key);
    last = "";
    notice.value = true;
    dialog.value?.close();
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
    <button v-if="task.status === 'STARTED'" @click="open('sr')">
      {{ t("填交服务单 (SR)", "填交服務單 (SR)") }}
    </button>
    <button
      v-if="task.orderType !== 'INSPECTION' && task.orderStatus !== 'COMPLETED'"
      @click="open('completion-paper')"
    >
      {{ t("填交完工纸", "填交完工紙") }}
    </button>
    <button @click="open('travel-expenses')">
      {{ t("车资登记 / 后补", "車資登記 / 後補") }}
    </button>
    <span role="status" v-if="notice">{{ t("已提交", "已提交") }}</span>
  </div>
  <dialog
    ref="dialog"
    @cancel="busy && $event.preventDefault()"
    @close="mode = ''"
  >
    <form v-if="mode" @submit.prevent="submit">
      <h2>{{ title }}</h2>
      <fieldset :disabled="busy">
        <template v-if="travel">
          <label
            >{{ t("修订记录", "修訂記錄")
            }}<select v-model="prevId">
              <option :value="undefined">
                {{ t("新增车资", "新增車資") }}
              </option>
              <option v-for="e in revisions" :key="e.id" :value="e.id">
                #{{ e.id }} · $ {{ e.amount }}
              </option>
            </select></label
          >
          <label
            >{{ t("交通方式", "交通方式")
            }}<select v-model="transport">
              <option value="MTR">{{ t("地铁", "地鐵") }}</option>
              <option value="BUS">巴士</option>
              <option value="TAXI">{{ t("出租车", "計程車") }} (Taxi)</option>
              <option value="VAN">{{ t("客货车", "客貨車") }}</option>
              <option value="OTHER">其他</option>
            </select></label
          >
          <label
            >{{ t("金额", "金額")
            }}<input
              type="number"
              min="0.01"
              step="0.01"
              required
              v-model="amount"
          /></label>
          <label
            >{{ t("备注", "備註") }}<input maxlength="500" v-model="content"
          /></label>
          <label
            >{{ t("收据", "收據")
            }}<input
              ref="files"
              type="file"
              accept="image/jpeg,image/png,application/pdf"
          /></label>
        </template>
        <template v-else>
          <label
            >{{ t("工作内容", "工作內容")
            }}<textarea required rows="3" v-model.trim="content" />
          </label>
          <label
            >{{ t("现场照片（可多选）", "現場照片（可多選）")
            }}<input
              ref="files"
              type="file"
              multiple
              accept="image/png,image/jpeg"
          /></label>
          <template v-if="mode === 'sr'">
            <label class="check"
              ><input type="checkbox" v-model="quote" />{{
                t("现场需要报价", "現場需要報價")
              }}</label
            >
            <template v-if="quote"
              ><div v-for="(row, i) in items" :key="i">
                <input
                  required
                  v-model.trim="row.name"
                  :placeholder="t('货品名', '貨品名')"
                />
                <input v-model="row.model" :placeholder="t('型号', '型號')" />
                <input v-model="row.location" placeholder="位置" />
                <button
                  type="button"
                  v-if="items.length > 1"
                  @click="items.splice(i, 1)"
                >
                  {{ t("删除", "刪除") }}
                </button>
              </div>
              <button type="button" @click="items.push(item())">
                {{ t("添加货品", "新增貨品") }}
              </button></template
            >
          </template>
          <label class="check"
            ><input type="checkbox" v-model="missing" />{{
              t("缺客户签字", "缺客戶簽字")
            }}</label
          >
          <label v-if="missing"
            >{{ t("缺签原因", "缺簽原因")
            }}<input v-model="reason" required maxlength="500"
          /></label>
          <div v-show="!missing">
            {{ t("客户签字", "客戶簽字")
            }}<canvas
              ref="canvas"
              width="640"
              height="300"
              @pointerdown="draw"
              @pointermove="draw"
            /><button type="button" @click="clear">
              {{ t("重签", "重簽") }}
            </button>
          </div>
        </template>
        <p v-if="error" role="alert">{{ label(error, simple) }}</p>
        <footer>
          <button type="button" @click="dialog?.close()">取消</button
          ><button>
            {{ busy ? t("处理中…", "處理中…") : t("确认提交", "確認提交") }}
          </button>
        </footer>
      </fieldset>
    </form>
  </dialog>
</template>
<style scoped>
.actions {
  display: grid;
  gap: 8px;
  margin-top: 12px;
}
dialog {
  width: min(92vw, 380px);
  border: 0;
  border-radius: 14px;
  color: inherit;
  max-height: 90dvh;
}
dialog::backdrop {
  background: #132b4677;
}
fieldset {
  border: none;
  padding: 0;
  margin: 0;
  min-width: 0;
}
canvas,
select,
textarea {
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
.mobile input[type="checkbox"] {
  width: 24px;
  height: 24px;
}
footer {
  margin-top: 12px;
  justify-content: space-between;
}
[role="alert"] {
  color: #a0381f;
}
</style>
