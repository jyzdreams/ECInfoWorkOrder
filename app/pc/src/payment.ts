import { t } from "./language";
export function paymentLabel(code?: string) {
  const names: Record<string, string> = {
    CASH: t("现金", "現金"),
    FPS: t("转数快", "轉數快") + " FPS",
    TRANSFER: t("银行转账", "銀行轉帳"),
    CHEQUE: "支票",
    OTHER: "其他",
  };
  return names[code || ""] || "—";
}
