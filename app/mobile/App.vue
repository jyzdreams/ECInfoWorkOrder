<script setup lang="ts">
import { ref, watchEffect } from "vue";
import Session from "../shared/Session.vue";
import ContractSearch from "../shared/ContractSearch.vue";
import Tasks from "./Tasks.vue";
const tasks = ref(true);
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
      <nav>
        <button :aria-pressed="tasks" @click="tasks = true">
          {{ simple ? "当日任务" : "當日任務" }}</button><button
          :aria-pressed="!tasks"
          @click="tasks = false"
        >
          {{ simple ? "合同查约" : "合同查約" }}
        </button>
      </nav>
      <div v-show="tasks"><Tasks :simple="simple" /></div>
      <ContractSearch v-if="!tasks" readonly :simple="simple" />
    </Session>
  </main>
</template>
<style scoped>
nav {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
  margin-bottom: 16px;
}
button[aria-pressed="false"] {
  background: #dce9f6;
  color: #174776;
}
.mobile {
  overflow-wrap: anywhere;
}
</style>
