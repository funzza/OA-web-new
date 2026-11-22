<script setup lang="ts">
/**
 * 流程表单三页签切换栏（带通用滑动指示条）
 * 依据：opus-design-system-spec.md §4.4、§5.5
 */
import { ref } from 'vue'
import { useSlidingIndicator } from '@/core/motion/useSlidingIndicator'

const props = defineProps<{
  activeTab: number
}>()

const emit = defineEmits<{
  (e: 'select', tab: number): void
}>()

const tabbarRef = ref<HTMLElement | null>(null)
const { indicatorStyle, isReady } = useSlidingIndicator(tabbarRef, () => props.activeTab, {
  activeSelector: 'button[aria-selected="true"]'
})
</script>

<template>
  <div
    ref="tabbarRef"
    class="form-tabbar"
    :class="{ 'ind-ready': isReady }"
    role="tablist"
    aria-label="流程内容"
  >
    <button
      type="button"
      role="tab"
      :aria-selected="props.activeTab === 1"
      @click="emit('select', 1)"
    >
      <svg class="tab-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
        <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" />
        <polyline points="14 3 14 9 20 9" />
        <line x1="8" y1="13" x2="16" y2="13" />
        <line x1="8" y1="17" x2="13" y2="17" />
      </svg>
      <span>流程表单</span>
    </button>
    <button
      type="button"
      role="tab"
      :aria-selected="props.activeTab === 2"
      @click="emit('select', 2)"
    >
      <svg class="tab-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
        <rect x="3" y="4" width="6" height="6" rx="1.5" />
        <rect x="15" y="4" width="6" height="6" rx="1.5" />
        <rect x="9" y="14" width="6" height="6" rx="1.5" />
        <path d="M9 7h6M12 7v7" />
      </svg>
      <span>流程图</span>
    </button>
    <button
      type="button"
      role="tab"
      :aria-selected="props.activeTab === 3"
      @click="emit('select', 3)"
    >
      <svg class="tab-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
        <circle cx="12" cy="12" r="9" />
        <polyline points="12 7 12 12 15.5 14" />
      </svg>
      <span>流程日志</span>
    </button>
    <span class="tab-indicator" :style="indicatorStyle" aria-hidden="true" />
  </div>
</template>

<style scoped lang="scss">
.form-tabbar {
  position: relative;
  display: flex;
  gap: 28px;
  border-bottom: 1px solid var(--tabbar-border);
  margin-bottom: 20px;

  button {
    position: relative;
    font-size: var(--font-size-small);
    padding: 12px 2px 13px;
    display: inline-flex;
    gap: 7px;
    align-items: center;
    background: transparent;
    border: none;
    color: var(--tabbar-text);
    cursor: pointer;
    transition: color var(--motion-base) var(--ease-standard);

    &:hover {
      color: var(--text);
    }

    &[aria-selected='true'] {
      color: var(--tabbar-active);
      font-weight: 600;
    }
  }

  .tab-svg {
    width: 16px;
    height: 16px;
    flex-shrink: 0;
  }

  .tab-indicator {
    position: absolute;
    left: 0;
    bottom: -1px;
    height: 2px;
    border-radius: 2px;
    background: var(--tabbar-active);
    pointer-events: none;
  }

  &.ind-ready .tab-indicator {
    transition:
      transform var(--motion-slow) var(--ease-out),
      width var(--motion-slow) var(--ease-out),
      opacity var(--motion-fast) var(--ease-standard);
  }
}
</style>
