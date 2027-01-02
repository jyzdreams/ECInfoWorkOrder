export interface Entry {
  original: {
    id: number;
    amount: string;
    createdBy: number;
    customerName?: string;
    operatorName: string;
    createdAt: string;
    receiptNo?: string;
    paymentMethod?: string;
    warranty?: string;
    jobCode?: string;
    deliveryMethod?: string;
    invoiceNote?: string;
    shortReason?: string;
    invoiceNo?: string;
    invoiceDate?: string;
    paymentTerms?: string;
    billTo?: string;
    itemsJson?: string;
    printCount?: number;
    contractId?: number;
    customerId?: number;
    periodId?: number;
    orderId?: number;
    quotationId?: number;
    dueDate?: string;
    fieldPaidExempt?: boolean;
    missingDocs?: boolean;
    missingDescription?: string;
    waiverReason?: string;
    channel?: string;
    referenceNo?: string;
    sourceType?: string;
    handoverStatus?: string;
    receivedAt?: string;
    remark?: string;
    invoiceId?: number;
    paymentId?: number;
  };
  totals: { net: string; allocated: string; balance: string; status: string };
}
export type Target = "INVOICE" | "PAYMENT" | "ALLOCATION";
export interface Ledger {
  invoices: Entry[];
  payments: Entry[];
  allocations: Entry[];
  reversals: {
    id: number;
    targetType: Target;
    targetId: number;
    amount: string;
    reason: string;
    operatorId: number;
    customerName?: string;
    operatorName: string;
    createdAt: string;
  }[];
  invoiced: string;
  received: string;
  outstanding: string;
}
export type Option = { id: number; number: string };
export type Docs = {
  papers: number[];
  reports: number[];
  photos: number[];
  clientPos: string[];
  fieldPaidExempt: boolean;
};
// [F31] 以十进制字符串传输，分为单位计算，不经过浮点。
export const valid = (s: string) =>
  /^\d{1,16}(\.\d{1,2})?$/.test(s) && /[1-9]/.test(s);
export function cents(s: string) {
  const [whole, part = ""] = s.split(".");
  return BigInt(whole + part.padEnd(2, "0"));
}
export function money(value: string | number) {
  const [whole, part = ""] = String(value).split(".");
  return (
    whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",") + "." + part.padEnd(2, "0")
  );
}
