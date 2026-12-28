<script setup lang="ts">
import { ref, watchEffect, watch } from "vue";
import Session from "../shared/Session.vue";
import ContractSearch from "../shared/ContractSearch.vue";
import Travel from "./Travel.vue";
import Tasks from "./Tasks.vue";
import { api } from "../shared/api";
import { theme, palettes } from "../shared/preferences";
const inbox = ref(false),
  messages = ref<
    { id: number; title: string; body: string; isRead: boolean }[]
  >([]),
  desk = ref<any>({});
async function bell() {
  messages.value = [];
  inbox.value = true;
  try {
    messages.value = (
      await api<{ items: typeof messages.value }>("notifications")
    ).items;
  } catch {
    inbox.value = false;
  }
}
async function mark(item: (typeof messages.value)[number]) {
  try {
    await api("notifications/" + item.id + "/read", "POST");
    item.isRead = true;
  } catch {
    showToast(t("操作失败", "操作失敗", "Action failed"));
  }
}
const tasks = ref(0),
  technician = ref(false);
watch(tasks, () => window.scrollTo(0, 0), { flush: "post" });
import { simple, t, language } from "../shared/preferences";
import Languages from "../shared/Languages.vue";
import { showToast, Locale } from "vant";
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
    <Session
      :simple="simple"
      @clear="
        tasks = 0;
        inbox = false;
        messages = [];
        desk = {};
        technician = false;
      "
    >
      <template #language="{ active }"
        ><van-button
          v-if="active"
          icon="bell"
          class="inbox-button"
          size="small"
          :aria-label="t('通知')"
          @click="bell" /><Languages
      /></template>
      <template #default="{ account, logout }">
        <van-popup
          v-model:show="inbox"
          position="bottom"
          round
          style="padding: 20px; max-height: 75vh"
          ><h3>{{ t("通知") }}</h3>
          <p v-if="!messages.length">
            {{ t("暂无通知", "暫無通知", "No messages") }}
          </p>
          <article v-for="x in messages" @click="mark(x)">
            {{ x.isRead ? "" : "● " }}{{ x.title }} · {{ x.body }}
          </article></van-popup
        >
        <div v-show="[0, 3, 4].includes(tasks)">
          <Tasks
            :account="account"
            :screen="tasks"
            @desk="(v) => (desk = v)"
            @screen="(n) => (tasks = n)"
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
        <section v-if="tasks === 5" style="margin: 16px; padding: 16px">
          <h2>{{ desk.profile?.name || account }}</h2>
          <p>
            {{ account }} ·
            {{
              desk.role === "TECH" ? t("师傅", "師傅", "Technician") : desk.role
            }}
            · {{ desk.profile?.region }}
          </p>
          <p>{{ desk.profile?.phone }} {{ desk.profile?.email }}</p>
          <Languages />
          <h3>{{ t("主题", "主題", "Theme") }}</h3>
          <van-button
            v-for="(color, k) in palettes"
            :color="color"
            @click="theme = k"
            >{{
              {
                dark: t("暗色", "暗色", "Dark"),
                warm: t("暖色", "暖色", "Warm"),
                slate: t("蓝色", "藍色", "Blue"),
                teal: t("青绿", "青綠", "Teal"),
              }[k]
            }}</van-button
          >
          <p>
            <van-button block @click="logout">{{
              t("退出", "登出", "Sign out")
            }}</van-button>
          </p>
        </section>
        <van-tabbar
          v-model="tasks"
          placeholder
          active-color="var(--ec-brand-text)"
          safe-area-inset-bottom
        >
          <van-tabbar-item :name="0" icon="wap-home-o">{{
            t("工作台", "工作台", "Home")
          }}</van-tabbar-item><van-tabbar-item :name="3" icon="todo-list-o">{{
            t("任务", "任務", "Tasks")
          }}</van-tabbar-item
          ><van-tabbar-item :name="4" icon="records-o">{{
            t("单据", "單據", "Reports")
          }}</van-tabbar-item
          ><van-tabbar-item :name="5" icon="user-o">{{
            t("我的", "我的", "Me")
          }}</van-tabbar-item>
        </van-tabbar></template
      ></Session
    >
  </main>
</template>
<style>
.mobile .inbox-button .van-icon {
  color: white !important;
  font-size: 20px;
}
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
