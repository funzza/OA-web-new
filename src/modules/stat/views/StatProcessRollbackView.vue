<script setup lang="ts">
/**
 * 流程回退统计视图（T-0036，/stat/rollback · name statRollback）
 * 对照旧前端：src/views/stat/processRollback/Index.vue:1-538
 * 孪生页（与 /stat/timeout 仅列表端点与导出 fromFlag 不同，diff 实测），结构全部在
 * ProcessRollbackStatPanel；旧组件 name:'flow' 重名不承接（g4·G-05）。
 */
import ProcessRollbackStatPanel from '../components/ProcessRollbackStatPanel.vue'
</script>

<template>
  <ProcessRollbackStatPanel kind="rollback" />
</template>
