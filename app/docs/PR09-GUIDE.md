# PR09 · 即时维修、现场收款与 CM 紧急直派

## 现场签交与补报价（F21～F22）

1. 师傅在 H5 开工后进入「填交服务单」。检修任务勾选「现场即时维修（客户已同意）」后，可登记现场已收款、港元金额、方式、备注和凭证。签字或填写缺签原因后提交即完工。旧返修单按原工单关联区分，保留原签交流程。
2. 主管或财务在完工详情核对金额与凭证。已收款的服务单显示「已现场收款 · 免二次收款」。此标记不限制后续开票。
3. 报价员在 PC「报价管理 → 即时维修 · 后补报价」按工单号或合同号查询，核对明细和金额后确认归档。每份服务单只保存一份记录，不再走客户接受、中单或生成材料单（MR）。

接口以 `/api/v1` 为前缀。原 `POST /dispatches/{id}/sr` 增加即时维修及收款字段。用 `GET /instant-repairs` 查询，`POST /instant-repairs/{服务单ID}/quote` 归档。V7 在 service_reports 保存收款信息，在 instant_quotes 以 report_id 唯一键防重。

## 紧急直派与撞期（F23～F24）

主管在「排期派工 → CM 紧急直派」选择合同、本区师傅和香港时间，填写问题并设置紧急标记。管理员可跨区。无需先建 CALL 或报价。师傅开工后可交服务单或完工纸，工单锁保证两者只能成功一份。

`GET /work-orders/cm/contracts` 选约，`POST /work-orders/cm` 直派或受阻回排。服务端锁定师傅，按香港日期检查有效派工。撞期返回 409 CM_CONFLICT 和原单明细。返回调整时不建单，确认时 PC 回传 confirmConflict 与已查看的冲突列表。新增冲突须重新核对。预警和确认均写审计，原排程不变。

## 代码与验证

后端从 modules/field/service/CompletionService 和 modules/instant/service/InstantService 读起。前端入口为 mobile/Completion.vue、pc/src/components/CmDirect.vue 和 InstantArchive.vue。V7 另为 work_orders 增加问题描述及紧急标记。

在 app 目录执行 `bash verify.sh`（Docker 隔离库）。已有独立空库时，设置 TEST_DB_PORT、TEST_DB_PASSWORD、LOCAL_PASSWORD，以 JDK 21 运行 `mvn -B -f api/pom.xml test` 和 `npm ci && npm run build`。InstantAndCmTest 覆盖收款凭证、权限、归档防重、撞期确认、原排程保护与并发签交互斥。
