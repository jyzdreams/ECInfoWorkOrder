export interface Balance {
  salesPrice?: number;
  origin?: string;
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
export interface StockLot {
  id: number;
  lotNo: string;
  sku: string;
  location: string;
  sourceType: string;
  sourceNo: string;
  unitCost?: number | null;
  receivedQty: number;
  remainingQty: number;
  receivedAt: string;
}
export interface StockMovement {
  id?: number;
  createdAt: string;
  skuCode: string;
  location: string;
  kind: string;
  qty: number;
  lotNo?: string | null;
  reason?: string | null;
  actor?: string | null;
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
  itemName?: string;
  skuCode?: string;
  model?: string;
  unit?: string;
  warehouseCode?: string;
  unitPrice?: number;
  id: number;
  mrLineId?: number | null;
  orderedQty: number;
  receivedQty: number;
}
export interface Detail extends Mr {
  workOrders: {
    id: number;
    orderNo: string;
    status: string;
    technicians: string;
  }[];
  budget: number;
  actualCost: number;
  history: { id: number; action: string; actor: string; createdAt: string }[];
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
    mrId?: number | null;
    mrNo?: string | null;
    supplierName: string;
    expectedDate?: string;
    clientPoRef: string;
    status: string;
    progress: string;
    lines: PoLine[];
    receipts: {
      id: number;
      poLineId: number;
      grn: string;
      receivedQty: number;
      receivedAt: string;
      remark: string;
    }[];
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
  returns: {
    id: number;
    returnedQty: number;
    remark?: string;
    returnedAt: string;
  }[];
}
export interface Notice {
  releaseId: number;
  mrNo: string;
  stageName: string;
  batchNo: string;
  releasedAt: string;
}
