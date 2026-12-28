# PR05 · 阶段放行、领料和余料退仓

**从仓库页核查**　以 warehouse1 打开 MR，按阶段勾选来源。同一张采购单只到 3/5 时整单锁定，另一张已到齐的采购单可独立放行。以 sup_hk 打开仓库的「已放行通知」查看批次。仓管选领料人后逐行出库，在原领用流水下退仓。

## 接口与账务

下列路径均以 `/api/v1` 开头。放行和领料支持 `X-Idempotency-Key`。

- `POST /stages/{stageId}/releases` 按 MR、阶段、来源依次加锁。STOCK 的 sourceId 指预留记录，PO 的 sourceId 指采购单，配合 mrLineId 定位采购行。未齐返回 PO_INCOMPLETE。页面按勾选来源的剩余量放行，接口支持分批指定数量。
- `POST /releases/{releaseId}/issues` 锁放行行，累计超领返回 ISSUE_LIMIT。旧货同时扣实存和预留。全部需求领完后 MR 进入 FULLY_ISSUED。
- `POST /issues/{issueId}/returns` 锁原领料流水，超退返回 RETURN_LIMIT。旧货退回原库位，采购余料按 SKU 进入 RETURN 库位。退仓不恢复可领量，选填备注保存在审计快照。
- `GET /mrs/{id}` 展开批次、放行行、领退流水。`GET /releases/notices` 用已提交的放行批生成通知，仓库读权限可见。`GET /releases/recipients` 供有领料权限的仓管选择人员。

## 代码与自测

沿用 V4 四张放行及领退表，无新表。后端入口在 `modules/warehouse` 下的 WarehouseController、ReleaseService、BatchMapper，前端在 `pc/src/views/Warehouse.vue`。WarehouseReleaseTest 覆盖双采购单、并发、幂等、库存及审计。

在 app 目录执行 `bash verify.sh` 可用 Docker 创建独立测试库。已有隔离空库并配置 TEST_DB_PORT、TEST_DB_PASSWORD、LOCAL_PASSWORD 时，使用 JDK 21 执行 `npm ci && npm run build && mvn -B -f api/pom.xml test`。
