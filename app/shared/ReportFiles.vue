<script setup lang="ts">
import { ElUpload, ElButton } from "element-plus";
import { ref } from "vue";
import { api } from "./api";
import { t } from "./preferences";
const props = defineProps<{
  files: { id: number; name: string; category: string }[];
  supplement?: number;
  cp?: boolean;
}>();
const emit = defineEmits(["saved"]);
const busy = ref(false),
  failed = ref(false);
async function save(e: { raw?: File }) {
  const file = e.raw,
    id = props.supplement;
  if (!file || !id) return;
  const form = new FormData();
  form.append("file", file);
  busy.value = true;
  failed.value = false;
  try {
    const uploaded = await api<{ id: number }>("files/upload", "POST", form);
    await api(
      "field-reports/" + (props.cp ? "CP" : "SR") + "/" + id + "/supplement",
      "POST",
      {
        fileId: uploaded.id,
      },
    );
    emit("saved");
  } catch {
    failed.value = true;
  } finally {
    busy.value = false;
  }
}
</script>
<template>
  <div class="evidence">
    <a
      v-for="f in files"
      :key="f.id"
      :href="'/api/v1/files/' + f.id"
      target="_blank"
      rel="noopener"
    >
      <img
        v-if="!/[.]pdf$/i.test(f.name)"
        :src="'/api/v1/files/' + f.id"
        :alt="f.name"
      />
      {{
        f.category === "SIGNATURE"
          ? t("客户签名", "客戶簽名", "Signature")
          : f.category === "ORIGINAL"
            ? t("正本", "正本", "Original")
            : t("照片", "照片", "Photo")
      }}
      · {{ f.name }}</a
    >
  </div>
  <el-upload
    v-if="supplement"
    :auto-upload="false"
    :show-file-list="false"
    :disabled="busy"
    accept="image/*,.pdf"
    :on-change="save"
    ><el-button :loading="busy">{{
      t("补传签字正本", "補傳簽字正本", "Upload signed original")
    }}</el-button></el-upload
  >
  <p v-if="failed" role="alert">
    {{ t("上传失败", "上傳失敗", "Upload failed") }}
  </p>
</template>
<style scoped>
.evidence {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  margin: 16px 0;
}
.evidence a {
  width: 180px;
  max-width: 100%;
  overflow-wrap: anywhere;
  break-inside: avoid;
}
.evidence img {
  width: 100%;
  height: 122px;
  object-fit: contain;
  background: white;
  border: 1px solid #8884;
  display: block;
}
</style>
