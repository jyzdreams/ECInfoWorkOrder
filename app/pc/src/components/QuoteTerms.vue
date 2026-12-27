<script setup lang="ts">
import { ElFormItem, ElInput, ElDatePicker } from "element-plus";
import type { Quote } from "../types/quotation";
import { t } from "../language";
const data = defineModel<Partial<Quote>>({ required: true });
</script>
<template>
  <div class="terms">
    <el-form-item :label="t('标题', '標題', 'Title')"
      ><el-input v-model="data.title" maxlength="200"
    /></el-form-item>
    <el-form-item :label="t('有效期至', '有效期至', 'Valid until')"
      ><el-date-picker v-model="data.validUntil" value-format="YYYY-MM-DD"
    /></el-form-item>
    <el-form-item :label="t('货期', '貨期', 'Lead time')"
      ><el-input v-model="data.leadTime" maxlength="80"
    /></el-form-item>
    <el-form-item :label="t('付款方式', '付款方式', 'Payment terms')"
      ><el-input v-model="data.paymentTerms" maxlength="120"
    /></el-form-item>
    <el-form-item :label="t('保修期', '保修期', 'Warranty')"
      ><el-input v-model="data.warrantyPeriod" maxlength="80"
    /></el-form-item>
    <el-form-item :label="t('备注', '備註')"
      ><el-input v-model="data.remark" maxlength="1000"
    /></el-form-item>
  </div>
</template>
<style scoped>
.terms {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 14px;
  width: 100%;
}
.terms :deep(.el-date-editor) {
  width: 100%;
}
</style>
