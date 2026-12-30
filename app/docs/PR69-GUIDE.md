# PR69 全站页面加载反馈

## 本包范围

- 共享 API 封装导出响应式 `pendingRequests` 与延迟加载态；请求在 `finally` 中统一递减，约 120ms 内完成的请求不显示加载动画。
- PC 工作区显示主题色顶部进度条，并在主内容区显示轻量半透明转圈；侧栏与顶栏保持可见。筛选、刷新、页面切换和详情请求均由共享计数状态驱动。
- 四套主题使用共享设计变量调整遮罩、文字与 spinner 颜色。

## 数据与接口

- 新增共享前端状态导出：`pendingRequests`、`requestLoading`。
- 无 `/api/v1` 路由、数据库表或 Flyway 迁移改动。

## 核心文件

- `app/shared/api.ts`
- `app/pc/src/App.vue`
- `app/shared/theme.css`

## qa-v12.js 正式用例核对表

| 用例 ID | 核对范围 | 候选状态 |
| --- | --- | --- |
| `PAGE-002_TC-001` | 首次进入首页时页面结构与主要资料可读 | 待 Win-QA / Mac-QA 同一候选 commit 实测 |
| `PAGE-003_TC-002` | CALL 列表筛选与重置时请求反馈、列表结果一致 | 待 Win-QA / Mac-QA 同一候选 commit 实测 |
| `PAGE-003_TC-004` | CALL 详情加载、关闭抽屉后列表可继续操作 | 待 Win-QA / Mac-QA 同一候选 commit 实测 |

## 构建

- PC：`cd app/pc && npm run build` — PASS
- Mobile：`cd app/mobile && npm run build` — PASS
- Win-QA / Mac-QA：等待同一候选 commit 实测。
