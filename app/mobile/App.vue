<script setup lang="ts">
import { ref, watchEffect, watch } from "vue";
import Session from "../shared/Session.vue";
import ContractSearch from "../shared/ContractSearch.vue";
import Travel from "./Travel.vue";
import Tasks from "./Tasks.vue";
import { api } from "../shared/api";
import { theme, palettes } from "../shared/preferences";
import { regionName as formatRegionName, type RegionOption } from "./regionNames";
const inbox = ref(false),
  messages = ref<
    {
      id: number;
      eventType: string;
      title: string;
      body: string;
      targetModule: string;
      targetId: number;
      isRead: boolean;
      createdAt: string;
    }[]
  >([]),
  desk = ref<any>({}),
  unreadCount = ref(0),
  inboxLoading = ref(false),
  inboxFailed = ref(false),
  selectedMessage = ref<(typeof messages.value)[number]>(),
  readBusy = ref(false),
  readFailed = ref(false);
async function loadNotifications() {
  inboxLoading.value = true;
  inboxFailed.value = false;
  try {
    const result = await api<{
      items: typeof messages.value;
      unreadCount: number;
    }>("notifications");
    messages.value = result.items;
    unreadCount.value = result.unreadCount;
  } catch {
    inboxFailed.value = true;
  } finally {
    inboxLoading.value = false;
  }
}
async function bell() {
  inbox.value = true;
  selectedMessage.value = undefined;
  readFailed.value = false;
  await loadNotifications();
}
async function mark(item: (typeof messages.value)[number]) {
  if (item.isRead || readBusy.value) return;
  readBusy.value = true;
  readFailed.value = false;
  try {
    await api("notifications/" + item.id + "/read", "POST");
    item.isRead = true;
    unreadCount.value = Math.max(0, unreadCount.value - 1);
  } catch {
    readFailed.value = true;
  } finally {
    readBusy.value = false;
  }
}
async function openMessage(item: (typeof messages.value)[number]) {
  selectedMessage.value = item;
  readFailed.value = false;
  await mark(item);
}
const regionOptions = ref<RegionOption[]>([]);
async function loadRegions() {
  try {
    const dictionaries = await api<Record<string, RegionOption[]>>("dicts/active");
    regionOptions.value = dictionaries.REGION || [];
  } catch {
    regionOptions.value = [];
  }
}
const tasks = ref(0),
  technician = ref(false);
watch(
  () => desk.value.profile?.id,
  (id) => {
    if (id) {
      void loadNotifications();
      void loadRegions();
    }
  },
);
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
function role(key: string) {
  return (
    (
      {
        TECH: t("师傅", "師傅", "Technician"),
        TL: t("主管", "主管", "Supervisor"),
        CR: t("客户关系", "客戶關係", "Customer relations"),
      } as Record<string, string>
    )[key] || t("查看人员", "查閱人員", "Viewer")
  );
}
function regionName(code?: string) {
  return formatRegionName(code, regionOptions.value);
}
</script>
<template>
  <main class="mobile">
    <Session
      :simple="simple"
      @clear="
        tasks = 0;
        inbox = false;
        messages = [];
        unreadCount = 0;
        selectedMessage = undefined;
        desk = {};
        technician = false;
      "
    >
      <template #language="{ active }"
        ><span v-if="active" class="inbox-control">
          <van-button
            icon="bell"
            class="inbox-button"
            size="small"
            :aria-label="t('通知') + (unreadCount ? ' ' + unreadCount : '')"
            @click="bell"
          />
          <i v-if="unreadCount" class="inbox-badge">{{ unreadCount > 99 ? '99+' : unreadCount }}</i>
        </span><Languages
      /></template>
      <template #default="{ account, logout }">
        <van-popup
          v-model:show="inbox"
          position="bottom"
          round
          style="padding: 20px; max-height: 75vh"
        >
          <template v-if="selectedMessage">
            <van-button size="small" @click="selectedMessage = undefined">{{ t("返回通知列表", "返回通知列表", "Back to inbox") }}</van-button>
            <h3>{{ selectedMessage.title }}</h3>
            <p class="notice-body">{{ selectedMessage.body }}</p>
            <p class="notice-meta">{{ selectedMessage.eventType }} · {{ selectedMessage.createdAt?.replace("T", " ").slice(0, 16) }}</p>
            <p class="notice-meta">{{ selectedMessage.targetModule }} · #{{ selectedMessage.targetId }}</p>
            <p v-if="readFailed" role="alert">{{ t("标记已读失败", "標記已讀失敗", "Could not mark as read") }}</p>
            <van-button v-if="readFailed" size="small" :loading="readBusy" @click="mark(selectedMessage)">{{ t("重试", "重試", "Retry") }}</van-button>
          </template>
          <template v-else>
            <div class="notice-heading"><h3>{{ t("通知") }}</h3><small>{{ t("未读", "未讀", "Unread") }} {{ unreadCount }}</small></div>
            <p v-if="inboxLoading" class="notice-meta">{{ t("正在读取通知", "正在讀取通知", "Loading notifications") }}</p>
            <div v-else-if="inboxFailed" class="notice-retry">
              <p role="alert">{{ t("通知读取失败", "通知讀取失敗", "Could not load notifications") }}</p>
              <van-button size="small" :loading="inboxLoading" @click="loadNotifications">{{ t("重试", "重試", "Retry") }}</van-button>
            </div>
            <p v-else-if="!messages.length" class="notice-meta">{{ t("暂无通知", "暫無通知", "No messages") }}</p>
            <article v-for="x in messages" :key="x.id" class="notice-item" @click="openMessage(x)">
              <b v-if="!x.isRead" class="notice-unread-dot" aria-label="unread">●</b>
              <strong>{{ x.title }}</strong>
              <p>{{ x.body }}</p>
              <small>{{ x.createdAt?.replace("T", " ").slice(0, 16) }}</small>
            </article>
          </template>
        </van-popup
        >
        <div v-show="[0, 3, 4, 6].includes(tasks)">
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
        <div v-if="technician && tasks === 1" class="route-subpage">
          <div class="route-subpage-heading">
            <van-button plain size="small" icon="arrow-left" @click="tasks = 0">{{ t("返回", "返回", "Back") }}</van-button>
            <h2>{{ t("车资报销", "車資報銷", "Travel expenses") }}</h2>
          </div>
          <Travel :simple="simple" />
        </div>
        <div class="lookup route-subpage" v-if="tasks === 2">
          <div class="route-subpage-heading">
            <van-button plain size="small" icon="arrow-left" @click="tasks = 0">{{ t("返回", "返回", "Back") }}</van-button>
            <h2>{{ t("合同查约", "合約查詢", "Contract lookup") }}</h2>
          </div>
          <ContractSearch readonly :simple="simple" />
        </div>
        <div v-if="tasks === 5" class="mine">
          <div class="identity">
            <b>{{ (desk.profile?.name || account).slice(0, 1) }}</b>
            <div>
              <strong>{{ desk.profile?.name || account }}</strong>
              <div>
                {{ account }} · {{ role(desk.role) }} ·
                {{ regionName(desk.profile?.region) }}
              </div>
              <small>{{
                t(
                  "钉钉绑定待开放",
                  "釘釘綁定待開放",
                  "DingTalk binding unavailable",
                )
              }}</small>
            </div>
          </div>
          <van-cell-group
            inset
            v-if="technician"
            :title="t('工作概览', '工作概覽', 'Overview')"
          >
            <van-cell
              icon="passed"
              :title="
                t('本月已完成工单', '本月已完成工單', 'Completed this month')
              "
              :value="desk.completed ?? '—'"
            />
            <van-cell
              icon="balance-o"
              :title="t('本月车资', '本月車資', 'Monthly fares')"
              :value="'HK$ ' + (desk.fares ?? '—')"
              is-link
              @click="tasks = 1"
            />
            <van-cell
              icon="edit"
              :title="t('待填报车资', '待填報車資', 'Unfiled fares')"
              :value="desk.pending ?? '—'"
              is-link
              @click="tasks = 1"
            />
          </van-cell-group>
          <van-cell-group inset :title="t('界面语言', '介面語言', 'Language')"
            ><div class="choices">
              <button
                v-for="(name, k) in {
                  'zh-HK': '繁體中文',
                  'zh-CN': '简体中文',
                  en: 'English',
                }"
                :aria-pressed="language === k"
                @click="language = k"
              >
                {{ name }}
              </button>
            </div></van-cell-group
          >
          <van-cell-group inset :title="t('主题风格', '主題風格', 'Appearance')"
            ><div class="choices colors">
              <button
                v-for="(color, k) in palettes"
                :aria-pressed="theme === k"
                @click="theme = k"
              >
                <i :style="{ background: color }" />{{
                  {
                    dark: t("暗色", "暗色", "Dark"),
                    warm: t("暖色", "暖色", "Warm"),
                    slate: t("蓝色", "藍色", "Blue"),
                    teal: t("青绿", "青綠", "Teal"),
                  }[k]
                }}<van-icon v-if="theme === k" name="success" />
              </button></div
          ></van-cell-group>
          <van-cell-group inset :title="t('系统信息', '系統資訊', 'System')"
            ><van-cell title="EC WorkOrder" value="v1.0" /><van-cell
              :title="role(desk.role)"
              :value="
                technician
                  ? t(
                      '本人任务与现场填报',
                      '本人任務與現場填報',
                      'Own jobs and forms',
                    )
                  : desk.role === 'TL'
                    ? t('调度与审批', '調度與審批', 'Scheduling and approval')
                    : desk.role === 'CR'
                      ? t('客户与合同查询', '客戶與合同查詢', 'Customer lookup')
                      : t('只读', '唯讀', 'Read only')
              "
          /></van-cell-group>
          <div style="padding: 4px 16px 24px">
            <van-button block class="exit" @click="logout">{{
              t("退出登录", "登出", "Sign out")
            }}</van-button>
          </div>
        </div>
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
.route-subpage {
  padding: 16px;
}
.route-subpage-heading {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 0 0 12px;
}
.route-subpage-heading h2 {
  margin: 0;
  font-size: 18px;
}
.mobile .van-tabbar-item {
  min-height: 44px;
}
main.mobile {
  padding: 0;
  overflow-wrap: anywhere;
  min-width: 0;
  width: 100%;
  box-sizing: border-box;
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

main.mobile,
.mobile .van-tabbar {
  max-width: 480px;
  left: 0;
  right: 0;
  margin: 0 auto;
}
.mobile .van-nav-bar__right > .van-button:last-child {
  display: none;
}
.mobile .van-nav-bar {
  --van-nav-bar-height: 52px;
}
.mobile .van-nav-bar .inbox-button {
  border: 0;
  background: none;
}
.inbox-control {
  position: relative;
  display: inline-flex;
  align-items: center;
  margin-right: 2px;
}
.inbox-badge {
  position: absolute;
  top: -3px;
  right: -4px;
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  box-sizing: border-box;
  border-radius: 10px;
  background: #dc2626;
  color: white;
  font-size: 10px;
  font-style: normal;
  font-weight: 700;
  line-height: 16px;
  text-align: center;
  pointer-events: none;
}
.notice-heading {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.notice-heading small,
.notice-meta,
.notice-item small {
  color: var(--ec-muted);
}
.notice-item {
  position: relative;
  padding: 14px 14px 14px 20px;
  margin: 10px 0;
  border: 1px solid var(--ec-border);
  border-radius: 12px;
  background: var(--ec-surface);
}
.notice-item p,
.notice-body {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.notice-item small {
  font-size: 12px;
}
.notice-unread-dot {
  position: absolute;
  left: 7px;
  top: 14px;
  color: var(--ec-brand);
  font-size: 10px;
}
.notice-retry {
  text-align: center;
  padding: 18px;
}
.mobile .van-popup--bottom {
  margin: auto;
  right: 0;
  left: 0;
  width: min(100%, 480px);
}
.identity {
  margin: 16px 16px 0;
  padding: 20px;
  display: flex;
  align-items: center;
  gap: 15px;
  background: linear-gradient(125deg, var(--ec-sidebar-bg), var(--ec-brand));
  border-radius: 18px;
  color: white;
  font-size: 13px;
}
.identity strong {
  font-size: 21px;
}
.identity > div {
  min-width: 0;
  overflow-wrap: anywhere;
}
.identity b {
  display: grid;
  place-items: center;
  background: #ffffff25;
  border: 1px solid #ffffff66;
  border-radius: 50%;
  width: 58px;
  height: 58px;
  font-size: 26px;
  flex: none;
}
.identity small {
  display: inline-block;
  margin-top: 6px;
  border-radius: 15px;
  background: #ffffff20;
  padding: 3px 9px;
}
.mine .van-cell-group {
  margin-bottom: 0;
  border-radius: 14px;
}
.mine .van-cell-group__title {
  padding: 14px 20px 6px;
  font-weight: 600;
  color: var(--ec-muted);
}
.mine .van-cell {
  color: var(--ec-ink);
  background: var(--ec-surface);
}
.mine .van-cell__value,
.mine .van-cell__left-icon {
  color: var(--ec-brand-text);
}
.choices {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  padding: 10px;
  background: var(--ec-surface);
}
.choices.colors {
  grid-template-columns: repeat(2, 1fr);
}
.choices button {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 42px;
  border: 1px solid var(--ec-border);
  border-radius: 10px;
  color: var(--ec-ink);
  background: var(--ec-surface);
  font-size: 14px;
}
.choices button[aria-pressed="true"] {
  background: var(--ec-brand-soft);
  border-color: var(--ec-brand);
  color: var(--ec-brand-text);
  font-weight: 600;
}
.choices i:not(.van-icon) {
  width: 15px;
  height: 15px;
  border-radius: 50%;
}
.mine .exit {
  margin-top: 14px;
  border: 1px solid #efaaaa;
  background: #fff4f4;
  color: #ba3131;
  border-radius: 12px;
}
</style>
