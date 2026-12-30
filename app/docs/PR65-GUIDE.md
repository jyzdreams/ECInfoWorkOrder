# PR65 页面详情与标书材料准备

## 本包范围

- 详情中的单据链接通过应用级抽屉栈打开子详情，保留父详情与当前侧栏页面；支持客户、合同、CALL、标书、报价、MR、PO、工单、财务单据及现场报告入口。
- 详情头统一显示单据编号/名称与状态、副标题客户与合同，并提供默认、四分之三、全屏宽度切换；保留 Element Plus 原生关闭按钮。
- CALL 详情把关联报价、关联工单拆为两个独立页签。
- 标书“材料准备”展示 MR、采购 PO、出库与领料记录；中标且尚未申料时提供“申料 MR”入口。
- 申料表单的备注写入标书已有通用 `remark` 字段；排期和 MR 接口/表没有独立备注字段。

## 数据与接口

- 无后端接口、数据库表或 Flyway 迁移改动；申料继续使用现有标书 MR 创建动作。
- MR 与 PO、出库/领料记录复用现有仓库详情接口；采购或仓库数据无权读取时显示不可读提示。

## 核心文件

- `app/pc/src/components/EntityDrawerStack.vue`、`DetailDrawerHeader.vue`
- `app/pc/src/navigation.ts`、`app/pc/src/App.vue`
- `app/pc/src/views/Calls.vue`、`Tenders.vue`、`Quotes.vue`、`Registry.vue`、`Dispatch.vue`、`Maintenance.vue`、`Warehouse.vue`

## qa-v12.js 正式用例核对表

| 用例 ID | 核对范围 | 候选状态 |
| --- | --- | --- |
| `PAGE-003_TC-004` | CALL 详情、页签切换、关闭后列表仍可操作；关联报价与关联工单分别打开 | 待 Win-QA / Mac-QA 同一候选 commit 实测 |
| `PAGE-008_TC-TD01` | 中标后申料 MR，仓库端可查看关联材料单 | 待 Win-QA / Mac-QA 同一候选 commit 实测 |
| `PAGE-008_TC-MR01` | 标书直申 MR 与重复申料防重 | 待 Win-QA / Mac-QA 同一候选 commit 实测 |
| `PAGE-009_TC-003` | MR 详情及页签数据一致，关闭后列表可操作 | 待 Win-QA / Mac-QA 同一候选 commit 实测 |
| `PAGE-009_TC-004` | PO 详情保持 PO 编号、供应商和物料对应 | 待 Win-QA / Mac-QA 同一候选 commit 实测 |

## 构建

```sh
cd app/pc && npm run build
cd ../mobile && npm run build
```
