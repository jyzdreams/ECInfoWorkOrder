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
- 用户批准将 5 板块重构后的 Project Hub（含总览 8×5 进度矩阵、两栏待确认问题、以及接入 v1.2 复核版 40 页/302 条与 v1.1 历史切换的 QA 页）同步至正式 `project-hub/`；同步前已将原正式 `project-hub/` 完整备份至 `backups/project-hub-before-v2-20261130/`。[Hub 重构蓝图](../deliverables/2026-11-30-HUB-REDESIGN-BLUEPRINT.md)

### 已关闭的 Hub 差异（2026-11-30 获批同步）

上一轮 11/19 本地同步的 QA 投影（`WORK-20261119-B01-B02-QA-PILOT`）已并入 2026-11-30 的 `WORK-20261130-CLEANUP-ALIGNMENT` Hub 候选并获用户明确采用同步。[Hub 首頁](../../../../project-hub/index.html) · [Hub 狀態資料](../../../../project-hub/data/project-status.json)
