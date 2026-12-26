# SDD-04 · UI 视觉与组件规范（方案 A · EC 工程深青绿）

> **版本**：`v1.0.0`（2026-12-26 · Michael 拍板采纳方案 A）  
> **适用范围**：正式系统 `app/pc`（桌面管理端）与 `app/mobile`（钉钉在线 H5 师傅端）。所有后续 Batch 1～3 页面必须统一复用 `app/shared/theme.css` 与公共外壳，**严禁在业务页面里零散硬编码配色**。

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
