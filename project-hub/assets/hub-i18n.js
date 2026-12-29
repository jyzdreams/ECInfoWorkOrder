// Offline OpenCC-js 1.4.2 + EC trilingual UI (zh-CN / zh-HK / en). Keep application data unchanged.
(() => {
  const key = 'ec-hub-lang';
  const toggle = document.querySelector('#hub-lang');
  if (!toggle) return;
  const LANGS = ['zh-CN', 'zh-HK', 'en'];
  toggle.innerHTML = '<span data-lang="zh-CN">简</span><i aria-hidden="true">|</i><span data-lang="zh-HK">繁</span><i aria-hidden="true">|</i><span data-lang="en">EN</span>';

  const originals = new WeakMap();
  const roots = new WeakSet();
  const simplify = OpenCC.Converter({ from: 'hk', to: 'cn' });
  let traditional;
  let lang;

  const EN_EXACT = {
    // Brand, topbar & shell
    '项目推进与业务知识': 'Progress & Business Hub',
    'EC 工单系统 · 项目推进与业务资料': 'EC Work Order System · Project Hub',
    'EC 项目推进与业务资料': 'EC Project Hub & Specifications',
    '当前推进': 'Dashboard',
    '搜索业务、需求、问题、文件…': 'Search workflows, PRD, issues, docs…',
    '搜索': 'Search',
    '菜单 ☰': 'Menu ☰',
    '全局搜索': 'Global Search',
    '当前原型 ↗': 'Live Prototype ↗',
    '当前原型': 'Live Prototype',
    '收起侧边栏': 'Collapse Sidebar',
    '展开侧边栏': 'Expand Sidebar',
    '关闭': 'Close',

    // Theme button
    '浅色': 'Light',
    '深色': 'Dark',
    '暖纸': 'Warm',
    '石板蓝': 'Slate',
    '切换界面色调': 'Switch Theme',
    '界面色调：默认浅色（深青绿）（点击切换）': 'Theme: Default Light (Teal) · Click to switch',
    '界面色调：深色夜间模式（点击切换）': 'Theme: Dark Mode · Click to switch',
    '界面色调：暖纸护眼模式（点击切换）': 'Theme: Warm Paper · Click to switch',
    '界面色调：极简石板蓝（点击切换）': 'Theme: Slate Blue · Click to switch',

    // 8 primary modules & sub-views
    '总览看板': 'Dashboard',
    '业务流程': 'Workflows',
    '业务全景图': 'Overview Map',
    '各业务流程': 'Process Flows',
    '业务流程 / 业务全景图': 'Workflows / Overview Map',
    '业务流程 / 各业务流程': 'Workflows / Process Flows',
    '系统需求（PRD）': 'Requirements (PRD)',
    '开发设计（ADD / SDD）': 'Dev Design (ADD / SDD)',
    '04 开发设计（ADD / SDD）': '04 Dev Design (ADD / SDD)',
    '待确认问题': 'Open Questions',
    '测试管理': 'QA & Testing',
    '变更日志': 'Changelog',
    '07｜变更日志': '07 | Changelog',
    '项目规范': 'Governance',

    // 01 Dashboard (4-layer directory homepage)
    'PRD 规格书': 'PRD Spec',
    '第 1 批开发': 'Batch 1 Dev',
    '待客签批': 'Client Sign-off',
    '⚡ 待我决策': '⚡ Pending Decisions',
    '待我决策': 'Pending Decisions',
    '⚡ 待我审核 / 决策清单': '⚡ Pending Reviews & Decisions',
    '待我审核与决策清单': 'Pending Reviews & Decisions',
    '审项状态筛选': 'Filter Reviews by Status',
    '现在可审': 'Ready Now',
    '明早出炉': 'Ready Tomorrow',
    '外部待签': 'Client Sign-off',
    '怎么才算 PASS': 'PASS Criteria',
    '拍板口令': 'Approval Phrase',
    '审项 1': 'Review 1',
    '审项 2': 'Review 2',
    '审项 3': 'Review 3',
    '审项 4': 'Review 4',
    'Project Hub 终版封壳（是否放行纯 Hub 合入 main）': 'Project Hub Final Shell (Approve Pure Hub Merge to main)',
    'Project Hub 终版封壳（e69666a5 双端同 SHA PASS · 是否放行纯 Hub 合入 main）': 'Project Hub Final Shell (e69666a5 Dual-QA PASS · Approve Merge to main)',
    '5 份开发设计文档（ADD 总体架构 + SDD 编码/库表/门禁/UI v2.0）': '5 Engineering Design Docs (ADD + SDD Coding / DB / API / UI v2.0)',
    '正式系统原型对齐翻新版（PR01～PR09 + PC/Mobile 样板间）': 'Formal App Prototype-Aligned Build (PR01–PR09 + PC/Mobile Templates)',
    '正式系统一期全量终版（PR01～PR12 + 原型对齐 UI v2 · df84cddc 双端 PASS）': 'Formal App Phase 1 Full Release (PR01–PR12 + UI v2 · df84cddc Dual-QA PASS)',
    '香港客户 16 项待签批（C-01～C-16 / OPEN-10-26-01 改料联动）': '16 Hong Kong Client Sign-off Items (C-01–C-16 / OPEN-10-26-01)',
    '核对 PRD / 流程 →': 'Inspect PRD / Flows →',
    '查看规范门禁 →': 'View Governance Gates →',
    '前往 04 开发设计 →': 'Open 04 Dev Design →',
    '查看大推进追踪 ↓': 'Jump to Initiatives ↓',
    '参考当前原型 ↗': 'Reference Prototype ↗',
    '查看 05 待确认问题 →': 'Open 05 Questions →',
    '5 文档 · PR08': '5 Docs · PR08',
    '5 文档 · PR12': '5 Docs · PR12',
    '5 文档 · PR15/18': '5 Docs · PR15/18',
    '5 文档 · PR18/18': '5 Docs · PR18/18',
    '38/38 + PM 14 屏预审 PASS · 待终审': '38/38 + PM 14-Screen PASS · Pending Review',
    '原型 1:1 全量对齐完工 · 38/38 洁净后端 + Win-QA + PM 14 屏预审全过 · 待 Michael 终审': '1:1 Prototype Complete · 38/38 BE + Win-QA + PM 14-Screen PASS · Pending Review',
    '一期 · 正式工程开发（PR01～PR18 · 原型 1:1 全量对齐完工）': 'Phase 1 · Formal Engineering Delivery (PR01–PR18 · 1:1 Prototype Complete)',
    '正式系统一期原型 1:1 全量终版（PR01～PR18 · fa930bd7 · 38/38 洁净后端 + PM 14 屏预审全过）': 'Formal App Phase 1 Full Release (PR01–PR18 · fa930bd7 · 38/38 BE + PM 14-Screen PASS)',
    '规范 v1.3.0': 'Policy v1.3.0',
    '规范 v1.4.0': 'Policy v1.4.0',
    '推进中': 'In Progress',
    '待接续': 'Pending Resume',
    '待全量复测': 'Pending Full Retest',
    'Win-QA PASS · 已部署预览': 'Win-QA PASS · Deployed Preview',
    '待 Codex 恢复接续': 'Awaiting Codex Resume',
    '第 4 批 · 原型 1:1 全量对齐 (PR13～18)': 'Batch 4 · Prototype 1:1 Alignment (PR13–18)',
    'PR01～PR15 已部署预览 · PR16～PR18 待收官': 'PR01–PR15 Deployed Preview · PR16–PR18 Pending Wrap-up',
    '一期 · 正式工程开发（PR01～PR18 · 含原型 1:1 全量对齐）': 'Phase 1 · Formal Engineering Delivery (PR01–PR18 · 1:1 Prototype Alignment)',
    'Project Hub 终版封壳（2026-12-27 Michael 审核通过 · 待本版 ux7 校验后纯 Hub 合入 main）': 'Project Hub Final Shell (Approved by Michael 2026-12-27 · Merge to main after ux7 check)',
    '5 份开发设计文档（ADD 总体架构 + SDD 编码/库表 v1.1/门禁/UI v2.1 · 已通过）': '5 Engineering Design Docs (ADD + SDD Coding / DB v1.1 / API / UI v2.1 · Approved)',
    '正式系统一期全量终版 · 原型 1:1 对齐（PR01～PR15 已部署 1106b74b · PR16～PR18 待收官）': 'Formal App Phase 1 · 1:1 Prototype Alignment (PR01–PR15 Deployed 1106b74b · PR16–PR18 Pending)',
    '全站 4 大核心板块': 'Four Core Hub Pillars',
    '业务与需求': 'Business & Requirements',
    '10 流程 · V2.0': '10 Flows · V2.0',
    '定做什么：全景流程与产品规格单源': 'What to build: End-to-end workflows & single-source PRD',
    '业务全景图 →': 'Overview Map →',
    '各业务流程 →': 'Process Flows →',
    'PRD V2 规格书 →': 'PRD V2 Spec →',
    '架构与开发': 'Architecture & Engineering',
    '4 SDD · PR08': '4 SDDs · PR08',
    '怎么建、做到哪：架构规范与代码进度': 'How & progress: ADD/SDD specs, delivery tracking & prototype',
    'ADD / SDD 设计 →': 'ADD / SDD Docs →',
    '开发追踪 ↓': 'Dev Tracking ↓',
    '大推进清单 ↓': 'Initiatives ↓',
    '项目大推进清单': 'Project Initiatives',
    '推进状态筛选': 'Filter by Initiative Status',
    '全部推进': 'All',
    '🔥 正在推进': '🔥 Active Initiatives',
    '○ 后续规划': '○ Planned Roadmap',
    '✓ 历史已完成大推进': '✓ Completed Milestones',
    'PR 批次明细表': 'PR Batch Tracker',
    '第 1～3 批 · PR01～PR12': 'Batches 1–3 · PR01–PR12',
    '底层登记簿与七组盘点明细': 'Underlying Registry & 7-Group Audit Details',
    '一期交付盘点 · 2026-12-18 四个里程碑 · 任务管理与历史记录': 'Phase 1 Audit · Dec 18 Milestones · Task & History Logs',
    '进行中': 'In Progress',
    '待启动': 'Pending Start',
    '规划中': 'Planned',
    '已完成': 'Completed',
    '一期 · 正式开发': 'Phase 1 · Active Dev',
    '代码与双端同 SHA 内部 QA 闭环 · 待 Michael 终审': 'Code & Dual-QA Closed · Pending Final Review',
    '一期 · 正式工程开发（PR01～PR12 + 原型级前端翻新）': 'Phase 1 · Formal Engineering Delivery (PR01–PR12 + Prototype UI Alignment)',
    '一期 · 正式工程开发（PR01～PR12 + 原型对齐 UI v2）': 'Phase 1 · Formal Engineering Delivery (PR01–PR12 + UI v2)',
    '一期收官': 'Phase 1 Wrap-up',
    '一期收官 · 阿里云部署、钉钉免登与香港客户终验': 'Phase 1 Go-Live · Alibaba Cloud Deploy, DingTalk SSO & HK Client UAT',
    '二期规划': 'Phase 2 Roadmap',
    '二期规划 · 借用 / 吊机 / Peachtree 对接': 'Phase 2 Plan · Equipment Loan / Crane Dispatch / Peachtree Integration',
    '一期前置 3': 'Pre-Dev 3',
    '一期前置 3 · 测试用例定版与 ADD/SDD 技术架构落成': 'Pre-Dev 3 · QA Suite v1.4 & ADD/SDD Architecture Baseline',
    '一期前置 2': 'Pre-Dev 2',
    '一期前置 2 · PRD V2.0 规格书与交互原型全量整改': 'Pre-Dev 2 · PRD V2.0 Spec & Interactive Prototype Overhaul',
    '一期前置 1': 'Pre-Dev 1',
    '一期前置 1 · 一期边界梳理与 10 条核心业务流程图定版': 'Pre-Dev 1 · Phase 1 Scope & 10 Core Business Workflows Locked',
    '待确认问题 (16) →': 'Open Questions (16) →',
    'PRD V2 范围边界 →': 'PRD V2 Scope Boundary →',
    '一期终验后': 'Post Phase-1 UAT',
    '测试与签批': 'QA & Client Sign-off',
    '293 用例 · 16 项': '293 Cases · 16 Open',
    '质量门禁与待香港客户拍板清单': 'Quality gates, test suite & Hong Kong client decision queue',
    '测试管理 (QA) →': 'QA & Testing →',
    '待确认问题 →': 'Open Questions →',
    '治理与留痕': 'Governance & Audit',
    '规范 v1.2.0': 'Policy v1.2.0',
    '团队协作铁律、分支门禁与全量变更记录': 'Team collaboration rules, branch gates & full changelog',
    '项目规范 →': 'Governance →',
    '变更日志 →': 'Changelog →',
    '正式开发追踪': 'Engineering Delivery Tracking',
    '历史阶段与里程碑档案': 'Historical Stages & Milestone Archive',
    '阶段 1～3 · 一期交付盘点 · 里程碑与快照': 'Stages 1–3 · Phase 1 Audit · Milestones & Snapshots',
    '前期已完成阶段（阶段 1～3）': 'Completed Earlier Stages (Stages 1–3)',
    '工程基线': 'Engineering Baseline',
    '一期交付盘点 · 七组概览': 'Phase 1 Delivery Audit · 7-Group Overview',
    '四个里程碑与依据': 'Four Milestones & Evidence',
    '客户推进、历史快照与其他模块（12 月 2 日，不是当前进度）': 'Client Progress, Historical Snapshot & Other Modules (Dec 2 Archive)',
    '正式工程基线': 'Engineering Baseline',
    'app/ · 禁进 main': 'app/ · No Main Push',
    '钉钉在线 H5 · 阿里云（最后阶段部署）': 'DingTalk H5 · Alibaba Cloud (Final Deploy)',
    'app/ 暂不进 main，最多合入工作树': 'app/ stays out of main; working branch only',
    '任务管理': 'Task Manager',
    '历史记录': 'History Log',
    '✓ 阶段 1 · 一期范围与业务流程': '✓ Stage 1 · Phase 1 Scope & Workflows',
    '✓ 阶段 2 · PRD V2.0 与原型整改': '✓ Stage 2 · PRD V2.0 & Prototype Polish',
    '✓ 阶段 3 · 测试用例与技术定版': '✓ Stage 3 · QA Cases & Tech Baseline',
    '划分一期纳入、暂缓与待确认范围，定版 10 条业务流程。': 'Defined Phase 1 in-scope, deferred, and open items; finalized 10 business workflows.',
    '规格书定版，完成原型 4 项整改。': 'Finalized PRD V2.0 and completed 4 prototype remediations.',
    '测试用例更新至 v1.4，完成全局简繁切换与技术选型。': 'Updated QA cases to v1.4, added global i18n toggle, and locked tech stack.',
    '测试用例更新至 v1.4，完成全局三语切换与技术选型。': 'Updated QA cases to v1.4, added trilingual UI toggle, and locked tech stack.',
    '阶段 4 · 正式开发追踪': 'Stage 4 · Engineering Delivery Tracking',
    '第 1 批 (PR01～07)': 'Batch 1 (PR01–07)',
    '第 2 批 (标书/保养)': 'Batch 2 (Tender / PM)',
    '第 2 批 (PR08～10 · 标书/保养)': 'Batch 2 (PR08–10 · Tender / PM)',
    '第 3 批 (财务/上线)': 'Batch 3 (Finance / Go-Live)',
    '第 3 批 (PR11～12 · 财务/上线)': 'Batch 3 (PR11–12 · Finance / Go-Live)',
    '模块与 PRD 对应': 'Module & PRD Mapping',
    '开发自检': 'Dev Check',
    '分支/审核': 'Branch / Review',
    '实测中': 'Testing',
    '前端过/后端阻': 'FE Pass / BE Blocked',
    '隔离分支': 'Isolated Branch',
    '全模块 PASS': 'All Modules PASS',
    '双端 PASS 待审': 'Dual-QA PASS · Pending Review',
    '双端 PASS · 待终审': 'Dual-QA PASS · Pending Final Review',
    'Win-QA 过/待 Mac 收口': 'Win-QA PASS · Mac Pending',
    '待收口': 'Pending Wrap-up',
    '17 项测试过': '17 Tests Passed',
    '待推送': 'Ready to Push',
    '未启动': 'Not Started',
    '未测': 'Untested',
    '待 PR01 审过启动': 'Awaiting PR01 Sign-off',
    '待排期': 'Queued',
    '待排': 'Queued',
    'Hub 封壳体验升级与正式系统 PR01～PR08 待统一审看（所有候选均隔离在工作树，未经批准不合入 main）。': 'Hub UX upgrades & formal PR01–PR08 candidates await consolidated review (all isolated on working branches; no direct main merge).',
    '04-UI-DESIGN-SYSTEM.md v2.0 原型对齐规范已定版，待 PR09 收尾及 PC/Mobile 2 个前端样板间出炉后终审。': '04-UI-DESIGN-SYSTEM.md v2.0 prototype alignment spec is locked; final review awaits PR09 wrap-up and 2 PC/Mobile reference screens.',
    '正在加载开发进度…': 'Loading delivery progress…',
    '开发进度加载失败，请通过 HTTP 打开并刷新。': 'Failed to load progress. Open over HTTP and refresh.',

    // 02 Workflows
    '图表版本': 'Diagram Version',
    '现行版（2026-12-24 · D-01 更新）': 'Current (2026-12-24 · D-01 Update)',
    '历史基线（2026-10-25 · 原始模型）': 'Legacy Baseline (2026-10-25 · Original)',
    '历史版本只读参考，现行口径请看 2026-12-24 现行版': 'Read-only historical snapshot. Refer to Current (2026-12-24) for active baseline.',
    '放大并横滑查看': 'Zoom & Pan',
    '适应宽度': 'Fit Width',
    '查看待确认事项 ↗': 'View Open Questions ↗',
    '切换业务流程': 'Switch Workflow',
    '流程总览': 'Workflow Overview',
    '点击节点查看详情': 'Click any node for details',

    // 03 PRD
    '文档版本': 'Spec Version',
    'PRD V2 规格书（Markdown 单源）': 'PRD V2 Spec (Markdown Single Source)',
    '旧版 V1（原稿留底）': 'Legacy V1 (Archived Draft)',
    '完整规格书 ↗': 'Full Spec ↗',
    '打印': 'Print',
    '章节': 'Chapter',
    '规格书章节': 'Specification Chapters',
    '← 上一章': '← Previous',
    '下一章 →': 'Next →',
    '查看 Markdown 原文 ↗': 'View Raw Markdown ↗',
    '02 业务流程 →': '02 Workflows →',
    '全部折叠': 'Collapse All',
    '全部展开': 'Expand All',
    '正在加载规格书…': 'Loading specification…',
    '规格书加载失败，请刷新重试': 'Failed to load specification. Refresh to retry.',
    '01 定位、客户与角色': '01 Positioning, Clients & Roles',
    '02 一期范围及交付次序': '02 Phase 1 Scope & Delivery Order',
    '03 作业流程与对象状态': '03 Workflows & Object States',
    '04 功能模块与详细需求': '04 Modules & Detailed Requirements',
    '05 数据、单据与跨模块规则基线': '05 Data, Documents & Cross-Module Rules',
    '06 角色权限、统计报表与审计': '06 RBAC, Reports & Audit',
    '07 版本计划、待客签批与风险': '07 Release Plan, Sign-off & Risks',
    '07 版本计划、待客户签批与风险': '07 Release Plan, Sign-off & Risks',

    // 04 Dev Design (ADD / SDD)
    'ADD 总体架构': 'ADD Architecture',
    'SDD 编码规范': 'SDD Coding Standards',
    'SDD 库表与状态机': 'SDD Database & States',
    'SDD API 与错误码': 'SDD API & Error Codes',
    'SDD UI 规范 v2.0': 'SDD UI Spec v2.0',
    'SDD-04 · UI 视觉与组件规范（方案 A · EC 工程深青绿 · 原型布局对齐版）': 'SDD-04 · UI Design System & Components (Scheme A · Prototype-Aligned v2.0)',
    '正在加载开发设计…': 'Loading architecture & SDD docs…',
    '开发设计加载失败，请重新进入。': 'Failed to load design docs. Please retry.',
    'EC 工单系统一期技术架构与数据库设计': 'EC Work Order Phase 1 Architecture & Database Design (ADD)',
    'SDD-01 · 工程代码宪法与开发规范': 'SDD-01 · Engineering Coding Standards & Constitution',
    'SDD-02 · 数据库详细设计与状态机字典（Batch 1 基线）': 'SDD-02 · Database Schema & State Machines (Batch 1)',
    'SDD-03 · API 接口契约与 9 道门禁错误码表（Batch 1 基线）': 'SDD-03 · API Contract & 9-Gate Error Codes (Batch 1)',

    // 05 Open Questions
    '决策中心': 'Decision Center',
    '内部口径仍待签字。未决事项先由项目组核实，再提交客户。': 'Internal baseline awaits sign-off. Open items are verified internally before client review.',
    '状态': 'Status',
    '全部状态': 'All Statuses',
    '模块': 'Module',
    '全部模块': 'All Modules',
    '客户表 v1.0 ↗': 'Client Workbook v1.0 ↗',
    '待客户签字': 'Pending Client Sign-off',
    '待确认': 'Pending',
    '上一页': 'Previous',
    '下一页': 'Next',

    // 06 QA & Testing
    '测试用例': 'Test Cases',
    'Bug 列表': 'Bug List',
    '历史追溯（归档）': 'Archive History',
    'v1.1 历史快照 ↗': 'v1.1 Archive Snapshot ↗',
    '历史快照（v1.3 · 12/02）': 'Historical Snapshot (v1.3 · 12/02)',
    '历史 Excel 复核版 ↗': 'Historical Excel Review ↗',
    '待测': 'Pending',
    '一期暂缓': 'Deferred',
    '端': 'Platform',
    '全部端': 'All Platforms',
    '修订状态': 'Revision',
    '全部修订状态': 'All Revisions',
    '实测结果': 'Result',
    '全部实测结果': 'All Results',
    '新增': 'Added',
    '修订': 'Revised',
    '保留': 'Retained',
    '搜索全部用例': 'Search all test cases',
    '一键重置': 'Reset',
    '测试页面': 'Test Page',
    '测试页面列表': 'Test Pages',
    '没有匹配的用例': 'No matching test cases',
    '操作步骤': 'Steps',
    '预期结果': 'Expected Result',
    'EC 工单系统 · Bug 列表': 'EC Work Order · Bug List',
    '工单系统（不含 Hub）': 'Work Order System (Excl. Hub)',
    '编号、问题、状态或来源': 'ID, issue, status, or source',
    '清空': 'Clear',
    '编号': 'ID',
    '问题': 'Issue',
    '截图': 'Screenshots',
    '无': 'None',
    '没有匹配的问题，请调整筛选条件。': 'No matching issues. Adjust your filters.',

    // 07 Changelog
    '按登记日期倒序。点摘要查改前、改后和证据。登记状态不代表独立复核通过。': 'Sorted newest first. Click any summary to inspect before/after details and evidence.',
    '类别': 'Category',
    '全部类别': 'All Categories',
    '全部': 'All',
    '修改人': 'Author',
    '复核状态': 'Review Status',
    '关键词': 'Keywords',
    '日期 修改人 编号（空格组合）': 'Date, author, or ID (space-separated)',
    '清空筛选': 'Reset Filters',
    '进度': 'Progress',
    '协作规则': 'Governance',
    '日期': 'Date',
    '改动摘要': 'Change Summary',
    '复核结果': 'Review Result',
    '已通过': 'Passed',
    '未通过': 'Failed',
    '受阻': 'Blocked',
    '待复核': 'Pending Review',
    '暂无复核记录': 'Unreviewed',
    '暂无记录': 'No records',
    '未记录': 'Unrecorded',

    // 08 Governance
    '项目规范全景图': 'Governance Overview Diagram',
    '项目规范模块': 'Governance Modules',
    '规范全景图': 'Governance Diagram',
    '全屏查看 ↗': 'Fullscreen ↗',
    '全屏查看 EC 项目规范一图通': 'View Governance Diagram Fullscreen',
    '放大 2×': 'Zoom 2×',
    '来源 · AGENTS.md、00～07 规范与 HOME.md': 'Source · AGENTS.md, 00–07 Governance Docs & HOME.md',
    'AGENTS.md · 五条铁律': 'AGENTS.md · Five Iron Rules',
    'AGENTS.md · 六条铁律': 'AGENTS.md · Six Iron Rules',
    '展开全文': 'Expand Full Text',
    '总纲与七个模块': 'Index & Seven Modules',
    '00 总纲': '00 Index',
    '01 协同与角色规范': '01 Collaboration & Roles',
    '02 业务与 PRD 规范': '02 Requirements & PRD',
    '03 目录与文件规范': '03 Directory & Files',
    '04 UI 与原型规范': '04 UI & Prototype',
    '05 Git 与发布规范': '05 Git & Release',
    '06 QA 与测试用例规范': '06 QA & Acceptance',
    '07 工具与环境规范': '07 Tools & Environment',
    '没有匹配结果': 'No matching results',
  };

  function toEnglish(raw) {
    const trimmed = raw.trim();
    if (!trimmed) return raw;
    const cn = simplify(trimmed.replaceAll('於', '于').replaceAll('列印', '打印').replaceAll('覆核', '复核').replaceAll('介面', '界面'));
    const lead = raw.slice(0, raw.indexOf(trimmed));
    const tail = raw.slice(raw.indexOf(trimmed) + trimmed.length);
    if (Object.prototype.hasOwnProperty.call(EN_EXACT, cn)) {
      return lead + EN_EXACT[cn] + tail;
    }
    let out = cn;
    // Dynamic UI patterns
    if (/^现在可审 (\d+)$/.test(cn)) {
      return lead + cn.replace(/^现在可审 (\d+)$/, 'Ready Now $1') + tail;
    }
    if (/^明早出炉 (\d+)$/.test(cn)) {
      return lead + cn.replace(/^明早出炉 (\d+)$/, 'Tomorrow $1') + tail;
    }
    if (/^外部待签 (\d+)$/.test(cn)) {
      return lead + cn.replace(/^外部待签 (\d+)$/, 'Client $1') + tail;
    }
    if (/^已通过 (\d+)$/.test(cn)) {
      return lead + cn.replace(/^已通过 (\d+)$/, 'Passed $1') + tail;
    }
    if (/^● 正在推进 \((\d+)\)$/.test(cn)) {
      return lead + cn.replace(/^● 正在推进 \((\d+)\)$/, '● Active ($1)') + tail;
    }
    if (/^○ 后续规划 \((\d+)\)$/.test(cn)) {
      return lead + cn.replace(/^○ 后续规划 \((\d+)\)$/, '○ Planned ($1)') + tail;
    }
    if (/^✓ 历史已完成 \((\d+)\)$/.test(cn)) {
      return lead + cn.replace(/^✓ 历史已完成 \((\d+)\)$/, '✓ Completed ($1)') + tail;
    }
    if (/^共 (\d+) 节 · 点击大标题可单节折叠$/.test(cn)) {
      return lead + cn.replace(/^共 (\d+) 节 · 点击大标题可单节折叠$/, '$1 sections · Click any heading to toggle') + tail;
    }
    if (/^(\d+) \/ (\d+) 页 · 共 (\d+) (条|项)$/.test(cn)) {
      return lead + cn.replace(/^(\d+) \/ (\d+) 页 · 共 (\d+) (条|项)$/, 'Page $1 / $2 · $3 items') + tail;
    }
    if (/^显示 (\d+) 条$/.test(cn)) {
      return lead + cn.replace(/^显示 (\d+) 条$/, 'Showing $1 items') + tail;
    }
    if (/^(收起|展开)目录（(\d+)）$/.test(cn)) {
      return lead + cn.replace(/^(收起|展开)目录（(\d+)）$/, (_, a, n) => (a === '收起' ? 'Hide' : 'Show') + ' Pages (' + n + ')') + tail;
    }
    if (/^每页$/.test(cn)) return lead + 'Show' + tail;
    if (/^条$/.test(cn)) return lead + '/ page' + tail;
    if (/^来源 · (.+)$/.test(cn)) {
      return lead + cn.replace(/^来源 · (.+)$/, 'Source · $1') + tail;
    }
    if (/^当前透明卡点 · (.+)$/.test(cn)) {
      return lead + cn.replace(/^当前透明卡点 · (.+)$/, 'Active Blockers · $1') + tail;
    }
    if (/^前置条件 · (.+)$/.test(cn)) {
      return lead + cn.replace(/^前置条件 · (.+)$/, 'Precondition · $1') + tail;
    }
    if (/^(\d+) 张$/.test(cn)) {
      return lead + cn.replace(/^(\d+) 张$/, '$1 images') + tail;
    }
    if (/^来源链接 (\d+)$/.test(cn)) {
      return lead + cn.replace(/^来源链接 (\d+)$/, '$1 links') + tail;
    }
    if (/^工单待复测 (\d+) 条 · Hub 界面问题 (\d+) 条（单列）$/.test(cn)) {
      return lead + cn.replace(/^工单待复测 (\d+) 条 · Hub 界面问题 (\d+) 条（单列）$/, 'Work Order Pending Retest: $1 · Hub UI Issues: $2 (separate)') + tail;
    }
    if (/^“(.+)” · (\d+) 条匹配；显示前 100 条$/.test(cn)) {
      return lead + cn.replace(/^“(.+)” · (\d+) 条匹配；显示前 100 条$/, '"$1" · $2 matches (showing top 100)') + tail;
    }
    if (/^(\d+) 页 · (\d+) 条$/.test(cn)) {
      return lead + cn.replace(/^(\d+) 页 · (\d+) 条$/, '$1 pages · $2 cases') + tail;
    }
    if (/^(.+?) · PRD 02 来源 (.+)$/.test(cn)) {
      return lead + cn.replace(/^(.+?) · PRD 02 来源 (.+)$/, '$1 · PRD 02 Source $2') + tail;
    }
    if (out === cn) return raw;
    return lead + out + tail;
  }

  function convert(value) {
    if (!/[\u3400-\u9fff]/.test(value)) return value;
    if (lang === 'en') return toEnglish(value);
    if (lang === 'zh-CN') {
      return simplify(value.replaceAll('於', '于').replaceAll('列印', '打印').replaceAll('覆核', '复核').replaceAll('介面', '界面'));
    }
    traditional ||= OpenCC.Converter({ from: 'cn', to: 'hk' });
    return traditional(value).replaceAll('户', '戶').replaceAll('籤批', '簽批')
      .replaceAll('打印', '列印').replaceAll('複核', '覆核')
      .replaceAll('發佈', '發布').replaceAll('界面', '介面');
  }

  function translate(node, name, current) {
    let fields = originals.get(node);
    if (!fields) originals.set(node, fields = new Map());
    const prior = fields.get(name);
    const raw = prior?.shown === current ? prior.raw : current;
    const shown = convert(raw);
    fields.set(name, { raw, shown });
    if (shown === current) return;
    if (name) node.setAttribute(name, shown);
    else node.data = shown;
  }

  const attrs = ['title', 'data-tooltip', 'placeholder', 'aria-label', 'alt'];
  const skip = 'script,style,textarea,.prd-v2-source pre,#hub-lang,.en-source-banner,[contenteditable=true]';
  function visit(node) {
    if (node.nodeType === Node.TEXT_NODE) {
      if (node.data.trim()) translate(node, '', node.data);
      return;
    }
    if (node.nodeType === Node.ELEMENT_NODE) {
      if (node.matches(skip)) return;
      for (const attr of attrs) {
        if (node.hasAttribute(attr)) translate(node, attr, node.getAttribute(attr));
      }
      if (node.matches('input')) return;
      if (node.matches('option:not([value])')) node.value = node.text;
      if (node.shadowRoot) watch(node.shadowRoot);
    }
    for (const child of node.childNodes) visit(child);
  }

  // MutationObserver batches synchronous renders. Only visit changed subtrees.
  const observer = new MutationObserver(records => {
    const dirty = new Set();
    for (const r of records) {
      if (r.type === 'childList') r.addedNodes.forEach(n => dirty.add(n));
      else dirty.add(r.target);
    }
    for (const node of dirty) {
      if (!node.isConnected || node.parentElement?.closest(skip)) continue;
      visit(node);
    }
  });
  function watch(root) {
    if (!roots.has(root)) {
      roots.add(root);
      observer.observe(root, {
        childList: true, subtree: true, characterData: true,
        attributes: true, attributeFilter: attrs
      });
    }
    visit(root);
  }

  const LANG_TITLES = {
    'zh-CN': '语言：简体中文（点击切换 简 / 繁 / EN）',
    'zh-HK': '語言：繁體中文（點擊切換 簡 / 繁 / EN）',
    'en': 'Language: English (Click to switch 简 / 繁 / EN)',
  };
  function apply(value) {
    lang = LANGS.includes(value) ? value : 'zh-CN';
    document.documentElement.lang = lang;
    toggle.dataset.activeLang = lang;
    toggle.setAttribute('aria-pressed', String(lang !== 'zh-CN'));
    toggle.title = LANG_TITLES[lang];
    watch(document.documentElement);
  }
  toggle.addEventListener('click', (e) => {
    const picked = e.detail > 0 ? e.target.closest?.('span[data-lang]')?.dataset.lang : null;
    const next = picked || LANGS[(LANGS.indexOf(lang) + 1) % LANGS.length];
    apply(next);
    try { localStorage.setItem(key, next); } catch {}
  });
  window.addEventListener('storage', e => {
    if (e.key === key || e.key === null) apply(e.newValue);
  });
  function restore() {
    let saved;
    try { saved = localStorage.getItem(key); } catch {}
    apply(saved);
  }
  window.addEventListener('pageshow', e => { if (e.persisted) restore(); });
  restore();
})();
