<script setup lang="ts">
/**
 * 流程表单右侧粘性填写导航与进度条（方向 ① 澄空升级）
 * 依据：opus-design-system-spec.md §5.5
 * 兼容：sectionStatus 为可选 prop；未传入时自动退化为经典锚点导航与滚动高亮。
 */

import { computed } from 'vue'
import type { FlowSectionItem, FlowSectionStatus, FlowSectionStatusMap } from '../types'

const props = withDefaults(
  defineProps<{
    sections?: FlowSectionItem[]
    activeId?: string
    /** 可选分节状态映射（done / todo / optional） */
    sectionStatus?: FlowSectionStatusMap
    /** 只读查看态：标题切换为「章节导航」并隐藏底部必填提示 */
    readonly?: boolean
  }>(),
  {
    sections: () => [],
    activeId: '',
    sectionStatus: undefined,
    readonly: false
  }
)

defineEmits<{
  (e: 'select', id: string): void
}>()

const hasProgress = computed(() => {
  if (!props.sectionStatus) return false
  return props.sections.some((sec) => {
    const st = props.sectionStatus?.[sec.id]
    return st === 'done' || st === 'todo'
  })
})

const progressPercent = computed(() => {
  if (!hasProgress.value || !props.sectionStatus) return 0
  const tracked = props.sections.filter((sec) => {
    const st = props.sectionStatus?.[sec.id]
    return st === 'done' || st === 'todo'
  })
  if (tracked.length === 0) return 0
  const doneCount = tracked.filter((sec) => props.sectionStatus?.[sec.id] === 'done').length
  return Math.round((doneCount / tracked.length) * 100)
})

function getStatus(id: string): FlowSectionStatus | undefined {
  return props.sectionStatus?.[id]
}

function getStatusHint(id: string): string {
  const status = getStatus(id)
  if (status === 'done') return '已完成'
  if (status === 'optional') return '选填'
  return ''
}
</script>

<template>
  <aside
    v-if="props.sections.length > 0"
    class="form-rail"
    :aria-label="props.readonly ? '章节导航' : '填写导航'"
  >
    <div class="card form-index">
      <!-- 进度头部（仅当传入 sectionStatus 时展示百分比与渐变进度条） -->
      <div v-if="hasProgress" class="progress-header">
        <div class="progress-title-row">
          <span class="form-index-title">填写进度</span>
          <strong class="progress-percent oa-num">{{ progressPercent }}%</strong>
        </div>
        <div class="progress-track">
          <i class="progress-fill" :style="{ width: `${progressPercent}%` }" />
        </div>
      </div>
      <span v-else class="form-index-title simple-title">
        {{ props.readonly ? '章节导航' : '填写导航' }}
      </span>

      <nav class="step-nav">
        <a
          v-for="sec in props.sections"
          :key="sec.id"
          :href="'#' + sec.id"
          class="step-link"
          :class="{
            active: props.activeId === sec.id,
            'is-done': getStatus(sec.id) === 'done',
            'is-optional': getStatus(sec.id) === 'optional'
          }"
          @click.prevent="$emit('select', sec.id)"
        >
          <span class="step-dot" aria-hidden="true">
            <svg
              v-if="getStatus(sec.id) === 'done'"
              class="dot-check"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              stroke-width="2.6"
            >
              <path d="M3.5 8.5l3 3 6-6.5" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
            <em v-else>{{ sec.number }}</em>
          </span>
          <span class="step-label">{{ sec.title }}</span>
          <small v-if="getStatusHint(sec.id)" class="step-state">
            {{ getStatusHint(sec.id) }}
          </small>
        </a>
      </nav>

      <div v-if="!props.readonly" class="form-index-note">
        <svg
          class="note-icon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="9" />
          <line x1="12" y1="11" x2="12" y2="16" stroke-linecap="round" />
          <line x1="12" y1="8" x2="12.01" y2="8" stroke-linecap="round" />
        </svg>
        <p>标记 <span class="required">*</span> 的项目为必填项。<br />提交前请确认信息完整。</p>
      </div>
    </div>
  </aside>
</template>

<style scoped lang="scss">
.form-rail {
  position: sticky;
  top: 84px;
}

.form-index {
  padding: 16px 14px;
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  background: var(--card);
  box-shadow: var(--shadow-base);
}

.progress-header {
  padding: 2px 4px 12px;
}

.progress-title-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 8px;
}

.form-index-title {
  font-family: var(--font-family-head);
  font-size: var(--font-size-small);
  font-weight: 600;
  color: var(--form-index-title);

  &.simple-title {
    display: block;
    padding: 0 6px 10px;
  }
}

.progress-percent {
  font-size: 20px;
  font-weight: 600;
  line-height: 1;
  color: var(--blue);
}

.progress-track {
  height: 6px;
  border-radius: 3px;
  background: var(--surface-2);
  overflow: hidden;
}

.progress-fill {
  display: block;
  height: 100%;
  border-radius: 3px;
  background: var(--primary-gradient);
  transition: width var(--motion-slow) var(--ease-out);
}

.step-nav {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.step-link {
  position: relative;
  padding: 9px 10px;
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: var(--font-size-caption);
  color: var(--form-index-text);
  border-radius: var(--radius-button);
  text-decoration: none;
  transition:
    background var(--motion-fast) var(--ease-standard),
    color var(--motion-fast) var(--ease-standard);

  &:not(:last-child)::after {
    content: '';
    position: absolute;
    left: 20px;
    top: 32px;
    height: 14px;
    width: 1.5px;
    background: var(--line);
    transition: background var(--motion-slow) var(--ease-standard);
  }

  &.is-done:not(:last-child)::after {
    background: var(--green);
  }

  &:hover {
    background: var(--form-index-hover-bg);
  }

  &.active {
    color: var(--form-index-active-text);
    background: var(--form-index-active-bg);
    font-weight: 600;

    .step-dot {
      border-color: var(--blue);
      color: var(--blue);
      transform: scale(1.1);
    }
  }

  &.is-done {
    .step-dot {
      background: var(--green);
      border-color: var(--green);
      color: var(--on-primary);
    }
  }
}

.step-dot {
  position: relative;
  z-index: 1;
  width: 22px;
  height: 22px;
  flex: none;
  border-radius: 50%;
  display: grid;
  place-items: center;
  border: 1.5px solid var(--line-strong);
  background: var(--card);
  font-family: var(--font-family-num);
  font-size: 11px;
  font-weight: 700;
  color: var(--muted);
  transition:
    background var(--motion-base) var(--ease-standard),
    border-color var(--motion-base) var(--ease-standard),
    color var(--motion-base) var(--ease-standard),
    transform var(--motion-slow) var(--ease-spring);

  em {
    font-style: normal;
  }

  .dot-check {
    width: 12px;
    height: 12px;
  }
}

.step-label {
  flex: 1;
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.step-state {
  margin-left: auto;
  font-size: 11px;
  color: var(--muted);
  font-weight: 400;
  flex-shrink: 0;
}

.form-index-note {
  border-top: 1px solid var(--line-soft);
  padding: 14px 4px 2px;
  margin-top: 12px;
  color: var(--form-index-note);
  font-size: var(--font-size-mini);
  line-height: 1.75;
  display: flex;
  gap: 8px;

  .note-icon {
    width: 15px;
    height: 15px;
    margin-top: 3px;
    flex: none;
    color: var(--blue);
  }

  p {
    margin: 0;
  }
}

.required {
  color: var(--field-error-text);
  font-weight: 700;
}

@media (max-width: 1080px) {
  .form-rail {
    display: none;
  }
}
</style>
