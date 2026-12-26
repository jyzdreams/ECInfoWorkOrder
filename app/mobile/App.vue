<script setup lang="ts">
import { ref, watchEffect } from "vue";
import Session from "../shared/Session.vue";
import ContractSearch from "../shared/ContractSearch.vue";
const simple = ref(true);
watchEffect(() => {
  document.documentElement.lang = simple.value ? "zh-CN" : "zh-HK";
});
</script>
<template>
  <main class="mobile">
    <Session :simple="simple">
      <template #language
        ><button @click="simple = !simple">简 | 繁</button></template
      >
      <ContractSearch readonly :simple="simple" />
    </Session>
  </main>
</template>
