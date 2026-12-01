<script setup lang="ts">
/**
 * 通用错误与缺参引导态组件（D28 / P0-8 公共基座）
 * 约束：
 * - 采用 currentColor 简洁线性 SVG 插图，双主题自动协调，零硬编码色值；
 * - 点击「一键报错 / 反馈」触发跨层 CustomEvent('oa:open-feedback')，兼容 SSR/JSDOM。
 */
import { computed } from 'vue'
import { ArrowLeft, ChatDotRound, RefreshRight } from '@element-plus/icons-vue'

export type OaErrorStateVariant = 'error' | 'missing-param'

export interface OaOpenFeedbackEventDetail {
  mode: 'bug'
  contextHint: string
}

const props = withDefaults(
  defineProps<{
    /** 视觉与文案变体：error（加载失败）| missing-param（缺少单据参数） */
    variant?: OaErrorStateVariant
    /** 自定义标题（缺省按 variant 自动提供） */
    title?: string
    /** 自定义说明文案（缺省按 variant 自动提供） */
    description?: string
    /** 重试按钮文案 */
    retryText?: string
    /** 返回按钮文案 */
    backText?: string
    /** 是否展示重试按钮（缺省：error 为 true，missing-param 为 false） */
    showRetry?: boolean
    /** 是否展示返回按钮（缺省：missing-param 为 true，error 为 false） */
    showBack?: boolean
    /** 是否展示一键报错/反馈按钮（缺省：error 为 true，missing-param 为 false） */
    showFeedback?: boolean
    /** 透传给全局反馈弹窗的脱敏错误上下文摘要 */
    contextHint?: string
  }>(),
  {
    variant: 'error',
    title: undefined,
    description: undefined,
    retryText: '重试',
    backText: '返回列表',
    showRetry: undefined,
    showBack: undefined,
    showFeedback: undefined,
    contextHint: ''
  }
)

const emit = defineEmits<{
  (e: 'retry'): void
  (e: 'back'): void
  (e: 'feedback', detail: OaOpenFeedbackEventDetail): void
}>()

const isMissingParam = computed<boolean>(() => props.variant === 'missing-param')

const resolvedTitle = computed<string>(() => {
  if (props.title !== undefined && props.title.trim() !== '') {
    return props.title.trim()
  }
  return isMissingParam.value ? '缺少单据参数' : '数据加载失败'
})

const resolvedDescription = computed<string>(() => {
  if (props.description !== undefined && props.description.trim() !== '') {
    return props.description.trim()
  }
  return isMissingParam.value
    ? '当前页面缺少必要的业务参数，请从列表页重新进入'
    : '服务暂时开小差，请稍后重试或一键反馈给管理员'
})

const shouldShowRetry = computed<boolean>(() => {
  if (props.showRetry !== undefined) return props.showRetry
  return !isMissingParam.value
})

const shouldShowBack = computed<boolean>(() => {
  if (props.showBack !== undefined) return props.showBack
  return isMissingParam.value
})

const shouldShowFeedback = computed<boolean>(() => {
  if (props.showFeedback !== undefined) return props.showFeedback
  return !isMissingParam.value
})

function handleRetry(): void {
  emit('retry')
}

function handleBack(): void {
  emit('back')
}

function handleFeedback(): void {
  const hint = props.contextHint.trim() || resolvedDescription.value
  const detail: OaOpenFeedbackEventDetail = {
    mode: 'bug',
    contextHint: hint
  }
  if (typeof window !== 'undefined' && typeof CustomEvent !== 'undefined') {
    window.dispatchEvent(new CustomEvent<OaOpenFeedbackEventDetail>('oa:open-feedback', { detail }))
  }
  emit('feedback', detail)
}
</script>

<template>
  <div class="oa-error-state" :class="`is-${props.variant}`" role="status" aria-live="polite">
    <div class="error-illustration" aria-hidden="true">
      <svg
        v-if="isMissingParam"
        viewBox="0 0 64 56"
        fill="none"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <path d="M16 8h22l10 10v30a4 4 0 0 1-4 4H16a4 4 0 0 1-4-4V12a4 4 0 0 1 4-4z" />
        <path d="M38 8v10h10" />
        <circle cx="30" cy="31" r="7" />
        <path d="M35.2 36.2 40 41" />
        <path d="M28 29.2a2.2 2.2 0 1 1 2.9 2.1c-.6.2-.9.6-.9 1.2" />
      </svg>
      <svg
        v-else
        viewBox="0 0 64 56"
        fill="none"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <path d="M18 42h28a10 10 0 0 0 1.4-19.9A13 13 0 0 0 22.8 18 11 11 0 0 0 18 42z" />
        <path d="M32 23v9" />
        <circle cx="32" cy="36.5" r="0.9" fill="currentColor" />
      </svg>
    </div>

    <h3 class="error-title">{{ resolvedTitle }}</h3>
    <p class="error-description">
      <slot name="description">{{ resolvedDescription }}</slot>
    </p>

    <div
      v-if="shouldShowRetry || shouldShowBack || shouldShowFeedback || $slots.actions"
      class="error-actions"
    >
      <el-button
        v-if="shouldShowRetry"
        type="primary"
        class="error-action-btn retry-btn"
        @click="handleRetry"
      >
        <el-icon><RefreshRight /></el-icon>
        <span>{{ props.retryText }}</span>
      </el-button>

      <el-button
        v-if="shouldShowBack"
        :type="shouldShowRetry ? 'default' : 'primary'"
        class="error-action-btn back-btn"
        @click="handleBack"
      >
        <el-icon><ArrowLeft /></el-icon>
        <span>{{ props.backText }}</span>
      </el-button>

      <el-button
        v-if="shouldShowFeedback"
        class="error-action-btn feedback-btn"
        @click="handleFeedback"
      >
        <el-icon><ChatDotRound /></el-icon>
        <span>一键报错 / 反馈</span>
      </el-button>

      <slot name="actions" />
    </div>
  </div>
</template>

<style scoped lang="scss">
.oa-error-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 40px 24px;
  gap: 10px;
}

.error-illustration {
  width: 68px;
  height: 60px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--radius-card);
  margin-bottom: 4px;

  svg {
    width: 48px;
    height: 42px;
    display: block;
  }
}

.is-error .error-illustration {
  background-color: var(--red-soft);
  color: var(--red);
  border: 1px solid var(--red-light-8);
}

.is-missing-param .error-illustration {
  background-color: var(--blue-pale);
  color: var(--blue);
  border: 1px solid var(--blue-light-8);
}

.error-title {
  margin: 0;
  font-size: var(--font-size-medium);
  font-weight: 600;
  color: var(--text);
  line-height: 1.4;
}

.error-description {
  margin: 0;
  max-width: 440px;
  font-size: var(--font-size-small);
  color: var(--muted);
  line-height: 1.6;
}

.error-actions {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 8px;
}

.error-action-btn {
  min-height: 36px;
  border-radius: var(--radius-button);
}

.feedback-btn {
  border-color: var(--input-border);
  color: var(--text-2);

  &:hover {
    border-color: var(--input-border-hover);
    color: var(--blue);
    background-color: var(--blue-pale);
  }
}
</style>
