import { ref, watchEffect } from "vue";
export const simple = ref(true);
export const t = (cn: string, hk: string) => (simple.value ? cn : hk);
watchEffect(() => {
  document.documentElement.lang = t("zh-CN", "zh-HK");
});
