# EC 工单系统项目入口

香港 EC InfoTech 工单系统（仓库 `jyzdreams/ECInfoWorkOrder`）。
**当前阶段：** 业务流程确认与原型内部走查，尚未进入正式开发。一期范围未批准，0 批正式定稿，普通维修整链 `UAT-03` 尚未通过。

## 日常只看 4 个入口

| 入口 | 打开 | 负责什么 |
| --- | --- | --- |
| **Project Hub（看板 / PRD / 用例）** | [project-hub/index.html](project-hub/index.html) | 首页「当前推进」看 7 阶段与当前执行任务；左侧菜单看业务全景、流程、需求 V1（PRD）、决策及 [QA 测试用例](project-hub/qa.html) |
| **客户表（对外简易版）** | [requirement-confirm/EC工單系統客戶需求確認與進度表v1.0.xlsx](requirement-confirm/EC工單系統客戶需求確認與進度表v1.0.xlsx) | 固定对外评审入口（＝内部 v3.4 全模块表单，不含内部项目进度；同版原件同时留存 `outputs/`） |
| **当前原型（PC / 独立 Mobile）** | [prototype/index.html](prototype/index.html) · [mobile/](prototype/mobile/index.html) | 唯一当前评审原型；本机演示运行 `python3 prototype/serve-mock.py 18861`（`server.py` 连真实仓库通，不用于演示） |
| **总指挥报告与决定** | [docs/review/project-command/deliverables/](docs/review/project-command/deliverables/README.md) | 每个大任务的成果汇报、候选验证步骤与待用户决定事项 |

## 唯一后台维护源与目录职责

| 目录 / 文件 | 职责 |
| --- | --- |
| [WORK-REGISTER.json](docs/review/project-work/WORK-REGISTER.json) | 内部 TASK、批次、UAT 与客户确认状态的唯一维护源（AI 维护，Hub 投影展示；旧内部 Excel v2 已冻结） |
| [docs/knowledge/](docs/knowledge/README.md) | 业务来源、事实、决定、需求 V1 与待确认问题（C-01～16）的底层资料 |
| [docs/review/](docs/review/) | 各批次评审、整改候选、QA 试跑与验收证据；[总指挥沟通](docs/review/project-command/communication/README.md) |
| [docs/governance/](docs/governance/PROJECT-STRUCTURE.md) | 项目宪法、文件写入、协作、版本保护与提交规范 |
| [docs/analysis/](docs/analysis/) · [docs/audit/](docs/audit/PROTOTYPE-FINALIZATION-AUDIT.md) · [docs/history/](docs/history/) | 专题分析、定版前审计、历史文档（[原 README 历史批次记录](docs/history/README-LOG-20261011-20261117.md)） |
| `materials/` · `outputs/` · `archive/` · `.codex/` | 客户原件（新收件放 `materials/inbox/`）、交付批次原件、历史原型只读备份、本地预览/验证中间产物（不提交） |

## 协作与版本边界

- **正式维护版**：GitHub `main`，仅由 `jyzdreams` 及其授权 AI 更新；同事在独立工作分支修改并提交候选。Pages 仅由用户手动触发并审批，推送不自动发布。
- **先验证、后同步**：涉及 `prototype/`、`project-hub/` 或已有交付件的改動，先在隔离副本做候选，由用户验证并明确采用范围后再同步。
- **开工必读规范**：[AGENTS.md](AGENTS.md) · [文件写入规则](docs/governance/FILE-WRITING-RULES.md) · [团队协作规范](docs/governance/TEAM-COLLABORATION.md) · [GitHub 提交规范](docs/governance/GITHUB-SUBMISSION-RULES.md) · [正式版工作流](docs/governance/FORMAL-VERSION-WORKFLOW.md) · [内部记录与客户表](docs/governance/WORK-AND-CLIENT-VIEWS.md) · [总指挥规范](docs/governance/project-command/README.md)。
- **状态口径**：资料整理、用户内部说明、客户正式批准、原型修改与业务验收分别记录，不互相代替；当前未进入正式开发，无有效开发 `plan.md`。
