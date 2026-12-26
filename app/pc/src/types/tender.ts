export interface Option {
  id: number;
  name: string;
}
export interface Tender {
  id: number;
  tenderNo: string;
  title: string;
  customerId: number;
  customerName: string;
  contractId?: number;
  contractNo?: string;
  isGovernment: boolean;
  deadlineAt: string;
  submittedAt?: string;
  status: string;
  winCategory?: string;
  closeReason?: string;
  mrNo?: string;
}
export interface TenderDetail extends Tender {
  reused: boolean;
  quotations: { id: number; quoteNo: string; status: string }[];
  stages: { id: number; name: string; status: string }[];
}
