<script setup lang="ts">
/**
 * 流程表单分节容器
 * 对齐样板：docs/visual-baseline/controller-prototype/index.html:101-118
 * 样式对齐：styles.css:12,49 .form-section / .section-heading
 */

const props = withDefaults(
  defineProps<{
    id?: string
    number?: string | number
    title: string
    subtitle?: string
  }>(),
  {
    id: undefined,
    number: undefined,
    subtitle: undefined
  }
)
</script>

<template>
  <section :id="props.id" class="form-section">
    <header class="section-heading">
      <span v-if="props.number" class="section-number">
        {{ String(props.number).padStart(2, '0') }}
      </span>
      <div class="heading-content">
        <h2>{{ props.title }}</h2>
        <p v-if="props.subtitle">{{ props.subtitle }}</p>
      </div>
      <div v-if="$slots.extra" class="heading-extra">
        <slot name="extra" />
      </div>
    </header>

    <div class="section-body">
      <slot />
    </div>
  </section>
</template>

<style scoped lang="scss">
.form-section {
  padding: 23px 27px 25px;
  border-bottom: 1px solid var(--table-border);
  scroll-margin-top: 116px;

  &:last-child {
    border-bottom: 0;
  }
}

.section-heading {
  display: flex;
  gap: 10px;
  align-items: flex-start;
  margin-bottom: 19px;
}

.section-number {
  font-size: var(--font-size-mini);
  font-weight: 600;
  letter-spacing: 1px;
  color: var(--section-number);
  line-height: 25px;
  flex: none;
}

.heading-content {
  flex: 1;
  min-width: 0;

  h2 {
    margin: 0;
    font-size: 17px;
    font-weight: 600;
    line-height: 25px;
    color: var(--text);
  }

  p {
    margin: 2px 0 0;
    font-size: var(--font-size-mini);
    color: var(--muted);
    line-height: 1.6;
  }
}

.heading-extra {
  flex: none;
  margin-left: auto;
}

.section-body {
  min-width: 0;
}

@media (max-width: 760px) {
  .form-section {
    padding: 20px 16px;
    scroll-margin-top: 111px;
  }
}
</style>
