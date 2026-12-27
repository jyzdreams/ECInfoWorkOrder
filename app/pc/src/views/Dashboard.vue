<script setup lang="ts">
import { route, openEntity, syncDrawer, type Related } from "../navigation";
import { computed, onMounted, ref, type Component } from "vue";
import { ElButton, ElIcon, ElEmpty } from "element-plus";
import { ArrowRight, Refresh } from "@element-plus/icons-vue";
import { type Ledger, money, cents } from "../types/finance";
import Metrics from "../components/Metrics.vue";
import { api } from "../../../shared/api";
import { today } from "../../../shared/field";
import type { Access } from "../types/quotation";
import { t } from "../language";
const props = defineProps<{
  latest: InstanceType<
    typeof import("../components/Inbox.vue").default
  >["latest"];
  unread: number;
  login: string;
  access: Access;
  modules: { key: string; title: string }[];
  icons: Record<string, Component>;
}>();
defineEmits<{
  read: [item: (typeof props.latest)[number]];
  navigate: [key: string, id?: number];
  inbox: [];
}>();
const jobs = computed(() => {
  const a = props.access;
  const permitted = [
    {
      code: "finance",
      path: "finance/ledger",
      title: t("应收余额 (HK$)", "應收餘額 (HK$)"),
      write: a.financeWrite,
    },
    {
      code: "maintenance",
      path: "maintenance-plans",
      title: t("到期未满", "到期未滿"),
      write: a.maintenanceWrite,
    },
    {
      code: "calls",
      title: t("待分流 CALL", "待分流 CALL"),
      path: "calls?status=PENDING_ROUTE",
      write: a.callWrite,
    },
    {
      code: "quotes",
      title: t("待认领报价", "待認領報價"),
      path: "quotations?scope=pool",
      write: a.write,
    },
    {
      code: "tenders",
      title: t("待投标", "待投標"),
      path: "tenders?status=PENDING_BID",
      write: a.tenderWrite,
    },
    {
      code: "warehouse",
      title: t("待核库 MR", "待核庫 MR"),
      path: "mrs?status=PENDING_CHECK",
      write: a.warehouseWrite,
    },
    {
      code: "dispatch",
      title: t("受阻待回排", "受阻待回排"),
      path: "work-orders",
      write: a.dispatchWrite,
    },
  ]
    .filter(
      (j) =>
        (j.write || a.audit) && props.modules.some((m) => m.key === j.code),
    )
    .sort((x, y) => Number(y.write) - Number(x.write));
  // 单一岗位只复用自己的状态查询，不扩展读取权限。
  if (a.tenderWrite && permitted.length < 3) {
    permitted.push(
      {
        code: "tenders:submitted",
        title: t("已投标", "已投標"),
        path: "tenders?status=SUBMITTED",
        write: a.tenderWrite,
      },
      {
        code: "tenders:won",
        title: t("已中标", "已中標"),
        path: "tenders?status=WON",
        write: a.tenderWrite,
      },
    );
  }
  return permitted;
});
type Row = {
  id: number;
  status: string;
  invoiceNo?: string;
  planNo?: string;
  orderNo?: string;
  quoteNo?: string;
  callNo?: string;
  tenderNo?: string;
  mrNo?: string;
  title?: string;
  contractNo?: string;
  customerNameSnap?: string;
};
const due = ref("—");
const results = ref<Record<string, Row[] | null>>({}),
  busy = ref(false);
async function load() {
  busy.value = true;
  try {
    await Promise.all(
      jobs.value.map(async (j) => {
        try {
          if (j.code === "finance") {
            due.value = "—";
            const data = await api<Ledger>(j.path);
            due.value = money(data.outstanding);
            results.value.finance = data.invoices
              .filter((i) => cents(i.totals.balance) > 0n)
              .map((i) => ({
                id: i.original.id,
                status: i.totals.status,
                invoiceNo: i.original.invoiceNo,
                title: "HK$ " + money(i.totals.balance),
              }));
            return;
          }
          let rows = await api<Row[]>(j.path);
          if (j.code === "maintenance")
            rows = rows.filter((r) => r.status === "EXPIRED_INCOMPLETE");
          if (j.code === "dispatch")
            rows = Array.from(
              new Map(
                rows
                  .filter((r) => r.status === "BLOCKED_REQUEUE")
                  .map((r) => [r.id, r]),
              ).values(),
            );
          results.value[j.code] = rows;
        } catch {
          results.value[j.code] = null;
        }
      }),
    );
  } finally {
    busy.value = false;
  }
}
onMounted(load);
const cards = computed(() =>
  jobs.value.map((j) => ({
    ...j,
    count:
      j.code === "finance" ? due.value : (results.value[j.code]?.length ?? "—"),
  })),
);
const todo = computed(() =>
  jobs.value
    .filter((j) => j.code !== "tenders:won")
    .flatMap((j) =>
      (results.value[j.code] || []).slice(0, 3).map((row) => ({ ...j, row })),
    )
    .slice(0, 9),
);
const role = computed(() =>
  props.access.audit
    ? t("系统管理", "系統管理")
    : props.access.registry
      ? t("客户服务", "客戶服務")
      : props.access.tenderWrite
        ? t("标书管理", "標書管理")
        : props.access.write
          ? t("报价管理", "報價管理")
          : props.access.warehouseWrite
            ? t("仓库管理", "倉庫管理")
            : props.access.dispatchWrite
              ? t("派工主管", "派工主管")
              : props.access.completion
                ? t("财务管理", "財務管理")
                : t("业务查看", "業務查看"),
);
</script>
<template>
  <div class="welcome">
    <div>
      <small>{{ today() }} · 香港</small>
      <h2>{{ t("欢迎回来", "歡迎回來") }}，{{ login }}</h2>
      <span>{{ role }}</span>
    </div>
    <el-button :icon="Refresh" :loading="busy" @click="load">{{
      t("刷新", "重新整理")
    }}</el-button>
  </div>
  <div class="work-tools">
    <el-button type="primary" text @click="$emit('inbox')"
      >{{ t("未读通知", "未讀通知") }} · {{ unread }}</el-button
    >
  </div>
  <Metrics
    :items="cards.slice(0, 4)"
    @update:model-value="$emit('navigate', $event.split(':')[0])"
  />
  <div class="desk">
    <section>
      <h3>{{ t("待办事项", "待辦事項") }}</h3>
      <p class="work-note">
        {{
          t(
            "各模块按首批返回数据统计，点击进入对应模块",
            "各模組按首批回傳資料統計，點擊進入對應模組",
          )
        }}
      </p>
      <p
        v-for="j in jobs.filter((x) => results[x.code] === null)"
        :key="j.code"
        role="alert"
      >
        {{ j.title }} · {{ t("读取失败，请刷新", "讀取失敗，請重新整理") }}
      </p>
      <el-empty
        v-if="!todo.length && !busy"
        :description="t('暂无待办', '暫無待辦')"
      />
      <el-button
        text
        class="task"
        v-for="{ row, code, title } in todo"
        :key="code + row.id"
        @click="$emit('navigate', code.split(':')[0], row.id)"
        ><em>{{ title }}</em>
        <div class="reference">
          <b>{{
            row.invoiceNo ||
            row.planNo ||
            row.callNo ||
            row.quoteNo ||
            row.tenderNo ||
            row.mrNo ||
            row.orderNo
          }}</b><span>{{
            row.title || row.customerNameSnap || row.contractNo
          }}</span>
        </div>
        <el-icon><ArrowRight /></el-icon
      ></el-button>
    </section>
    <section>
      <h3>{{ t("快捷操作", "快捷操作") }}</h3>
      <el-button
        v-if="access.callWrite"
        @click="openEntity('calls', undefined, 'new')"
        >新建 CALL</el-button
      >
      <el-button
        v-if="access.write"
        @click="openEntity('quotes', undefined, 'new')"
        >{{ t("新建报价", "新增報價") }}</el-button
      >
      <el-button
        v-if="access.tenderWrite"
        @click="openEntity('tenders', undefined, 'new')"
        >{{ t("新建标书", "新增標書") }}</el-button
      >
      <el-button
        v-if="access.dispatchWrite"
        @click="openEntity('dispatch', undefined, 'cm')"
        >CM 直派</el-button
      >
      <el-button
        v-if="access.warehouseWrite"
        @click="openEntity('warehouse')"
        >{{ t("核对备料", "核對備料") }}</el-button
      >
      <el-button
        v-if="access.financeWrite"
        @click="openEntity('finance', undefined, 'payments')"
        >{{ t("核对收款", "核對收款") }}</el-button
      >
      <h3 style="margin-top: 24px">{{ t("最新未读通知", "最新未讀通知") }}</h3>
      <p v-if="!latest.length">{{ t("暂无未读通知", "暫無未讀通知") }}</p>
      <el-button
        class="news"
        text
        v-for="n in latest"
        :key="n.id"
        @click="$emit('read', n)"
        >{{ n.title }} · {{ n.body }}</el-button
      >
    </section>
  </div>
</template>
<style scoped>
.desk .el-button.task + .task,
.desk .el-button.news + .news {
  margin-left: 0;
}
.reference {
  text-align: left;
  min-width: 0;
}
.reference b,
.reference span {
  display: block;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.reference b {
  font-family: ui-monospace, monospace;
}
.welcome .el-button {
  color: #10433e;
  background: white;
}
.news {
  margin: 0;
  width: 100%;
  height: auto;
  white-space: normal;
  overflow-wrap: anywhere;
  justify-content: start;
  text-align: left;
}
.welcome {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: linear-gradient(110deg, #10293c, #105f56);
  color: white;
  border-radius: 14px;
  padding: 12px 20px;
  margin-bottom: 18px;
}
.welcome > div {
  display: flex;
  gap: 16px;
  align-items: center;
  flex-wrap: wrap;
}
.welcome h2 {
  margin: 6px 0;
  font-size: 19px;
}
.welcome small,
.welcome span {
  color: #cbece6;
  font-size: 14px;
}
.desk {
  display: grid;
  grid-template-columns: 2fr 1fr;
  gap: 18px;
  align-items: start;
}
h3 {
  margin: 0 0 12px;
}
.task {
  margin: 0;
  width: 100%;
  height: 54px;
  border-bottom: 1px solid var(--ec-border);
  border-radius: 0;
  color: var(--ec-ink);
}
.task :deep(> span) {
  width: 100%;
  display: grid;
  grid-template-columns: 110px minmax(0, 1fr) 18px;
  gap: 14px;
  align-items: center;
}
.task i {
  color: var(--ec-brand-text);
}
.task i:last-child {
  margin-left: auto;
}
.task span span {
  color: var(--ec-muted);
  overflow: hidden;
  text-overflow: ellipsis;
}
em {
  font-style: normal;
  color: var(--ec-brand-text);
  min-width: 96px;
  text-align: left;
}
@media (max-width: 950px) {
  .desk {
    grid-template-columns: 1fr;
  }
  .task b {
    overflow: hidden;
    text-overflow: ellipsis;
  }
}
</style>
