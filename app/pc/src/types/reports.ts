export interface Overview {
  calls?: {
    total: number;
    pending: number;
    closed: number;
    quoted: number;
    dispatched: number;
    urgent: number;
  };
  tenders?: {
    pending: number;
    submitted: number;
    won: number;
    lost: number;
    cancelled: number;
    noBid: number;
  };
  quotes?: {
    pool: number;
    following: number;
    won: number;
    lost: number;
    conversion: number;
  };
  field?: {
    active: number;
    blocked: number;
    completed: number;
    maintaining: number;
    expired: number;
  };
  warehouse?: {
    pending: number;
    preparing: number;
    partial: number;
    awaitingIssue: number;
    returns: number;
  };
  finance?: {
    invoiced: string;
    received: string;
    outstanding: string;
    reversed: number;
  };
  changes?: { pending: number; closed: number };
}
export type Key = "quotationId" | "mrId" | "poId" | "workOrderId" | "invoiceId";
export interface Source {
  kind: Key;
  id: number;
  number: string;
}
export type Change = Partial<Record<Key, number>> & {
  id: number;
  quotationNo?: string;
  mrNo?: string;
  poNo?: string;
  workOrderNo?: string;
  invoiceNo?: string;
  reviewHistory?: string;
  requestNo: string;
  changeType: string;
  summary: string;
  detailJson: string;
  requestedBy: number;
  requesterName: string;
  reviewerName?: string;
  customerName?: string;
  reviewedBy?: number;
  createdAt: string;
  reviewedAt?: string;
  status: string;
  resolutionNote?: string;
};
export interface Audit {
  id: number;
  displayName: string;
  action: string;
  entity: string;
  entityId: number;
  createdAt: string;
  beforeData?: string;
  afterData?: string;
  note?: string;
}
