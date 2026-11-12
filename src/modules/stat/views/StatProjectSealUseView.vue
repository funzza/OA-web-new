<script setup lang="ts">
/**
 * 项目章使用统计视图（T-0036，/stat/projectsealuse · name statprojectSealUse）
 * 对照旧① views/stat/projectSealUse/Index.vue（391 行）：
 * 与公章使用统计页（StatSealUseView）逐行同构，唯一实质差异为 wfCode
 * 固定 'projectSealUse'（旧①:163）；页面结构/接口/导出端点/权限码全部共用，
 * 由 SealUseStatPanel 承接（diff 实测，核对表 2.2/2.3）。
 */
import SealUseStatPanel from '../components/SealUseStatPanel.vue'
</script>

<template>
  <SealUseStatPanel wf-code="projectSealUse" />
</template>
