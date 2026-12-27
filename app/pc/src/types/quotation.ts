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
  review: boolean;
  audit: boolean;
  finance: boolean;
  financeWrite: boolean;
  maintenance: boolean;
  maintenanceWrite: boolean;
  dispatch: boolean;
  dispatchWrite: boolean;
  completion: boolean;
}
export interface Quote {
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
