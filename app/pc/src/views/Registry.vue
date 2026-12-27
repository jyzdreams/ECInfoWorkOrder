<script setup lang="ts">
import CsvExport from "../components/CsvExport.vue";
import { route, openEntity, syncDrawer, type Related } from "../navigation";
import { ElSelect, ElOption, ElCheckbox } from "element-plus";
import Metrics from "../components/Metrics.vue";
import { ref, computed, onMounted } from "vue";
import {
  ElButton,
  ElForm,
  ElFormItem,
  ElInput,
  ElDialog,
  ElTable,
  ElTableColumn,
  ElDrawer,
  ElMessage,
} from "element-plus";
import { api, type Contract } from "../../../shared/api";
import { listCustomers, saveCustomer, addContract, removeRecord } from "../api";
import type { Customer, DeleteTarget } from "../types";
import { t } from "../language";
defineProps<{ write: boolean }>();
const related = ref<Related[]>([]);
const customers = ref<Customer[]>([]);
const blank = () => ({
  contacts_json: [] as NonNullable<Customer["contacts_json"]>,
  addresses_json: [] as NonNullable<Customer["addresses_json"]>,
  name_en: "",
  customer_type: "PRIVATE",
  region: undefined as string | undefined,
  grade: "B",
  enabled: true,
  accounting_contact: "",
  j_number: "",
  id: 0,
  name: "",
  contact: "",
  phone: "",
  address: "",
});
const emptyContract = () => ({ contract_no: "", eca_code: "", legacy_no: "" });
const customer = ref(blank()),
  contract = ref(emptyContract());
const contracts = ref<Contract[]>([]),
  panel = ref(false),
  metric = ref("contracts"),
  loading = ref(false);
const fields = ["name", "contract_no", "eca_code", "legacy_no"] as const;
const query = ref(route().tab?.slice(7) || ""),
  kind = ref(""),
  zone = ref("");
function fits(c?: Customer) {
  return (
    (!kind.value || c?.customer_type === kind.value) &&
    (!zone.value || c?.region === zone.value)
  );
}
const labels = computed(() => [
  t("客户名称", "客戶名稱"),
  t("合同号", "合同號"),
  t("政府号", "政府號"),
  t("历史纸单号", "歷史紙單號"),
]);
const matches = computed(() =>
  contracts.value.filter(
    (c) =>
      fits(customers.value.find((x) => x.id === c.customer_id)) &&
      fields.some((k) =>
        (c[k] || "").toLowerCase().includes(query.value.trim().toLowerCase()),
      ),
  ),
);
const people = computed(() => {
  const ids = new Set(matches.value.map((c) => c.customer_id));
  return customers.value
    .filter(fits)
    .filter(
      (c) =>
        c.name.toLowerCase().includes(query.value.trim().toLowerCase()) ||
        ids.has(c.id),
    );
});
const own = computed(() =>
  contracts.value.filter((c) => c.customer_id === customer.value.id),
);
const sets = computed<Record<string, Contract[]>>(() => ({
  contracts: matches.value,
  gov: matches.value.filter((c) => c.eca_code),
  legacy: matches.value.filter((c) => c.legacy_no),
}));
const cards = computed(() => [
  { title: t("客户", "客戶"), code: "people", count: people.value.length },
  ...Object.entries(sets.value).map(([code, list], i) => ({
    code,
    count: list.length,
    title: [
      t("合同"),
      t("含政府号", "含政府號"),
      t("含历史纸单号", "含歷史紙單號"),
    ][i],
  })),
]);
function inspect(id?: number) {
  choose(id);
  related.value = [];
  if (id)
    api<Related[]>("customers/" + id + "/related")
      .then((list) => {
        if (customer.value.id === id) related.value = list;
      })
      .catch(() => ElMessage.error(t("无法读取关联单据", "無法讀取關聯單據")));
  panel.value = true;
}
async function loadContracts() {
  const all: Contract[] = [];
  let page: Contract[];
  do {
    page = await api<Contract[]>(
      "contracts/search?q=" + (all.length ? "&before=" + all.at(-1)?.id : ""),
    );
    if (page.length && all.length && page[0].id >= all.at(-1)!.id) break;
    all.push(...page);
  } while (page.length === 50);
  contracts.value = all;
}
const busy = ref(false),
  pending = ref<DeleteTarget>();
async function refresh() {
  customers.value = await listCustomers();
}
async function reload() {
  loading.value = true;
  try {
    await Promise.all([refresh(), loadContracts()]);
  } catch {
    ElMessage.error(t("无法读取客户或合同", "無法讀取客戶或合同"));
  } finally {
    loading.value = false;
  }
}
onMounted(async () => {
  await reload();
  if (route().id) inspect(route().id);
});
syncDrawer("registry", panel, () => customer.value.id);
function choose(id?: number) {
  if (!id) related.value = [];
  customer.value = JSON.parse(
    JSON.stringify({ ...blank(), ...customers.value.find((c) => c.id === id) }),
  );
  contract.value = emptyContract();
}
async function save(action: () => Promise<void>) {
  if (busy.value) return;
  busy.value = true;
  try {
    await action();
    ElMessage.success(t("已保存", "已儲存"));
    await loadContracts();
  } catch (e) {
    ElMessage.error(
      e instanceof Error && e.message === "409"
        ? t("已有关联业务，不能删除", "已有關聯業務，不能刪除")
        : t("操作失败，请核对资料", "操作失敗，請核對資料"),
    );
  } finally {
    busy.value = false;
  }
}
function submitCustomer() {
  return save(async () => {
    const id = await saveCustomer(customer.value);
    customer.value.id = id;
    await refresh();
  });
}
function submitContract() {
  return save(async () => {
    await addContract(customer.value.id, contract.value);
    contract.value = emptyContract();
  });
}
function remove() {
  const target = pending.value;
  if (!target) return;
  return save(async () => {
    await removeRecord(target);
    pending.value = undefined;
    if (target.table === "customers") {
      panel.value = false;
      choose();
      await refresh();
    }
  });
}
</script>
<template>
  <Metrics :items="cards" v-model="metric" />
  <section class="work-list">
    <el-form class="work-tools" @submit.prevent="reload">
      <el-input
        style="width: min(440px, 100%)"
        clearable
        v-model="query"
        :placeholder="labels.join(' / ')" />
      <el-select
        style="width: 120px"
        clearable
        v-model="kind"
        :placeholder="t('客户类型', '客戶類型')"
        ><el-option :label="t('政府')" value="GOVERNMENT" /><el-option
          :label="t('私人')"
          value="PRIVATE" /></el-select
      ><el-select
        style="width: 110px"
        clearable
        v-model="zone"
        :placeholder="t('区域', '區域')"
        ><el-option
          v-for="(n, k) in { HK: '港岛', KLN: '九龙', NT: '新界' }"
          :label="n"
          :value="k" /></el-select
      ><el-button @click="query = kind = zone = ''">{{ t("重置") }}</el-button
      ><el-button native-type="submit" :loading="loading">{{
        t("查询", "查詢")
      }}</el-button>
      <el-button
        class="push"
        type="primary"
        :disabled="loading"
        v-if="write"
        @click="inspect()"
        >{{ t("新建客户", "新建客戶") }}</el-button
      >
      <CsvExport
        name="客户"
        :rows="people"
        columns="客户名称=name 英文名=name_en 联系人=contact 电话=phone 地址=address 类型=customer_type 区域=region 等级=grade 启用=enabled"
        v-if="metric === 'people'" /><CsvExport
        name="合同"
        :rows="sets[metric]"
        columns="客户名称=name 联系人=contact 电话=phone 地址=address 合同号=contract_no 政府号=eca_code 历史纸单号=legacy_no"
        v-else
    /></el-form>
    <el-table
      :data="metric === 'people' ? people : sets[metric]"
      @row-click="
        (row: Customer) => inspect((row as Contract).customer_id ?? row.id)
      "
    >
      <el-table-column prop="name" :label="labels[0]" min-width="170" />
      <template v-if="metric !== 'people'"
        ><el-table-column
          prop="contract_no"
          :label="labels[1]" /><el-table-column
          prop="eca_code"
          :label="labels[2]" /><el-table-column
          prop="legacy_no"
          :label="labels[3]"
      /></template>
      <el-table-column
        prop="contact"
        :label="t('联系人', '聯絡人')"
      /><el-table-column
        prop="phone"
        :label="t('电话', '電話')"
      /><el-table-column
        v-if="metric === 'people'"
        prop="address"
        :label="t('地址', '地址')"
      />
      <el-table-column width="128" align="right" :label="t('操作')"
        ><template #default
          ><el-button link type="primary"
            >{{ t("查看详情", "查看詳情") }} →</el-button
          ></template
        ></el-table-column
      >
    </el-table>
  </section>
  <el-drawer
    v-model="panel"
    size="min(740px,100vw)"
    :title="customer.id ? customer.name : t('新建客户', '新建客戶')"
    :close-on-click-modal="false"
  >
    <section>
      <el-form
        class="pair"
        label-position="top"
        :disabled="busy || !write"
        @submit.prevent="write && submitCustomer()"
      >
        <el-form-item required :label="t('客户名称', '客戶名稱')"
          ><el-input required maxlength="160" v-model.trim="customer.name"
        /></el-form-item>
        <el-form-item :label="t('联系人', '聯絡人')"
          ><el-input maxlength="100" v-model="customer.contact"
        /></el-form-item>
        <el-form-item :label="t('电话', '電話')"
          ><el-input type="tel" maxlength="40" v-model="customer.phone"
        /></el-form-item>
        <el-form-item :label="t('默认地址', '預設地址')"
          ><el-input maxlength="500" v-model="customer.address"
        /></el-form-item>
        <el-form-item :label="t('英文名')"
          ><el-input v-model="customer.name_en"
        /></el-form-item>
        <el-form-item :label="t('客户类型', '客戶類型')"
          ><el-select v-model="customer.customer_type"
            ><el-option :label="t('政府')" value="GOVERNMENT" /><el-option
              :label="t('私人')"
              value="PRIVATE" /></el-select
        ></el-form-item>
        <el-form-item :label="t('区域', '區域')"
          ><el-select v-model="customer.region"
            ><el-option
              v-for="(n, k) in { HK: '港岛', KLN: '九龙', NT: '新界' }"
              :label="n"
              :value="k" /></el-select
        ></el-form-item>
        <el-form-item :label="t('等级', '等級')"
          ><el-select v-model="customer.grade"
            ><el-option v-for="k in ['A', 'B', 'C']" :value="k" /></el-select
        ></el-form-item>
        <el-form-item :label="t('会计部联络人', '會計部聯絡人')"
          ><el-input v-model="customer.accounting_contact" /></el-form-item
        ><el-form-item label="J Number"
          ><el-input v-model="customer.j_number"
        /></el-form-item>
        <el-checkbox v-model="customer.enabled">{{
          t("启用", "啟用")
        }}</el-checkbox>
        <div style="grid-column: 1/-1">
          <el-button
            @click="
              customer.contacts_json.push({
                name: '',
                position: '',
                phone: '',
                primary: !customer.contacts_json.length,
              })
            "
            >{{ t("新增联系人", "新增聯系人") }}</el-button
          >
          <p
            v-for="(c, i) in customer.contacts_json"
            style="display: flex; gap: 6px"
          >
            <el-input
              required
              v-model="c.name"
              :placeholder="t('姓名')"
            /><el-input
              v-model="c.position"
              :placeholder="t('职位', '職位')"
            /><el-input
              v-model="c.phone"
              :placeholder="t('电话', '電话')"
            /><el-checkbox
              v-model="c.primary"
              @change="
                customer.contacts_json.forEach((x) => {
                  if (x !== c) x.primary = false;
                })
              "
              >{{ t("默认", "默認") }}</el-checkbox
            ><el-button @click="customer.contacts_json.splice(i, 1)">{{
              t("删除", "刪除")
            }}</el-button>
          </p>
          <el-button
            @click="
              customer.addresses_json.push({
                region: customer.region || 'HK',
                address: '',
                addressEn: '',
                noPhoto: false,
                reason: '',
              })
            "
            >{{ t("新增地址") }}</el-button
          >
          <p v-for="(a, i) in customer.addresses_json">
            <el-select v-model="a.region"
              ><el-option
                v-for="k in ['HK', 'KLN', 'NT']"
                :value="k" /></el-select
            ><el-input
              required
              v-model="a.address"
              :placeholder="t('中文地址')"
            /><el-input
              v-model="a.addressEn"
              :placeholder="t('英文地址')"
            /><el-checkbox v-model="a.noPhoto">{{ t("不可拍照") }}</el-checkbox
            ><el-button @click="customer.addresses_json.splice(i, 1)">{{
              t("删除", "刪除")
            }}</el-button
            ><el-input
              v-if="a.noPhoto"
              required
              v-model="a.reason"
              :placeholder="t('不可拍照原因')"
            />
          </p>
        </div>
        <div
          v-if="write"
          style="
            display: flex;
            align-items: center;
            grid-column: 1/-1;
            gap: 12px;
          "
        >
          <el-button type="primary" native-type="submit">{{
            customer.id ? t("更新客户", "更新客戶") : t("建立客户", "建立客戶")
          }}</el-button>
          <template v-if="customer.id">
            <el-button style="margin-left: auto" @click="choose()">{{
              t("新客户", "新客戶")
            }}</el-button>
            <el-button
              type="danger"
              plain
              @click="pending = { table: 'customers', id: customer.id }"
              >{{ t("删除", "刪除") }}</el-button
            >
          </template>
        </div>
      </el-form>
      <el-form
        class="pair"
        v-if="write && customer.id"
        label-position="top"
        :disabled="busy"
        @submit.prevent="submitContract"
      >
        <h3>
          {{ t("新增合同", "新增合同", "New contract") }} · {{ customer.name }}
        </h3>
        <el-form-item required :label="t('合同编号', '合同編號')"
          ><el-input
            required
            maxlength="128"
            v-model.trim="contract.contract_no"
        /></el-form-item>
        <el-form-item :label="t('政府 ECA / ECB')"
          ><el-input maxlength="128" v-model="contract.eca_code"
        /></el-form-item>
        <el-form-item :label="t('历史纸单编号', '歷史紙單編號')"
          ><el-input maxlength="128" v-model="contract.legacy_no"
        /></el-form-item>
        <el-select
          style="width: 120px"
          clearable
          v-model="kind"
          :placeholder="t('客户类型', '客戶類型')"
          ><el-option :label="t('政府')" value="GOVERNMENT" /><el-option
            :label="t('私人')"
            value="PRIVATE" /></el-select
        ><el-select
          style="width: 110px"
          clearable
          v-model="zone"
          :placeholder="t('区域', '區域')"
          ><el-option
            v-for="(n, k) in { HK: '港岛', KLN: '九龙', NT: '新界' }"
            :label="n"
            :value="k" /></el-select
        ><el-button @click="query = kind = zone = ''">{{ t("重置") }}</el-button
        ><el-button native-type="submit" type="primary">{{
          t("建立合同")
        }}</el-button>
      </el-form>
    </section>
    <section v-if="customer.id" style="margin-top: 14px">
      <h3>{{ t("名下合同", "名下合同") }} · {{ own.length }}</h3>
      <el-table :data="own"
        ><el-table-column
          prop="contract_no"
          :label="labels[1]"
        /><el-table-column prop="eca_code" :label="labels[2]" /><el-table-column
          prop="legacy_no"
          :label="labels[3]"
        /><el-table-column v-if="write" width="100" align="right"
          ><template #default="{ row }"
            ><el-button
              type="danger"
              link
              :disabled="busy"
              @click="pending = { table: 'contracts', id: row.id }"
              >{{ t("删除", "刪除") }}</el-button
            ></template
          ></el-table-column
        ></el-table
      >
    </section>
    <section v-for="key in ['calls', 'quotes']" :key="key">
      <h3>
        {{
          key === "calls"
            ? t("关联 CALL", "關聯 CALL")
            : t("关联报价", "關聯報價")
        }}
      </h3>
      <el-button
        link
        type="primary"
        v-for="item in related.filter((x) => x.module === key)"
        :key="item.id"
        @click="openEntity(key, item.id)"
        >{{ item.number }}</el-button><span
        v-if="!related.some((x) => x.module === key)"
        >—</span
      >
    </section></el-drawer
  >
  <el-dialog
    :model-value="!!pending"
    :title="t('确认删除', '確認刪除')"
    width="360px"
    @close="pending = undefined"
  >
    <p v-if="pending">
      {{ t("确定删除", "確定刪除")
      }}{{ pending.table === "customers" ? t("客户", "客戶") : "合同" }} #{{
        pending.id
      }}？
    </p>
    <template #footer
      ><el-button @click="pending = undefined">{{ t("取消") }}</el-button
      ><el-button type="danger" plain :loading="busy" @click="remove">{{
        t("删除", "刪除")
      }}</el-button></template
    >
  </el-dialog>
</template>
<style scoped>
.pair {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0 16px;
  align-items: end;
}
.pair h3,
.pair .el-form-item:first-of-type {
  grid-column: 1/-1;
}
.pair .el-button {
  margin: 4px 0;
  width: fit-content;
}
.pair .el-button--danger {
  justify-self: end;
}

.el-form {
  margin-top: 16px;
}
</style>
