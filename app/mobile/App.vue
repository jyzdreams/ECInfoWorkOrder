<script setup lang="ts">
import { ref } from "vue";
import Session from "../shared/Session.vue";
import ContractSearch from "../shared/ContractSearch.vue";
const simple = ref(false);
</script>
<template>
  <main class="mobile">
    <Session :simple="simple">
      <template #language
        ><button @click="simple = !simple">
          {{ simple ? "繁體" : "简体" }}
        </button></template
      >
      <ContractSearch readonly :simple="simple" />
    </Session>
  </main>
</template>
