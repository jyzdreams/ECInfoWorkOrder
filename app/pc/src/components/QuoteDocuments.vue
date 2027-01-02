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
import ECPrintLetterhead from "./ECPrintLetterhead.vue";
import { t } from "../language";
const props = defineProps<{ quote: Detail; owner: boolean }>();
const mode = ref(""),
  selected = ref<number>(),
  recipient = ref(""),
  channel = ref("PDF"),
  logs = ref<object[]>([]),
  busy = ref(false);
type ContractPrintContact = {
  contract_no?: string;
  name?: string;
  contact?: string;
  phone?: string;
  address?: string;
  email?: string;
};
const printContact = ref<ContractPrintContact>();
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
    printContact.value = undefined;
    if (q.contractNo) {
      try {
        const contacts = await api<ContractPrintContact[]>(
          "contracts/search?q=" + encodeURIComponent(q.contractNo),
        );
        if (q.id === props.quote.id)
          printContact.value = contacts.find(
            (contact) => contact.contract_no === q.contractNo,
          );
      } catch {
        // 报价只读角色可能没有合同通讯录权限；打印时保留空栏，不猜测联系人。
      }
    }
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
  try {
    const value: unknown = JSON.parse(json);
    return Array.isArray(value) ? (value as Item[]) : [];
  } catch {
    return [];
  }
}
function amount(item: Item) {
  return Math.max(0, Number(item.qty || 0) * Number(item.unitPrice || 0) - Number(item.discount || 0));
}
function netUnitPrice(item: Item) {
  const qty = Number(item.qty || 0);
  return qty > 0 ? amount(item) / qty : Number(item.unitPrice || 0);
}
function money(value: unknown) {
  const number = Number(value || 0);
  return Number.isFinite(number)
    ? number.toLocaleString("en-HK", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : "0.00";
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
      width="min(960px,96vw)"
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
      <template v-else-if="mode === 'compare'">
        <section class="ec-quote-comparison">
          <article v-for="revision in quote.versions" :key="revision.id">
            <h3>V{{ revision.versionNo }} · HK$ {{ money(revision.totalAmount) }}</h3>
            <p v-if="revision.remark">{{ revision.remark }}</p>
            <table>
              <thead><tr><th>Item</th><th>Description</th><th>Qty</th><th>Unit price</th><th>Discount</th></tr></thead>
              <tbody>
                <tr v-for="(item, index) in items(revision.itemsJson)" :key="index">
                  <td>{{ index + 1 }}</td><td>{{ [item.itemName, item.model, item.location, item.lineNote].filter(Boolean).join(" · ") }}</td><td>{{ item.qty }} {{ item.unit }}</td><td>HK$ {{ money(item.unitPrice) }}</td><td>HK$ {{ money(item.discount) }}</td>
                </tr>
              </tbody>
            </table>
          </article>
        </section>
      </template>
      <template v-else-if="mode === 'print'"
        ><el-button v-if="mode === 'print'" type="primary" @click="print">{{
          t("打印 / 导出 PDF", "列印 / 導出 PDF", "Print / PDF")
        }}</el-button>
        <div class="ec-print-stage">
          <article class="ec-print-document ec-quote-print">
            <ECPrintLetterhead title="QUOTATION" />
            <div class="ec-print-two-columns ec-quote-parties">
              <table>
                <tbody>
                  <tr><th>To</th><td>{{ printContact?.name || quote.customerName || "—" }}</td></tr>
                  <tr><th>Site</th><td>{{ printContact?.address || "—" }}</td></tr>
                  <tr><th>Attn</th><td>{{ printContact?.contact || "—" }}</td></tr>
                  <tr><th>Tel</th><td>{{ printContact?.phone || "—" }}</td></tr>
                  <tr><th>Fax</th><td>—</td></tr>
                  <tr><th>E-mail</th><td>{{ printContact?.email || "—" }}</td></tr>
                  <tr><th>S/R No</th><td>{{ quote.sourceOrderNo || (quote.sourceSrId ? `SR-${quote.sourceSrId}` : "—") }}</td></tr>
                </tbody>
              </table>
              <table>
                <tbody>
                  <tr><th>Date</th><td>{{ quote.quoteDate || quote.createdAt?.slice(0, 10) || "—" }}</td></tr>
                  <tr><th>Our Ref.</th><td>{{ quote.quoteNo }}</td></tr>
                  <tr><th>From</th><td>{{ quote.ownerName || "—" }}</td></tr>
                  <tr><th>Tel</th><td>2876 2990</td></tr>
                  <tr><th>Fax</th><td>3101 0616</td></tr>
                  <tr><th>Email</th><td>cs@ecinfohk.com</td></tr>
                </tbody>
              </table>
            </div>
            <h2 class="ec-quote-title">{{ quote.title || quote.quoteNo }}</h2>
            <div class="ec-print-quote-version">
              <table class="ec-quote-items">
                <colgroup><col class="ec-quote-item-col" /><col /><col class="ec-quote-price-col" /><col class="ec-quote-qty-col" /><col class="ec-quote-unit-col" /><col class="ec-quote-amount-col" /></colgroup>
                <thead>
                  <tr>
                    <th>Item</th>
                    <th>Description</th>
                    <th>Net Price (HKD)</th>
                    <th>Qty</th>
                    <th>Unit</th>
                    <th>Amount (HKD)</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(item, index) in items(version.itemsJson)" :key="index">
                    <td>{{ index + 1 }}</td>
                    <td>
                      <strong>{{ item.itemName || item.model || "—" }}</strong>
                      <div v-if="item.model && item.itemName && item.model !== item.itemName">Model: {{ item.model }}</div>
                      <div v-if="item.skuCode">SKU: {{ item.skuCode }}</div>
                      <div v-if="item.location">Location: {{ item.location }}</div>
                      <div v-if="item.lineNote">{{ item.lineNote }}</div>
                      <div v-if="item.discount">Discount: HK$ {{ money(item.discount) }}</div>
                    </td>
                    <td>{{ item.unitPrice ? money(netUnitPrice(item)) : "Included" }}</td>
                    <td>{{ item.qty }}</td>
                    <td>{{ item.unit || "—" }}</td>
                    <td>{{ amount(item) ? money(amount(item)) : "Included" }}</td>
                  </tr>
                  <tr v-if="!items(version.itemsJson).length"><td colspan="6">No quotation items recorded.</td></tr>
                </tbody>
              </table>
              <p v-if="Number(version.discount) > 0" class="ec-print-total">Discount: HK$ {{ money(version.discount) }}</p>
              <p class="ec-print-total">Total: <span class="ec-print-double-underline">HK$ {{ money(version.totalAmount) }}</span></p>
            </div>
            <section class="ec-quote-terms">
              <h3 class="ec-print-section-title">Terms &amp; Conditions</h3>
              <dl>
                <dt>Payment</dt><dd>{{ quote.paymentTerms || "—" }}</dd>
                <dt>Validity</dt><dd>{{ quote.validUntil || "—" }}</dd>
                <dt>Delivery time</dt><dd>{{ quote.leadTime || "—" }}</dd>
                <dt>Warranty</dt><dd>{{ quote.warrantyPeriod || "—" }}</dd>
              </dl>
              <p v-if="version.remark || quote.remark" class="ec-quote-remark">{{ version.remark || quote.remark }}</p>
            </section>
            <div class="ec-print-signature-grid ec-quote-signatures">
              <section class="ec-print-signature">
                <strong>The undersigned confirms and places order for the aforesaid.</strong>
                <div class="ec-quote-sign-line"></div>
                <p>Authorized Signature &amp; Company Chop</p>
                <p>Name: ____________________</p>
                <p>Title: _____________________</p>
              </section>
              <section class="ec-print-signature ec-quote-company-sign">
                <strong>For and on behalf of EC InfoTech Limited.</strong>
                <p>Prepared by: {{ quote.ownerName || "—" }}</p>
                <p>Checked by: ____________________</p>
                <div class="ec-print-stamp-slot">Company seal</div>
                <p>Name: ____________________ &nbsp; Date: ____________</p>
              </section>
            </div>
            <div class="ec-print-badge-strip">Company certifications and authorised partner badges</div>
          </article>
        </div></template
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
.ec-quote-print {
  font-size: 8pt;
}
.ec-quote-comparison article {
  margin: 12px 0;
  padding: 12px;
  border: 1px solid var(--ec-border);
  border-radius: var(--ec-radius);
}
.ec-quote-comparison h3,
.ec-quote-comparison p {
  margin-bottom: 8px;
}
.ec-quote-comparison table {
  width: 100%;
  border-collapse: collapse;
}
.ec-quote-comparison th,
.ec-quote-comparison td {
  padding: 6px;
  border: 1px solid #aab4ba;
  text-align: left;
}
.ec-quote-parties {
  gap: 5mm;
}
.ec-quote-parties table {
  font-size: 7.7pt;
}
.ec-quote-parties th {
  width: 17mm;
  white-space: nowrap;
}
.ec-quote-parties td {
  padding-left: 1.5mm;
}
.ec-quote-title {
  margin: 4mm 0 !important;
  text-align: center;
  font-size: 15pt;
}
.ec-quote-items {
  font-size: 7.5pt;
}
.ec-quote-items th {
  text-align: center;
}
.ec-quote-items td:nth-child(n + 3) {
  text-align: right;
  white-space: nowrap;
}
.ec-quote-item-col {
  width: 8%;
}
.ec-quote-price-col {
  width: 15%;
}
.ec-quote-qty-col,
.ec-quote-unit-col {
  width: 9%;
}
.ec-quote-amount-col {
  width: 16%;
}
.ec-quote-terms dl {
  display: grid;
  grid-template-columns: 28mm 1fr;
  margin: 0;
}
.ec-quote-terms dt,
.ec-quote-terms dd {
  padding: 0.8mm 1mm;
  border-bottom: 0.2mm solid #aaa;
}
.ec-quote-terms dt {
  font-weight: 700;
}
.ec-quote-remark {
  margin-top: 2mm !important;
  white-space: pre-line;
}
.ec-quote-signatures {
  gap: 5mm;
  margin-top: 4mm;
}
.ec-quote-signatures .ec-print-signature {
  min-height: 32mm;
  padding-top: 1mm;
}
.ec-quote-signatures .ec-print-signature strong {
  min-height: 7mm;
  margin-bottom: 1mm;
  font-size: 8pt;
}
.ec-quote-signatures p {
  margin-top: 1mm;
}
.ec-quote-sign-line {
  width: 82%;
  height: 10mm;
  border-bottom: 0.3mm solid #444;
}
.ec-quote-company-sign .ec-print-stamp-slot {
  width: 21mm;
  height: 18mm;
  margin: 1mm 0 0 auto;
}
</style>
