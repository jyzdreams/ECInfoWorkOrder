<script setup lang="ts">
import { listCustomers } from "../api";
import { api } from "../../../shared/api";
import { ElAutocomplete } from "element-plus";
import { Search } from "@element-plus/icons-vue";
import { computed, nextTick, onMounted, ref } from "vue";
import {
  ElForm,
  ElFormItem,
  ElInput,
  ElSelect,
  ElOption,
  ElCollapse,
  ElCollapseItem,
  ElButton,
  ElDialog,
  ElSwitch,
  ElAlert,
  ElMessage,
} from "element-plus";
import type { Contract } from "../../../shared/api";
import type { Customer } from "../types";
import { saveCustomer } from "../api";
import { t } from "../language";
import CustomerPickerModal from "./CustomerPickerModal.vue";

type EditorContractDraft = {
  contract_no: string;
  contact_id?: number;
  use_default_contact: boolean;
  new_contact?: {
    name: string;
    phone?: string;
    whatsapp?: string;
    email?: string;
    position?: string;
    notes?: string;
  };
};

const props = defineProps<{
  source?: Customer;
  inline?: boolean;
  create?: (data: Customer) => Promise<number>;
  contractMode?: boolean;
  contracts?: Contract[];
  createContract?: (
    customer: Customer,
    contract: EditorContractDraft,
  ) => Promise<number>;
  areas: string[];
  finance: string[];
}>();
const emit = defineEmits<{ close: []; saved: [number] }>();
const expanded = ref((props.source?.addresses_json?.length || 0) > 1),
  expandedPanels = ref<string[]>([]),
  visible = ref(true),
  busy = ref(false),
  customerPickerVisible = ref(false),
  hiddenValidationShown = ref(false);
const makeCustomer = (source?: Customer): Customer => ({
  id: 0,
  name: "",
  contact: "",
  phone: "",
  address: "",
  grade: "普通",
  enabled: true,
  customer_type: "PRIVATE",
  ...JSON.parse(JSON.stringify(source || {})),
});
const c = ref<Customer>(makeCustomer(props.source));
const customerLocked = computed(() => !!props.contractMode && c.value.id > 0);
const financeOptions = computed(() => {
  const current = c.value.accounting_contact?.trim();
  return Array.from(
    new Set([...props.finance.filter(Boolean), ...(current ? [current] : [])]),
  );
});
const custom = ref(!!c.value.region && !props.areas.includes(c.value.region));
const region = ref(custom.value ? "other" : c.value.region || "");
const area = computed(() =>
  region.value === "other" ? c.value.region : region.value,
);
const standard = computed(() => /^[1-9][區区]$/.test(area.value || ""));
const areaPrefixByRegion: Record<string, string> = {
  "1區": "1",
  "1区": "1",
  "2區": "2",
  "2区": "2",
  "3區": "3",
  "3区": "3",
  "4區": "4",
  "4区": "4",
  "5區": "5",
  "5区": "5",
  "6區": "6",
  "6区": "6",
  "7區": "7",
  "7区": "7",
  "7A區": "7A",
  "7A区": "7A",
  "8區": "8",
  "8区": "8",
  "9區": "9",
  "9区": "9",
  MTR: "MTR",
  EMSD: "EMSD",
  ASD: "ASD",
  軟件組: "SW",
  "EV Charge": "EV",
  "Maintenance-HTCL": "HTCL",
  "Project 1(生)": "P1S",
  "Project 1 MTR": "P1M",
  "Project 1(Sam)": "P1SM",
  "Project 1(Johnny)": "P1J",
  "Project 1(Roy)": "P1R",
  "Project 1(Eric)": "P1E",
  "Project 2(Joe)": "P2J",
  "Project 1-1541": "P11541",
  "Project 1-1962EM20T": "P11962",
  "Project 1-1105": "P11105",
  "Project 1-2489": "P12489",
  "Project 1-2458": "P12458",
  "Project/Maintenance": "PM",
};
if (!c.value.contract_area_code && area.value && !standard.value)
  c.value.contract_area_code = areaPrefixByRegion[area.value] || "";
const areaCode = computed(() =>
  standard.value
    ? area.value![0]
    : (c.value.contract_area_code || "").replace(/\s/g, "").toUpperCase(),
);
function syncSelectedAreaCode() {
  if (region.value === "other") {
    c.value.region = "";
    c.value.contract_area_code = "";
    return;
  }
  const selected = region.value;
  c.value.contract_area_code = /^[1-9][區区]$/.test(selected)
    ? ""
    : areaPrefixByRegion[selected] || "";
}
function syncCustomAreaCode() {
  const selected = c.value.region?.trim() || "";
  c.value.contract_area_code = /^[1-9][區区]$/.test(selected)
    ? ""
    : areaPrefixByRegion[selected] || "";
}
const year = new Intl.DateTimeFormat("en", {
  timeZone: "Asia/Hong_Kong",
  year: "2-digit",
}).format(new Date());
const nextContractNo = computed(() => {
  if (!areaCode.value || !c.value.business_category) return "—";
  const prefix = (
    areaCode.value +
    (c.value.business_category === "M" ? "M" : "P") +
    year
  ).toUpperCase();
  const last = (props.contracts || []).reduce((max, contract) => {
    const no = contract.contract_no.trim().toUpperCase();
    if (c.value.id > 0 && !no.startsWith(prefix)) return max;
    const sequence = no.slice(-5);
    if (no.slice(-7, -5) !== year) return max;
    return /^\d{5}$/.test(sequence)
      ? Math.max(max, Number(sequence))
      : max;
  }, 0);
  return `${prefix}${String(last + 1).padStart(5, "0")}`;
});
const preview = computed(() =>
  props.contractMode
    ? nextContractNo.value
    : c.value.id
      ? c.value.primary_contract_no || "—"
      : areaCode.value && c.value.business_category
        ? areaCode.value +
          (c.value.business_category === "M" ? "M" : "P") +
          year +
          "xxxxx"
        : "—",
);
const codes = [
  "+852",
  "+86",
  "+853",
  "+886",
  "+65",
  "+60",
  "+44",
  "+1",
  "+81",
  "+82",
  "+66",
  "+61",
];
const parsePhones = () =>
  (["phone", "whatsapp"] as const).map((key) => {
    const raw = c.value[key] || "";
    const code = codes.find((x) => raw.startsWith(x));
    return {
      key,
      code: code || "+852",
      number: code ? raw.slice(code.length).trim() : raw,
      raw,
    };
  });
const phones = ref(parsePhones());
const contacts = ref((c.value.contacts_json || []).filter((x) => !x.primary));
const contractContactId = ref(-1);
const contractNewContact = ref(false);
const contractNewContactDraft = ref<NonNullable<EditorContractDraft["new_contact"]>>({
  name: "",
});
const pickerContacts = computed(() =>
  (c.value.contacts_json || []).filter(
    (contact) => contact.id && !contact.primary && !contact.default_contact,
  ),
);
const selectedContractContact = computed(() =>
  pickerContacts.value.find((contact) => contact.id === contractContactId.value),
);
const selectedContractContactChanged = computed(() => {
  const selected = selectedContractContact.value;
  if (!selected) return false;
  return (["name", "phone", "whatsapp", "email", "position", "notes"] as const).some(
    (key) => (contractNewContactDraft.value[key] || "") !== (selected[key] || ""),
  );
});
const emptyAddress = () => ({
  defaultTl: "",
  region: "",
  address: "",
  addressEn: "",
  noPhoto: false,
  reason: "",
});
const addresses = ref(
  c.value.addresses_json?.length
    ? c.value.addresses_json
    : [{ ...emptyAddress(), address: c.value.address || "" }],
);
const government = computed(() => c.value.customer_type === "GOVERNMENT");
const clients = ref<Customer[]>([]),
  leaders = ref<string[]>([]);
onMounted(async () => {
  clients.value = await listCustomers().catch(() => []);
  leaders.value = await api<string[]>("customers/supervisors").catch(() => []);
});
function suggest(
  query: string,
  cb: (a: { value: string; customer: Customer }[]) => void,
) {
  cb(
    query.trim()
      ? clients.value
          .filter((x) => x.name.includes(query.trim()))
          .slice(0, 15)
          .map((x) => ({ value: x.name, customer: x }))
      : [],
  );
}
function fillCustomer(x: Record<string, any>) {
  const copy: Customer = JSON.parse(JSON.stringify(x.customer));
  c.value = { ...copy, id: 0, enabled: true, primary_contract_no: undefined };
  region.value = props.areas.includes(copy.region || "")
    ? copy.region!
    : "other";
  phones.value = parsePhones();
  contacts.value =
    copy.contacts_json?.filter((c) => !c.primary).map((c) => {
      const item = { ...c };
      delete item.id;
      return item;
    }) || [];
  addresses.value = copy.addresses_json?.length
    ? copy.addresses_json
    : [{ ...emptyAddress(), address: copy.address }];
  expanded.value = addresses.value.length > 1;
}
function chooseLinkedCustomer(customer: Customer) {
  const copy = JSON.parse(JSON.stringify(customer)) as Customer;
  c.value = copy;
  region.value = props.areas.includes(copy.region || "")
    ? copy.region!
    : "other";
  phones.value = parsePhones();
  contacts.value = (copy.contacts_json || []).filter(
    (contact) => !contact.primary,
  );
  addresses.value = copy.addresses_json?.length
    ? JSON.parse(JSON.stringify(copy.addresses_json))
    : [{ ...emptyAddress(), address: copy.address || "" }];
  expanded.value = addresses.value.length > 1;
  contractContactId.value = -1;
  contractNewContact.value = false;
  contractNewContactDraft.value = { name: "" };
}
function clearLinkedCustomer() {
  c.value = makeCustomer();
  region.value = "";
  phones.value = parsePhones();
  contacts.value = [];
  addresses.value = [{ ...emptyAddress() }];
  expanded.value = false;
  contractContactId.value = -1;
  contractNewContact.value = false;
  contractNewContactDraft.value = { name: "" };
}
function fillSelectedContractContact(id: number) {
  const contact = pickerContacts.value.find((item) => item.id === id);
  contractNewContactDraft.value = contact
    ? {
        name: contact.name || "",
        phone: contact.phone || "",
        whatsapp: contact.whatsapp || "",
        email: contact.email || "",
        position: contact.position || "",
        notes: contact.notes || "",
      }
    : { name: "" };
}
const locations: Record<string, string[][]> = {
  HK: [
    ["中環德輔道中88號", "88 Des Voeux Road Central"],
    ["銅鑼灣軒尼詩道500號", "500 Hennessy Road, Causeway Bay"],
    [
      "中環金融街8號國際金融中心二期",
      "Two International Finance Centre, 8 Finance Street, Central",
    ],
    [
      "中環皇后大道中99號中環中心",
      "The Center, 99 Queen’s Road Central, Central",
    ],
    ["灣仔港灣道18號中環廣場", "Central Plaza, 18 Harbour Road, Wan Chai"],
    ["金鐘金鐘道88號太古廣場", "Pacific Place, 88 Queensway, Admiralty"],
  ],
  KLN: [
    ["尖沙咀彌敦道123號", "123 Nathan Road, Tsim Sha Tsui"],
    ["九龍灣宏照道38號", "38 Wang Chiu Road, Kowloon Bay"],
    ["尖沙咀廣東道3號海港城", "Harbour City, 3 Canton Road, Tsim Sha Tsui"],
    ["旺角亞皆老街8號朗豪坊", "Langham Place, 8 Argyle Street, Mong Kok"],
    [
      "西九龍柯士甸道西1號環球貿易廣場",
      "International Commerce Centre, 1 Austin Road West, West Kowloon",
    ],
  ],
  NT: [
    ["荃灣大河道88號", "88 Tai Ho Road, Tsuen Wan"],
    [
      "沙田正街18號新城市廣場",
      "New Town Plaza, 18 Sha Tin Centre Street, Sha Tin",
    ],
    ["荃灣楊屋道1號荃新天地", "Citywalk, 1 Yeung Uk Road, Tsuen Wan"],
    ["葵芳興芳路223號新都會廣場", "Metroplaza, 223 Hing Fong Road, Kwai Fong"],
  ],
};
function suggestAddress(region: string) {
  return (q: string, cb: (a: object[]) => void) => {
    const choices = new Map(
      (locations[region] || []).map(([zh, en]) => [zh, en]),
    );
    for (const client of clients.value)
      for (const a of client.addresses_json || [])
        if (
          a.region === region &&
          a.address &&
          a.addressEn &&
          !choices.has(a.address)
        )
          choices.set(a.address, a.addressEn);
    cb(
      [...choices]
        .filter(([cn]) => cn.includes(q.trim()))
        .slice(0, 20)
        .map(([value, en]) => ({ value, en })),
    );
  };
}
async function submit() {
  if (busy.value) return;
  const missingContactName = contacts.value.some((x) => !x.name?.trim());
  const missingExtraAddress = addresses.value.some(
    (x, i) => i > 0 && !x.address?.trim(),
  );
  const missingAddressReason = addresses.value.some(
    (x) => x.noPhoto && !x.reason?.trim(),
  );
  const missingExtraAddressReason = addresses.value.some(
    (x, i) => i > 0 && x.noPhoto && !x.reason?.trim(),
  );
  if (missingContactName || missingExtraAddress || missingAddressReason) {
    hiddenValidationShown.value = true;
    if (missingContactName && !expandedPanels.value.includes("contacts"))
      expandedPanels.value = [...expandedPanels.value, "contacts"];
    if (missingExtraAddress || missingExtraAddressReason) expanded.value = true;
    await nextTick();
    const invalidInput = missingContactName
      ? document.querySelector<HTMLInputElement>(
          '#client-editor [data-required-contact-name] input, #client-editor input[data-required-contact-name]',
        )
      : missingExtraAddress
        ? document.querySelector<HTMLInputElement>(
            '#client-editor [data-required-address] input, #client-editor input[data-required-address]',
          )
        : document.querySelector<HTMLInputElement>(
            '#client-editor [data-required-address-reason] input, #client-editor input[data-required-address-reason]',
          );
    invalidInput?.focus();
  }
  if (
    !area.value?.trim() ||
    (props.finance.length && !c.value.accounting_contact) ||
    !c.value.business_category ||
    !c.value.grade ||
    !c.value.customer_type ||
    (government.value && !c.value.gov_prefix) ||
    (!c.value.id && !/^[A-Z0-9-]+$/.test(areaCode.value)) ||
    !c.value.name?.trim() ||
    !c.value.contact?.trim() ||
    !phones.value[0].number.trim() ||
    !c.value.building_address?.trim() ||
    missingExtraAddress ||
    missingAddressReason ||
    missingContactName ||
    (props.contractMode &&
      c.value.id > 0 &&
      (contractNewContact.value || selectedContractContactChanged.value) &&
      !contractNewContactDraft.value.name.trim())
  ) {
    ElMessage.warning(
      t("请检查必填项", "請檢查必填項", "Check required fields"),
    );
    return;
  }
  busy.value = true;
  try {
    const data = {
      ...c.value,
      region: area.value,
      contract_area_code: areaCode.value,
      contacts_json: [
        ...(c.value.contacts_json || [])
          .filter((x) => x.primary)
          .map((x) => ({ ...x, id: c.value.id ? x.id : undefined })),
        ...contacts.value,
      ],
      addresses_json: addresses.value.map((x, i) => ({
        ...x,
        region: x.region || undefined,
        address: x.address?.trim() || (i ? "" : c.value.building_address!),
        reason: x.noPhoto ? x.reason : "",
      })),
      address: addresses.value[0].address?.trim() || c.value.building_address!,
    };
    for (const p of phones.value)
      data[p.key] =
        p.raw === p.number && p.code === "+852" && c.value.id
          ? p.raw
          : p.number.trim()
            ? p.code + " " + p.number.trim()
            : "";
    for (const x of data.contacts_json)
      if (x.primary) {
        x.name = data.contact;
        x.phone = data.phone;
        x.whatsapp = data.whatsapp;
        x.email = data.email;
      }

    if (!government.value)
      Object.assign(data, {
        gov_prefix: "",
        gov_contract_no: "",
        j_number: "",
      });
    let id: number;
    if (props.contractMode) {
      if (!props.createContract)
        throw new Error("Contract creation is unavailable");
      id = await props.createContract(data as Customer, {
        contract_no: preview.value,
        contact_id:
          c.value.id > 0 &&
          !contractNewContact.value &&
          !selectedContractContactChanged.value &&
          contractContactId.value > 0
            ? contractContactId.value
            : undefined,
        use_default_contact:
          c.value.id <= 0 ||
          (!contractNewContact.value &&
            !selectedContractContactChanged.value &&
            contractContactId.value <= 0),
        new_contact:
          c.value.id > 0 &&
          (contractNewContact.value || selectedContractContactChanged.value)
            ? { ...contractNewContactDraft.value }
            : undefined,
      });
    } else {
      id = await (props.create || saveCustomer)(data as Customer);
    }
    emit("saved", id);
  } catch {
    ElMessage.error(t("操作失败，请核对资料", "操作失敗，請核對資料"));
  } finally {
    busy.value = false;
  }
}
</script>
<template>
  <el-dialog
    v-model="visible"
    class="customer-editor-dialog"
    :class="{ 'ec-dialog-lg': contractMode }"
    :title="inline ? '' : contractMode ? t('新增合约', '新增合約', 'Add contract') : c.id ? t('编辑客户', '編輯客戶', 'Edit client') : t('新增客户', '新增客戶', 'New client')"
    :width="contractMode ? 'min(1140px, 95vw)' : '860px'"
    :top="inline ? '0' : '5vh'"
    :modal="!inline"
    :teleported="!inline"
    :modal-class="inline ? 'customer-editor-inline-overlay' : undefined"
    :show-close="!inline"
    :close-on-click-modal="false"
    @closed="emit('close')"
  >
    <el-form label-position="top" id="client-editor" novalidate @submit.prevent="submit">
      <section>
        <h3>{{ t("客户信息", "客戶資訊") }}</h3>
        <el-form-item required class="customer-name-item"
          ><template #label
            ><div class="customer-name-label">
              <span>{{ t("客户名称（中文）", "客戶名稱（中文）", "Chinese name") }}</span>
              <span v-if="customerLocked" class="linked-badge">{{ t("已关联", "已關聯", "Linked") }}</span>
              <el-button
                v-if="contractMode"
                link
                type="primary"
                :disabled="busy"
                :icon="Search"
                @click="customerPickerVisible = true"
              >{{ t("选择已有客户", "選擇現有客戶", "Choose existing customer") }}</el-button>
              <el-button
                v-if="customerLocked"
                link
                type="danger"
                :disabled="busy"
                @click="clearLinkedCustomer"
              >{{ t("清除改建新客户", "清除並建立新客戶", "Clear and create new customer") }}</el-button>
            </div></template
          ><el-autocomplete
            v-if="!c.id && !contractMode"
            required
            maxlength="160"
            v-model="c.name"
            :fetch-suggestions="suggest"
            @select="fillCustomer"
            ><template #default="{ item }"
              >{{ item.value }} ·
              {{
                item.customer.primary_contract_no || item.customer.phone
              }}</template
            ></el-autocomplete
          ><el-input
            v-else
            required
            maxlength="160"
            v-model.trim="c.name"
            :disabled="customerLocked"
        /></el-form-item>
        <fieldset :disabled="customerLocked" class="customer-fields">
        <el-form-item
          ><template #label>{{
            t("客户名称（英文）", "客戶名稱（英文）", "English name")
          }}</template
          ><el-input maxlength="200" v-model="c.name_en"
        /></el-form-item>
        <el-form-item required
          ><template #label>{{ t("区域", "區域") }}</template
          ><el-select
            required
            v-model="region"
            @change="syncSelectedAreaCode"
          >
            <el-option
              v-for="a in areas"
              :value="a"
              :label="
                /^[1-9][區区]$/.test(a) ? t(a[0] + '区', a, 'Area ' + a[0]) : a
              "
            />
            <el-option
              value="other"
              :label="t('其他／自定义', '其他／自定義', 'Custom')"
            /> </el-select
        ></el-form-item>
        <el-form-item required
          ><template #label>{{ t("类别", "類別", "Category") }}</template
          ><el-select required v-model="c.business_category">
            <el-option
              v-for="k in ['M', 'P', 'M+P']"
              :value="k"
              :label="k"
            /> </el-select
        ></el-form-item>
        <el-form-item v-if="region === 'other'" required
          ><template #label
            >{{ t("自定义区域", "自定義區域", "Custom region") }}</template
          ><el-input
            required
            maxlength="32"
            v-model.trim="c.region"
            @input="syncCustomAreaCode"
        /></el-form-item>
        <el-form-item required
          v-if="region && !standard"
          ><template #label
            >{{
              t(
                "编号前缀字母",
                "編號前綴字母",
                "Contract number prefix",
              )
            }}</template
          ><el-input
            required
            maxlength="32"
            pattern="[A-Za-z0-9\s\-]+"
            v-model="c.contract_area_code"
            :placeholder="t('例如 P2J、MTR、EMSD、SW', '例如 P2J、MTR、EMSD、SW', 'e.g. P2J, MTR, EMSD, SW')"
        /></el-form-item>
        <el-form-item
          ><template #label>{{
            t("EC 合约编号", "EC 合約編號", "EC Contract No")
          }}</template
          ><el-input readonly :model-value="preview" /><small v-if="!c.id">{{
            t(
              "提交时生成五位序号",
              "提交時生成五位序號",
              "Five digits assigned on submission",
            )
          }}</small></el-form-item
        >
        <el-form-item
          ><template #label>{{
            t(
              "Peachtree 客户编号",
              "Peachtree 客戶編號",
              "Peachtree Customer ID",
            )
          }}</template
          ><el-input maxlength="64" v-model="c.peachtree_id"
        /></el-form-item>
        <el-form-item required
          ><template #label>{{ t("客户等级", "客戶等級", "Grade") }}</template
          ><el-select required v-model="c.grade">
            <el-option
              v-for="k in [
                '普通',
                'VIP',
                '重要',
                ...['A', 'B', 'C'].filter((x) => x === source?.grade),
              ]"
              :value="k"
              :label="k === '重要' ? t('重要', '重要', 'Priority') : t(k)"
            /> </el-select
        ></el-form-item>
        <el-form-item required
          ><template #label>{{ t("客户类型", "客戶類型") }}</template
          ><el-select required v-model="c.customer_type">
            <el-option value="PRIVATE" :label="t('私人')" />
            <el-option value="GOVERNMENT" :label="t('政府')" /> </el-select
        ></el-form-item>
        <template v-if="government"
          ><el-form-item required
            ><template #label
              >{{
                t("政府工单前缀", "政府工單前綴", "Government prefix")
              }}</template
            ><el-select required v-model="c.gov_prefix">
              <el-option
                v-for="p in ['ECA', 'ECB', 'ECP', 'ECS']"
                :value="p"
                :label="p"
              /> </el-select></el-form-item
          ><el-form-item
            ><template #label>{{
              t("政府合约编号", "政府合約編號", "Government contract")
            }}</template
            ><el-input
              maxlength="80"
              v-model="c.gov_contract_no" /></el-form-item
          ><el-form-item
            ><template #label>J Number</template
            ><el-input maxlength="80" v-model="c.j_number" /></el-form-item
        ></template>
        <el-form-item v-if="c.id && !contractMode"
          ><template #label>{{ t("启用", "啟用") }}</template
          ><el-switch v-model="c.enabled"
        /></el-form-item>
        </fieldset>
      </section>
      <section>
        <h3>{{ t("联系人信息", "聯絡人資訊", "Contacts") }}</h3>
        <el-form-item
          v-if="contractMode && c.id"
          class="wide contract-contact-picker"
          :label="t('本次合约联系人', '本次合約聯絡人', 'Contract contact')"
        >
          <el-select
            v-if="!contractNewContact"
            v-model="contractContactId"
            filterable
            @change="fillSelectedContractContact"
          >
            <el-option
              :value="-1"
              :label="t('使用默认联系人', '使用預設聯絡人', 'Use default contact') + (c.contact ? ' · ' + c.contact : '')"
            />
            <el-option
              v-for="contact in pickerContacts"
              :key="contact.id"
              :value="contact.id || -2"
              :label="[contact.name, contact.phone].filter(Boolean).join(' · ')"
            />
          </el-select>
          <div v-if="contractNewContact || selectedContractContact" class="contract-new-contact">
            <el-input v-model.trim="contractNewContactDraft.name" required maxlength="100" :placeholder="t('姓名')" />
            <el-input v-model="contractNewContactDraft.phone" maxlength="40" :placeholder="t('电话', '電話')" />
            <el-input v-model="contractNewContactDraft.whatsapp" maxlength="40" placeholder="WhatsApp" />
            <el-input v-model="contractNewContactDraft.email" type="email" maxlength="160" placeholder="Email" />
            <el-input v-model="contractNewContactDraft.position" maxlength="100" :placeholder="t('职位', '職位')" />
            <el-input v-model="contractNewContactDraft.notes" maxlength="500" :placeholder="t('备注', '備註')" />
          </div>
          <el-button link type="primary" @click="contractNewContact = !contractNewContact">
            {{ contractNewContact ? t("选择历史联系人", "選擇歷史聯絡人", "Choose saved contact") : "+ " + t("手填新联系人", "手填新聯絡人", "Enter a new contact") }}
          </el-button>
        </el-form-item>
        <fieldset class="customer-fields">
        <el-form-item required
          ><template #label
            >{{ t("主联系人", "主聯絡人", "Main contact") }}</template
          ><el-input required maxlength="100" v-model.trim="c.contact"
        /></el-form-item>
        <el-form-item v-for="p in phones" :key="p.key" :required="p.key === 'phone'"
          ><template #label>{{
            p.key === "phone"
              ? t("联系电话", "聯絡電話", "Phone")
              : "WhatsApp"
          }}</template
          ><span class="inline"
            ><el-select v-model="p.code">
              <el-option
                v-for="code in codes"
                :value="code"
                :label="code" /></el-select
            ><el-input
              type="tel"
              maxlength="34"
              :required="p.key === 'phone'"
              v-model="p.number" /></span
        ></el-form-item>
        <el-form-item
          ><template #label>{{ t("电邮", "電郵", "Email") }}</template
          ><el-input type="email" maxlength="160" v-model="c.email"
        /></el-form-item>
        <el-form-item :required="finance.length > 0"
          ><template #label
            >{{ t("会计部联系人", "會計部聯絡人", "Accounting contact") }}</template
          ><el-select
            filterable
            :allow-create="!finance.length"
            default-first-option
            clearable
            v-model="c.accounting_contact"
            ><el-option
              v-for="n in financeOptions"
              :key="n"
              :label="n"
              :value="n" /></el-select
        ></el-form-item>
        <el-collapse v-model="expandedPanels" class="wide"
          ><el-collapse-item name="contacts">
            <template #title>
              {{ t("更多联系人", "更多聯絡人", "More contacts") }} ({{
                contacts.length
              }})
            </template>
            <el-alert
              v-if="hiddenValidationShown && contacts.some((x) => !x.name?.trim())"
              type="error"
              :closable="false"
              show-icon
              :title="t('请填写每位联系人的姓名', '請填寫每位聯絡人的姓名', 'Enter a name for each contact')"
            />
            <div class="contact" v-for="(x, i) in contacts">
              <el-input
                required
                v-model="x.name"
                :data-required-contact-name="!x.name?.trim() ? 'true' : undefined"
                :placeholder="t('姓名')"
              /><el-input
                v-model="x.position"
                :placeholder="t('职位', '職位')"
              /><el-input
                v-model="x.phone"
                :placeholder="t('电话', '電話')"
              /><el-input
                v-model="x.whatsapp"
                placeholder="WhatsApp"
                maxlength="40"
              /><el-input
                v-model="x.email"
                placeholder="Email"
                type="email"
                maxlength="160"
              /><el-button @click="contacts.splice(i, 1)">{{
                t("删除", "刪除")
              }}</el-button>
            </div>
            <el-button
              @click="
                contacts.push({
                  name: '',
                  phone: '',
                  position: '',
                  primary: false,
                })
              "
              >+ {{ t("联系人", "聯絡人") }}</el-button
            >
          </el-collapse-item></el-collapse
        >
        </fieldset>
      </section>
      <section>
        <h3>{{ t("地址与其他", "地址與其他", "Addresses & restrictions") }}</h3>
        <fieldset class="customer-fields">
        <el-form-item class="wide" required
          ><template #label
            >{{ t("楼宇地址", "樓宇地址", "Building address") }}</template
          ><el-input required maxlength="300" v-model.trim="c.building_address"
        /></el-form-item>
        <el-alert
          v-if="hiddenValidationShown && (addresses.some((x, i) => i > 0 && !x.address?.trim()) || addresses.some((x) => x.noPhoto && !x.reason?.trim()))"
          class="wide"
          type="error"
          :closable="false"
          show-icon
          :title="t('请补全必填地址或不可拍照原因', '請補全必填地址或不可拍照原因', 'Complete the required address or photography restriction reason')"
        />
        <template v-for="(a, i) in addresses" :key="i"
          ><template v-if="!i || expanded">
            <el-form-item :required="i > 0"
              ><template #label>{{ t("中文地址") }}</template
              ><span class="inline"
                ><el-select v-model="a.region">
                  <el-option value="" label="—" />
                  <el-option value="HK" :label="t('港岛', '港島')" />
                  <el-option value="KLN" :label="t('九龙', '九龍')" />
                  <el-option value="NT" :label="t('新界')" /></el-select
                ><el-autocomplete
                  :fetch-suggestions="suggestAddress(a.region)"
                  @select="(x) => (a.addressEn = x.en)"
                  maxlength="500"
                  :required="i > 0"
                  :data-required-address="i > 0 && !a.address?.trim() ? 'true' : undefined"
                  v-model="a.address" /></span
            ></el-form-item>
            <el-form-item
              ><template #label>{{ t("英文地址") }}</template
              ><el-input maxlength="500" v-model="a.addressEn" /></el-form-item
            ><el-form-item
              :label="t('默认主管', '預設主管', 'Default supervisor')"
              ><el-select clearable filterable v-model="a.defaultTl"
                ><el-option v-for="n in leaders" :value="n" /></el-select
            ></el-form-item>
            <el-form-item
              ><template #label>{{
                t("是否不可拍照", "是否不可拍照", "Photography prohibited")
              }}</template
              ><el-select v-model="a.noPhoto">
                <el-option :value="false" :label="t('否', '否', 'No')" />
                <el-option
                  :value="true"
                  :label="t('是', '是', 'Yes')"
                /> </el-select
            ></el-form-item>
            <el-form-item v-if="a.noPhoto" required
              ><template #label>{{ t("不可拍照原因") }}</template
              ><el-input required maxlength="500" v-model.trim="a.reason" :data-required-address-reason="!a.reason?.trim() ? 'true' : undefined"
            /></el-form-item>
            <div v-if="i" class="wide">
              <el-button @click="addresses.splice(i, 1)">{{
                t("删除", "刪除")
              }}</el-button>
            </div>
          </template></template
        >
        <div v-if="!customerLocked || addresses.length > 1" class="wide">
          <el-button link type="primary" @click="expanded = !expanded"
            >{{ expanded ? "▾" : "▸" }}
            {{ t("更多地址", "更多地址", "More addresses") }} ({{
              addresses.length - 1
            }})</el-button
          ><el-button v-if="expanded" @click="addresses.push(emptyAddress())"
            >+ {{ t("地址") }}</el-button
          >
        </div>
        </fieldset>
      </section>
    </el-form>
    <template #footer
      ><el-button v-if="inline" @click="visible = false">{{ t("取消", "取消", "Cancel") }}</el-button><el-button
        type="primary"
        form="client-editor"
        native-type="submit"
        :loading="busy"
        >{{ contractMode ? t("建立合约", "建立合約", "Create contract") : c.id ? t("保存", "儲存") : t("提交", "提交", "Submit") }}</el-button
      ></template
    >
  </el-dialog>
  <CustomerPickerModal
    v-if="contractMode"
    v-model="customerPickerVisible"
    :customers="clients"
    :areas="areas"
    @select="chooseLinkedCustomer"
  />
</template>
<style scoped>
form {
  background: var(--ec-canvas);
  padding: 14px;
  display: grid;
  gap: 14px;
}
section {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px 22px;
}
h3,
.wide {
  grid-column: 1/-1;
}
h3 {
  margin: 0;
  border-left: 3px solid var(--ec-brand-text);
  padding-left: 10px;
  color: var(--ec-ink);
}
.el-form-item {
  margin-bottom: 0;
  min-width: 0;
}
.customer-fields {
  display: contents;
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}
.customer-name-label {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 8px;
}
.customer-name-item :deep(.el-form-item__label) {
  white-space: nowrap;
}
.customer-name-label > span:first-child {
  flex: none;
  white-space: nowrap;
}
.linked-badge {
  border-radius: 999px;
  padding: 1px 8px;
  color: var(--ec-success, #16865b);
  background: color-mix(in srgb, var(--ec-success, #16865b) 10%, white);
  font-size: 11px;
  line-height: 20px;
}
.contract-contact-picker {
  display: grid;
  grid-template-columns: minmax(220px, 1fr) auto;
  align-items: end;
  gap: 8px;
}
.contract-contact-picker :deep(.el-form-item__label) {
  grid-column: 1 / -1;
  margin-bottom: -4px;
}
.contract-contact-picker :deep(.el-form-item__content) {
  display: contents;
}
.contract-new-contact {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}
:global(.customer-editor-dialog.ec-dialog-lg.el-dialog) {
  display: flex;
  flex-direction: column;
  height: min(820px, 90vh);
}
:global(.customer-editor-dialog.ec-dialog-lg .el-dialog__body) {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
}
:global(.customer-editor-inline-overlay) {
  position: static !important;
  inset: auto !important;
  display: block !important;
  overflow: visible !important;
  background: transparent !important;
}
:global(.customer-editor-inline-overlay .el-overlay-dialog) {
  position: static !important;
  display: block !important;
  overflow: visible !important;
}
:global(.customer-editor-inline-overlay .el-dialog) {
  width: 100% !important;
  margin: 0 !important;
}
:global(.customer-editor-inline-overlay .el-dialog__header) {
  display: none;
}
:global(.customer-editor-inline-overlay .el-dialog__body) {
  padding: 0 8px;
}
.inline {
  display: flex;
  gap: 6px;
  width: 100%;
}
.inline .el-select {
  width: 104px;
  flex: none;
}
.contact {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  margin-bottom: 12px;
}
@media (max-width: 760px) {
  .contract-contact-picker,
  .contract-new-contact {
    grid-template-columns: minmax(0, 1fr);
  }
}
small {
  color: var(--ec-muted);
}
</style>
