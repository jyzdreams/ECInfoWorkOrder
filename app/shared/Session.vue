<script setup lang="ts">
import { ref, onMounted, onUnmounted } from "vue";
import { api } from "./api";
defineProps<{ simple?: boolean }>();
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
</script>
<template>
  <header>
    <strong>EC · {{ simple ? "工单系统" : "工單系統" }}</strong
    ><slot name="language" /><button v-if="active" @click="logout">
      {{ simple ? "退出" : "登出" }}
    </button>
  </header>
  <p v-if="failed" role="alert">
    {{ simple ? "操作失败，请重试" : "操作失敗，請重試" }}
  </p>
  <form v-if="!active" class="login" @submit.prevent="submit">
    <h2>{{ simple ? "账号登录" : "帳號登入" }}</h2>
    <label
      >{{ simple ? "账号" : "帳號"
      }}<input required autocomplete="username" v-model="login"
    /></label>
    <label
      >{{ simple ? "密码" : "密碼"
      }}<input
        type="password"
        required
        autocomplete="current-password"
        v-model="password"
    /></label>
    <button :disabled="busy">{{ simple ? "登录" : "登入" }}</button>
  </form>
  <slot v-else />
</template>
