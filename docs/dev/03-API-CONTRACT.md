# SDD-03 · API 接口契约与 9 道门禁错误码表（Batch 1 基线）

> **版本**：`v1.0.0`（2026-12-26 · 待 Michael 终审）  
> **基准前缀**：`/api/v1`（同源部署，禁止跨域）  
> **覆盖范围**：Batch 1（`PR01～PR07`）全部接口契约 + 全期 9 道系统硬门禁错误码表（`PR01` 已按 `b4f54021` 1:1 校验对齐）。

---

## 1. 通用协议规范

1. **统一响应结构**：
   - 成功（HTTP `200` / `201`）：`{ "code": "OK", "data": ... }`
   - 失败（HTTP `400/401/403/404/409/501`）：`{ "code": "ERR_CODE", "data": null }`（绝不裸抛栈信息）
2. **安全请求头**：
   - 认证：同源 `HttpOnly` Session Cookie；未登录一律返回 `401 UNAUTHORIZED`。
   - 写操作防 CSRF：所有 `POST / PUT / PATCH / DELETE`（含 `/auth/login`）必须携带 `X-EC-Request: 1`，缺失返回 `403 FORBIDDEN`。
   - 幂等防重：`PR02+` 核心写接口（建 CALL、中单、放行、领料、提交完工单）支持请求头 `X-Idempotency-Key`，同用户同 key 重放直接返回首次结果，参数变化返回 `409 IDEMPOTENCY_CONFLICT`。
3. **分页与查询约定**：
   - 列表统一采用 **ID 游标分页**：`?before=<上页末行ID>`（首次省略），单页上限 `50` 条，按 `id DESC` 排序。
   - 模糊检索关键词统一做 `LIKE ... ESCAPE '!'` 参数化转义（先转义 `!`，再转义 `%` 和 `_`）。

---

## 2. Batch 1 分包接口清单（`PR01～PR07`）

### 2.1 `PR01` · 会话、客户与合同检索（✅ 已实现并对齐 `b4f54021`）

| 方法与路径 | 权限 | 核心入参 / 出参 | 关键业务校验 |
| --- | --- | --- | --- |
| `POST /auth/login` | 公开（须 `X-EC-Request: 1`） | `{ login, password }` → `{ id, login, roles }` | BCrypt 校验，写会话 |
| `POST /auth/logout` | 已登录 | 无 → `null` | 销毁会话 |
| `POST /auth/dingtalk` | 公开 | `{ authCode }` → 预留 | 未配置返回 `501 NOT_IMPLEMENTED` |
| `GET /customers` | `contracts.read` | 无 → `CustomerVO[]` | 按 `id DESC` 返回 |
| `POST /customers` | `contracts.write` | `{ name, contact?, phone?, address? }` → `id` | `[F01]` 允许重名客户，写审计 |
| `PUT /customers/{id}` | `contracts.write` | `{ name, contact?, phone?, address? }` → `null` | 悲观锁原记录 + 审计前后值 |
| `DELETE /customers/{id}` | `contracts.write` | 无 → `null` | 有合同关联时外键拦截返回 `409 LINKED_RECORDS` |
| `POST /contracts` | `contracts.write` | `{ customerId, contractNo, ecaCode?, legacyNo? }` → `id` | 锁客户；`legacyNo` 原样存字符串 |
| `DELETE /contracts/{id}` | `contracts.write` | 无 → `null` | 有下游单据时返回 `409 LINKED_RECORDS` |
| `GET /contracts/search` | `contracts.read` | `?q=&before=` → `ContractVO[]` | `[F02]` 单框匹配 `contract_no / name / eca_code / legacy_no` 四字段 |

### 2.2 `PR02` · CALL 登记与三向分流（`F03～F04`）

| 方法与路径 | 权限 | 核心入参 / 出参 | 关键业务校验 |
| --- | --- | --- | --- |
| `GET /supervisors` | `calls.read` | `?q=` → `{ id, displayName, regionCode }[]` | 跨区候选仅返基础名录，不扩大单据读写权限（`C-03`） |
| `GET /calls` | `calls.read` | `?status=&priority=&q=&before=` → `CallVO[]` | 按角色数据范围过滤；紧急置顶或排序 |
| `POST /calls` | `calls.write` | `{ contractId, description, priority, addressSnap?, contactSnap?, phoneSnap? }` → `id` | `[门禁1]` `contractId` 必填且可见；默认 `PENDING_ROUTE` |
| `POST /calls/{id}/route` | `calls.write` | `{ routeType: 'CLOSED_ON_SPOT'|'QUOTE_POOL'|'DISPATCH', closeResult?, supervisorId? }` → `CallVO` | `[门禁2]` 锁 CALL；关闭须 `closeResult` 非空白且零下游；转报价自动进报价公共池；转派工须选 `supervisorId` 且不自动派师傅 |

### 2.3 `PR03` · 报价公共池、多版本与中单（`F05～F08`）

| 方法与路径 | 权限 | 核心入参 / 出参 | 关键业务校验 |
| --- | --- | --- | --- |
| `GET /quotations` | `quotes.read` | `?scope=pool|mine|all&status=&before=` → `QuotationVO[]` | `pool` 返回 `owner_id IS NULL` 公共待办 |
| `POST /quotations/{id}/claim` | `quotes.write` | 无 → `QuotationVO` | 悲观锁报价；已认领返回 `409 QUOTE_ALREADY_CLAIMED` |
| `POST /quotations/{id}/versions` | `quotes.write` | `{ items[], discount?, remark?, attachmentFileIds[] }` → `versionNo` | 仅接手人追加 V1/V2/V3；附件允许 `0..N` 份 |
| `POST /quotations/{id}/accept` | `quotes.write` | `{ versionId }` → `QuotationVO` | 标记客户接受指定版本（须属于本报价） |
| `POST /quotations/{id}/win` | `quotes.write` | `{ versionId, stages[] }` → `{ quotationId, mrId }` | `[门禁3]` 仅负责报价员本人可中单；同事务生 1 份 MR 与计划阶段，幂等防重 |
| `POST /quotations/{id}/reject` | `quotes.write` | `{ reason }` → `QuotationVO` | 直接归档 `LOST_CLOSED`，禁止生成 MR |
| `POST /files/upload` / `GET /files/{id}/url` | 已登录 | 文件流 / 短链 | 经 `StorageService` 适配 MinIO / OSS，校验类型大小并按原单权限鉴权 |

### 2.4 `PR04～PR05` · 内部一体化仓库（`F09～F13`）

| 方法与路径 | 权限 | 核心入参 / 出参 | 关键业务校验 |
| --- | --- | --- | --- |
| `GET /mrs` / `GET /mrs/{id}` | `warehouse.read` | MR 详情含 `stages / mrLines / reservations / pos / releases` | 只读回显各阶段备料与放行进度 |
| `POST /mrs/{id}/reserve` | `warehouse.write` | `{ items: [{ mrLineId, balanceId, qty }] }` → `MRVO` | 事务锁库存与需求行，先占旧货不超可用库存 |
| `POST /mrs/{id}/pos` | `warehouse.write` | `{ supplierName, clientPoRef?, lines: [{ mrLineId, orderedQty }] }` → `poId` | 缺口拆多张 PO；`po_no` 唯一 |
| `POST /warehouse/pos` | `warehouse.write` | `{ supplierName, clientPoRef?, expectedDate?, lines: [{ skuCode, itemName, model?, unit?, warehouseCode, orderedQty, unitPrice? }] }` → `poId` | 创建无 MR 常规补货 PO；行项目保存物料快照与目标库位，幂等键防重复 |
| `POST /pos/{id}/receipts` | `warehouse.write` | `{ lines: [{ poLineId, receivedQty }] }` → `POVO` | 追加收货流水；任一行未满自动置 `PARTIAL_LOCKED`，全满置 `COMPLETED` |
| `POST /stages/{stageId}/releases` | `warehouse.release` | `{ items: [{ mrLineId, sourceType, sourceId, qty }] }` → `releaseId` | `[门禁5]` 来源 PO 未 `COMPLETED` 返回 `409 PO_INCOMPLETE`；成功后显式放行并通知主管 |
| `POST /releases/{releaseId}/issues` | `warehouse.issue` | `{ issuedTo, items: [{ releaseLineId, qty }] }` → `issueIds` | `[门禁6]` 锁放行行，超可领量返回 `409 ISSUE_LIMIT` |
| `POST /issues/{issueId}/returns` | `warehouse.issue` | `{ qty, remark? }` → `returnId` | 累计退量 ≤ 领量；退回可用库存，不增原放行额度 |

### 2.5 `PR06～PR07` · 派工、钉钉 H5 与现场完工（`F14～F18`）

| 方法与路径 | 权限 | 核心入参 / 出参 | 关键业务校验 |
| --- | --- | --- | --- |
| `GET /dispatches` | `dispatch.read` | `?dateFrom=&dateTo=&technicianId=` → `DispatchVO[]` | 师傅角色强制限定 `technician_id == 当前用户` |
| `POST /work-orders/{id}/dispatches` | `dispatch.write` | `{ stageId?, technicianId, startAt, endAt }` → `dispatchId` | 允许预排；同阶段同师傅仅 1 条有效派工 |
| `POST /dispatches/{id}/start` | `field.execute` | 无 → `DispatchVO` | 若关联阶段未 `RELEASED` 拦截返回 `409 NOT_RELEASED` |
| `POST /dispatches/{id}/block` | `field.execute` | `{ reason }` → `DispatchVO` | 必填受阻原因，留原记录并置 `BLOCKED_REQUEUE` 待主管回排 |
| `POST /dispatches/{id}/sr` | `field.execute` | `{ content, needQuote, quoteItems?, photoFileIds[], signatureFileId?, missingSignature, missingReason? }` → `srId` | `[门禁8]` 签字与缺签原因二选一；`needQuote=true` 同事务进报价池；提交即本次完工 |
| `POST /work-orders/{id}/completion-paper` | `field.execute` | `{ content, photoFileIds[], signatureFileId?, missingSignature, missingReason? }` → `cpId` | `[门禁7]` 有未完成阶段返回 `409 STAGES_OPEN`；`[门禁8]` 缺签须填原因；提交即整单完工 |
| `POST /work-orders/{id}/travel-expenses` | `field.execute` | `{ transportMode, amount, receiptFileId?, remark? }` → `expenseId` | `TAXI` 缺 `receiptFileId` 返回 `400 RECEIPT_REQUIRED`；提交后可追加修订且不改已签正文 |
| `POST /work-orders/{id}/rework` | `dispatch.write` | `{ reason, stageSummary }` → `newOrderId` | 另建返修工单并关联 `parent_order_id` |

---

## 3. 九道系统硬门禁统一错误码字典（前后端共用）

| 门禁 | HTTP | 错误码 `code` | 前端简体提示文案 | 触发接口 |
| --- | --- | --- | --- | --- |
| **门禁 1** | `400` | `CONTRACT_REQUIRED` | 请按合同编号＋客户名称选定合同，新客请先建档 | `POST /calls` |
| **门禁 2** | `400` / `409` | `RESULT_REQUIRED` / `CALL_CLOSED` | 请填写处理结果 / 该 CALL 已关闭，不能再转单 | `POST /calls/{id}/route`、转单入口 |
| **门禁 3** | `403` | `OWNER_ONLY` | 仅当前负责报价员本人可确认中单 | `POST /quotations/{id}/win` |
| **门禁 4** | `409` | `MR_EXISTS` / `DISPATCH_EXISTS` | 该标书已关联原材料单（已复用）/ 已派工请勿重复 | 第 2 批标书转 MR / 派工 |
| **门禁 5** | `409` | `PO_INCOMPLETE` / `NOT_RELEASED` | 采购 PO 尚未到齐，已锁定禁止放行 / 本阶段未放行禁止开工领料 | `POST /stages/.../releases`、`/start` |
| **门禁 6** | `409` | `ISSUE_LIMIT` | 超出本阶段已放行可领数量，请等待下一批放行 | `POST /releases/.../issues` |
| **门禁 7** | `409` | `STAGES_OPEN` | 尚有未完成施工阶段，禁止提交最终完工纸 | `POST /work-orders/.../completion-paper` |
| **门禁 8** | `400` | `SIGN_REQUIRED` / `REASON_REQUIRED` | 请客户签字或勾选缺签 / 勾选缺签时必须填写缺签原因 | `POST .../sr`、`.../completion-paper` |
| **门禁 9** | `403` / `409` | `LEDGER_IMMUTABLE` / `ALLOC_DUP` / `ALLOC_LIMIT` | 财务原账严禁删除，请走人工红冲 / 重复或超额分摊 | 第 3 批财务票款与分摊接口 |
