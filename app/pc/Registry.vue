<script setup lang="ts">
import { ref, onMounted } from "vue";
import {
  ElButton,
  ElSelect,
  ElOption,
  ElMessage,
  ElMessageBox,
} from "element-plus";
import "element-plus/dist/index.css";
import ContractSearch from "../shared/ContractSearch.vue";
import { api, type Customer } from "../shared/api";
const customers = ref<Customer[]>([]);
const blank = () => ({ id: 0, name: "", contact: "", phone: "", address: "" });
const customer = ref(blank()),
  selected = ref<number>();
const emptyContract = () => ({ contract_no: "", eca_code: "", legacy_no: "" });
const contract = ref(emptyContract());
const results = ref<InstanceType<typeof ContractSearch>>();
const busy = ref(false);
async function refresh() {
  customers.value = await api<Customer[]>("customers");
}
onMounted(() => refresh().catch(() => ElMessage.error("無法讀取客戶")));
function choose(id?: number) {
  selected.value = id;
  customer.value = { ...(customers.value.find((c) => c.id === id) ?? blank()) };
  contract.value = emptyContract();
}
async function save(action: () => Promise<void>) {
  if (busy.value) return;
  busy.value = true;
  try {
    await action();
    ElMessage.success("已儲存");
    await results.value?.search();
  } catch (e) {
    ElMessage.error(
      e instanceof Error && e.message === "409"
        ? "已有關聯業務，不能刪除"
        : "操作失敗，請重新整理並核對資料",
    );
  } finally {
    busy.value = false;
  }
}
function saveCustomer() {
  const c = customer.value;
  return save(async () => {
    const id = c.id || (await api<number>("customers", "POST", c));
    if (c.id) await api("customers/" + id, "PUT", c);
    await refresh();
    selected.value = id;
    customer.value = { ...c, id };
  });
}
async function remove(table: string, id: number) {
  try {
    await ElMessageBox.confirm(
      "確定刪除 " +
        (table === "customers" ? "客戶" : "合同") +
        " #" +
        id +
        "？",
      "確認刪除",
    );
  } catch {
    return;
  }
  await save(async () => {
    await api(table + "/" + id, "DELETE");
    if (table === "customers") {
      choose();
      await refresh();
    }
  });
}
function saveContract() {
  return save(async () => {
    await api("contracts", "POST", {
      ...contract.value,
      customer_id: selected.value,
    });
    contract.value = emptyContract();
  });
}
</script>
<template>
  <div class="columns">
    <section>
      <h2>客戶與合同建檔</h2>
      <el-select
        :model-value="selected"
        filterable
        clearable
        placeholder="選擇客戶，或直接建立新客戶"
        @change="choose"
      >
        <el-option
          v-for="c in customers"
          :key="c.id"
          :value="c.id"
          :label="c.name + ' #' + c.id + ' · ' + (c.address || '')"
        />
      </el-select>
      <form @submit.prevent="saveCustomer">
        <label
          >客戶名稱<input required maxlength="160" v-model.trim="customer.name"
        /></label>
        <label
          >聯絡人<input maxlength="100" v-model="customer.contact"
        /></label>
        <label
          >電話<input type="tel" maxlength="40" v-model="customer.phone"
        /></label>
        <label
          >預設地址<input maxlength="500" v-model="customer.address"
        /></label>
        <el-button type="primary" native-type="submit" :disabled="busy">{{
          selected ? "更新客戶" : "建立客戶"
        }}</el-button>
        <el-button v-if="selected" @click="choose()">新客戶</el-button>
        <el-button
          v-if="selected"
          type="danger"
          plain
          @click="remove('customers', selected)"
          >刪除</el-button
        >
      </form>
      <form v-if="selected" @submit.prevent="saveContract">
        <h3>新增合同 · 客戶 #{{ selected }}</h3>
        <label
          >合同編號<input
            required
            maxlength="128"
            v-model.trim="contract.contract_no"
        /></label>
        <label
          >政府 ECA / ECB<input maxlength="128" v-model="contract.eca_code"
        /></label>
        <label
          >歷史紙單編號<input maxlength="128" v-model="contract.legacy_no"
        /></label>
        <el-button type="primary" native-type="submit" :disabled="busy"
          >建立合同</el-button
        >
      </form>
    </section>
    <ContractSearch ref="results" @select="choose($event.customer_id)">
      <template #actions="{ row }"
        ><el-button text type="danger" @click="remove('contracts', row.id)"
          >刪除</el-button
        ></template
      >
    </ContractSearch>
  </div>
</template>
