<script setup lang="ts">
import { useSession } from "./useSession";
defineProps<{ simple?: boolean }>();
const { login, password, active, failed, busy, submit, logout } = useSession();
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
