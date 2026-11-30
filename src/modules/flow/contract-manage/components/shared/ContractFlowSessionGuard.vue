<script setup lang="ts">
/**
 * 流程外壳会话隔离守卫组件（任务卡 T-0099）
 * 配合外层 :key="formSessionKey" 挂载，在组件挂载瞬间固化实例归属的只读会话号 mountedSession；
 * 即使路由切单卸载旧 FlowShell 后，其内部 BackDirectDialog/SelDealManDialog 滞留异步 emit
 * 仍携带旧 mountedSession，便于父级按 boundSession === formSessionKey 精准丢弃。
 */
const props = defineProps<{
  sessionKey: number
}>()

const mountedSession = props.sessionKey
</script>

<template>
  <slot :bound-session="mountedSession" />
</template>
