<script setup lang="ts">
import {
  ElConfigProvider,
  ElButton,
  ElForm,
  ElInput,
  ElFormItem,
} from "element-plus";
import cn from "element-plus/es/locale/lang/zh-cn";
import hk from "element-plus/es/locale/lang/zh-tw";
import { ref, watch } from "vue";
import Calls from "./views/Calls.vue";
import { api } from "../../shared/api";

import Registry from "./views/Registry.vue";
import { simple, t } from "./language";
import { useSession } from "../../shared/useSession";
import Warehouse from "./views/Warehouse.vue";
import Dispatch from "./views/Dispatch.vue";
import Quotes from "./views/Quotes.vue";
import type { Access } from "./types/quotation";
const access = ref<Access>(),
  page = ref(""),
  writable = ref(false),
  ready = ref(false);
const { login, password, active, failed, busy, submit, logout } = useSession();
watch(active, async (logged) => {
  ready.value = false;
  page.value = "";
  access.value = undefined;
  writable.value = false;
  if (logged) {
    try {
      access.value = await api<Access>("quotations/access");
      writable.value = access.value.registry;
      page.value = writable.value
        ? "registry"
        : access.value.calls
          ? "calls"
          : access.value.quotes
            ? "quotes"
            : "warehouse";
      ready.value = true;
    } catch {
      failed.value = true;
    }
  }
});
</script>
<template>
  <el-config-provider :locale="simple ? cn : hk"
    ><main>
      <header>
        <strong>EC · {{ t("工单系统", "工單系統") }}</strong>
        <template v-if="active && ready">
          <el-button
            v-if="writable"
            :type="page === 'registry' ? 'primary' : 'default'"
            @click="page = 'registry'"
            >{{ t("客户与合同建档", "客戶與合同建檔") }}</el-button
          >
          <el-button
            v-if="access?.calls"
            :type="page === 'calls' ? 'primary' : 'default'"
            @click="page = 'calls'"
            >{{ t("CALL 受理与分流", "CALL 受理與分流") }}</el-button
          >
          <el-button
            v-if="access?.quotes"
            :type="page === 'quotes' ? 'primary' : 'default'"
            @click="page = 'quotes'"
            >{{ t("报价管理", "報價管理") }}</el-button
          >
          <el-button
            v-if="access?.warehouse"
            :type="page === 'warehouse' ? 'primary' : 'default'"
            @click="page = 'warehouse'"
            >{{ t("内部仓库", "內部倉庫") }}</el-button
          >
          <el-button
            v-if="access?.dispatch"
            :type="page === 'dispatch' ? 'primary' : 'default'"
            @click="page = 'dispatch'"
            >排期派工</el-button
          >
        </template>
        <el-button @click="simple = !simple">简 | 繁</el-button>
        <el-button v-if="active" @click="logout">{{
          t("退出", "登出")
        }}</el-button>
      </header>
      <p v-if="failed" role="alert">
        {{ t("操作失败，请重试", "操作失敗，請重試") }}
      </p>
      <el-form
        v-if="!active"
        class="login"
        label-position="top"
        @submit.prevent="submit"
      >
        <h2>{{ t("账号登录", "帳號登入") }}</h2>
        <el-form-item :label="t('账号', '帳號')"
          ><el-input required autocomplete="username" v-model="login"
        /></el-form-item>
        <el-form-item :label="t('密码', '密碼')"
          ><el-input
            required
            type="password"
            autocomplete="current-password"
            v-model="password"
        /></el-form-item>
        <el-button native-type="submit" type="primary" :loading="busy">{{
          t("登录", "登入")
        }}</el-button>
      </el-form>
      <Dispatch
        v-else-if="ready && page === 'dispatch' && access?.dispatch"
        :write="access.dispatchWrite"
        :completion="access.completion"
      />
      <Warehouse
        v-else-if="ready && page === 'warehouse' && access?.warehouse"
        :write="access.warehouseWrite"
      />
      <Quotes
        v-else-if="ready && page === 'quotes' && access?.quotes"
        :access="access"
      />
      <Calls v-else-if="ready && page === 'calls'" :writable="writable" />
      <Registry v-else-if="ready && writable" /></main
  ></el-config-provider>
</template>
