<script setup lang="ts">
/**
 * 收文流程视图（任务卡 T-0046 分片 A）
 * 对照旧 src/views/flow/form/publish_info/Incom.vue（31 行入口包装，仅 title 不同）
 * 路由：/flow/incom（旧 src/router/flow/index.js:242-249；不在 ignoreAuthPage 白名单）
 */
import PublishInfoCommonForm from '../components/PublishInfoCommonForm.vue'
</script>

<template>
  <PublishInfoCommonForm title="收文流程" />
</template>
