import { ElMessageBox } from "element-plus";
import { api } from "../../shared/api";
import { t } from "./language";
export async function schedule<T>(
  path: string,
  method: string,
  body: object,
  key: string,
) {
  try {
    return await api<T>(path, method, body, key);
  } catch (error) {
    const e = error as {
      code: string;
      data: {
        conflicts: { orderNo: string; startAt: string; endAt: string }[];
      };
    };
    if (e.code !== "SCHEDULE_CONFLICT") throw error;
    const list = e.data.conflicts
      .map((c) =>
        [
          c.orderNo,
          c.startAt.replace("T", " "),
          "–",
          c.endAt.replace("T", " "),
        ].join(" "),
      )
      .join("\n");
    await ElMessageBox.confirm(
      list,
      t(
        "排期冲突，仍要派工？",
        "排期衝突，仍要派工？",
        "Schedule conflict. Proceed?",
      ),
      {
        type: "warning",
        confirmButtonText: t("确认派工", "確認派工", "Proceed"),
        cancelButtonText: t("取消"),
      },
    );
    return api<T>(path, method, { ...body, confirmConflict: true }, key);
  }
}
