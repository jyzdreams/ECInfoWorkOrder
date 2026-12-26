<script setup lang="ts">
import { ref, watchEffect } from "vue";
import Session from "../shared/Session.vue";
import ContractSearch from "../shared/ContractSearch.vue";
import Tasks from "./Tasks.vue";
const tasks = ref(0);
const simple = ref(true);
watchEffect(() => {
  document.documentElement.lang = simple.value ? "zh-CN" : "zh-HK";
});
</script>
<template>
  <main class="mobile">
    <Session :simple="simple">
      <template #language
        ><van-button @click="simple = !simple">简 | 繁</van-button></template
      >
      <template #default="{ account }">
        <Tasks
          v-show="tasks === 0"
          :account="account"
          :simple="simple"
          @contracts="tasks = 1"
        />
        <div class="lookup" v-if="tasks === 1">
          <ContractSearch readonly :simple="simple" />
        </div>
        <van-tabbar
          v-model="tasks"
          placeholder
          active-color="var(--ec-brand)"
          safe-area-inset-bottom
        >
          <van-tabbar-item icon="wap-home-o">工作台</van-tabbar-item>
          <van-tabbar-item icon="records-o">{{
            simple ? "合同查约" : "合同查約"
          }}</van-tabbar-item>
        </van-tabbar></template
      ></Session
    >
  </main>
</template>
<style>
.lookup {
  padding: 16px;
}
.mobile .van-tabbar-item {
  min-height: 44px;
}
main.mobile {
  padding: 0;
  overflow-wrap: anywhere;
}
.mobile .van-nav-bar__left {
  font-size: 16px;
  font-weight: 700;
  color: white;
}
.mobile .van-nav-bar__right {
  gap: 6px;
}
.mobile .van-nav-bar {
  --van-nav-bar-height: 60px;
}
.mobile .van-nav-bar .van-button {
  color: white;
  border: 1px solid #ffffff66;
  background: #ffffff12;
  padding: 0 10px;
}
.mobile .van-button {
  min-height: 44px;
  flex-shrink: 0;
  font-size: 14px;
}
.mobile .van-button--default {
  background: var(--ec-brand-soft);
  color: var(--ec-brand-text);
  border: none;
}
.mobile .van-tab__panel,
.mobile .van-popup {
  padding: 14px;
}
.mobile .van-popup {
  width: min(92vw, 390px);
  max-height: 90dvh;
}
.mobile .van-field {
  min-width: 0;
  border-radius: 8px;
}
.mobile .login {
  margin: 10vh 16px;
}
.mobile .van-cell-group {
  margin-bottom: 16px;
}
.mobile .search {
  flex-wrap: nowrap;
}
.mobile .van-radio,
.mobile .van-checkbox {
  min-height: 44px;
}
.mobile .van-field__control {
  min-width: 0;
}
</style>
