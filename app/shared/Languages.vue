<script setup lang="ts">
import { languages, language } from "./preferences";
</script>
<template>
  <div class="languages" role="group" aria-label="Language">
    <button
      type="button"
      v-for="(name, key) in languages"
      :key="key"
      :lang="key"
      :aria-pressed="language === key"
      @click="language = key"
    >
      {{ name }}
    </button>
  </div>
</template>
<style scoped>
.languages {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  color: inherit;
}
button {
  font: 600 13px system-ui;
  color: inherit;
  background: none;
  border: none;
  padding: 7px;
  cursor: pointer;
  border-radius: 6px;
}
button[aria-pressed="true"] {
  background: var(--ec-brand-soft);
  color: var(--ec-brand-text);
}
</style>
