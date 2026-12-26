# PR06 · 排期派工与师傅当日任务

## 从主管到现场

1. 本地以 `sup_hk` 进入 PC「排期派工」。选择已转派工且指定主管的 CALL，或由成交报价生成的 MR。建单后选择阶段、师傅、起止时间。「待放行预排」可以保存。
2. 当日排给 `tech1`，在 H5 登录后查看任务和拨号。日期按香港时间取派工开始日。未放行点「开工」返回 `409 NOT_RELEASED`。仓管按 PR05 放行后刷新即可开工。
3. 填原因提交「受阻回排」。主管按原排期日期或「全部日期」筛选受阻记录，点「发起回排」，核实新时段、师傅后确认。原记录保留，新记录另有编号。切换 `tech2` 验证隔离。示范账号仅由 local 初始化，使用 LOCAL_PASSWORD。

## 代码入口与边界

- `modules/field` 下的 FieldController 接收类型化表单，FieldService 编排事务，两个 Mapper 负责联查和锁。建单锁来源，派工锁阶段和工单，开工和受阻再锁派工。MR 必须指定本单阶段。已施工阶段可继续回排，已完成阶段不可开工。
- `GET /api/v1/work-orders/sources` 返回可建单来源，`work-orders` 按阶段列出选项。建单与派工支持 X-Idempotency-Key。派工查询强制师傅本人范围。查约使用 contracts.search，师傅无独立客户目录权限。
- PC 入口为 Dispatch.vue，移动端为 Tasks.vue，共用 shared/field.ts。V5 预建服务报告、完工纸和车资表，提交接口留给 PR07。
- DispatchFieldTest 覆盖两类来源、重复与幂等、阶段门禁、越权、受阻回排和审计。测试用仓库 Mapper 切换放行状态，仓库业务链由 WarehouseReleaseTest 独立覆盖。
