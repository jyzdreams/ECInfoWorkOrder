<script setup lang="ts">
import { onMounted, ref } from "vue";
import { api } from "../shared/api";
import { today, label, type Task } from "../shared/field";
import StatusTag from "../shared/StatusTag.vue";
import Completion from "./Completion.vue";
const date = ref(today());
const props = defineProps<{ simple: boolean }>();
const t = (a: string, b: string) => (props.simple ? a : b);
const rows = ref<Task[]>([]),
  busy = ref(false),
  error = ref(""),
  selected = ref(0),
  reason = ref(""),
  dialog = ref(false);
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
      dialog.value = false;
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
      }}<van-field
        type="date"
        v-model="date"
        :disabled="busy"
        @change="date && run()" /></label
    ><van-button type="default" :disabled="busy" @click="run()">
      {{ t("刷新", "重新整理") }}
    </van-button>
  </div>
  <p role="alert" v-if="error">{{ label(error, simple) }}</p>
  <p v-else-if="!busy && !rows.length">
    {{ t("当天暂无任务", "當天暫無任務") }}
  </p>
  <section
    :class="{
      alert: r.status === 'BLOCKED_REQUEUE' || r.priority === 'URGENT',
    }"
    v-for="r in rows"
    :key="r.id"
  >
    <div class="line">
      <strong
        >{{ r.startAt.slice(11, 16) }} – {{ r.endAt.slice(11, 16) }}</strong
      ><StatusTag v-if="r.priority === 'URGENT'" status="URGENT">{{
        t("紧急", "緊急")
      }}</StatusTag
      ><StatusTag v-else :status="r.stageStatus">{{
        label(
          r.stageStatus || (r.parentOrderId ? "INSPECTION" : r.orderType),
          simple,
        )
      }}</StatusTag>
    </div>
    <h3>{{ r.customerName }}</h3>
    <div>{{ r.contractNo }} · {{ r.orderNo }}</div>
    <p v-if="r.problem" style="overflow-wrap: anywhere">{{ r.problem }}</p>
    <p v-if="r.paidOnSite">
      <StatusTag status="COMPLETED">{{
        t("已现场收款 · 免二次收款", "已現場收款 · 免二次收款")
      }}</StatusTag>
    </p>
    <p>{{ r.address || "—" }}</p>
    <div>
      {{ r.contact }}
      <a v-if="r.phone" :href="'tel:' + r.phone">{{ r.phone }}</a>
    </div>
    <p>
      {{
        r.stageName ||
        label(r.parentOrderId ? "INSPECTION" : r.orderType, simple)
      }}
      ·
      <StatusTag :status="r.status">{{ label(r.status, simple) }}</StatusTag>
    </p>
    <p v-if="r.blockedReason">{{ r.blockedReason }}</p>
    <div class="line" v-if="['ASSIGNED', 'STARTED'].includes(r.status)">
      <van-button
        type="primary"
        v-if="r.status === 'ASSIGNED'"
        :disabled="busy"
        @click="run(r.id, 'start')"
      >
        {{ t("开工", "開工") }}
      </van-button>
      <van-button
        type="default"
        :disabled="busy"
        @click="
          selected = r.id;
          reason = '';
          error = '';
          dialog = true;
        "
      >
        受阻回排
      </van-button>
    </div>
    <Completion
      v-if="['STARTED', 'SUBMITTED'].includes(r.status)"
      :task="r"
      :simple="simple"
      @saved="run()"
    />
  </section>
  <van-popup
    round
    v-model:show="dialog"
    :close-on-click-overlay="!busy"
    @close="error = ''"
  >
    <van-form @submit="run(selected, 'block')">
      <label
        >受阻原因<van-field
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
          取消</van-button
        ><van-button type="primary" native-type="submit" :disabled="busy">{{
          t("确认回排", "確認回排")
        }}</van-button>
      </div>
    </van-form>
  </van-popup>
</template>
<style scoped>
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
  color: var(--ec-brand);
}
[role="alert"] {
  color: var(--ec-danger);
}
</style>
