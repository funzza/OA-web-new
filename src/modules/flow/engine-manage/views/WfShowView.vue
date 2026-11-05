<script setup lang="ts">
/**
 * 流程模板图查看独立页（/workflow/wfshow）
 * 对照旧前端 src/views/flow/base/show/Index.vue:1-36：旧页面为硬编码演示桩
 * （wfId 固定 "394528203026432"，全仓无引用）；新页面读取路由 query，
 * wfId 优先、兼容 modId，无参数时给空态提示，严禁硬编码流程 ID。
 */
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import WfDiagramPreview from '../components/WfDiagramPreview.vue'

const route = useRoute()

/** wfId 优先，兼容 modId（对齐旧 WfModShow 两种加载方式） */
const wfId = computed(() => String(route.query.wfId ?? '').trim())
const modId = computed(() => String(route.query.modId ?? '').trim())
const wfName = computed(() => String(route.query.wfName ?? '').trim())
const hasParam = computed(() => Boolean(wfId.value || modId.value))
/** 仅传入其中一个参数：wfId 优先，避免查看器内部二选一优先级歧义 */
const previewParams = computed(() =>
  wfId.value ? { wfId: wfId.value, modId: '' } : { wfId: '', modId: modId.value }
)
</script>

<template>
  <div class="wf-show-view">
    <WfDiagramPreview
      v-if="hasParam"
      v-bind="previewParams"
      :wf-name="wfName"
      caption="模板流程图"
    />
    <div v-else class="show-empty card">
      <h3 class="empty-title">模板展示</h3>
      <p class="empty-text">未获取到流程参数。请在地址栏携带 wfId（优先）或 modId 参数访问本页。</p>
    </div>
  </div>
</template>

<style scoped lang="scss">
.wf-show-view {
  width: 100%;
}

.show-empty {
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
