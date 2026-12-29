<script setup lang="ts">
import { t } from "../shared/preferences";
import { computed, ref, onMounted } from "vue";
import { api } from "../shared/api";
import type { Task } from "../shared/field";
import Completion from "./Completion.vue";
const props = defineProps<{ simple: boolean }>();

type Fare = {
  id: number;
  orderId: number;
  prevId?: number;
  createdAt: string;
  amount: number;
  transportMode: string;
  remark?: string;
};
const tab = ref(0),
  busy = ref(false),
  failed = ref(false),
  tasks = ref<Task[]>([]),
  account = ref<{ total: number; history: Fare[] }>({ total: 0, history: [] });
const names = computed<Record<string, string>>(() => ({
  MTR: t("地铁", "地鐵", "Metro"),
  BUS: t("公共交通", "公共交通", "Public transport"),
  TAXI: t("出租车", "的士"),
  VAN: t("公司车", "公司車", "Company car"),
  OTHER: t("步行或其他", "步行或其他", "Walking or other"),
}));
async function refresh() {
  busy.value = true;
  failed.value = false;
  try {
    const [rows, data] = await Promise.all([
      api<Task[]>("dispatches"),
      api<typeof account.value>("travel-expenses/mine"),
    ]);
    const own = rows.filter((r) => ["STARTED", "SUBMITTED"].includes(r.status));
    tasks.value = Array.from(
      new Map(own.map((r) => [r.orderId, r])).values(),
    ).reverse();
    account.value = data;
  } catch {
    failed.value = true;
  } finally {
    busy.value = false;
  }
}
onMounted(refresh);
const pending = computed(
  () =>
    tasks.value.filter(
      (r) => !account.value.history.some((e) => e.orderId === r.orderId),
    ).length,
);
const entries = computed(() =>
  tasks.value
    .map((task) => {
      const history = account.value.history.filter(
        (e) => e.orderId === task.orderId,
      );
      const last = history.filter(
        (e) => !history.some((h) => h.prevId === e.id),
      );
      return { task, history, last };
    })
    .filter(
      (e) =>
        tab.value === 0 ||
        (tab.value === 1 ? !e.history.length : e.history.length),
    ),
);
</script>
<template>
  <section class="travel">
    <header>
      {{ t("本月车资", "本月車資")
      }}<strong>HK$ {{ account.total.toFixed(2) }}</strong>
    </header>
    <h3>
      {{ t("待填报", "待填報", "Pending") }} {{ pending }}
      {{ t("笔", "筆", "fares") }}
    </h3>
    <van-tabs v-model:active="tab" color="var(--ec-brand)"
      ><van-tab :title="t('全部') + ' · ' + tasks.length" /><van-tab
        :title="t('待填报', '待填報') + ' · ' + pending" /><van-tab
        :title="t('已提交') + ' · ' + (tasks.length - pending)"
    /></van-tabs>
    <van-button v-if="failed" @click="refresh">{{
      t("重新加载", "重新載入")
    }}</van-button>
    <p v-else-if="!entries.length && !busy">{{ t("暂无记录", "暫無紀錄") }}</p>
    <article v-for="{ task, history, last } in entries" :key="task.orderId">
      <b>{{ task.customerName }}</b>
      <p>{{ task.orderNo }} · {{ task.startAt?.slice(0, 10) }}</p>
      <p v-for="e in history" :key="e.id" :class="{ old: !last.includes(e) }">
        {{ e.createdAt.slice(0, 10) }} ·
        {{ names[e.transportMode] || t("其他交通方式", "其他交通方式", "Other transport") }} · HK$
        {{ e.amount.toFixed(2) }}
        {{ !last.includes(e) ? t("已修订", "已修訂") : "" }} {{ e.remark }}
      </p>
      <Completion
        expense-only
        :task="task"
        :revision-id="last[0]?.id"
        :simple="simple"
        @saved="refresh"
      />
    </article>
  </section>
</template>
<style scoped>
.travel {
  padding: 14px 14px 80px;
}
header,
article {
  display: block;
  border-radius: 16px;
  padding: 18px;
  margin: 12px 0;
  background: var(--ec-surface);
  color: var(--ec-ink);
  box-shadow: 0 2px 10px #163c3210;
}
header {
  background: linear-gradient(120deg, #10293c, #0f6b5e);
  color: white;
}
strong {
  display: block;
  margin-top: 6px;
  font-size: 28px;
}
p {
  font-size: 14px;
  color: var(--ec-muted);
  overflow-wrap: anywhere;
}
.travel,
article {
  min-width: 0;
  overflow-wrap: anywhere;
}
.old {
  text-decoration: line-through;
}
</style>
