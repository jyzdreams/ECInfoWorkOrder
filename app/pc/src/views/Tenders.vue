<script setup lang="ts">
import BusinessLinks from "../components/BusinessLinks.vue";
import { watch } from "vue";
import { ElPagination } from "element-plus";
const pageNo = ref(1),
  kind = ref(""),
  area = ref("");
import CsvExport from "../components/CsvExport.vue";
import EntityLink from "../components/EntityLink.vue";
import { route, openEntity, syncDrawer, type Related } from "../navigation";
import Metrics from "../components/Metrics.vue";
import { computed, onMounted, ref } from "vue";
import {
  ElTabs,
  ElTabPane,
  ElUpload,
  type UploadUserFile,
  ElAlert,
  ElInputNumber,
  ElButton,
  ElCheckbox,
  ElDatePicker,
  ElDrawer,
  ElDialog,
  ElForm,
  ElFormItem,
  ElInput,
  ElMessage,
  ElOption,
  ElSelect,
  ElTable,
  ElTableColumn,
} from "element-plus";
import StatusTag from "../../../shared/StatusTag.vue";
import { t } from "../language";
import { detail, list, options, save } from "../api/tender";
import type { Option, Tender, TenderDetail } from "../types/tender";
const props = defineProps<{ write: boolean }>();
const labels = computed<Record<string, string>>(() => ({
  PENDING_BID: t("待投标", "待投標"),
  SUBMITTED: t("已投标", "已投標"),
  WON: t("已中标", "已中標", "Won"),
  LOST: t("未中标", "未中標"),
  CANCELLED: t("已取消"),
  NO_BID: t("不投标", "不投標"),
}));
const tracks = computed<Record<string, string>>(() => ({
  OPEN_POOL: t("待认领", "待認領"),
  IN_PROGRESS: t("进行中", "進行中"),
  CLIENT_ACCEPTED: t("客户已接受", "客戶已接受"),
  WON: t("已中单", "已中單"),
  LOST_CLOSED: t("已丢单", "已丟單"),
  PLANNED: t("已计划", "已計劃"),
  DONE: t("已完成"),
}));
const rows = ref<Tender[]>([]),
  q = ref(""),
  status = ref(/^[A-Z_]+$/.test(route().tab || "") ? route().tab! : ""),
  more = ref(false),
  busy = ref(false),
  loading = ref(false);
const active = ref<TenderDetail>(),
  panel = ref(false),
  editing = ref(false),
  customer = ref<number>(),
  contract = ref<number>(),
  title = ref(""),
  government = ref(false),
  deadline = ref(""),
  customers = ref<Option[]>([]),
  contracts = ref<Option[]>([]);
const outcome = ref(""),
  category = ref(""),
  reason = ref(""),
  plan = ref("");
const results = computed(() =>
  active.value?.status === "PENDING_BID"
    ? ["CANCELLED", "NO_BID"]
    : ["WON", "LOST", "CANCELLED", "NO_BID"],
);
function report(e: unknown) {
  const errors: Record<string, string> = {
    TENDER_STATE: t("标书状态已变更，请刷新", "標書狀態已變更，請重新整理"),
    TENDER_NOT_WON: t("仅中标后可操作", "僅中標後可操作"),
    INVALID_CONTRACT: t("请选择该客户的合同", "請選擇該客戶的合同"),
    CONTRACT_REQUIRED: t("请先补绑合同", "請先補綁合同"),
  };
  ElMessage.error(
    errors[(e as { code: string }).code] ||
      t("操作失败，请检查输入后重试", "操作失敗，請檢查輸入後重試"),
  );
}
let sequence = 0;
async function load(append = false) {
  if (!append) metric.value = "";
  const seq = ++sequence;
  loading.value = true;
  try {
    const page = await list(
      q.value,
      status.value,
      append ? rows.value.at(-1)?.id : undefined,
    );
    if (seq === sequence) {
      rows.value = append ? [...rows.value, ...page] : page;
      more.value = page.length === 50;
    }
  } catch (e) {
    report(e);
  } finally {
    if (seq === sequence) loading.value = false;
  }
}
onMounted(() => {
  load();
  if (props.write && route().tab === "new") edit();
  if (route().id) open(route().id);
});
syncDrawer("tenders", panel, () => active.value?.id);
let lookup = 0;
async function find(term: string, byCustomer = false) {
  const n = ++lookup;
  try {
    const choices = await options(
      term,
      byCustomer ? customer.value : undefined,
    );
    if (n === lookup) (byCustomer ? contracts : customers).value = choices;
  } catch (e) {
    report(e);
  }
}
import { api } from "../../../shared/api";
const owners = ref<Option[]>([]),
  ownerUserId = ref<number>(),
  tenderAmount = ref<number>(),
  submissionNote = ref("");
const materials = ref<
  { itemName: string; model: string; skuCode: string; qty: number }[]
>([]);
import { upload } from "../api/quotation";
const tab = ref("base"),
  extra = ref<Partial<Tender>>({}),
  bid = ref<Partial<Tender>>({}),
  bidding = ref(false),
  attachments = ref<UploadUserFile[]>([]);
function bidForm(row: Tender) {
  bid.value = {
    submittedAmount: row.tenderAmount,
    receiptNo: "",
    submissionNote: row.submissionNote,
  };
  bidding.value = true;
}
function hours(d: string) {
  return Math.ceil((Date.parse(d + "+08:00") - Date.now()) / 3600000);
}
function edit(row?: Tender) {
  attachments.value = [];
  extra.value = {
    tenderCategory: row?.tenderCategory,
    regionCode: row?.regionCode,
    receivedDate: row?.receivedDate,
    replyMethod: row?.replyMethod,
    tenderSource: row?.tenderSource,
    remark: row?.remark,
  };

  api<Option[]>("tenders/owners")
    .then((data) => (owners.value = data))
    .catch(report);
  ownerUserId.value = row?.ownerUserId;
  tenderAmount.value = row?.tenderAmount;
  submissionNote.value = row?.submissionNote || "";
  customer.value = row?.customerId;
  contract.value = row?.contractId;
  title.value = row?.title ?? "";
  government.value = row?.isGovernment ?? false;
  deadline.value = row?.deadlineAt ?? "";
  customers.value = row ? [{ id: row.customerId, name: row.customerName }] : [];
  contracts.value = [];
  editing.value = true;
  if (!row) active.value = undefined;
  find("", !!row);
}
async function open(id: number, submitNow = false) {
  tab.value = "base";
  busy.value = true;
  try {
    active.value = await detail(id);
    materials.value = [];
    outcome.value = category.value = reason.value = plan.value = "";
    panel.value = true;
    if (submitNow) bidForm(active.value);
  } catch (e) {
    report(e);
  } finally {
    busy.value = false;
  }
}
async function act(action: string, body?: unknown) {
  if (busy.value) return;
  busy.value = true;
  try {
    const id = active.value?.id;
    if (!action) {
      const fileIds = [];
      for (const f of attachments.value)
        if (f.raw) fileIds.push((await upload(f.raw)).id);
      body = { ...extra.value, ...(body as object), fileIds };
    }
    const result = await save(id, action, body);
    editing.value = bidding.value = false;
    ElMessage.success(
      result.reused
        ? t("已复用原 MR", "已復用原 MR") + " " + result.mrNo
        : result.quoteNo || result.mrNo || t("已保存", "已儲存"),
    );
    await load();
    if (id) {
      active.value = await detail(id);
      materials.value = [];
      outcome.value = category.value = reason.value = "";
    }
  } catch (e) {
    report(e);
  } finally {
    busy.value = false;
  }
}
function submit() {
  act("", {
    customerId: active.value ? undefined : customer.value,
    contractId: contract.value,
    title: title.value.trim(),
    isGovernment: government.value,
    deadlineAt: deadline.value,
    ...(active.value
      ? {
          clearOwner: !ownerUserId.value,
          clearAmount: tenderAmount.value == null,
        }
      : {}),
    ownerUserId: ownerUserId.value,
    tenderAmount: tenderAmount.value,
    submissionNote: submissionNote.value,
  });
}
const names = computed(() =>
  plan.value
    .split("\n")
    .map((x) => x.trim())
    .filter(Boolean),
);
const metric = ref("");
watch([metric, kind, area, q, status], () => (pageNo.value = 1));
const filtered = computed(() =>
  rows.value.filter(
    (r) =>
      (!metric.value || r.status === metric.value) &&
      (!kind.value || kind.value === (r.tenderCategory || r.winCategory)) &&
      (!area.value || area.value === r.regionCode),
  ),
);
const cards = computed(() =>
  ["", "PENDING_BID", "SUBMITTED", "WON"].map((code) => ({
    code,
    title: code ? labels.value[code] : t("全部标书", "全部標書"),
    count: rows.value.filter((r) => !code || r.status === code).length,
  })),
);
</script>
<template>
  <Metrics v-model="metric" :items="cards" />
  <section class="work-list">
    <el-tabs v-model="status" @tab-change="load()"
      ><el-tab-pane name="" :label="t('全部')" /><el-tab-pane
        v-for="(label, key) in labels"
        :name="key"
        :label="label"
    /></el-tabs>
    <div class="work-tools">
      <el-input
        v-model="q"
        clearable
        :placeholder="t('标书编号、标题或客户', '標書編號、標題或客戶')"
        @keyup.enter="load()"
        @clear="load()"
      />
      <el-select
        clearable
        v-model="kind"
        :placeholder="t('类别', '類別', 'Category')"
        ><el-option v-for="x in ['P', 'M', 'MP']" :value="x" /></el-select
      ><el-select
        v-model="area"
        clearable
        :placeholder="t('区域', '區域', 'Region')"
        ><el-option
          v-for="x in [
            ...new Set(rows.map((r) => r.regionCode).filter(Boolean)),
          ]"
          :value="x!" /></el-select
      ><el-button
        @click="
          q = kind = area = status = '';
          load();
        "
        >{{ t("重置") }}</el-button
      >
      <el-button :loading="loading" @click="load()">{{
        t("查询", "查詢")
      }}</el-button>
      <el-button
        class="push"
        v-if="write"
        type="primary"
        :disabled="busy"
        @click="edit()"
        >{{ t("新建标书", "新建標書") }}</el-button
      >
      <CsvExport
        name="标书"
        :rows="filtered"
        columns="标书号=tenderNo 标题=title 客户=customerName 合同=contractNo 负责人=ownerName 截止=deadlineAt 金额=tenderAmount 状态=status"
      />
    </div>
    <el-table
      :data="filtered.slice((pageNo - 1) * 10, pageNo * 10)"
      @row-click="(row: Tender) => open(row.id)"
    >
      <el-table-column
        prop="tenderNo"
        :label="t('标书编号', '標書編號', 'Tender No.')"
        min-width="128"
      />
      <el-table-column
        prop="title"
        :label="t('标题', '標題')"
        min-width="100"
      /><el-table-column
        prop="customerName"
        :label="t('客户', '客戶')"
        min-width="105"
      />
      <el-table-column
        prop="tenderAmount"
        :label="t('标书金额', '標書金額', 'Amount')"
        min-width="91"
      /><el-table-column
        prop="receivedDate"
        :label="t('接标日', '接標日', 'Received')"
        width="105"
      />
      <el-table-column
        :label="t('截标时间', '截標時間', 'Deadline')"
        min-width="132"
        ><template #default="{ row }"
          >{{ row.deadlineAt.replace("T", " ").slice(0, 16) }}
          <div
            v-if="row.status === 'PENDING_BID'"
            :style="{
              color: hours(row.deadlineAt) <= 0 ? 'var(--el-color-danger)' : '',
            }"
          >
            {{
              hours(row.deadlineAt) <= 0
                ? t("已逾期", "已逾期", "Overdue")
                : hours(row.deadlineAt) + " h"
            }}
          </div></template
        ></el-table-column
      >
      <el-table-column :label="t('状态', '狀態')" min-width="98"
        ><template #default="{ row }"
          ><StatusTag tender :status="row.status">{{
            labels[row.status]
          }}</StatusTag></template
        ></el-table-column
      >
      <el-table-column
        prop="ownerName"
        :label="t('负责人', '負責人', 'Owner')"
      />
      <el-table-column
        :label="t('报价与 MR', '報價與 MR', 'Quote / MR')"
        min-width="100"
        ><template #default="{ row }"
          >{{ row.quoteNo }} {{ row.mrNo }}</template
        ></el-table-column
      >
      <el-table-column :label="t('操作')" width="116"
        ><template #default="{ row }"
          ><el-button
            v-if="write && row.status === 'PENDING_BID'"
            link
            type="primary"
            @click.stop="open(row.id, true)"
            >{{ t("回标", "回標", "Submit") }}</el-button
          ><el-button link @click.stop="open(row.id)">{{
            t("详情", "詳情", "Details")
          }}</el-button></template
        ></el-table-column
      > </el-table
    ><el-pagination
      v-model:current-page="pageNo"
      layout="total,prev,pager,next"
      :total="filtered.length"
      :page-size="10"
    />
    <p class="work-note">
      {{ t("指标按已加载的筛选结果统计", "指標按已載入的篩選結果統計") }}
    </p>
    <el-button v-if="more" :loading="loading" @click="load(true)">{{
      t("加载更多", "載入更多")
    }}</el-button>
  </section>
  <el-drawer
    v-model="panel"
    :title="active?.tenderNo"
    size="min(720px,100vw)"
    :before-close="
      (done: () => void) => {
        if (!busy) done();
      }
    "
  >
    <template v-if="active"
      ><el-tabs v-model="tab"
        ><el-tab-pane name="base" :label="t('基本信息', '基本資訊', 'Overview')"
          ><div class="doc-summary">
            <b>{{ active.customerName }}</b> · {{ active.contractNo || "—" }} ·
            {{ active.ownerName || t("未指定", "未指定") }} ·
            {{ active.createdAt?.replace("T", " ").slice(0, 16) }}
            <p>
              {{ active.tenderNo }} · HK$ {{ active.tenderAmount ?? "—" }} ·
              {{ active.submissionNote }}
            </p>
          </div>
          <h3>
            {{ active.title }}
            <StatusTag tender :status="active.status">{{
              labels[active.status]
            }}</StatusTag>
          </h3>
          <p>
            {{ active.customerName }} ·
            {{ active.contractNo || t("未绑合同", "未綁合同") }} ·
            {{
              active.isGovernment
                ? t("政府项目", "政府項目")
                : t("非政府项目", "非政府項目")
            }}
          </p>
          <p>
            {{ t("截标", "截標") }}
            {{ (active.deadlineAt || "").slice(0, 16).replace("T", " ") }}
            <template v-if="active.submittedAt">
              · {{ t("投标", "投標") }}
              {{
                (active.submittedAt || "").slice(0, 16).replace("T", " ")
              }}</template
            >
          </p>
          <p>
            {{
              [
                active.tenderCategory,
                active.regionCode,
                active.receivedDate,
                active.tenderSource,
                active.replyMethod,
              ]
                .filter(Boolean)
                .join(" · ")
            }}
          </p>
          <p>
            {{ t("回标金额", "回標金額", "Submitted bid") }} HK$
            {{ active.submittedAmount ?? "—" }} · {{ active.receiptNo }}
            {{ active.remark }}
          </p>
          <BusinessLinks
            :record="active"
            kind="files"
            :path="'tenders/' + active.id"
          />
          <p v-if="active.closeReason">{{ active.closeReason }}</p>
          <el-button
            v-if="
              write &&
              ['PENDING_BID', 'SUBMITTED', 'WON'].includes(active.status)
            "
            :disabled="busy"
            @click="edit(active)"
            >{{ t("编辑 / 补绑合同", "編輯 / 補綁合同") }}</el-button
          >
          <el-button
            v-if="write && active.status === 'PENDING_BID'"
            type="primary"
            :loading="busy"
            @click="bidForm(active)"
            >{{ t("提交投标", "提交投標") }}</el-button
          >
          <el-form
            v-if="write && ['PENDING_BID', 'SUBMITTED'].includes(active.status)"
            label-position="top"
          >
            <el-form-item :label="t('登记结果', '登記結果')"
              ><el-select v-model="outcome"
                ><el-option
                  v-for="code in results"
                  :key="code"
                  :value="code"
                  :label="labels[code]" /></el-select
            ></el-form-item>
            <el-form-item
              v-if="outcome === 'WON'"
              :label="t('中标类别', '中標類別')"
              required
              ><el-select v-model="category"
                ><el-option
                  v-for="c in ['P', 'M', 'MP']"
                  :key="c"
                  :value="c"
                  :label="c === 'MP' ? 'M+P' : c" /></el-select
            ></el-form-item>
            <el-input
              v-else-if="outcome"
              v-model="reason"
              maxlength="500"
              :placeholder="t('归档原因', '歸檔原因')"
            />
            <el-button
              v-if="outcome"
              type="primary"
              :disabled="outcome === 'WON' && !category"
              :loading="busy"
              @click="
                act('decide', {
                  status: outcome,
                  winCategory: outcome === 'WON' ? category : undefined,
                  closeReason: reason,
                })
              "
              >{{ t("确认结果", "確認結果") }}</el-button
            >
          </el-form> </el-tab-pane
        ><el-tab-pane
          name="quotes"
          :label="t('关联报价', '關聯報價', 'Quotes')"
        >
          <p v-for="quote in active.quotations" :key="quote.id">
            <EntityLink
              module="quotes"
              :id="quote.id"
              :number="quote.quoteNo"
            />
            <StatusTag :status="quote.status">{{
              tracks[quote.status]
            }}</StatusTag>
          </p>
          <template v-if="write && active.status === 'WON'">
            <el-button
              :loading="busy"
              :disabled="
                !active.contractId ||
                active.quotations.some((x) => x.status === 'WON')
              "
              @click="act('quote')"
              >{{ t("发起关联报价", "發起關聯報價") }}</el-button
            >
          </template></el-tab-pane
        ><el-tab-pane
          name="mr"
          :label="t('材料单 MR 与阶段', '材料單 MR 與階段', 'MR & stages')"
          ><template v-if="active.status === 'WON'">
            <h4>
              {{ t("中标类别", "中標類別") }} ·
              {{ active.winCategory === "MP" ? "M+P" : active.winCategory }}
            </h4>
            <EntityLink
              v-if="active.mrNo"
              module="warehouse"
              :id="active.mrId"
              :number="active.mrNo"
            /><el-alert
              v-if="active.mrNo && active.reused"
              type="success"
              :closable="false"
              :title="
                (active.reused ? t('已复用原 MR', '已復用原 MR') : 'MR') +
                ' ' +
                active.mrNo
              "
            />
            <p v-for="s in active.stages" :key="s.id">
              {{ s.name }}
              <StatusTag :status="s.status">{{ tracks[s.status] }}</StatusTag>
            </p>
            <template v-if="write">
              <el-input
                v-if="!active.mrNo"
                type="textarea"
                v-model="plan"
                :placeholder="
                  t(
                    '计划阶段，每行一个，默认为施工',
                    '計劃階段，每行一個，預設為施工',
                  )
                "
              />
              <template v-if="!active.mrNo"
                ><div class="material" v-for="(line, i) in materials" :key="i">
                  <el-input
                    v-model="line.itemName"
                    maxlength="200"
                    :placeholder="t('物料名称', '物料名稱')"
                  />
                  <el-input
                    v-model="line.model"
                    maxlength="120"
                    :placeholder="t('型号', '型號')"
                  /><el-input
                    v-model="line.skuCode"
                    maxlength="80"
                    placeholder="SKU"
                  />
                  <el-input-number
                    v-model="line.qty"
                    :min="0.001"
                    :precision="3"
                    :controls="false"
                  /><el-button @click="materials.splice(i, 1)">−</el-button>
                </div>
                <el-button
                  @click="
                    materials.push({
                      itemName: '',
                      model: '',
                      skuCode: '',
                      qty: 1,
                    })
                  "
                  >{{ t("添加物料", "新增物料") }}</el-button
                ></template
              >
              <p v-if="!active.contractId">
                {{
                  t(
                    "发起报价或建工单前请先补绑合同",
                    "發起報價或建工單前請先補綁合同",
                  )
                }}
              </p>
              <el-button
                v-if="!active.mrNo"
                type="primary"
                :loading="busy"
                :disabled="
                  !materials.length ||
                  materials.some((l) => !l.itemName.trim() || !(l.qty > 0))
                "
                @click="
                  act('mr', {
                    items: materials,
                    stages: names.length ? names : ['施工'],
                  })
                "
                >{{ t("直申材料单 MR", "直申材料單 MR") }}</el-button
              >
            </template>
          </template> </el-tab-pane
        ><el-tab-pane name="orders" :label="t('关联工单', '關聯工單', 'Orders')"
          ><BusinessLinks
            :record="active"
            kind="orders"
            :path="'tenders/' + active.id" /></el-tab-pane
        ><el-tab-pane
          name="history"
          :label="t('操作日志', '操作日誌', 'History')"
          ><BusinessLinks
            :record="active"
            kind="history"
            :path="'tenders/' + active.id" /></el-tab-pane></el-tabs></template
  ></el-drawer>
  <el-dialog
    v-model="bidding"
    :title="t('回标', '回標', 'Submit bid')"
    width="440px"
    ><el-form label-position="top"
      ><el-form-item :label="t('回标金额', '回標金額', 'Amount')"
        ><el-input-number
          v-model="bid.submittedAmount"
          :min="0"
          :precision="2" /></el-form-item
      ><el-form-item :label="t('回执号', '回執號', 'Receipt')"
        ><el-input v-model="bid.receiptNo" maxlength="80" /></el-form-item
      ><el-form-item :label="t('备注', '備註')"
        ><el-input v-model="bid.submissionNote" maxlength="500" /></el-form-item
      ><el-button type="primary" :loading="busy" @click="act('submit', bid)">{{
        t("确认", "確認")
      }}</el-button></el-form
    ></el-dialog
  >
  <el-dialog
    v-model="editing"
    append-to-body
    width="510px"
    :title="active ? t('编辑标书', '編輯標書') : t('新建标书', '新建標書')"
  >
    <el-form label-position="top" @submit.prevent="submit">
      <el-form-item required :label="t('客户', '客戶')"
        ><el-select
          v-model="customer"
          :disabled="!!active"
          filterable
          remote
          :remote-method="(s: string) => find(s)"
          @change="
            contract = undefined;
            find('', true);
          "
          ><el-option
            v-for="x in customers"
            :key="x.id"
            :value="x.id"
            :label="x.name + ' #' + x.id" /></el-select
      ></el-form-item>
      <el-form-item :label="t('合同（可后补）', '合同（可後補）')"
        ><el-select
          v-model="contract"
          :disabled="!customer || !!active?.contractId"
          clearable
          filterable
          remote
          :remote-method="(s: string) => find(s, true)"
          ><el-option
            v-for="x in contracts"
            :key="x.id"
            :value="x.id"
            :label="x.name" /></el-select
      ></el-form-item>
      <el-form-item :label="t('EC 负责人', 'EC 負責人')"
        ><el-select filterable clearable v-model="ownerUserId"
          ><el-option
            v-for="o in owners"
            :key="o.id"
            :value="o.id"
            :label="o.name" /></el-select
      ></el-form-item>
      <el-form-item :label="t('标书金额 HK$', '標書金額 HK$')"
        ><el-input-number
          v-model="tenderAmount"
          :min="0"
          :precision="2"
          :controls="false"
      /></el-form-item>
      <el-form-item :label="t('回标方式 / 备注', '回標方式 / 備註')"
        ><el-input v-model="submissionNote" maxlength="500"
      /></el-form-item>
      <el-form-item required :label="t('标题', '標題')"
        ><el-input v-model="title" maxlength="200"
      /></el-form-item>
      <el-form-item required :label="t('截标时间（香港）', '截標時間（香港）')"
        ><el-date-picker
          v-model="deadline"
          type="datetime"
          value-format="YYYY-MM-DDTHH:mm:ss"
          :default-time="new Date(2000, 0, 1, 17)"
      /></el-form-item>
      <el-form-item :label="t('类别', '類別', 'Category')"
        ><el-select
          clearable
          v-model="extra.tenderCategory"
          :placeholder="t('类别', '類別', 'Category')"
          ><el-option v-for="x in ['P', 'M', 'MP']" :value="x" /></el-select
      ></el-form-item>
      <el-form-item :label="t('接标日', '接標日', 'Received')"
        ><el-date-picker v-model="extra.receivedDate" value-format="YYYY-MM-DD"
      /></el-form-item>
      <el-form-item :label="t('区域', '區域', 'Region')"
        ><el-input v-model="extra.regionCode" maxlength="32" /></el-form-item
      ><el-form-item :label="t('来源', '來源')"
        ><el-input v-model="extra.tenderSource" maxlength="64" /></el-form-item
      ><el-form-item :label="t('回标方式', '回標方式', 'Reply method')"
        ><el-input v-model="extra.replyMethod" maxlength="64" /></el-form-item
      ><el-form-item :label="t('备注', '備註')"
        ><el-input v-model="extra.remark" maxlength="1000" /></el-form-item
      ><el-upload
        multiple
        :auto-upload="false"
        accept=".pdf,.png,.jpg,.jpeg"
        v-model:file-list="attachments"
        ><el-button>{{ t("附件") }}</el-button></el-upload
      >
      <el-checkbox v-model="government">{{
        t("政府项目", "政府項目")
      }}</el-checkbox>
    </el-form>
    <template #footer
      ><el-button :disabled="busy" @click="editing = false">{{
        t("取消")
      }}</el-button
      ><el-button
        type="primary"
        :loading="busy"
        :disabled="!customer || !title.trim() || !deadline"
        @click="submit"
        >{{ t("保存", "儲存") }}</el-button
      ></template
    >
  </el-dialog>
</template>
<style scoped>
.material {
  display: grid;
  grid-template-columns: 2fr 1fr 1fr 1fr auto;
  gap: 8px;
  margin: 12px 0;
}
.material :deep(.el-input-number) {
  width: 100%;
}
.tools {
  display: flex;
  gap: 12px;
  align-items: center;
  flex-wrap: wrap;
  margin-bottom: 18px;
}
.tools .el-input {
  max-width: 300px;
}
.tools .el-select {
  width: 160px;
}
.tools .el-button {
  margin: 0;
}
.el-form {
  margin-top: 18px;
}
.el-textarea,
.el-input {
  margin-bottom: 10px;
}
.tools .el-input,
.el-form-item .el-input {
  margin: 0;
}
h3,
p {
  overflow-wrap: anywhere;
}
</style>
