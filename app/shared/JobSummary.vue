<script setup lang="ts">
import { ref, watch } from "vue";
import { api } from "./api";
import { label } from "./field";
import { t } from "./preferences";
import ReportFiles from "./ReportFiles.vue";
const props = defineProps<{
  id: number;
  section: string;
  simple: boolean;
  tech?: number;
}>();
type Doc = {
  id: number;
  submittedBy: number;
  contentJson: string;
  missingSignature: boolean;
  missingReason: string;
};
type Summary = {
  materials: { name: string; model: string; qty: number }[];
  stages: { name: string; status: string }[];
  serviceReports: Doc[];
  completionPaper?: Doc;
  files: {
    entityType: string;
    entityId: number;
    category: string;
    fileId: number;
    originalName: string;
  }[];
  travelExpenses: { transportMode: string; amount: number; remark: string }[];
  history: { action: string; time: string; operator: string }[];
};
const data = ref<Summary>(),
  failed = ref(false);
async function load() {
  const id = props.id;
  failed.value = false;
  data.value = undefined;
  try {
    const result = await api<Summary>("work-orders/" + id + "/summary");
    if (id === props.id) data.value = result;
  } catch {
    if (id === props.id) failed.value = true;
  }
}
watch(() => props.id, load, { immediate: true });
function work(content: string) {
  try {
    const value = JSON.parse(content);
    return value.work || value;
  } catch {
    return content;
  }
}
</script>
<template>
  <p v-if="!data">
    {{ failed ? t("读取失败", "讀取失敗", "Unable to load") : "…" }}
  </p>
  <div v-else class="job-summary">
    <template v-if="section === 'materials'">
      <p v-if="!data.stages.length && !data.materials.length">—</p>
      <p v-for="stage in data.stages">
        {{ stage.name }} · {{ label(stage.status, simple) }}
      </p>
      <p v-for="item in data.materials">
        {{ item.name }} {{ item.model }} × {{ item.qty }}
      </p>
    </template>
    <template v-if="section === 'docs'">
      <p v-if="!data.serviceReports.length && !data.completionPaper">—</p>
      <article
        v-for="doc in [
          ...data.serviceReports,
          ...(data.completionPaper ? [data.completionPaper] : []),
        ]"
      >
        <b
          >{{
            doc === data.completionPaper
              ? t("完工纸", "完工紙", "Completion Paper")
              : "SR"
          }}
          #{{ doc.id }}</b
        >
        <p>{{ work(doc.contentJson) }}</p>
        {{ doc.missingReason }}
        <ReportFiles
          :files="
            data.files
              .filter(
                (f) =>
                  f.entityId === doc.id &&
                  f.entityType ===
                    (doc === data?.completionPaper
                      ? 'completion_papers'
                      : 'service_reports'),
              )
              .map((f) => ({
                id: f.fileId,
                name: f.originalName,
                category: f.category,
              }))
          "
          :supplement="
            doc !== data.completionPaper &&
            doc.missingSignature &&
            doc.submittedBy === tech
              ? doc.id
              : undefined
          "
          @saved="load"
        />
      </article>
    </template>
    <template v-if="section === 'travel' || section === 'activity'">
      <p v-if="!data.travelExpenses.length">
        {{ t("车资", "車資", "Travel") }} · —
      </p>
      <p v-for="e in data.travelExpenses">
        {{ ({TAXI:'的士',BUS:'公共交通',VAN:'公司車',OTHER:'步行或其他',MTR:'地鐵'} as Record<string,string>)[e.transportMode]||e.transportMode }} · HK$ {{ e.amount }} {{ e.remark }}
      </p>
    </template>
    <template v-if="section === 'history' || section === 'activity'">
      <p v-for="e in data.history">
        {{ e.time.replace("T", " ").slice(0, 16) }} · {{ e.operator }} ·
        {{ e.action }}
      </p>
    </template>
  </div>
</template>
<style scoped>
.job-summary article {
  display: block;
  padding: 14px 0;
}
.job-summary {
  overflow-wrap: anywhere;
}
.job-summary p {
  padding: 10px 0;
  border-bottom: 1px solid #8883;
}
</style>
