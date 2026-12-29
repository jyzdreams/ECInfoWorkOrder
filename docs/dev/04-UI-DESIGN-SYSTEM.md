# SDD-04 · UI 视觉与组件规范（方案 A · EC 工程深青绿 · 原型布局对齐版）

> **版本**：`v2.2.0`（2026-12-27 · Michael 拍板锁定：客户正在按 `prototype/` 实测，除真实登录与 7 处 PRD 硬门禁外，前端页面结构、字段、Tab、分岗工作台与交互 **1:1 对齐 `prototype/`**，仅升级视觉皮肤与真后端，严禁私自删减原型功能或字段；新增 **4 套主题色板（EC 深青綠 / 維港石板藍 / 暖紙護眼 / 暮夜深色）**、**默认繁體中文 `繁 | 简 | EN` 三语**与**右上角用户头像/角色下拉（预留钉钉对接）**；交付前必须经 PM 实拍截屏预审）  
> **适用范围**：正式系统 `app/pc`（桌面管理端）与 `app/mobile`（钉钉在线 H5 师傅端）。**严禁开发者自由发挥手写野控件、严禁退化成平铺多表 CRUD 骨架**，全站强制双端官方组件库 + 唯一主题 Token + 公共状态徽章组件 + 下述 5 套原型对齐模板：
> - **PC 管理端（`app/pc`）**：强制统一 **Element Plus**（表单 `el-form`/`el-input`/`el-select`、表格 `el-table`、右侧详情抽屉 `el-drawer`、弹窗 `el-dialog`、卡片 `el-card`、标签 `el-tabs`、提示 `ElMessage`）；
> - **钉钉在线 H5（`app/mobile`）**：强制统一 **Vant 4**（顶栏 `van-nav-bar`、分步向导 `van-steps`、标签 `van-tabs`、底部导航 `van-tabbar`、表单 `van-field`/`van-cell-group`、大按钮 `van-button`、弹窗 `van-popup`/`van-dialog`、上传 `van-uploader`、轻提示 `showToast`），一行 CSS 变量 `--van-primary-color: #0f6b5e` 与 PC 保持完全一致的品牌深青绿；
> - **公共状态组件（`app/shared/StatusTag.vue`）**：全站状态徽章**禁止在业务页手写色值**，统一只传状态枚举码给 `<StatusTag :status="..." />`，由组件查唯一字典渲染 5 类语义色；
> - **品牌与视觉参考基线**：布局与交互质感直接参考仓库内 `prototype/ui-standard.css`、`prototype/workbench.css`、`prototype/warehouse.css`、`prototype/mobile/pages/home.js`、`prototype/mobile/pages/editor.js`，并将官方矢量徽标 `prototype/logo_ecinfo.svg` 独立拷贝至 `app/shared/` 使用（不产生运行时跨目录代码依赖）。

---

## 1. 品牌色板与 Element Plus 主题变量（`app/shared/theme.css`）

```css
:root {
  /* EC 工程深青绿品牌主色 */
  --ec-brand: #0f6b5e;
  --ec-brand-hover: #0b564b;
  --ec-brand-active: #08443b;
  --ec-brand-soft: #e6f4f1;
  --ec-brand-text: #0d574c;

  /* 沉稳深色左侧栏（PC 管理端） */
  --ec-sidebar-bg: #111c24;
  --ec-sidebar-text: #cbd5e1;
  --ec-sidebar-muted: #8da2b5;
  --ec-sidebar-hover: rgba(255, 255, 255, 0.06);
  --ec-sidebar-border: rgba(255, 255, 255, 0.08);

  /* 中性画布与白卡 */
  --ec-canvas: #f4f7f9;
  --ec-surface: #ffffff;
  --ec-border: #e2e8f0;
  --ec-ink: #0f172a;
  --ec-muted: #64748b;
  --ec-radius: 10px;

  /* 覆写 Element Plus 全局主色（告别默认亮蓝） */
  --el-color-primary: #0f6b5e;
  --el-color-primary-light-3: #3d8b80;
  --el-color-primary-light-5: #6ea9a0;
  --el-color-primary-light-7: #a2cbc4;
  --el-color-primary-light-8: #c1ddd8;
  --el-color-primary-light-9: #e6f4f1;
  --el-color-primary-dark-2: #0b564b;
  --el-border-radius-base: 8px;

  /* 覆写 Vant 4（钉钉 H5 手机端）全局主色与按钮高度 */
  --van-primary-color: #0f6b5e;
  --van-success-color: #047857;
  --van-danger-color: #dc2626;
  --van-warning-color: #b45309;
  --van-button-default-height: 44px;
  --van-button-radius: 8px;
}
```

---

## 2. 全站统一 5 语义状态色字典（PC 与 H5 严格一致）

| 语义类别 | 适用状态举例 | 背景色 | 文字色 | 边框色 | CSS 类名 |
| --- | --- | --- | --- | --- | --- |
| **待处理（琥珀）** | `待分流`、`待认领`、`待核库`、`待放行预排` | `#fffbeb` | `#b45309` | `#fde68a` | `.ec-tag-wait` |
| **进行中（工程蓝）** | `已转报价`、`已转派工`、`跟进中`、`备料中`、`施工中` | `#eff6ff` | `#1d4ed8` | `#bfdbfe` | `.ec-tag-run` |
| **警示/锁定（红）** | `紧急`、`部分到货锁定 (3/5)`、`受阻待回排`、`欠文件` | `#fef2f2` | `#dc2626` | `#fecaca` | `.ec-tag-danger` |
| **正向/完成（翡翠绿）** | `即场关闭`、`已中单`、`已到齐`、`已放行`、`已完工` | `#ecfdf5` | `#047857` | `#a7f3d0` | `.ec-tag-ok` |
| **归档/中性（灰）** | `丢单关闭`、`未中标`、`已取消`、`已领完` | `#f1f5f9` | `#475569` | `#cbd5e1` | `.ec-tag-muted` |

---

## 3. PC 管理端正式企业外壳（`app/pc/src/App.vue`）

1. **左深右浅经典两栏布局**（`> 900px`）：
   - 左侧固定宽 `220px` 深色侧栏（`--ec-sidebar-bg`）：顶部放 `EC` 品牌徽标 + `EC 工单系统` 标题；中部按当前登录角色权限动态显隐模块菜单（`客户与合同`、`CALL 受理`、`报价管理`、`内部仓库`、`排期派工`），当前项高亮 `--ec-brand` 圆角胶囊；底部显示当前登录人账号/角色徽章 + 退出按钮；
   - 右侧主区域（`--ec-canvas`）：顶部白底轻量栏（当前模块标题 + `简 | 繁` 切换 + 退出），正文全用统一白底圆角卡片（`1px solid var(--ec-border)`、`border-radius: 10px`、`padding: 20px`）；
   - `<= 900px` 窄屏自动收起侧栏为顶部抽屉菜单，零横向溢出。
2. **表格与表单规范**：
   - 表头统一浅灰底 `#f8fafc`、`font-weight: 600`、`color: #64748b`；操作链接统一 `--ec-brand`；
   - 状态列必须使用上述 5 类 `.ec-tag-*` 药丸徽章，不再用裸黑字；
   - 弹窗主按钮统一 `--ec-brand`，危险删除按钮统一 `type="danger" plain`。

---

## 4. 钉钉在线 H5 师傅端视觉规范（`app/mobile/`）

1. **顶部品牌栏**：通栏 `--ec-brand` 深青绿底 + 纯白标题「EC 师傅工作台」+ 半透明白框 `简 | 繁` 与退出按钮；
2. **双页签导航**：清晰切换 **「当日任务」** 与 **「合同查约」**，选中态带 `--ec-brand` 底色或下划线；
3. **390px 工单卡片**：纯白圆角卡片 + 左侧 `3px` 语义状态色条（紧急/受阻用 `#dc2626`，已放行/正常用 `--ec-brand`）；
4. **工地友好触控热区**：主操作按钮（开工 / 填交 SR / 填交完工纸 / 受阻回排 / 车资 / 联系客户）最小高度 **`44px`**，字号 ≥ `14px`，主按钮 `--ec-brand` 实心、次按钮 `--ec-brand-soft` 浅底深字；全程 `scrollWidth === innerWidth`（`0` 横向溢出）。
5. **术语底线**：全站业务界面统一称 **「完工纸」**，严禁裸写 `CP`；默认纯简体中文，兼容 `简 | 繁` 一键切换。

---

## 5. 原型 1:1 对齐的 5 套标准页面骨架（v2.0.0 强制基线）

为杜绝正式前端退化为「整页平铺 CRUD 表单」，所有 PC 与 Mobile 页面**必须用官方组件库（Element Plus / Vant 4）还原 `prototype/` 已验证过的 5 套商业工作台骨架**（严禁直接引用或拷贝原型旧 JS 逻辑，但布局层级与交互体验须对齐）：

### 模板 A · PC 品牌左右分栏登录页
- **对照**：`prototype/index.html` 登录页 + `prototype/logo_ecinfo.svg`（独立拷贝至 `app/shared/logo_ecinfo.svg`）。
- **布局**：桌面端左右分栏——左侧深海军蓝/深青绿品牌区（白色卡片承载 `Ec InfoTech Limited` 官方 Logo + 「工程工单智能管理 · 一站式服务平台」标语 + 4 条核心能力图标列表 + 版权脚标）；右侧居中的 Element Plus 登录卡片（账号、密码、主色全宽登录按钮；`local` 开发环境可在卡片下方展示角色测试提示，但不绕过密码鉴权）。

### 模板 B · PC 企业工作台外壳（可收起侧栏 + 角色首页）
- **对照**：`prototype/index.html` 侧栏与 `prototype/workbench.css`。
- **要求**：
  - 左侧深色侧栏（`--ec-sidebar-bg`）每项菜单带清晰线性图标，底部提供 **「收起 / 展开侧栏」** 按钮（收起后缩成窄图标栏 + hover 提示，状态记入 `localStorage`）；
  - 顶栏右侧统一放置 `简 | 繁` 切换与浅/深主题快捷开关；
  - 后续补齐角色工作台首页（Dashboard：顶部 3～4 格汇总数 + 我的待办 + 异常预警）。

### 模板 C · PC 标准业务页（KPI 卡 + 筛选条 + 干净主列表 + 右侧抽屉）
- **对照**：`prototype/warehouse.css`（`.wh-kpis` / `.wh-table` / `.wh-drawer`）与 `prototype/ui-standard.css`。
- **铁律**：**严禁把 4～5 张表与子表单平铺堆叠在同一主页面**（如旧版 `Warehouse.vue` 804 行平铺）。
- **结构**：
  1. **顶部 KPI 指标行**：3～4 格可点击白卡（如仓库页：`待核库 MR`、`部分到货锁定 PO`、`待放行阶段`、`可用库存 SKU`），点击直接筛选下方主列表；
  2. **单行工具与筛选栏**：搜索框 + 状态下拉 + 主新建按钮同行对齐；
  3. **干净主列表（`el-table`）**：每列不挤断、金额与数量列右对齐并开启 `font-variant-numeric: tabular-nums`、状态统一用 `<StatusTag>`、仅保留清晰单行操作入口；
  4. **右侧滑出详情抽屉（`el-drawer`，宽 `640px～760px`）**：点击任意主单行滑出抽屉，内部用卡片/Tabs 分步承载全部子流程（仓库预留/拆 PO/收货/显式放行/领退料；报价 V1/V2/附件/中单；派工完工详情与返修；标书双路径与复用 MR）；底部固定 footer，主按钮居右；表单必填项标红星、选填项标灰字「选填」。

### 模板 D · Mobile H5 师傅工作台首页（Vant 4）
- **对照**：`prototype/mobile/pages/home.js` 与 `prototype/mobile/styles.css`。
- **结构（390px 零横向溢出）**：
  1. **顶部深色 Hero 概览卡**：显示 `师傅姓名 · 今日香港日期` + 3 格统计胶囊（`待开工`、`进行中`、`已完成`）+ 当日完成进度条；
  2. **搜索 + 快捷功能栏**：单行搜索框 + 横向快捷按钮（如 `车资报销`、`合同查约`、`材料记录`）；
  3. **带计数页签（`van-tabs`）**：`今日 (n)` / `待办 (n)` / `已完成 (n)`；
  4. **时间轴任务卡片**：左侧醒目时间（如 `09:30`）、客户名 + 单号 + `P / M / M+P` 彩色分类徽标、摘要、`StatusTag` 与左侧 `3px` 语义色条、一键拨号 `tel:`；
  5. **底部固定导航栏（`van-tabbar`）**：`工作台` / `任务` / `查约`（或后续扩展 `单据`）。

### 模板 E · Mobile 现场填单 3 步向导（Vant 4 `van-steps`）
- **对照**：`prototype/mobile/pages/editor.js`。
- **铁律**：`Completion.vue`（SR / 完工纸）**禁止一整页拉到底的长表单**，强制用 `van-steps` 拆成 3 步向导，顶部保留可折叠的任务上下文条（客户、单号、合同号、地址）：
  - **步骤 1 · 施工记录**：日期、工作内容/故障处理记录、系统/目的多选芯片（按需）、受阻/材料备注；
  - **步骤 2 · 照片与单据**：`Before / After` 分类照片上传（`van-uploader`）+ 车资登记（`Taxi` 强制收据照片）；
  - **步骤 3 · 签认与提交**：SR「需要报价」多行明细开关 + 即时维修现场收款区（PR09）+ 客户手写签名画板 / 勾「缺签」必填原因（门禁 8）+ 固定底部 `≥ 44px` 主提交按钮。

---

## 6. 样板间验收与前端防呆红线

1. **先做 2 个样板间、经 Michael 拍板后再铺全站**：
   - **PC 样板间**：模板 A（品牌登录页）+ 模板 B（可收起带图标侧栏壳子）+ 模板 C（优先重构最复杂的 `Warehouse.vue` 仓库页）；
   - **Mobile 样板间**：模板 D（师傅工作台首页 `Tasks.vue`）+ 模板 E（3 步填单向导 `Completion.vue`）；
   - 样板间验收通过后，按同一套模板把 `Registry.vue`、`Calls.vue`、`Quotes.vue`、`Dispatch.vue`、`Tenders.vue` 及后续 `PR09～PR12` 一次性拉齐，**全程不改已验通的后端核心业务接口与迁移**。
2. **防御性编码要求（Win-QA P3 收口）**：所有展示日期/时间的模板表达式严禁对可能为空的字段直接调用 `.slice(...)`，统一写 `(val || '').slice(...)` 或公共格式化函数。

---

## 7. 多主题色板、默认繁體三语与右上角钉钉身份入口（`v2.2.0` 新增）

1. **4 套官方主题色板（`html[data-theme]` 驱动，右上角色块下拉直选，持久化至 `localStorage['ec-app-theme']`）**：
   - **`teal` · EC 深青綠（默认）**：侧栏 `#111C24` · 主色 `#0F6B5E` · 画布 `#F4F7F9` · 卡片 `#FFFFFF`（WCAG `6.2:1 AA+`）
   - **`slate` · 維港石板藍**：侧栏 `#0F172A` · 主色 `#1D4ED8` · 画布 `#F1F5F9` · 卡片 `#FFFFFF`（WCAG `6.7:1 AA+`，与钉钉工作台天然融合）
   - **`warm` · 暖紙護眼**：侧栏 `#26211C` · 主色 `#9A5B13` · 画布 `#F6F1E7` · 卡片 `#FFFDF9`（WCAG `5.6:1 AA`，财务/客服长时间盯屏护眼）
   - **`dark` · 暮夜深色**：侧栏 `#0B1117` · 主色 `#0F6B5E`（高亮 `#2DD4BF`）· 画布 `#111922` · 卡片 `#18232E`（WCAG `11.8:1 AAA`，兼顾 `html.dark` Element Plus 暗色变量）
2. **三语切换与香港默认口径**：PC 与手机端统一支持 **`繁 | 简 | EN`** 三语，首次访问默认 **繁體中文（`zh-HK`）**，联动 Element Plus / Vant 4 官方语言包与 `StatusTag.vue` 三语字典，三语往返无损且 1440px / 390px 0 横向溢出。
3. **右上角用户身份卡与钉钉对接预留**：PC 侧栏左下角仅保留「收起侧栏」（不放登出）；顶栏最右放置用户头像/角色下拉芯片（顺序：`通知铃铛 → 主题下拉 → 繁|简|EN → 用户头像芯片`），优先展示 `avatarUrl`（预留钉钉免登同步头像与工号绑定态），无头像时自动显示姓名首字圆徽，点开可查看完整角色/区域/钉钉状态并执行登出。
