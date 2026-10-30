<script setup lang="ts">
/**
 * 免登录文件预览占位页
 * 独立于 AppShell，不挂水印，不引导访问工作台（未登录用户无法进入工作台）。
 * 真实预览业务归属阶段 3，依据 docs/tasks/T-0003.md §4 与 LI-043。
 */
</script>

<template>
  <div class="preview-placeholder">
    <div class="preview-card">
      <h1 class="preview-title">免登录文件预览</h1>
      <p class="preview-text">该功能正在迁移中，暂未开放。</p>
    </div>
  </div>
</template>

<style scoped lang="scss">
.preview-placeholder {
  min-height: 100vh;
  min-height: 100dvh;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: var(--bg);
  padding: 24px;
  box-sizing: border-box;
}

.preview-card {
  max-width: 420px;
  text-align: center;
  padding: 32px 24px;
  border-radius: var(--radius-card);
  border: 1px solid var(--line);
  background-color: var(--card);
}

.preview-title {
  font-size: var(--font-size-large);
  color: var(--text);
  margin: 0 0 12px;
}

.preview-text {
  font-size: var(--font-size-small);
  color: var(--muted);
  margin: 0;
}
</style>
