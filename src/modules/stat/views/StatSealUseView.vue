<script setup lang="ts">
/**
 * 公章使用统计视图（T-0036，/stat/sealuse · name statsealUse）
 * 对照旧② views/stat/sealUse/Index.vue（389 行）：
 * 与项目章使用统计页（StatProjectSealUseView）逐行同构，唯一实质差异为 wfCode
 * 固定 'sealUse'（旧②:163）；明细/走势/占比接口与导出端点 /rpt/sealUse/export
 * 两页共用，仅靠 param.wfCode 区分（g1·G-19），由 SealUseStatPanel 承接。
 */
import SealUseStatPanel from '../components/SealUseStatPanel.vue'
</script>

<template>
  <SealUseStatPanel wf-code="sealUse" />
</template>
