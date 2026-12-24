# 05 Git 与发布规范

> **规范版本**：`v1.0.0` ｜ **状态**：现行版（2026-12-24，Michael 批准）  
> **核心原则**：GitHub `main` 为唯一正式维护版；**先验证、后同步；先审批、后发布**。

---

## 一、分支与工作树（Worktree）规则

1. **严禁直推 `main`**：所有原型修改、Hub 调整、规范整理均在独立分支或独立 worktree 进行（如 `t3/ec-working`、`t3/ec-hub`、同事独立分支）。
2. **禁止自动合并或覆盖**：不得用 `git pull` 强合、自动合并 Excel 或覆盖他人未提交改动；合并进 `main` 必须经 Michael 逐项确认采用范围。
3. **备份先行**：涉及 `prototype/`、`project-hub/` 或 `docs/governance/` 的大改，同步前先在 `backups/` 留本地备份（仅本地保留，不提交 Git）。

---

## 二、提交内容红线（哪些绝不提交）

| 严禁提交 | 必须随项目保存 |
| --- | --- |
| `.codex/`、`.cache/`、`backups/`、`node_modules/`、`__pycache__/` | `prototype/`、`project-hub/`（含 `scripts/`） |
| QA 运行截图、Playwright 报告、`.inspect.ndjson`、Office 锁文件 | `docs/governance/`、`docs/knowledge/`、`docs/review/` 正式报告 |
| 客户敏感原件副本、私密凭据、临时调试脚本 | `requirement-confirm/` 固定对外表、`outputs/` 正式交付批次 |

---

## 三、GitHub Pages 发布保护

1. **手动审批发布**：`.github/workflows/pages.yml` 仅允许 `workflow_dispatch` 手动触发，且仅由 Michael（`jyzdreams`）审批发布。
2. **推送不等于发布**：任何分支推送、PR 或合并均不自动触发公网发布；未获 Michael 明确发布指令，任何 AI 或成员不得触发。
