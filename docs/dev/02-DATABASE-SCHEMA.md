# SDD-02 · 数据库详细设计与状态机字典（Batch 1 基线）

> **版本**：`v1.1.0`（2026-12-27 · Michael 批准补充 MySQL 8.4 排序规则与生产财务防改删守则）  
> **依据**：`PRD V2.0`（第 3～5 章）与 `TECH-DESIGN-V1.md`；覆盖 **Batch 1（`PR01～PR07` · `F01～F18`）** 全部落库表、Flyway 版本规划与对象状态流转，第 2/3 批预留外键位保持向后兼容。

---

## 1. Flyway 迁移版本规划（按 PR 顺序增量追加）

| 迁移脚本 | 所属 PR | 包含数据表 | 状态 |
| --- | --- | --- | --- |
| `V1__foundation.sql` | `PR01` | `roles`、`users`、`user_roles`、`role_permissions`、`audit_logs`、`customers`、`contracts`、`policy_versions` | ✅ 已落地并验证 |
| `V2__calls.sql` | `PR02` | `calls`、`idempotency_keys`、补充角色初始化（8 角色 + 区域字段 `users.region_code`） | 计划 |
| `V3__quotations.sql` | `PR03` | `quotations`、`quotation_versions`、`files`、`file_links` | 计划 |
| `V4__warehouse.sql` | `PR04~05` | `material_requests`、`work_stages`、`mr_lines`、`stock_balances`、`stock_reservations`、`purchase_orders`、`po_lines`、`po_receipts`、`material_releases`、`release_lines`、`material_issues`、`material_returns` | 计划 |
| `V5__field_execution.sql` | `PR06~07` | `work_orders`、`dispatches`、`service_reports`、`completion_papers`、`travel_expenses` | 计划 |

> **统一约定**：所有表使用 `InnoDB` + **`CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci`**（MySQL 8.4 默认排序规则，建库与建表保持一致，严禁混用 `utf8mb4_unicode_ci` 以免触发 `Illegal mix of collations`），主键 `id BIGINT AUTO_INCREMENT`，时间 `DATETIME(3)`（香港时间 `UTC+8`），金额 `DECIMAL(18,2)`，数量 `DECIMAL(18,3)`，单号 `VARCHAR(128)`，外键一律 `ON DELETE RESTRICT`。生产环境须分离迁移账号与运行账号，运行账号对财务四张主账表仅授 `SELECT / INSERT`，并由 DBA 在 `V9` 后执行 `app/docs/PR11-LEDGER-GUARDS.sql` 锁定只增不改红线。

---

## 2. Batch 1 核心表结构明细

### 2.1 `PR01` 基础建档与底座（`V1__foundation.sql`，已锁版）

| 表名 | 核心字段与约束 | 关键业务规则 |
| --- | --- | --- |
| `customers` | `id`, `name VARCHAR(160) NOT NULL`, `contact`, `phone`, `address`, `I(name)` | `[F01]` 允许客户重名，按 `id` 区分 |
| `contracts` | `id`, `customer_id → customers`, `contract_no VARCHAR(128) NOT NULL`, `eca_code`, `legacy_no`, `I(customer_id,id)`, `I(contract_no)`, `I(eca_code)` | `[F01/F02]` 一客多约；`legacy_no` 字符串保前导零 `001234`；四字段单框检索 |
| `audit_logs` | `id`, `user_id → users`, `action`, `entity`, `entity_id`, `before_data JSON`, `after_data JSON`, `created_at`, `I(entity,entity_id,created_at)` | 只追加，禁止更新或物理删除 |
| `policy_versions` | `id`, `code`, `version_no`, `parameters JSON`, `scope_code`, `effective_at`, `approved_by`, `receipt_key`, `U(code,version_no)` | 隔离 16 项客户待签配置，历史不回算 |

### 2.2 `PR02` CALL 受理与三向分流（`V2__calls.sql`）

| 表名 | 核心字段与约束 | 关键业务规则 |
| --- | --- | --- |
| `calls` | `id`, `call_no VARCHAR(128) U`, `contract_id → contracts NOT NULL`, `customer_name_snap`, `address_snap`, `contact_snap`, `phone_snap`, `description TEXT NOT NULL`, `priority ENUM('NORMAL','URGENT') DEFAULT 'NORMAL'`, `status VARCHAR(32) NOT NULL`, `route_type VARCHAR(32)?`, `close_result TEXT?`, `supervisor_id → users?`, `created_by → users NOT NULL`, `created_at`, `updated_at`, `I(contract_id,created_at)`, `I(status,priority,created_at)` | `[门禁1]` `contract_id` 必填非空；`[门禁2]` 选 `CLOSED_ON_SPOT` 时 `close_result` 非空白；紧急仅提序不跳过选主管 |
| `idempotency_keys` | `id`, `user_id`, `action VARCHAR(64)`, `idem_key VARCHAR(128)`, `request_hash CHAR(64)`, `response_json JSON`, `created_at`, `U(user_id,action,idem_key)` | 同请求号重放返回原结果，异参拒绝（409） |

> 同步为 `users` 增加 `display_name VARCHAR(80)` 与 `region_code VARCHAR(40)`，支持跨区模糊选主管并展示 `主管名（区域）`。

### 2.3 `PR03` 报价公共池与多版本中单（`V3__quotations.sql`）

| 表名 | 核心字段与约束 | 关键业务规则 |
| --- | --- | --- |
| `quotations` | `id`, `quote_no VARCHAR(128) U`, `contract_id → contracts NOT NULL`, `source_type ENUM('CALL','SR','TENDER','DIRECT')`, `source_call_id → calls?`, `source_sr_id BIGINT?`, `source_tender_id BIGINT?`, `category ENUM('P','M','MP') DEFAULT 'P'`, `status VARCHAR(32) NOT NULL`, `owner_id → users?`, `claimed_at DATETIME(3)?`, `won_version_id BIGINT?`, `reject_reason VARCHAR(500)?`, `created_at`, `updated_at`, `I(status,created_at)`, `I(owner_id,status)` | 公共池 `owner_id IS NULL`；认领加行锁防并发双认；`[门禁3]` 中单必须 `owner_id == 当前登录人`；`U(id,won_version_id)` 复合外键指向 `quotation_versions(quotation_id,id)` |
| `quotation_versions` | `id`, `quotation_id → quotations NOT NULL`, `version_no INT NOT NULL`, `items_json JSON NOT NULL`, `subtotal DECIMAL(18,2)`, `discount DECIMAL(18,2)`, `total_amount DECIMAL(18,2)`, `remark TEXT`, `created_by → users`, `created_at`, `U(quotation_id,version_no)` | V1/V2/V3 只追加不覆写，含型号/数量/单价/折扣快照 |
| `files` / `file_links` | `files(id,storage_key U,original_name,mime_type,size_bytes,sha256,uploaded_by,created_at)`；`file_links(id,entity_type,entity_id,category,file_id → files,created_at,U(entity_type,entity_id,file_id))` | 报价确认附件支持 0..N 份；现场多图、Taxi 收据与签字图统一走此表 |

### 2.4 `PR04～PR05` 内部一体化仓库（`V4__warehouse.sql`）

| 表名 | 核心字段与约束 | 关键业务规则 |
| --- | --- | --- |
| `material_requests` | `id`, `mr_no VARCHAR(128) U`, `quotation_id → quotations? U`, `won_version_id → quotation_versions?`, `tender_id BIGINT? U`, `status VARCHAR(32) NOT NULL`, `created_by`, `created_at`, `I(status,created_at)` | 报价中单同事务生成唯一 MR；`tender_id` 唯一键预留给第 2 批 `[门禁4]` 防重 |
| `work_stages` | `id`, `mr_id → material_requests NOT NULL`, `seq INT NOT NULL`, `name VARCHAR(120) NOT NULL`, `status VARCHAR(32) NOT NULL`, `U(mr_id,seq)` | 开单即登记全部计划阶段，支持分阶段放行与分阶段施工 |
| `mr_lines` | `id`, `mr_id → material_requests`, `stage_id → work_stages`, `sku_code VARCHAR(80)`, `item_name VARCHAR(200)`, `model VARCHAR(120)`, `required_qty DECIMAL(18,3) NOT NULL` | 记录每阶段所需物料明细 |
| `stock_balances` / `stock_reservations` | `stock_balances(id,warehouse_code,sku_code,on_hand_qty,reserved_qty,U(warehouse_code,sku_code))`；`stock_reservations(id,balance_id,mr_line_id,qty,created_at)` | 先锁库存预留旧货，净缺口再生成采购 PO |
| `purchase_orders` / `po_lines` / `po_receipts` | `purchase_orders(id,po_no U,mr_id? → material_requests,supplier_name,client_po_ref,status,I(mr_id,status))`；`po_lines(id,po_id,mr_line_id?,sku_code,item_name,model?,unit?,warehouse_code?,ordered_qty,received_qty)`；`po_receipts(id,po_line_id,received_qty,received_by,received_at)` | `[门禁5]` 任一行 `received_qty < ordered_qty` 时该 PO 保持 `PARTIAL_LOCKED`，整张锁死禁放行；无 MR 补货行必须保存 SKU、物料名与库位快照 |
| `material_releases` / `release_lines` | `material_releases(id,stage_id → work_stages,batch_no,released_by,released_at,U(stage_id,batch_no))`；`release_lines(id,release_id,mr_line_id,source_type ENUM('STOCK','PO'),source_id,released_qty)` | 本阶段备齐后显式放行，通知主管；按来源锁定防重复占用 |
| `material_issues` / `material_returns` | `material_issues(id,release_line_id → release_lines,issued_qty,issued_to → users,issued_by → users,issued_at)`；`material_returns(id,issue_id → material_issues,returned_qty,returned_by,returned_at)` | `[门禁6]` 累计 `issued_qty <= release_lines.released_qty`；退料不超领量，退回可用库存且不自动增原放行额度 |

### 2.5 `PR06～PR07` 派工与现场履约（`V5__field_execution.sql`）

| 表名 | 核心字段与约束 | 关键业务规则 |
| --- | --- | --- |
| `work_orders` | `id`, `order_no VARCHAR(128) U`, `contract_id → contracts`, `call_id → calls?`, `mr_id → material_requests?`, `parent_order_id → work_orders?`, `order_type ENUM('INSPECTION','P_NORMAL','P_INSTANT','CM','M')`, `group_id VARCHAR(64)?`, `status VARCHAR(32) NOT NULL`, `I(status,contract_id)` | 返修通过 `parent_order_id` 挂原单；`group_id` 预留 M+P 双轨 |
| `dispatches` | `id`, `order_id → work_orders`, `stage_id → work_stages?`, `technician_id → users`, `supervisor_id → users`, `start_at DATETIME(3)`, `end_at DATETIME(3)`, `status VARCHAR(32) NOT NULL`, `blocked_reason TEXT?`, `I(technician_id,start_at)` | 可预排；未放行阶段禁止开工；现场受阻填原因后标记 `BLOCKED_REQUEUE` 并保留原记录再新排 |
| `service_reports` | `id`, `dispatch_id → dispatches U`, `visit_id BIGINT?`, `report_type`, `content_json JSON`, `need_quote BOOLEAN DEFAULT FALSE`, `quote_items_json JSON?`, `signature_file_id → files?`, `missing_signature BOOLEAN DEFAULT FALSE`, `missing_reason VARCHAR(500)?`, `submitted_by`, `submitted_at` | 提交即本次检修完工；`need_quote=true` 时携货品/型号/位置多行进报价公共池；`[门禁8]` 签字与缺签原因二选一 |
| `completion_papers` | `id`, `order_id → work_orders U`, `content_json JSON`, `signature_file_id → files?`, `missing_signature BOOLEAN DEFAULT FALSE`, `missing_reason VARCHAR(500)?`, `submitted_by`, `submitted_at` | `[门禁7]` 普通 P 须全部阶段完成后才可提交，提交即整单完工（无主管审批）；`[门禁8]` 签字与缺签原因二选一 |
| `travel_expenses` | `id`, `order_id → work_orders`, `prev_id → travel_expenses?`, `transport_mode ENUM('MTR','BUS','TAXI','VAN','OTHER')`, `amount DECIMAL(18,2)`, `receipt_file_id → files?`, `remark`, `created_by`, `created_at` | 仅追加修订，绝不改已签单正文；`TAXI` 必须带 `receipt_file_id` |

---

## 3. 全对象独立状态机字典（禁止合并成单一工单状态）

| 对象 | 合法状态码（英文存库 / 中文展示） | 允许流转路径 | 终态与解耦红线 |
| --- | --- | --- | --- |
| **CALL** | `PENDING_ROUTE`(待分流) · `CLOSED_ON_SPOT`(即场关闭) · `ROUTED_QUOTE`(已转报价) · `ROUTED_DISPATCH`(已转派工) | `PENDING_ROUTE` → 三选一终态 | `CLOSED_ON_SPOT` 禁止生任何下游单 |
| **Quotation** | `OPEN_POOL`(待认领) · `IN_PROGRESS`(跟进中) · `CLIENT_ACCEPTED`(客户接受) · `WON`(已中单) · `LOST_CLOSED`(丢单关闭) | `OPEN_POOL` → `IN_PROGRESS` → `CLIENT_ACCEPTED` → `WON`；任一未中单态 → `LOST_CLOSED` | V1/V2/V3 存子表版本，非状态；`LOST_CLOSED` 零 MR |
| **MR** | `PENDING_CHECK`(待核库) · `PREPARING`(备料中) · `PARTIAL_RELEASED`(部分放行) · `ALL_RELEASED`(全部放行) · `FULLY_ISSUED`(已领完) | `PENDING_CHECK` → `PREPARING` → `PARTIAL_RELEASED` / `ALL_RELEASED` → `FULLY_ISSUED` | 允许分阶段放行，不强求整单 100% 齐套 |
| **PO** | `PENDING_ARRIVAL`(待到货) · `PARTIAL_LOCKED`(部分锁定) · `COMPLETED`(已到齐) | `PENDING_ARRIVAL` → `PARTIAL_LOCKED` → `COMPLETED`（或直达 `COMPLETED`） | `PARTIAL_LOCKED` 整张锁死禁放行与领料 |
| **WorkStage** | `PLANNED`(待备料) · `RELEASED`(已放行) · `IN_PROGRESS`(施工中) · `DONE`(已完成) | `PLANNED` → `RELEASED` → `IN_PROGRESS` → `DONE` | 全部阶段 `DONE` 才解锁最终完工纸 |
| **WorkOrder (P)** | `SCHEDULED`(待放行/预排) · `IN_PROGRESS`(施工中) · `BLOCKED_REQUEUE`(受阻待回排) · `COMPLETED`(已完工) | `SCHEDULED` → `IN_PROGRESS` ↔ `BLOCKED_REQUEUE` → `COMPLETED` | 提交最终**完工纸**即 `COMPLETED`；不代表已开票/已收款 |
| **Dispatch** | `ASSIGNED`(已派工) · `STARTED`(已开工) · `BLOCKED_REQUEUE`(受阻回排) · `SUBMITTED`(已交单) | `ASSIGNED` → `STARTED` → `SUBMITTED` / `BLOCKED_REQUEUE` | 受阻留原记录并由主管另建新排程 |
