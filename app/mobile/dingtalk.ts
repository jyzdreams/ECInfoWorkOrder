import { api } from "../shared/api";
// Inject the tenant-specific JSAPI adapter after container initialization.
export interface DingTalkBridge {
  requestAuthCode(): Promise<string>;
  takePhoto(): Promise<File>;
}
export async function signIn(bridge: DingTalkBridge) {
  await api("auth/dingtalk", "POST", {
    authCode: await bridge.requestAuthCode(),
  });
}
