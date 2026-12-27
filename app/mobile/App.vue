<script setup lang="ts">
import { ref, watchEffect, watch } from "vue";
import Session from "../shared/Session.vue";
import ContractSearch from "../shared/ContractSearch.vue";
import Travel from "./Travel.vue";
import Tasks from "./Tasks.vue";
const tasks = ref(0),
  technician = ref(false);
watch(tasks, () => window.scrollTo(0, 0), { flush: "post" });
import { simple, t, language } from "../shared/preferences";
import Languages from "../shared/Languages.vue";
import { Locale } from "vant";
import hk from "vant/es/locale/lang/zh-HK";
import cn from "vant/es/locale/lang/zh-CN";
import en from "vant/es/locale/lang/en-US";
watchEffect(() => {
  if (language.value === "en") Locale.use("en-US", en);
  else if (simple.value) Locale.use("zh-CN", cn);
  else Locale.use("zh-HK", hk);
});
</script>
<template>
  <main class="mobile">
    <Session :simple="simple">
      <template #language><Languages /></template>
      <template #default="{ account }">
        <div v-show="tasks === 0">
          <Tasks
            :account="account"
            :simple="simple"
            @role="
              (v) => {
                technician = v;
                tasks = 0;
              }
            "
            @travel="tasks = 1"
            @contracts="tasks = 2"
          />
        </div>
        <Travel v-if="technician && tasks === 1" :simple="simple" />
        <div class="lookup" v-if="tasks === 2">
          <ContractSearch readonly :simple="simple" />
        </div>
        <van-tabbar
          v-model="tasks"
          placeholder
          active-color="var(--ec-brand-text)"
          safe-area-inset-bottom
        >
          <van-tabbar-item icon="wap-home-o">{{ t("工作台") }}</van-tabbar-item>
          <van-tabbar-item v-if="technician" icon="balance-o">{{
            t("车资报销", "車資報銷")
          }}</van-tabbar-item><van-tabbar-item :name="2" icon="records-o">{{
            t("合同查约", "合同查約")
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
  font-size: 14px;
  font-weight: 700;
  color: white;
}
.mobile .van-nav-bar__right {
  color: white;
  padding: 0 8px;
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
