<script setup lang="ts">
import { onMounted, ref } from "vue";
import { api } from "../shared/api";
import { today, label, type Task } from "../shared/field";
import Completion from "./Completion.vue";
const date = ref(today());
const props = defineProps<{ simple: boolean }>();
const t = (a: string, b: string) => (props.simple ? a : b);
const rows = ref<Task[]>([]),
  busy = ref(false),
  error = ref(""),
  selected = ref(0),
  reason = ref(""),
  dialog = ref<HTMLDialogElement>();
// [F14~F15/门禁5] 以香港业务日刷新本人任务，失败保留弹窗内容。
async function run(id?: number, action?: "start" | "block") {
  if (busy.value) return;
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
      dialog.value?.close();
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
onMounted(() => run());
</script>
<template>
  <div class="line">
    <label
      >{{ t("任务日期", "任務日期")
      }}<input
        type="date"
        v-model="date"
        :disabled="busy"
        @change="date && run()" /></label
    ><button :disabled="busy" @click="run()">
      {{ t("刷新", "重新整理") }}
    </button>
  </div>
  <p role="alert" v-if="error">{{ label(error, simple) }}</p>
  <p v-else-if="!busy && !rows.length">
    {{ t("当天暂无任务", "當天暫無任務") }}
  </p>
  <section v-for="r in rows" :key="r.id">
    <div class="line">
      <strong
        >{{ r.startAt.slice(11, 16) }} – {{ r.endAt.slice(11, 16) }}</strong
      ><b :class="{ waiting: r.stageStatus === 'PLANNED' }">{{
        label(r.stageStatus, simple)
      }}</b>
    </div>
    <h3>{{ r.customerName }}</h3>
    <div>{{ r.contractNo }} · {{ r.orderNo }}</div>
    <p>{{ r.address || "—" }}</p>
    <div>
      {{ r.contact }}
      <a v-if="r.phone" :href="'tel:' + r.phone">{{ r.phone }}</a>
    </div>
    <p>
      {{ r.stageName || label(null, simple) }} · {{ label(r.status, simple) }}
    </p>
    <p v-if="r.blockedReason">{{ r.blockedReason }}</p>
    <div class="line" v-if="['ASSIGNED', 'STARTED'].includes(r.status)">
      <button
        v-if="r.status === 'ASSIGNED'"
        :disabled="busy"
        @click="run(r.id, 'start')"
      >
        {{ t("开工", "開工") }}
      </button>
      <button
        class="secondary"
        :disabled="busy"
        @click="
          selected = r.id;
          reason = '';
          error = '';
          dialog?.showModal();
        "
      >
        受阻回排
      </button>
    </div>
    <Completion
      v-if="['STARTED', 'SUBMITTED'].includes(r.status)"
      :task="r"
      :simple="simple"
      @saved="run()"
    />
  </section>
  <dialog ref="dialog" @close="error = ''">
    <form @submit.prevent="run(selected, 'block')">
      <label
        >受阻原因<textarea
          required
          maxlength="4000"
          rows="4"
          v-model="reason"
        ></textarea>
      </label>
      <p role="alert" v-if="error">{{ label(error, simple) }}</p>
      <div class="line">
        <button
          type="button"
          class="secondary"
          :disabled="busy"
          @click="dialog?.close()"
        >
          取消</button
        ><button :disabled="busy">{{ t("确认回排", "確認回排") }}</button>
      </div>
    </form>
  </dialog>
</template>
<style scoped>
section,
dialog {
  background: white;
  padding: 16px;
  border-radius: 12px;
  margin: 12px 0;
  border: 1px solid #dce5ef;
}
dialog {
  margin: auto;
  width: min(90vw, 360px);
}
textarea {
  width: 100%;
  display: block;
  font: inherit;
}
.line {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
b {
  color: #166552;
  background: #e3f6ee;
  padding: 4px 8px;
  border-radius: 6px;
  font-size: 14px;
}
.waiting {
  color: #865000;
  background: #fff0cd;
}
h3,
p {
  margin: 10px 0;
}
button.secondary {
  background: #e6eef7;
  color: #164878;
}
section button {
  flex: 1;
}
a {
  display: inline-block;
  line-height: 44px;
  color: #1462ad;
}
[role="alert"] {
  color: #a0381f;
}
</style>
