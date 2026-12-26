# PR01 代码导读 · F01 客户建档与 F02 合同检索

从 PC 的客户建档进入，沿着客户编号查看合同，再对照审计记录。允许客户重名，一客可有多约，历史纸单号始终按字符串处理。

## 数据与接口

Flyway 首版迁移建表。认证授权使用 `users`、`roles`、`user_roles`、`role_permissions`，业务使用 `customers`、`contracts`，操作只追加到 `audit_logs`。`policy_versions` 预留，本包不写入。

所有路径以 `/api/v1` 开头，响应为 `{code,data}`。写请求含登录均须带 `X-EC-Request: 1`。

| 功能 | 接口 |
| --- | --- |
| 会话 | POST `/auth/login`、`/auth/logout`、`/auth/dingtalk`（未配置返回 501） |
| F01 客户 | GET、POST `/customers`，PUT、DELETE `/customers/{id}` |
| F02 合同 | POST `/contracts`，DELETE `/contracts/{id}`，GET `/contracts/search?q=关键词&before=游标` |

首次查询可省略游标，后续传上页末行编号，每页最多 50 条。未登录返回 401，缺写头或无权限返回 403，关联删除返回 409。

## 从界面追到数据库

| 目录 | 职责 |
| --- | --- |
| `pc/src/views`、`components` | 页面编排建档与删除，合同表格负责检索和选择。 |
| `pc/src/api`、`types` | 封装业务请求和类型，双端通过 `shared` 复用会话、检索与响应解包，`mobile` 只读查约。 |
| `com.ec.workorder` 下的 `config`、`common` | 注册 Mapper 和拦截器，统一鉴权、错误响应与事务内审计。 |
| `modules/auth`、`storage` | 处理会话，分别保留钉钉认证和 OSS / MinIO 适配接口。 |
| `modules/registry/controller`、`dto` | 校验请求并返回强类型结果。 |
| `modules/registry/service` | 管理事务、加锁、关联校验与审计快照。 |
| `modules/registry/mapper`、`entity` | 用 MyBatis-Plus BaseMapper 操作单表，合同号、客户名、政府号与历史纸单号四字段联查见 `resources/mapper/ContractMapper.xml`。 |

## 一键自测

仓库根目录执行 `bash app/verify.sh`。需 Java 21、Maven 3.9、Node 22.12+、npm、Docker Compose 和 OpenSSL。脚本构建双端并在临时 MySQL 8 库跑 Flyway 和 MockMvc，退出时清理测试卷。无 Docker 时参见 [本地验证](../README.md#验证)。
