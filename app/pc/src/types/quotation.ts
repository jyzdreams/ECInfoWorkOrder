export interface Access {
  actor: number;
  write: boolean;
  calls: boolean;
  registry: boolean;
  registryRead: boolean;
  callWrite: boolean;
  quotes: boolean;
  tenders: boolean;
  tenderWrite: boolean;
  warehouse: boolean;
  warehouseWrite: boolean;
  reports: boolean;
  changes: boolean;
  changesWrite: boolean;
  review: boolean;
  audit: boolean;
  finance: boolean;
  financeWrite: boolean;
  maintenance: boolean;
  maintenanceWrite: boolean;
  dispatch: boolean;
  dispatchWrite: boolean;
  completion: boolean;
  fieldReports: boolean;
  settings: boolean;
}
export interface Quote {
  region?: string;
  quoteDate?: string;
  replyDue?: string;
  projectJobNo?: string;
  emsdRef?: string;
  splitBilling?: boolean;
  mrStatus?: string;
  title?: string;
  validUntil?: string;
  leadTime?: string;
  paymentTerms?: string;
  warrantyPeriod?: string;
  remark?: string;
  callNo?: string;
  latestAmount?: number;
  callSummary?: string;
  customerName: string;
  createdAt: string;
  sourceOrderId?: number;
  sourceSrId?: number;
  sourceOrderNo?: string;
  sourceSubmittedAt?: string;
  customerAcceptedAt?: string;
  customerPoNo?: string;
  acceptanceNote?: string;
  serviceEveryMonths?: number;
  contractStart?: string;
  contractEnd?: string;
  id: number;
  quoteNo: string;
  contractNo: string;
  sourceType: string;
  category: string;
  status: string;
  ownerName: string;
  ownerId: number;
  acceptedVersionId: number;
  mrNo: string;
  mrId?: number;
  sourceCallId?: number;
  sourceTenderId?: number;
  rejectReason: string;
}
export interface Item {
  location?: string;
  skuCode?: string;
  lineNote?: string;
  discountPercent?: number;
  available?: number;
  itemName: string;
  itemType: string;
  unit: string;
  model: string;
  qty: number;
  unitPrice: number;
  discount: number;
}
export interface Attachment {
  id: number;
  originalName: string;
}
export interface Version {
  id: number;
  versionNo: number;
  itemsJson: string;
  totalAmount: number;
  discount: number;
  remark: string;
  attachments: Attachment[];
}
export interface Detail extends Quote {
  versions: Version[];
}
