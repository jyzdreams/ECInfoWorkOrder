<script setup lang="ts">
import logo from "./logo_ecinfo.svg";
import { useSession } from "./useSession";
defineProps<{ simple?: boolean }>();
const { login, password, active, failed, busy, submit, logout } = useSession();
</script>
<template>
  <van-nav-bar
    ><template #left>EC {{ simple ? "师傅工作台" : "師傅工作台" }}</template
    ><template #right
      ><slot name="language" /><van-button v-if="active" @click="logout">{{
        simple ? "退出" : "登出"
      }}</van-button></template
    ></van-nav-bar
  >
  <p v-if="failed" role="alert">
    {{ simple ? "操作失败，请重试" : "操作失敗，請重試" }}
  </p>
  <van-form v-if="!active" class="login" @submit="submit">
    <img
      :src="logo"
      width="185"
      alt="EC InfoTech Limited"
      style="margin-bottom: 22px"
    />
    <h2>{{ simple ? "账号登录" : "帳號登入" }}</h2>
    <van-cell-group
      ><label
        >{{ simple ? "账号" : "帳號"
        }}<van-field
          :rules="[{ required: true }]"
          :placeholder="simple ? '请输入账号' : '請輸入帳號'"
          autocomplete="username"
          v-model="login"
      /></label>
      <label
        >{{ simple ? "密码" : "密碼"
        }}<van-field
          type="password"
          :rules="[{ required: true }]"
          :placeholder="simple ? '请输入密码' : '請輸入密碼'"
          autocomplete="current-password"
          v-model="password"
      /></label> </van-cell-group
    ><van-button block native-type="submit" type="primary" :disabled="busy">{{
      simple ? "登录" : "登入"
    }}</van-button>
  </van-form>
  <slot v-else :account="login" />
</template>
