# PR66 全站日志、标书申料与细节对齐

## 本包范围

- 标书列表搜索框移到筛选栏最前；全站 `.work-tools` 输入框、下拉框、日期控件与按钮统一为 32px 并垂直居中。
- Tenders、Quotes、Calls、Registry、Finance 的操作日志用时间、操作人、动作、详情表格显示，并将已知审计动作码映射为繁体、简体与英文名称。未知动作统一显示“其他操作”。
- 客户与合同详情新增只读操作日志页签，使用现有 `audit_logs` 数据。
- 申料 MR 弹窗显示标书编号、客户与合同、标题；MR 备注使用一行输入并写入标书通用 `remark` 字段；施工阶段保持紧凑行式输入，需求物料改为可编辑表格。
- 移除弹窗与抽屉底栏中的纯关闭按钮，保留业务操作按钮。

## 数据与接口

- 新增只读接口：`GET /api/v1/customers/{id}/history`、`GET /api/v1/contracts/{id}/history`，沿用 `contracts.read` 权限，最多返回最近 100 条记录。
- 无数据库表或 Flyway 迁移改动。MR 备注继续写入现有标书通用 `remark` 字段，未扩展排程或 MR 接口字段。

## 核心文件

- `app/shared/theme.css`
- `app/pc/src/components/OperationLog.vue`、`BusinessLinks.vue`、`CustomerEditor.vue`、`CustomerPickerModal.vue`、`CallImportModal.vue`
- `app/pc/src/views/Tenders.vue`、`Quotes.vue`、`Calls.vue`、`Registry.vue`、`Finance.vue`
- `app/api/src/main/java/com/ec/workorder/modules/registry/`

## qa-v12.js 正式用例核对表

| 用例 ID | 核对范围 | 候选状态 |
| --- | --- | --- |
| `PAGE-003_TC-004` | CALL 详情、处理记录表格与关闭后列表可操作 | 待 Win-QA / Mac-QA 同一候选 commit 实测 |
| `PAGE-007_TC-003` | 报价详情及操作日志表格 | 待 Win-QA / Mac-QA 同一候选 commit 实测 |
| `PAGE-008_TC-TD01`、`PAGE-008_TC-MR01` | 标书回标、结果登记、申料 MR、物料与阶段保存 | 待 Win-QA / Mac-QA 同一候选 commit 实测 |
| `PAGE-011_TC-007`、`PAGE-012_TC-004` | 发票与收款记录弹窗、日志及关闭入口 | 待 Win-QA / Mac-QA 同一候选 commit 实测 |
| `PAGE-018_TC-003` | 客户详情、合同详情与新增操作日志页签 | 待 Win-QA / Mac-QA 同一候选 commit 实测 |

## 构建

- PC：`cd app/pc && npm run build` — PASS
- Mobile：`cd app/mobile && npm run build` — PASS
- Win-QA / Mac-QA：等待同一候选 commit 实测。
