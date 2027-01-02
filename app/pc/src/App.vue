<script setup lang="ts">
import ecLogo from "../../shared/logo_ecinfo.svg";
import {
  ElConfigProvider,
  ElButton,
  ElForm,
  ElInput,
  ElFormItem,
  ElLoading,
  ElTag,
} from "element-plus";
import cn from "element-plus/es/locale/lang/zh-cn";
import hk from "element-plus/es/locale/lang/zh-tw";
import { computed, nextTick, ref, watch, type Component } from "vue";
import { onMounted, onUnmounted } from "vue";
import { ElDrawer, ElMessage } from "element-plus";
import {
  openEntity,
  requestPageRefresh,
  route,
  warehouseMrApplicationTitle,
  type Related,
} from "./navigation";
import Inbox from "./components/Inbox.vue";
import Dashboard from "./views/Dashboard.vue";
import Tenders from "./views/Tenders.vue";
import Calls from "./views/Calls.vue";
import { api, pendingRequests, requestLoading } from "../../shared/api";

import Registry from "./views/Registry.vue";
import { simple, t } from "./language";
import { useSession } from "../../shared/useSession";
import EntityDrawerStack from "./components/EntityDrawerStack.vue";
import DetailDrawerHeader, {
  drawerWidthOf,
  type DrawerSizeMode,
} from "./components/DetailDrawerHeader.vue";
import Settings from "./views/Settings.vue";
import FieldReports from "./views/FieldReports.vue";
import Warehouse from "./views/Warehouse.vue";
import Reports from "./views/Reports.vue";
import Finance from "./views/Finance.vue";
import Maintenance from "./views/Maintenance.vue";
import Dispatch from "./views/Dispatch.vue";
import Quotes from "./views/Quotes.vue";
import type { Access } from "./types/quotation";
const access = ref<Access>(),
  page = ref(""),
  writable = ref(false),
  ready = ref(false);
const vLoading = ElLoading.directive;
const { login, password, active, failed, busy, submit, logout } = useSession();
const routeLoading = ref(false);
let routeLoadingShowTimer: ReturnType<typeof setTimeout> | undefined;
let routeLoadingIdleTimer: ReturnType<typeof setTimeout> | undefined;
let routeLoadingActive = false;
function clearRouteLoadingTimers() {
  clearTimeout(routeLoadingShowTimer);
  clearTimeout(routeLoadingIdleTimer);
  routeLoadingShowTimer = undefined;
  routeLoadingIdleTimer = undefined;
}
function stopRouteLoading() {
  clearRouteLoadingTimers();
  routeLoadingActive = false;
  routeLoading.value = false;
}
function showRouteLoadingAfterDelay() {
  if (!routeLoadingActive || routeLoading.value || routeLoadingShowTimer) return;
  routeLoadingShowTimer = setTimeout(() => {
    routeLoadingShowTimer = undefined;
    if (routeLoadingActive && pendingRequests.value > 0)
      routeLoading.value = true;
  }, 120);
}
function stopRouteLoadingAfterIdle() {
  clearTimeout(routeLoadingIdleTimer);
  routeLoadingIdleTimer = setTimeout(stopRouteLoading, 180);
}
function startRouteLoading() {
  const wasVisible = routeLoading.value;
  clearRouteLoadingTimers();
  routeLoadingActive = true;
  routeLoading.value = wasVisible;
  if (pendingRequests.value > 0) showRouteLoadingAfterDelay();
  else {
    routeLoadingIdleTimer = setTimeout(() => {
      routeLoadingIdleTimer = undefined;
      if (!routeLoadingActive) return;
      if (pendingRequests.value > 0) showRouteLoadingAfterDelay();
      else stopRouteLoading();
    }, 0);
  }
}
watch(
  [active, ready, page],
  ([logged, initialized, currentPage], [wasLogged, wasInitialized, previousPage]) => {
    if (!logged || !initialized || !currentPage) {
      stopRouteLoading();
      return;
    }
    if (!wasLogged || !wasInitialized || currentPage !== previousPage)
      startRouteLoading();
  },
  { flush: "post" },
);
watch(pendingRequests, (count) => {
  if (!routeLoadingActive) return;
  if (count > 0) {
    clearTimeout(routeLoadingIdleTimer);
    routeLoadingIdleTimer = undefined;
    showRouteLoadingAfterDelay();
  } else {
    clearTimeout(routeLoadingShowTimer);
    routeLoadingShowTimer = undefined;
    stopRouteLoadingAfterIdle();
  }
});
const initializing = ref(false),
  restoring = ref(false),
  restoreFailed = ref(false);
async function initializeApp() {
  if (initializing.value) return;
  initializing.value = true;
  restoreFailed.value = false;
  ready.value = false;
  page.value = "";
  access.value = undefined;
  writable.value = false;
  try {
    const nextAccess = await api<Access>("quotations/access");
    const nextProfile = await api<Profile>("auth/profile");
    access.value = nextAccess;
    writable.value = nextAccess.registry;
    profile.value = nextProfile;
    ready.value = true;
    sync();
  } catch {
    restoreFailed.value = true;
  } finally {
    initializing.value = false;
  }
}
async function restoreSession() {
  if (restoring.value) return;
  restoring.value = true;
  restoreFailed.value = false;
  try {
    profile.value = await api<Profile>("auth/profile");
    login.value = localStorage.getItem("ec.login") || "";
    active.value = true;
  } catch (error) {
    // A 401 means there is no saved session and the login form is the right next step.
    if (!(error instanceof Error && error.message === "401"))
      restoreFailed.value = true;
  } finally {
    restoring.value = false;
  }
}
async function retryInitialization() {
  if (active.value) await initializeApp();
  else await restoreSession();
}
watch(active, async (logged) => {
  ready.value = false;
  page.value = "";
  access.value = undefined;
  writable.value = false;
  if (logged) {
    if (login.value) localStorage.setItem("ec.login", login.value);
    await initializeApp();
  }
  else {
    localStorage.removeItem("ec.login");
    profile.value = undefined;
    unread.value = 0;
    preview.value = false;
    restoreFailed.value = false;
  }
});
function group(key: string) {
  if (key === "settings") return t("系统设置", "系統設定");
  if (["dashboard", "reports"].includes(key)) return t("总览", "總覽");
  if (["calls", "registry", "tenders", "quotes"].includes(key))
    return t("商机与受理", "商機與受理");
  if (key === "warehouse")
    return t("采购与仓库", "採購與倉庫", "Purchasing & warehouse");
  if (["dispatch", "maintenance", "field-reports"].includes(key))
    return t("现场与工程", "現場與工程", "Field & engineering");
  return t("财务", "財務", "Accounting");
}
const modules = computed(() =>
  [
    { key: "dashboard", title: t("首页", "首頁", "Home"), show: true },
    {
      key: "reports",
      title: t("统计报表", "統計報表", "Reports"),
      show: access.value?.reports,
    },
    {
      key: "registry",
      title: t("客户管理", "客戶管理", "Customers"),
      show: access.value?.registryRead,
    },
    {
      key: "calls",
      title: t("CALL管理", "CALL管理", "Calls"),
      show: access.value?.calls,
    },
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
      title: t("仓库管理", "倉庫管理", "Warehouse"),
      show: access.value?.warehouse,
    },
    {
      key: "dispatch",
      title: t("分派中心", "分派中心", "Dispatch"),
      show: access.value?.dispatch,
    },
    {
      key: "maintenance",
      title: t("保养与 M+P", "保養與 M+P"),
      show: access.value?.maintenance,
    },
    {
      key: "field-reports",
      title: t("报告管理", "報告管理"),
      show: access.value?.fieldReports,
    },
    {
      key: "finance",
      title: t("会计管理", "會計管理", "Accounting"),
      show: access.value?.finance,
    },
    {
      key: "settings",
      title: t("基础设置", "基礎設置", "Settings"),
      show: access.value?.settings,
    },
  ].filter((m) => m.show && roleAllows(m.key)),
);

const roleMenus: Record<string, readonly string[]> = {
  CS: ["dashboard", "registry", "calls", "dispatch", "field-reports"],
  CR: [
    "dashboard",
    "registry",
    "calls",
    "dispatch",
    "quotes",
    "warehouse",
    "provisioning",
    "field-reports",
    "reports",
  ],
  SUPERVISOR: [
    "dashboard",
    "registry",
    "calls",
    "dispatch",
    "maintenance",
    "warehouse",
    "field-reports",
    "reports",
  ],
  TENDER: ["dashboard", "tenders", "quotes", "registry"],
  QUOTER: ["dashboard", "quotes", "warehouse", "registry"],
  PUR: ["dashboard", "warehouse", "provisioning", "reports"],
  WAREHOUSE: ["dashboard", "warehouse"],
  FINANCE: ["dashboard", "finance", "reports"],
  TECH: ["dashboard", "field-reports", "warehouse"],
  TECHNICIAN: ["dashboard", "field-reports", "warehouse"],
};
function roleAllows(key: string) {
  const roles = (profile.value?.roles || "")
    .split(",")
    .map((role) => role.trim().toUpperCase())
    .filter(Boolean);
  if (roles.includes("ADMIN")) return true;
  if (roles.includes("BOSS")) return key !== "settings";
  return roles.some((role) => roleMenus[role]?.includes(key));
}

import "element-plus/theme-chalk/dark/css-vars.css";
import { ElIcon, ElTooltip } from "element-plus";
import {
  DataAnalysis,
  HomeFilled,
  OfficeBuilding,
  Phone,
  DocumentChecked,
  Tickets,
  Box,
  Tools,
  Wallet,
  Calendar,
  Fold,
  Expand,
  Brush,
  ArrowDown,
  Refresh,
  User,
  UserFilled,
  Message,
  Clock,
  Connection,
  SwitchButton,
  Lock,
  Menu,
} from "@element-plus/icons-vue";
const icons: Record<string, typeof Box> = {
  settings: Lock,
  reports: DataAnalysis,
  "field-reports": DocumentChecked,
  dashboard: HomeFilled,
  registry: OfficeBuilding,
  calls: Phone,
  tenders: DocumentChecked,
  quotes: Tickets,
  warehouse: Box,
  maintenance: Tools,
  finance: Wallet,
  dispatch: Calendar,
};
const small = ref(localStorage.getItem("ec-mini") === "1"),
  menu = ref(false);
watch(small, (v) => localStorage.setItem("ec-mini", v ? "1" : "0"));
import {
  ElDropdown,
  ElDropdownMenu,
  ElDropdownItem,
  ElPopover,
  ElAvatar,
} from "element-plus";
import en from "element-plus/es/locale/lang/en";
import { language, theme, palettes } from "../../shared/preferences";
import Languages from "../../shared/Languages.vue";
import type { UserProfile as Profile } from "../../shared/useSession";
const colors = computed(() => ({
  teal: t("EC 深青绿", "EC 深青綠", "EC Teal"),
  slate: t("维港石板蓝", "維港石板藍", "Harbour Slate"),
  warm: t("暖纸护眼", "暖紙護眼", "Warm Paper"),
  dark: t("暮夜深色", "暮夜深色", "Midnight"),
}));
const profile = ref<Profile>(),
  inbox = ref<InstanceType<typeof Inbox>>(),
  unread = ref(0),
  routeKey = ref(0),
  summary = ref<Related>(),
  preview = ref(false);
const summarySize = ref<DrawerSizeMode>("default");
const summaryDrawerSize = computed(() =>
  drawerWidthOf(summarySize.value, "min(720px,96vw)"),
);
function cycleSummarySize() {
  summarySize.value =
    summarySize.value === "default"
      ? "threeQuarter"
      : summarySize.value === "threeQuarter"
        ? "full"
        : "default";
}
const identity = computed(() => {
  const roles: Record<string, string> = {
    CR: t("客户关系部", "客戶關係部", "Customer Relations"),
    PUR: t("采购部", "採購部", "Purchasing"),
    BOSS: t("管理层", "管理層", "Management"),
    ADMIN: t("管理员", "管理員"),
    CS: t("客服"),
    SUPERVISOR: t("主管"),
    TECH: t("师傅", "師傅", "Technician"),
    TECHNICIAN: t("师傅", "師傅", "Technician"),
    TENDER: t("标书", "標書"),
    QUOTER: t("报价", "報價"),
    WAREHOUSE: t("仓库", "倉庫"),
    FINANCE: t("财务", "財務"),
  };
  return [
    profile.value?.roles
      ?.split(",")
      .map((r) => roles[r] || r)
      .join(" / "),
    profile.value?.regionCode || t("未分区", "未分區"),
  ]
    .filter(Boolean)
    .join(" · ");
});
const profileRole = computed(() => identity.value.split(" · ")[0] || "—");
const profileRegion = computed(
  () => profile.value?.regionCode || t("未分区", "未分區", "Unassigned"),
);
const profileAccount = computed(() => {
  const extended = profile.value as
    | (Profile & { account?: string; login?: string; username?: string })
    | undefined;
  const roleAlias = profile.value?.roles?.split(",")[0]?.trim().toLowerCase();
  return login.value || extended?.login || extended?.username || extended?.account || roleAlias || "—";
});
const profileDetails = computed<
  { label: string; value: string; icon: Component; linked?: boolean }[]
>(() => [
  {
    label: t("工号", "工號", "Employee ID"),
    value: profile.value?.employeeNo || "—",
    icon: User,
  },
  {
    label: t("手机", "手機", "Phone"),
    value: profile.value?.phone || "—",
    icon: Phone,
  },
  {
    label: t("电邮", "電郵", "Email"),
    value: profile.value?.email || "—",
    icon: Message,
  },
  {
    label: t("直属主管", "直屬主管", "Manager"),
    value: profile.value?.managerName || "—",
    icon: UserFilled,
  },
  {
    label: t("最后登录", "最後登入", "Last login"),
    value: profile.value?.lastLoginAt?.replace("T", " ").slice(0, 16) || "—",
    icon: Clock,
  },
  {
    label: t("钉钉绑定", "釘釘綁定", "DingTalk"),
    value: profile.value?.dingtalkUserId
      ? t("已绑定", "已綁定", "Linked")
      : t("待对接", "待對接", "Pending"),
    icon: Connection,
    linked: !!profile.value?.dingtalkUserId,
  },
]);
const expanded = ref(""),
  section = ref("");
const sidebarNav = ref<HTMLElement>();
async function toggleSidebarGroup(key: string) {
  const opening = expanded.value !== key;
  expanded.value = opening ? key : "";
  if (!opening) return;
  await nextTick();
  const activeChild = sidebarNav.value?.querySelector<HTMLElement>(
    ".sidebar-subitem[aria-current='page']",
  );
  const groupChildren = sidebarNav.value?.querySelectorAll<HTMLElement>(
    `.sidebar-subitem[data-sidebar-parent="${key}"]`,
  );
  const lastChild = groupChildren?.item((groupChildren.length || 1) - 1);
  const target =
    activeChild?.dataset.sidebarParent === key ? activeChild : lastChild;
  target?.scrollIntoView({ block: "nearest" });
}
const children = computed<Record<string, string[]>>(() => ({
  warehouse: ["stock", "prices", "mr", "po", "kit"],
  settings: ["dict", "users", "roles"],
}));
const titles = computed<Record<string, string>>(() => ({
  sp: t("备货管理", "備貨管理", "Provisioning"),
  stock: t("库存台账", "庫存台賬", "Inventory"),
  prices: t("供应商价目", "供應商價目", "Supplier prices"),
  mr: warehouseMrApplicationTitle(),
  po: t("采购收货", "採購收貨", "Purchasing"),
  kit: t("备料领退", "備料領退", "Kitting & returns"),
  flow: t("出入库流水", "出入庫流水", "Movements"),
  notices: t("通知", "通知", "Notices"),
  invoices: t("已开票", "已開票", "Issued invoices"),
  payments: t("收款记录", "收款記錄", "Payments"),
  profiles: t("客户档案 · 保养合约", "客戶檔案 · 保養合約", "Profiles & plans"),
  periods: t("保养合约", "保養合約", "Service contracts"),
  pending: t("待开票", "待開票", "Pending invoices"),
  red: t("红冲记录", "紅沖記錄", "Reversals"),
  dict: t("字典管理", "字典管理", "Dictionaries"),
  registry: t("客户管理", "客戶管理", "Customers"),
  users: t("用户管理", "用戶管理", "Users"),
  roles: t("角色权限", "角色權限", "Roles"),
}));
function choose(key: string, child?: string) {
  menu.value = false;
  openEntity(
    child === "registry" ? "registry" : key,
    undefined,
    child === "registry" ? undefined : child,
  );
}
async function sync() {
  if (!active.value || !ready.value || !access.value) return;
  const { module, id, tab } = route();
  preview.value = false;
  if (module === "login") {
    history.replaceState(null, "", "#dashboard");
    page.value = "dashboard";
    section.value = "";
    expanded.value = "";
    routeKey.value++;
    return;
  }
  if (module && !modules.value.some((m) => m.key === module)) {
    if (
      access.value.registryRead &&
      roleAllows("registry") &&
      id &&
      ["calls", "quotes"].includes(module) &&
      roleAllows(module) &&
      (module === "calls" ? access.value.calls : access.value.quotes)
    ) {
      try {
        summary.value = await api<Related>(
          "registry-summary/" + module + "/" + id,
        );
        preview.value = !!summary.value;
        page.value = "registry";
        return;
      } catch {}
    }
    ElMessage.warning(t("无权访问此单据", "無權存取此單據"));
    history.replaceState(null, "", "#dashboard");
    page.value = "dashboard";
    return;
  }
  if (module === "warehouse" && tab === "sp" && !roleAllows("provisioning")) {
    history.replaceState(null, "", "#warehouse");
  }
  page.value = module || "dashboard";
  section.value = "";
  expanded.value = children.value[page.value] ? page.value : "";
  routeKey.value++;
}
onMounted(async () => {
  window.addEventListener("hashchange", sync);
  await restoreSession();
});
onUnmounted(() => {
  window.removeEventListener("hashchange", sync);
  stopRouteLoading();
});
watch(active, (v) => {
  if (!v) {
    profile.value = undefined;
    unread.value = 0;
    preview.value = false;
  }
});
const features = computed(() => [
  t("客户档案与合同管理", "客戶檔案與合同管理"),
  t("服务受理与智能派工", "服務受理與智能派工"),
  t("采购备料与库存跟踪", "採購備料與庫存跟蹤"),
  t("现场签交与完工记录", "現場簽交與完工記錄"),
]);
watch(
  () => modules.value.find((m) => m.key === page.value)?.title,
  (title) => {
    document.title = title
      ? "EC · " + title
      : "EC · " + t("工单系统", "工單系統");
  },
  { immediate: true },
);
</script>
<template>
  <el-config-provider :locale="language === 'en' ? en : simple ? cn : hk">
    <main :class="active ? ['workspace', { small, menu }] : 'welcome'">
      <div
        v-if="active && requestLoading"
        class="global-progress"
        role="progressbar"
        :aria-label="t('页面加载中', '頁面載入中', 'Loading page')"
      >
        <span />
      </div>
      <aside v-if="active">
        <strong class="sidebar-brand">
          <svg
            class="sidebar-mark"
            viewBox="0 0 38 38"
            role="img"
            aria-label="EC"
          >
            <rect width="38" height="38" rx="10" fill="#ffffff" />
            <path
              d="M8 10h10v3.5h-6v2h5v3.2h-5v3.8h6V26H8z"
              fill="#0f1e26"
            />
            <path
              class="sidebar-mark-c"
              d="M30 13.6c-1.2-1.4-3-2.2-5-2.2a7.6 7.6 0 1 0 0 15.2c2 0 3.8-.8 5-2.2l-2.5-2.2c-.7.8-1.5 1.2-2.5 1.2a4.4 4.4 0 1 1 0-8.8c1 0 1.8.4 2.5 1.2z"
            />
            <rect x="29.5" y="6.5" width="3.5" height="3.5" rx="1" fill="#2990d0" />
          </svg>
          <span class="sidebar-wordmark">
            <span class="sidebar-brand-name">EC InfoTech</span>
            <small>{{ t("工单管理系统", "工單管理系統", "Work Orders") }}</small>
          </span>
        </strong>
        <nav ref="sidebarNav">
          <template v-for="(m, i) in modules" :key="m.key"
            ><div
              class="group"
              v-if="
                !small && (!i || group(modules[i - 1].key) !== group(m.key))
              "
            >
              {{ group(m.key) }}
            </div>
            <el-popover
              v-if="children[m.key]"
              :disabled="!small"
              :trigger="['hover', 'click']"
              placement="right-start"
              :width="200"
            >
              <template #reference
                ><el-button
                  text
                  :aria-label="m.title"
                  :aria-expanded="expanded === m.key"
                  :aria-current="page === m.key ? 'page' : undefined"
                  @click="toggleSidebarGroup(m.key)"
                  ><el-icon :size="18"><component :is="icons[m.key]" /></el-icon
                  ><b
                    >{{ m.title }} {{ expanded === m.key ? "▴" : "▾" }}</b
                  ></el-button
                ></template
              >
              <el-button
                v-for="c in children[m.key]"
                style="width: 100%; justify-content: flex-start; margin: 0"
                text
                @click="choose(m.key, c)"
                >{{ titles[c] }}</el-button
              >
            </el-popover>
            <el-tooltip
              v-else
              :content="m.title"
              placement="right"
              :disabled="!small"
              ><el-button
                text
                :aria-label="m.title"
                :aria-current="page === m.key ? 'page' : undefined"
                @click="choose(m.key)"
                ><el-icon :size="18"><component :is="icons[m.key]" /></el-icon
                ><b>{{ m.title }}</b></el-button
              ></el-tooltip
            >
            <template v-if="!small && expanded === m.key"
              ><el-button
                text
                v-for="c in children[m.key]"
                class="sidebar-subitem"
                :data-sidebar-parent="m.key"
                style="padding-left: 42px; font-size: 13px; height: 32px"
                :aria-current="section === c ? 'page' : undefined"
                @click="choose(m.key, c)"
                >{{ titles[c] }}</el-button
              ></template
            >
          </template>
        </nav>
        <footer>
          <el-button
            text
            :title="
              small ? t('展开侧栏', '展開側欄') : t('收起侧栏', '收起側欄')
            "
            @click="small = !small"
            ><el-icon :size="18"
              ><component :is="small ? Expand : Fold" /></el-icon
            ><b>{{
              small ? t("展开侧栏", "展開側欄") : t("收起侧栏", "收起側欄")
            }}</b></el-button
          >
        </footer>
      </aside>
      <div v-else class="brand">
        <img :src="ecLogo" alt="Ec InfoTech Limited" />
        <h1>
          {{ t("工程工单智能管理", "工程工單智能管理") }}<br /><span>{{
            t("一站式服务平台", "一站式服務平台")
          }}</span>
        </h1>
        <div v-for="(f, i) in features" :key="i">
          <el-icon :size="20"
            ><component
              :is="
                [OfficeBuilding, Calendar, Box, DocumentChecked][i]
              " /></el-icon
          >{{ f }}
        </div>
        <small>© 2026 EC InfoTech Limited</small>
      </div>
      <header>
        <el-button
          v-if="active"
          class="hamburger"
          :icon="Menu"
          text
          @click="menu = !menu"
        /><strong>{{
          titles[section] || modules.find((m) => m.key === page)?.title
        }}</strong>
        <Inbox v-if="ready" ref="inbox" @count="unread = $event" />
        <el-tooltip
          :content="t('刷新当前页', '重新整理目前頁面', 'Refresh current page')"
          placement="bottom"
        >
          <el-button
            text
            :aria-label="t('刷新当前页', '重新整理目前頁面', 'Refresh current page')"
            @click="requestPageRefresh"
            ><el-icon><Refresh /></el-icon
          ></el-button>
        </el-tooltip>
        <el-dropdown trigger="click" @command="theme = $event">
          <el-button text :aria-label="t('切换主题', '切換主題')"
            ><el-icon><Brush /></el-icon><el-icon><ArrowDown /></el-icon
          ></el-button>
          <template #dropdown
            ><el-dropdown-menu
              ><el-dropdown-item
                v-for="(color, key) in palettes"
                :key="key"
                :command="key"
                ><i class="swatch" :style="{ background: color }" />{{
                  colors[key]
                }}
                {{ theme === key ? "✓" : "" }}</el-dropdown-item
              ></el-dropdown-menu
            ></template
          ></el-dropdown
        >
        <Languages />
        <el-popover
          v-if="ready"
          trigger="click"
          placement="bottom-end"
          :width="300"
          popper-class="profile-popover"
        >
          <template #reference
            ><button class="profile">
              <el-avatar
                :size="34"
                :src="profile?.avatarUrl"
                style="background: var(--ec-brand)"
                >{{
                  (profile?.displayName || login).slice(0, 1)
                }}</el-avatar><span
                >{{ profile?.displayName || login
                }}<small>{{ identity }}</small></span
              ><el-icon><ArrowDown /></el-icon></button
          ></template>
          <div class="profile-card">
            <div class="profile-card-head">
              <el-avatar
                :size="48"
                :src="profile?.avatarUrl"
                class="profile-card-avatar"
                >{{ (profile?.displayName || login).slice(0, 1) }}</el-avatar
              >
              <div class="profile-card-name">
                <strong>{{ profile?.displayName || login }}</strong>
                <div class="profile-card-pills">
                  <span class="profile-pill profile-role-pill">{{ profileRole }}</span>
                  <span class="profile-pill profile-region-pill">{{ profileRegion }}</span>
                </div>
                <small>@{{ profileAccount }}</small>
              </div>
            </div>
            <div class="profile-details">
              <div
                v-for="item in profileDetails"
                :key="item.label"
                class="profile-detail-row"
              >
                <span class="profile-detail-label">
                  <el-icon><component :is="item.icon" /></el-icon>{{ item.label }}
                </span>
                <el-tag
                  v-if="item.linked !== undefined"
                  size="small"
                  round
                  :type="item.linked ? 'success' : 'info'"
                  >{{ item.value }}</el-tag
                >
                <strong v-else>{{ item.value }}</strong>
              </div>
            </div>
            <div class="profile-card-footer">
              <el-button
                class="profile-signout"
                type="danger"
                plain
                :icon="SwitchButton"
                @click="logout"
                >{{ t("退出登录", "登出", "Sign out") }}</el-button
              >
            </div>
          </div>
        </el-popover
        >
      </header>
      <div
        v-loading="active && routeLoading"
        :class="active ? 'workspace-content' : 'welcome-content'"
        element-loading-custom-class="ec-page-loading"
        :element-loading-text="t('页面加载中', '頁面載入中', 'Loading page')"
        :aria-busy="active && routeLoading"
      >
      <p v-if="failed && active" role="alert">
        {{ t("操作失败，请重试", "操作失敗，請重試") }}
      </p>
      <div v-if="restoreFailed" class="restore-error" role="alert">
        <span>{{ t("会话初始化失败，请重试。", "會話初始化失敗，請重試。") }}</span>
        <el-button
          text
          type="primary"
          :loading="initializing || restoring"
          @click="retryInitialization"
        >
          {{ t("重试", "重試", "Retry") }}
        </el-button>
      </div>
      <el-form
        v-if="!active"
        class="signin"
        size="large"
        label-position="top"
        @submit.prevent="submit"
      >
        <small>EC INFOTECH</small>
        <h2>{{ t("账号登录", "帳號登入") }}</h2>
        <p v-if="failed" role="alert">
          {{ t("登录失败，请检查账号和密码", "登入失敗，請檢查帳號和密碼") }}
        </p>
        <el-form-item :label="t('账号', '帳號')"
          ><el-input
            required
            :prefix-icon="User"
            v-model="login"
            autocomplete="username"
            :placeholder="t('请输入账号', '請輸入帳號')"
        /></el-form-item>
        <el-form-item :label="t('密码', '密碼')"
          ><el-input
            required
            :prefix-icon="Lock"
            v-model="password"
            type="password"
            show-password
            autocomplete="current-password"
            :placeholder="t('请输入密码', '請輸入密碼')"
        /></el-form-item>
        <el-button type="primary" native-type="submit" :loading="busy">{{
          t("登录", "登入")
        }}</el-button></el-form
      >
      <Dashboard
        :roles="profile?.roles || ''"
        :latest="inbox?.latest || []"
        @read="inbox?.read($event)"
        :key="routeKey"
        v-else-if="ready && page === 'dashboard' && access"
        :access="access"
        :login="profile?.displayName || login"
        :unread="unread"
        @inbox="inbox?.show()"
        :modules="modules.slice(1)"
        :icons="icons"
        @navigate="openEntity"
      />
      <Reports
        :key="routeKey"
        v-else-if="ready && page === 'reports' && access?.reports"
        :access="access"
      />
      <Settings
        @section="section = $event"
        :key="routeKey"
        v-else-if="ready && page === 'settings' && access?.settings"
        :actor="access.actor"
      /><FieldReports
        :write="access?.dispatchWrite ?? false"
        :key="routeKey"
        v-else-if="ready && page === 'field-reports' && access?.fieldReports"
        :dispatch="access.dispatch"
      /><Finance
        @section="section = $event"
        :key="routeKey"
        v-else-if="ready && page === 'finance' && access?.finance"
        :write="access.financeWrite"
      />
      <Maintenance
        :key="routeKey"
        v-else-if="ready && page === 'maintenance' && access?.maintenance"
        :write="access.maintenanceWrite"
      />
      <Dispatch
        :key="routeKey"
        v-else-if="ready && page === 'dispatch' && access?.dispatch"
        :write="access.dispatchWrite"
        :completion="access.completion"
      />
      <Warehouse
        @section="section = $event"
        :manual="access!.warehouseWrite || access!.dispatchWrite"
        :key="routeKey"
        v-else-if="ready && page === 'warehouse' && access?.warehouse"
        :write="access.warehouseWrite"
      />
      <Tenders
        :key="routeKey"
        v-else-if="ready && page === 'tenders' && access?.tenders"
        :write="access.tenderWrite"
      />
      <Quotes
        :key="routeKey"
        v-else-if="ready && page === 'quotes' && access?.quotes"
        :access="access"
      />
      <Calls
        :key="routeKey"
        v-else-if="ready && page === 'calls' && access?.calls"
        :writable="!!access?.callWrite"
      />
      <Registry
        :key="routeKey"
        v-else-if="ready && page === 'registry' && access?.registryRead"
        :write="writable"
        :can-import="access.settings"
        :can-work-orders="access.dispatch"
      />
      <el-drawer
        v-model="preview"
        :size="summaryDrawerSize"
        ><template #header>
          <DetailDrawerHeader
            :title="summary?.number || ''"
            :subtitle="summary ? [summary.customerName, summary.contractNo].filter(Boolean).join(' · ') : ''"
            :status="summary?.status || ''"
            :size-mode="summarySize"
            @cycle-size="cycleSummarySize"
          />
        </template>
        <p>{{ summary?.customerName }}</p>
        <p>
          {{ t("仅限查看关联摘要", "僅限查看關聯摘要") }}
        </p></el-drawer
      >
      <EntityDrawerStack v-if="active && ready" />
      </div>
    </main></el-config-provider
  >
</template>

<style>
.profile-popover {
  padding: 0 !important;
  border-radius: 12px !important;
  overflow: hidden;
}
.profile-card {
  width: 300px;
  max-width: calc(100vw - 32px);
  color: var(--ec-ink, #24343d);
}
.profile-card-head {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px;
  background: linear-gradient(135deg, var(--ec-brand-soft, #e8f5f2), #f7fbfa);
}
.profile-card-avatar {
  flex: none;
  color: white;
  background: var(--el-color-primary) !important;
  font-size: 20px;
  font-weight: 700;
}
.profile-card-name {
  min-width: 0;
}
.profile-card-name > strong {
  display: block;
  overflow: hidden;
  color: var(--ec-ink, #24343d);
  font-size: 16px;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.profile-card-name > small {
  display: block;
  margin-top: 5px;
  color: var(--ec-muted, #74838b);
  font-size: 12px;
}
.profile-card-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-top: 6px;
}
.profile-pill {
  max-width: 145px;
  padding: 3px 8px;
  border-radius: 999px;
  overflow: hidden;
  font-size: 11px;
  line-height: 1.25;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.profile-role-pill {
  color: var(--ec-brand-text, #17675f);
  background: #d9f0eb;
}
.profile-region-pill {
  color: #49627a;
  background: #e8eef5;
}
.profile-details {
  padding: 7px 16px;
}
.profile-detail-row {
  display: flex;
  min-height: 36px;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  border-bottom: 1px solid var(--ec-border, #e6ebee);
}
.profile-detail-row:last-child {
  border-bottom: 0;
}
.profile-detail-label {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 7px;
  color: var(--ec-muted, #74838b);
  font-size: 12px;
}
.profile-detail-label .el-icon {
  font-size: 14px;
  color: var(--el-color-primary);
}
.profile-detail-row > strong {
  min-width: 0;
  color: var(--ec-ink, #24343d);
  font-size: 12px;
  font-weight: 600;
  overflow-wrap: anywhere;
  text-align: right;
}
.profile-detail-row .el-tag {
  flex: none;
}
.profile-card-footer {
  padding: 12px 16px 15px;
  border-top: 1px solid var(--ec-border, #e6ebee);
}
.profile-signout {
  width: 100%;
  justify-content: center;
  border-radius: 8px;
}
.doc-summary {
  background: var(--ec-brand-soft);
  border-radius: 12px;
  padding: 14px 16px;
  margin-bottom: 18px;
  overflow-wrap: anywhere;
  line-height: 1.6;
}
.doc-summary p {
  margin: 5px 0 0;
}
</style>
<style scoped>
.group {
  font-size: 12px;
  letter-spacing: 1px;
  margin: 12px 13px 4px;
  color: var(--ec-sidebar-text);
  opacity: 0.76;
}
.workspace header {
  gap: 8px;
  flex-wrap: wrap;
}
main {
  max-width: none;
  padding: 0;
}
.welcome {
  display: grid;
  grid-template-columns: 48% 52%;
  min-height: 100dvh;
  align-items: center;
}
.workspace-content {
  min-width: 0;
  min-height: calc(100dvh - 90px);
}
.welcome-content {
  grid-column: 2;
  width: 100%;
  min-width: 0;
  box-sizing: border-box;
}
.global-progress {
  position: fixed;
  z-index: 20;
  top: 0;
  right: 0;
  left: var(--rail, 0px);
  height: 3px;
  overflow: hidden;
  background: color-mix(in srgb, var(--ec-brand) 16%, transparent);
  pointer-events: none;
}
.global-progress span {
  position: absolute;
  top: 0;
  bottom: 0;
  left: -38%;
  width: 38%;
  border-radius: 999px;
  background: linear-gradient(
    90deg,
    transparent,
    var(--el-color-primary),
    transparent
  );
  animation: ec-request-progress 1.2s ease-in-out infinite;
}
@keyframes ec-request-progress {
  0% {
    transform: translateX(0) scaleX(0.82);
  }
  65% {
    transform: translateX(240%) scaleX(1.04);
  }
  100% {
    transform: translateX(365%) scaleX(0.86);
  }
}
.brand {
  align-self: stretch;
  display: flex;
  flex-direction: column;
  align-items: start;
  justify-content: center;
  padding: 8vw;
  color: white;
  position: relative;
  background: linear-gradient(
    135deg,
    #10253a 15%,
    var(--ec-sidebar-bg) 65%,
    var(--ec-brand)
  );
}
.brand img {
  width: min(282px, 100%);
  background: white;
  padding: 14px 18px;
  border-radius: 12px;
}
.brand h1 {
  font-size: clamp(28px, 3vw, 52px);
  line-height: 1.45;
  letter-spacing: 1px;
  margin: 48px 0 32px;
}
.brand h1 span,
.brand i {
  color: #80e3cd;
}
.brand div {
  display: flex;
  align-items: center;
  gap: 15px;
  margin: 11px 0;
}
.brand small {
  position: absolute;
  bottom: 36px;
  color: #bfd0dd;
}
.welcome header {
  position: absolute;
  top: 15px;
  right: 24px;
}
.signin {
  width: min(420px, 90%);
  margin: auto;
  padding: 44px;
  background: var(--ec-surface);
  border-radius: 18px;
  box-shadow: 0 18px 60px #16344712;
  border: 1px solid var(--ec-border);
}
.signin small {
  letter-spacing: 2px;
  color: var(--ec-brand-text);
  font-weight: 700;
}
.signin h2 {
  font-size: 28px;
  margin: 8px 0 30px;
}
.signin .el-button {
  width: 100%;
  margin-top: 12px;
  height: 46px;
}
.workspace {
  --rail: 220px;
  margin-left: var(--rail);
  padding: 0 24px 24px;
}
.small {
  --rail: 64px;
}
aside {
  position: fixed;
  inset: 0 auto 0 0;
  width: var(--rail);
  background: var(--ec-sidebar-bg);
  color: white;
  display: flex;
  flex-direction: column;
  padding: 0 10px;
  z-index: 10;
  overflow: auto;
}
aside strong {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 10px;
  height: 68px;
  padding: 0 10px;
  font-size: 17px;
  border-bottom: 1px solid var(--ec-sidebar-border);
}
.sidebar-brand {
  justify-content: flex-start;
  gap: 10px;
}
.sidebar-mark {
  display: block;
  flex: 0 0 38px;
  width: 38px;
  height: 38px;
}
.sidebar-mark-c {
  fill: var(--el-color-primary);
}
.sidebar-wordmark {
  display: grid;
  gap: 4px;
  min-width: 0;
  line-height: 1;
}
.sidebar-brand-name {
  color: #fff;
  font-size: 15px;
  font-weight: 700;
  letter-spacing: 0.01em;
  white-space: nowrap;
}
.sidebar-wordmark small {
  color: #fff;
  font-size: 11px;
  font-weight: 500;
  line-height: 1.2;
  white-space: nowrap;
}
.restore-error {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 8px 12px;
  color: var(--ec-danger, #c45656);
}
nav {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  scrollbar-width: none;
  -ms-overflow-style: none;
  margin-top: 8px;
  padding-bottom: 24px;
}
nav::-webkit-scrollbar {
  display: none;
}
footer {
  flex-shrink: 0;
  margin-top: auto;
  padding: 10px 0;
  border-top: 1px solid var(--ec-sidebar-border);
}
aside .el-button {
  height: 44px;
  width: 100%;
  justify-content: start;
  margin: 3px 0;
  color: var(--ec-sidebar-text);
  padding: 0 13px;
}
@media (max-height: 950px) {
  aside .el-button {
    height: 34px;
    margin: 1px 0;
  }
  .group {
    margin: 6px 13px 2px;
  }
  footer {
    padding: 5px 0;
  }
}
aside b {
  overflow: hidden;
  text-overflow: ellipsis;
  margin-left: 13px;
  font-weight: 500;
}
aside .el-button.is-text:hover,
aside .el-button.is-text:focus {
  background: var(--ec-sidebar-hover);
}
aside .el-button.is-text[aria-current],
aside .el-button.is-text[aria-current]:hover,
aside .el-button.is-text[aria-current]:focus {
  background: var(--ec-brand) !important;
  color: white !important;
}
.small aside b {
  display: none;
}
.small .sidebar-brand {
  justify-content: center;
  gap: 0;
  padding: 0;
}
.small .sidebar-wordmark {
  display: none;
}
.workspace header {
  height: 68px;
  margin: 0 -24px 22px;
  background: var(--ec-surface);
  padding: 0 24px;
  border-bottom: 1px solid var(--ec-border);
}
header .el-button {
  margin: 0;
}
.hamburger {
  display: none;
}
@media (max-width: 900px) {
  .workspace {
    --rail: 0px;
    margin: 0;
    padding: 0 12px;
  }
  .workspace header {
    margin: 0 -12px 14px;
    padding: 0 8px;
    gap: 0;
  }
  .workspace header strong {
    font-size: 15px;
  }
  .hamburger {
    display: inline-flex;
  }
  aside {
    display: none;
    top: 68px;
    width: 220px;
  }
  .menu aside {
    display: flex;
  }
  .small aside b {
    display: inline;
  }
  .welcome {
    display: flex;
    flex-direction: column;
  }
  .welcome-content {
    width: 100%;
  }
  .brand {
    padding: 22px;
  }
  .brand img {
    width: 160px;
  }
  .brand div,
  .brand small {
    display: none;
  }
  .brand h1 {
    font-size: 24px;
    margin: 22px 0;
  }
  .welcome header {
    position: static;
    margin-left: auto;
  }
  .signin {
    margin: 10px auto;
  }
}
.swatch {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  margin-right: 10px;
  border: 1px solid var(--ec-border);
}
.profile {
  display: flex;
  align-items: center;
  gap: 9px;
  background: transparent;
  border: none;
  color: inherit;
  cursor: pointer;
  text-align: left;
  font-weight: 600;
}
.profile > span:nth-child(2) {
  max-width: 180px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.profile small {
  display: block;
  color: var(--ec-muted);
  font-weight: 400;
  margin-top: 3px;
}
.workspace header strong {
  margin-right: auto;
}
.welcome header {
  display: flex;
  align-items: center;
  gap: 8px;
}
@media (max-width: 900px) {
  .profile > span:nth-child(2) {
    display: none;
  }
}
@media (prefers-reduced-motion: reduce) {
  .global-progress span {
    left: 0;
    width: 100%;
    animation: none;
    opacity: 0.7;
  }
}
</style>
