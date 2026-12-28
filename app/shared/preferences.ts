import { computed, ref, watchEffect } from "vue";
import { english } from "./english";
export const languages = { "zh-HK": "繁", "zh-CN": "简", en: "EN" };
export const palettes = {
  teal: "#0f6b5e",
  slate: "#1d4ed8",
  warm: "#9a5b13",
  dark: "#18232e",
};
function preference<T extends string>(
  key: string,
  options: Record<T, string>,
  fallback: T,
) {
  const read = () => {
    const value = localStorage.getItem(key);
    return value && Object.prototype.hasOwnProperty.call(options, value)
      ? (value as T)
      : fallback;
  };
  const state = ref(read());
  watchEffect(() => localStorage.setItem(key, String(state.value)));
  window.addEventListener("storage", (e) => {
    if (e.key === key || !e.key) state.value = read();
  });
  return state;
}
export const language = preference<keyof typeof languages>(
  "ec-app-language",
  languages,
  "zh-HK",
);
export const theme = preference<keyof typeof palettes>(
  "ec-app-theme",
  palettes,
  "teal",
);
export const simple = computed(() => language.value === "zh-CN");
export function t(cn: string, hk = cn, en = english[cn]) {
  return language.value === "en" ? en || cn : simple.value ? cn : hk;
}
watchEffect(() => {
  const root = document.documentElement;
  root.lang = language.value;
  root.dataset.theme = theme.value;
  root.classList.toggle("dark", theme.value === "dark");
});
