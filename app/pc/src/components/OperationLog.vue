<script setup lang="ts">
import { ElEmpty, ElTable, ElTableColumn } from "element-plus";
import { t } from "../language";

export type OperationLogRow = {
  id?: number;
  createdAt?: string;
  time?: string;
  actor?: string;
  operator?: string;
  action?: string;
  note?: string;
  detail?: string;
  summary?: string;
};

const props = defineProps<{ rows: OperationLogRow[] }>();

function actionLabel(value?: string) {
  const labels: Record<string, string> = {
    CREATE: t("建立", "建立", "Created"),
    UPDATE: t("更新資料", "更新資料", "Updated details"),
    EDIT: t("更新資料", "更新資料", "Updated details"),
    DELETE: t("刪除", "刪除", "Deleted"),
    SUBMIT: t("提交回標", "提交回標", "Submitted bid"),
    DECIDE: t("登記結果", "登記結果", "Recorded result"),
    WIN: t("登記中標", "登記中標", "Marked won"),
    LOSE: t("登記丟單", "登記丟單", "Marked lost"),
    REJECT: t("登記丟單", "登記丟單", "Marked lost"),
    CANCEL: t("取消", "取消", "Cancelled"),
    ROUTE: t("分流", "分流", "Routed"),
    CLAIM: t("接手", "接手", "Claimed"),
    ACCEPT: t("記錄客戶接受", "記錄客戶接受", "Recorded customer acceptance"),
    NOTE: t("新增跟進備註", "新增跟進備註", "Added follow-up note"),
    ATTACH: t("新增附件", "新增附件", "Added attachment"),
    PRINT: t("列印", "列印", "Printed"),
    INVOICE_CREATE: t("建立發票", "建立發票", "Created invoice"),
    PAYMENT_CREATE: t("登記收款", "登記收款", "Recorded payment"),
    ALLOCATE: t("收款分攤", "收款分攤", "Allocated payment"),
    REVERSE: t("紅沖", "紅沖", "Reversed"),
    ORDER_CREATE: t("建立工單", "建立工單", "Created work order"),
    PLAN_CREATE: t("建立保養計劃", "建立保養計劃", "Created maintenance plan"),
    MR_CREATE: t("建立材料單", "建立材料單", "Created material request"),
    REUSE: t("復用材料單", "復用材料單", "Reused material request"),
    VERSION: t("建立報價版本", "建立報價版本", "Created quote version"),
    SEND: t("發送報價", "發送報價", "Sent quote"),
    RELEASE: t("材料放行", "材料放行", "Released materials"),
    ISSUE: t("領料", "領料", "Issued materials"),
    RETURN: t("退料", "退料", "Returned materials"),
  };
  return labels[(value || "").toUpperCase()] || t("其他操作", "其他操作", "Other operation");
}

function detailText(row: OperationLogRow) {
  const code = (row.detail || row.summary || row.note || "").trim();
  const noteLabels: Record<string, string> = {
    QUOTE_POOL: t("轉入報價公共池", "轉入報價公共池", "Sent to quote pool"),
    DISPATCH: t("指派主管上門", "指派主管上門", "Assigned for dispatch"),
    CLOSED_ON_SPOT: t("即場處理完成", "即場處理完成", "Resolved on site"),
  };
  if (noteLabels[code.toUpperCase()]) return noteLabels[code.toUpperCase()];
  if (code && !/^[A-Z][A-Z0-9_]*$/.test(code)) return code;

  const descriptions: Record<string, string> = {
    CREATE: t("建立單據資料", "建立單據資料", "Record created"),
    UPDATE: t("更新單據資料", "更新單據資料", "Record updated"),
    EDIT: t("更新單據資料", "更新單據資料", "Record updated"),
    DELETE: t("刪除單據資料", "刪除單據資料", "Record deleted"),
    SUBMIT: t("提交回標資料", "提交回標資料", "Bid submission saved"),
    DECIDE: t("更新標書結果", "更新標書結果", "Tender result saved"),
    WIN: t("記錄中標及成交資料", "記錄中標及成交資料", "Win and award details saved"),
    LOSE: t("記錄未中標結果", "記錄未中標結果", "Lost result saved"),
    REJECT: t("記錄丟單結果", "記錄丟單結果", "Lost result saved"),
    CANCEL: t("取消單據或操作", "取消單據或操作", "Record or action cancelled"),
    ROUTE: t("更新 CALL 分流去向", "更新 CALL 分流去向", "Call route updated"),
    CLAIM: t("記錄報價接手人", "記錄報價接手人", "Quote owner assigned"),
    ACCEPT: t("記錄客戶接受報價", "記錄客戶接受報價", "Customer acceptance saved"),
    NOTE: t("新增跟進備註", "新增跟進備註", "Follow-up note added"),
    ATTACH: t("新增附件記錄", "新增附件記錄", "Attachment record added"),
    PRINT: t("列印發票", "列印發票", "Invoice printed"),
    INVOICE_CREATE: t("建立發票資料", "建立發票資料", "Invoice created"),
    PAYMENT_CREATE: t("登記收款資料", "登記收款資料", "Payment recorded"),
    ALLOCATE: t("更新收款分攤", "更新收款分攤", "Payment allocation updated"),
    REVERSE: t("新增紅沖記錄", "新增紅沖記錄", "Reversal recorded"),
    ORDER_CREATE: t("建立工單資料", "建立工單資料", "Work order created"),
    PLAN_CREATE: t("建立保養計劃", "建立保養計劃", "Maintenance plan created"),
    MR_CREATE: t("建立材料單資料", "建立材料單資料", "Material request created"),
    REUSE: t("復用既有材料單", "復用既有材料單", "Existing material request reused"),
    VERSION: t("新增報價版本", "新增報價版本", "Quote version created"),
    SEND: t("發送報價資料", "發送報價資料", "Quote sent"),
    RELEASE: t("登記材料放行", "登記材料放行", "Material release recorded"),
    ISSUE: t("登記領料", "登記領料", "Material issue recorded"),
    RETURN: t("登記退料", "登記退料", "Material return recorded"),
  };
  return descriptions[(row.action || "").toUpperCase()] || t("單據資料已更新", "單據資料已更新", "Record details updated");
}

function time(row: OperationLogRow) {
  return (row.createdAt || row.time || "").replace("T", " ").slice(0, 16) || "—";
}
</script>

<template>
  <el-empty
    v-if="!props.rows.length"
    :image-size="64"
    :description="t('暂无操作记录', '暫無操作記錄', 'No operation records')"
  />
  <el-table v-else :data="props.rows" stripe class="operation-log-table">
    <el-table-column :label="t('时间', '時間', 'Time')" width="170">
      <template #default="{ row }">{{ time(row) }}</template>
    </el-table-column>
    <el-table-column :label="t('操作人', '操作人', 'Operator')" width="140">
      <template #default="{ row }">{{ row.actor || row.operator || "—" }}</template>
    </el-table-column>
    <el-table-column :label="t('动作', '動作', 'Action')" width="160">
      <template #default="{ row }">{{ actionLabel(row.action) }}</template>
    </el-table-column>
    <el-table-column :label="t('详情', '詳情', 'Details')" min-width="240">
      <template #default="{ row }">{{ detailText(row) }}</template>
    </el-table-column>
  </el-table>
</template>

<style scoped>
.operation-log-table { width: 100%; }
</style>
