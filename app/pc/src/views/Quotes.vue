<script setup lang="ts">
import CsvExport from "../components/CsvExport.vue";
import EntityLink from "../components/EntityLink.vue";
import { route, openEntity, syncDrawer, type Related } from "../navigation";
import Metrics from "../components/Metrics.vue";
import InstantArchive from "../components/InstantArchive.vue";
import StatusTag from "../../../shared/StatusTag.vue";
import { computed, ref, onMounted } from "vue";
import {
  ElButton,
  ElDrawer,
  ElDialog,
  ElTabs,
  ElTabPane,
  ElSpace,
  ElTag,
  ElEmpty,
  ElForm,
  ElInput,
  ElInputNumber,
  ElOption,
  ElSelect,
  ElTable,
  ElTableColumn,
  ElUpload,
  ElMessage,
  ElMessageBox,
  type UploadUserFile,
} from "element-plus";
import { t } from "../language";
import { options } from "../api/quotation";
import { list, detail, save, upload } from "../api/quotation";
import type { Access, Quote, Detail, Item } from "../types/quotation";
const props = defineProps<{ access: Access }>();
const scopes = computed(() => ({
  pool: t("公共待办池", "公共待辦池"),
  mine: t("我接手的", "我接手的"),
  all: t("全部报价", "全部報價"),
}));
const states = computed<Record<string, string>>(() => ({
  OPEN_POOL: t("待认领", "待認領"),
  IN_PROGRESS: t("跟进中", "跟進中"),
  CLIENT_ACCEPTED: t("客户已接受", "客戶已接受"),
  WON: t("已中单", "已中單"),
  LOST_CLOSED: t("丢单关闭", "丟單關閉"),
}));
const creating = ref(false),
  pane = ref("versions"),
  scope = ref("all"),
  q = ref(""),
  status = ref(/^[A-Z_]+$/.test(route().tab || "") ? route().tab! : ""),
  rows = ref<Quote[]>([]),
  more = ref(false),
  busy = ref(false),
  current = ref<Detail & { stages?: string[] }>(),
  visible = ref(false);
const contracts = ref<Awaited<ReturnType<typeof options>>>([]),
  contractId = ref<number>(),
  category = ref("P");
const sourceVisible = ref(false);
const fresh = () => ({
  serviceEveryMonths: undefined as number | undefined,
  contractStart: "",
  contractEnd: "",
});
const initial = ref(fresh()),
  period = ref(fresh());
const acceptance = ref({
  customerAcceptedAt: "",
  customerPoNo: "",
  acceptanceNote: "",
});
function subtotal(i: Item) {
  return (
    (Math.round(
      (Math.round((i.qty || 0) * 1000) * Math.round((i.unitPrice || 0) * 100)) /
        1000,
    ) -
      Math.round((i.discount || 0) * 100)) /
    100
  );
}
const line = (): Item => ({
  itemName: "",
  itemType: "MATERIAL",
  unit: "",
  model: "",
  qty: 1,
  unitPrice: 0,
  discount: 0,
});
const items = ref([line()]),
  discount = ref(0),
  remark = ref(""),
  files = ref<UploadUserFile[]>([]),
  plan = ref(""),
  reason = ref("");
const owner = computed(
  () => props.access.write && current.value?.ownerId === props.access.actor,
);
function message(e: unknown) {
  const errors: Record<string, string> = {
    INVALID_PERIOD: t(
      "请填写周期及完整合约日期，结束日不可早于开始日",
      "請填寫週期及完整合約日期，結束日不可早於開始日",
    ),
    MR_EXISTS: t("原材料单已关联其他中单报价", "原材料單已關聯其他中單報價"),
    OWNER_ONLY: t("仅当前接手人可操作此报价", "僅當前接手人可操作此報價"),
    QUOTE_ALREADY_CLAIMED: t(
      "报价已被认领，请刷新",
      "報價已被認領，請重新整理",
    ),
    INVALID_FILE: t(
      "请上传 10 MB 以内的 PDF、PNG 或 JPEG",
      "請上傳 10 MB 以內的 PDF、PNG 或 JPEG",
    ),
    INVALID_AMOUNT: t("请检查金额和折扣", "請檢查金額和折扣"),
  };
  ElMessage.error(
    errors[(e as { code: string }).code] ||
      t("操作失败，请检查输入并刷新重试", "操作失敗，請檢查輸入並重新整理重試"),
  );
}
let sequence = 0;
async function refresh(append = false) {
  const n = ++sequence;
  const filter: Record<string, string> = {
    scope: scope.value,
    q: q.value,
    status: status.value,
  };
  if (!append) metric.value = "";
  if (append) filter.before = String(rows.value.at(-1)?.id);
  else {
    rows.value = [];
    more.value = false;
  }
  try {
    const page = await list(filter);
    if (n === sequence) {
      rows.value.push(...page);
      more.value = page.length === 50;
    }
  } catch (e) {
    message(e);
  }
}
onMounted(() => {
  const tab = route().tab || "";
  if (tab.startsWith("new:") && !props.access.write && props.access.callWrite) {
    q.value = tab.slice(4);
    creating.value = true;
  }
  refresh();
  if ((tab === "new" || tab.startsWith("new:")) && props.access.write) {
    creating.value = true;
    const no = tab.slice(4);
    search(no).then(() => {
      if (no)
        contractId.value = contracts.value.find((c) => c.contractNo === no)?.id;
    });
  }
  if (route().id) open(route().id);
});
syncDrawer("quotes", visible, () => current.value?.id);
function reset() {
  items.value = [line()];
  period.value = {
    serviceEveryMonths: current.value?.serviceEveryMonths,
    contractStart: current.value?.contractStart || "",
    contractEnd: current.value?.contractEnd || "",
  };
  acceptance.value = {
    customerAcceptedAt: "",
    customerPoNo: "",
    acceptanceNote: "",
  };
  discount.value = 0;
  remark.value = "";
  files.value = [];
  plan.value = "";
  reason.value = "";
}
async function open(id: number) {
  if (busy.value) return;
  busy.value = true;
  try {
    current.value = await detail(id);
    pane.value = "versions";
    reset();
    visible.value = true;
  } catch (e) {
    message(e);
  } finally {
    busy.value = false;
  }
}
let previous = "",
  key = "";
async function submit(
  action: string,
  body: unknown = {},
  id = current.value?.id,
) {
  if (busy.value) return;
  busy.value = true;
  try {
    const path = action ? "/" + id + "/" + action : "";
    if (action === "versions") {
      const attachmentFileIds: number[] = [];
      for (const f of files.value)
        if (f.raw) attachmentFileIds.push((await upload(f.raw)).id);
      body = {
        items: items.value,
        ...(current.value?.category === "P" ? {} : period.value),
        discount: discount.value,
        remark: remark.value,
        attachmentFileIds,
      };
    }
    const fingerprint = JSON.stringify([path, body]);
    if (previous !== fingerprint) {
      key = crypto.randomUUID();
      previous = fingerprint;
    }
    const result = await save(
      path,
      body,
      action === "win" || !action ? key : undefined,
    );
    if (action === "win" && result.reused)
      ElMessage.success(t("已复用原 MR", "已復用原 MR") + " " + result.mrNo);
    previous = "";
    creating.value = false;
    metric.value = "";
    pane.value =
      action === "claim" || action === "accept" ? "actions" : "versions";
    if (!action) {
      scope.value = "pool";
      contractId.value = undefined;
      q.value = "";
      status.value = "";
    }
    if (action === "claim") scope.value = "mine";
    await refresh();
    current.value = await detail(action ? id! : result.id);
    reset();
    initial.value = fresh();
    visible.value = true;
  } catch (e) {
    message(e);
  } finally {
    busy.value = false;
  }
}
async function confirmAction(action: string, body: unknown) {
  try {
    await ElMessageBox.confirm(t("确认执行此操作？", "確認執行此操作？"), {
      confirmButtonText: t("确认", "確認"),
      cancelButtonText: t("取消", "取消"),
    });
  } catch {
    return;
  }
  await submit(action, body);
}
const stages = computed(() =>
  plan.value
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean),
);
let queryId = 0;
async function search(q: string) {
  const n = ++queryId;
  try {
    const result = await options(q);
    if (n === queryId) contracts.value = result;
  } catch (e) {
    message(e);
  }
}
onMounted(() => {
  if (props.access.write && !creating.value) search("");
});
const sources = computed<Record<string, string>>(() => ({
  DIRECT: t("直接新建", "直接新增"),
  CALL: t("来电", "來電"),
  TENDER: t("标书", "標書"),
  SR: t("服务报告", "服務報告"),
}));
const metric = ref("");
const filtered = computed(() =>
  rows.value.filter(
    (r) =>
      (route().tab !== "following" ||
        ["IN_PROGRESS", "CLIENT_ACCEPTED"].includes(r.status)) &&
      (!metric.value || r.status === metric.value),
  ),
);
const cards = computed(() =>
  ["", "OPEN_POOL", "IN_PROGRESS", "WON"].map((code) => ({
    code,
    title: code ? states.value[code] : t("全部报价", "全部報價"),
    count: rows.value.filter((r) => !code || r.status === code).length,
  })),
);
</script>
<template>
  <Metrics v-model="metric" :items="cards" />
  <section class="work-list">
    <el-dialog
      v-model="creating"
      width="580px"
      :title="t('新建报价', '新建報價')"
    >
      <el-form class="bar" v-if="access.write" @submit.prevent>
        <el-select
          v-model="contractId"
          remote
          filterable
          :remote-method="search"
          :placeholder="t('搜索合同或客户', '搜尋合同或客戶')"
          style="width: 300px"
        >
          <el-option
            v-for="c in contracts"
            :key="c.id"
            :value="c.id"
            :label="c.contractNo + ' · ' + c.name"
          />
        </el-select>
        <el-select v-model="category" style="width: 100px"
          ><el-option v-for="v in ['P', 'M', 'MP']" :key="v" :value="v"
        /></el-select>
        <div class="period" v-if="category !== 'P'">
          <label
            >{{ t("周期（月）", "週期（月）")
            }}<el-input-number
              :min="1"
              :max="120"
              :precision="0"
              v-model="initial.serviceEveryMonths"
          /></label>
          <label
            >{{ t("合约开始", "合約開始")
            }}<el-input type="date" v-model="initial.contractStart"
          /></label>
          <label
            >{{ t("合约结束", "合約結束")
            }}<el-input type="date" v-model="initial.contractEnd"
          /></label>
        </div>
        <el-button
          type="primary"
          :disabled="busy || !contractId"
          @click="
            submit(
              '',
              { contractId, category, ...(category === 'P' ? {} : initial) },
              undefined,
            )
          "
          >{{ t("新建报价", "新建報價") }}</el-button
        >
      </el-form>
      <template v-else-if="access.callWrite">
        <p>
          {{ q }} ·
          {{
            t(
              "客服请通过 CALL 转报价公共池",
              "客服請透過 CALL 轉報價公共池",
              "Route this contract to the quote pool via a call.",
            )
          }}
        </p>
        <el-button
          type="primary"
          @click="openEntity('calls', undefined, 'quote:' + q)"
          >{{ t("转报价公共池", "轉報價公共池") }}</el-button
        >
      </template>
    </el-dialog>
    <div class="work-tools">
      <el-select
        v-model="scope"
        @change="
          metric = '';
          refresh();
        "
        ><el-option
          v-for="(label, k) in scopes"
          :key="k"
          :value="k"
          :label="label"
      /></el-select>
      <el-input
        v-model="q"
        clearable
        style="width: 200px"
        :placeholder="t('报价号或合同号', '報價號或合同號')"
        @keyup.enter="refresh()"
        @clear="refresh()"
      />
      <el-select
        v-model="status"
        clearable
        style="width: 160px"
        :placeholder="t('全部状态', '全部狀態')"
        @change="refresh()"
        ><el-option
          v-for="(label, k) in states"
          :key="k"
          :label="label"
          :value="k"
      /></el-select>
      <el-button @click="refresh()">{{ t("查询", "查詢") }}</el-button>
      <InstantArchive v-if="access.write" /><el-button
        v-if="access.write"
        type="primary"
        @click="
          creating = true;
          search('');
        "
        >{{ t("新建报价", "新建報價") }}</el-button
      >
      <CsvExport
        name="报价"
        :rows="filtered"
        columns="报价号=quoteNo 客户=customerName 合同=contractNo 来源=sourceType 接手人=ownerName 状态=status MR=mrNo"
      />
    </div>
    <el-table :data="filtered" @row-click="(row: Quote) => open(row.id)">
      <el-table-column
        prop="quoteNo"
        :label="t('报价号', '報價號')"
        min-width="212"
      />
      <el-table-column
        prop="contractNo"
        :label="t('合同号', '合同號')"
        min-width="120"
      />
      <el-table-column :label="t('来源', '來源')"
        ><template #default="{ row }">{{
          sources[row.sourceType]
        }}</template></el-table-column
      >
      <el-table-column prop="ownerName" :label="t('接手人', '接手人')" />
      <el-table-column :label="t('状态', '狀態')" width="120"
        ><template #default="{ row }"
          ><StatusTag :status="row.status">{{
            states[row.status]
          }}</StatusTag></template
        ></el-table-column
      >
      <el-table-column label="MR" min-width="205"
        ><template #default="{ row }"
          ><EntityLink
            module="warehouse"
            :id="row.mrId"
            :number="row.mrNo" /></template
      ></el-table-column>
      <el-table-column width="190" align="right" :label="t('操作')"
        ><template #default="{ row }"
          ><el-button link type="primary" @click.stop="open(row.id)">{{
            t("查看详情", "查看詳情")
          }}</el-button
          ><el-button
            v-if="access.write && row.status === 'OPEN_POOL'"
            :disabled="busy"
            @click.stop="submit('claim', {}, row.id)"
            >{{ t("认领", "認領") }}</el-button
          ></template
        ></el-table-column
      >
    </el-table>
    <p class="work-note">
      {{ t("指标按已加载的筛选结果统计", "指標按已載入的篩選結果統計") }}
    </p>
    <el-button v-if="more" @click="refresh(true)">{{
      t("加载更多", "載入更多")
    }}</el-button>
  </section>
  <el-drawer
    v-model="visible"
    size="min(750px,95vw)"
    :title="current?.quoteNo"
    :show-close="!busy"
    :close-on-click-modal="!busy"
    :close-on-press-escape="!busy"
  >
    <template v-if="current"
      ><div class="doc-summary">
        <b>{{ current.customerName }}</b> · {{ current.contractNo }} ·
        {{ current.ownerName || t("未认领", "未認領") }} ·
        {{ current.createdAt?.replace("T", " ").slice(0, 16) }}
        <p>
          {{ t("来源", "來源") }} · {{ sources[current.sourceType] }}
          <el-button
            v-if="current.sourceSrId"
            link
            type="primary"
            @click="sourceVisible = true"
            >SR-{{ current.sourceSrId }}</el-button
          >
          <el-dialog
            v-model="sourceVisible"
            append-to-body
            :title="
              t('来源服务报告', '來源服務報告') + ' · SR-' + current.sourceSrId
            "
            width="460px"
          >
            <p>{{ current.customerName }} · {{ current.contractNo }}</p>
            <p>
              {{ t("提交时间", "提交時間") }} ·
              {{ current.sourceSubmittedAt?.replace("T", " ").slice(0, 16) }}
            </p>
            <EntityLink
              v-if="access.dispatch"
              module="dispatch"
              tab="summary"
              :id="current.sourceOrderId"
              :number="current.sourceOrderNo"
            /><span v-else>{{ current.sourceOrderNo }}</span></el-dialog
          >
          <EntityLink
            v-if="current.sourceCallId"
            module="calls"
            :id="current.sourceCallId"
          /><EntityLink
            v-if="current.sourceTenderId"
            module="tenders"
            :id="current.sourceTenderId"
          />
        </p>
        <p v-if="current.serviceEveryMonths">
          {{ current.contractStart }} — {{ current.contractEnd }} · 每
          {{ current.serviceEveryMonths }} 月
        </p>
        <p v-if="current.status === 'WON'">
          {{ t("客户接受", "客戶接受") }}
          {{ current.customerAcceptedAt?.slice(0, 16).replace("T", " ") }} · PO
          {{ current.customerPoNo || "—" }} · {{ current.acceptanceNote }}
        </p>
      </div>
      <strong
        >{{ current.category }} ·
        <StatusTag :status="current.status">{{
          states[current.status]
        }}</StatusTag>
        {{ current.rejectReason }}</strong
      >
      <p v-if="current.mrNo">
        {{ t("MR 编号", "MR 編號") }}：<EntityLink
          module="warehouse"
          :id="current.mrId"
          :number="current.mrNo"
        />
      </p>
      <el-space v-if="current.stages?.length" wrap>
        {{ t("施工阶段", "施工階段") }}
        <el-tag v-for="(name, index) in current.stages" :key="index">{{
          name
        }}</el-tag>
      </el-space>
      <el-button
        v-if="access.write && current.status === 'OPEN_POOL'"
        :disabled="busy"
        @click="submit('claim')"
        >{{ t("认领", "認領") }}</el-button
      >
      <el-tabs v-model="pane"
        ><el-tab-pane name="versions" :label="t('版本与附件', '版本與附件')"
          ><el-empty
            v-if="!current.versions.length"
            :description="t('暂无报价版本', '暫無報價版本')"
          />
          <section v-for="v in current.versions" :key="v.id">
            <b
              >V{{ v.versionNo }} · {{ t("合计", "合計") }}
              {{ v.totalAmount }} · {{ t("整单折扣", "整單折扣") }}
              {{ v.discount }}</b
            >
            <el-table :data="JSON.parse(v.itemsJson)">
              <el-table-column
                :label="t('名称 / 类型', '名稱 / 類型')"
                min-width="125"
                ><template #default="{ row }"
                  >{{ row.itemName || row.model }} ·
                  {{ row.itemType === "SERVICE" ? t("服务", "服務") : "物料" }}
                  {{ row.unit }}</template
                ></el-table-column
              ><el-table-column
                prop="model"
                :label="t('型号', '型號')" /><el-table-column
                align="right"
                prop="qty"
                :label="t('数量', '數量')" /><el-table-column
                align="right"
                prop="unitPrice"
                :label="t('单价', '單價')" /><el-table-column
                align="right"
                prop="discount"
                :label="t('折扣')"
            /></el-table>
            <p>{{ v.remark }}</p>
            <a
              v-for="f in v.attachments"
              :key="f.id"
              :href="'/api/v1/files/' + f.id"
              >{{ f.originalName }}
            </a>
            <strong v-if="current.acceptedVersionId === v.id">{{
              t("客户已接受", "客戶已接受")
            }}</strong>
            <el-button
              v-if="owner && current.status === 'IN_PROGRESS'"
              :disabled="busy"
              @click="confirmAction('accept', { versionId: v.id })"
              >{{ t("标记客户接受", "標記客戶接受") }} V{{
                v.versionNo
              }}</el-button
            >
          </section> </el-tab-pane
        ><el-tab-pane
          v-if="
            owner && ['IN_PROGRESS', 'CLIENT_ACCEPTED'].includes(current.status)
          "
          name="actions"
          :label="
            current.status === 'IN_PROGRESS'
              ? t('新增版本 / 丢单', '新增版本 / 丟單')
              : t('中单 / 丢单', '中單 / 丟單')
          "
          ><el-form v-if="owner" :disabled="busy" @submit.prevent>
            <template v-if="current.status === 'IN_PROGRESS'">
              <h3>
                {{ t("新增版本", "新增版本") }} V{{
                  current.versions.length + 1
                }}
              </h3>
              <div class="period" v-if="current.category !== 'P'">
                <label
                  >{{ t("周期（月）", "週期（月）")
                  }}<el-input-number
                    :min="1"
                    :max="120"
                    :precision="0"
                    v-model="period.serviceEveryMonths"
                /></label>
                <label
                  >{{ t("合约开始", "合約開始")
                  }}<el-input type="date" v-model="period.contractStart"
                /></label>
                <label
                  >{{ t("合约结束", "合約結束")
                  }}<el-input type="date" v-model="period.contractEnd"
                /></label>
              </div>
              <template v-for="(i, k) in items" :key="k">
                <div class="item">
                  <el-input
                    v-model="i.itemName"
                    maxlength="200"
                    :placeholder="t('名称', '名稱')"
                  /><el-select v-model="i.itemType"
                    ><el-option value="MATERIAL" :label="t('物料')" /><el-option
                      value="SERVICE"
                      :label="t('服务 / 工时', '服務 / 工時')" /></el-select
                  ><el-input
                    v-model="i.unit"
                    maxlength="30"
                    :placeholder="t('单位', '單位')"
                  /><b
                    >{{ t("小计", "小計") }} HK$ {{ subtotal(i).toFixed(2) }}</b
                  >
                </div>
                <div class="lines">
                  {{ t("型号", "型號") }}<span>{{ t("数量", "數量") }}</span
                  ><span>{{ t("单价", "單價") }}</span
                  ><span>{{ t("行折扣金额", "行折扣金額") }}</span>
                </div>
                <div class="lines">
                  <el-input v-model="i.model" maxlength="120" /><el-input-number
                    v-model="i.qty"
                    :min="0.001"
                    :precision="3"
                    :controls="false"
                  /><el-input-number
                    v-model="i.unitPrice"
                    :min="0"
                    :precision="2"
                    :controls="false"
                  /><el-input-number
                    v-model="i.discount"
                    :min="0"
                    :precision="2"
                    :controls="false"
                  /><el-button
                    :disabled="items.length === 1"
                    @click="items.splice(k, 1)"
                    >−</el-button
                  >
                </div> </template
              ><span
                >{{ t("行合计", "行合計") }} HK$
                {{ items.reduce((sum, i) => sum + subtotal(i), 0).toFixed(2) }}
                · </span
              ><strong
                >{{ t("合计", "合計") }} HK$
                {{
                  (
                    items.reduce((sum, i) => sum + subtotal(i), 0) -
                    (discount || 0)
                  ).toFixed(2)
                }}</strong
              >
              <div class="bar">
                <el-button @click="items.push(line())">{{
                  t("添加明细", "新增明細")
                }}</el-button>{{ t("整单折扣金额", "整單折扣金額")
                }}<el-input-number v-model="discount" :min="0" :precision="2" />
              </div>
              <el-input v-model="remark" :placeholder="t('备注', '備註')" />
              <el-upload
                multiple
                v-model:file-list="files"
                :auto-upload="false"
                accept=".pdf,.png,.jpg,.jpeg"
                ><el-button>{{
                  t("选择确认附件（可选）", "選擇確認附件（可選）")
                }}</el-button></el-upload
              >
              <el-button
                type="primary"
                :disabled="
                  items.some(
                    (i) => !i.itemName.trim() || !i.qty || i.unitPrice == null,
                  )
                "
                @click="submit('versions')"
                >{{ t("保存新版本", "儲存新版本") }}</el-button
              >
            </template>
            <template v-if="current.status === 'CLIENT_ACCEPTED'"
              ><label
                >{{ t("客户接受日期", "客戶接受日期")
                }}<el-input type="date" v-model="acceptance.customerAcceptedAt"
              /></label>
              <el-input
                :placeholder="t('客户 PO', '客戶 PO')"
                maxlength="128"
                v-model="acceptance.customerPoNo"
              /><el-input
                :placeholder="t('接受依据说明', '接受依據說明')"
                maxlength="500"
                v-model="acceptance.acceptanceNote"
              />
              <el-input
                type="textarea"
                v-model="plan"
                :placeholder="t('计划阶段，每行一个', '計劃階段，每行一個')"
              />
              <el-button
                type="primary"
                :disabled="!stages.length"
                @click="
                  confirmAction('win', {
                    versionId: current.acceptedVersionId,
                    ...acceptance,
                    stages,
                  })
                "
                >{{ t("确认中单", "確認中單") }}</el-button
              >
            </template>
            <div
              class="bar"
              v-if="['IN_PROGRESS', 'CLIENT_ACCEPTED'].includes(current.status)"
            >
              <el-input
                style="flex: 1"
                v-model="reason"
                maxlength="500"
                :placeholder="t('丢单原因', '丟單原因')"
              /><el-button
                type="danger"
                :disabled="!reason.trim()"
                @click="confirmAction('reject', { reason })"
                >{{ t("拒绝丢单", "拒絕丟單") }}</el-button
              >
            </div>
          </el-form></el-tab-pane
        ></el-tabs
      >
    </template>
  </el-drawer>
</template>
<style scoped>
.period,
.item {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  margin: 12px 0;
  width: 100%;
  align-items: center;
}
.item {
  grid-template-columns: 2fr 1.4fr 1fr 1.6fr;
}
.period :deep(.el-input-number) {
  width: 100%;
}
.bar,
.lines {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 16px 0;
  flex-wrap: wrap;
}
.lines {
  display: grid;
  grid-template-columns: 2fr repeat(3, 1fr) 48px;
}
.lines :deep(.el-input-number) {
  width: 100%;
}
section,
.el-upload,
.el-textarea,
a {
  margin: 12px 0;
}
a {
  display: block;
  color: var(--ec-brand);
}
</style>
