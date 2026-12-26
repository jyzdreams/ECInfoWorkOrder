# PR02 · CALL 受理与分流

## 从登记到分流

V2 为 users 增加显示名和区域，补齐八角色。calls 保存合同关联、客户快照、优先级和分流结果。idempotency_keys 按用户、动作、键保存请求摘要与首次响应。CS、ADMIN 可读写，主管只读本区或本人获派的单，其他角色默认拒绝。

接口均以 `/api/v1` 开头。写入带 `X-EC-Request: 1`，同次提交重试沿用 `X-Idempotency-Key`，异参重放返回 409。

| 接口 | 行为 |
| --- | --- |
| GET /calls/can-write | PC 判断是否显示登记和分流操作 |
| GET /supervisors?q= | 跨区查姓名或区域代码，仅返回 ID、姓名、区域 |
| GET /calls?status=&priority=&q=&before= | 按 ID 倒序，每页至多 50 条。PC 将已加载的紧急单置顶 |
| GET /calls/{id} | 按数据权限读详情 |
| POST /calls | 选合同，填描述，可标紧急，返回待分流单 ID |
| POST /calls/{id}/route | 锁单后即场关闭、转报价公共池或指定主管转派工 |

即场关闭须有结果。转报价以 ROUTED_QUOTE 标识待接入公共池，转派工只记主管和区域。本阶段不生成报价单、工单或师傅排班。

## 代码与自测

- API 从 modules/call/controller 进入，dto 校验请求，service 管理事务、幂等和审计，mapper 与 entity 负责查询和持久化。PC 从 views/Calls.vue 通过 api/calls.ts 调用。
- 在 app 下执行 `npm ci && npm run build`。用独立空白 MySQL 8.4.13 创建 ec 库和同名专用用户，设置 TEST_DB_PORT、TEST_DB_PASSWORD、LOCAL_PASSWORD 后执行 `mvn -B -f api/pom.xml test`。RegistryTest 和 CallTest 共用该空库，测试后销毁临时实例。
- local 使用 cs 建档，同合同登记三次，逐一分流。派给 sup_hk 后用 sup_kln 核对越区不可见，quoter1 无 CALL 读取权。示范账号首次初始化使用 LOCAL_PASSWORD。
