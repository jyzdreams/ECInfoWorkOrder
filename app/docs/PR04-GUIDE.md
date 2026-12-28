# PR04 内部仓库 · F09～F11 / 门禁 5

- **入口**　local 环境以 warehouse1 和 LOCAL_PASSWORD 登录 PC，进入「内部仓库」。仓管和管理员可写，主管、报价员、财务只读。用 PR03 报价中单生成 MR，在「库存台账」按库位和 SKU 填写盘点后的实存总量。
- **核库**　在「材料需求」打开 MR，按阶段添加需求，先预留同 SKU 旧货，再按供应商拆单。采购窗口只填写本单需要的行。缺口等于需求减预留减全部已订量，收货不重复扣减缺口。
- **收货**　逐行登记本次到货量。例如采购单两行分别订 3 和 2，第一行到齐后整单显示「部分到货（锁定 3/5）」。第二行到齐后该单显示「已到齐（待放行）」。其他 PO 独立判定，MR 保持备料中，PR05 再显式放行。
- **代码**　PC 见 `pc/src/views/Warehouse.vue`。API 见 `api/src/main/java/com/ec/workorder/modules/warehouse/` 下的 WarehouseController、WarehouseService 与各 Mapper。以 `/api/v1` 为前缀，GET 和 POST 共用 `/stock`，GET `/mrs`、`/mrs/{id}`，POST `/mrs/{id}/lines`、`/mrs/{id}/reserve`、`/mrs/{id}/pos`、`/pos/{id}/receipts`。建 PO 支持 X-Idempotency-Key。
- **迁移**　V4 沿用 V3 的申请与阶段，增加 mr_lines、stock_balances、stock_reservations、purchase_orders、po_lines、po_receipts 和每日编号表 po_sequences。预建 material_releases、release_lines、material_issues、material_returns，不写入放行记录。
- **自测**　在 app 目录配置 JDK 21、独立空白 MySQL 8 的 ec 库及 ec 用户，设置 TEST_DB_PORT、TEST_DB_PASSWORD、LOCAL_PASSWORD，执行 `npm ci && npm run build && mvn -B -f api/pom.xml test`。WarehouseTest 覆盖预留、超占、拆单、幂等、整单锁定、超收、只读权限和审计。
