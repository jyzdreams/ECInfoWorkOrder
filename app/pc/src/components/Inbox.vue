<script setup lang="ts">
import { computed, ref, onMounted, onUnmounted } from "vue";
import {
  ElBadge,
  ElButton,
  ElDrawer,
  ElMessage,
  ElEmpty,
  ElSwitch,
} from "element-plus";
import { Bell } from "@element-plus/icons-vue";
import { api } from "../../../shared/api";
import { t } from "../language";
import { openEntity } from "../navigation";
type Item = {
  id: number;
  eventType: string;
  title: string;
  body: string;
  targetModule: string;
  targetId: number;
  isRead: boolean;
  createdAt: string;
};
const emit = defineEmits<{ count: [value: number] }>();
const visible = ref(false),
  unread = ref(false),
  items = ref<Item[]>([]),
  count = ref(0);
const list = computed(() =>
  items.value.filter((i) => !unread.value || !i.isRead),
);
const titles: Record<string, [string, string, string]> = {
  CALL_QUOTE: ["新报价待认领", "新報價待認領", "New quote to claim"],
  CALL_DISPATCH: ["新派工待处理", "新派工待處理", "New dispatch to handle"],
  WIN: ["报价已中单", "報價已中單", "Quotation won"],
  RELEASE: ["物料已放行", "物料已放行", "Materials released"],
  SR_SUBMIT: ["师傅已交服务单", "師傅已交服務單", "Service report submitted"],
  PAPER_SUBMIT: ["师傅已交完工纸", "師傅已交完工紙", "Completion paper submitted"],
  CHANGE_REQUEST: ["异常申请待处理", "異常申請待處理", "Change request to handle"],
};
function noticeTitle(item: Item) {
  const translation = titles[item.eventType];
  return translation ? t(...translation) : item.title;
}
let seq = 0;
async function load() {
  const n = ++seq;
  try {
    const data = await api<{ items: Item[]; unreadCount: number }>(
      "notifications",
    );
    if (n !== seq) return;
    items.value = data.items;
    count.value = data.unreadCount;
    emit("count", count.value);
  } catch {
    if (visible.value) ElMessage.error(t("通知加载失败", "通知載入失敗"));
  }
}
async function read(item?: Item, jump = false) {
  try {
    if (!item?.isRead)
      await api(
        item ? "notifications/" + item.id + "/read" : "notifications/read-all",
        "POST",
      );
    if (item && jump) {
      visible.value = false;
      if (item.eventType === "CALL_DISPATCH") openEntity("dispatch");
      else openEntity(item.targetModule, item.targetId);
    }
    await load();
  } catch {
    ElMessage.error(t("操作失败", "操作失敗"));
  }
}
function show() {
  visible.value = true;
  load();
}
defineExpose({
  show,
  read,
  latest: computed(() =>
    items.value
      .filter((n) => !n.isRead)
      .slice(0, 5)
      .map((n) => ({
        ...n,
        title: noticeTitle(n),
      })),
  ),
});
let timer: number;
onMounted(() => {
  load();
  timer = window.setInterval(load, 60000);
});
onUnmounted(() => clearInterval(timer));
</script>
<template>
  <el-badge :value="count" :hidden="!count" :max="99"
    ><el-button text :icon="Bell" :aria-label="t('通知')" @click="show"
  /></el-badge>
  <el-drawer
    v-model="visible"
    :title="t('通知中心', '通知中心', 'Notifications')"
    size="min(480px,100vw)"
    append-to-body
    :close-on-press-escape="true"
  >
    <el-switch
      v-model="unread"
      :active-text="t('仅未读', '僅未讀')"
      :inactive-text="t('全部', '全部')"
    />
    <el-button
      text
      type="primary"
      style="float: right"
      :disabled="!count"
      @click="read()"
      >{{ t("全部已读", "全部已讀") }}</el-button
    >
    <el-empty v-if="!list.length" :description="t('暂无通知', '暫無通知')" />
    <div class="notice" v-for="n in list" :key="n.id">
      <el-button
        link
        :type="n.isRead ? 'info' : 'primary'"
        @click="read(n, true)"
        >{{ n.isRead ? "" : "● "
        }}{{
          noticeTitle(n)
        }}
        · {{ n.body }}</el-button
      >
      <p>
        {{ n.createdAt.replace("T", " ").slice(0, 16) }}
        <el-button v-if="!n.isRead" link @click="read(n)">{{
          t("标为已读", "標為已讀")
        }}</el-button>
      </p>
    </div></el-drawer
  >
</template>
<style scoped>
.notice {
  border-top: 1px solid var(--el-border-color-light);
  padding: 18px 0;
  margin-top: 12px;
}
.notice p {
  color: var(--ec-muted);
  font-size: 13px;
  margin: 8px 0 0;
}
.notice p button {
  float: right;
}
</style>
