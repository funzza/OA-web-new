<template>
  <EmployeeAssessmentResultView />
</template>

<script setup lang="ts">
/**
 * 员工考核结果（ResultManagement 路由转发壳，T-0037 result-progress 组）
 *
 * 旧前端（基准 commit 76d3468）路由 ResultManagement 与 EmployeeAssessmentResult
 * 复用同一组件 resultManagement/EmployeeAssessmentResult.vue
 * （旧 router/performance/index.js:175-182 与 247-254），此处按旧契约做转发壳，
 * 不改动地基组 routes.ts 既有两条记录的组件指向。
 */
import EmployeeAssessmentResultView from './EmployeeAssessmentResultView.vue'
</script>
