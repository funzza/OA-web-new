<script setup lang="ts">
/**
 * 绩效管理入口占位视图（T-0036，/achieve/index · name achieveindex）
 * 对照旧前端：src/views/achieve/Index.vue:1-18（name 'achieve'，18 行纯静态占位
 * 「我是achieve页面」，无任何交互、接口与跳转，旧 :4-6）。
 * 任务卡 §3 第 22 行：保留占位文案并提供前往 /performance 的快捷入口按钮
 * （绩效 V1/V2 页面由 T-0037～T-0041 迁移，当前 /performance 落"模块建设中"兜底）。
 */
import { useRouter } from 'vue-router'

const router = useRouter()

/** 前往绩效管理（/performance，任务卡授权的快捷入口） */
function goPerformance() {
  router.push('/performance')
}
</script>

<template>
  <div class="achieve-index-view">
    <!-- 旧 :4-6 占位文案原样保留 -->
    <p class="achieve-placeholder">我是achieve页面</p>
    <el-button type="primary" @click="goPerformance">前往绩效管理</el-button>
  </div>
</template>

<style scoped lang="scss">
.achieve-index-view {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 16px;
}

.achieve-placeholder {
  margin: 0;
  font-size: var(--font-size-base);
  color: var(--text);
}
</style>
