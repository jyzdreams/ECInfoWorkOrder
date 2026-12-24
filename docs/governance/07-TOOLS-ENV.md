# 07 工具与环境规范

> **规范版本**：`v1.0.0` ｜ **状态**：现行版（2026-12-24，Michael 批准）  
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
