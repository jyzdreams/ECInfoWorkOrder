# TZZ 原型同步记录

日期：2026-12-23

## 基线与采用范围

- 正式基线：`main`，`8220757af124c568b09ff88e3c6ef1a8aceff8ac`。
- 候选：`work/tzz/main-sync-20261202`，最新提交 `1b42334c2d47adf9f0e9356ad0b3c16f224d3470`。
- GitHub 比较结果：候选比 main 多 6 个提交、落后 0 个；改动仅涉及下列 7 个 `prototype/` 文件。
- 采用依据：用户于 2026-12-23 指示“原型先按tzz最新来提交吧”。只同步原型文件，不带入同事分支的其他项目文件。

## 采用内容

1. 新增繁体、简体与英文显示切换；调整电话区号控件和报价组基础设置入口。
2. 移动端接单后显示成功引导，可选择稍后处理或立即开始；精简拆分发票弹窗说明。
3. 保养报价按合约期间自动生成会计待开票项目；工程合约拆分支持按金额或百分比，并允许逐张设置账期。报价编辑可确认后单向同步关联发票；发票编辑不反向更新报价。
4. 调整发票版面与明细表，支持在明细行下插入新行，优化打印列宽和对齐；金额、数量为零时留空。

文件：

- `prototype/i18n.js`（新增）
- `prototype/index.html`
- `prototype/mobile/app.js`
- `prototype/mobile/index.html`
- `prototype/mobile/styles.css`
- `prototype/remediation.js`
- `prototype/ui-standard.js`

## 对照与验证

- 候选以正式 main 为共同基线；未发现 main 与候选之间的分叉提交。
- 本地 7 个原型文件的 Git blob 校验值与候选分支一致；`git diff --check -- prototype` 通过。
- 本次未运行浏览器交互或业务验收。代码同步不代表客户批准或 UAT 通过；保养自动拆票及报价／发票同步行为仍需按项目验收流程验证。
- 本地其他未提交项目文件保持原状，不纳入本次提交；未触发 GitHub Pages 发布。
