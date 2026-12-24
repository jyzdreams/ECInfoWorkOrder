# 04 UI 与原型规范

> **状态**：现行版（2026-12-24，Michael 批准）
> **主要受众**：`EC|T團隊|小田`、原型开发与 QA。
> **关联基线**：吸收并统一原 `PROTOTYPE-UI-AND-QA-STANDARD.md` 约束。

---

## 一、原型修改前提（先挂号、再动手）

1. **必须关联编号**：任何页面或交互改动必须关联已有需求（`REQ` / `FLOW`）、决定（`DEC`）或问题/Bug 编号（如 `C-27`、`C-41`），不凭空加功能。
2. **仅改 `prototype/`**：当前唯一评审原型为 `prototype/`（PC `index.html` + 独立 Mobile `mobile/index.html`）；不改历史原型 `archive/`。
3. **不擅自改业务口径**：遇到 PRD 未明确或与 12/19 决议冲突的字段/流程，先报 PM 确认，不自行拍板。

---

## 二、UI 与交互统一标准

1. **样式与组件复用**：优先复用 `prototype/ui-standard.js` 及现有公共样式与表单组件，不另造一套风格或散写内联 Hack。
2. **语言与香港业务术语**：遵循 `prototype/i18n.js` 规范；对外界面保持繁体中文及真实香港业务术语（`CALL / MR / SR / CP / Tender / PO`），不擅自改名。
3. **PC 与独立 Mobile 同步**：涉及跨端状态流转（如派单、完工提交、SR 签署）的改动，PC 端与 `prototype/mobile/` 必须保持同一业务口径（例如：师傅提交 CP/SR 即算完工）。
4. **角色权限边界**：侧边栏菜单、按钮显隐与可操作范围须严格遵守角色 RBAC（如 CS、Leader、师傅、仓管、财务），不得越权暴露入口。

---

## 三、同事（`EC|T團隊|小田`）改原型标准流程

1. 在自己的 **独立工作树（worktree） / 独立分支** 基于 PM 指定的基线 commit 开始修改。
2. 本地用 `python3 prototype/serve-mock.py <端口>` 自查页面可打开、主路径无 JS 报错（**不连真实仓库通**）。
3. 提交并推送候选 commit，将 **分支名 + commit SHA + 修改页面与关联编号** 报给 PM（`EC|M團隊|PM|總控`），由 PM 安排 `Win-QA|小張` 与 `Mac-QA|小黃` 双端同测。
