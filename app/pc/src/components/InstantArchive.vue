<script setup lang="ts">
import { ref, watch, onMounted, computed } from "vue";
import {
  ElButton,
  ElDialog,
  ElInput,
  ElForm,
  ElFormItem,
  ElMessage,
  ElTable,
  ElTableColumn,
} from "element-plus";
import { api } from "../../../shared/api";
import StatusTag from "../../../shared/StatusTag.vue";
import { paymentLabel } from "../payment";
import { t } from "../language";
interface Entry {
  reportId: number;
  contractNo: string;
  orderNo: string;
  contentJson: string;
  paidOnSite: boolean;
  paymentAmount?: number;
  paymentMethod?: string;
  quoteNo?: string;
  description?: string;
  amount?: number;
}
const props = defineProps<{ mode: string }>();
const emit = defineEmits<{ counts: [pending: number, done: number] }>();
onMounted(() => load());
watch(
  () => props.mode,
  () => (active.value = undefined),
);
const rows = ref<Entry[]>([]),
  active = ref<Entry>(),
  q = ref(""),
  busy = ref(false),
  more = ref(false),
  amount = ref(""),
  description = ref("");
let key = "",
  last = "";
async function load(append = false) {
  busy.value = true;
  try {
    const page = await api<Entry[]>(
      "instant-repairs?q=" +
        encodeURIComponent(q.value) +
        (append ? "&before=" + rows.value.at(-1)?.reportId : ""),
    );
    rows.value = append ? [...rows.value, ...page] : page;
    more.value = page.length === 50;
    if (more.value) await load(true);
    else {
      const done = rows.value.filter((r) => r.quoteNo).length;
      emit("counts", rows.value.length - done, done);
    }
  } catch {
    ElMessage.error(t("读取即时维修单失败", "讀取即時維修單失敗"));
  } finally {
    busy.value = false;
  }
}
function select(row: Entry) {
  active.value = row;
  amount.value = String(row.paymentAmount ?? "");
  description.value = String(
    JSON.parse(row.contentJson).work ?? JSON.parse(row.contentJson),
  ).slice(0, 1000);
}
// [F22] 归档只记录金额与明细，不进入报价公共池。
async function save() {
  if (!active.value || busy.value) return;
  const path = "instant-repairs/" + active.value.reportId + "/quote",
    body = {
      amount: Number(amount.value),
      description: description.value.trim(),
    };
  const hash = path + JSON.stringify(body);
  if (hash !== last) {
    key = crypto.randomUUID();
    last = hash;
  }
  busy.value = true;
  try {
    await api(path, "POST", body, key);
    active.value = undefined;
    ElMessage.success(t("报价已归档", "報價已歸檔"));
    await load();
  } catch (e) {
    ElMessage.error(
      (e as { code: string }).code === "ARCHIVE_EXISTS"
        ? t("此单已归档，请刷新", "此單已歸檔，請重新整理")
        : t("归档失败，请检查金额和明细", "歸檔失敗，請檢查金額和明細"),
    );
  } finally {
    busy.value = false;
  }
}
</script>
<template>
  <section v-if="['instant', 'archived'].includes(mode)">
    <p>
      {{
        t(
          "仅作归档，不再等待客户接受，不生成材料单。",
          "僅作歸檔，不再等待客戶接受，不生成材料單。",
        )
      }}
    </p>
    <el-form
      inline
      @submit.prevent="
        active = undefined;
        load();
      "
      ><el-form-item
        ><el-input
          clearable
          v-model="q"
          :placeholder="t('工单号或合同号', '工單號或合同號')" /></el-form-item
      ><el-button native-type="submit" :loading="busy">{{
        t("查询", "查詢")
      }}</el-button></el-form
    >
    <el-table :data="rows.filter((r) => !!r.quoteNo === (mode === 'archived'))"
      ><el-table-column type="expand"
        ><template #default="{ row }"
          ><div
            v-for="(v, k) in JSON.parse(row.contentJson)"
            style="padding: 6px 16px; overflow-wrap: anywhere"
          >
            {{ k }} · {{ v }}
          </div></template
        ></el-table-column
      >
      <el-table-column
        prop="orderNo"
        :label="t('工单', '工單')"
        min-width="170"
      />
      <el-table-column prop="contractNo" :label="t('合同')" />
      <el-table-column :label="t('现场收款', '現場收款')" min-width="202"
        ><template #default="{ row }"
          ><template v-if="row.paidOnSite"
            ><StatusTag status="COMPLETED">{{
              t("已现场收款 · 免二次收款", "已現場收款 · 免二次收款")
            }}</StatusTag>
            {{ paymentLabel(row.paymentMethod) }} · HKD
            {{ row.paymentAmount }}</template
          ><template v-else>{{
            t("未登记收款", "未登記收款")
          }}</template></template
        ></el-table-column
      >
      <el-table-column :label="t('报价归档', '報價歸檔')" min-width="180"
        ><template #default="{ row }"
          ><template v-if="row.quoteNo"
            >{{ row.quoteNo }} · HKD {{ row.amount }}<br />{{
              row.description
            }}</template
          ><el-button v-else :disabled="busy" @click="select(row as Entry)">{{
            t("后补报价", "後補報價")
          }}</el-button></template
        ></el-table-column
      >
    </el-table>
    <el-button v-if="more" :loading="busy" @click="load(true)">{{
      t("加载更多", "載入更多")
    }}</el-button>
    <el-form v-if="active" label-position="top" @submit.prevent>
      <h3>{{ active.orderNo }} · SR #{{ active.reportId }}</h3>
      <el-form-item required :label="t('报价金额（港元）', '報價金額（港元）')"
        ><el-input v-model="amount" inputmode="decimal"
      /></el-form-item>
      <el-form-item required :label="t('报价明细', '報價明細')"
        ><el-input type="textarea" v-model="description" maxlength="1000"
      /></el-form-item>
      <el-button
        type="primary"
        :disabled="
          !description.trim() ||
          !/^\d{1,16}(\.\d{1,2})?$/.test(amount) ||
          Number(amount) <= 0
        "
        :loading="busy"
        @click="save"
        >{{ t("确认归档", "確認歸檔") }}</el-button
      >
    </el-form>
  </section>
</template>
<style scoped>
.entry {
  margin: 0 0 0 auto;
}
.el-button {
  min-height: 44px;
}
</style>
