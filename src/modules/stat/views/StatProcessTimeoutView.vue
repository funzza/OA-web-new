<script setup lang="ts">
/**
 * 流程超时统计视图（T-0036，/stat/timeout · name statTimeout）
 * 对照旧前端：src/views/stat/processTimeout/Index.vue:1-539
 * 孪生页（与 /stat/rollback 仅列表端点 pageProcOvertime 与导出 fromFlag '6' 不同），
 * 结构全部在 ProcessRollbackStatPanel；旧组件 name:'flow' 重名不承接（g4·G-05）。
 */
import ProcessRollbackStatPanel from '../components/ProcessRollbackStatPanel.vue'
</script>

<template>
  <ProcessRollbackStatPanel kind="timeout" />
</template>
