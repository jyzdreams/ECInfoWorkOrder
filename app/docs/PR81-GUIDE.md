# PR81 A4 对外单据版式

## 本包范围

- 为报价单、SR 服务报告、Job Completion 完工纸、发票和采购单增加统一 A4 屏幕预览与打印样式。
- SR 与完工纸按单据类型分别渲染；完工纸不输出内部车资，SR 现场照片从第 2 页开始。
- 单据只读取现有报价、合同通讯录、服务报告、财务与 PO 数据；缺少的客户纸单字段留空，不改 API 或数据库 schema。
- Print Count 计数和发票重印逻辑沿用现有接口。

## 核心文件

- `app/pc/src/styles/print-documents.css`
- `app/pc/src/components/ECPrintLetterhead.vue`
- `app/pc/src/components/QuoteDocuments.vue`
- `app/pc/src/views/FieldReports.vue`
- `app/pc/src/views/Finance.vue`
- `app/pc/src/views/Warehouse.vue`
- `app/pc/src/main.ts`

## qa-v12.js 正式用例核对表

以下为与本包页面及操作最相关的正式用例。开发构建不代表 Win-QA / Mac-QA 已实测；双端须对同一候选 commit 执行完整原用例。

| 用例 ID | 核对范围 | 候选状态 |
| --- | --- | --- |
| `PAGE-007_TC-Q201` | 报价版本明细与折扣金额显示 | 待 Win-QA / Mac-QA 同一候选 commit 实测 |
| `PAGE-009_TC-PO01` | PO 列表、详情、关联 MR 与状态数据 | 待 Win-QA / Mac-QA 同一候选 commit 实测 |
| `PAGE-011_TC-009` | 发票详情和列印对照、作废取消流程 | 待 Win-QA / Mac-QA 同一候选 commit 实测 |
| `PAGE-015_TC-003` | SR / 完工纸详情分栏、预览和返回操作 | 待 Win-QA / Mac-QA 同一候选 commit 实测 |
| `PAGE-015_TC-004` | SR 与 CP 的标题、内容及状态隔离 | 待 Win-QA / Mac-QA 同一候选 commit 实测 |
| `PAGE-042_TC-002` | 供应商价目与 PO 单价数据来源 | 待 Win-QA / Mac-QA 同一候选 commit 实测 |
| `PAGE-042_TC-004` | PO 收货数量与 PO 明细数据一致 | 待 Win-QA / Mac-QA 同一候选 commit 实测 |

## 构建

- `cd app && npm run build -w pc` — PASS（`vue-tsc --noEmit` 与 Vite build；Vite 提示当前 bundle 有大于 500 kB 的 chunk）。
- Win-QA / Mac-QA：等待同一候选 commit 实测。
