<script setup lang="ts">
import logo from "../../../shared/logo_ecinfo.svg";
defineProps<{ title: string }>();
</script>
<template>
  <header class="ec-print-letterhead">
    <div class="ec-print-brand">
      <img :src="logo" alt="EC InfoTech" />
      <div class="ec-print-brand-copy">
        <strong>EC InfoTech Limited</strong>
        <p>
          Unit D, 3/F, Block 2, Camel Paint Building, 62 Hoi Yuen Road, Kwun
          Tong, Kowloon
        </p>
        <p>Security License No.: 1275</p>
        <p>Tel: 2876 2990 &nbsp; Fax: 3101 0616</p>
        <p>Email: cs@ecinfohk.com &nbsp; Website: www.ecinfohk.com</p>
      </div>
    </div>
    <div class="ec-print-title">
      <h1>{{ title }}</h1>
      <div class="ec-print-title-meta"><slot /></div>
    </div>
  </header>
</template>
