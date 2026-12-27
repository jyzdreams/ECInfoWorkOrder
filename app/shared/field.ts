import { t, language } from "./preferences";
export interface Order {
  regionCode?: string;
  problem?: string;
  photoWarning?: string;
  customerName?: string;
  operatorName?: string;
  callId?: number;
  mrId?: number;
  parentOrderId?: number | null;
  planId?: number;
  id: number;
  orderNo: string;
  orderType: string;
  contractNo: string;
  stageId: number | null;
  stageName: string | null;
  stageStatus: string | null;
  status: string;
}
export interface Task extends Order {
  photoWarning?: string;
  visitId?: number;
  visitNo?: number;
  scheduledDate?: string;
  planNo?: string;
  completedVisits?: number;
  totalVisits?: number;
  priority?: string;
  orderId: number;
  problem?: string;
  paidOnSite: boolean;
  parentOrderId: number | null;
  orderStatus: string;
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
    WORK_REQUIRED: ["请填写施工日期和工作内容", "請填寫施工日期和工作內容"],
    CM: ["CM 紧急维修", "CM 緊急維修"],
    P_INSTANT: ["即时维修", "即時維修"],
    P_NORMAL: ["普通维修", "普通維修"],
    M: ["PM 保养", "PM 保養"],
    URGENT: ["紧急", "緊急"],
    INVALID_INSTANT: ["请检查即时维修和收款选项", "請檢查即時維修和收款選項"],
    PAYMENT_REQUIRED: ["请填写收款金额及方式", "請填寫收款金額及方式"],
    DOCUMENT_EXISTS: ["工单已交单，请刷新", "工單已交單，請重新整理"],
    COMPLETED: ["已完工", "已完工"],
    SCHEDULED: ["待施工", "待施工"],
    STAGES_OPEN: [
      "还有施工阶段未完成，请完成全部阶段再交完工纸。",
      "還有施工階段未完成，請完成全部階段再交完工紙。",
    ],
    ORIGINAL_REQUIRED: ["请上传已签署正本照片", "請上傳已簽署正本照片"],
    SIGN_REQUIRED: ["请客户签字或勾选缺签", "請客戶簽字或勾選缺簽"],
    MISSING_REASON: ["请填写缺签原因", "請填寫缺簽原因"],
    RECEIPT_REQUIRED: ["出租车必须上传收据", "計程車必須上傳收據"],
    INVALID_FILE: [
      "请上传有效图片或收据（不超过 10 MB）",
      "請上傳有效圖片或收據（不超過 10 MB）",
    ],
    SR_EXISTS: ["服务单已提交", "服務單已提交"],
    CP_EXISTS: ["完工纸已提交", "完工紙已提交"],
    INVALID_REVISION: ["车资已修订，请重新选择", "車資已修訂，請重新選擇"],
    PREPARING: ["备料中", "備料中"],
    PENDING_CHECK: ["待核库", "待核庫"],
    PARTIAL_RELEASED: ["部分放行", "部分放行"],
    ALL_RELEASED: ["全部放行", "全部放行"],
    PENDING_ARRIVAL: ["待到货", "待到貨"],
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
  if (language.value === "en")
    return t(labels[code || "INSPECTION"]?.[0] || "操作失败，请刷新重试");
  return (
    labels[code || "INSPECTION"]?.[simple ? 0 : 1] ??
    (simple ? "操作失败，请刷新重试" : "操作失敗，請重新整理再試")
  );
}
