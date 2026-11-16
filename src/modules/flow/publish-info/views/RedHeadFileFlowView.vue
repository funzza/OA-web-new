<script setup lang="ts">
/**
 * 红头文件流程视图（薄包装）
 * 对照旧前端（只读基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/views/flow/form/publish_info/RedHeadFile.vue
 * - src/router/flow/index.js:300-307（redheadfile 路由，白名单 skipMenuAuth）
 * 表单编排与初始化集中于 RedHeadFileForm.vue（内部调 useRedHeadFileForm），本视图仅作路由挂载点。
 */
import RedHeadFileForm from '../components/RedHeadFileForm.vue'
</script>

<template>
  <RedHeadFileForm />
</template>
