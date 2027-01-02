# PR82 A4 预览样式隔离修复

## 本包范围

- A4 单据根节点固定为块级布局，覆盖共享站点样式对 `article` 的全局 flex 规则。
- 重置单据正文内 `section` 的通用卡片样式，并恢复单据框、签署线和 PO 签批区所需边框。
- PO 合计复用现有 `money()` 的 HK$ 前缀，避免重复币种。
- 未改 API、数据库或单据数据结构。

## 核心文件

- `app/pc/src/styles/print-documents.css`
- `app/pc/src/views/Warehouse.vue`

## qa-v12.js 正式用例核对表

| 用例 ID | 核对范围 | 候选状态 |
| --- | --- | --- |
| `PAGE-009_TC-PO01` | PO 详情、关联 MR 与采购单预览 | 待 Win-QA / Mac-QA 同一候选 commit 实测 |
| `PAGE-015_TC-003` | SR / 完工纸预览及详情抽屉操作 | 待 Win-QA / Mac-QA 同一候选 commit 实测 |
| `PAGE-015_TC-004` | SR 与 CP 版式和内容隔离 | 待 Win-QA / Mac-QA 同一候选 commit 实测 |
| `PAGE-011_TC-009` | 发票详情与列印对照 | 待 Win-QA / Mac-QA 同一候选 commit 实测 |

## 构建

- `cd app && npm run build -w pc` — PASS（`vue-tsc --noEmit` 与 Vite build；Vite 提示当前 bundle 有大于 500 kB 的 chunk）。
