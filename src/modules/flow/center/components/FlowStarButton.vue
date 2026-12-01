<script setup lang="ts">
/**
 * 流程大厅共享星标收藏按钮组件
 * 职责：统一宽卡与「我的常用」置顶胶囊的收藏切换交互、无障碍契约与浅/深双主题高对比度视觉状态
 */
const props = withDefaults(
  defineProps<{
    starred: boolean
    size?: 'card' | 'chip'
  }>(),
  {
    size: 'card'
  }
)

const emit = defineEmits<{
  (e: 'toggle'): void
}>()
</script>

<template>
  <button
    type="button"
    class="star-btn"
    :class="[{ 'is-starred': props.starred }, 'is-' + props.size]"
    :aria-label="props.starred ? '取消收藏' : '收藏为常用'"
    :title="props.starred ? '取消收藏' : '收藏为常用'"
    :aria-pressed="props.starred"
    @click.stop="emit('toggle')"
  >
    <svg
      class="star-icon"
      viewBox="0 0 24 24"
      :fill="props.starred ? 'currentColor' : 'none'"
      stroke="currentColor"
      stroke-width="1.9"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d="m12 3.2 2.7 5.5 6.1.9-4.4 4.3 1 6.1L12 17.1 6.6 20l1-6.1-4.4-4.3 6.1-.9L12 3.2Z" />
    </svg>
  </button>
</template>

<style scoped lang="scss">
.star-btn {
  flex: none;
  width: 28px;
  height: 28px;
  padding: 0;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-button);
  background: var(--surface-2);
  color: var(--icon-tertiary);
  line-height: 1;
  display: inline-grid;
  place-items: center;
  cursor: pointer;
  opacity: 1;
  transition:
    border-color var(--motion-fast) var(--ease-standard),
    background-color var(--motion-fast) var(--ease-standard),
    color var(--motion-fast) var(--ease-standard),
    transform var(--motion-fast) var(--ease-standard);

  &.is-card .star-icon {
    width: 16px;
    height: 16px;
  }

  &.is-chip .star-icon {
    width: 15px;
    height: 15px;
  }

  &.is-starred {
    border-color: var(--warn-line);
    background: var(--warn-soft);
    color: var(--warn-dark-2);

    .star-icon {
      fill: var(--star);
      stroke: var(--warn-dark-2);
    }
  }

  &:focus-visible {
    border-color: var(--warn-dark-2);
    background: var(--warn-soft);
    color: var(--warn-dark-2);
    outline: 2px solid var(--blue);
    outline-offset: 1px;
  }

  &:hover {
    border-color: var(--warn-dark-2);
    background: var(--warn-light-8);
    color: var(--warn-dark-2);
    transform: scale(1.04);
  }

  &:active {
    transform: scale(0.94);
  }
}

.star-icon {
  display: block;
}

@media (hover: none), (pointer: coarse) {
  .star-btn {
    width: 32px;
    height: 32px;
  }
}
</style>
