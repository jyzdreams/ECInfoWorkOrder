# 溝通

由總指揮記錄需要跨 Session 保留的交辦與決定。每項記日期、事項、已確認的範圍及相關任務或成果。業務決定按專案原編號回填對應記錄。

## 2026-11-19

- 使用者只與總指揮溝通和接收成果。總指揮可安排執行 Session，並親自複核後統一交付。
- 執行 Session 使用 6 Luna。需要更高模型時，由總指揮先向使用者說明，再按授權使用。具體分工見[總指揮規範](../../../governance/project-command/README.md)。
- 使用者指定建立這個獨立目錄，集中保存溝通和成果入口。[返回交接首頁](../README.md)
- 使用者交辦繼續推進。總指揮先完成 B01／B02 的 8 條 QA 試跑，並列後續優先次序。[首批成果與推進安排](../../2026-11-19-b01-b02-qa-pilot/PILOT.md)
- 使用者確認原型與 Hub 的改動先列清單、提供候選供本人驗證，確認採用後才同步。[總指揮規範](../../../governance/project-command/README.md#prototype-hub-approval)
- 使用者要求先規劃再推進。總指揮已劃分實作、獨立 QA、PM 複核及使用者驗證。[B01／B02 推進計劃](B01-B02-PLAN.md)
- 使用者要求改按大任務匯報，決策放同一份文件集中回饋。[整體推進規劃與回饋](PROJECT-PLAN-AND-FEEDBACK.md)
- 使用者提供一位同事可協助需要人員執行的工作。總指揮負責交辦內容、完成條件及回傳格式，並複核後併入大任務匯報。首個候選為普通維修分批備貨實例，尚未派發。[整體推進規劃與回饋](PROJECT-PLAN-AND-FEEDBACK.md)
- 使用者要求每次回覆先交代目前的大任務與實際推進步驟，答疑亦適用。[總指揮規範](../../../governance/project-command/README.md)
- 使用者指示開始。大任務 2 先做普通 P 的 CALL 報價中單到 Mock MR，基線 `6133547`。6 Luna 實作及獨立 QA 已分開派工；候選經總指揮複核後交使用者驗證。同一批次的正式原型及 Hub 同步依採用決定辦理。[首包範圍與驗收](B01-B02-PLAN.md)
- 首包隔離候選、獨立 QA 和總指揮抽驗已完成，現可依同一份報告驗證，候選待採用決定。[大任務 2 候選報告](../../2026-11-19-b02-won-candidate/REVIEW.md)

## 2026-11-30

- 用户指定新 AI 接手，先只读核对。[项目地图与版本核对](../deliverables/2026-11-30-PROJECT-MAP-AND-VERSIONS.md)
- D-1：`requirement-confirm/…v1.0.xlsx`（＝内部 v3.4）是给客户评审的版本。给客户的是简易版，不是内部项目进度。
- D-2：`requirement-confirm/` 作为固定的对外客户表入口；每次对外版本放这里，同时在 `outputs/<批次>/` 留原件。
- 用户要求先理清目录、工作方式和要看的文件／看板，暂不推进具体业务任务。方案已获批执行：已精简 `README.md`（旧记录归档 `docs/history/README-LOG-20261011-20261117.md`）、更新 `AGENTS.md` 模型约定、整理核心治理规范、更新 `WORK-REGISTER.json`（`WORK-20261130-CLEANUP-ALIGNMENT`），并在 `.codex/verification/2026-11-30-hub-candidate/` 生成 Hub 隔离候选。[理清成果与待确认清单](../deliverables/2026-11-30-CLEANUP-RESULT.md)

- 用户确认保留 Hub 现有 7 阶段＋左侧 PRD/QA 结构，并批准将本次 Hub 隔离候选（修订 `WORK-20261130-CLEANUP-ALIGNMENT`，含 11/19 QA 投影与 11/30 客户表 v1.0 指向）同步至本地正式 `project-hub/`；已同步并核对 SHA-256 一致。
- 用户批准清理两项本地杂项（已删除根目录重复的 v2.3 与空目录 `prototype-ec-brand-v1/`，`outputs/` 原件保留），并指定 `outputs/2026-11-19-qa-verification-walkthrough/EC工單系統_測試用例基線_v1.2_復核版_DRAFT.xlsx` 为唯一 v1.2 用例评审稿。
- 用户批准将 5 板块重构后的 Project Hub（含总览 8×5 进度矩阵、两栏待确认问题、以及接入 v1.2 复核版 40 页/302 条与 v1.1 历史切换的 QA 页）同步至正式 `project-hub/`；同步前已将原正式 `project-hub/` 完整备份至 `backups/project-hub-before-v2-20261130/`，并已推送至 GitHub `main`（`f9545a4`，未触发公网 Pages）。[Hub 重构蓝图](../deliverables/2026-11-30-HUB-REDESIGN-BLUEPRINT.md)
- 大任务一内部拍板（2026-11-30）：① 通过 `04-12` 通用规则内部页面评审（不替代 04 整体冻结或客户签批）；② 明确 CM、Tender、统计报表一期须做完整流程（需先向客户拿齐规则）；③ 同意借用／升降机、Peachtree 自动对接、外部自动邮件／短信放二期，PO 直单待客户核实；④ 已更新 `WORK-REGISTER.json`（`WORK-20261130-TASK1-INTERNAL-DECISIONS`）并生成发客户一页纸范围建议。[大任务一审阅单](../deliverables/2026-11-30-TASK1-COMMON-RULES-AND-PHASE1-SCOPE.md) · [发客户一页纸](../../../../outputs/2026-11-30-phase1-scope-client-brief/EC工單系統_一期範圍建議與首批待確認事項.md)
- 大任务二规则拍板（2026-11-30，项目内部明确，不替代客户正式签批）：① 分批到货由「采购确认到货后通知主管，由主管自己决定是否先派第一阶段施工」（`C-04`）；② 电脑端与独立手机端全部统一为「师傅提交 CP／SR 即算完工，不需要主管再点确认」。[决定记录](../../../knowledge/decisions/DEC-20261130-普通维修分批到货与完工口径.md)
- 原型整合同步（2026-11-30）：已完成同事分支 `work/tzz/bugfix-20261109` 7 笔提交（`9bb9812..64e4671`，剔除 2 个纯设计提案 HTML）与我方大任务二 3 项功能（选接受版中单＋仅接手人可中单＋非必填多档确认文件、采购确认到货通知主管即时刷新、独立手机端提交即完工）的隔离整合、独立浏览器 4/4 双向复测与正式 `prototype/` 同步（11 个文件；原正式原型备份于 `backups/prototype-before-task2-20261130/`）。已完成三方对齐并推送至 GitHub `main`（`8d45060`，未触发公网 Pages）。
- 指定 Codex 执行会话登记（2026-12-01）：用户指定 `codex://threads/01a22d9a-c51b-7e83-9118-466e1aed4ce4` 为后续 Codex 执行会话。已核实本机 ChatGPT 内置 CLI 路径为 `/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex`，支持 `codex queue --thread 01a22d9a-c51b-7e83-9118-466e1aed4ce4 --message "<派工内容>" --resume` 直接向该会话投递任务并唤起执行。
- 夜间自动调度完成（2026-12-01）：① Codex（GPT-6）完成 `TASK2-4FIXES` 隔离修复（6 文件，正式 `prototype/` 未动），日志监听脚本自动捕获完成信号，独立浏览器在 `18873` 端口复测 7/7 通过、4/4 修复生效、0 报错（仅财务首页卡片 1 处小残留）；② 独立浏览器完成大任务三／四全部 6 条业务链摸底（0 报错）。全部汇总于 [2026-12-01 晨间汇总报告](../deliverables/2026-12-01-MORNING-SUMMARY.md)，待用户早间拍板同步与下一批派工。

### 已关闭的 Hub 差异（2026-11-30 获批同步）

上一轮 11/19 本地同步的 QA 投影（`WORK-20261119-B01-B02-QA-PILOT`）已并入 2026-11-30 的 `WORK-20261130-CLEANUP-ALIGNMENT` Hub 候选并获用户明确采用同步。[Hub 首頁](../../../../project-hub/index.html) · [Hub 狀態資料](../../../../project-hub/data/project-status.json)
