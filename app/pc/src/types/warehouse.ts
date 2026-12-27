export interface Balance {
  category: string;
  model: string;
  brand: string;
  unit: string;
  safetyQty: number;
  referenceCost: number;
  id: number;
  warehouseCode: string;
  skuCode: string;
  itemName: string;
  onHandQty: number;
  reservedQty: number;
  availableQty: number;
}
export interface Mr {
  quotationId?: number;
  tenderId?: number;
  id: number;
  mrNo: string;
  status: string;
}
export interface Demand {
  id: number;
  stageId: number;
  skuCode: string;
  itemName: string;
  model: string;
  requiredQty: number;
}
export interface PoLine {
  id: number;
  mrLineId: number;
  orderedQty: number;
  receivedQty: number;
}
export interface Detail extends Mr {
  createdAt: string;
  header?: { customerName: string; contractNo: string; ownerName: string };
  stages: { id: number; name: string }[];
  mrLines: Demand[];
  releases: Batch[];
  reservations: {
    id: number;
    mrLineId: number;
    balanceId: number;
    qty: number;
  }[];
  pos: {
    id: number;
    poNo: string;
    supplierName: string;
    expectedDate?: string;
    clientPoRef: string;
    status: string;
    progress: string;
    lines: PoLine[];
  }[];
}
export interface Batch {
  id: number;
  stageId: number;
  batchNo: string;
  releasedAt: string;
  lines: {
    id: number;
    mrLineId: number;
    sourceType: string;
    sourceId: number;
    releasedQty: number;
    issuedQty: number;
    remainingQty: number;
    issues: Issue[];
  }[];
}
export interface Issue {
  id: number;
  issuedTo: number;
  issuedQty: number;
  issuedAt: string;
  returns: { id: number; returnedQty: number; returnedAt: string }[];
}
export interface Notice {
  releaseId: number;
  mrNo: string;
  stageName: string;
  batchNo: string;
  releasedAt: string;
}
