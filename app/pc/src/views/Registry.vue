<script setup lang="ts">
import { ref, onMounted } from "vue";
import {
  ElButton,
  ElForm,
  ElFormItem,
  ElInput,
  ElDialog,
  ElSelect,
  ElOption,
  ElMessage,
} from "element-plus";
import ContractSearch from "../components/ContractSearch.vue";
import { listCustomers, saveCustomer, addContract, removeRecord } from "../api";
import type { Customer, DeleteTarget } from "../types";
import { t } from "../language";
const customers = ref<Customer[]>([]);
const blank = () => ({ id: 0, name: "", contact: "", phone: "", address: "" });
const emptyContract = () => ({ contract_no: "", eca_code: "", legacy_no: "" });
const customer = ref(blank()),
  contract = ref(emptyContract());
const results = ref<InstanceType<typeof ContractSearch>>();
const busy = ref(false),
  pending = ref<DeleteTarget>();
async function refresh() {
  customers.value = await listCustomers();
}
onMounted(() =>
  refresh().catch(() => ElMessage.error(t("无法读取客户", "無法讀取客戶"))),
);
function choose(id?: number) {
  customer.value = { ...(customers.value.find((c) => c.id === id) ?? blank()) };
  contract.value = emptyContract();
}
async function save(action: () => Promise<void>) {
  if (busy.value) return;
  busy.value = true;
  try {
    await action();
    ElMessage.success(t("已保存", "已儲存"));
    await results.value?.search();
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
      choose();
      await refresh();
    }
  });
}
</script>
<template>
  <div class="columns">
    <section>
      <h2>{{ t("客户与合同建档", "客戶與合同建檔") }}</h2>
      <el-select
        :model-value="customer.id || undefined"
        filterable
        clearable
        :disabled="busy"
        :placeholder="
          t('选择客户，或直接建立新客户', '選擇客戶，或直接建立新客戶')
        "
        @change="choose"
      >
        <el-option
          v-for="c in customers"
          :key="c.id"
          :value="c.id"
          :label="c.name + ' #' + c.id + ' · ' + (c.address || '')"
        />
      </el-select>
      <el-form
        label-position="top"
        :disabled="busy"
        @submit.prevent="submitCustomer"
      >
        <el-form-item :label="t('客户名称', '客戶名稱')"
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
        <el-button type="primary" native-type="submit">{{
          customer.id ? t("更新客户", "更新客戶") : t("建立客户", "建立客戶")
        }}</el-button>
        <template v-if="customer.id">
          <el-button @click="choose()">{{ t("新客户", "新客戶") }}</el-button>
          <el-button
            type="danger"
            plain
            @click="pending = { table: 'customers', id: customer.id }"
            >{{ t("删除", "刪除") }}</el-button
          >
        </template>
      </el-form>
      <el-form
        v-if="customer.id"
        label-position="top"
        :disabled="busy"
        @submit.prevent="submitContract"
      >
        <h3>新增合同 · {{ t("客户", "客戶") }} #{{ customer.id }}</h3>
        <el-form-item :label="t('合同编号', '合同編號')"
          ><el-input
            required
            maxlength="128"
            v-model.trim="contract.contract_no"
        /></el-form-item>
        <el-form-item label="政府 ECA / ECB"
          ><el-input maxlength="128" v-model="contract.eca_code"
        /></el-form-item>
        <el-form-item :label="t('历史纸单编号', '歷史紙單編號')"
          ><el-input maxlength="128" v-model="contract.legacy_no"
        /></el-form-item>
        <el-button native-type="submit" type="primary">建立合同</el-button>
      </el-form>
    </section>
    <ContractSearch
      ref="results"
      @select="!busy && choose($event)"
      @remove="pending = { table: 'contracts', id: $event }"
    />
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
        ><el-button @click="pending = undefined">取消</el-button
        ><el-button type="danger" plain :loading="busy" @click="remove">{{
          t("删除", "刪除")
        }}</el-button></template
      >
    </el-dialog>
  </div>
</template>
<style scoped>
.el-form {
  margin-top: 16px;
}
</style>
