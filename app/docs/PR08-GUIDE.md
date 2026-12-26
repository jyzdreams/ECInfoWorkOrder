# PR08 · 标书与材料单（F19～F21、门禁 4）

**入口**　用 local 环境的 `tender1` 和 `LOCAL_PASSWORD` 登录 PC「标书管理」。选择客户、标题和截标日期（香港时间默认 17:00），可后补同客户合同。待投标可取消或不投标。提交后可登记中标（P、M、M+P）、未中标、取消或不投标。三类归档均不生成下游单据。

**接口**　前缀 `/api/v1/tenders`。读权限可 GET 列表（status、q、before）及 `/{id}` 详情。标书专员和管理员可 GET `/options`（传 customer 查合同），POST 新建，PUT `/{id}` 编辑，POST `/{id}/submit|decide|mr|quote`。直申可传 `{"stages":["布线","安装"]}`，省略时默认施工。相同操作人和幂等键重放首次响应。

**两条路径**　中标后可直申材料单（MR）。绑约后可建主工单或发起关联报价。用 quoter1 认领、建版本、接受并中单。已有 MR 时核对原编号、原阶段与复用提示。若先报价中单，再直申也返回同一张 MR。另一报价不能覆盖已关联的中单版本。

**代码定位**　V6__tenders.sql 新增 tenders、权限和两条外键，沿用 V3 的 tender_id 唯一键。后端 modules/tender 负责流转，QuotationService.win 按标书、报价、MR 顺序锁定，material 统一建单或补关联。WorkOrderMapper 支持无报价来源。前端见 pc/src/views/Tenders.vue 与 shared/StatusTag.vue。

**自测**　在 app 目录运行 `bash verify.sh`（Docker）。已有隔离空库时配置 TEST_DB_PORT、TEST_DB_PASSWORD、LOCAL_PASSWORD，以 JDK 21 执行 `npm ci && npm run build && mvn -B -f api/pom.xml test`。TenderTest 覆盖归档、授权、审计、并发、两种先后顺序及工单和派工防重。
