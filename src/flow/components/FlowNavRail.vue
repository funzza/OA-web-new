<script setup lang="ts">
/**
 * 流程表单右侧粘性填写导航栏
 * 对齐样板：docs/visual-baseline/controller-prototype/index.html:120
 * 样式对齐：styles.css:12,54 .form-rail / .form-index
 */

import type { FlowSectionItem } from '../types'

const props = withDefaults(
  defineProps<{
    sections?: FlowSectionItem[]
    activeId?: string
  }>(),
  {
    sections: () => [],
    activeId: ''
  }
)

defineEmits<{
  (e: 'select', id: string): void
}>()
</script>

<template>
  <aside v-if="props.sections.length > 0" class="form-rail" aria-label="填写导航">
    <div class="card form-index">
      <span class="form-index-title">填写导航</span>
      <nav>
        <a
          v-for="sec in props.sections"
          :key="sec.id"
          :href="'#' + sec.id"
          :class="{ active: props.activeId === sec.id }"
          @click.prevent="$emit('select', sec.id)"
        >
          <span>{{ sec.number }}</span>
          {{ sec.title }}
        </a>
      </nav>
      <div class="form-index-note">
        <el-icon class="note-icon">
          <svg viewBox="0 0 1024 1024">
            <path
              fill="currentColor"
              d="M512 64a448 448 0 1 1 0 896 448 448 0 0 1 0-896m0 832a384 384 0 0 0 0-768 384 384 0 0 0 0 768m-48-288h96v96h-96zm0-352h96v256h-96z"
            />
          </svg>
        </el-icon>
        <p>标记 <span class="required">*</span> 的项目为必填项。<br />提交前请确认信息完整。</p>
      </div>
    </div>
  </aside>
</template>

<style scoped lang="scss">
.form-rail {
  position: sticky;
  top: 117px;
}

.form-index {
  padding: 17px 14px;
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  background: var(--card);

  .form-index-title {
    font-size: var(--font-size-small);
    display: block;
    color: var(--form-index-title);
    padding-left: 7px;
    margin-bottom: 12px;
    font-weight: 500;
  }

  nav {
    display: grid;
    gap: 4px;

    a {
      padding: 9px 7px;
      display: flex;
      align-items: center;
      gap: 9px;
      font-size: var(--font-size-small);
      color: var(--form-index-text);
      border-radius: var(--radius-button);
      border-left: 2px solid transparent;
      text-decoration: none;

      > span {
        font-size: var(--font-size-mini);
        color: var(--form-index-note);
      }

      &:hover {
        background: var(--form-index-hover-bg);
      }

      &.active {
        color: var(--form-index-active-text);
        background: var(--form-index-active-bg);
        border-left-color: var(--form-index-active-text);

        > span {
          color: var(--form-index-active-sub);
        }
      }
    }
  }

  .form-index-note {
    border-top: 1px solid var(--line);
    padding: 15px 6px 1px;
    margin-top: 13px;
    color: var(--form-index-note);
    font-size: var(--font-size-mini);
    line-height: 1.9;
    display: flex;
    gap: 6px;

    .note-icon {
      font-size: var(--font-size-small);
      margin-top: 3px;
      flex: none;
    }

    p {
      margin: 0;
    }
  }
}

.required {
  color: var(--field-error-text);
}

@media (max-width: 760px) {
  .form-rail {
    display: none;
  }
}
</style>
