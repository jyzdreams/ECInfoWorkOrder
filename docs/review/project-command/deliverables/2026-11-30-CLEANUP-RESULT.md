# EC 工单系统｜项目理清成果、修改意见与待确认清单

2026-11-30 · 基线 `6133547` · 登记册修订 `WORK-20261130-CLEANUP-ALIGNMENT`

**当前位置：** 已按用户批准完成入口文档精简、治理规范对齐、内部登记册更新及 Hub 隔离候选生成。`project-hub/` 和 `prototype/` 正式目录均未直接改动。业务状态不变：一期范围未批准、0 批定稿、`UAT-03` 未通过。

## 1. 本次已完成修改（改前 → 改后）

| 文件 | 改前 | 改后 |
| --- | --- | --- |
| [README.md](../../../../README.md) | 81 行，叠了 10/14～11/17 多批历史执行记录，入口仍指 10/19 v1 与 v3.0 | 精简为一页 4 入口（Hub、客户表 `requirement-confirm/…v1.0.xlsx`、原型、总指挥报告）；旧全文原样归档至 [README-LOG-20261011-20261117.md](../../../history/README-LOG-20261011-20261117.md) |
| [AGENTS.md](../../../../AGENTS.md) | 写死执行 Session 使用 `gpt-6-luna`；未写 `requirement-confirm/` 固定入口 | 改为「执行与独立 QA 分开，模型以当时可核实的为准并在报告注明」；补齐 `requirement-confirm/` 固定对外简易版入口说明 |
| [FILE-WRITING-RULES.md](../../../governance/FILE-WRITING-RULES.md) | 开头叠两层覆盖提示；目录表无 `requirement-confirm/` | 合并为现行正文＋文末修订记录；目录表新增 `requirement-confirm/` 职责 |
| [WORK-AND-CLIENT-VIEWS.md](../../../governance/WORK-AND-CLIENT-VIEWS.md) | 开头叠两层覆盖提示；客户表指向 10/19 v1 | 合并为现行正文＋文末修订记录；对外客户表指向 `requirement-confirm/…v1.0.xlsx`（＝内部 v3.4 简易版） |
| [FORMAL-VERSION-WORKFLOW.md](../../../governance/FORMAL-VERSION-WORKFLOW.md) | 第 18 行仍将推进表写成 10/12 旧 v2 Excel | 修正为 `WORK-REGISTER.json`（内部）＋ `requirement-confirm/`（对外客户表）；旧说明移至文末修订记录 |
| [project-command/README.md](../../../governance/project-command/README.md) | 写死 6 Luna | 与 `AGENTS.md` 同步为按当时可核实模型执行并在报告注明 |
| [WORK-REGISTER.json](../../project-work/WORK-REGISTER.json) | 修订停在 `WORK-20261119-B01-B02-QA-PILOT`，`clientExport` 指 10/19 v1，草案指 v3.2，无 v1.0 记录 | 修订升至 `WORK-20261130-CLEANUP-ALIGNMENT`：`clientExport` 与 `TASK-060/01` 对齐 `requirement-confirm/…v1.0.xlsx`（保留 10/19 v1 与 v3.2 为历史记录）；所有原 TASK、UAT 及未批准状态原样保留 |

**只读校验结果：** 运行 `/Applications/ChatGPT.app/Contents/Resources/node project-hub/scripts/build-v2.js --check-paths` 通过：`requiredPaths: 25, missing: 0, uniqueFileIds: 866, writes: 0`。

## 2. 对 Hub 结构的明确修改意见（尊重已有项目沉淀）

实地检查 `project-hub/assets/app-v2.js` 后发现：
- **Hub 首页本来就不是冗长的 5 组列表**：10/25 已经冻结为干净的「**当前执行卡片 ＋ 7 个项目推进阶段**（01 需求事实梳理 → 02 业务流程确认 → 03 系统需求确认 [直达 PRD] → 04 原型确认 [直达 Prototype] → 05 开发 → 06 测试/UAT → 07 上线）」。
- **左侧菜单已常驻 PRD 和用例**：`04 需求与设计`（功能清单/PRD/Prototype/SDD/TDD/Testing）和 `08 QA 测试管理`（`qa.html`）都在左侧固定入口。

**明确建议：不动 Hub 的页面布局和代码**，保留现有 7 阶段首页＋左侧 PRD/流程/QA 菜单；只需要把更新后的 `WORK-REGISTER.json`（含客户表 v1.0 指向与 11/19 QA 结果）同步投影到 Hub 即可。这样改动最小、零破坏，也完全满足「需求/PRD 清楚可见」的要求。

## 3. Hub 隔离候选验证入口

- **隔离候选位置**：`.codex/verification/2026-11-30-hub-candidate/project-hub/index.html`
- **相比正式版改动**：仅更新 `workRegister` 投影（修订 `WORK-20261130-CLEANUP-ALIGNMENT`，包含 11/19 QA 试跑记录与 11/30 客户表 v1.0 指向），页面外框、业务知识、PRD 与原型均未动。
- **验证方式**：直接用浏览器打开上述 `index.html`，核对首页「正在执行」卡片中的客户表 v1.0 链接与进展描述；确认采用后我再同步到本地正式 `project-hub/`。

## 4. 本地杂项清理清单与 v1.2 用例评审稿建议（待确认）

以下文件**尚未删除或改动**，等你确认后再处理：

| 项 | 文件 / 目录 | 现状 | 建议处理 |
| --- | --- | --- | --- |
| 1 | `EC工單系統業務需求確認及定版表-v2.3_繁體客戶版.xlsx`（根目录） | 未跟踪；与 `outputs/2026-10-30-client-requirement-confirmation-v2/` 同名文件完全一致 | 删除根目录重复件（`outputs/` 原件保留） |
| 2 | `prototype-ec-brand-v1/` | 未跟踪空目录（仅含 `.DS_Store`） | 删除空目录 |
| 3 | `requirement-confirm/EC工單系統需求確認與進度表-v1.2_客戶合約及CALL.xlsx` | 本地已删除（未提交）；同内容原件在 `outputs/2026-11-09-client-requirements-v1.2/` | 保持删除，后续随提交一起清理（`outputs/` 原件保留） |
| 4 | v1.2 测试用例三份草稿 | `11-18` 基线草稿（41页）、`11-19` 易读版（42页）、`11-19` 复核版（43页，含「復核怎麼做」＋「找測試頁」） | 指定 **`outputs/2026-11-19-qa-verification-walkthrough/EC工單系統_測試用例基線_v1.2_復核版_DRAFT.xlsx`** 为唯一评审稿，另两份保留作中间记录；等评审定稿后再改造 Hub QA 导入器 |

## 5. 执行闭环记录（2026-11-30 用户确认后已落盘）

- **Hub 同步**：已将隔离候选同步至本地正式 `project-hub/index.html`（SHA-256 `f1b4f84ca2d5242b…`）和 `project-hub/data/project-status.json`（SHA-256 `ff054568c83c621c…`），页面结构不变，修订为 `WORK-20261130-CLEANUP-ALIGNMENT`（一并关闭 11/19 待验证 Hub QA 投影）。
- **杂项清理**：核对 SHA-256 与 `outputs/` 原件完全一致后，已删除根目录重复件 `EC工單系統業務需求確認及定版表-v2.3_繁體客戶版.xlsx`；确认仅含 `.DS_Store` 后已删除空目录 `prototype-ec-brand-v1/`。`requirement-confirm/` 旧 v1.2 保持删除状态（原件保留在 `outputs/2026-11-09-client-requirements-v1.2/`）。
- **v1.2 用例评审稿**：已定口 `outputs/2026-11-19-qa-verification-walkthrough/EC工單系統_測試用例基線_v1.2_復核版_DRAFT.xlsx` 为唯一评审稿。
- **未执行项**：本次未做 Git 提交、推送或 Pages 发布，原型代码未动。
