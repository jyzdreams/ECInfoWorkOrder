export type { Customer, Contract } from "../../../shared/api";
export type DeleteTarget = { table: "customers" | "contracts"; id: number };

export interface Supervisor {
  id: number;
  displayName: string;
  regionCode: string;
}
export interface CallRow {
  id: number;
  callNo: string;
  channel: string;
  callType: string;
  contractNo: string;
  createdAt: string;
  history?: {
    actor: string;
    action: string;
    createdAt: string;
    note: string;
  }[];
  orderId?: number;
  quoteId?: number;
  customerNameSnap: string;
  description: string;
  priority: string;
  status: string;
  closeResult?: string;
  regionCode?: string;
  phoneSnap?: string;
  contactSnap?: string;
  addressSnap?: string;
}
