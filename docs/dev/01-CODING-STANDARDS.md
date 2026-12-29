# SDD-01 · 工程代码宪法与开发规范

> **版本**：`v1.0.0`（2026-12-26 · 待 Michael 终审）  
> **适用范围**：正式系统 `app/` 全部代码（`PR01～PR07` 及第 2、3 批）。**所有开发者与 AI 开工前必读，严禁私自改写架构风格。**  
> **样板参照**：`PR01`（`com.ec.workorder.modules.registry` + `app/pc/src/views/Registry.vue` + `app/docs/PR01-GUIDE.md`）。

---

## 1. 仓库与目录隔离红线

1. **工程边界**：全部正式代码仅放 `app/`（`app/api`、`app/pc`、`app/mobile`、`app/shared`、`app/docs`），与 `prototype/`、`project-hub/` 零源码、零运行时、零缓存耦合。
2. **分支门禁**：开发仅在独立分支 / worktree 推进；经 QA 验收并由 Michael 确认后最多合入 `t3/ec-working`；**`app/` 暂不合入 `main`**，严禁直推 `main` 或触发 GitHub Pages。
3. **每包标配导读**：每个 PR 交付时必须附 1 页 `app/docs/PRxx-GUIDE.md`（写清新增表、接口清单、核心文件位置与一键自测命令），供 Michael 3 分钟核查可控性。

---

## 2. Java 后端规范（Java 21 + Spring Boot 3 + MyBatis-Plus 3.5+）

### 2.1 强制标准分包（根包 `com.ec.workorder`）

```text
app/api/src/main/java/com/ec/workorder/
├── Application.java                  # 启动入口
├── common/                           # 统一 Result<T>、BizException、GlobalExceptionHandler、AuthInterceptor、Permission、AuditService
├── config/                           # MybatisPlusConfig、WebMvcConfig、LocalSeedRunner（仅 local profile）
├── storage/                          # StorageService（统一抽象 MinIO 与阿里云 OSS，业务层禁止直连云 SDK）
└── modules/
    ├── auth/                         # 登录、Session、RBAC、AuthProvider（预留钉钉免登 501）
    ├── registry/                     # PR01: F01 客户建档 + F02 合同四字段检索
    ├── call/                         # PR02: F03~F04 CALL 受理、三向分流与即场关闭
    ├── quotation/                    # PR03: F05~F08 报价公共池、多版本与本人中单
    ├── warehouse/                    # PR04~PR05: F09~F13 MR 核库、PO 锁死、放行与领退料
    ├── field/                        # PR06~PR07: F14~F18 派工、师傅 H5、SR、完工纸、车资、返修
    ├── tender/                       # 第 2 批: F19~F21 标书双路径与复用 MR 防重
    ├── maintenance/                  # 第 2 批: F22~F28 即时维修、CM、周期 M 与 M+P 双轨
    └── finance/                      # 第 3 批: F29~F35 独立开票、共享分摊、人工红冲与报表
```

每个业务模块内部**强制四层清晰分离**：
- `controller/`：只做路由、参数 `@Valid` 校验、权限注解 `@Permission(...)`、调用 Service 并包装 `Result.ok(...)`；**禁止出现任何 SQL 或业务分支**。
- `service/`：核心业务编排、`@Transactional` 事务边界、悲观锁顺序、门禁校验与 `audit.append(...)` 留痕。
- `mapper/` + `resources/mapper/*.xml`：单表增删改查用 MyBatis-Plus `BaseMapper<T>`；联表查询、模糊搜索、悲观锁 `FOR UPDATE` 写进对应 XML 或 `@Select`（全参数化 `#{...}`，严禁 `${...}` 拼 SQL）。
- `entity/` & `dto/`：数据库实体与接口入参/出参严格分离；**严禁使用 `Map<String, Object>` 传递业务对象**。

### 2.2 事务、锁序、幂等与审计红线

1. **统一悲观锁序（防死锁与并发穿仓）**：凡涉及状态推进、库存扣减、放行领料、分摊红冲的写操作，事务内先对父单 `SELECT ... FOR UPDATE` 再重查状态；跨表加锁固定从上游到下游：`customers → contracts → calls / tenders → quotations → material_requests → purchase_orders / work_stages → work_orders → dispatches → invoices / payments`。
2. **写请求防重与 CSRF**：所有写接口（含 `POST /auth/login`）必须由 `AuthInterceptor` 校验请求头 `X-EC-Request: 1`；核心建单/放行/领料/分摊接口按 `X-Idempotency-Key` 做同人同动作幂等防重。
3. **只追加审计**：关键写操作（建档、改状态、分流、中单、放行、领退、完工提交、缺签、车资后补、开票/收款/红冲）同事务写 `audit_logs`（`user_id / action / entity / entity_id / before_data / after_data`），严禁物理删改审计表。
4. **错误码与状态码统一**：业务拦截一律抛 `new BizException(HttpStatus, "ERR_CODE")`，由 `GlobalExceptionHandler` 输出 `{ "code": "ERR_CODE", "data": null }`，禁止吞异常或返回含糊 `500`。

### 2.3 强制中文业务注释

- 每个 Controller/Service 方法及关键门禁 `if` 判断前**必须写一行中文注释并挂钩 PRD 编号或门禁编号**，例如：
  - `// [F01] 允许重名客户，按自增 ID 区分`
  - `// [门禁5] 单张 PO 任一行实到量不足时整张锁定，禁止放行`
  - `// [门禁8] 缺客户签字时必须填写非空缺签原因`

---

## 3. Vue 3 前端规范（PC 管理端 + 钉钉在线 H5）

### 3.1 目录与组件边界

- **`app/pc/src/`**（桌面管理端）：标准拆分 `api/`、`views/`、`components/`、`types/`、`language.ts`；全部表单与表格统一采用 **Element Plus**（`el-form`、`el-input`、`el-select`、`el-table`、`el-dialog`、`el-button`），禁止混用裸 `<input>`。
- **`app/mobile/`**（钉钉在线 H5）：专为现场师傅 390px 单列触控设计，零整页横向溢出；所有钉钉容器能力（免登、拍照）必须经 `dingtalk.ts` 抽象层调用，本地与 QA 环境保留账号登录。
- **`app/shared/`**：双端复用 `api.ts`（统一附带 `X-EC-Request: 1` 与 `{code, data}` 解包）、`useSession.ts`、`useSearch.ts`。

### 3.2 文案、语言与错误提示红线

1. **默认纯简体 + 一键简繁**：PC 与 Mobile 界面默认均为**纯简体中文**，顶栏统一提供 `简 | 繁` 实时切换；全站统一称 **「完工纸」**，不在业务界面裸露英文缩写 `CP`。
2. **前端按错误码翻译人话**：收到后端错误码（如 `PO_INCOMPLETE`、`LINKED_RECORDS`）时映射为明确中文提示，禁止直接弹出原始堆栈或英文 `409`。
3. **无静默失败**：提交按钮必须带 `loading / disabled` 防连点，接口失败必须有 `ElMessage` / 明确提示。

---

## 4. 数据库与测试提交红线

1. **Flyway 不可篡改**：已提交并验证过的 `Vx__*.sql` 迁移脚本**严禁事后修改**，新增表或字段一律追加 `V(x+1)__*.sql`。
2. **字段精度与时区**：主键 `BIGINT AUTO_INCREMENT`，单号 `VARCHAR(128)`（历史纸单号原样字符串保留前导零），金额 `DECIMAL(18,2)`，数量 `DECIMAL(18,3)`，时间 `DATETIME(3)` 统一香港时间 `UTC+8`。
3. **严禁外键级联删除**：所有业务外键默认 `ON DELETE RESTRICT`，由数据库层兜底防误删。
4. **交付前自检门禁**：每个 PR 推送前必须通过 `npm ci && npm run build`（双端 `vue-tsc` + `vite build` 0 报错）及 `mvn -B -f api/pom.xml test`（全新空白 MySQL 8 库跑通 Flyway + MockMvc 正常与拦截用例）。
