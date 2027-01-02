<script setup lang="ts">
import { route, onPageRefresh } from "../navigation";
import { computed, ref, watch, onMounted } from "vue";
import {
  ElPagination,
  ElButton,
  ElCheckbox,
  ElDialog,
  ElDrawer,
  ElInput,
  ElInputNumber,
  ElMessage,
  ElOption,
  ElSelect,
  ElSwitch,
  ElTable,
  ElTableColumn,
  ElTabs,
  ElTabPane,
  ElTag,
} from "element-plus";
import { api } from "../../../shared/api";
import { simple, t } from "../language";
import CsvExport from "../components/CsvExport.vue";
import DetailDrawerHeader, {
  drawerWidthOf,
  type DrawerSizeMode,
} from "../components/DetailDrawerHeader.vue";
const props = defineProps<{ actor: number }>();
type Dict = {
  id?: number;
  description?: string;
  channel?: string;
  createdAt?: string;
  category: string;
  itemCode: string;
  nameCn: string;
  nameHk: string;
  sortOrder: number;
  enabled: boolean;
};
type User = {
  id?: number;
  employeeNo?: string;
  phone?: string;
  email?: string;
  managerId?: number;
  lastLoginAt?: string;
  employmentStatus: string;
  login: string;
  displayName: string;
  role: string;
  regionCode: string;
  password?: string;
  enabled: boolean;
};
type Data = {
  users: User[];
  dicts: Dict[];
  permissions: string[];
  roles: string[];
  grants: { code: string; permission: string }[];
};
const initialTab = route().tab;
const tab = ref(["dict", "users", "roles"].includes(initialTab || "") ? initialTab! : "dict"),
  data = ref<Data>(),
  busy = ref(false),
  category = ref("REGION"),
  dict = ref<Dict>(),
  user = ref<User>(),
  userEditing = ref(false),
  passwordOnly = ref(false),
  q = ref(""),
  role = ref(""),
  state = ref(""),
  grants = ref<Record<string, string[]>>({});
const categories = computed<Record<string, string>>(() => ({
  REGION: t("区域", "區域"),
  CALL_TYPE: t("CALL 类型", "CALL 類型", "Call types"),
  CALL_CODE: t("CALL 编号", "CALL 編號", "Call codes"),
  QUOTE_CATEGORY: t("报价类别", "報價類別", "Quote categories"),
  TENDER_SOURCE: t("标书来源", "標書來源", "Tender sources"),
  TENDER_STATUS: t("标书状态", "標書狀態", "Tender status"),
  REPLY_METHOD: t("回复方式", "回覆方式", "Reply methods"),
  STATUS_DESC: t("状态说明", "狀態說明", "Status notes"),
  NOTIFY_RULE: t("通知规则", "通知規則", "Notifications"),
}));
const roles = computed<Record<string, string>>(() => ({
  CR: t("客户关系部", "客戶關係部", "CRM"),
  PUR: t("采购部", "採購部", "Purchasing"),
  BOSS: t("管理层", "管理層", "Management"),
  ADMIN: t("管理员", "管理員"),
  CS: t("客服"),
  TECHNICIAN: t("师傅", "師傅"),
  SUPERVISOR: t("主管"),
  FINANCE: t("财务", "財務"),
  QUOTER: t("报价", "報價"),
  TENDER: t("标书", "標書"),
  WAREHOUSE: t("仓管", "倉管"),
}));
const keyword = ref(""),
  roleQuery = ref(""),
  dictSize = ref(10),
  userSize = ref(10);
const states = computed<Record<string, string>>(() => ({
  ACTIVE: t("启用", "啟用", "Active"),
  DISABLED: t("禁用", "禁用", "Disabled"),
  RESIGNED: t("离职", "離職", "Resigned"),
}));
const shownRoles = computed(() =>
  data.value?.roles.filter((r) =>
    (r + roles.value[r])
      .toLowerCase()
      .includes(roleQuery.value.trim().toLowerCase()),
  ),
);
function entries(k: string) {
  return (
    data.value?.dicts.filter(
      (x) =>
        x.category === k &&
        !(k === "REGION" && ["HK", "KLN", "NT"].includes(x.itemCode)) &&
        !(
          k === "CALL_TYPE" &&
          ["REPAIR", "INQUIRY", "COMPLAINT", "OTHER"].includes(x.itemCode)
        ),
    ) || []
  );
}
const items = computed(() =>
  entries(category.value).filter((x) =>
    [x.id, x.nameCn, x.nameHk, x.itemCode]
      .join(" ")
      .toLowerCase()
      .includes(keyword.value.trim().toLowerCase()),
  ),
);
const stats = ref<{
  completed: number;
  processing: number;
  overdue: number;
  satisfaction?: number;
}>();
watch(user, async (u) => {
  stats.value = undefined;
  if (!u?.id) return;
  try {
    const result = await api<NonNullable<typeof stats.value>>(
      "admin/users/" + u.id + "/stats",
    );
    if (user.value === u) stats.value = result;
  } catch (e) {
    ElMessage.error(failure(e));
  }
});
const users = computed(
  () =>
    data.value?.users.filter(
      (x) =>
        (!role.value || x.role === role.value) &&
        (!state.value || x.employmentStatus === state.value) &&
        [x.login, x.displayName, x.phone, x.employeeNo, x.email]
          .join(" ")
          .toLowerCase()
          .includes(q.value.trim().toLowerCase()),
    ) || [],
);
function failure(e: unknown) {
  const labels: Record<string, string> = {
    DUPLICATE_CODE: t("分类内编码已存在", "分類內編碼已存在"),
    LOGIN_EXISTS: t("账号已存在", "帳號已存在"),
    SELF_LOCK: t("不能停用或降级自己", "不能停用或降級自己"),
    PASSWORD_LENGTH: t(
      "密码最少 12 字符，最多 72 字节",
      "密碼最少 12 字元，最多 72 位元組",
    ),
    REGION_REQUIRED: t("请选择区域", "請選擇區域"),
    IMPORT_INVALID: t("数据已变化，请重新预览", "資料已變更，請重新預覽"),
  };
  return (
    labels[(e as { code?: string })?.code || ""] ||
    t("请检查输入或刷新重试", "請檢查輸入或刷新重試")
  );
}
async function load() {
  const d = await api<Data>("admin");
  data.value = d;
  grants.value = Object.fromEntries(
    d.roles.map((code) => [
      code,
      d.grants.filter((x) => x.code === code).map((x) => x.permission),
    ]),
  );
}
onPageRefresh(() =>
  load().catch((e) => {
    ElMessage.error(failure(e));
  }),
);
onMounted(() => load().catch((e) => ElMessage.error(failure(e))));
async function save(
  path: string,
  body: unknown,
  method = "POST",
  keepUser = false,
) {
  if (busy.value) return;
  const keepUserId = keepUser ? user.value?.id : undefined;
  busy.value = true;
  try {
    await api("admin/" + path, method, body);
    dict.value = undefined;
    if (!keepUser) user.value = undefined;
    await load();
    if (keepUserId) {
      const updated = data.value?.users.find((item) => item.id === keepUserId);
      user.value = updated ? { ...updated, password: "" } : undefined;
    }
    ElMessage.success(t("已保存", "已儲存"));
  } catch (e) {
    ElMessage.error(failure(e));
  } finally {
    busy.value = false;
  }
}
const activeRole = ref("CS");
const permissionNames = computed<Record<string, string>>(() => ({
  "admin.manage": t("系统设置管理", "系統設定管理"),
  "audit.read": t("审计日志查看", "審計日誌查看"),
  "calls.read": t("CALL 查看", "CALL 查看", "View calls"),
  "calls.write": t("CALL 受理", "CALL 受理", "Handle calls"),
  "changes.read": t("异常变更查看", "異常變更查看"),
  "changes.review": t("异常变更审批", "異常變更審批"),
  "changes.write": t("异常变更申请", "異常變更申請"),
  "contracts.read": t("合同查看", "合同查看", "View contracts"),
  "contracts.search": t("合同搜索", "合同搜尋"),
  "contracts.write": t("合同维护", "合同維護"),
  "dispatch.read": t("派工查看", "派工查看", "View dispatch"),
  "dispatch.write": t("派工管理", "派工管理", "Manage dispatch"),
  "field.execute": t("现场作业", "現場作業"),
  "field.reports": t("现场报告查看", "現場報告查看"),
  "finance.read": t("财务查看", "財務查看"),
  "finance.write": t("财务管理", "財務管理"),
  "maintenance.read": t("保养查看", "保養查看"),
  "maintenance.write": t("保养管理", "保養管理"),
  "quotes.read": t("报价查看", "報價查看"),
  "quotes.write": t("报价管理", "報價管理"),
  "reports.read": t("报表查看", "報表查看"),
  "tenders.read": t("标书查看", "標書查看"),
  "tenders.write": t("标书管理", "標書管理"),
  "warehouse.issue": t("仓库发料", "倉庫發料"),
  "warehouse.manual": t("手工材料申请", "手工材料申請"),
  "warehouse.read": t("仓库查看", "倉庫查看"),
  "warehouse.release": t("材料放行", "材料放行", "Release stock"),
  "warehouse.write": t("仓库管理", "倉庫管理"),
}));
const dictPage = ref(1),
  userPage = ref(1),
  userTab = ref("account"),
  dictDrawerSize = ref<DrawerSizeMode>("default"),
  userDrawerSize = ref<DrawerSizeMode>("default");
const dictDrawerWidth = computed(() =>
  drawerWidthOf(dictDrawerSize.value, "min(450px,96vw)"),
);
const userDrawerWidth = computed(() =>
  drawerWidthOf(userDrawerSize.value, "min(460px,96vw)"),
);
function nextDrawerSize(size: DrawerSizeMode): DrawerSizeMode {
  return size === "default"
    ? "threeQuarter"
    : size === "threeQuarter"
      ? "full"
      : "default";
}
function cycleDictDrawerSize() {
  dictDrawerSize.value = nextDrawerSize(dictDrawerSize.value);
}
function cycleUserDrawerSize() {
  userDrawerSize.value = nextDrawerSize(userDrawerSize.value);
}
watch([category, tab, keyword, dictSize], () => (dictPage.value = 1));
watch([q, role, state, tab, userSize], () => (userPage.value = 1));
watch(user, () => (userTab.value = "account"));
function createUser() {
  user.value = {
    employmentStatus: "ACTIVE",
    login: "",
    displayName: "",
    role: "CS",
    regionCode: "",
    enabled: true,
    password: "",
  };
  userEditing.value = true;
  passwordOnly.value = false;
}
function openUser(row: User) {
  user.value = { ...row, password: "" };
  userEditing.value = false;
  passwordOnly.value = false;
}
function editUser(resetPassword = false) {
  if (!user.value) return;
  user.value = { ...user.value, password: "" };
  userEditing.value = true;
  passwordOnly.value = resetPassword;
  userTab.value = "account";
}
function closeUser() {
  user.value = undefined;
  userEditing.value = false;
  passwordOnly.value = false;
}
function toggleUserEnabled() {
  const current = user.value;
  if (!current?.id || current.id === props.actor) return;
  const enabled = !current.enabled;
  void save(
    "users",
    {
      ...current,
      password: "",
      enabled,
      employmentStatus: enabled ? "ACTIVE" : "DISABLED",
    },
    "POST",
    true,
  );
}
const requiredRegion = computed(() =>
  ["SUPERVISOR", "TECHNICIAN"].includes(user.value?.role || ""),
);
function legacyRegionName(code: string) {
  return (
    {
      HK: "香港",
      KLN: "九龙",
      NT: "新界",
    }[code] || code
  );
}
const regions = computed(() => {
  const legacy = ["HK", "KLN", "NT"];
  const options = (data.value?.dicts || [])
    .filter((d) => d.category === "REGION" && d.enabled)
    .map((d) => ({
      value: legacy.includes(d.itemCode) ? d.itemCode : d.nameHk,
      label:
        d.nameCn ||
        d.nameHk ||
        (/^[1-8]區$/.test(d.nameHk) ? "第" + d.nameHk[0] + "区" : d.itemCode),
    }));
  for (const key of legacy)
    if (user.value?.regionCode === key && !options.some((x) => x.value === key))
      options.push({ value: key, label: legacyRegionName(key) });
  return options;
});
function regionName(code?: string) {
  if (!code) return "—";
  return (
    legacyRegionName(code) !== code
      ? legacyRegionName(code)
      : regions.value.find((region) => region.value === code)?.label || code
  );
}
function displayUserName(name?: string) {
  if (!name || !simple.value) return name || "";
  const names: Record<string, string> = {
    系統管理員: "系统管理员",
    標書專員: "标书专员",
    財務會計: "财务会计",
    客戶服務: "客户服务",
    陳主管: "陈主管",
    報價員: "报价员",
    採購部: "采购部",
  };
  return names[name] || name;
}
function dictionaryDescription(row: Dict) {
  if (!simple.value) return row.description || "—";
  const descriptions: Record<string, string> = {
    用於分派和統計: "用于分派和统计",
    港鐵: "港铁",
    機電署: "机电署",
    建築署: "建筑署",
    軟件組: "软件组",
    電動車充電組: "电动车充电组",
    "保養-HTCL": "保养-HTCL",
    保養類別: "保养类别",
    工程類別: "工程类别",
    保養加工程類別: "保养加工程类别",
    分派後提醒師傅: "分派后提醒师傅",
    "進入待分派後提醒 Team Leader": "进入待分派后提醒 Team Leader",
    "師傅提交後提醒 TL / 主管": "师傅提交后提醒 TL / 主管",
    透過電子郵件接收標書: "通过电子邮件接收标书",
    透過電話接收標書: "通过电话接收标书",
    透過傳真接收標書: "通过传真接收标书",
    透過郵寄接收標書: "通过邮寄接收标书",
    專人遞送標書: "专人递送标书",
    透過電子郵件回標: "通过电子邮件回标",
    透過電話回標: "通过电话回标",
    透過傳真回標: "通过传真回标",
    透過郵寄回標: "通过邮寄回标",
    專人遞送回標: "专人递送回标",
    尚未投標: "尚未投标",
    已提交標書: "已提交标书",
    已中標: "已中标",
    未中標: "未中标",
    已取消投標: "已取消投标",
    決定不參與投標: "决定不参与投标",
    工單流程狀態: "工单流程状态",
    系統內提醒: "系统内提醒",
  };
  const description = row.description || "";
  const translated = descriptions[description];
  return translated || description || "—";
}
const effective = computed(
  () =>
    data.value?.grants
      .filter((g) => g.code === user.value?.role)
      .map((g) => permissionNames.value[g.permission] || g.permission) || [],
);
function formatDateTime(value?: string) {
  return value?.replace("T", " ").slice(0, 16) || "—";
}
const emitSection = defineEmits<{ section: [name: string] }>();
watch(tab, (value) => emitSection("section", value), { immediate: true });
</script>
<template>
  <section class="work-list settings">
    <div v-if="tab === 'dict'" class="dictionary">
      <nav>
        <el-button
          v-for="(n, k) in categories"
          :type="category === k ? 'primary' : 'default'"
          @click="
            category = k;
            keyword = '';
          "
          >{{ n }}
          <el-tag size="small" style="margin-left: 6px">{{
            entries(k).length
          }}</el-tag></el-button
        >
      </nav>
      <div>
      <div class="work-actions settings-actions">
        <CsvExport
          :rows="items"
          name="字典"
          columns="编码=itemCode 简体=nameCn 繁体=nameHk 说明=description 渠道=channel 启用=enabled 时间=createdAt"
        />
        <el-button
          type="primary"
          @click="
            dict = {
              category,
              itemCode: '',
              nameCn: '',
              nameHk: '',
              sortOrder: 10,
              enabled: true,
            }
          "
          >{{ t("新增字典项", "新增字典項") }}</el-button
        >
      </div>
        <div class="work-tools">
          <b>{{ categories[category] }} · {{ items.length }}</b
          ><el-input
            v-model="keyword"
            clearable
            style="width: 200px"
            :placeholder="
              t('名称 / 编码 / 编号', '名稱 / 編碼 / 編號', 'Name / code / ID')
            "
          /><el-button @click="keyword = ''">{{
            t("重置", "重設", "Reset")
          }}</el-button>
        </div>
        <el-table
          :data="items.slice((dictPage - 1) * dictSize, dictPage * dictSize)"
          ><el-table-column :label="t('启用', '啟用')" width="90"
            min-width="95" ><template #default="{ row }"
              ><el-switch
                :model-value="row.enabled"
                :disabled="busy"
                @change="save('dicts', { ...row, enabled: !row.enabled })"
              /></template></el-table-column
          ><el-table-column
            prop="itemCode"
            :label="t('编码', '編碼')"
          min-width="120" /><el-table-column
            prop="nameCn"
            :label="t('简体名称', '簡體名稱')"
          min-width="120" /><el-table-column
            prop="nameHk"
            :label="t('繁体名称', '繁體名稱')"
          min-width="120" /><el-table-column
            :formatter="(row) => dictionaryDescription(row as Dict)"
            show-overflow-tooltip
            :label="t('说明', '說明', 'Description')"
          min-width="120" /><el-table-column
            v-if="category === 'NOTIFY_RULE'"
            prop="channel"
            :label="t('渠道', '渠道', 'Channel')"
          min-width="120" /><el-table-column
            width="146"
            :formatter="(r) => r.createdAt?.replace('T', ' ').slice(0, 16)"
            :label="t('建立时间', '建立時間', 'Created')"
          min-width="150" /><el-table-column
            prop="sortOrder"
            :label="t('排序')"
            width="85"
          min-width="95" /><el-table-column :label="t('操作')" align="right" width="110"
            fixed="right" min-width="110"><template #default="{ row }"
              ><div class="ec-table-actions">
                <el-button type="primary" link @click="dict = { ...row } as Dict">{{
                  t("编辑", "編輯")
                }}</el-button>
              </div></template
            ></el-table-column
          ></el-table
        ><el-pagination
          style="margin-top: 14px"
          v-model:current-page="dictPage"
          :total="items.length"
          v-model:page-size="dictSize"
          :page-sizes="[10, 20, 50]"
          layout="total,sizes,prev,pager,next"
        />
      </div>
    </div>
    <template v-else-if="tab === 'users'"
      ><div class="work-actions settings-actions">
        <CsvExport
          :rows="users"
          name="用户"
          columns="账号=login 姓名=displayName 角色=role 区域=regionCode 启用=enabled"
        />
        <el-button type="primary" @click="createUser">{{
          t("新建用户", "新增用戶")
        }}</el-button>
      </div>
      <div class="work-tools">
        <el-input
          style="width: 220px"
          v-model="q"
          clearable
          :placeholder="
            t(
              '姓名 / 工号 / 电话 / 邮箱',
              '姓名 / 工號 / 電話 / 郵箱',
              'Name / ID / phone / email',
            )
          "
        /><el-select
          v-model="role"
          style="width: 155px"
          clearable
          :placeholder="t('全部角色')"
          ><el-option
            v-for="k in data?.roles"
            :value="k"
            :label="roles[k] || k" /></el-select
        ><el-select
          v-model="state"
          clearable
          style="width: 128px"
          :placeholder="t('全部状态', '全部狀態')"
          ><el-option
            v-for="(n, k) in states"
            :value="k"
            :label="n" /></el-select
        ><el-button @click="q = role = state = ''">{{
          t("重置", "重設", "Reset")
        }}</el-button
        >
      </div>
      <el-table
        :data="users.slice((userPage - 1) * userSize, userPage * userSize)"
        @row-click="(r) => openUser(r as User)"
        ><el-table-column :label="t('状态', '狀態')"
          min-width="105" ><template #default="{ row }"
            ><el-tag :type="row.enabled ? 'success' : 'info'">{{
              states[row.employmentStatus]
            }}</el-tag></template
          ></el-table-column
        ><el-table-column
          min-width="170"
          show-overflow-tooltip
          :label="t('用户', '用戶', 'User')"
          ><template #default="{ row }"
            ><span class="initial" aria-hidden="true">{{ displayUserName(row.displayName)?.[0] }}</span
            >{{ displayUserName(row.displayName) }}<br /><small>{{
              row.email || row.login
            }}</small></template
          ></el-table-column
        ><el-table-column
          prop="employeeNo"
          :label="t('工号', '工號', 'Staff ID')"
        min-width="170" /><el-table-column :label="t('角色')"
          min-width="120" ><template #default="{ row }">{{
            roles[row.role] || row.role
          }}</template></el-table-column
        ><el-table-column
          show-overflow-tooltip
          :label="t('所属区域', '所屬區域')"
          min-width="110" ><template #default="{ row }"
            >{{ regionName(row.regionCode) }}</template
          ></el-table-column
        ><el-table-column
          prop="phone"
          :label="t('电话', '電話', 'Phone')"
        min-width="120" /><el-table-column
          width="155"
          :formatter="
            (r) => r.lastLoginAt?.replace('T', ' ').slice(0, 16) || '—'
          "
          :label="t('最后登录', '最後登錄', 'Last login')"
        min-width="155" /><el-table-column align="right" :label="t('操作')"
          width="130" fixed="right" min-width="130"><template #default="{ row }"
            ><div class="ec-table-actions">
              <el-button link type="primary" @click.stop="openUser(row as User)">{{
                t("详情", "詳情", "Details")
              }}</el-button>
            </div></template
          ></el-table-column
        ></el-table
      ><el-pagination
        style="margin-top: 14px"
        v-model:current-page="userPage"
        :total="users.length"
        v-model:page-size="userSize"
        :page-sizes="[10, 20, 50]"
        layout="total,sizes,prev,pager,next"
    /></template>
    <template v-else-if="tab === 'roles' && data"
      ><div class="work-actions settings-actions">
        <el-button
          type="primary"
          :loading="busy"
          @click="
            save(
              'roles/' + activeRole,
              { permissions: grants[activeRole] },
              'PUT',
            )
          "
          >{{ t("保存权限", "儲存權限") }}</el-button
        >
      </div>
      <div class="work-tools">
        <el-input
          style="width: 180px"
          v-model="roleQuery"
          :placeholder="t('搜索角色', '搜尋角色', 'Search roles')"
        /><el-button @click="roleQuery = ''">{{
          t("重置", "重設", "Reset")
        }}</el-button
        ><span
          >{{ t("用户数量", "用戶數量", "User count") }} ·
          {{ t("选择要调整的角色", "選擇要調整的角色") }}</span
        ><el-select
          style="width: 180px"
          v-model="activeRole"
          :disabled="busy"
          @change="load"
          ><el-option
            v-for="r in data.roles"
            :value="r"
            :label="roles[r] || r" /></el-select
        >
        <div class="role-matrix-legend" :aria-label="t('权限状态说明', '權限狀態說明')">
          <span><i class="permission-box is-checked" />{{ t("已授权", "已授權") }}</span>
          <span><i class="permission-box" />{{ t("未授权", "未授權") }}</span>
          <span>{{ roles[activeRole] || activeRole }} · {{ t("可编辑", "可編輯") }}</span>
        </div>
      </div>
      <el-table
        class="role-matrix"
        :data="
          data.permissions.map((p) => ({ p, label: permissionNames[p] || p }))
        "
        height="580"
        table-layout="fixed"
        ><el-table-column
          fixed="left"
          prop="label"
          :label="t('权限点', '權限點')"
          width="210"
          show-overflow-tooltip min-width="210"/><el-table-column
          v-for="r in shownRoles"
          :key="r"
          width="84"
          align="center"
          min-width="120" ><template #header
            ><div class="role-heading" :title="roles[r] || r">
              <strong>{{ roles[r] || r }}</strong>
              <small>{{ data.users.filter((u) => u.role === r).length }} {{ t("人", "人") }}</small>
              <small :class="{ editable: r === activeRole }">{{
                r === activeRole ? t("可编辑", "可編輯") : t("只读", "唯讀")
              }}</small>
            </div></template
          ><template #default="{ row }"
            ><el-checkbox
              class="role-permission"
              :model-value="grants[r]?.includes(row.p)"
              @change="
                (checked) => {
                  grants[r] = checked
                    ? [...grants[r], row.p]
                    : grants[r].filter((p) => p !== row.p);
                }
              "
              :aria-label="
                (roles[r] || r) + ' · ' + row.label + ' · ' +
                (grants[r]?.includes(row.p) ? t('已授权', '已授權') : t('未授权', '未授權')) + ' · ' +
                (r === activeRole && row.p !== 'admin.manage' && !(r === 'ADMIN' && row.p === 'finance.write')
                  ? t('可编辑', '可編輯')
                  : t('只读', '唯讀'))
              "
              :disabled="
                busy ||
                r !== activeRole ||
                row.p === 'admin.manage' ||
                (r === 'ADMIN' && row.p === 'finance.write')
              " /></template></el-table-column></el-table
    ></template>
    <el-drawer
      :model-value="!!dict"
      @close="dict = undefined"
      :size="dictDrawerWidth"
      :title="t('字典项', '字典項')"
      ><template #header>
        <DetailDrawerHeader
          :title="dict ? t('字典项', '字典項') + ' · ' + dict.itemCode : ''"
          :subtitle="dict ? [categories[dict.category], dict.nameCn, dict.nameHk].filter(Boolean).join(' · ') : ''"
          :status="dict ? (dict.enabled ? t('启用', '啟用') : t('停用', '停用')) : ''"
          :size-mode="dictDrawerSize"
          :show-size-toggle="!!dict"
          @cycle-size="cycleDictDrawerSize"
        />
      </template><form
        v-if="dict"
        class="edit-settings"
        @submit.prevent="save('dicts', dict)"
      >
        <label
          >{{ t("编码", "編碼")
          }}<el-input
            v-model.trim="dict.itemCode"
            :disabled="!!dict.id"
            required
            maxlength="60" /></label
        ><label
          >{{ t("简体名称", "簡體名稱")
          }}<el-input
            required
            v-model.trim="dict.nameCn"
            maxlength="100" /></label
        ><label
          >{{ t("繁体名称", "繁體名稱")
          }}<el-input
            required
            v-model.trim="dict.nameHk"
            maxlength="100" /></label
        ><label
          >{{ t("说明", "說明", "Description")
          }}<el-input
            type="textarea"
            maxlength="500"
            v-model="dict.description" /></label
        ><label v-if="dict.category === 'NOTIFY_RULE'"
          >{{ t("渠道", "渠道", "Channel")
          }}<el-input maxlength="80" v-model="dict.channel" /></label
        ><label
          >{{ t("排序") }}
          <el-input-number :precision="0" v-model="dict.sortOrder" /></label
        ><label
          >{{ t("启用", "啟用") }} <el-switch v-model="dict.enabled" /></label
        ><el-button type="primary" native-type="submit" :loading="busy">{{
          t("保存", "儲存")
        }}</el-button>
      </form></el-drawer
    >
    <el-drawer
      :model-value="!!user"
      @close="closeUser"
      :title="
        !user?.id
          ? t('新增用户', '新增用戶')
          : userEditing && passwordOnly
            ? t('重置密码', '重設密碼')
            : userEditing
              ? t('编辑用户', '編輯用戶')
              : t('用户详情', '用戶詳情')
      "
      :size="userDrawerWidth"
      class="settings-user-drawer"
      ><template #header>
        <DetailDrawerHeader
          :title="!user?.id ? t('新增用户', '新增用戶') : userEditing && passwordOnly ? t('重置密码', '重設密碼') : userEditing ? t('编辑用户', '編輯用戶') : displayUserName(user?.displayName)"
          :subtitle="user?.id ? user.login : ''"
          :status="user?.id ? states[user.employmentStatus] || user.employmentStatus : ''"
          :size-mode="userDrawerSize"
          :show-size-toggle="!!user"
          @cycle-size="cycleUserDrawerSize"
        />
      </template><el-tabs v-if="user" v-model="userTab"
        ><el-tab-pane
          name="account"
          :label="t('基本信息', '基本信息', 'Account')"
          ><div v-if="!userEditing" class="user-summary">
            <div class="user-details">
              <div><span>{{ t("角色", "角色") }}</span><strong>{{ roles[user.role] || user.role }}</strong></div>
              <div><span>{{ t("所属区域", "所屬區域") }}</span><strong>{{ regionName(user.regionCode) }}</strong></div>
              <div><span>{{ t("工号", "工號") }}</span><strong>{{ user.employeeNo || "—" }}</strong></div>
              <div><span>{{ t("手机号", "手機號") }}</span><strong>{{ user.phone || "—" }}</strong></div>
              <div><span>{{ t("邮箱", "電郵") }}</span><strong>{{ user.email || "—" }}</strong></div>
              <div><span>{{ t("直属主管", "直屬主管") }}</span><strong>{{ displayUserName(data?.users.find((item) => item.id === user?.managerId)?.displayName) || "—" }}</strong></div>
              <div><span>{{ t("最后登录", "最後登錄") }}</span><strong>{{ formatDateTime(user.lastLoginAt) }}</strong></div>
            </div>
          </div>
          <form
            v-else
            id="user-form"
            class="edit-settings"
            @submit.prevent="
              (passwordOnly || !requiredRegion || user.regionCode) &&
                save('users', user)
            "
          >
            <template v-if="!passwordOnly">
              <label class="required-field">
                {{ t("账号", "帳號") }}
                <span v-if="!user.id" class="required-mark" aria-hidden="true">*</span>
                <el-input v-model.trim="user.login" :disabled="!!user.id" required maxlength="80" />
              </label>
              <label class="required-field">
                {{ t("真实姓名", "真實姓名") }}
                <span v-if="!user.id" class="required-mark" aria-hidden="true">*</span>
                <el-input v-model.trim="user.displayName" required maxlength="80" />
              </label>
              <label>{{ t("工号", "工號", "Staff ID") }}<el-input maxlength="40" v-model.trim="user.employeeNo" /></label>
              <label>{{ t("手机号", "手機號", "Mobile") }}<el-input maxlength="40" v-model.trim="user.phone" /></label>
              <label>{{ t("邮箱", "郵箱", "Email") }}<el-input type="email" maxlength="160" v-model.trim="user.email" /></label>
              <label>{{ t("直属主管", "直屬主管", "Manager") }}
                <el-select clearable filterable v-model="user.managerId">
                  <el-option v-for="u in data?.users.filter((x) => x.id !== user?.id && x.enabled)" :value="u.id!" :label="displayUserName(u.displayName)" />
                </el-select>
              </label>
              <label class="required-field">
                {{ t("角色", "角色") }}
                <span v-if="!user.id" class="required-mark" aria-hidden="true">*</span>
                <el-select v-model="user.role" :disabled="user.id === props.actor" :required="!user.id">
                  <el-option v-for="r in data?.roles" :value="r" :label="roles[r] || r" />
                </el-select>
              </label>
              <label class="required-field">
                {{ t("所属区域", "所屬區域") }}
                <span v-if="requiredRegion" class="required-mark" aria-hidden="true">*</span>
                <el-select clearable filterable v-model="user.regionCode">
                  <el-option v-for="r in regions" :label="r.label" :value="r.value" />
                </el-select>
                <small v-if="requiredRegion && !user.regionCode" class="field-error">{{ t("请选择区域", "請選擇區域") }}</small>
              </label>
              <label>{{ t("状态", "狀態") }}
                <el-select v-model="user.employmentStatus" :disabled="user.id === props.actor" @change="user.enabled = user.employmentStatus === 'ACTIVE'">
                  <el-option v-for="(n, k) in states" :value="k" :label="n" />
                </el-select>
              </label>
            </template>
            <label v-if="passwordOnly || !user.id" class="required-field">
              {{ passwordOnly ? t("新密码", "新密碼") : t("初始密码", "初始密碼") }}
              <span class="required-mark" aria-hidden="true">*</span>
              <el-input
                type="password"
                autocomplete="new-password"
                required
                minlength="12"
                v-model="user.password"
                :placeholder="t('至少 12 字符，最多 72 字节', '至少 12 字元，最多 72 位元組')"
              />
            </label>
          </form></el-tab-pane
        ><el-tab-pane
          v-if="user.id"
          name="permissions"
          :label="t('权限信息', '權限信息', 'Permissions')"
          ><h3>{{ roles[user.role] }}</h3>
          <p v-if="!user.enabled">{{ t("停用") }}</p>
          <template v-else
            ><p v-for="permission in effective" :key="permission">
              {{ permission }}
            </p></template
          ></el-tab-pane
        ><el-tab-pane
          v-if="user.id"
          name="stats"
          :label="t('工作统计', '工作統計', 'Work stats')"
          ><template v-if="stats"
            ><p>
              {{ t("本月完成", "本月完成", "Completed this month") }} ·
              {{ stats.completed }}
            </p>
            <p>
              {{ t("处理中", "處理中", "In progress") }} ·
              {{ stats.processing }}
            </p>
            <p>{{ t("超时", "超時", "Overdue") }} · {{ stats.overdue }}</p>
            <p>
              {{ t("满意度", "滿意度", "Satisfaction") }} ·
              {{ stats.satisfaction == null ? "—" : stats.satisfaction + "%" }}
            </p></template
          ></el-tab-pane
        ></el-tabs
      ><template #footer>
        <template v-if="user">
          <template v-if="userEditing">
            <el-button :loading="busy" native-type="submit" form="user-form" type="primary">{{
              passwordOnly ? t("重置密码", "重設密碼") : user.id ? t("保存用户", "儲存用戶") : t("建立用户", "建立用戶")
            }}</el-button>
          </template>
          <template v-else-if="user.id">
            <el-button v-if="user.id !== props.actor" :disabled="busy" @click="toggleUserEnabled">{{
              user.enabled ? t("停用用户", "停用用戶") : t("启用用户", "啟用用戶")
            }}</el-button>
            <el-button :disabled="busy" @click="editUser(true)">{{ t("重置密码", "重設密碼") }}</el-button>
            <el-button type="primary" :disabled="busy" @click="editUser()">{{ t("编辑", "編輯") }}</el-button>
          </template>
        </template>
      </template></el-drawer
    >
  </section>
</template>
<style scoped>
.dictionary {
  display: grid;
  grid-template-columns: 170px minmax(0, 1fr);
  gap: 22px;
}
.dictionary nav,
.edit-settings {
  display: grid;
  gap: 12px;
  align-content: start;
}
.dictionary nav button {
  margin: 0;
  justify-content: start;
  height: 40px;
}
.settings-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-bottom: 12px;
}
.edit-settings {
  line-height: 2;
}
.initial {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  margin-right: 8px;
  border-radius: 50%;
  color: var(--el-color-primary);
  background: var(--el-color-primary-light-9);
  font-weight: 700;
  line-height: 1;
  vertical-align: middle;
}
.settings-user-drawer :deep(.el-drawer__body) {
  padding-bottom: 30px;
}
.required-mark {
  color: var(--el-color-danger);
  font-size: 15px;
  font-weight: 700;
  margin-left: 3px;
}
.role-matrix-legend {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px 12px;
  color: var(--ec-muted);
  font-size: 12px;
}
.role-matrix-legend > span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  white-space: nowrap;
}
.permission-box {
  display: inline-block;
  width: 14px;
  height: 14px;
  border: 1px solid var(--el-border-color);
  border-radius: 3px;
  background: var(--el-fill-color-light);
}
.permission-box.is-checked {
  border-color: var(--el-color-primary);
  background: var(--el-color-primary);
}
.permission-box.is-checked::after {
  display: block;
  width: 4px;
  height: 8px;
  margin: 1px 0 0 4px;
  border: solid #fff;
  border-width: 0 2px 2px 0;
  content: "";
  transform: rotate(45deg);
}
.role-heading {
  display: grid;
  justify-items: center;
  gap: 3px;
  line-height: 1.15;
  overflow: hidden;
  white-space: nowrap;
}
.role-heading strong {
  display: block;
  max-width: 76px;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 12px;
}
.role-heading small {
  color: var(--ec-muted);
  font-size: 10px;
}
.role-heading small.editable {
  color: var(--el-color-primary);
  font-weight: 700;
}
.role-matrix :deep(.el-table__header .cell) {
  padding: 4px 2px;
  white-space: nowrap;
}
.role-matrix :deep(.el-table__body .cell) {
  white-space: nowrap;
}
.role-matrix :deep(.el-checkbox.is-disabled .el-checkbox__inner) {
  opacity: 1;
  border-color: var(--el-border-color);
  background: var(--el-fill-color-light);
}
.role-matrix :deep(.el-checkbox.is-disabled.is-checked .el-checkbox__inner) {
  border-color: var(--el-color-primary);
  background: var(--el-color-primary-light-7);
}
.role-matrix :deep(.el-checkbox.is-disabled.is-checked .el-checkbox__inner::after) {
  border-color: var(--el-color-primary);
}
.user-summary {
  display: grid;
  gap: 18px;
}
.user-details {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 14px;
}
.user-details > div {
  display: grid;
  gap: 4px;
  min-width: 0;
  padding: 11px 2px;
  border-bottom: 1px solid var(--el-border-color-lighter);
}
.user-details span,
.field-error {
  color: var(--ec-muted);
  font-size: 12px;
}
.user-details strong {
  overflow-wrap: anywhere;
  font-weight: 600;
}
.field-error {
  color: var(--el-color-danger);
}
.upload {
  padding: 30px;
  border: 1px dashed var(--el-border-color);
  background: var(--el-fill-color-light);
  border-radius: 10px;
  margin: 20px 0;
}
</style>
