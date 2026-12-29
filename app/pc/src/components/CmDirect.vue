<script setup lang="ts">
import { ref } from "vue";
import {
  ElAlert,
  ElButton,
  ElCheckbox,
  ElDatePicker,
  ElDialog,
  ElForm,
  ElFormItem,
  ElInput,
  ElMessage,
  ElMessageBox,
  ElOption,
  ElSelect,
} from "element-plus";
import { api } from "../../../shared/api";
import { type Task, label, today } from "../../../shared/field";
import { simple, t } from "../language";
const props = withDefaults(defineProps<{
  techs: {
    id: number;
    displayName: string;
    regionCode: string;
    todayCount: number;
  }[];
  showTrigger?: boolean;
}>(), { showTrigger: true });
const emit = defineEmits<{ saved: [day: string] }>();
type Clash = {
  orderNo: string;
  orderType: string;
  startAt: string;
  endAt: string;
};
type Requeue = Pick<Task, "orderId" | "orderNo" | "problem"> &
  Partial<Pick<Task, "technicianId">>;
const dialog = ref(false),
  busy = ref(false),
  original = ref<Requeue>(),
  customerContracts = ref<{ id: number; contractNo: string; name: string }[]>(
    [],
  ),
  contractId = ref<number>(),
  technicianId = ref<number>(),
  problem = ref(""),
  urgent = ref(true),
  time = ref<string[]>([]),
  warning = ref("");
let lookup = 0,
  last = "",
  key = "";
async function find(q: string) {
  const n = ++lookup;
  try {
    const rows = await api<typeof customerContracts.value>(
      "work-orders/cm/contracts?q=" + encodeURIComponent(q),
    );
    if (n === lookup) customerContracts.value = rows;
  } catch {
    ElMessage.error(t("无法读取合同", "無法讀取合同"));
  }
}
function open(row?: Requeue) {
  original.value = row;
  contractId.value = undefined;
  technicianId.value = row?.technicianId;
  warning.value = "";
  problem.value = row?.problem || "";
  urgent.value = true;
  last = "";
  time.value = [today() + "T09:00", today() + "T10:00"];
  dialog.value = true;
  if (!row) find("");
}
defineExpose({ open });
// [F24] 同一次确认沿用原表单和幂等键，取消保留预警。
async function dispatch() {
  if (busy.value || !time.value?.length) return;
  busy.value = true;
  warning.value = "";
  const body = {
    orderId: original.value?.orderId,
    contractId: contractId.value,
    problem: problem.value,
    urgent: urgent.value,
    technicianId: technicianId.value,
    startAt: time.value[0],
    endAt: time.value[1],
  };
  const fingerprint = JSON.stringify(body);
  if (last !== fingerprint) {
    key = crypto.randomUUID();
    last = fingerprint;
  }
  try {
    try {
      await api("work-orders/cm", "POST", body, key);
    } catch (e) {
      const err = e as { code: string; data?: { conflicts: Clash[] } };
      if (err.code !== "CM_CONFLICT" || !err.data) throw e;
      warning.value =
        t("与原排程/PM 撞期，请人工协调", "與原排程/PM 撞期，請人工協調") +
        "\n" +
        err.data.conflicts
          .map(
            (c) =>
              c.orderNo +
              " · " +
              label(c.orderType, simple.value) +
              " · " +
              c.startAt.replace("T", " ").slice(0, 16) +
              " – " +
              c.endAt.replace("T", " ").slice(0, 16),
          )
          .join("\n");
      try {
        await ElMessageBox.confirm(
          warning.value,
          t("保留原排程，仍要派工？", "保留原排程，仍要派工？"),
          {
            type: "warning",
            confirmButtonText: t("确认派工", "確認派工"),
            cancelButtonText: t("返回调整", "返回調整"),
          },
        );
      } catch {
        last = "";
        return;
      }
      await api(
        "work-orders/cm",
        "POST",
        {
          ...body,
          confirmConflict: true,
          confirmedConflicts: err.data.conflicts,
        },
        key,
      );
    }
    dialog.value = false;
    ElMessage.success(t("已派工", "已派工"));
    emit("saved", body.startAt.slice(0, 10));
  } catch (e) {
    const code = (e as { code: string }).code;
    if (code === "CM_CONFLICT") {
      last = "";
      warning.value = t(
        "原排程已变更，请重新核对撞期",
        "原排程已變更，請重新核對撞期",
      );
      return;
    }
    ElMessage.error(
      code === "REGION_FORBIDDEN"
        ? t("仅可指派本区师傅", "僅可指派本區師傅")
        : code === "INVALID_SCHEDULE"
          ? label(code, simple.value)
          : t(
              "派工失败，请核对合同、师傅和排期",
              "派工失敗，請核對合同、師傅和排期",
            ),
    );
  } finally {
    busy.value = false;
  }
}
</script>
<template>
  <el-button v-if="props.showTrigger" type="primary" class="direct" @click="open()">{{
    t("CM 紧急直派", "CM 緊急直派")
  }}</el-button>
  <el-dialog
    append-to-body
    v-model="dialog"
    class="ec-dialog-md"
    :title="
      original
        ? 'CM · ' + original.orderNo
        : t('CM 紧急维修直派', 'CM 緊急維修直派')
    "
    :close-on-click-modal="false"
    :show-close="!busy"
    :close-on-press-escape="!busy"
  >
    <el-form class="cm-direct-form" label-position="top" :disabled="busy" @submit.prevent>
      <div class="cm-direct-grid">
        <template v-if="!original">
          <el-form-item class="cm-direct-wide" :label="t('合同')" required>
            <el-select
              filterable
              remote
              :remote-method="find"
              v-model="contractId"
              :placeholder="t('搜索合同或客户', '搜尋合同或客戶')"
              style="width: 100%"
              ><el-option
                v-for="c in customerContracts"
                :key="c.id"
                :label="c.contractNo + ' · ' + c.name"
                :value="c.id" /></el-select>
          </el-form-item>
          <el-form-item class="cm-direct-wide" :label="t('问题描述', '問題描述')" required>
            <el-input
              type="textarea"
              v-model="problem"
              maxlength="1000"
              :rows="3"
            />
          </el-form-item>
          <div class="cm-direct-wide cm-direct-urgent">
            <el-checkbox v-model="urgent">{{ t("紧急", "緊急") }}</el-checkbox>
          </div>
        </template>
        <el-form-item :label="t('师傅', '師傅')" required>
          <el-select v-model="technicianId" filterable style="width: 100%">
            <el-option
              v-for="u in techs"
              :key="u.id"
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
              :value="u.id" />
          </el-select>
        </el-form-item>
        <el-form-item class="cm-direct-wide" :label="t('香港时间', '香港時間')" required>
          <el-date-picker
            v-model="time"
            type="datetimerange"
            value-format="YYYY-MM-DDTHH:mm"
            format="YYYY-MM-DD HH:mm"
            style="width: 100%"
          />
        </el-form-item>
        <el-alert
          v-if="warning"
          class="cm-direct-wide"
          style="white-space: pre-line"
          type="warning"
          :title="warning"
          :closable="false"
        />
      </div>
    </el-form>
    <template #footer
      ><el-button :disabled="busy" @click="dialog = false">{{
        t("取消")
      }}</el-button>
      <el-button
        type="primary"
        :loading="busy"
        :disabled="
          !technicianId ||
          !time?.length ||
          (!original && (!problem.trim() || !contractId))
        "
        @click="dispatch"
        >{{ t("指派师傅", "指派師傅") }}</el-button
      ></template
    >
  </el-dialog>
</template>
<style scoped>
.direct {
  margin-bottom: 0;
}
.el-button {
  min-height: 44px;
}
.cm-direct-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 18px;
}
.cm-direct-grid .el-form-item {
  min-width: 0;
}
.cm-direct-wide {
  grid-column: 1 / -1;
}
.cm-direct-urgent {
  margin: -4px 0 14px;
}
@media (max-width: 620px) {
  .cm-direct-grid {
    grid-template-columns: minmax(0, 1fr);
  }
  .cm-direct-wide {
    grid-column: auto;
  }
}
</style>
