<script setup lang="ts">
/**
 * PC 端零改后端「双模式一键报错 + 优化建议」弹窗（T-0074 / T-0102 去工单化精修）
 * - 顶部亲和副标题 + 3×2 匀称快捷标签网格；
 * - 工程字数指标折叠收进「查看诊断详情」展开区内，保持 1800 字符硬截断与脱敏零回退；
 * - 支持 initialMode / contextHint / flowContext（含 flowName / nodeName）自动编入脱敏诊断预览。
 */

import { computed, getCurrentInstance, watch } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import { submitFeedbackApi } from '@/api/msg'
import { formatDiagnosticErrorLine, type FeedbackMode } from '@/core/feedback'
import { getCurrentPathname } from '@/core/platform/navigation'
import { useFeedbackForm, type FeedbackDialogFlowContext } from './useFeedbackForm'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    initialMode?: FeedbackMode
    routePath?: string
    /** 异常或页面上下文提示（如 OaErrorState 透传的错误摘要） */
    contextHint?: string
    /** 流程上下文（兼容 flowTitle 与 flowName / nodeName） */
    flowContext?: FeedbackDialogFlowContext
  }>(),
  {
    initialMode: 'bug',
    routePath: '',
    contextHint: '',
    flowContext: undefined
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'submitted', payload: { msgId: number | string; mode: FeedbackMode }): void
}>()

const instance = getCurrentInstance()
const router = useRouter()

function extractRoutePathFromGlobal(raw: unknown): string {
  if (!raw || typeof raw !== 'object' || !('path' in raw)) {
    return ''
  }
  const pathValue = (raw as { path?: unknown }).path
  return typeof pathValue === 'string' ? pathValue : ''
}

const resolvedRoutePath = computed<string>(() => {
  if (props.routePath && props.routePath.trim()) {
    return props.routePath
  }
  const globalRoute = extractRoutePathFromGlobal(
    instance?.appContext.config.globalProperties.$route
  )
  if (globalRoute) {
    return globalRoute
  }
  // T-0082 收口：兜底路径经平台导航桥解析，阻断受限运行环境下的本地物理路径泄露
  return getCurrentPathname(router)
})

const {
  bugTags,
  maxLength,
  form,
  submitting,
  showDiagnosticsDetail,
  environmentSnapshot,
  sanitizedContextHint,
  isBugMode,
  canSubmit,
  flowContextSummary,
  previewPayload,
  payloadLength,
  setMode,
  toggleTag,
  resetForm
} = useFeedbackForm(props.initialMode)

watch(
  () => props.modelValue,
  (visible) => {
    if (visible) {
      resetForm(props.initialMode, {
        routePath: resolvedRoutePath.value,
        flowContext: props.flowContext,
        contextHint: props.contextHint
      })
    }
  },
  { immediate: true }
)

const dialogTitle = computed<string>(() => {
  return isBugMode.value ? '反馈与建议' : '提交优化建议'
})

const dialogSubtitle = computed<string>(() => {
  if (isBugMode.value) {
    return '遇到异常可直接点选下方标签，系统将附带脱敏现场信息协助快速排查'
  }
  return '欢迎分享使用体验与改进想法，帮助我们把系统打磨得更顺手'
})

const confirmButtonText = computed<string>(() => {
  if (submitting.value) {
    return '提交中...'
  }
  return isBugMode.value ? '一键上报' : '提交建议'
})

const textareaPlaceholder = computed<string>(() => {
  if (isBugMode.value) {
    return '可选：补充异常现象或操作步骤（仅勾选上方标签即可直接上报）'
  }
  return '请输入您对页面布局、操作流程或功能的优化建议...'
})

function isBusinessError(err: unknown): boolean {
  return err instanceof Error && err.name === 'BusinessError'
}

async function handleSubmit(): Promise<void> {
  if (submitting.value) {
    return
  }

  if (!canSubmit.value) {
    ElMessage.warning(
      isBugMode.value ? '请至少勾选一个问题标签或填写问题描述' : '请先输入您的优化建议内容'
    )
    return
  }

  submitting.value = true
  try {
    const msgDetail = previewPayload.value
    const msgId = await submitFeedbackApi({ msgDetail })
    ElMessage.success(
      isBugMode.value ? '问题已上报给管理员，感谢您的反馈' : '建议已提交，感谢您的宝贵意见'
    )
    emit('submitted', { msgId, mode: form.mode })
    emit('update:modelValue', false)
  } catch (err: unknown) {
    if (!isBusinessError(err)) {
      const msg = err instanceof Error && err.message ? err.message : '提交失败，请稍后重试'
      ElMessage.error(msg)
    }
  } finally {
    submitting.value = false
  }
}

function handleVisibleChange(val: boolean): void {
  if (!val && submitting.value) {
    return
  }
  emit('update:modelValue', val)
}

function handleCancel(): void {
  handleVisibleChange(false)
}
</script>

<template>
  <OaDialog
    :model-value="props.modelValue"
    :title="dialogTitle"
    :subtitle="dialogSubtitle"
    size="md"
    :confirm-text="confirmButtonText"
    cancel-text="取消"
    :confirm-loading="submitting"
    @update:model-value="handleVisibleChange"
    @confirm="handleSubmit"
    @cancel="handleCancel"
  >
    <div class="feedback-body">
      <!-- 双模式切换栏 -->
      <div class="mode-switch" role="tablist" aria-label="反馈类型">
        <button
          type="button"
          role="tab"
          class="mode-tab"
          :class="{ 'is-active': isBugMode }"
          :aria-selected="isBugMode"
          data-mode="bug"
          @click="setMode('bug')"
        >
          问题报错
        </button>
        <button
          type="button"
          role="tab"
          class="mode-tab"
          :class="{ 'is-active': !isBugMode }"
          :aria-selected="!isBugMode"
          data-mode="suggestion"
          @click="setMode('suggestion')"
        >
          优化建议
        </button>
      </div>

      <!-- 问题报错模式：3×2 匀称网格快捷标签 -->
      <div v-if="isBugMode" class="field-group">
        <div class="field-label">
          <span>常见问题</span>
          <span class="field-hint">可多选，直接点选即可上报</span>
        </div>
        <div class="tag-list">
          <button
            v-for="tag in bugTags"
            :key="tag"
            type="button"
            class="quick-tag"
            :class="{ 'is-selected': form.selectedTags.includes(tag) }"
            :aria-pressed="form.selectedTags.includes(tag)"
            @click="toggleTag(tag)"
          >
            {{ tag }}
          </button>
        </div>
      </div>

      <!-- 正文描述输入（主界面隐藏工程字数压迫感，保留安全输入上限与提交脱敏截断） -->
      <div class="field-group">
        <label for="feedback-content-input" class="field-label">
          <span>{{ isBugMode ? '补充说明（选填）' : '建议内容（必填）' }}</span>
          <span class="field-hint">
            {{
              isBugMode ? '提交内容将自动脱敏并直达管理员' : '默认不附带报错诊断栈，畅所欲言即可'
            }}
          </span>
        </label>
        <el-input
          id="feedback-content-input"
          v-model="form.content"
          type="textarea"
          :rows="4"
          :maxlength="1000"
          :show-word-limit="form.content.length >= 800"
          :placeholder="textareaPlaceholder"
        />
      </div>

      <!-- 问题报错模式：可视化脱敏现场诊断开关与折叠详情 -->
      <div v-if="isBugMode" class="diagnostics-card">
        <div class="diagnostics-header">
          <div class="diagnostics-toggle">
            <el-switch
              v-model="form.includeDiagnostics"
              size="small"
              aria-label="附带脱敏现场诊断上下文"
            />
            <span>附带脱敏现场诊断信息（不含密码与令牌）</span>
          </div>
          <el-button
            v-if="form.includeDiagnostics"
            link
            type="primary"
            size="small"
            class="toggle-diag-detail-btn"
            @click="showDiagnosticsDetail = !showDiagnosticsDetail"
          >
            {{ showDiagnosticsDetail ? '收起诊断详情' : '查看诊断详情' }}
          </el-button>
        </div>

        <div v-if="form.includeDiagnostics && showDiagnosticsDetail" class="diagnostics-detail">
          <div class="diag-row">
            <span class="diag-key">来源路由：</span>
            <span class="diag-val">{{ environmentSnapshot.routePath }}</span>
          </div>
          <div class="diag-row">
            <span class="diag-key">灰度路径：</span>
            <span class="diag-val">
              {{ environmentSnapshot.isGrayNext ? '是 (/next/)' : '否 (/)' }}
            </span>
          </div>
          <div class="diag-row">
            <span class="diag-key">浏览器信息：</span>
            <span class="diag-val">
              {{ environmentSnapshot.userAgentBrief }}（{{ environmentSnapshot.viewport }}）
            </span>
          </div>
          <div v-if="flowContextSummary" class="diag-row">
            <span class="diag-key">流程上下文：</span>
            <span class="diag-val">{{ flowContextSummary }}</span>
          </div>
          <div v-if="sanitizedContextHint" class="diag-row">
            <span class="diag-key">异常上下文：</span>
            <span class="diag-val">{{ sanitizedContextHint }}</span>
          </div>
          <div class="diag-row">
            <span class="diag-key">近期报错：</span>
            <div class="diag-val">
              <span v-if="environmentSnapshot.recentErrors.length === 0">无近期异常记录</span>
              <ul v-else class="diag-errors">
                <li
                  v-for="(item, idx) in environmentSnapshot.recentErrors"
                  :key="`${item.timestamp}-${idx}`"
                >
                  {{ formatDiagnosticErrorLine(item) }}
                </li>
              </ul>
            </div>
          </div>
          <div class="diag-row diag-meta-row">
            <span class="diag-key">预计上报长度：</span>
            <span class="diag-val">{{ payloadLength }} / {{ maxLength }}</span>
          </div>
        </div>
      </div>
    </div>
  </OaDialog>
</template>

<style scoped lang="scss" src="./feedback-dialog.scss"></style>
