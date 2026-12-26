# PR03 报价管理 · F05～F08 / 门禁 3

1. **入池**　V3 新建报价、版本、文件及关联表，并提前建立 PR04 所需的物料申请和阶段表。后续迁移请增量扩展。CallService 分流 QUOTE_POOL 时在原事务入池。报价员也可选合同新建，专用选约接口只返回 ID、合同号与客户名。SR、TENDER 预留来源编号，暂未联查后续模块。
2. **认领与升版**　PC 的 Quotes.vue 调用 quotations 接口。公共池、本人和全部列表按 ID 倒序，每页 50 条。QuotationService 先锁报价再查接手人。版本明细使用 model、qty、unitPrice 和可选 discount。行金额四舍五入到分后减行折扣，汇总后再减整单折扣，两者均为金额。接受后锁定指定版本。
3. **确认附件**　先以 multipart 的 file 字段上传，取返回的 id 组成 attachmentFileIds。支持 PDF、PNG、JPEG，每份最多 10 MB。StorageService 本地实现默认写入 JVM 临时目录下的 ec-workorder-files，可用 ec.storage.root 指定持久目录。下载走鉴权接口，未绑定附件限上传者。
4. **成交与丢单**　本人提交 versionId 和按顺序排列的阶段名称字符串数组 stages。中单以 X-Idempotency-Key 重放，改参返回冲突。报价、唯一 MR、阶段和审计同事务提交。拒绝填写原因，归档后不生成 MR。
5. **验证**　local 环境用 cs 分流，quoter1 和 quoter2 分别登录抢单。QuotationTest 覆盖并发、附件、历史、越权、重复中单和丢单。测试仅使用空白隔离库，按 PR02 配置 TEST_DB_PORT、TEST_DB_PASSWORD 和 LOCAL_PASSWORD。在 app 下执行 `npm ci && npm run build` 和 `mvn -B -f api/pom.xml test`。
