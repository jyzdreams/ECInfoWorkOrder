<script setup lang="ts">
import { useSearch } from "./useSearch";
import type { Contract } from "./api";
defineProps<{ simple?: boolean; readonly?: boolean }>();
const emit = defineEmits<{ select: [contract: Contract] }>();
const { q, rows, more, error, loading, search } = useSearch();
</script>
<template>
  <section>
    <h2>查找合同</h2>
    <form class="search" @submit.prevent="search()">
      <input
        type="search"
        v-model="q"
        @input="search()"
        :placeholder="
          simple
            ? '合同编号、客户名称或 ECA/ECB'
            : '合同編號、客戶名稱或 ECA/ECB'
        "
        aria-label="合同 / ECA / ECB"
      />
      <button>{{ simple ? "查询" : "查詢" }}</button>
    </form>
    <p role="status" v-if="error">
      {{ simple ? "查询失败，请重试" : "查詢失敗，請重試" }}
    </p>
    <p v-else-if="!loading && !rows.length">
      {{
        simple ? "没有匹配合同，新客户请先建档" : "沒有匹配合同，新客戶請先建檔"
      }}
    </p>
    <article v-for="r in rows" :key="r.id">
      <component
        :is="readonly ? 'div' : 'button'"
        class="result"
        @click="!readonly && emit('select', r)"
      >
        <strong>{{ r.contract_no }} · {{ r.name }} #{{ r.customer_id }}</strong>
        <span
          >ECA/ECB {{ r.eca_code || "—" }} · {{ simple ? "纸单" : "紙單" }}
          {{ r.legacy_no || "—" }}</span
        >
        <span>{{ r.address }} {{ r.contact }} {{ r.phone }}</span>
      </component>
      <slot name="actions" :row="r" />
    </article>
    <button v-if="more" :disabled="loading" @click="search(true)">
      {{ simple ? "加载更多" : "載入更多" }}
    </button>
  </section>
</template>
