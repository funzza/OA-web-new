<script setup lang="ts">
import { zhCn } from '@/app/plugins'
</script>

<template>
  <el-config-provider :locale="zhCn" :message="{ offset: 72 }">
    <router-view />
  </el-config-provider>
</template>

<style>
/* 全局基础挂载样式由 src/styles/index.scss 驱动 */
</style>
