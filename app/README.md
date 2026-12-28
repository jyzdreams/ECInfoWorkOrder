# EC 工单系统 · PR01

PC 负责 F01 建档与维护。PC 和钉钉在线 H5 复用 F02 合同检索。客户以 ID 区分，合同号与政府号分别存储。历史编号以字符串传输。下游迁移须用外键引用 contracts.id 并限制删除。

## 本地启动

准备 Java 21、Maven 3.9、Node 22.12+、npm、Docker Compose 和 OpenSSL。在 app/ 运行以下命令，保留同一终端环境。数据库卷复用时沿用首次密码，凭据保存在本机密码管理器。

```bash
export DB_PASSWORD=$(openssl rand -hex 24)
export MINIO_PASSWORD=$(openssl rand -hex 24)
printf '%s' '设置本地 cs 密码（至少 12 字符，最多 72 字节）'
read -rs LOCAL_PASSWORD
export LOCAL_PASSWORD
docker compose up -d --wait
mvn -f api/pom.xml spring-boot:run -Dspring-boot.run.profiles=local
```

另开终端在 app/ 执行 npm ci，再分别运行以下命令。访问 Vite 输出的本机地址，使用 cs 和首次设置的密码。两个入口同主机共享会话。

```bash
npm run dev -w pc -- --port 5173
npm run dev -w mobile -- --port 5174
```

仅 local 配置首次创建 CS 账号。生产须禁用 local，配置 RDS TLS 连接、HTTPS 安全 Cookie 和同源反代。会话保存在单进程内，业务写请求要求 X-EC-Request 为 1，禁止开放跨域。钉钉免登未配置时返回 501。拍照、OSS 和 MinIO 仅预留适配接口，本批无文件业务。

## 验证

在 app/ 执行 bash verify.sh。脚本安装锁定依赖，检查双端类型与构建，用随机 Compose 项目、独立卷和动态端口启动 MySQL，执行 Flyway 和 Spring MockMvc 集成测试，退出清理该项目。测试会建表并写入虚构数据。无 Docker 时可在全新空白 MySQL 8 实例创建 ec 库和仅有该库权限的 ec 用户，设置 TEST_DB_PORT、TEST_DB_PASSWORD、LOCAL_PASSWORD 后运行 mvn -f api/pom.xml test。勿指向已有库。

检查未登录拦截、重名、一客多约、历史前导零、合同号、客户名、政府号与历史纸单号四字段模糊匹配与通配符转义、写请求校验、关联删除冲突、客户更新与审计。双端 QA 还需在同一候选版本验证实际页面、390px 触控及简繁切换。

## 手机端 SR 识别

师傅在第一步选择图片或 PDF，页面显示提取来源及候选内容。提交前请核对纸单号、服务日期、系统与工作内容。识别操作不会代替上传已签署正本。

- 默认在本机读取文件名和 PDF 前三页的文本层。扫描图片只有文件名可供提取，识别不到的字段需手填。
- 启用图片文字识别时，在 API 进程环境中设置经批准的 HTTPS 服务地址 `OCR_API_URL`。可以用 `OCR_API_TOKEN` 配置 Bearer 凭据。服务端会把所选原文件以 multipart 表单字段 `file` 发至该地址，预期返回 JSON 对象，字符串字段 `text` 包含识别全文。仅在允许向该服务传送现场资料时启用。不要将凭据提交到仓库。跑本地测试时请清除这两个变量。
- 草稿文字按师傅与任务保存在当前浏览器。附件仅保留在本次登录的内存中，刷新、退出后需重新选取。签名需重新签署。
