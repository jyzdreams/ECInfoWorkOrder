# 07 工具与环境规范

> **规范版本**：`v1.1.0` ｜ **状态**：现行版（2026-12-27，Michael 批准）  
> **适用范围**：T3 Code 多窗口协同、Project Hub 构建、原型本地演示与验证环境。

---

## 一、T3 Code 跨窗口与跨机协同规范

1. **统一走 T3 MCP 协议**：PM 通过 T3 Code 原生线程工具（`t3_thread_list / read / send`）与跨机环境连接（`t3_environment_links`）协调各窗口，不采用键鼠模拟（Computer Use）或轮询脚本。
2. **跨机权限边界**：若远程 Windows 环境（`DESKTOP-CBEBG8SR`）为 `approval-required` 或受限链接，PM 先通过 `t3_thread_read` 只读核查状态；需远端执行任务时，由 Michael 确认配对权限或直接在 Windows 端放行。
3. **线程引用格式**：在协作汇报中引用其他窗口时，保留可点击的线程链接，方便 Michael 一键跳转。

---

## 二、Project Hub 构建与检查规范

1. **唯一维护脚本**：`project-hub/scripts/build-v2.js`（旧 `build.js` 已禁用）。
2. **先只读校验、再生成**：任何 Hub 更新前必须先执行：
   ```sh
   node project-hub/scripts/build-v2.js --check-paths
   ```
   确认 `missing: 0` 后，再按获批范围生成并出隔离候选给 Michael 验证。
3. **单一数据源**：Hub 展示的 PRD、进度与「项目规范」均从 `docs/knowledge/`、`WORK-REGISTER.json` 与 `docs/governance/00～07` 投影生成，不手改生成产物。

---

## 三、原型本地演示与验证环境

1. **本地演示命令**：统一使用 Mock 服务：
   ```sh
   python3 prototype/serve-mock.py 18861
   ```
   （**严禁**在演示或日常测试时运行连真实仓库通的 `server.py`）。
2. **中间产物目录**：临时脚本、预览、检查日志与截图统一放 `.codex/`，严禁污染项目目录或提交进 Git。

---

## 四、正式工程运行环境与生产数据库守则

1. **Mac 后端显式 JDK 21**：Mac 本机构建与测试 `app/api` 时，必须显式使用 Homebrew `openjdk@21`（`/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home`），避免系统更高版本 JDK 触发 Lombok 编译异常。
2. **MySQL 8.4 默认排序规则（防 500 报错）**：正式库、本地演示库与 QA 隔离库建库时，**必须统一使用 MySQL 8.4 默认排序规则 `CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci`**（严禁使用 `utf8mb4_unicode_ci`，防止 `COALESCE` 查询触发 `Illegal mix of collations` 运行时异常）。
3. **生产财务账本防改删守则**：阿里云生产部署时，必须分离**数据库迁移账号**（执行 Flyway）与**应用运行账号**；应用运行账号对 4 张财务主账表（发票/收款/分摊/红冲）**仅授 `SELECT / INSERT` 权限（不授 `UPDATE / DELETE`）**，并在 Flyway `V9` 执行完成后由 DBA 单独执行 `app/docs/PR11-LEDGER-GUARDS.sql`，从数据库底层焊死财务只增不改红线。
