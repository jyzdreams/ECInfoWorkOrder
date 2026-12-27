# EC 工单系统项目规范总纲

> **规范版本**：`v1.4.0` ｜ **状态**：现行版（2026-12-27，Michael 批准）  
> **适用对象**：Michael、所有 AI 协同窗口（PM / Hub / 正式开发 / Win-QA / Mac-QA）、进入 T3 Code 改原型的同事（`EC|T團隊|小田`）  
> **单一数据源**：本目录 `00-INDEX.md`、`01`～`07` 及正式工程契约 `docs/dev/01`～`04` 为现行规范唯一维护源；获批后由 Hub 专责（`小李`）单向同步展示至 Project Hub 左侧「项目规范」与「开发设计（ADD / SDD）」。

---

## 一、六条不可触碰的项目红线

1. **禁止直推 `main` 与擅自发布**：正式维护版为 GitHub `main`；任何开发/整改均在独立工作树（worktree）或独立分支完成并提交候选 commit；GitHub Pages 仅由 Michael 手动触发审批。
2. **先验证、后同步**：涉及 `prototype/`、`project-hub/` 或对外交付件的改动，必须先在隔离分支/副本验证，经 **Win-QA（小張）与 Mac-QA（小黃）双端同测同一候选 commit** 并由 Michael 拍板采纳后，才可同步。
3. **禁止过程文件与客户原件/截图入库**：测试截图、本地缓存（`.codex/`）、Office 锁文件与客户敏感附件不提交进 Git 仓库。
4. **状态口径严禁混用**：`资料整理` ≠ `内部 QA 通过` ≠ `用户终验` ≠ `客户正式签批`；无同一 commit 实测证据不得关闭 Bug。
5. **规范修改门禁（严禁擅自大改）**：未经 Michael 批准，不得批量改写 `AGENTS.md` 或 `00`～`07`；确需修订须先备份、仅改对应单一模块并给 Michael 核对差异，再由 Hub 从 Markdown 源文件单向投影（严禁脱离 `.md` 手改 Hub 内容）。
6. **新增规范源同步判定铁律（PM 總控必履职）**：项目推进中凡新增或升级研发、UI、分支边界、环境或协作约定，**`EC|M團隊|PM|總控` 必须主动判断是否应写入规范源文件（`AGENTS.md` / `docs/governance/` / `docs/dev/`）**；经 Michael 批准后先备份、局部增补并触发 Hub 单向重投影，严禁只靠口头派工传规矩，确保 AI 读取源与 Hub 展示一致。

---

## 二、4 个日常唯一入口

| 入口 | 路径 | 职责 |
| --- | --- | --- |
| **Project Hub（PRD / 看板 / 用例 / 规范）** | `project-hub/index.html` | 唯一日常查看入口（PRD、进度、QA 用例、项目规范） |
| **内部唯一台账** | `docs/review/project-work/WORK-REGISTER.json` | 内部 TASK、批次、UAT 与确认状态的唯一维护源 |
| **对外客户评审表** | `requirement-confirm/EC工單系統客戶需求確認與進度表v1.0.xlsx` | 固定对外简易评审版（不含内部进度），同版原件留存 `outputs/` |
| **当前评审原型** | `prototype/index.html` · `prototype/mobile/index.html` | 唯一当前原型（PC + 独立 Mobile） |

---

## 三、7 大模块规范索引

| 编号 | 模块 | 文件 | 主要面向 |
| --- | --- | --- | --- |
| **01** | **协同与角色规范** | [01-COLLABORATION.md](01-COLLABORATION.md) | 全体窗口、Michael、同事 |
| **02** | **业务与 PRD 规范** | [02-REQUIREMENTS.md](02-REQUIREMENTS.md) | PM、产品、Hub、Michael |
| **03** | **目录与文件规范** | [03-DIRECTORY-FILES.md](03-DIRECTORY-FILES.md) | 全体成员与 AI |
| **04** | **UI 与原型规范** | [04-UI-PROTOTYPE.md](04-UI-PROTOTYPE.md) | `EC\|T團隊\|小田`、前端/原型、QA |
| **05** | **Git 与发布规范** | [05-GIT-RELEASE.md](05-GIT-RELEASE.md) | `EC\|T團隊\|小田`、开发、Hub |
| **06** | **QA 与测试用例规范** | [06-QA-ACCEPTANCE.md](06-QA-ACCEPTANCE.md) | `Win-QA\|小張`、`Mac-QA\|小黃` |
| **07** | **工具与环境规范** | [07-TOOLS-ENV.md](07-TOOLS-ENV.md) | 所有 AI 窗口与同事 |

> **正式工程开发契约（SDD-01～SDD-04，开发 `小刘` 与双端 QA 强制必读）**：
> - [docs/dev/01-CODING-STANDARDS.md](../dev/01-CODING-STANDARDS.md)（MyBatis-Plus 4 层分包、强类型 DTO、中文业务注释与 Vue 3 规范）
> - [docs/dev/02-DATABASE-SCHEMA.md](../dev/02-DATABASE-SCHEMA.md)（正式系统库表、Flyway 增量锁与 7 对象状态机）
> - [docs/dev/03-API-CONTRACT.md](../dev/03-API-CONTRACT.md)（`/api/v1` 接口契约与 9 道硬门禁错误码）
> - [docs/dev/04-UI-DESIGN-SYSTEM.md](../dev/04-UI-DESIGN-SYSTEM.md)（方案 A 深青绿 + Element Plus / Vant 4 + 对齐 `prototype/` 5 套页面骨架 `v2.0`）
> - **工程隔离红线**：正式工程 `app/` 暂禁合入 `main`（最多合入隔离工作分支 `t3/ec-working`）；严禁修改已锁定的 Flyway 迁移脚本。

> **与历史规范的关系**：`FILE-WRITING-RULES.md`、`TEAM-COLLABORATION.md`、`GITHUB-SUBMISSION-RULES.md`、`FORMAL-VERSION-WORKFLOW.md`、`WORK-AND-CLIENT-VIEWS.md`、`project-command/README.md` 保留为历史细则与追溯依据；本草案获批后，凡有冲突一律以 `00-INDEX.md` 及 `01`～`07` 为准。

---

## 四、规范版本记录

| 版本 | 日期 | 变更摘要 | 批准人 |
| --- | --- | --- | --- |
| `v1.0.0` | 2026-12-24 | 首版规范体系定稿（`AGENTS.md` 门禁 + `00`～`07` 七大模块 + 根目录三层分级 + 规范修改门禁 + Hub 规范全景图） | Michael |
| `v1.1.0` | 2026-12-24 | 新增「大任务内自动闭环流水线」：候选 commit 自动派双端 QA、FAIL 自动打回复测（最多 2 轮）、双端全 PASS 后一次性交 Michael 终审 | Michael |
| `v1.2.0` | 2026-12-25 | 取消 PM 三入口冗长汇报表；在 `04-UI-PROTOTYPE.md` 新增「Project Hub 统一 UI 与交互规范（Design Tokens + 组件红线）」，禁止各页自由发挥 | Michael |
| `v1.3.0` | 2026-12-27 | 新增铁律 6（PM 總控须主动判定新增规范是否沉淀进规范源文件）；补齐正式开发（`小刘`）与 QA 强制必读 `docs/dev/01～04.md` 路由，明确 `app/` 暂禁进 `main`、禁改已锁 Flyway 迁移与前端对齐原型骨架 | Michael |
| `v1.4.0` | 2026-12-27 | 锁定正式工程前端 1:1 对齐客户在测原型 `prototype/`（保真实登录与 7 处 PRD 硬门禁）；强制以 `qa-v12.js` 293 条正式用例库为开发与 QA 通关基线；明确 PM 五项严控职责（测试用例 / PRD 变动 / 开发文档变动 / 代码相对前版差异 / UI 实拍严控）；补齐 MySQL 8.4 `utf8mb4_0900_ai_ci` 与财务账本防改删守则 | Michael |
