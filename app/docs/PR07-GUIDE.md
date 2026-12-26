# PR07 · 现场交单、完工和返修

**数据范围**　无新增表或迁移。沿用 V5 的派工、工单、服务单、完工纸及车资表，V3 的报价、文件及文件关联表，以及现有施工阶段和审计表。

**入口**　后端从 `modules/field/controller/CompletionController.java` 进入 `service/CompletionService.java`。以下路径统一加 `/api/v1`。写入带 `X-EC-Request: 1`，重试复用原 `X-Idempotency-Key`。

| 接口 | 规则 |
|---|---|
| POST /dispatches/{id}/sr | 本人已开工派工或管理员代交。签字与缺签二选一，缺签必填原因。提交后阶段完成，检修单直接完工。现场报价同事务入公共池。 |
| POST /work-orders/{id}/completion-paper | 普通维修须有阶段且全部完成。与服务单共用签字门禁，两种单据只提供新增和查询。 |
| POST /work-orders/{id}/travel-expenses | 出租车必传收据。省略 prevId 新增，指定本人本单末次记录追加修订。 |
| POST /work-orders/{id}/rework | 主管或管理员对完工单新建独立 P_INSTANT 返修单，以 parent_order_id 关联。原因及阶段说明存创建审计。返修另派工、交服务单后交完工纸。 |
| GET /work-orders/{id}/summary | 查询阶段、单据、附件、车资链和关联返修。师傅只读本人派工范围。 |

**操作**　H5 从 `mobile/Tasks.vue` 选择派工日期，在 `Completion.vue` 签字、勾缺签、传照片或后补车资。文件走 POST /files/upload 和 GET /files/{id}。PC 从 `Dispatch.vue` 工单列表打开 `CompletionDetails.vue` 查看附件及发起返修。

**自测**　在 app 目录执行 `bash verify.sh`（JDK 21、Node、Docker Compose）。`FieldCompletionTest.java` 覆盖检修、分阶段维修、签字拦截、报价、附件权限、车资修订、返修和审计。双端 QA 另按同一候选提交验收。
