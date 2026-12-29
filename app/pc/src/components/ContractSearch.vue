<script setup lang="ts">
import {
  ElForm,
  ElInput,
  ElButton,
  ElTable,
  ElTableColumn,
} from "element-plus";
import { useSearch } from "../../../shared/useSearch";
import { t } from "../language";
defineEmits<{ select: [customerId: number]; remove: [id: number] }>();
const { q, rows, more, error, loading, search } = useSearch();
defineExpose({ search });
</script>
<template>
  <section>
    <h2>{{ t("查找合同") }}</h2>
    <el-form class="search" @submit.prevent="search()">
      <el-input
        clearable
        v-model="q"
        @input="search()"
        :placeholder="
          t(
            '合同号/客户名/政府号/历史纸单号',
            '合同號/客戶名/政府號/歷史紙單號',
          )
        "
      />
      <el-button native-type="submit" type="primary">{{
        t("查询", "查詢")
      }}</el-button>
    </el-form>
    <p v-if="error" role="alert">
      {{ t("查询失败，请重试", "查詢失敗，請重試") }}
    </p>
    <el-table
      :data="rows"
      row-key="id"
      :empty-text="
        loading ? t('查询中', '查詢中') : t('没有匹配合同', '沒有匹配合同')
      "
    >
      <el-table-column :label="t('合同编号', '合同編號')" min-width="135"
        ><template #default="{ row }"
          ><el-button
            link
            type="primary"
            @click="$emit('select', row.customer_id)"
            >{{ row.contract_no }}</el-button
          >
          <div v-if="row.customer_type === 'GOVERNMENT'">ECA/ECB {{ row.eca_code || "—" }}</div>
          {{ t("纸单", "紙單") }} {{ row.legacy_no || "—" }}</template
        ></el-table-column
      >
      <el-table-column :label="t('客户信息', '客戶資料')" min-width="155"
        ><template #default="{ row }"
          >{{ row.name }} #{{ row.customer_id }}
          <div>{{ row.contact }} {{ row.phone }}</div>
          {{ row.address }}</template
        ></el-table-column
      >
      <el-table-column :label="t('操作')" width="80"
        ><template #default="{ row }"
          ><el-button link type="danger" @click="$emit('remove', row.id)">{{
            t("删除", "刪除")
          }}</el-button></template
        ></el-table-column
      >
    </el-table>
    <el-button v-if="more" :loading="loading" @click="search(true)">{{
      t("加载更多", "載入更多")
    }}</el-button>
  </section>
</template>
