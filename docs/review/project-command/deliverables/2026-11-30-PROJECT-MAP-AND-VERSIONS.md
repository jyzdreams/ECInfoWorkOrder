# EC 工单系统｜接手核对：项目地图、客户表版本与 Hub 用例

2026-11-30 · 接手后只读核对 · 基线 `613354793e6c79be80b5225fcb4739f7f757cf9f`（本地 HEAD 与 origin/main 相同）

**当前位置：** 仍处于业务流程确认阶段。一期范围未批准，已定稿 0 批，普通维修 `UAT-03` 未通过。B02 原型候选（补丁 SHA-256 `24e08302…`，与 `candidate.json` 一致）等用户验证。本次只读，未修改原型、Hub、登记册或任何 Excel。

## 1. 三个入口的实际身份

| 入口 | 用户说法 | 实际文件与状态 | 问题 |
| --- | --- | --- | --- |
| 原型 | `prototype/` | PC [index.html](../../../../prototype/index.html)＋独立 [mobile/](../../../../prototype/mobile/index.html)，与 main 一致。演示用 `serve-mock.py`。 | 无。B02 候选在 [候选报告](../../2026-11-19-b02-won-candidate/REVIEW.md)。 |
| PRD 与测试用例 | `project-hub/` | 首页「当前推进」读登记册投影；需求 V1 来自 `docs/knowledge/04-requirements/SYSTEM-REQUIREMENTS-V1.json`（状态：待确认，04-12 待人工评审）；用例在 [qa.html](../../../../project-hub/qa.html)。 | 用例是 11/06 v1.1 旧快照，见第 3 节。首页投影已写入 11/19 QA 结果但用户尚未验证。 |
| 客户推进表 | `requirement-confirm/` | 唯一文件 `EC工單系統客戶需求確認與進度表v1.0.xlsx`，由 jyzdreams 于 11/17 19:41 提交（`6133547`）。 | 与 v3.4 字节相同；各处文件仍指向其他版本，见第 2 节。 |

## 2. 客户表：现有版本与指向

### 2.1 版本关系（实测）

| 文件 | 四页结构 | 与 v1.0 关系 |
| --- | --- | --- |
| `requirement-confirm/…v1.0.xlsx` | 項目總覽／業務流程／模塊表單（37 个表单，覆盖 16 个模块）／待確認問題（C-01～16） | — |
| `outputs/2026-11-17-client-forms-v3.4/…v3.4_模塊表單全覽.xlsx` | 同上 | **SHA-256 完全相同**（`81801cae…`） |
| `outputs/2026-11-17-client-requirements-filled-v3.2/…v3.2_內容填充.xlsx` | 模塊表單只有 16 个表单（客戶、合約、CALL、報價） | 另外三页 0 格差异；v3.4 把模块表单扩到全业务 |
| `outputs/2026-11-17-client-forms-v3.3/…` | 同 v3.2 行数 | 仅模塊表單有 72 格改动，属 v3.2→v3.4 中间稿 |
| `outputs/2026-11-17-client-requirements-overview-v3.1/` | 模塊表單 8 行 | 更早中间稿 |
| `outputs/2026-11-17-client-requirements-alignment-v3/…v3.0.xlsx` | 五页旧结构（含需求逐項確認 22 项） | 不同结构的前一稿 |
| `outputs/2026-10-19-client-progress-v1/` | 10/19 三页快照 | 历史快照 |

v1.0 的「客戶選擇」列 42 行均为「未決定」，没有客户填写内容。

### 2.2 仍指向旧版本的位置

| 位置 | 现在指向 | 若采用 v1.0 需改为 |
| --- | --- | --- |
| [README.md](../../../../README.md) 第 3 行「当前执行」 | v3.0 | `requirement-confirm/…v1.0.xlsx`（注明＝v3.4） |
| README 第 26 行「三个入口」表 | 10/19 客户推进 v1 | 同上 |
| [WORK-AND-CLIENT-VIEWS.md](../../../governance/WORK-AND-CLIENT-VIEWS.md) 第 16 行 | 10/19 v1 | 同上 |
| [WORK-REGISTER.json](../../project-work/WORK-REGISTER.json) `clientExport.path` | 10/19 v1 | 同上 |
| 同上 `clientExport.workingDraft` 与 `TASK-060/01` 下一步 | v3.2 | v1.0（v3.4）；登记册目前**完全没有** v3.3／v3.4／v1.0 的记录 |
| `project-hub/data/project-status.json` 与 `index.html` | 由登记册生成，含 10/19 v1、v3.0～v3.2 | 登记册改后，按候选流程重新生成 |
| `project-hub/scripts/export-client-workbook.mjs`、`export-client-alignment-v3.mjs` | 生成旧三页／v3.0 五页结构 | v1.0 四页结构没有对应生成脚本，是手工版。若以后要从登记册导出，需要另做决定 |

### 2.3 其他客户表杂项
- `requirement-confirm/` 原有的 v1.2 本地显示删除（未提交）；同内容原件在 `outputs/2026-11-09-client-requirements-v1.2/`。
- 根目录未跟踪 `EC工單系統業務需求確認及定版表-v2.3_繁體客戶版.xlsx`，与 `outputs/2026-10-30-client-requirement-confirmation-v2/` 同名文件相同。
- 按规则，客户交付本应放 `outputs/<批次>/`；`requirement-confirm/` 是规则外的新目录，是否作为固定「对外表」入口需要用户定。

## 3. Hub 测试用例：v1.1 已接入，v1.2 未接入

| 项目 | Hub 现状（v1.1） | v1.2 草稿 |
| --- | --- | --- |
| 来源 | 基线 `outputs/2026-11-06-new-ui-qa/…基線_v1.1.xlsx`＋11/09 Luna 回归报告 | `outputs/2026-11-18-qa-baseline-review/…v1.2_DRAFT.xlsx`；11/19 另有易读版和复核版（三份哈希各不相同） |
| 分组 | 34 个 | 40 个（原 34＋独立 Mobile 6 个：PAGE-035～040） |
| 用例 | 263 条，执行结果：PASS 146／FAIL 34／BLOCKED 70／待确认 13 | 302 行：保留 68、修订 166、新增 39、停用候选 14、待确认 15；纳入候选 273 |
| 问题 | 45 个 BUG，26 个仍「待處理」 | 不含执行结果，只定义用例 |
| 状态 | 历史执行快照 | **草稿，未批准、未冻结**，也没有重新跑功能测试 |

**不能直接导入。** 现有 `import-qa.py` 依赖 v1.1 的九列格式和固定页签。v1.2 格式不同，要按 [Hub QA 设计](../../2026-11-18-qa-baseline-review/HUB-QA-DESIGN.md) 第一阶段改造导入器：用表头识别，用「用例 ID＋修订号」关联。11/19 首批试跑（4 通过、2 失败、2 受阻）用的就是 v1.2 用例 ID（如 `PAGE-007_TC-017`），Hub 用例页还显示不了这些结果。

## 4. 项目地图（目录身份）

| 目录 | 身份 | 日常是否用 |
| --- | --- | --- |
| `prototype/` | 唯一当前原型 | 是 |
| `project-hub/` | 需求、流程、推进、用例的查看入口；数据由脚本生成 | 是 |
| `requirement-confirm/` | 用户放的对外客户表（待确认是否为固定入口） | 是 |
| `docs/review/project-work/WORK-REGISTER.json` | 内部 TASK／UAT／客户确认的唯一维护源 | AI 维护 |
| `docs/knowledge/` | 业务事实、决定、需求 V1、待确认问题（C 号）的底层资料 | 追溯用 |
| `docs/review/` | 各批评审、候选、QA 证据；`project-command/` 是总指挥沟通和交付入口 | 按批查看 |
| `docs/governance/` | 治理规则 | 开工前读 |
| `docs/analysis/`、`docs/audit/`、`docs/history/` | 分析、定版前审计、历史 | 追溯 |
| `outputs/` | 所有交付批次（客户表 9 个批次、QA 9 个批次等） | 按批次 |
| `materials/` | 客户原件；新资料先放 `inbox/` | 追溯 |
| `mr-bridge/` | MR／仓库通桥接代码及测试 | 技术 |
| `archive/`、`backups/`、`knowledge-base/` | 历史原型、本地快照、旧知识界面 | 只读历史 |
| `prototype-ec-brand-v1/` | 空目录，未跟踪 | 无用途 |
| `outputs/019fb6ef-…/` | 9/26 早期交付（需求确认书、SOP、推进资料），已跟踪 | 历史 |
| `.codex/` | 预览、验证中间产物（含 B02 候选 `preview.py`），不提交 | 技术 |

## 5. 建议的推进顺序

1. **先定客户表版本**（本报告 6.1）。只要一句话就能解开 `TASK-060/061` 和三处入口的不一致，成本最低。
2. **紧接着验证 B02 原型候选。** 主线业务卡在这里，候选和独立 QA 11/19 就已备好。验证后才能推进 `C-04` 两批到货和完工规则。
3. **入口指向修正**放在第 1 步之后一起做：README、治理文档、登记册按决定更新；Hub 投影按「候选→用户验证→同步」重新生成，可和 11/19 未验证的 Hub QA 投影一并交验。
4. **Hub 用例 v1.2 接入放后面。** v1.2 仍是草稿，先完成用例评审（易读版选的 8 条）再改导入器，否则 Hub 会展示一份未批准的基线。

## 6. 需要你决定的事项

### 6.1 客户表评审版本

`requirement-confirm/…v1.0.xlsx`（＝v3.4 全模块表单）是否就是当前给客户评审的版本？v3.2 以及 10/19 v1 是否都降为历史？

- 建议：采用 v1.0。它覆盖全部 16 个模块，前三页和登记册里的 v3.2 内容一致。
- 影响：README、治理文档和登记册的指向按 2.2 修正；客户签批与 UAT 状态不变。
- 回复：

### 6.2 `requirement-confirm/` 是否作为固定对外入口

- 选项 A：固定为「客户表」入口，每次对外版本放这里，同时在 `outputs/<批次>/` 留原件（建议）。
- 选项 B：只作临时存放，正式版本仍以 `outputs/` 为准。
- 影响：A 需在文件写入规则中补一行目录职责。
- 回复：

### 6.3 版本号口径

对外从 v1.0 重新起号，内部 v3.x 只作制作记录？

- 建议：是。登记册同时记「对外 v1.0＝内部 v3.4」，以免两套编号混淆。
- 回复：

### 6.4 本地杂项

`requirement-confirm/` 的 v1.2 本地删除状态、根目录 v2.3 重复件和空目录 `prototype-ec-brand-v1/`：保持原样，还是由我列清单、经你确认后清理（只清本地多余副本，原件在 `outputs/` 保留）？

- 回复：
