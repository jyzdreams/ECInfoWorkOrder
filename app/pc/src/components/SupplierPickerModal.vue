<script setup lang="ts">
import { computed, ref, watch } from "vue";
import {
  ElButton,
  ElDialog,
  ElEmpty,
  ElForm,
  ElFormItem,
  ElInput,
  ElTable,
  ElTableColumn,
} from "element-plus";
import { t } from "../language";

export type SupplierPickerChoice = {
  name: string;
  contact?: string;
  phone?: string;
};

const props = defineProps<{
  modelValue: boolean;
  suppliers?: SupplierPickerChoice[];
}>();
const emit = defineEmits<{
  "update:modelValue": [boolean];
  select: [SupplierPickerChoice];
}>();

const keyword = ref("");
const adding = ref(false);
const draft = ref<SupplierPickerChoice>({ name: "", contact: "", phone: "" });
const suppliers = computed(() => {
  const byName = new Map<string, SupplierPickerChoice>();
  for (const supplier of props.suppliers || []) {
    const name = supplier.name.trim();
    if (!name) continue;
    const key = name.toLocaleLowerCase();
    const current = byName.get(key);
    byName.set(key, {
      name: current?.name || name,
      contact: current?.contact || supplier.contact || "",
      phone: current?.phone || supplier.phone || "",
    });
  }
  return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name, "zh-Hant"));
});
const filtered = computed(() => {
  const q = keyword.value.trim().toLocaleLowerCase();
  if (!q) return suppliers.value;
  return suppliers.value.filter((supplier) =>
    [supplier.name, supplier.contact, supplier.phone]
      .filter(Boolean)
      .join(" ")
      .toLocaleLowerCase()
      .includes(q),
  );
});

watch(
  () => props.modelValue,
  (open) => {
    if (!open) {
      keyword.value = "";
      adding.value = false;
      draft.value = { name: "", contact: "", phone: "" };
    }
  },
);

function close() {
  emit("update:modelValue", false);
}
function choose(supplier: SupplierPickerChoice) {
  emit("select", { ...supplier });
  close();
}
function startAdding() {
  draft.value = { name: keyword.value.trim(), contact: "", phone: "" };
  adding.value = true;
}
function addSupplier() {
  const name = draft.value.name.trim();
  if (!name) return;
  choose({
    name,
    contact: draft.value.contact?.trim() || "",
    phone: draft.value.phone?.trim() || "",
  });
}
</script>

<template>
  <el-dialog
    :model-value="modelValue"
    class="ec-dialog-md supplier-picker-modal"
    append-to-body
    destroy-on-close
    width="min(880px, 95vw)"
    top="8vh"
    :close-on-click-modal="false"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <template #header>
      <div class="supplier-picker-heading">
        <div>
          <h2>🔍 {{ t("选择供应商", "選擇供應商", "Select supplier") }}</h2>
          <small>{{ t("按名称、联系人或电话查找", "按名稱、聯絡人或電話查找", "Search by name, contact or phone") }}</small>
        </div>
      </div>
    </template>
    <template v-if="adding">
      <el-form id="supplier-picker-quick-add-form" label-position="top" @submit.prevent="addSupplier">
        <div class="supplier-picker-quick-form">
          <el-form-item required :label="t('供应商名称', '供應商名稱', 'Supplier name')">
            <el-input v-model.trim="draft.name" maxlength="200" autofocus />
          </el-form-item>
          <el-form-item :label="t('联系人', '聯絡人', 'Contact')">
            <el-input v-model.trim="draft.contact" maxlength="120" />
          </el-form-item>
          <el-form-item :label="t('电话', '電話', 'Phone')">
            <el-input v-model.trim="draft.phone" maxlength="80" />
          </el-form-item>
        </div>
      </el-form>
    </template>
    <template v-else>
      <div class="supplier-picker-toolbar">
        <el-input
          v-model="keyword"
          clearable
          :placeholder="t('搜索名称、联系人或电话', '搜尋名稱、聯絡人或電話', 'Name, contact or phone')"
        />
        <el-button type="primary" @click="startAdding">+ {{ t("快速新增供应商", "快速新增供應商", "Quick add supplier") }}</el-button>
      </div>
      <el-table v-if="filtered.length" :data="filtered" row-key="name" stripe>
        <el-table-column prop="name" :label="t('供应商名称', '供應商名稱', 'Supplier')" min-width="220" />
        <el-table-column prop="contact" :label="t('联系人', '聯絡人', 'Contact')" min-width="150" />
        <el-table-column prop="phone" :label="t('电话', '電話', 'Phone')" min-width="160" />
        <el-table-column :label="t('操作', '操作', 'Action')" width="100" align="right">
          <template #default="{ row }">
            <el-button type="primary" link @click="choose(row as SupplierPickerChoice)">
              {{ t("选择", "選擇", "Select") }}
            </el-button>
          </template>
        </el-table-column>
      </el-table>
      <el-empty
        v-else
        :description="t('没有符合条件的供应商，可快速新增。', '沒有符合條件的供應商，可快速新增。', 'No supplier matches. Add one quickly.')"
      >
        <el-button type="primary" @click="startAdding">+ {{ t("快速新增供应商", "快速新增供應商", "Quick add supplier") }}</el-button>
      </el-empty>
      <div class="supplier-picker-count">{{ t("共", "共", "Showing") }} {{ filtered.length }} {{ t("个供应商", "個供應商", "suppliers") }}</div>
    </template>
    <template #footer>
      <el-button v-if="adding" @click="adding = false">{{ t("返回列表", "返回清單", "Back to list") }}</el-button>
      <el-button @click="close">{{ t("取消", "取消", "Cancel") }}</el-button>
      <el-button
        v-if="adding"
        type="primary"
        native-type="submit"
        form="supplier-picker-quick-add-form"
        :disabled="!draft.name.trim()"
      >{{ t("确认并回填", "確認並回填", "Add and fill") }}</el-button>
    </template>
  </el-dialog>
</template>

<style scoped>
.supplier-picker-heading h2 {
  margin: 0;
  color: var(--ec-ink);
  font-size: 18px;
}
.supplier-picker-heading small,
.supplier-picker-count {
  color: var(--ec-muted);
  font-size: 12px;
}
.supplier-picker-toolbar {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}
.supplier-picker-toolbar .el-input {
  flex: 1;
  min-width: 0;
}
.supplier-picker-count {
  margin-top: 10px;
  text-align: right;
}
.supplier-picker-quick-form {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 16px;
}
.supplier-picker-quick-form .el-form-item:first-child {
  grid-column: 1 / -1;
}
@media (max-width: 680px) {
  .supplier-picker-toolbar,
  .supplier-picker-quick-form {
    grid-template-columns: minmax(0, 1fr);
  }
  .supplier-picker-toolbar {
    align-items: stretch;
    flex-direction: column;
  }
  .supplier-picker-quick-form .el-form-item:first-child {
    grid-column: auto;
  }
}
</style>
