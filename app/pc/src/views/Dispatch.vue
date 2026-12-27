<script setup lang="ts">
import { schedule as saveSchedule } from "../scheduling";
import JobSummary from "../../../shared/JobSummary.vue";
import CsvExport from "../components/CsvExport.vue";
import EntityLink from "../components/EntityLink.vue";
import { route, openEntity, syncDrawer, type Related } from "../navigation";
import Metrics from "../components/Metrics.vue";
import CmDirect from "../components/CmDirect.vue";
import StatusTag from "../../../shared/StatusTag.vue";
import {
  ElForm,
  ElButton,
  ElPagination,
  ElMessageBox,
  ElTag,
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
type Tech = {
  id: number;
  displayName: string;
  regionCode: string;
  todayCount: number;
};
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
const region = ref(""),
  kind = ref(""),
  worker = ref<number>(),
  editing = ref<number>();
function edit(r: Task) {
  editing.value = r.id;
  tech.value = r.technicianId;
  start.value = r.startAt.slice(0, 16);
  end.value = r.endAt.slice(0, 16);
  choice.value = key(r.orderId, r.stageId);
  editor.value?.$el.scrollIntoView({ block: "center" });
}
async function cancel(r: Task) {
  try {
    await ElMessageBox.confirm(
      r.orderNo + " · " + r.technicianName,
      t("取消派工？", "取消派工？", "Cancel assignment?"),
    );
    await api("dispatches/" + r.id + "/cancel", "POST");
    editing.value = undefined;
    await refresh();
  } catch (e) {
    if (e instanceof Error) error.value = "ERROR";
  }
}
const matches = computed(() =>
  all.value.filter(
    (o) =>
      (!region.value || region.value === o.regionCode) &&
      (!kind.value || kind.value === o.orderType) &&
      (!worker.value ||
        history(o.id).some((r) => r.technicianId === worker.value)) &&
      (!date.value ||
        history(o.id).some((r) => r.startAt?.startsWith(date.value))) &&
      [
        o.orderNo,
        o.contractNo,
        o.customerName,
        o.problem,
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
  editing.value = undefined;
  pane.value = "overview";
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
      await saveSchedule(
        editing.value
          ? "dispatches/" + editing.value
          : "work-orders/" + o.id + "/dispatches",
        editing.value ? "PUT" : "POST",
        {
          stageId: o.stageId,
          technicianId: tech.value,
          startAt: start.value,
          endAt: end.value,
        },
        crypto.randomUUID(),
      );
      editing.value = undefined;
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
    if (e === "cancel" || e === "close") return;
    error.value = (e as { code: string }).code || "ERROR";
  } finally {
    busy.value = false;
  }
}
// [F14~F15/门禁5] 带入原派工信息，主管确认新时段后另建记录。
function requeue(r: Task) {
  editing.value = undefined;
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
const page = ref(1);
</script>
<template>
  <Metrics :items="cards" v-model="metric" />
  <section class="work-list">
    <div class="work-tools">
      <el-select
        clearable
        v-model="region"
        style="width: 120px"
        :placeholder="t('区域', '區域', 'Region')"
        ><el-option
          v-for="z in [
            ...new Set(all.map((o) => o.regionCode).filter(Boolean)),
          ]"
          :value="z!"
      /></el-select>
      <el-select
        clearable
        v-model="kind"
        style="width: 150px"
        :placeholder="t('类型', '類型')"
        ><el-option
          v-for="z in [...new Set(all.map((o) => o.orderType))]"
          :value="z"
          :label="label(z, simple)"
      /></el-select>
      <el-select
        clearable
        v-model="worker"
        style="width: 140px"
        :placeholder="t('师傅', '師傅')"
        ><el-option
          v-for="[id, name] in new Map(
            rows.map((r) => [r.technicianId, r.technicianName]),
          )"
          :value="id"
          :label="name"
      /></el-select>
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
    <el-table
      :data="filtered.slice((page - 1) * 10, page * 10)"
      @row-click="inspect"
    >
      <el-table-column
        prop="orderNo"
        min-width="165"
        :label="t('工单号', '工單號')"
      />
      <el-table-column :label="t('来源', '來源', 'Source')" width="78"
        ><template #default="{ row }"
          ><el-tag>{{
            row.orderType === "CM"
              ? "CM"
              : row.planId
                ? t("保养", "保養", "PM")
                : row.callId
                  ? "CALL"
                  : row.mrId
                    ? "MR"
                    : row.orderType
          }}</el-tag></template
        ></el-table-column
      >
      <el-table-column
        prop="problem"
        show-overflow-tooltip
        :label="t('问题描述', '問題描述', 'Problem')"
        min-width="94"
      />
      <el-table-column
        prop="customerName"
        :label="t('客户', '客戶')"
        min-width="96"
      />
      <el-table-column
        prop="contractNo"
        min-width="110"
        :label="t('合同号', '合同號')"
      />
      <el-table-column :label="t('类型', '類型')" min-width="108"
        ><template #default="{ row }"
          >{{ label(row.orderType, simple) }}
          <StatusTag
            v-if="history(row.id).some((r) => r.priority === 'URGENT')"
            status="URGENT"
            >{{ t("紧急", "緊急") }}</StatusTag
          ></template
        ></el-table-column
      >
      <el-table-column min-width="115" :label="t('最近排期', '最近排期')"
        ><template #default="{ row }">{{
          (history(row.id).at(-1)?.startAt || "—")
            .slice(0, 16)
            .replace("T", " ")
        }}</template></el-table-column
      >
      <el-table-column min-width="102" :label="t('师傅', '師傅')"
        ><template #default="{ row }">{{
          history(row.id).at(-1)?.technicianName || "—"
        }}</template></el-table-column
      >
      <el-table-column width="116" :label="t('状态', '狀態')"
        ><template #default="{ row }"
          ><StatusTag :status="row.status">{{
            match(row as Order, "pending")
              ? t("待派工")
              : label(row.status, simple)
          }}</StatusTag></template
        ></el-table-column
      >
      <el-table-column width="104" align="right" :label="t('操作')"
        ><template #default
          ><el-button link type="primary">{{
            t("查看详情", "查看詳情")
          }}</el-button></template
        ></el-table-column
      >
    </el-table>
    <el-pagination
      v-model:current-page="page"
      layout="total, prev, pager, next"
      :total="filtered.length"
      :page-size="10"
    />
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
    size="min(1080px,96vw)"
    :close-on-click-modal="false"
    destroy-on-close
  >
    <p v-if="error" role="alert">{{ label(error, simple) }}</p>
    <el-tabs v-model="pane">
      <el-tab-pane
        name="overview"
        :label="t('概览与来源', '概覽與來源', 'Overview & source')"
      >
        <p>
          {{ phases[0]?.contractNo }} · {{ phases[0]?.regionCode }} ·
          {{ phases[0]?.problem }}
        </p>
        <p role="alert" v-if="phases[0]?.photoWarning">
          {{ t("不可拍照") }} · {{ phases[0]?.photoWarning }}
        </p>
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
      </el-tab-pane>
      <el-tab-pane
        name="materials"
        :label="t('物料与阶段', '物料與階段', 'Materials & stages')"
        lazy
        ><JobSummary
          v-if="active"
          :id="active"
          section="materials"
          :simple="simple"
      /></el-tab-pane>
      <el-tab-pane
        name="schedule"
        :label="t('排期与派工', '排期與派工', 'Scheduling')"
      >
        <el-form
          v-if="
            editing ||
            (write &&
              !phases[0]?.planId &&
              phases[0]?.orderType !== 'CM' &&
              phases[0]?.status !== 'COMPLETED')
          "
          class="ec-card"
          ref="editor"
          @submit.prevent="refresh('schedule')"
        >
          <label
            >{{ t("工单与阶段", "工單與階段")
            }}<el-select
              :placeholder="t('选择工单', '選擇工單')"
              v-model="choice"
              :disabled="!!editing"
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
                    o.customerName,
                    o.problem,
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
                :label="
                  u.displayName +
                  ' · ' +
                  (u.regionCode || '—') +
                  ' · ' +
                  t('今日', '今日', 'Today') +
                  ' ' +
                  u.todayCount +
                  t(' 单', ' 單', ' jobs')
                "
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
            {{
              editing
                ? t("保存改派", "儲存改派", "Save changes")
                : t("确认派工", "確認派工")
            }}
          </el-button>
          <el-button v-if="editing" @click="editing = undefined">{{
            t("取消")
          }}</el-button></el-form
        >
        <el-button
          v-if="
            write &&
            phases[0]?.orderType === 'CM' &&
            phases[0].status === 'BLOCKED_REQUEUE' &&
            !visible.some((r) => r.status === 'BLOCKED_REQUEUE')
          "
          @click="
            cm?.open({
              orderId: phases[0].id,
              orderNo: phases[0].orderNo,
              problem: phases[0].problem,
            })
          "
          >{{ t("发起回排", "發起回排", "Reschedule") }}</el-button
        >
        <el-empty
          v-if="!visible.length"
          :description="t('暂无派工记录', '暫無派工記錄')"
        />
        <article class="ec-card" v-for="r in visible" :key="r.id">
          <div
            v-if="
              write && r.status === 'ASSIGNED' && r.orderStatus !== 'COMPLETED'
            "
          >
            <el-button @click="edit(r)">{{
              t("改派 / 改期", "改派 / 改期", "Reassign / reschedule")
            }}</el-button><el-button type="danger" plain @click="cancel(r)">{{
              t("取消派工", "取消派工", "Cancel assignment")
            }}</el-button>
          </div>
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
        name="summary"
        :label="t('完工单据与返修', '完工單據與返修', 'Documents & rework')"
        lazy
      >
        <CompletionDetails
          v-if="active && pane === 'summary'"
          :key="active"
          :order-id="active"
          :write="write"
          @refresh="refresh()"
        />
      </el-tab-pane>
      <el-tab-pane
        name="travel"
        :label="t('车资记录', '車資記錄', 'Travel')"
        lazy
        ><JobSummary
          v-if="active"
          :id="active"
          section="travel"
          :simple="simple"
      /></el-tab-pane>
      <el-tab-pane
        name="history"
        :label="t('流转时间线', '流轉時間線', 'Timeline')"
        ><JobSummary
          v-if="active && pane === 'history'"
          :id="active"
          section="history"
          :simple="simple" /></el-tab-pane></el-tabs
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
