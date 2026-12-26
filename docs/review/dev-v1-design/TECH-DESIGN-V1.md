# EC 工单系统一期技术架构与数据库 Schema 设计评审稿

Step 0 · 2026-12-26 · 待 Michael 决策。依据 PRD V2.0（8f6aec69f66927c004a82e9b0ddf1570f413cd3b，docs/knowledge/04-requirements/prd-v2/01～07），只读参考 PC 与手机原型。本文为设计，未实施或验收。

**建议批准第六节 A/A/A。** 两个前端共用一个 API 和一个事务数据库。首批先打通 CALL → 报价 → 仓配 → 完工纸。**排期风险**见第五节，标书防重仍是首批验收条件。

## 1. 技术栈与部署

| 边界 | 推荐方案与理由 |
|---|---|
| app/pc、app/mobile | Vue 3 + TypeScript + Vite 两个独立入口，共享 app/shared 的 OpenAPI 类型和繁简词库。PC 用 Element Plus 做密集表格。师傅用在线 H5，390px 单列、底部大按钮、一键拨号、相机多图、Canvas 手签。切换语言保留输入，断网显示未提交，重试沿用请求号。 |
| app/api、app/db | NestJS 模块化单体，REST /v1，PostgreSQL + SQL 迁移。认领、中单建 MR、库存扣减及分摊均能在单库内原子完成。HTTPS 同源会话、HttpOnly Cookie、写请求校验 CSRF，服务端逐对象鉴权。 |
| 文件 | 私有 S3 兼容存储，本地 MinIO。短效授权上传，校验大小、真实类型、归属和摘要后登记 files；业务只引用已确认文件 ID。下载按原单权限签发短链，原件版本保留。 |
| app/ops | 拟在 app/ 下执行 docker compose up --build，依次健康检查、迁移、装入本地虚构样本、启动双端和 API。生产用同版镜像、反向代理 TLS、托管 PostgreSQL 与私有桶，禁用样本。迁移前备份，定期联测数据库恢复与原件读取，兼容迁移后可回退应用镜像。 |

新工程仅在批准后建立。构建上下文限定 app/，与 prototype/、project-hub/ 无源码、运行时、缓存或数据依赖。

## 2. 数据库设计

**15 张核心表**按业务主记录计，另列必须独立落库的明细、流水和权限表。各表默认 id UUID 主键，→ 为外键，U 为唯一索引，I 为普通索引，? 为可空。外键默认建索引并限制删除。单号 text，金额 numeric(18,2)，数量 numeric(18,3)，时间 timestamptz，按香港时区显示。各对象独立状态，完工、开票、收款分别计算。

| 核心表 | 关联、字段与索引 |
|---|---|
| 1 customers | name 必填可重名，联系人、电话、默认地址，I(name) 用 trigram 模糊检索 |
| 2 contracts | customer_id→customers，一客多约；contract_no 必填非主键，eca_code 单列 ECA/ECB，legacy_no 原样存 001234，I(contract_no trigram)、I(eca_code) |
| 3 calls | contract_id→contracts，问题、地址电话快照、优先级、route、result、supervisor_id?→users；待分流仅可转即场关闭、公共池或指定主管，紧急只提序，I(contract_id,created_at) |
| 4 tenders | customer_id→customers、contract_id?→contracts、名称、截标默认所选日期 17:00、递交时间、owner_id?→users；待投标、已投标、已中标、未中标、已取消、不投标，末三项归档无下游；中标人工选 P/M/M+P，I(status,deadline) |
| 5 quotations | contract_id→contracts，来源可关联 calls、service_reports、tenders；owner_id?→users、claimed_at、类别、报价号、won_version_id?→quotation_versions。I(status,created_at)，公共池空负责人，认领后跟进，拒绝关闭，接受后本人中单 |
| 6 quotation_versions | quotation_id→quotations，U(quotation_id,version_no)，V1/V2/V3 只追加，物料服务快照含型号、量、单价、折扣；确认附件 0..N，成交版用复合外键保证属于本报价 |
| 7 material_requests | tender_id?→tenders、quotation_id?→quotations 各自非空时唯一，至少一个来源；成交版→quotation_versions。待核库、备料、部分/全部放行、已领完，I(status,created_at) |
| 8 purchase_orders | mr_id→material_requests，供应商、采购号 U(po_no)、独立客户 PO 引用，I(mr_id,status)，一 MR 多 PO；待到货、部分锁定、到齐按全单逐行判定 |
| 9 material_releases | stage_id→work_stages，操作者→users、显式放行时间，U(stage_id,batch_no)，按批通知主管 |
| 10 work_orders | contract_id→contracts，call_id?→calls，mr_id?→material_requests，parent_order_id?→本表。检修、普通 P、即时 P、CM 直派、M；M+P 从开始共用 group_id 分两轨。U(mr_id,轨道) 限原始主单，返修另建。I(status,contract_id) |
| 11 dispatches | order_id→work_orders，stage_id?→work_stages，师傅与主管→users，起止、状态、受阻原因。I(technician_id,start_at)，同阶段同师傅仅一条有效派工，回排保留原记录 |
| 12 maintenance_plans | contract_id→contracts，起止、总次数 n、周期；I(end_date,status)，k 取已交 SR 的不同期次，过期 k<n 保留余次补做 |
| 13 service_reports | dispatch_id→dispatches，visit_id?→plan_visits，U(dispatch_id)、U(visit_id)，检修、即时、M 或 CM；需要报价时携货品/型号/位置多行进池，M 新故障另开 P |
| 14 completion_papers | order_id→work_orders，U(order_id)，普通 P 最终完工纸或 CM 选用，提交即完工，无主管审批 |
| 15 invoices | contract_id→contracts，quotation_id?→quotations、order_id?→work_orders，U(invoice_no)，I(status,due_date)，金额、欠件、特批原因。完工前后可一单多票，退补件不回写履约 |

**配套表**沿用上述主键约定，以下同名业务 ID 均外键指向对应主表。

- 仓配。work_stages 按 MR 分阶段，U(mr_id,seq)，开单即登记全部计划阶段，关联工单。mr_lines 存阶段、SKU、需求量；stock_balances 按库位和 SKU 唯一，reservations 关联库存与需求行，先锁库存预留旧货，再按缺口建 po_lines（PO、需求行、订购量、实到量），receipts 逐笔追加。release_lines 关联放行批、需求行和已预留库存或齐套 PO 行，锁来源防重复占用。material_issues 按放行行记领用，material_returns 按领用记录退仓，累计退量不超领量，退入可用库存，不自动增加原放行额度。
- 现场。plan_visits 关联计划，U(plan_id,期号)，自定义日期。两种单据均存正文快照、签名文件、missing_signature、reason、photo_ids 数组、提交人和时间。签署后只读，CM 锁工单互斥选单。travel_expenses 按工单追加修订，记录交通方式、金额、前版 ID、receipt_file_id→files，Taxi 必须有收据图片。文件关联表按父单与文件唯一，照片数组由关联表投影。
- 财务。payments 记转账流水、金额、现场来源及交款状态，U(渠道,流水号)。payment_allocations 以 payment_id→payments 和 invoice_id→invoices 建 N:M 分摊，U(payment_id,invoice_id)，金额正数。finance_reversals 关联原发票、收款或分摊之一，追加红字金额、原因、经办人、时间；锁原账限制累计冲销额，冲销已分摊票款须同步冲回对应分摊。应收余额为净票额减净分摊，收款余额为净收款减净分摊，按票展示未收、部分、结清或红冲。
- 权限。users、roles 各有唯一登录名或角色码，user_roles 双外键唯一，role_permissions 按角色、资源、动作、范围唯一。按 PRD §6.1 初始化 CS、标书组、报价员、主管/CR、仓库/采购、师傅、财务/会计、管理员/老板。默认拒绝，师傅仅本人任务，管理员财务只读。audit_logs 只追加，I(对象类型,对象ID,时间)，记用户、动作、请求号、关键前后值与原因，成功同事务写入，拒绝独立记录。看板按相同数据范围聚合商机、履约、库存、应收。

## 3. 九道后端硬门禁

以下写接口省略 /v1 和资源 ID。事务内先锁父记录（FOR UPDATE）再重查状态，所有相关写入口遵循相同锁序。U(用户,操作,请求号) 保存请求摘要和结果，同请求重放返回原结果，异参拒绝。失败整体回滚，端上按错误码翻译。

| PRD §3.2 | API 与事务约束 | 错误码与提示 |
|---|---|---|
| 1 | POST /calls 校验可见合同，非空外键 | CONTRACT_REQUIRED 请按合同编号＋客户名称选合同，新客先建档 |
| 2 | POST /calls/route 锁 CALL，关闭 CHECK 结果非空白；报价与派工入口复查来源状态 | RESULT_REQUIRED 请填写处理结果；CALL_CLOSED 已关闭，不能再转单 |
| 3 | POST /quotations/win 锁已接受报价，核会话本人及成交版，同事务建 MR | OWNER_ONLY 仅接手报价员可确认中单 |
| 4 | POST /tenders/mr 与补报价中单统一先锁标书，按唯一来源复用 MR 并返回原 ID，派工检查主单及有效派工唯一键 | MR_EXISTS 已关联原材料单；DISPATCH_EXISTS 已派工，请勿重复 |
| 5 | POST /releases、/issues 锁来源 PO，任一行实到不足则整张锁定；本阶段齐套后须显式放行，其他阶段独立 | PO_INCOMPLETE 到货 3/5，请等齐；NOT_RELEASED 请先放行 |
| 6 | POST /issues 锁放行行，检查正数且累计领用加本次数量不超本阶段该行放行量 | ISSUE_LIMIT 超过可领量，请等下一批放行 |
| 7 | POST /completion-papers 锁普通 P 及阶段清单，禁止空计划或有未完成阶段，增改阶段也锁主单 | STAGES_OPEN 请先完成所列剩余阶段 |
| 8 | POST /service-reports、/completion-papers 用 CHECK 保证有效签名与缺签二选一，缺签原因去空白后非空，同步记人和时间 | SIGN_REQUIRED 请签字或勾缺签；REASON_REQUIRED 请填写缺签原因 |
| 9 | DELETE /invoices、/payments 禁用，数据库撤销原账改删权。POST /allocations 锁收款再按 ID 锁票，校验唯一键、净可用额及票余额 | LEDGER_IMMUTABLE 请走人工红冲；ALLOC_DUP 已分摊；ALLOC_LIMIT 超过可分摊余额 |

## 4. 香港客户待签批项

policy_versions 按规则码、版本唯一，保存参数、适用范围、生效时间、审批人及回执文件。单据引用生效版，历史不回算。配置只能选择已实现策略，九道门禁不可关闭。C-13 合并跟踪改料问题。

| 编号 | 过渡处理与可配置项 |
|---|---|
| C-01 | 按批开模块。暂缓无报价客户 PO 直单、Peachtree、自动外发邮件短信；废弃宜搭对接，仅提供电子单与打印，实体归档线下办 |
| C-02 | 投诉关闭、标书重开、M 和组合结案、CM 收费分别配置，暂人工备注流转，不自动关合同 |
| C-03 | 按人导入区域读写名单及标书交接、保养排期、特批权限。跨区候选接口只返主管 ID、姓名、区域，不扩大单据权限 |
| C-04 | 放行动作独立授权给仓库或采购，记录实际放行人 |
| C-05 | CM 撞 PM 只警示，主管人工协调，保留冲突与决定 |
| C-06 | 现场收款绑定原交易，补报价免再收，交款岗位与对账状态分设 |
| C-07 | 保留来源 CALL 与后续关联号，预留续办或另开策略 |
| C-08 | 即时暂用 SR，CM 可选单，打印模板与补证附件分离 |
| C-09 | number_rules 配 M 前缀、补零宽度、后缀及政府号绑定时点，按号段锁计数器，新发号段内唯一，历史号不重编 |
| C-10 | 首尾期、续保提醒、次数变更按计划版本管理，已做期次冻结 |
| C-11 | 独立 SR 入口默认关闭，CALL 可空，已交更正另挂补证 |
| C-12 | 配照片数量、大小、保留期与调阅范围，未定前保留原件 |
| C-13 / OPEN-10-26-01 | change_requests 关联原成交版、MR、PO、派工，记录撤单/错料差异、审批权和处理结果。先人工核查，后续可追加补单，禁止覆盖原版、已发 PO 或静默改排程 |
| C-14 | 组合拆账、折扣、部分分摊、退款及贷项审批分设规则，暂人工分摊和红冲，关联会计回执 |
| C-15 | 标书与邀请报价仅关联，回标回执及日期映射另存，不互相覆盖 |
| C-16 | 设备借用、吊机及升降机入口关闭，二期另评 |

## 5. 第 1 批开发与验收里程碑

按表顺序提交子 PR。以下为待实现脚本名，在 app/ 执行 pnpm test:step 加表中参数，每次重建隔离测试库，失败返回非零。

| PR / 功能 | 参数 | 可验证输出 |
|---|---|---|
| 01 F01～F02 | contracts | 建双端骨架、鉴权审计与迁移。重名客户、一客多约、001234 和政府号可区分，单框查合同 |
| 02 F03～F04 | calls | 同约连建三 CALL，测无合同、空结果拦截和解除；关闭零衍生、入池、紧急跨区选主管无自动派工；越区读单被拒 |
| 03 F05～F08 | quotes | CALL/SR 来源入池，两人并发仅一人认领，V1 保留、V2 本人成交重试仅一 MR；拒绝零 MR，附件零份或多份均可 |
| 04 F09～F11 | stock | 旧货先占，缺口拆两 PO，第一张 3/5 锁定，第二张到齐仍待放行 |
| 05 F12～F13 | release | 放行第二张对应阶段并通知主管，并发超领拒绝，余料退库对账，第一张补齐后独立放行 |
| 06 F14～F15 | dispatch | 可预排，未放行禁开工，受阻填原因后回排；390px 当日任务无横滚，切繁简、拨号和上下文正确 |
| 07 F16～F18 | finish | 未全完被拒，全完后测手签与缺签原因、多图、Taxi 无收据被拒、后补正文不变；提交即完工，返修关联可空 |

**验收安排。** PRD §2 将路径 1～4 标为首批必过，但路径 4 的 F19～F20 位于第二批。建议 PR03 同步准备中标直申 MR 后补报价的并发防重测试，第二批最先交付标书双路径并补跑端到端。若首批必须独立签收，须前移 F19～F20；路径 4 未通过前首批只能报部分完成。路径 5 在第二批验证 M 的 1/4、过期 3/4 补做与组合双轨，路径 6 在第三批验证两票共用转账、红冲及刷新后余额。

每批由 Win/Mac QA 同测同一候选 SHA，使用授权脱敏香港合同样本，记录角色、输入、阻断与解除、状态回写及审计 ID，证据留库外。双端 PASS 后交 Michael 终审，客户签批另记。

## 6. Michael 拍板单

| 决策 | A（推荐） | B 与代价 |
|---|---|---|
| ① 技术栈 | Vue 3 + NestJS + PostgreSQL，双端共享类型，单库事务 | Vue 3 + Spring Boot + PostgreSQL，适合已有 Java 团队，需维护跨语言契约 |
| ② 移动交付 | 独立在线 H5，免安装，现场提交须联网 | 离线 PWA，需追加本机敏感资料保护、同步与冲突测试 |
| ③ 环境与运维 | 本地 Compose，生产托管数据库与私有对象存储，减少值守 | 客户自托管全套，需落实备份恢复、升级及值守责任 |
