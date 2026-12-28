export type { Customer, Contract } from "../../../shared/api";
export type DeleteTarget = { table: "customers" | "contracts"; id: number };

export interface Supervisor {
  id: number;
  displayName: string;
  regionCode: string;
}
export interface CallRow {
  contractId: number;
  customerId: number;
  customerType: string;
  customerRegion: string;
  supervisorName?: string;
  callCode?: string;
  jNumber?: string;
  noPhoto?: boolean;
  quoteNo?: string;
  quoteStatus?: string;
  orderNo?: string;
  orderStatus?: string;
  technicianName?: string;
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
