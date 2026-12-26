<script setup lang="ts">
import CmDirect from "../components/CmDirect.vue";
import StatusTag from "../../../shared/StatusTag.vue";
import {
  ElForm,
  ElButton,
  ElSelect,
  ElOption,
  ElCheckbox,
  ElInput,
} from "element-plus";
import { ref, computed, onMounted } from "vue";
import { api } from "../../../shared/api";
import { type Task, type Order, today, label } from "../../../shared/field";
import { simple, t } from "../language";
import CompletionDetails from "../components/CompletionDetails.vue";
type Source = {
  callId: number | null;
  mrId: number | null;
  sourceNo: string;
  contractNo: string;
};
type Tech = { id: number; displayName: string; regionCode: string };
const props = defineProps<{ write: boolean; completion: boolean }>();
const cm = ref<InstanceType<typeof CmDirect>>();
const sources = ref<Source[]>([]),
  orders = ref<Order[]>([]),
  techs = ref<Tech[]>([]),
  rows = ref<Task[]>([]);
const source = ref<Source>(),
  choice = ref(""),
  tech = ref<number>(),
  date = ref(today()),
  blocked = ref(false),
  busy = ref(false),
  error = ref(""),
  notice = ref("");
const start = ref(today() + "T09:00"),
  end = ref(today() + "T10:00"),
  editor = ref<InstanceType<typeof ElForm>>();
const key = (id: number, stage: number | null) => id + "/" + stage;
const selected = computed(() =>
  orders.value.find((o) => key(o.id, o.stageId) === choice.value),
);
const visible = computed(() =>
  rows.value.filter((r) => !blocked.value || r.status === "BLOCKED_REQUEUE"),
);
// [F14~F15/门禁5] 写入成功后刷新来源、阶段及调度记录。
async function refresh(action?: "create" | "schedule") {
  if (busy.value) return;
  busy.value = true;
  error.value = "";
  notice.value = "";
  try {
    let created = 0;
    if (action === "create" && source.value) {
      const { callId, mrId } = source.value;
      created = await api<number>(
        "work-orders",
        "POST",
        { callId, mrId },
        crypto.randomUUID(),
      );
      source.value = undefined;
      notice.value = "create";
    }
    if (action === "schedule" && selected.value) {
      const o = selected.value;
      await api(
        "work-orders/" + o.id + "/dispatches",
        "POST",
        {
          stageId: o.stageId,
          technicianId: tech.value,
          startAt: start.value,
          endAt: end.value,
        },
        crypto.randomUUID(),
      );
      date.value = (start.value || "").slice(0, 10);
      blocked.value = false;
      notice.value = "schedule";
    }
    if (props.write) {
      [sources.value, orders.value, techs.value] = await Promise.all([
        api<Source[]>("work-orders/sources"),
        api<Order[]>("work-orders"),
        api<Tech[]>("technicians"),
      ]);
      const first = orders.value.find((o) => o.id === created);
      if (first) choice.value = key(first.id, first.stageId);
    }
    if (!props.write && props.completion)
      orders.value = await api<Order[]>("work-orders");
    rows.value = await api<Task[]>(
      "dispatches" +
        (date.value ? "?dateFrom=" + date.value + "&dateTo=" + date.value : ""),
    );
  } catch (e) {
    error.value = (e as { code: string }).code || "ERROR";
  } finally {
    busy.value = false;
  }
}
// [F14~F15/门禁5] 带入原派工信息，主管确认新时段后另建记录。
function requeue(r: Task) {
  if (r.orderType === "CM") {
    cm.value?.open(r);
    return;
  }
  choice.value = key(r.orderId, r.stageId);
  tech.value = r.technicianId;
  start.value = today() + "T" + (r.startAt || "").slice(11, 16);
  end.value = today() + "T" + (r.endAt || "").slice(11, 16);
  const form: HTMLFormElement | undefined = editor.value?.$el;
  form?.scrollIntoView({ block: "center" });
  form
    ?.querySelector<HTMLInputElement>('input[type="datetime-local"]')
    ?.focus();
}
onMounted(() => refresh());
</script>
<template>
  <h2>排期派工</h2>
  <CmDirect
    v-if="write"
    ref="cm"
    :techs="techs"
    @saved="
      (day: string) => {
        date = day;
        blocked = false;
        refresh();
      }
    "
  />
  <template v-if="write">
    <el-form class="ec-card" @submit.prevent="refresh('create')">
      <label
        >{{ t("建单来源", "建單來源")
        }}<el-select
          value-key="sourceNo"
          :placeholder="
            t('选择已分派 CALL 或中单 MR', '選擇已分派 CALL 或中單 MR')
          "
          v-model="source"
        >
          <el-option
            v-for="s in sources"
            :key="s.sourceNo"
            :value="s"
            :label="s.sourceNo + ' · ' + s.contractNo"
          /> </el-select
      ></label>
      <el-button
        type="primary"
        native-type="submit"
        :disabled="busy || !source"
        >{{ t("创建工单", "建立工單") }}</el-button
      >
    </el-form>
    <el-form class="ec-card" ref="editor" @submit.prevent="refresh('schedule')">
      <label
        >{{ t("工单与阶段", "工單與階段")
        }}<el-select :placeholder="t('选择工单', '選擇工單')" v-model="choice">
          <el-option
            v-for="o in orders"
            :key="key(o.id, o.stageId)"
            :value="key(o.id, o.stageId)"
            :disabled="
              o.orderType === 'CM' ||
              o.status === 'COMPLETED' ||
              o.stageStatus === 'DONE'
            "
            :label="
              [
                o.orderNo,
                o.contractNo,
                o.stageName,
                label(o.stageStatus || o.orderType, simple),
              ].join(' · ')
            "
          /> </el-select
      ></label>
      <label
        >{{ t("师傅", "師傅")
        }}<el-select v-model="tech">
          <el-option
            v-for="u in techs"
            :key="u.id"
            :value="u.id"
            :label="u.displayName + ' · ' + u.regionCode"
          /> </el-select
      ></label>
      <label
        >{{ t("开始", "開始")
        }}<el-input type="datetime-local" required v-model="start"
      /></label>
      <label
        >{{ t("结束", "結束")
        }}<el-input type="datetime-local" required v-model="end" :min="start"
      /></label>
      <el-button
        type="primary"
        native-type="submit"
        :disabled="busy || !selected || !tech || end <= start"
      >
        {{ t("确认派工", "確認派工") }}
      </el-button>
    </el-form>
  </template>
  <CompletionDetails
    v-if="completion"
    :orders="orders"
    :write="write"
    @refresh="refresh()"
  />
  <p role="alert" v-if="error">{{ label(error, simple) }}</p>
  <p role="status" v-if="notice">
    {{
      notice === "create"
        ? t("工单已创建", "工單已建立")
        : t("派工已保存", "派工已儲存")
    }}
  </p>
  <el-form class="ec-card" @submit.prevent="refresh()">
    <label>日期<el-input type="date" v-model="date" /></label
    ><label
      ><el-checkbox v-model="blocked" />
      {{ t("仅受阻回排", "僅受阻回排") }}</label
    ><el-button type="primary" native-type="submit" :disabled="busy">{{
      t("查询", "查詢")
    }}</el-button
    ><el-button
      native-type="button"
      :disabled="busy"
      @click="
        date = '';
        refresh();
      "
    >
      {{ t("全部日期", "全部日期") }}
    </el-button>
  </el-form>
  <p v-if="!busy && !visible.length">{{ t("暂无派工记录", "暫無派工記錄") }}</p>
  <article class="ec-card" v-for="r in visible" :key="r.id">
    <div>
      <strong
        >{{ (r.startAt || "").slice(0, 16).replace("T", " ") }} –
        {{ (r.endAt || "").slice(0, 16).replace("T", " ") }} ·
        {{ r.technicianName }}</strong
      >
      <div>{{ r.orderNo }} · {{ r.contractNo }} · {{ r.customerName }}</div>
      <div>
        <StatusTag v-if="r.priority === 'URGENT'" status="URGENT">{{
          t("紧急", "緊急")
        }}</StatusTag>
        {{ r.problem }}
        {{ r.stageName }}
        <StatusTag :status="r.stageStatus">{{
          label(r.stageStatus || r.orderType, simple)
        }}</StatusTag>
        ·
        <StatusTag :status="r.status">{{ label(r.status, simple) }}</StatusTag>
        {{ r.blockedReason }}
      </div>
    </div>
    <el-button
      v-if="write && r.status === 'BLOCKED_REQUEUE'"
      @click="requeue(r)"
    >
      {{ t("发起回排", "發起回排") }}
    </el-button>
  </article>
</template>
<style scoped>
.el-form,
article {
  display: flex;
  align-items: end;
  flex-wrap: wrap;
  gap: 14px;

  margin-bottom: 10px;
}
article {
  justify-content: space-between;
  align-items: center;
  overflow-wrap: anywhere;
}
label {
  font-size: 14px;
}
label {
  max-width: 100%;
  display: grid;
  gap: 6px;
}
.el-select {
  width: 260px;
  max-width: 100%;
}
</style>
