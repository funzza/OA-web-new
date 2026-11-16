<script setup lang="ts">
/**
 * 流程表单底部填表说明卡片
 * 对齐样板：docs/visual-baseline/controller-prototype/index.html:118
 * 样式对齐：styles.css:12,53 .form-instructions
 */
</script>

<template>
  <section class="form-instructions">
    <el-icon class="instructions-icon">
      <svg viewBox="0 0 1024 1024">
        <path
          fill="currentColor"
          d="M512 64a448 448 0 1 1 0 896 448 448 0 0 1 0-896m0 832a384 384 0 0 0 0-768 384 384 0 0 0 0 768m-48-288h96v96h-96zm0-352h96v256h-96z"
        />
      </svg>
    </el-icon>
    <div class="instructions-body">
      <strong>填写说明</strong>
      <slot />
    </div>
  </section>
</template>

<style scoped lang="scss">
.form-instructions {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  background: var(--form-instructions-bg);
  padding: 17px 27px;
  border-radius: 0 0 var(--radius-card) var(--radius-card);
  font-size: var(--font-size-mini);
  color: var(--form-instructions-text);
  line-height: 1.9;

  .instructions-icon {
    font-size: var(--font-size-base-fixed);
    margin-top: 3px;
    color: var(--form-instructions-icon);
    flex: none;
  }

  .instructions-body {
    flex: 1;
    min-width: 0;

    strong {
      font-size: var(--font-size-small);
      display: block;
      color: var(--form-instructions-title);
      font-weight: 500;
      margin-bottom: 2px;
    }
  }
}
</style>
