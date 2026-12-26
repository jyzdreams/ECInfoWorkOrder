export interface Order {
  id: number;
  orderNo: string;
  contractNo: string;
  stageId: number | null;
  stageName: string | null;
  stageStatus: string | null;
  status: string;
}
export interface Task extends Order {
  orderId: number;
  technicianId: number;
  technicianName: string;
  customerName: string;
  contact: string;
  phone: string;
  address: string;
  startAt: string;
  endAt: string;
  blockedReason: string | null;
}
export function today() {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Hong_Kong",
  }).format(new Date());
}
export function label(code: string | null, simple: boolean) {
  const labels: Record<string, [string, string]> = {
    PLANNED: ["待放行预排", "待放行預排"],
    RELEASED: ["已放行", "已放行"],
    IN_PROGRESS: ["施工中", "施工中"],
    DONE: ["已完成", "已完成"],
    ASSIGNED: ["待开工", "待開工"],
    STARTED: ["已开工", "已開工"],
    BLOCKED_REQUEUE: ["受阻回排", "受阻回排"],
    SUBMITTED: ["已交单", "已交單"],
    INSPECTION: ["检修", "檢修"],
    NOT_RELEASED: ["阶段尚未放行，请联系主管。", "階段尚未放行，請聯絡主管。"],
    REASON_REQUIRED: ["请填写受阻原因", "請填寫受阻原因"],
    DISPATCH_EXISTS: ["该师傅已有有效派工", "該師傅已有有效派工"],
    ORDER_EXISTS: ["工单已存在", "工單已存在"],
    INVALID_SCHEDULE: ["请检查师傅及起止时间", "請檢查師傅及起止時間"],
    FORBIDDEN: [
      "此账号无任务权限，请切换至合同查约。",
      "此帳號無任務權限，請切換至合同查約。",
    ],
  };
  return (
    labels[code || "INSPECTION"]?.[simple ? 0 : 1] ??
    (simple ? "操作失败，请刷新重试" : "操作失敗，請重新整理再試")
  );
}
