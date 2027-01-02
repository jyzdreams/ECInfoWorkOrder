import { onMounted, onUnmounted, watch, type Ref } from "vue";
import { ElMessage } from "element-plus";
import { t } from "./language";

const pageRefreshEvent = "ec:refresh-page";
export function warehouseMrApplicationTitle() {
  return t("MR申请", "MR 申請", "MR requests");
}

export function requestPageRefresh() {
  window.dispatchEvent(new Event(pageRefreshEvent));
}
export function onPageRefresh(refresh: () => void | Promise<void>) {
  const listener = () => {
    void Promise.resolve()
      .then(refresh)
      .catch(() => {
        ElMessage.error(
          t(
            "刷新失败，请重试",
            "刷新失敗，請重試",
            "Refresh failed; please retry",
          ),
        );
      });
  };
  onMounted(() => window.addEventListener(pageRefreshEvent, listener));
  onUnmounted(() => window.removeEventListener(pageRefreshEvent, listener));
}

export function route() {
  const [module, search] = location.hash.slice(1).split("?");
  const q = new URLSearchParams(search);
  const requestedTab = q.get("tab");
  const tab = module === "settings" && requestedTab === "import" ? null : requestedTab;
  return { module, id: Number(q.get("id")), tab };
}
function hash(module: string, id?: number, tab?: string) {
  const q = new URLSearchParams();
  if (tab) q.set("tab", tab);
  if (id) q.set("id", String(id));
  return "#" + module + (q.size ? "?" + q : "");
}
export function openEntity(module: string, id?: number, tab?: string) {
  // Keep the current detail route mounted while links inside its drawer open
  // another entity. The app-level stack listens for this event and overlays a
  // child drawer without changing the sidebar route or closing its parent.
  if (id && route().id) {
    window.dispatchEvent(
      new CustomEvent("ec:open-entity-drawer", {
        detail: { module, id, tab },
      }),
    );
    return;
  }
  const value = hash(module, id, tab);
  if (location.hash === value) window.dispatchEvent(new Event("hashchange"));
  else if (id && (!route().module || route().module === "dashboard")) {
    history.pushState({ fromHome: true }, "", value);
    window.dispatchEvent(new Event("hashchange"));
  } else location.hash = value;
}
// 只同步当前抽屉，跨模块导航保留浏览器历史。
export function syncDrawer(
  module: string,
  visible: Ref<boolean> | Ref<string>,
  id: () => number | undefined,
  tab?: () => string,
) {
  watch(visible, (v) => {
    if (route().module !== module) return;
    if (!v && history.state?.fromHome) {
      history.back();
      return;
    }
    history.replaceState(
      history.state,
      "",
      hash(module, v ? id() : undefined, tab?.()),
    );
    window.dispatchEvent(new Event("ec:entity-route-change"));
  });
}
export type Related = {
  module: string;
  id: number;
  number: string;
  status: string;
  customerName: string;
  contractNo?: string;
  summary?: string;
  createdAt?: string;
};
