export interface Option {
  region?: string;
  id: number;
  name: string;
}
export interface Tender {
  linkedQuoteId?: number;
  projectDescription?: string;
  bidDate?: string;
  replyDate?: string;
  linkedMrId?: number;
  quoteNo?: string;
  tenderCategory?: string;
  receivedDate?: string;
  tenderSource?: string;
  replyMethod?: string;
  regionCode?: string;
  submittedAmount?: number;
  receiptNo?: string;
  remark?: string;
  ownerUserId?: number;
  ownerName?: string;
  tenderAmount?: number;
  submissionNote?: string;
  createdAt: string;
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
  mrId?: number;
}
export interface TenderDetail extends Tender {
  reused: boolean;
  quotations: { id: number; quoteNo: string; status: string }[];
  stages: { id: number; name: string; status: string }[];
}
