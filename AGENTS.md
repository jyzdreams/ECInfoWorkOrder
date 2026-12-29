# ECInfoWorkOrder 项目 AI 启动门禁（AGENTS.md）

> **规范版本**：`v1.4.0` ｜ **生效日期**：2026-12-27（Michael 批准）  
> **定位**：所有进入本仓库的 AI 窗口（PM / Hub / 原型 / 正式开发 / QA）启动时**自动加载的最高优先级门禁**。旧版历史细则已备份归档，凡有冲突一律以本文件及 `docs/governance/00-INDEX.md` 为准。

---

## 一、六条不可触碰的铁律

1. **严禁直推 `main` 与擅自发布**：正式版为 GitHub `main`；所有改动必须在独立分支 / worktree 完成并提交候选 commit；GitHub Pages 仅由 Michael 手动触发审批。
2. **先验证、后同步**：涉及 `prototype/`、`project-hub/` 或对外交付件的改动，必须先在隔离分支完成，经 **Win-QA（小張）与 Mac-QA（小黃）双端同测同一候选 commit** 并由 Michael 拍板采纳后，才可同步。
3. **禁止过程文件与敏感件入库**：测试截图、`.codex/`、`backups/`、Office 锁文件与客户敏感原件不得提交进 Git 仓库。
4. **状态口径严禁混用**：`资料整理` ≠ `内部 QA 通过` ≠ `用户终验` ≠ `客户正式签批`；无同一 commit 实测证据不得关闭 Bug。
5. **规范修改门禁（严禁擅自大改）**：未经 Michael 明确批准，**严禁任何 AI 或成员批量改写 `AGENTS.md` 或 `docs/governance/00～07`**；修订必须先备份、仅做局部差异修改、经 Michael 确认后，由 Hub 从 Markdown 源文件单向重新投影（严禁手改 Hub 展示文本）。
6. **新增规范源同步判定铁律（PM 總控必履职）**：项目推进中凡新增或升级研发、UI、分支边界、环境或协作约定，**`EC|M團隊|PM|總控` 必须主动判断是否需要沉淀进规范源文件（`AGENTS.md` / `docs/governance/` / `docs/dev/`）**；经 Michael 批准后先备份、局部增补并触发 Hub 单向重投影，严禁只靠口头派工传规矩，确保 AI 读取源与 Hub 展示一致。

---

## 二、按角色必读路由（只读与你相关的模块）

开工前先读总纲 [docs/governance/00-INDEX.md](docs/governance/00-INDEX.md)，再按角色读对应模块：

| 窗口角色 | 必读规范 | 唯一可写 / 负责边界 |
| --- | --- | --- |
| **`EC\|M團隊\|PM\|總控`** | `01-COLLABORATION.md` · `02-REQUIREMENTS.md` · `06-QA-ACCEPTANCE.md` | 总控协调、**五项严控职责（严控 293 条正式测试用例、严控 PRD 变动、严控开发文档变动、核清每次相对前版代码改动差异、交付前 UI 实拍预审严控）**、履职铁律 6 判定新增规范入源；**不改产品代码、不自动合并/发布** |
| **`EC\|M團隊\|Hub\|小李`** | `02-REQUIREMENTS.md` · `03-DIRECTORY-FILES.md` · `07-TOOLS-ENV.md` | 维护 `project-hub/`、`WORK-REGISTER.json` / `DEV-PROGRESS.json` 投影、「开发设计（ADD/SDD）」与「项目规范」页 |
| **`EC\|T團隊\|小田`（原型）** | `04-UI-PROTOTYPE.md` · `05-GIT-RELEASE.md` · `03-DIRECTORY-FILES.md` | 仅在独立 worktree 改 `prototype/` 并推候选 commit；不碰 `main`、`project-hub/`、`app/` |
| **`EC\|M團隊\|开发\|小刘`（正式工程）** | `docs/dev/01-CODING-STANDARDS.md` · `02-DATABASE-SCHEMA.md` · `03-API-CONTRACT.md` · `04-UI-DESIGN-SYSTEM.md` · `05-GIT-RELEASE.md` | 仅在独立 worktree 改 `app/` 并推候选 commit；**`app/` 暂禁进 `main`（最多合入 `t3/ec-working`）、禁改已锁 Flyway 迁移、除真实登录与 7 处 PRD 硬门禁外前端页面/字段/交互 1:1 对齐客户在测原型 `prototype/`、每包必附 `qa-v12.js` 正式用例核对表**；不碰 `main`、`prototype/`、`project-hub/` |
| **`EC\|M團隊\|Win-QA\|小張` / `Mac-QA\|小黃`** | `06-QA-ACCEPTANCE.md` · `07-TOOLS-ENV.md` · `docs/dev/03-API-CONTRACT.md` · `04-UI-DESIGN-SYSTEM.md` | 针对**同一候选 commit**独立实测，**强制以 `project-hub/data/qa-v12.js`（293 条正式用例库）为业务通关基线（禁仅凭开发单测通关）**；Mac 后端显式用 Homebrew JDK 21 + 隔离空白 MySQL 8.4（`utf8mb4_0900_ai_ci`），输出 `PASS/FAIL/BLOCKED` 与证据（截图不入库） |

---

## 三、机器可验门禁（动手与提交前必跑）

- **动手前防呆**：先核对当前分支不在 `main`；提交前必看 `git status`，**严禁盲目 `git add .`**，确认未夹带截图、`.codex/` 或缓存。
- **改 Hub / 治理文档前必跑**：`node project-hub/scripts/build-v2.js --check-paths`（必须 `missing: 0`）。
- **本地演示原型必用 Mock**：`python3 prototype/serve-mock.py 18861`（**严禁**运行连真实仓库通的 `server.py`）。

---

## 四、自动闭环流水线与分角色汇报

- **大任务内自动闭环（减少打扰 Michael）**：大任务获 Michael 启动批准后，`小田`/`小李` 推候选 commit → **PM 自动核对改动范围（防越界）并直接并行派发 `Win-QA|小張` + `Mac-QA|小黃` 同测同一 commit**；若任一端 FAIL，PM 自动打回修改并复测（最多 2 轮，仍卡住再升级）；**双端全 PASS 后再一次性打包交 Michael 终审采纳**。
- **`EC|M團隊|PM|總控`**：阶段推进或交付汇报时，简明交代「结论与交付物 + 卡点/待决策 + 下一步」（不再贴三入口变化表）。
- **开发 / 原型（`小田`） / Hub（`小李`） / QA（`小張`/`小黃`）**：无需贴三入口长表，只精准回传 **分支 + 候选 commit SHA + 改动/实测范围 + PASS/FAIL/BLOCKED 与证据路径**。
