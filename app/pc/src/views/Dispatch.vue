<script setup lang="ts">
import CsvExport from "../components/CsvExport.vue";
import EntityLink from "../components/EntityLink.vue";
import { route, openEntity, syncDrawer, type Related } from "../navigation";
import Metrics from "../components/Metrics.vue";
import CmDirect from "../components/CmDirect.vue";
import StatusTag from "../../../shared/StatusTag.vue";
import {
  ElForm,
  ElButton,
  ElSelect,
  ElOption,
  ElTabs,
  ElTabPane,
  ElDrawer,
  ElTable,
  ElTableColumn,
  ElDialog,
  ElEmpty,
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
  date = ref(""),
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
const creating = ref(false),
  panel = ref(false),
  metric = ref(
    /^[A-Z_]+$|^pending$/.test(route().tab || "") ? route().tab! : "",
  ),
  pane = ref("history"),
  active = ref<number>(),
  query = ref("");
const all = computed(() =>
  Array.from(new Map(orders.value.map((o) => [o.id, o])).values()),
);
const byOrder = computed(() => {
  const groups = new Map<number, Task[]>();
  for (const job of rows.value) {
    const list = groups.get(job.orderId) ?? [];
    list.push(job);
    groups.set(job.orderId, list);
  }
  return groups;
});
const history = (id: number) => byOrder.value.get(id) ?? [];
const visible = computed(() => history(active.value ?? 0));
const phases = computed(() =>
  orders.value.filter((o) => o.id === active.value),
);
const matches = computed(() =>
  all.value.filter(
    (o) =>
      (!date.value ||
        history(o.id).some((r) => r.startAt?.startsWith(date.value))) &&
      [
        o.orderNo,
        o.contractNo,
        ...history(o.id).flatMap((r) => [r.customerName, r.technicianName]),
      ]
        .join(" ")
        .toLowerCase()
        .includes(query.value.trim().toLowerCase()),
  ),
);
function match(o: Order, code: string) {
  return (
    !code ||
    (code === "pending"
      ? o.status === "SCHEDULED" &&
        !history(o.id).some((r) => r.status === "ASSIGNED")
      : o.status === code)
  );
}
const cards = computed(() =>
  ["", "pending", "IN_PROGRESS", "BLOCKED_REQUEUE", "COMPLETED"].map(
    (code, i) => ({
      code,
      count: matches.value.filter((o) => match(o, code)).length,
      title: [
        t("全部工单", "全部工單"),
        t("待派工"),
        t("执行中", "執行中"),
        t("受阻待回排"),
        t("已完工"),
      ][i],
    }),
  ),
);
const filtered = computed(() =>
  matches.value.filter((o) => match(o, metric.value)),
);
function inspect(o: Order) {
  if (busy.value && !creating.value) return;
  active.value = o.id;
  const first = phases.value.find((p) => p.stageStatus !== "DONE");
  choice.value = first ? key(first.id, first.stageId) : "";
  tech.value = undefined;
  pane.value =
    props.write &&
    !o.planId &&
    o.orderType !== "CM" &&
    !["COMPLETED", "BLOCKED_REQUEUE"].includes(o.status)
      ? "schedule"
      : "history";
  panel.value = true;
}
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
      date.value = "";

      notice.value = "schedule";
    }
    if (props.write) {
      [sources.value, orders.value, techs.value] = await Promise.all([
        api<Source[]>("work-orders/sources"),
        api<Order[]>("work-orders"),
        api<Tech[]>("technicians"),
      ]);
      const first = orders.value.find((o) => o.id === created);
      if (first) {
        inspect(first);
        creating.value = false;
      }
    }
    if (!props.write) orders.value = await api<Order[]>("work-orders");
    rows.value = await api<Task[]>("dispatches");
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
  pane.value = "schedule";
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
onMounted(async () => {
  await refresh();
  if (route().tab === "cm") cm.value?.open();
  const row = orders.value.find((o) => o.id === route().id);
  if (row) {
    inspect(row);
    if (props.completion && route().tab === "summary") pane.value = "summary";
  }
});
syncDrawer("dispatch", panel, () => active.value);
</script>
<template>
  <Metrics :items="cards" v-model="metric" />
  <section class="work-list">
    <div class="work-tools">
      <el-input
        clearable
        v-model="query"
        :placeholder="
          t('工单 / 合同 / 客户 / 师傅', '工單 / 合同 / 客戶 / 師傅')
        "
      />
      <el-input
        style="width: 170px"
        type="date"
        v-model="date"
        :title="t('派工日期', '派工日期')"
      />
      <el-button @click="date = ''">{{ t("全部日期", "全部日期") }}</el-button>
      <el-button :loading="busy" @click="refresh()">{{
        t("刷新", "重新整理")
      }}</el-button>
      <el-button
        class="push"
        v-if="write"
        type="primary"
        @click="creating = true"
        >{{ t("按源建工单", "按源建工單") }}</el-button
      >
      <CmDirect
        v-if="write"
        ref="cm"
        :techs="techs"
        @saved="
          (day: string) => {
            date = day;
            metric = '';
            query = '';
            panel = false;

            refresh();
          }
        "
      />
      <CsvExport
        name="排期派工"
        :rows="filtered"
        columns="工单号=orderNo 客户=customerName 合同=contractNo 类型=orderType 状态=status 建单人=operatorName"
      />
    </div>
    <p role="alert" v-if="error">{{ label(error, simple) }}</p>
    <p role="status" v-if="notice">
      {{
        notice === "create"
          ? t("工单已创建", "工單已建立")
          : t("派工已保存", "派工已儲存")
      }}
    </p>
    <el-table :data="filtered" @row-click="inspect">
      <el-table-column
        prop="orderNo"
        min-width="165"
        :label="t('工单号', '工單號')"
      />
      <el-table-column
        prop="customerName"
        :label="t('客户', '客戶')"
        min-width="140"
      />
      <el-table-column
        prop="contractNo"
        min-width="135"
        :label="t('合同号', '合同號')"
      />
      <el-table-column :label="t('类型', '類型')" min-width="120"
        ><template #default="{ row }"
          >{{ label(row.orderType, simple) }}
          <StatusTag
            v-if="history(row.id).some((r) => r.priority === 'URGENT')"
            status="URGENT"
            >{{ t("紧急", "緊急") }}</StatusTag
          ></template
        ></el-table-column
      >
      <el-table-column min-width="144" :label="t('最近排期', '最近排期')"
        ><template #default="{ row }">{{
          (history(row.id).at(-1)?.startAt || "—")
            .slice(0, 16)
            .replace("T", " ")
        }}</template></el-table-column
      >
      <el-table-column :label="t('师傅', '師傅')"
        ><template #default="{ row }">{{
          history(row.id).at(-1)?.technicianName || "—"
        }}</template></el-table-column
      >
      <el-table-column width="125" :label="t('状态', '狀態')"
        ><template #default="{ row }"
          ><StatusTag :status="row.status">{{
            match(row as Order, "pending")
              ? t("待派工")
              : label(row.status, simple)
          }}</StatusTag></template
        ></el-table-column
      >
      <el-table-column width="128" align="right" :label="t('操作')"
        ><template #default
          ><el-button link type="primary">{{
            t("查看详情", "查看詳情")
          }}</el-button></template
        ></el-table-column
      >
    </el-table>
  </section>
  <el-dialog
    v-model="creating"
    width="540px"
    :title="t('按源建工单', '按源建工單')"
  >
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
    </el-form></el-dialog
  >
  <el-drawer
    v-model="panel"
    :title="phases[0]?.orderNo"
    size="min(750px,100vw)"
    :close-on-click-modal="false"
    destroy-on-close
  >
    <p v-if="error" role="alert">{{ label(error, simple) }}</p>
    <p v-if="phases[0]">
      {{ phases[0].customerName }} · {{ phases[0].operatorName }}
      <EntityLink
        v-if="phases[0].callId"
        module="calls"
        :id="phases[0].callId"
      /><EntityLink
        v-if="phases[0].mrId"
        module="warehouse"
        :id="phases[0].mrId"
      /><EntityLink
        v-if="phases[0].planId"
        module="maintenance"
        :id="phases[0].planId"
        :number="t('保养计划', '保養計劃')"
      />
    </p>
    <p v-if="notice === 'schedule'">{{ t("派工已保存", "派工已儲存") }}</p>
    <p v-if="phases[0]?.planId">
      {{
        t(
          "请到「保养与 M+P」按期次派工或回排。",
          "請到「保養與 M+P」按期次派工或回排。",
        )
      }}
    </p>
    <el-tabs v-model="pane">
      <el-tab-pane
        v-if="
          write &&
          !phases[0]?.planId &&
          phases[0]?.orderType !== 'CM' &&
          phases[0]?.status !== 'COMPLETED'
        "
        name="schedule"
        :label="t('分阶段派工', '分階段派工')"
      >
        <el-form
          class="ec-card"
          ref="editor"
          @submit.prevent="refresh('schedule')"
        >
          <label
            >{{ t("工单与阶段", "工單與階段")
            }}<el-select
              :placeholder="t('选择工单', '選擇工單')"
              v-model="choice"
            >
              <el-option
                v-for="o in phases"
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
            }}<el-input
              type="datetime-local"
              required
              v-model="end"
              :min="start"
          /></label>
          <el-button
            type="primary"
            native-type="submit"
            :disabled="
              busy ||
              !selected ||
              selected.stageStatus === 'DONE' ||
              !tech ||
              end <= start
            "
          >
            {{ t("确认派工", "確認派工") }}
          </el-button>
        </el-form>
      </el-tab-pane>
      <el-tab-pane
        name="history"
        :label="
          t('派工与回排记录', '派工與回排記錄') + ' (' + visible.length + ')'
        "
      >
        <el-empty
          v-if="!visible.length"
          :description="t('暂无派工记录', '暫無派工記錄')"
        />
        <article class="ec-card" v-for="r in visible" :key="r.id">
          <div>
            <strong
              >{{ (r.startAt || "").slice(0, 16).replace("T", " ") }} –
              {{ (r.endAt || "").slice(0, 16).replace("T", " ") }} ·
              {{ r.technicianName }}</strong
            >
            <div>
              <EntityLink
                module="dispatch"
                :id="r.orderId"
                :number="r.orderNo"
              />
              · {{ r.contractNo }} · {{ r.customerName }}
            </div>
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
              <StatusTag :status="r.status">{{
                label(r.status, simple)
              }}</StatusTag>
              {{ r.blockedReason }}
            </div>
          </div>
          <el-button
            v-if="
              write &&
              !r.visitId &&
              r.status === 'BLOCKED_REQUEUE' &&
              phases[0]?.status === 'BLOCKED_REQUEUE'
            "
            @click="requeue(r)"
          >
            {{ t("发起回排", "發起回排") }}
          </el-button>
        </article>
      </el-tab-pane>
      <el-tab-pane
        v-if="completion"
        name="summary"
        :label="t('完工详情与返修', '完工詳情與返修')"
        lazy
      >
        <CompletionDetails
          v-if="active && pane === 'summary'"
          :key="active"
          :order-id="active"
          :write="write"
          @refresh="refresh()"
        /> </el-tab-pane></el-tabs
  ></el-drawer>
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
