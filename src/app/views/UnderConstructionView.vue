<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'

const route = useRoute()
const router = useRouter()

const currentPath = computed(() => route.fullPath || '/')

function handleGoHome() {
  router.push('/')
}
</script>

<template>
  <div class="under-construction-container">
    <div class="under-construction-card">
      <div class="icon-wrapper">
        <svg
          class="construction-icon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path
            d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"
          />
        </svg>
      </div>

      <h1 class="title">功能模块建设中</h1>
      <p class="subtitle">该页面属于重写计划推进中的业务模块，新工程正在加速建设中。</p>

      <div class="route-info-box">
        <span class="route-label">当前访问路径</span>
        <code class="route-path">{{ currentPath }}</code>
      </div>

      <div class="actions">
        <button type="button" class="home-button" @click="handleGoHome">返回协同办公工作台</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.under-construction-container {
  display: flex;
  align-items: center;
  justify-content: center;
  /* 减去顶栏有效高度与页面上下留白，避免内层视图撑出双滚动条（T-0082） */
  min-height: calc(100vh - var(--topbar-effective-height) - var(--page-pad-y) * 2);
  /* 等值 dvh 兜底：移动端/异形屏动态视口高度 */
  min-height: calc(100dvh - var(--topbar-effective-height) - var(--page-pad-y) * 2);
  padding: 24px;
  background-color: var(--bg);
}

.under-construction-card {
  width: 100%;
  max-width: 520px;
  padding: 40px 32px;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-dialog);
  box-shadow: var(--shadow-base);
  text-align: center;
}

.icon-wrapper {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 64px;
  height: 64px;
  margin-bottom: 20px;
  background-color: var(--blue-pale);
  border-radius: 50%;
  color: var(--blue);
}

.construction-icon {
  width: 32px;
  height: 32px;
}

.title {
  margin: 0 0 8px;
  font-size: 20px;
  font-weight: 600;
  color: var(--text);
}

.subtitle {
  margin: 0 0 24px;
  font-size: var(--font-size-small);
  line-height: var(--line-height-base);
  color: var(--muted);
}

.route-info-box {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 12px 16px;
  margin-bottom: 28px;
  background-color: var(--bg);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  text-align: left;
}

.route-label {
  font-size: var(--font-size-mini);
  color: var(--muted);
}

.route-path {
  font-family: monospace;
  font-size: var(--font-size-small);
  color: var(--text);
  word-break: break-all;
}

.actions {
  display: flex;
  justify-content: center;
}

.home-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 160px;
  height: 40px;
  padding: 0 20px;
  font-size: var(--font-size-small);
  font-weight: 500;
  color: var(--card);
  background-color: var(--blue);
  border: 1px solid transparent;
  border-radius: var(--radius-button);
  cursor: pointer;
  transition: background-color 0.16s ease;
}

.home-button:hover {
  background-color: var(--blue-hover);
}
</style>
