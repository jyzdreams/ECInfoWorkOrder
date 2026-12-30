# PR64 页面结构与客户编号细节

## 本包范围

- PC 主业务表将状态列放到首列；客户、标书、报价、财务、报表和系统设置的操作按钮移到顶部工具行。
- 标书详情按基本资料、时间与金额、投标与回标记录、项目描述与备注分成四张卡；未中标、已取消、未投标时隐藏报价、MR 与工单页签，保留基本信息和操作日志。
- 客户抽屉使用 Element Plus 原生关闭按钮，放大抽屉宽度切换图标。
- 客户/合同编辑器为非数字区域预填原型区域前缀，允许修改并实时反映到合同编号预览与提交值；新建合同时不显示客户启用开关。

## 数据与接口

- 无后端接口、数据库表或 Flyway 迁移改动。
- 非数字区域前缀沿用客户的 `contract_area_code` 字段。

## 核心文件

- `app/pc/src/views/Registry.vue`、`Calls.vue`、`Tenders.vue`、`Quotes.vue`、`Finance.vue`、`Reports.vue`、`Settings.vue`
- `app/pc/src/components/CustomerEditor.vue`
- `app/shared/theme.css`

## 自测

```sh
cd app/pc && npm run build
cd ../mobile && npm run build
```
