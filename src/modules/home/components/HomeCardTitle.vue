<template>
  <span class="home-card-title">
    <el-icon class="title-icon"><component :is="icon" /></el-icon>
    <span class="title-text"><slot /></span>
  </span>
</template>

<script setup lang="ts">
import type { Component } from 'vue'

/** 首页卡片标题：线性图标 + 文字（样板 styles.css:11,40 .card-header h2） */
defineProps<{
  icon: Component
}>()
</script>

<style scoped lang="scss">
.home-card-title {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  white-space: nowrap;
  font-size: var(--font-size-base);
  font-weight: 600;
  color: var(--text);
}

.title-icon {
  font-size: 18px;
  color: var(--blue);
}
</style>
