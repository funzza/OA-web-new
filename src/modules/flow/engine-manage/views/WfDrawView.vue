<script setup lang="ts">
/**
 * 流程图绘制独立页（/workflow/wfdraw）
 * 对照旧前端 src/views/flow/base/draw/Index.vue:1-41：旧页面为硬编码演示桩
 * （processMod.modId 固定 10001，全仓无引用）；新页面改为读取路由 query.modId，
 * 无参数时给空态提示，严禁硬编码模板 ID。
 */
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import WfDiagramDesigner from '../components/WfDiagramDesigner.vue'

const route = useRoute()

const modId = computed(() => String(route.query.modId ?? '').trim())
const processMod = computed(() => (modId.value ? { modId: modId.value, modName: '' } : null))
</script>

<template>
  <div class="wf-draw-view">
    <WfDiagramDesigner v-if="processMod" :process-mod="processMod" />
    <div v-else class="draw-empty card">
      <h3 class="empty-title">绘制模板</h3>
      <p class="empty-text">
        未获取到流程模板参数。请从「流程模板」页点击操作列「绘制流程」进入， 或在地址栏携带 modId
        参数访问本页。
      </p>
    </div>
  </div>
</template>

<style scoped lang="scss">
.wf-draw-view {
  width: 100%;
}

.draw-empty {
  padding: 48px 24px;
  text-align: center;
}

.empty-title {
  margin: 0 0 12px;
  font-size: var(--font-size-base);
  font-weight: 600;
  color: var(--text);
}

.empty-text {
  margin: 0;
  font-size: var(--font-size-small);
  color: var(--muted);
}
</style>
