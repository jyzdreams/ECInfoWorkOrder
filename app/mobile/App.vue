<script setup lang="ts">
import { ref, watchEffect, watch } from "vue";
import Session from "../shared/Session.vue";
import ContractSearch from "../shared/ContractSearch.vue";
import Travel from "./Travel.vue";
import Tasks from "./Tasks.vue";
const tasks = ref(0);
watch(tasks, () => window.scrollTo(0, 0), { flush: "post" });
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
        <div v-show="tasks === 0">
          <Tasks
            :account="account"
            :simple="simple"
            @travel="tasks = 1"
            @contracts="tasks = 2"
          />
        </div>
        <Travel v-if="tasks === 1" :simple="simple" />
        <div class="lookup" v-if="tasks === 2">
          <ContractSearch readonly :simple="simple" />
        </div>
        <van-tabbar
          v-model="tasks"
          placeholder
          active-color="var(--ec-brand)"
          safe-area-inset-bottom
        >
          <van-tabbar-item icon="wap-home-o">工作台</van-tabbar-item>
          <van-tabbar-item icon="balance-o">{{
            simple ? "车资报销" : "車資報銷"
          }}</van-tabbar-item><van-tabbar-item icon="records-o">{{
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
.mobile .login .van-field {
  border: 1px solid #b7c7da;
  margin: 6px 0 16px;
}
.mobile .login .van-field:focus-within {
  border-color: #1677cf;
}
.mobile .login {
  box-shadow: 0 8px 32px #17396312;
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
