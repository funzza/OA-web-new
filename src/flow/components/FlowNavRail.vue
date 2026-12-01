<script setup lang="ts">
/**
 * 流程表单右侧粘性填写导航与进度条（T-0104 / D28）
 * - 去掉挫败感大号「0%」，改用更友好的「已填 / 总必填」（如 0 / 35 必填）及每节「待填 n」微标；
 * - 修复多节同时高亮 bug：严格单一当前节高亮（品牌浅底 + 左侧 2px 品牌竖条），悬停仅灰底；
 * - 内置 Scrollspy 滚动联动，卸载完整清理 listener 与定时器。
 */

import { computed } from 'vue'
import type {
  FlowSectionItem,
  FlowSectionPendingMap,
  FlowSectionStatus,
  FlowSectionStatusMap
} from '../types'
import { useFlowScrollspy } from '../composables/useFlowScrollspy'

const props = withDefaults(
  defineProps<{
    sections?: FlowSectionItem[]
    activeId?: string
    /** 可选分节状态映射（done / todo / optional） */
    sectionStatus?: FlowSectionStatusMap
    /** 可选分节待填数量映射（大于 0 时优先显示「待填 n」微标） */
    sectionPendingCounts?: FlowSectionPendingMap
    /** 可选已填必填项数（与 totalRequired 配合展示「已填 / 总必填」） */
    filledRequired?: number
    /** 可选总必填项数（> 0 时优先按字段粒度展示「已填 / 总必填」） */
    totalRequired?: number
    /** 只读查看态：标题切换为「章节导航」并隐藏底部必填提示 */
    readonly?: boolean
    /** 是否启用滚动联动高亮当前节（默认 true） */
    enableScrollspy?: boolean
  }>(),
  {
    sections: () => [],
    activeId: '',
    sectionStatus: undefined,
    sectionPendingCounts: undefined,
    filledRequired: undefined,
    totalRequired: undefined,
    readonly: false,
    enableScrollspy: true
  }
)

const emit = defineEmits<{
  (e: 'select', id: string): void
  (e: 'activeChange', id: string): void
}>()

const { activeSectionId, lockActiveSection } = useFlowScrollspy({
  sections: () => props.sections,
  externalActiveId: () => props.activeId,
  enabled: () => props.enableScrollspy && props.sections.length > 0,
  onActiveChange: (id) => emit('activeChange', id)
})

const hasExplicitFieldCount = computed(
  () =>
    !props.readonly &&
    typeof props.totalRequired === 'number' &&
    Number.isFinite(props.totalRequired) &&
    props.totalRequired > 0
)

const trackedSections = computed(() => {
  if (!props.sectionStatus || props.readonly) return []
  return props.sections.filter((sec) => {
    const st = props.sectionStatus?.[sec.id]
    return st === 'done' || st === 'todo'
  })
})

const hasProgress = computed(() => hasExplicitFieldCount.value || trackedSections.value.length > 0)

const progressCounts = computed<{ filled: number; total: number }>(() => {
  if (hasExplicitFieldCount.value) {
    const total = Math.max(0, Math.floor(props.totalRequired!))
    const rawFilled =
      typeof props.filledRequired === 'number' && Number.isFinite(props.filledRequired)
        ? Math.floor(props.filledRequired)
        : 0
    return {
      filled: Math.min(total, Math.max(0, rawFilled)),
      total
    }
  }
  const total = trackedSections.value.length
  const filled = trackedSections.value.filter(
    (sec) => props.sectionStatus?.[sec.id] === 'done'
  ).length
  return { filled, total }
})

const progressBarWidth = computed(() => {
  const { filled, total } = progressCounts.value
  if (total <= 0) return 0
  return Math.min(100, Math.round((filled / total) * 100))
})

const progressLabel = computed(() => {
  const { filled, total } = progressCounts.value
  return `${filled} / ${total} 必填`
})

function getStatus(id: string): FlowSectionStatus | undefined {
  return props.sectionStatus?.[id]
}

function getPendingCount(id: string): number {
  if (props.readonly) return 0
  const count = props.sectionPendingCounts?.[id]
  return typeof count === 'number' && Number.isFinite(count) && count > 0 ? Math.floor(count) : 0
}

function getStatusHint(id: string): string {
  const pending = getPendingCount(id)
  if (pending > 0) return `待填 ${pending}`
  const status = getStatus(id)
  if (status === 'done') return '已完成'
  if (status === 'optional') return '选填'
  return ''
}

function handleSelect(id: string): void {
  lockActiveSection(id)
  emit('select', id)
}
</script>

<template>
  <aside
    v-if="props.sections.length > 0"
    class="form-rail"
    :aria-label="props.readonly ? '章节导航' : '填写导航'"
  >
    <div class="card form-index">
      <!-- 进度头部（展示友好「已填 / 总必填」，告别挫败感大号 0%） -->
      <div v-if="hasProgress" class="progress-header">
        <div class="progress-title-row">
          <span class="form-index-title">填写进度</span>
          <strong class="progress-count oa-num">{{ progressLabel }}</strong>
        </div>
        <div class="progress-track">
          <i class="progress-fill" :style="{ width: `${progressBarWidth}%` }" />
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
            active: activeSectionId === sec.id,
            'is-done': getStatus(sec.id) === 'done' && getPendingCount(sec.id) === 0,
            'is-optional': getStatus(sec.id) === 'optional'
          }"
          :aria-current="activeSectionId === sec.id ? 'step' : undefined"
          @click.prevent="handleSelect(sec.id)"
        >
          <span class="step-dot" aria-hidden="true">
            <svg
              v-if="getStatus(sec.id) === 'done' && getPendingCount(sec.id) === 0"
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
          <small
            v-if="getStatusHint(sec.id)"
            class="step-state"
            :class="{ 'is-pending': getPendingCount(sec.id) > 0 }"
          >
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
  gap: 8px;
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

.progress-count {
  font-size: var(--font-size-caption);
  font-weight: 600;
  line-height: 1.2;
  color: var(--blue);
  white-space: nowrap;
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
  padding: 9px 10px 9px 12px;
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
    left: 22px;
    top: 32px;
    height: 14px;
    width: 1.5px;
    background: var(--line);
    transition: background var(--motion-slow) var(--ease-standard);
  }

  &.is-done:not(:last-child)::after {
    background: var(--green);
  }

  &:hover:not(.active) {
    background: var(--form-index-hover-bg);
  }

  &.active {
    color: var(--form-index-active-text);
    background: var(--form-index-active-bg);
    font-weight: 600;

    &::before {
      content: '';
      position: absolute;
      left: 0;
      top: 7px;
      bottom: 7px;
      width: 2px;
      border-radius: 2px;
      background: var(--blue);
    }

    .step-dot {
      border-color: var(--blue);
      color: var(--blue);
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
    color var(--motion-base) var(--ease-standard);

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
  font-weight: 500;
  flex-shrink: 0;

  &.is-pending {
    padding: 1px 6px;
    border-radius: 999px;
    color: var(--warn);
    background: var(--warn-soft);
    font-weight: 600;
  }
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
