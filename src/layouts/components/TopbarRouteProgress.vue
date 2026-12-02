<template>
  <div
    class="topbar-route-progress"
    :class="{ 'is-visible': visible }"
    role="progressbar"
    :aria-hidden="!visible"
    :aria-valuenow="Math.round(percent)"
    aria-valuemin="0"
    aria-valuemax="100"
    aria-label="页面加载进度"
  >
    <div class="topbar-route-progress-bar" :style="barStyle" />
  </div>
</template>

<script setup lang="ts">
/**
 * 顶栏 2px 品牌蓝流光路由加载进度条（D29 #12）
 * 仅在路由切换耗时超过 80ms 时展现，紧贴 .app-topbar 上沿，零布局占位、零硬编码色值。
 */

import { computed } from 'vue'
import { useRouteProgress } from '../composables/useRouteProgress'

const { visible, percent } = useRouteProgress()

const barStyle = computed(() => {
  const ratio = Math.min(Math.max(percent.value, 0), 100) / 100
  return {
    transform: `scaleX(${ratio})`
  }
})
</script>

<style scoped lang="scss">
.topbar-route-progress {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 2px;
  overflow: hidden;
  pointer-events: none;
  z-index: 3;
  opacity: 0;
  transition: opacity var(--motion-fast) var(--ease-standard);

  &.is-visible {
    opacity: 1;
  }
}

.topbar-route-progress-bar {
  width: 100%;
  height: 100%;
  transform-origin: left center;
  background: linear-gradient(
    90deg,
    var(--blue) 0%,
    var(--primary-light-2) 50%,
    var(--blue-light-3) 100%
  );
  background-size: 200% 100%;
  transition: transform var(--motion-base) var(--ease-out);
  animation: oa-route-shimmer 1.1s linear infinite;
}

@keyframes oa-route-shimmer {
  from {
    background-position: 100% 0;
  }
  to {
    background-position: -100% 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .topbar-route-progress-bar {
    animation: none;
  }
}
</style>
