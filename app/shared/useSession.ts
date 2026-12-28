import { ref, onMounted, onUnmounted } from "vue";
import { api } from "./api";
export function useSession() {
  const login = ref(""),
    password = ref(""),
    active = ref(false),
    failed = ref(false),
    busy = ref(false);
  function reset() {
    active.value = false;
    password.value = "";
  }
  onMounted(() => window.addEventListener("signed-out", reset));
  onUnmounted(() => window.removeEventListener("signed-out", reset));
  async function submit() {
    busy.value = true;
    failed.value = false;
    try {
      await api("auth/login", "POST", {
        login: login.value,
        password: password.value,
      });
      active.value = true;
    } catch {
      failed.value = true;
    } finally {
      password.value = "";
      busy.value = false;
    }
  }
  async function logout() {
    try {
      await api("auth/logout", "POST");
      reset();
    } catch {
      failed.value = true;
    }
  }
  return { login, password, active, failed, busy, submit, logout };
}
export interface UserProfile {
  displayName: string;
  roles: string;
  regionCode?: string;
  employeeNo?: string;
  phone?: string;
  email?: string;
  managerName?: string;
  lastLoginAt?: string;
  avatarUrl?: string;
  dingtalkUserId?: string;
}
