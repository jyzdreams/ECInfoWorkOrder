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
import { computed, ref, watch } from "vue";
import Tenders from "./views/Tenders.vue";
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
            : access.value.warehouse
              ? "warehouse"
              : "tenders";
      ready.value = true;
    } catch {
      failed.value = true;
    }
  }
});
const modules = computed(() =>
  [
    {
      key: "registry",
      title: t("客户与合同", "客戶與合同"),
      show: writable.value,
    },
    { key: "calls", title: "CALL 受理", show: access.value?.calls },
    {
      key: "tenders",
      title: t("标书管理", "標書管理"),
      show: access.value?.tenders,
    },
    {
      key: "quotes",
      title: t("报价管理", "報價管理"),
      show: access.value?.quotes,
    },
    {
      key: "warehouse",
      title: t("内部仓库", "內部倉庫"),
      show: access.value?.warehouse,
    },
    { key: "dispatch", title: "排期派工", show: access.value?.dispatch },
  ].filter((m) => m.show),
);
</script>
<template>
  <el-config-provider :locale="simple ? cn : hk"
    ><main :class="{ workspace: active }">
      <aside v-if="active">
        <strong
          ><span class="logo">EC</span> EC
          {{ t("工单系统", "工單系統") }}</strong
        >
        <nav v-if="ready">
          <el-button
            v-for="m in modules"
            :key="m.key"
            :aria-current="page === m.key ? 'page' : undefined"
            @click="page = m.key"
            >{{ m.title }}</el-button
          >
        </nav>
        <footer>
          <span>{{ login }}</span><el-button text @click="logout">{{
            t("退出", "登出")
          }}</el-button>
        </footer>
      </aside>
      <header>
        <strong>{{
          modules.find((m) => m.key === page)?.title
        }}</strong><el-button @click="simple = !simple">简 | 繁</el-button>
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
        <h2><span class="logo">EC</span> EC {{ t("工单系统", "工單系統") }}</h2>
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
      <Tenders
        v-else-if="ready && page === 'tenders' && access?.tenders"
        :write="access.tenderWrite"
      />
      <Quotes
        v-else-if="ready && page === 'quotes' && access?.quotes"
        :access="access"
      />
      <Calls v-else-if="ready && page === 'calls'" :writable="writable" />
      <Registry v-else-if="ready && writable" /></main
  ></el-config-provider>
</template>
<style scoped>
.workspace {
  max-width: none;
  margin-left: 220px;
  padding: 0 24px 24px;
}
aside {
  position: fixed;
  inset: 0 auto 0 0;
  width: 220px;
  background: var(--ec-sidebar-bg);
  color: white;
  display: flex;
  flex-direction: column;
  padding: 20px 14px;
  gap: 28px;
  overflow: auto;
}
.logo {
  display: inline-grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: 9px;
  background: var(--ec-brand);
  color: white;
  margin-right: 6px;
}
nav {
  display: grid;
  gap: 6px;
}
aside .el-button {
  background: transparent;
  color: var(--ec-sidebar-text);
  border: none;
  margin: 0;
  justify-content: flex-start;
  height: 42px;
}
aside .el-button:hover {
  background: var(--ec-sidebar-hover);
}
aside nav .el-button[aria-current] {
  background: var(--ec-brand);
  color: white;
  font-weight: 600;
}
footer {
  margin-top: auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-top: 1px solid var(--ec-sidebar-border);
  padding: 12px 6px 0;
  overflow-wrap: anywhere;
}
.workspace header {
  background: white;
  margin: 0 -24px 22px;
  padding: 16px 24px;
  border-bottom: 1px solid var(--ec-border);
}
.login {
  padding: 32px;
}
.login .el-button {
  width: 100%;
  height: 42px;
}
@media (max-width: 900px) {
  .workspace {
    margin: 0;
    padding: 0 12px 12px;
  }
  aside {
    position: static;
    width: auto;
    margin: 0 -12px;
    gap: 10px;
    padding: 12px;
  }
  nav {
    display: flex;
    flex-wrap: wrap;
  }
  aside .el-button {
    height: 34px;
    padding: 8px;
  }
  footer {
    padding: 0;
  }
  .workspace header {
    margin: 0 -12px 12px;
    padding: 12px;
  }
}
</style>
