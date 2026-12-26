import { ref, onMounted } from "vue";
import { api, type Contract } from "./api";
export function useSearch() {
  const q = ref(""),
    rows = ref<Contract[]>([]),
    more = ref(false),
    error = ref(false),
    loading = ref(false);
  let sequence = 0;
  async function search(append = false) {
    const seq = ++sequence;
    loading.value = true;
    error.value = false;
    if (!append) {
      rows.value = [];
      more.value = false;
    }
    try {
      const page = await api<Contract[]>(
        "contracts/search?q=" +
          encodeURIComponent(q.value) +
          (append ? "&before=" + rows.value.at(-1)?.id : ""),
      );
      if (seq !== sequence) return;
      rows.value.push(...page);
      more.value = page.length === 50;
    } catch {
      if (seq === sequence) error.value = true;
    } finally {
      if (seq === sequence) loading.value = false;
    }
  }
  onMounted(() => search());

  return { q, rows, more, error, loading, search };
}
