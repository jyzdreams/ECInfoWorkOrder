<script setup lang="ts">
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
import { t } from "../language";
import { download, templates, readImport } from "../csv";
import CsvExport from "../components/CsvExport.vue";
defineProps<{ actor: number }>();
type Dict = {
  id?: number;
  category: string;
  itemCode: string;
  nameCn: string;
  nameHk: string;
  sortOrder: number;
  enabled: boolean;
};
type User = {
  id?: number;
  login: string;
  displayName: string;
  role: string;
  regionCode: string;
  password?: string;
  enabled: boolean;
};
type Data = {
  imports: {
    createdAt: string;
    operatorName: string;
    kind: string;
    rowCount: string;
  }[];
  users: User[];
  dicts: Dict[];
  permissions: string[];
  roles: string[];
  grants: { code: string; permission: string }[];
};
const tab = ref("dict"),
  data = ref<Data>(),
  busy = ref(false),
  category = ref("REGION"),
  dict = ref<Dict>(),
  user = ref<User>(),
  q = ref(""),
  role = ref(""),
  state = ref(""),
  grants = ref<Record<string, string[]>>({});
const categories = computed<Record<string, string>>(() => ({
  REGION: t("区域", "區域"),
  CUSTOMER: t("客户类型", "客戶類型"),
  CHANNEL: t("CALL 来源", "CALL 來源"),
  CALL_TYPE: t("CALL 类型", "CALL 類型"),
  SYSTEM: t("系统类别", "系統類別"),
  PURPOSE: t("工作目的"),
  TRANSPORT: t("车资交通方式", "車資交通方式"),
  TERMS: t("付款数期", "付款數期"),
  PAYMENT: t("付款方式"),
}));
const roles = computed<Record<string, string>>(() => ({
  ADMIN: t("管理员", "管理員"),
  CS: t("客服"),
  TECHNICIAN: t("师傅", "師傅"),
  SUPERVISOR: t("主管"),
  FINANCE: t("财务", "財務"),
  QUOTER: t("报价", "報價"),
  TENDER: t("标书", "標書"),
  WAREHOUSE: t("仓管", "倉管"),
}));
const items = computed(
  () => data.value?.dicts.filter((x) => x.category === category.value) || [],
);
const users = computed(
  () =>
    data.value?.users.filter(
      (x) =>
        (!role.value || x.role === role.value) &&
        (!state.value || String(x.enabled) === state.value) &&
        (x.login + " " + x.displayName)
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
onMounted(() => load().catch((e) => ElMessage.error(failure(e))));
async function save(path: string, body: unknown, method = "POST") {
  if (busy.value) return;
  busy.value = true;
  try {
    await api("admin/" + path, method, body);
    dict.value = user.value = undefined;
    await load();
    ElMessage.success(t("已保存", "已儲存"));
  } catch (e) {
    ElMessage.error(failure(e));
  } finally {
    busy.value = false;
  }
}
const activeRole = ref("CS");
const type = ref<keyof typeof templates>("customers"),
  fileKey = ref(0),
  batch = ref<Awaited<ReturnType<typeof readImport>>>(),
  checks = ref<{ line: number; error: string }[]>([]),
  error = ref(""),
  filename = ref("");
const valid = computed(() => checks.value.filter((x) => !x.error).length);
function clear() {
  fileKey.value++;
  checks.value = [];
  batch.value = undefined;
  error.value = filename.value = "";
}
async function choose(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0];
  if (!file) return;
  clear();
  filename.value = file.name;
  busy.value = true;
  try {
    const body = await readImport(file, type.value);
    checks.value = await api("admin/import", "POST", body);
    batch.value = body;
  } catch (e) {
    error.value = e instanceof Error && !("code" in e) ? e.message : failure(e);
  } finally {
    busy.value = false;
  }
}
async function confirm() {
  if (!batch.value || busy.value || valid.value !== checks.value.length) return;
  busy.value = true;
  try {
    await api("admin/import?confirm=true", "POST", batch.value);
    ElMessage.success(t("已导入", "已匯入") + " " + valid.value);
    clear();
    await load();
  } catch (e) {
    error.value = failure(e);
  } finally {
    busy.value = false;
  }
}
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
  userTab = ref("account");
watch([category, tab], () => (dictPage.value = 1));
watch([q, role, state, tab], () => (userPage.value = 1));
watch(user, () => (userTab.value = "account"));
const requiredRegion = computed(() =>
  ["SUPERVISOR", "TECHNICIAN"].includes(user.value?.role || ""),
);
const regions = computed(() => {
  const legacy = ["HK", "KLN", "NT"];
  const options = (data.value?.dicts || [])
    .filter((d) => d.category === "REGION" && d.enabled)
    .map((d) => ({
      value: legacy.includes(d.itemCode) ? d.itemCode : d.nameHk,
      label: t(
        d.nameCn,
        d.nameHk,
        /^[1-8]區$/.test(d.nameHk) ? "Area " + d.nameHk[0] : d.itemCode,
      ),
    }));
  for (const key of legacy)
    if (!options.some((x) => x.value === key))
      options.push({ value: key, label: key });
  return options;
});
const effective = computed(
  () =>
    data.value?.grants
      .filter((g) => g.code === user.value?.role)
      .map((g) => permissionNames.value[g.permission] || g.permission) || [],
);
</script>
<template>
  <section class="work-list settings">
    <el-tabs v-model="tab"
      ><el-tab-pane
        name="dict"
        :label="t('字典管理', '字典管理')" /><el-tab-pane
        name="users"
        :label="t('用户管理', '用戶管理')" /><el-tab-pane
        name="roles"
        :label="t('角色权限矩阵', '角色權限矩陣')" /><el-tab-pane
        name="import"
        :label="t('Excel / CSV 导入', 'Excel / CSV 匯入')"
    /></el-tabs>
    <div v-if="tab === 'dict'" class="dictionary">
      <nav>
        <el-button
          v-for="(n, k) in categories"
          :type="category === k ? 'primary' : 'default'"
          @click="category = k"
          >{{ n }}</el-button
        >
      </nav>
      <div>
        <div class="work-tools">
          <b>{{ categories[category] }} · {{ items.length }}</b
          ><el-button
            class="push"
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
        <el-table :data="items.slice((dictPage - 1) * 10, dictPage * 10)"
          ><el-table-column
            prop="itemCode"
            :label="t('编码', '編碼')"
          /><el-table-column
            prop="nameCn"
            :label="t('简体名称', '簡體名稱')"
          /><el-table-column
            prop="nameHk"
            :label="t('繁体名称', '繁體名稱')"
          /><el-table-column
            prop="sortOrder"
            :label="t('排序')"
            width="85"
          /><el-table-column :label="t('启用', '啟用')" width="90"
            ><template #default="{ row }"
              ><el-switch
                :model-value="row.enabled"
                :disabled="busy"
                @change="
                  save('dicts', { ...row, enabled: !row.enabled })
                " /></template></el-table-column
          ><el-table-column :label="t('操作')" align="right" width="85"
            ><template #default="{ row }"
              ><el-button
                type="primary"
                link
                @click="dict = { ...row } as Dict"
                >{{ t("编辑", "編輯") }}</el-button
              ></template
            ></el-table-column
          ></el-table
        ><el-pagination
          style="margin-top: 14px"
          v-model:current-page="dictPage"
          :total="items.length"
          layout="total,prev,pager,next"
        />
      </div>
    </div>
    <template v-else-if="tab === 'users'"
      ><div class="work-tools">
        <el-input
          style="width: 220px"
          v-model="q"
          clearable
          :placeholder="t('账号 / 真实姓名', '帳號 / 真實姓名')"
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
          ><el-option value="true" :label="t('启用', '啟用')" /><el-option
            value="false"
            :label="t('停用')" /></el-select
        ><el-button
          type="primary"
          class="push"
          @click="
            user = {
              login: '',
              displayName: '',
              role: 'CS',
              regionCode: '',
              enabled: true,
              password: '',
            }
          "
          >{{ t("新建用户", "新增用戶") }}</el-button
        >
        <CsvExport
          :rows="users"
          name="用户"
          columns="账号=login 姓名=displayName 角色=role 区域=regionCode 启用=enabled"
        />
      </div>
      <el-table
        :data="users.slice((userPage - 1) * 10, userPage * 10)"
        @row-click="(r) => (user = { ...r, password: '' })"
        ><el-table-column
          prop="login"
          :label="t('账号', '帳號')"
        /><el-table-column :label="t('真实姓名', '真實姓名')"
          ><template #default="{ row }"
            ><span class="initial">{{ row.displayName?.slice(0, 1) }}</span
            >{{ row.displayName }}</template
          ></el-table-column
        ><el-table-column :label="t('角色')"
          ><template #default="{ row }">{{
            roles[row.role] || row.role
          }}</template></el-table-column
        ><el-table-column
          prop="regionCode"
          :label="t('所属区域', '所屬區域')"
        /><el-table-column :label="t('状态', '狀態')"
          ><template #default="{ row }"
            ><el-tag :type="row.enabled ? 'success' : 'info'">{{
              row.enabled ? t("启用", "啟用") : "停用"
            }}</el-tag></template
          ></el-table-column
        ><el-table-column align="right" :label="t('操作')"
          ><template #default
            ><el-button link type="primary">{{
              t("编辑 / 重置密码", "編輯 / 重設密碼")
            }}</el-button></template
          ></el-table-column
        ></el-table
      ><el-pagination
        style="margin-top: 14px"
        v-model:current-page="userPage"
        :total="users.length"
        layout="total,prev,pager,next"
    /></template>
    <template v-else-if="tab === 'roles' && data"
      ><div class="work-tools">
        <span>{{ t("选择要调整的角色", "選擇要調整的角色") }}</span><el-select
          style="width: 180px"
          v-model="activeRole"
          :disabled="busy"
          @change="load"
          ><el-option
            v-for="r in data.roles"
            :value="r"
            :label="roles[r] || r" /></el-select
        ><el-button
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
      <el-table
        :data="
          data.permissions.map((p) => ({ p, label: permissionNames[p] || p }))
        "
        max-height="580"
        ><el-table-column
          prop="label"
          :label="t('权限点', '權限點')"
          width="225" /><el-table-column
          v-for="r in data.roles"
          :label="roles[r] || r"
          align="center"
          ><template #default="{ row }"
            ><el-checkbox
              :model-value="grants[r]?.includes(row.p)"
              @change="
                (checked) => {
                  grants[r] = checked
                    ? [...grants[r], row.p]
                    : grants[r].filter((p) => p !== row.p);
                }
              "
              :aria-label="r + ' ' + row.p"
              :disabled="
                busy ||
                r !== activeRole ||
                row.p === 'admin.manage' ||
                (r === 'ADMIN' && row.p === 'finance.write')
              " /></template></el-table-column></el-table
    ></template>
    <template v-else-if="tab === 'import'"
      ><div class="work-tools">
        <el-select
          style="width: 220px"
          v-model="type"
          :disabled="busy"
          @change="clear"
          ><el-option
            value="customers"
            :label="t('客户与合同', '客戶與合同')" /><el-option
            value="stock"
            :label="t('库存货品与价目', '庫存貨品與價目')" /></el-select
        ><el-button @click="download(type, [templates[type]])">{{
          t("下载标准模板", "下載標準範本")
        }}</el-button>
      </div>
      <div class="upload">
        <b>{{ t("选择 CSV 或 Excel 工作簿", "選擇 CSV 或 Excel 活頁簿") }}</b>
        <p>
          {{
            t(
              "UTF-8 CSV 或 .xlsx 第一张工作表，最多 10 MB、2000 行。编号列请设为文本。",
              "UTF-8 CSV 或 .xlsx 第一張工作表，最多 10 MB、2000 行。編號欄請設為文字。",
            )
          }}
        </p>
        <input
          :key="fileKey"
          type="file"
          :disabled="busy"
          accept=".xlsx,.csv"
          @change="choose"
        />
        {{ filename }}
      </div>
      <p role="alert" style="color: var(--el-color-danger)" v-if="error">
        {{ error }}
      </p>
      <div class="work-tools" v-if="filename">
        <b
          >{{ t("合法", "有效") }} {{ valid }} · {{ t("错误", "錯誤") }}
          {{ checks.length - valid }}</b
        ><el-button :disabled="busy" @click="clear">{{ t("取消") }}</el-button
        ><el-button
          :loading="busy"
          :disabled="!valid || valid !== checks.length || !!error"
          type="primary"
          @click="confirm"
          >{{ t("确认导入", "確認匯入") }}</el-button
        >
      </div>
      <el-table v-if="batch" :data="checks" max-height="430"
        ><el-table-column
          prop="line"
          width="72"
          :label="t('行号', '行號')"
        /><el-table-column v-for="(n, i) in batch.header" :label="n"
          ><template #default="{ row }">{{
            batch.rows[row.line - 2][i]
          }}</template></el-table-column
        ><el-table-column :label="t('校验结果', '校驗結果')" width="165"
          ><template #default="{ row }"
            ><el-tag :type="row.error ? 'danger' : 'success'">{{
              row.error || t("通过", "通過")
            }}</el-tag></template
          ></el-table-column
        ></el-table
      >
      <h3>{{ t("最近导入历史", "最近匯入歷史", "Recent imports") }}</h3>
      <el-table :data="data?.imports"
        ><el-table-column :label="t('时间', '時間')"
          ><template #default="{ row }">{{
            row.createdAt?.slice(0, 16).replace("T", " ")
          }}</template></el-table-column
        ><el-table-column
          prop="operatorName"
          :label="t('操作人')" /><el-table-column :label="t('类型', '類型')"
          ><template #default="{ row }">{{
            row.kind === "customers" ? t("客户", "客戶") : t("库存", "庫存")
          }}</template></el-table-column
        ><el-table-column
          prop="rowCount"
          :label="t('行数', '行數', 'Rows')" /></el-table
    ></template>
    <el-dialog
      :model-value="!!dict"
      @close="dict = undefined"
      width="450px"
      :title="t('字典项', '字典項')"
      ><form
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
            maxlength="60"
            pattern="[A-Za-z0-9_-]+" /></label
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
          >{{ t("排序") }}
          <el-input-number :precision="0" v-model="dict.sortOrder" /></label
        ><label
          >{{ t("启用", "啟用") }} <el-switch v-model="dict.enabled" /></label
        ><el-button type="primary" native-type="submit" :loading="busy">{{
          t("保存", "儲存")
        }}</el-button>
      </form></el-dialog
    >
    <el-drawer
      :model-value="!!user"
      @close="user = undefined"
      :title="t('用户详情', '用戶詳情')"
      size="460px"
      ><el-tabs v-if="user" v-model="userTab"
        ><el-tab-pane
          name="account"
          :label="t('基本与账号', '基本與帳號', 'Account')"
          ><form
            class="edit-settings"
            @submit.prevent="
              (!requiredRegion || user.regionCode) && save('users', user)
            "
          >
            <label
              >{{ t("账号", "帳號")
              }}<el-input
                v-model.trim="user.login"
                :disabled="!!user.id"
                required
                maxlength="80" /></label
            ><label
              >{{ t("真实姓名", "真實姓名")
              }}<el-input
                v-model.trim="user.displayName"
                required
                maxlength="80" /></label
            ><label
              >{{ t("角色")
              }}<el-select v-model="user.role" :disabled="user.id === actor"
                ><el-option
                  v-for="r in data?.roles"
                  :value="r"
                  :label="roles[r] || r" /></el-select></label
            ><label
              >{{ t("所属区域", "所屬區域")
              }}<strong
                v-if="requiredRegion"
                style="color: var(--el-color-danger)"
              >
                *
                {{
                  user.regionCode ? "" : t("请选择区域", "請選擇區域")
                }}</strong
              ><el-select clearable filterable v-model="user.regionCode"
                ><el-option
                  v-for="r in regions"
                  :label="r.label"
                  :value="r.value" /></el-select></label
            ><label
              >{{
                user.id
                  ? t("重置密码，留空不变", "重設密碼，留空不變")
                  : t("初始密码", "初始密碼")
              }}<el-input
                type="password"
                autocomplete="new-password"
                :required="!user.id"
                minlength="12"
                v-model="user.password"
                :placeholder="
                  t(
                    '至少 12 字符，最多 72 字节',
                    '至少 12 字元，最多 72 位元組',
                  )
                " /></label
            ><label
              >{{ t("启用", "啟用") }}
              <el-switch
                v-model="user.enabled"
                :disabled="user.id === actor" /></label
            ><el-button :loading="busy" native-type="submit" type="primary">{{
              t("保存用户", "儲存用戶")
            }}</el-button>
          </form></el-tab-pane
        ><el-tab-pane
          name="permissions"
          :label="t('生效权限预览', '生效權限預覽', 'Effective permissions')"
          ><h3>{{ roles[user.role] }}</h3>
          <p v-if="!user.enabled">{{ t("停用") }}</p>
          <template v-else
            ><p v-for="permission in effective" :key="permission">
              {{ permission }}
            </p></template
          ></el-tab-pane
        ></el-tabs
      ></el-drawer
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
.edit-settings {
  line-height: 2;
}
.upload {
  padding: 30px;
  border: 1px dashed var(--el-border-color);
  background: var(--el-fill-color-light);
  border-radius: 10px;
  margin: 20px 0;
}
.initial {
  display: inline-grid;
  place-items: center;
  width: 27px;
  height: 27px;
  border-radius: 50%;
  margin-right: 8px;
  background: var(--ec-brand);
  color: white;
  font-weight: 700;
}
</style>
