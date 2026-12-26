export interface Balance {
  id: number;
  warehouseCode: string;
  skuCode: string;
  itemName: string;
  onHandQty: number;
  reservedQty: number;
  availableQty: number;
}
export interface Mr {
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
  stages: { id: number; name: string }[];
  mrLines: Demand[];
  reservations: { mrLineId: number; balanceId: number; qty: number }[];
  pos: {
    id: number;
    poNo: string;
    supplierName: string;
    clientPoRef: string;
    status: string;
    progress: string;
    lines: PoLine[];
  }[];
}
