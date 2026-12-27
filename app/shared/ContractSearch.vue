<script setup lang="ts">
import { t } from "../shared/preferences";
import { useSearch } from "./useSearch";
import type { Contract } from "./api";
defineProps<{ simple?: boolean; readonly?: boolean }>();
const emit = defineEmits<{ select: [contract: Contract] }>();
const { q, rows, more, error, loading, search } = useSearch();
</script>
<template>
  <section>
    <h2>查找合同</h2>
    <van-form class="search" @submit="search()">
      <van-field
        type="search"
        v-model="q"
        @update:model-value="search()"
        :placeholder="
          t(
            '合同号/客户名/政府号/历史纸单号',
            '合同號/客戶名/政府號/歷史紙單號',
          )
        "
        :aria-label="
          t(
            '合同号/客户名/政府号/历史纸单号',
            '合同號/客戶名/政府號/歷史紙單號',
          )
        "
      />
      <van-button type="primary" native-type="submit">{{
        t("查询", "查詢")
      }}</van-button>
    </van-form>
    <p role="status" v-if="error">
      {{ t("查询失败，请重试", "查詢失敗，請重試") }}
    </p>
    <p v-else-if="!loading && !rows.length">
      {{ t("没有匹配合同，新客户请先建档", "沒有匹配合同，新客戶請先建檔") }}
    </p>
    <article v-for="r in rows" :key="r.id">
      <component
        :is="readonly ? 'div' : 'van-button'"
        class="result"
        @click="!readonly && emit('select', r)"
      >
        <strong>{{ r.contract_no }} · {{ r.name }} #{{ r.customer_id }}</strong>
        <span
          >ECA/ECB {{ r.eca_code || "—" }} · {{ t("纸单", "紙單") }}
          {{ r.legacy_no || "—" }}</span
        >
        <span>{{ r.address }} {{ r.contact }} {{ r.phone }}</span>
      </component>
      <slot name="actions" :row="r" />
    </article>
    <van-button
      type="primary"
      v-if="more"
      :disabled="loading"
      @click="search(true)"
    >
      {{ t("加载更多", "載入更多") }}
    </van-button>
  </section>
</template>
