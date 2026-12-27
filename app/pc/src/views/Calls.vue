<script setup lang="ts">
import CsvExport from "../components/CsvExport.vue";
import EntityLink from "../components/EntityLink.vue";
import { route as currentRoute, syncDrawer } from "../navigation";
import Metrics from "../components/Metrics.vue";
import StatusTag from "../../../shared/StatusTag.vue";
import { ref, computed, onMounted, reactive } from "vue";
import {
  ElTabs,
  ElTabPane,
  ElPagination,
  ElMessageBox,
  ElUpload,
  ElImage,
  ElMessage,
  ElButton,
  ElTag,
  ElForm,
  ElFormItem,
  ElInput,
  ElSelect,
  ElOption,
  ElCheckbox,
  ElDrawer,
  ElTable,
  ElTableColumn,
  ElRadioGroup,
  ElRadio,
} from "element-plus";
import { t } from "../language";
import { directory, listCalls, register, routeCall } from "../api/calls";
import type { Supervisor, CallRow } from "../types";
import { useSearch } from "../../../shared/useSearch";
const props = defineProps<{ writable: boolean }>();
const actions = computed<Record<string, string>>(() => ({
  CREATE: t("建单", "建單"),
  UPDATE: t("编辑", "編輯"),
  ROUTE: t("分流"),
  CANCEL: t("取消"),
  ATTACH: t("附件"),
}));
const statuses = computed<Record<string, string>>(() => ({
  CANCELLED: t("已取消", "已取消", "Cancelled"),
  PENDING_ROUTE: t("待分流"),
  CLOSED_ON_SPOT: t("即场关闭", "即場關閉"),
  ROUTED_QUOTE: t("已转报价", "已轉報價"),
  ROUTED_DISPATCH: t("已转派工", "已轉派工"),
}));
const rows = ref<CallRow[]>([]),
  filters = reactive({
    status: /^[A-Z_]+$/.test(currentRoute().tab || "")
      ? currentRoute().tab!
      : "",
    priority: currentRoute().tab === "urgent" ? "URGENT" : "",
    q: "",
    callType: "",
    regionCode: "",
  }),
  busy = ref(false),
  loading = ref(false),
  more = ref(false);
const ordered = computed(() =>
  rows.value
    .filter((r) => match(r, metric.value))
    .sort(
      (a, b) =>
        Number(b.priority === "URGENT") - Number(a.priority === "URGENT"),
    ),
);
const dialog = ref(false),
  target = ref<CallRow>(),
  description = ref(""),
  urgent = ref(false),
  contract = ref<number>();
const route = ref("CLOSED_ON_SPOT"),
  result = ref(""),
  supervisor = ref<number>(),
  people = ref<Supervisor[]>([]);
const search = props.writable ? useSearch() : null;
const blank = () => ({
  addressSnap: "",
  contactSnap: "",
  phoneSnap: "",
  channel: "PHONE",
  callType: "REPAIR",
  callCode: "",
  jNumber: "",
});
const snapshot = ref(blank());

import { upload } from "../api/quotation";
import type { Attachment } from "../types/quotation";
import { watch } from "vue";
type Dict = { itemCode: string; nameCn: string; nameHk: string };
const dict = ref<Record<string, Dict[]>>({});
function options(group: string): Record<string, string> {
  return Object.fromEntries(
    (dict.value[group] || []).map((x) => [
      group === "REGION" && /^[1-8]區$/.test(x.nameHk) ? x.nameHk : x.itemCode,
      t(x.nameCn, x.nameHk, x.itemCode),
    ]),
  );
}
const channels = computed(() => options("CHANNEL")),
  kinds = computed(() => options("CALL_TYPE"));
const pageNo = ref(1),
  editing = ref(false),
  tab = ref("base"),
  contactIndex = ref<number>(),
  files = ref<Attachment[]>([]),
  added = ref<Attachment[]>([]),
  uploading = ref(0);

let generation = 0;
async function addFile(file: { raw?: File }) {
  if (!file.raw) return;
  const n = generation;
  uploading.value++;
  try {
    const a = await upload(file.raw);
    if (n === generation) added.value.push(a);
  } catch (e) {
    report(e);
  } finally {
    uploading.value--;
  }
}
function edit(row: CallRow) {
  editing.value = true;
  route.value = "";
  contract.value = row.contractId;
  description.value = row.description;
  urgent.value = row.priority === "URGENT";
  profile.value = profiles.value.find((c) => c.id === row.customerId);
  snapshot.value = {
    contactSnap: row.contactSnap || "",
    addressSnap: row.addressSnap || "",
    phoneSnap: row.phoneSnap || "",
    callCode: row.callCode || "",
    jNumber: row.jNumber || "",
    channel: row.channel,
    callType: row.callType,
  };
}
async function cancelCall(row: CallRow) {
  const answer = await ElMessageBox.prompt(
    t("取消原因", "取消原因", "Reason"),
    t("取消 CALL", "取消 CALL", "Cancel CALL"),
    { inputPattern: /\S/, inputErrorMessage: t("必填") },
  ).catch(() => null);
  if (!answer) return;
  busy.value = true;
  try {
    await api("calls/" + row.id + "/cancel", "POST", { reason: answer.value });
    dialog.value = false;
    await load();
  } catch (e) {
    report(e);
  } finally {
    busy.value = false;
  }
}
const profiles = ref<Customer[]>([]),
  profile = ref<Customer>();
const contacts = computed(() =>
  profile.value
    ? [
        { name: profile.value.contact, phone: profile.value.phone },
        ...(profile.value.contacts_json || []).filter((c) => !c.primary),
      ].filter((c) => c.name || c.phone)
    : [],
);
function choose(i: number) {
  snapshot.value.contactSnap = contacts.value[i].name || "";
  snapshot.value.phoneSnap = contacts.value[i].phone || "";
}
const warning = computed(() =>
  profile.value?.addresses_json?.find(
    (a) =>
      a.noPhoto &&
      snapshot.value.addressSnap.trim() &&
      [a.address, a.addressEn].includes(snapshot.value.addressSnap.trim()),
  ),
);
function autofill(id: number) {
  const c = contractRows.value.find((x) => x.id === id);
  profile.value = profiles.value.find((x) => x.id === c?.customer_id);
  contactIndex.value = undefined;
  Object.assign(snapshot.value, {
    jNumber: profile.value?.j_number || "",
    callCode: "",
    addressSnap: c?.address ?? "",
    contactSnap: c?.contact ?? "",
    phoneSnap: c?.phone ?? "",
  });
}
const contractRows = computed(() => search?.rows.value ?? []);
const region = (code: string) =>
  code === "HK"
    ? t("港岛区", "港島區")
    : code === "KLN"
      ? t("九龙区", "九龍區")
      : code;
let seq = 0,
  lookup = 0,
  key = "",
  last = "";
const attempted = ref(false);
const contractRequired = computed(() =>
  t(
    "请按合同编号＋客户名称选定合同，新客请先建档",
    "請按合同編號＋客戶名稱選定合同，新客請先建檔",
  ),
);
const descriptionRequired = computed(() =>
  t("请填写问题描述", "請填寫問題描述"),
);
function report(e: unknown) {
  const messages: Record<string, string> = {
    CONTRACT_REQUIRED: contractRequired.value,
    RESULT_REQUIRED: t("请填写处理结果", "請填寫處理結果"),
    CALL_CLOSED: t("该单已分流，请刷新列表", "該單已分流，請重新整理列表"),
    SUPERVISOR_REQUIRED: t("请选择有效主管", "請選擇有效主管"),
    ACCESS_DENIED: t("没有操作权限", "沒有操作權限"),
    IDEMPOTENCY_CONFLICT: t(
      "提交内容已变更，请重新打开",
      "提交內容已變更，請重新開啟",
    ),
  };
  ElMessage.error(
    messages[(e as { code?: string })?.code ?? ""] ??
      t("操作失败，请重试", "操作失敗，請重試"),
  );
}
async function load(append = false) {
  if (!append) {
    metric.value = "";
    pageNo.value = 1;
  }
  const n = ++seq;
  loading.value = true;
  if (!append) {
    rows.value = [];
    more.value = false;
  }
  try {
    const page = await listCalls({
      ...filters,
      ...(append ? { before: String(rows.value.at(-1)?.id) } : {}),
    });
    if (n === seq) {
      rows.value.push(...page);
      more.value = page.length === 50;
    }
  } catch (e) {
    if (n === seq) report(e);
  } finally {
    if (n === seq) loading.value = false;
  }
}
import { api, type Customer } from "../../../shared/api";
onMounted(async () => {
  load();
  api<Record<string, Dict[]>>("dicts/active")
    .then((x) => (dict.value = x))
    .catch(report);
  if (props.writable)
    await api<Customer[]>("customers")
      .then((x) => {
        profiles.value = x;
        const c = contractRows.value.find((x) => x.id === contract.value);
        profile.value = x.find(
          (p) => p.id === (target.value?.customerId ?? c?.customer_id),
        );
        if (!target.value && !snapshot.value.jNumber)
          snapshot.value.jNumber = profile.value?.j_number || "";
      })
      .catch(report);
  const tab = currentRoute().tab || "";
  if (
    props.writable &&
    (tab === "new" || tab.startsWith("new:") || tab.startsWith("quote:"))
  ) {
    open();
    if (tab.includes(":") && search) {
      const no = tab.slice(tab.indexOf(":") + 1);
      if (tab.startsWith("quote:")) route.value = "QUOTE_POOL";
      search.q.value = no;
      await search.search();
      const selected = search.rows.value.find((c) => c.contract_no === no);
      if (
        selected &&
        dialog.value &&
        !target.value &&
        !contract.value &&
        !snapshot.value.contactSnap &&
        !snapshot.value.phoneSnap &&
        !snapshot.value.addressSnap
      ) {
        contract.value = selected.id;
        autofill(selected.id);
      }
    }
  }
  if (currentRoute().id)
    try {
      open(await api<CallRow>("calls/" + currentRoute().id));
    } catch (e) {
      report(e);
    }
});
syncDrawer("calls", dialog, () => target.value?.id);
async function findPeople(q: string) {
  const n = ++lookup;
  try {
    const list = await directory(q);
    if (n === lookup) people.value = list;
  } catch (e) {
    report(e);
  }
}
function findContracts(q: string) {
  if (search) {
    search.q.value = q;
    search.search();
  }
}
function open(row?: CallRow) {
  attempted.value = false;
  target.value = row;
  profile.value = undefined;
  const n = ++generation;
  tab.value = "base";
  editing.value = false;
  files.value = [];
  added.value = [];
  contactIndex.value = undefined;
  if (row)
    api<Attachment[]>("calls/" + row.id + "/attachments")
      .then((x) => {
        if (n === generation) files.value = x;
      })
      .catch(report);
  if (row && !row.history)
    api<CallRow>("calls/" + row.id)
      .then((full) => {
        if (target.value?.id === row.id) target.value = full;
      })
      .catch(report);
  contract.value = supervisor.value = undefined;
  description.value = result.value = "";
  urgent.value = false;
  route.value = row ? "CLOSED_ON_SPOT" : "";
  snapshot.value = blank();
  last = "";
  dialog.value = true;
  if (row && props.writable && row.status === "PENDING_ROUTE") findPeople("");
  else if (!row) {
    findContracts("");
    findPeople("");
  }
}
async function submit() {
  if (
    busy.value ||
    uploading.value ||
    !props.writable ||
    (target.value && target.value.status !== "PENDING_ROUTE")
  )
    return;
  const row = target.value;
  if (!row || editing.value) {
    attempted.value = true;
    if (!contract.value) return ElMessage.warning(contractRequired.value);
    if (!description.value.trim())
      return ElMessage.warning(descriptionRequired.value);
  }
  if (route.value === "CLOSED_ON_SPOT" && !result.value.trim())
    return report({ code: "RESULT_REQUIRED" });
  if (route.value === "DISPATCH" && !supervisor.value)
    return report({ code: "SUPERVISOR_REQUIRED" });
  const signature = JSON.stringify([
    snapshot.value,
    added.value,
    contract.value,
    description.value,
    urgent.value,
    route.value,
    result.value,
    supervisor.value,
  ]);
  if (last !== signature) {
    key = crypto.randomUUID();
    last = signature;
  }
  busy.value = true;
  try {
    if (row && editing.value)
      await api("calls/" + row.id, "PUT", {
        ...snapshot.value,
        description: description.value,
        priority: urgent.value ? "URGENT" : "NORMAL",
        fileIds: added.value.map((a) => a.id),
      });
    else if (row)
      await routeCall(
        row.id,
        {
          routeType: route.value,
          closeResult:
            route.value === "CLOSED_ON_SPOT" ? result.value : undefined,
          supervisorId:
            route.value === "DISPATCH" ? supervisor.value : undefined,
        },
        key,
      );
    else
      await register(
        {
          contractId: contract.value!,
          ...snapshot.value,
          fileIds: added.value.map((a) => a.id),
          route: route.value
            ? {
                routeType: route.value,
                closeResult:
                  route.value === "CLOSED_ON_SPOT" ? result.value : undefined,
                supervisorId:
                  route.value === "DISPATCH" ? supervisor.value : undefined,
              }
            : undefined,
          description: description.value,
          priority: urgent.value ? "URGENT" : "NORMAL",
        },
        key,
      );
    dialog.value = false;
    ElMessage.success(t("已保存", "已儲存"));
    await load();
  } catch (e) {
    report(e);
  } finally {
    busy.value = false;
  }
}
const metric = ref("");
watch(metric, () => (pageNo.value = 1));
function match(r: CallRow, code: string) {
  return (
    !code ||
    (code === "urgent"
      ? r.priority === "URGENT"
      : code === "pending"
        ? r.status === "PENDING_ROUTE"
        : r.status !== "PENDING_ROUTE")
  );
}
const cards = computed(() =>
  ["", "pending", "urgent", "done"].map((code, i) => ({
    code,
    count: rows.value.filter((r) => match(r, code)).length,
    title: [
      t("全部 CALL", "全部 CALL"),
      t("待分流"),
      t("紧急优先", "緊急優先"),
      t("已转单与关闭", "已轉單與關閉"),
    ][i],
  })),
);
</script>
<template>
  <Metrics v-model="metric" :items="cards" />
  <section class="work-list">
    <el-form class="work-tools" @submit.prevent="load()">
      <el-input
        v-model="filters.q"
        clearable
        :placeholder="t('单号 / 客户 / 描述', '單號 / 客戶 / 描述')"
        @input="load()" />
      <el-select
        v-model="filters.status"
        clearable
        :placeholder="t('全部状态', '全部狀態')"
        @change="load()"
        ><el-option
          v-for="(label, value) in statuses"
          :key="value"
          :value="value"
          :label="label"
      /></el-select>
      <el-select
        v-model="filters.priority"
        clearable
        :placeholder="t('全部优先级', '全部優先級')"
        @change="load()"
        ><el-option value="NORMAL" :label="t('普通')" /><el-option
          value="URGENT"
          :label="t('紧急', '緊急')"
      /></el-select>
      <el-select
        v-model="filters.callType"
        clearable
        :placeholder="t('类型', '類型', 'Type')"
        @change="load()"
        ><el-option v-for="(label, key) in kinds" :label="label" :value="key"
      /></el-select>
      <el-select
        v-model="filters.regionCode"
        clearable
        :placeholder="t('区域', '區域', 'Region')"
        @change="load()"
        ><el-option
          v-for="(label, key) in options('REGION')"
          :label="label"
          :value="key"
      /></el-select>
      <el-button
        @click="
          Object.assign(filters, {
            q: '',
            priority: '',
            status: '',
            callType: '',
            regionCode: '',
          });
          load();
        "
        >{{ t("重置", "重置", "Reset") }}</el-button
      >
      <el-button v-if="writable" class="push" type="primary" @click="open()">{{
        t("新建 CALL")
      }}</el-button>
      <CsvExport
        name="CALL"
        :rows="ordered"
        columns="单号=callNo 合同=contractNo 建立时间=createdAt 主管=supervisorName 区域=regionCode 类型=callType 客户=customerNameSnap 联系人=contactSnap 电话=phoneSnap 地址=addressSnap 问题描述=description 优先级=priority 状态=status 结果=closeResult"
    /></el-form>
    <el-table
      :data="ordered.slice((pageNo - 1) * 10, pageNo * 10)"
      @row-click="open"
      row-key="id"
    >
      <el-table-column
        :label="t('CALL编号', 'CALL編號', 'CALL No.')"
        min-width="176"
        ><template #default="{ row }"
          >{{ row.callNo }}
          <el-tag v-if="row.priority === 'URGENT'" type="danger">{{
            t("紧急", "緊急")
          }}</el-tag></template
        ></el-table-column
      >
      <el-table-column :label="t('建立时间', '建立時間', 'Created')" width="143"
        ><template #default="{ row }">{{
          row.createdAt?.replace("T", " ").slice(0, 16)
        }}</template></el-table-column
      >
      <el-table-column
        :label="t('客户与合约号', '客戶與合約號', 'Customer / contract')"
        min-width="165"
        ><template #default="{ row }"
          ><b>{{ row.customerNameSnap }}</b>
          <div class="number">{{ row.contractNo }}</div></template
        ></el-table-column
      >
      <el-table-column :label="t('类型', '類型', 'Type')" min-width="93"
        ><template #default="{ row }">{{
          kinds[row.callType] || row.callType
        }}</template></el-table-column
      >
      <el-table-column :label="t('区域', '區域', 'Region')" width="86"
        ><template #default="{ row }">{{
          row.regionCode || row.customerRegion || "—"
        }}</template></el-table-column
      >
      <el-table-column :label="t('状态', '狀態')" min-width="121"
        ><template #default="{ row }"
          ><StatusTag :status="row.status">{{
            statuses[row.status]
          }}</StatusTag></template
        ></el-table-column
      >
      <el-table-column
        :label="t('指派主管', '指派主管', 'Supervisor')"
        prop="supervisorName"
        min-width="110"
      />
      <el-table-column :label="t('操作')" width="90"
        ><template #default
          ><el-button link type="primary">{{
            t("详情", "詳情", "Details")
          }}</el-button></template
        ></el-table-column
      ></el-table
    >
    <el-pagination
      v-model:current-page="pageNo"
      :page-size="10"
      :total="ordered.length"
      layout="total,prev,pager,next"
    />
    <p class="work-note">
      {{ t("指标按已加载的筛选结果统计", "指標按已載入的篩選結果統計") }}
    </p>
    <el-button v-if="more" :loading="loading" @click="load(true)">{{
      t("加载更多", "載入更多")
    }}</el-button>
  </section>
  <el-drawer
    v-model="dialog"
    size="min(720px,100vw)"
    :title="target ? target.callNo : t('新建 CALL')"
    :close-on-click-modal="false"
    :show-close="!busy"
    :close-on-press-escape="!busy"
  >
    <el-form label-position="top" :disabled="busy" @submit.prevent="submit">
      <template v-if="!target || editing"
        ><b v-if="target"
          >{{ target.customerNameSnap }} · {{ target.contractNo }}</b
        >
        <el-form-item
          v-if="!target"
          :label="t('合同')"
          required
          :error="attempted && !contract ? contractRequired : ''"
        >
          <el-select
            v-model="contract"
            @change="autofill"
            filterable
            remote
            clearable
            :remote-method="findContracts"
            :loading="search?.loading.value"
            :placeholder="
              t(
                '合同号 / 客户名 / 政府号 / 历史纸单号',
                '合同號 / 客戶名 / 政府號 / 歷史紙單號',
              )
            "
          >
            <el-option
              v-for="c in contractRows"
              :key="c.id"
              :value="c.id"
              :label="c.contract_no + ' · ' + c.name"
            />
            <template #footer v-if="search?.more.value"
              ><el-button link @click="search.search(true)">{{
                t("加载更多", "載入更多")
              }}</el-button></template
            >
          </el-select>
          <span v-if="search?.error.value" role="alert">{{
            t("查询失败，请重试", "查詢失敗，請重試")
          }}</span>
        </el-form-item>
        <el-form-item
          required
          :error="attempted && !description.trim() ? descriptionRequired : ''"
          :label="t('问题描述', '問題描述')"
          ><el-input
            type="textarea"
            :rows="4"
            maxlength="16000"
            v-model="description"
        /></el-form-item>
        <p v-if="profile || target">
          {{
            (profile?.customer_type || target?.customerType) === "GOVERNMENT"
              ? t("政府")
              : t("私人")
          }}
          · {{ profile?.region || target?.customerRegion }}
        </p>
        <div class="pair">
          <el-form-item
            v-if="contacts.length"
            :label="t('选择联系人', '選擇聯絡人', 'Choose contact')"
            ><el-select v-model="contactIndex" @change="choose"
              ><el-option
                v-for="(c, i) in contacts"
                :value="i"
                :label="[c.name, c.phone].join(' ')" /></el-select
          ></el-form-item>
          <el-form-item
            v-if="profile?.addresses_json?.length"
            :label="t('选择地址', '選擇地址', 'Choose address')"
            ><el-select v-model="snapshot.addressSnap"
              ><el-option
                v-for="a in profile.addresses_json"
                :value="a.address" /></el-select
          ></el-form-item>
          <el-form-item :label="t('联系人', '聯絡人')"
            ><el-input v-model="snapshot.contactSnap" maxlength="100"
          /></el-form-item>
          <el-form-item :label="t('电话', '電話')"
            ><el-input v-model="snapshot.phoneSnap" maxlength="40"
          /></el-form-item>
          <el-form-item style="grid-column: 1/-1" :label="t('地址')"
            ><el-input maxlength="500" v-model="snapshot.addressSnap" /><el-tag
              type="danger"
              v-if="warning"
              >{{ t("不可拍照") }} · {{ warning.reason }}</el-tag
            ></el-form-item
          >
          <el-form-item :label="t('来源', '來源', 'Channel')"
            ><el-select v-model="snapshot.channel"
              ><el-option
                v-for="(label, key) in channels"
                :value="key"
                :label="label" /></el-select
          ></el-form-item>
          <el-form-item :label="t('类型', '類型', 'Type')"
            ><el-select
              v-model="snapshot.callType"
              @change="urgent = snapshot.callType === 'CM'"
              ><el-option
                v-for="(label, key) in kinds"
                :value="key"
                :label="label" /></el-select
          ></el-form-item>
          <template
            v-if="
              (profile?.customer_type || target?.customerType) === 'GOVERNMENT'
            "
          >
            <el-form-item :label="t('Call 代码', 'Call 代碼', 'Call code')"
              ><el-input
                maxlength="64"
                v-model="snapshot.callCode" /></el-form-item
            ><el-form-item label="J Number"
              ><el-input
                maxlength="80"
                v-model="snapshot.jNumber" /></el-form-item
          ></template>
        </div>
        <el-form-item :label="t('附件')"
          ><el-upload
            multiple
            :show-file-list="false"
            :auto-upload="false"
            accept=".png,.jpg,.jpeg,.pdf"
            :on-change="addFile"
            ><el-button :loading="!!uploading">{{
              t("上传附件", "上傳附件", "Upload files")
            }}</el-button></el-upload
          >
          <el-tag
            v-for="(a, i) in added"
            :key="a.id"
            closable
            @close="added.splice(i, 1)"
            >{{ a.originalName }}</el-tag
          ></el-form-item
        >
        <el-checkbox
          style="display: flex; margin-bottom: 12px"
          v-model="urgent"
          :disabled="snapshot.callType === 'CM'"
          >{{ t("紧急", "緊急") }}</el-checkbox
        >
      </template>
      <template v-else>
        <el-tabs v-model="tab"
          ><el-tab-pane
            name="base"
            :label="t('基础资料', '基礎資料', 'Details')"
            ><div class="doc-summary">
              <b>{{ target.customerNameSnap }}</b> · {{ target.contractNo }} ·
              {{ channels[target.channel] }} · {{ kinds[target.callType] }}
              <p>
                {{ target.createdAt?.replace("T", " ").slice(0, 16) }} ·
                {{ target.history?.[0]?.actor }}
              </p>
            </div>
            <p>{{ target.contactSnap }} · {{ target.phoneSnap }}</p>
            <p>{{ target.addressSnap }}</p>
            <p>{{ target.description }}</p>
            <StatusTag :status="target.status">{{
              statuses[target.status]
            }}</StatusTag>
            <p>{{ target.closeResult || region(target.regionCode || "") }}</p>
            <p>
              {{
                target.customerType === "GOVERNMENT"
                  ? t("政府", "政府", "Government")
                  : t("私人", "私人", "Private")
              }}
              · {{ target.customerRegion || "—" }} ·
              {{
                target.priority === "URGENT"
                  ? t("紧急", "緊急", "Urgent")
                  : t("普通", "普通", "Normal")
              }}
              · {{ target.supervisorName || "—" }}
            </p>
            <el-tag type="danger" v-if="target.noPhoto">{{
              t("不可拍照")
            }}</el-tag>
            <p v-if="target.callCode || target.jNumber">
              <span v-if="target.callCode">Call · {{ target.callCode }}</span>
              <span v-if="target.jNumber">J Number · {{ target.jNumber }}</span>
            </p>
            <h4>{{ t("附件") }}</h4>
            <div v-for="a in files" :key="a.id">
              <el-image
                v-if="/[.](png|jpe?g)$/i.test(a.originalName)"
                style="width: 80px; height: 60px"
                fit="cover"
                :src="'/api/v1/files/' + a.id"
                :preview-src-list="['/api/v1/files/' + a.id]"
                preview-teleported
              /><a :href="'/api/v1/files/' + a.id" download>{{
                a.originalName
              }}</a>
            </div> </el-tab-pane
          ><el-tab-pane
            name="history"
            :label="t('处理记录', '處理記錄', 'History')"
            ><div class="doc-summary">
              {{ statuses[target.status] }} ·
              {{
                target.closeResult || target.supervisorName || target.quoteNo
              }}
            </div>
            <ol class="history">
              <li v-for="(e, i) in target.history" :key="i">
                {{ e.createdAt.replace("T", " ").slice(0, 16) }} ·
                {{ e.actor }} ·
                {{ actions[e.action] || e.action }}
                <p>
                  {{
                    e.note === "QUOTE_POOL"
                      ? t("转报价公共池", "轉報價公共池")
                      : e.note === "DISPATCH"
                        ? t("指派主管上门", "指派主管上門")
                        : e.note
                  }}
                </p>
              </li>
            </ol></el-tab-pane
          ><el-tab-pane
            name="related"
            :label="
              t('关联报价与工单', '關聯報價與工單', 'Quotes & work orders')
            "
          >
            <EntityLink
              v-if="target.quoteId"
              module="quotes"
              :id="target.quoteId"
            /><EntityLink
              v-if="target.orderId"
              module="dispatch"
              :id="target.orderId"
            />
            <p>
              {{ target.quoteNo || target.orderNo || "—" }} ·
              {{ target.quoteStatus || target.orderStatus }}
              {{ target.technicianName }}
            </p></el-tab-pane
          ></el-tabs
        > </template
      ><template
        v-if="
          !editing && writable && (!target || target.status === 'PENDING_ROUTE')
        "
      >
        <el-radio-group v-model="route"
          ><el-radio v-if="!target" value="">{{
            t("仅登记待分流", "僅登記待分流")
          }}</el-radio
          ><el-radio value="CLOSED_ON_SPOT">{{
            statuses.CLOSED_ON_SPOT
          }}</el-radio
          ><el-radio value="QUOTE_POOL">{{
            t("转报价公共池", "轉報價公共池")
          }}</el-radio
          ><el-radio value="DISPATCH">{{
            t("转派工", "轉派工")
          }}</el-radio></el-radio-group
        >
        <el-form-item
          v-if="route === 'CLOSED_ON_SPOT'"
          required
          :label="t('处理结果', '處理結果')"
          ><el-input type="textarea" v-model="result" maxlength="16000"
        /></el-form-item>
        <el-form-item
          v-if="route === 'DISPATCH'"
          required
          :label="t('跨区选择主管', '跨區選擇主管')"
          ><el-select
            v-model="supervisor"
            filterable
            remote
            :remote-method="findPeople"
            :placeholder="t('搜索主管姓名或区域代码', '搜尋主管姓名或區域代碼')"
            ><el-option
              v-for="p in people"
              :key="p.id"
              :value="p.id"
              :label="
                p.displayName + '（' + region(p.regionCode) + '）'
              " /></el-select
        ></el-form-item> </template
    ></el-form>
    <template #footer
      ><template
        v-if="
          target && writable && !editing && target.status === 'PENDING_ROUTE'
        "
        ><el-button :disabled="busy" @click="edit(target)">{{
          t("编辑 CALL", "編輯 CALL", "Edit CALL")
        }}</el-button
        ><el-button
          type="danger"
          plain
          :disabled="busy"
          @click="cancelCall(target)"
          >{{ t("取消 CALL", "取消 CALL", "Cancel CALL") }}</el-button
        ></template
      ><el-button :disabled="busy" @click="dialog = false">{{
        t("取消")
      }}</el-button
      ><el-button
        v-if="!target || (writable && target.status === 'PENDING_ROUTE')"
        type="primary"
        :loading="busy || !!uploading"
        @click="submit"
        >{{ t("确认", "確認") }}</el-button
      ></template
    >
  </el-drawer>
</template>
<style scoped>
.pair {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  margin: 12px 0;
}
.history {
  border-left: 2px solid var(--ec-brand);
  padding-left: 24px;
  overflow-wrap: anywhere;
}
.history li {
  color: var(--ec-muted);
}
.history p {
  color: var(--ec-ink);
}
.number {
  font-size: 12px;
  color: var(--ec-muted);
  overflow-wrap: anywhere;
}
.search {
  margin-bottom: 16px;
}
.el-radio-group {
  margin: 12px 0;
}
</style>
