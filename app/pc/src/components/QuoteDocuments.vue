<script setup lang="ts">
import { watch, ref, computed } from "vue";
import {
  ElDialog,
  ElSelect,
  ElOption,
  ElButton,
  ElInput,
  ElTable,
  ElTableColumn,
  ElMessage,
} from "element-plus";
import type { Detail, Item } from "../types/quotation";
import { api } from "../../../shared/api";
import logo from "../../../shared/logo_ecinfo.svg";
import { t } from "../language";
const props = defineProps<{ quote: Detail; owner: boolean }>();
const mode = ref(""),
  selected = ref<number>(),
  recipient = ref(""),
  channel = ref("PDF"),
  logs = ref<object[]>([]),
  busy = ref(false);
const version = computed(() =>
  props.quote.versions.find((x) => x.id === selected.value),
);
const channels = computed<Record<string, string>>(() => ({
  EMAIL: "Email",
  FAX: "Fax",
  WHATSAPP: "WhatsApp",
  PDF: "PDF",
  SIGNATURE: t("客户签名", "客戶簽名", "Customer signature"),
}));
watch(
  () => props.quote,
  async (q) => {
    mode.value = "";
    selected.value = q.acceptedVersionId || q.versions.at(-1)?.id;
    recipient.value = "";
    logs.value = [];
    if (q.versions.length) {
      const rows = await api<object[]>("quotations/" + q.id + "/send");
      if (q.id === props.quote.id) logs.value = rows;
    }
  },
  { immediate: true },
);
async function send() {
  if (!recipient.value.trim() || busy.value) return;
  busy.value = true;
  try {
    logs.value = await api("quotations/" + props.quote.id + "/send", "POST", {
      channel: channel.value,
      recipient: recipient.value,
      versionId: selected.value,
    });
    recipient.value = "";
    ElMessage.success(t("发送记录已保存", "發送記錄已儲存", "Delivery logged"));
  } catch {
    ElMessage.error(t("保存失败", "儲存失敗", "Save failed"));
  } finally {
    busy.value = false;
  }
}
const draftLink = computed(() => {
  const subject = props.quote.quoteNo + " V" + version.value?.versionNo;
  const target = recipient.value.trim();
  if (channel.value === "EMAIL" && /^[^@\s]+@[^@\s]+$/.test(target))
    return (
      "mailto:" +
      encodeURIComponent(target) +
      "?subject=" +
      encodeURIComponent(subject)
    );
  if (channel.value === "WHATSAPP" && /^\+?[0-9 ]{7,20}$/.test(target))
    return (
      "https://wa.me/" +
      target.replace(/\D/g, "") +
      "?text=" +
      encodeURIComponent(subject)
    );
  return "";
});
function print() {
  window.print();
}
function items(json: string): Item[] {
  return JSON.parse(json);
}
</script>
<template>
  <div v-if="version" class="docs">
    <el-button @click="mode = 'print'">{{
      t("打印报价", "列印報價", "Print quote")
    }}</el-button>
    <el-button @click="mode = 'send'">{{
      owner
        ? t("发出报价", "發出報價", "Issue quote")
        : t("发送记录", "發送記錄", "Delivery log")
    }}</el-button>
    <el-button @click="mode = 'compare'">{{
      t("报价历史对比", "報價歷史對比", "Compare revisions")
    }}</el-button>
    <el-dialog
      append-to-body
      width="min(860px,95vw)"
      :model-value="!!mode"
      @close="mode = ''"
      :title="quote.quoteNo"
    >
      <el-select
        v-if="mode !== 'compare'"
        style="width: 140px"
        v-model="selected"
        ><el-option
          v-for="x in quote.versions"
          :label="'V' + x.versionNo"
          :value="x.id"
      /></el-select>
      <template v-if="mode === 'send'"
        ><div v-if="owner && quote.status !== 'LOST_CLOSED'">
          <p>
            {{
              t(
                "请通过所选渠道交付文件后登记",
                "請透過所選渠道交付文件後登記",
                "Log delivery after sending via the selected channel",
              )
            }}
          </p>
          <el-select v-model="channel"
            ><el-option
              v-for="(label, k) in channels"
              :value="k"
              :label="label" /></el-select
          ><el-input
            maxlength="200"
            :placeholder="t('收件人', '收件人', 'Recipient')"
            v-model="recipient"
          /><a
            v-if="draftLink"
            :href="draftLink"
            target="_blank"
            rel="noopener noreferrer"
            >{{
              t(
                "打开草稿并附上 PDF",
                "開啟草稿並附上 PDF",
                "Open draft and attach the PDF",
              )
            }}</a
          ><el-button
            type="primary"
            :loading="busy"
            :disabled="!recipient.trim()"
            @click="send"
            >{{ t("登记发送", "登記發送", "Log delivery") }}</el-button
          >
        </div>
        <h3>{{ t("发送记录", "發送記錄", "Delivery log") }}</h3>
        <el-table :data="logs"
          ><el-table-column prop="versionNo" label="V" /><el-table-column
            :formatter="(r) => channels[r.channel]"
            :label="t('渠道', '渠道', 'Channel')" /><el-table-column
            prop="recipient"
            :label="t('收件人', '收件人', 'Recipient')" /><el-table-column
            prop="sender"
            :label="t('操作人')" /><el-table-column
            prop="createdAt"
            :label="t('时间', '時間', 'Time')" /></el-table
      ></template>
      <template v-else
        ><el-button v-if="mode === 'print'" type="primary" @click="print">{{
          t("打印 / 导出 PDF", "列印 / 導出 PDF", "Print / PDF")
        }}</el-button>
        <article class="ec-quote-print">
          <img :src="logo" width="135" alt="EC" />
          <h2>
            {{ t("报价单", "報價單", "Quotation") }} · {{ quote.quoteNo }}
          </h2>
          <p>
            {{ quote.customerName }} · {{ quote.contractNo }} ·
            {{ quote.quoteDate || quote.createdAt?.slice(0, 10) }}
          </p>
          <h3>{{ quote.title }}</h3>
          <section
            v-for="v in mode === 'compare' ? quote.versions : [version]"
            :key="v.id"
          >
            <h4>
              V{{ v.versionNo }} · HKD {{ Number(v.totalAmount).toFixed(2) }}
            </h4>
            <table>
              <thead>
                <tr>
                  <th>{{ t("材料", "材料", "Item") }}</th>
                  <th>{{ t("位置", "位置", "Location") }}</th>
                  <th>{{ t("数量", "數量") }}</th>
                  <th>HKD</th>
                  <th>{{ t("折扣", "折扣", "Discount") }}</th>
                  <th>{{ t("备注", "備註") }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="i in items(v.itemsJson)">
                  <td>{{ i.model }} {{ i.itemName }}</td>
                  <td>{{ i.location }}</td>
                  <td>{{ i.qty }} {{ i.unit }}</td>
                  <td>{{ i.unitPrice }}</td>
                  <td>
                    {{
                      i.discountPercent == null
                        ? "HKD " + i.discount
                        : i.discountPercent + "%"
                    }}
                  </td>
                  <td>{{ i.lineNote }}</td>
                </tr>
              </tbody>
            </table>
            <p>
              {{ v.remark }} · {{ t("折扣", "折扣", "Discount") }} HKD
              {{ v.discount }}
            </p>
          </section>
          <p>
            {{ t("有效期至", "有效期至", "Valid until") }}
            {{ quote.validUntil }} · {{ t("货期", "貨期", "Lead time") }}
            {{ quote.leadTime }} · {{ t("付款方式") }}
            {{ quote.paymentTerms }} · {{ t("保固期", "保固期", "Warranty") }}
            {{ quote.warrantyPeriod }}
          </p>
          <p>{{ quote.remark }}</p>
          <p style="margin-top: 60px">
            {{ t("客户签认", "客戶簽認", "Customer signature") }}
            ____________________　{{ t("日期") }} ____________
          </p>
        </article></template
      ></el-dialog
    >
  </div>
</template>
<style scoped>
.docs {
  margin: 10px 0;
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}
.ec-quote-print,
.ec-quote-print > section {
  display: block !important;
  width: 100%;
  box-sizing: border-box;
  min-width: 0;
}
.ec-quote-print th {
  white-space: nowrap;
}
.ec-quote-print th:first-child {
  width: 23%;
}
.ec-quote-print th:nth-child(3) {
  width: 11%;
}
.ec-quote-print {
  color: #172839;
  background: white;
  padding: 24px;
  margin-top: 16px;
  overflow-wrap: anywhere;
}
.ec-quote-print table {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
  font-size: 13px;
}
.ec-quote-print :is(th, td) {
  padding: 8px;
  border: 1px solid #aaa;
  text-align: left;
}
.ec-quote-print tr {
  break-inside: avoid;
}
</style>
<style>
@media print {
  body:has(.ec-quote-print) * {
    visibility: hidden;
  }
  body:has(.ec-quote-print) .ec-quote-print,
  body:has(.ec-quote-print) .ec-quote-print * {
    visibility: visible;
  }
  body:has(.ec-quote-print)
    :is(.el-overlay, .el-overlay-dialog, .el-dialog, .el-dialog__body):has(
      .ec-quote-print
    ) {
    position: static !important;
    overflow: visible !important;
    margin: 0 !important;
    width: 100% !important;
    height: auto !important;
    box-shadow: none;
  }
  body:has(.ec-quote-print) .ec-quote-print {
    position: absolute;
    inset: 0 auto auto 0;
    width: 100%;
    padding: 0;
  }
  @page {
    size: A4;
    margin: 15mm;
  }
}
</style>
