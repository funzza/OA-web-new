<script setup lang="ts">
/**
 * 流程表单底部吸底玻璃审批动作栏（T-0104 / D28 标杆升级）
 * 契约：
 * - 六状态量 useFlowState 与全部按钮显隐逻辑零改动；
 * - 左侧缺项提示区新增「定位下一项必填 →」轻按钮（支持内置自动定位或 @locate-next-required 覆盖）；
 * - 右侧权重重排与安全隔离：次要工具幽灵态 ｜ 细分隔线 ｜ 危险/撤销中性次按钮（悬停变红，距主按钮 >= 24px）｜ 保存描边按钮 ｜ 唯一主蓝按钮最右；
 * - 严守 DEF-P3-004：本组件及祖先绝不引入 transform / filter / will-change。
 */

import { computed, getCurrentInstance, useSlots } from 'vue'
import type { FlowActionVisibility } from '../types'
import { locateNextRequiredField } from '../utils/locateNextRequired'

const props = withDefaults(
  defineProps<{
    actions: FlowActionVisibility
    submitting?: boolean
    saveHint?: string
    /** 显式控制「定位下一项必填 →」轻按钮显隐；未传时在可编辑态（showSave 或 showSubmit）自动展示 */
    showLocateRequired?: boolean
    /** 是否在 H5 窄屏操作区保留轻量反馈入口（桌面端隐藏，走顶栏全局反馈胶囊） */
    showMobileFeedback?: boolean
  }>(),
  {
    submitting: false,
    saveHint: '填写完成后，可保存或提交申请。',
    showLocateRequired: undefined,
    showMobileFeedback: false
  }
)

const emit = defineEmits<{
  (e: 'save'): void
  (e: 'submit'): void
  (e: 'finishProc'): void
  (e: 'backDirect'): void
  (e: 'recall'): void
  (e: 'cancel'): void
  (e: 'print'): void
  (e: 'locateNextRequired'): void
  (e: 'openFeedback'): void
}>()

const slots = useSlots()
const instance = getCurrentInstance()

const canShowLocateRequired = computed(() => {
  if (props.showLocateRequired !== undefined) return props.showLocateRequired
  return Boolean(props.actions.showSave || props.actions.showSubmit)
})

const hasToolGroup = computed(() => Boolean(props.actions.showPrint || slots['extra-actions-left']))

const hasDangerGroup = computed(() =>
  Boolean(props.actions.showRecall || props.actions.showCancel || props.actions.showBackDirect)
)

const hasPrimaryGroup = computed(() =>
  Boolean(
    props.actions.showSave ||
    props.actions.showSubmit ||
    props.actions.showFinishProc ||
    slots['extra-actions']
  )
)

const showToolsDivider = computed(
  () => hasToolGroup.value && (hasDangerGroup.value || hasPrimaryGroup.value)
)

function handleLocateNextRequired(): void {
  const vnodeProps = instance?.vnode.props
  const hasExternalListener = Boolean(
    vnodeProps &&
    (typeof vnodeProps.onLocateNextRequired === 'function' ||
      typeof vnodeProps['onLocate-next-required'] === 'function')
  )
  emit('locateNextRequired')
  if (!hasExternalListener) {
    locateNextRequiredField()
  }
}
</script>

<template>
  <footer class="form-actionbar print-none">
    <div class="action-hint">
      <svg
        class="hint-icon"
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
      <span class="hint-text">{{ props.saveHint }}</span>
      <button
        v-if="canShowLocateRequired"
        type="button"
        class="locate-required-btn"
        @click="handleLocateNextRequired"
      >
        定位下一项必填 →
      </button>
    </div>

    <div class="form-actions">
      <!-- 1. 次要工具按钮（幽灵态） -->
      <div v-if="hasToolGroup" class="action-group action-group-tools">
        <slot name="extra-actions-left" />
        <el-button
          v-if="props.actions.showPrint"
          text
          class="action-btn-ghost action-btn-print"
          @click="$emit('print')"
        >
          打印
        </el-button>
      </div>

      <!-- 2. 细分隔线 -->
      <span v-if="showToolsDivider" class="action-divider" aria-hidden="true" />

      <!-- 3. 危险 / 撤销 / 退回组（中性次按钮，仅悬停变红；与主按钮隔离 >= 24px） -->
      <div v-if="hasDangerGroup" class="action-group action-group-danger">
        <el-button
          v-if="props.actions.showRecall"
          class="action-btn-neutral-danger action-btn-recall"
          :disabled="props.submitting"
          @click="$emit('recall')"
        >
          撤回
        </el-button>

        <el-button
          v-if="props.actions.showBackDirect"
          class="action-btn-neutral-danger action-btn-back"
          :disabled="props.submitting"
          @click="$emit('backDirect')"
        >
          回退
        </el-button>

        <el-button
          v-if="props.actions.showCancel"
          class="action-btn-neutral-danger action-btn-cancel"
          :disabled="props.submitting"
          @click="$emit('cancel')"
        >
          撤销
        </el-button>
      </div>

      <!-- 4. 主操作组（保存默认描边按钮 + 提交/审批唯一实心主蓝按钮置最右） -->
      <div v-if="hasPrimaryGroup" class="action-group action-group-primary">
        <el-button
          v-if="props.actions.showSave"
          class="button-secondary btn-save"
          :disabled="props.submitting"
          @click="$emit('save')"
        >
          保存
        </el-button>

        <el-button
          v-if="props.actions.showSubmit"
          type="primary"
          class="button-primary btn-submit"
          :loading="props.submitting"
          @click="$emit('submit')"
        >
          提交申请
        </el-button>

        <el-button
          v-if="props.actions.showFinishProc"
          type="primary"
          class="button-primary btn-finish-proc"
          :loading="props.submitting"
          @click="$emit('finishProc')"
        >
          提交
        </el-button>

        <slot name="extra-actions" />
      </div>

      <!-- H5 窄屏轻量反馈入口（桌面端隐藏，经 oa:open-feedback 唤起全局反馈弹窗） -->
      <button
        v-if="props.showMobileFeedback"
        type="button"
        class="mobile-feedback-btn"
        aria-label="流程问题反馈"
        @click="$emit('openFeedback')"
      >
        反馈
      </button>
    </div>
  </footer>
</template>

<style scoped lang="scss">
.form-actionbar {
  position: fixed;
  left: var(--sidebar-current-width);
  right: 0;
  bottom: 0;
  z-index: 35;
  background: var(--form-actionbar-bg-fallback);
  border-top: 1px solid var(--form-actionbar-border);
  box-shadow: var(--form-actionbar-shadow);
  min-height: 68px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  padding: 12px var(--page-pad);
  padding-right: calc(var(--page-pad) + var(--oa-safe-area-right));
  padding-bottom: calc(12px + var(--oa-safe-area-bottom));
  padding-left: calc(var(--page-pad) + var(--oa-safe-area-left));
  transition: left var(--motion-slow) var(--ease-out);
}

@supports (backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px)) {
  .form-actionbar {
    background: var(--glass-shell-bg);
    border-top-color: var(--glass-shell-border);
    backdrop-filter: var(--glass-blur-shell);
    -webkit-backdrop-filter: var(--glass-blur-shell);
  }
}

.action-hint {
  font-size: var(--font-size-caption);
  color: var(--action-hint-text);
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;

  .hint-icon {
    width: 17px;
    height: 17px;
    flex-shrink: 0;
    color: var(--action-hint-icon);
  }

  .hint-text {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
}

.locate-required-btn {
  flex-shrink: 0;
  border: 0;
  background: var(--blue-pale);
  color: var(--blue);
  font-size: var(--font-size-mini);
  font-weight: 600;
  line-height: 1;
  padding: 6px 10px;
  border-radius: 999px;
  cursor: pointer;
  transition:
    background var(--motion-fast) var(--ease-standard),
    color var(--motion-fast) var(--ease-standard);

  &:hover {
    background: var(--blue-light-8);
    color: var(--blue-hover);
  }
}

.form-actions {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-shrink: 0;
}

.action-group {
  display: inline-flex;
  align-items: center;
  gap: 10px;
}

.action-divider {
  width: 1px;
  height: 20px;
  background: var(--line);
  flex-shrink: 0;
}

/* 危险/撤销组与主操作组间物理间距 >= 24px */
.action-group-danger + .action-group-primary {
  margin-left: 16px;
}

.action-btn-ghost {
  height: 36px;
  padding: 0 12px;
  border-radius: var(--radius-button);
  color: var(--muted);

  &:hover {
    color: var(--text);
    background: var(--surface-2);
  }
}

.action-btn-neutral-danger {
  min-width: 78px;
  height: 38px;
  border-radius: var(--radius-button);
  background: transparent;
  border-color: var(--line-strong);
  color: var(--text-2);
  transition:
    color var(--motion-fast) var(--ease-standard),
    border-color var(--motion-fast) var(--ease-standard),
    background var(--motion-fast) var(--ease-standard);

  &:hover:not(:disabled) {
    color: var(--red);
    border-color: var(--red-light-5);
    background: var(--red-soft);
  }
}

.button-secondary {
  min-width: 92px;
  height: 38px;
  border-radius: var(--radius-button);
  border-color: var(--line-strong);
  color: var(--text-2);

  &:hover {
    border-color: var(--blue);
    color: var(--blue);
    background: var(--blue-pale);
  }
}

.button-primary {
  min-width: 132px;
  height: 38px;
  border-radius: var(--radius-button);
}

.mobile-feedback-btn {
  display: none;
  flex-shrink: 0;
  height: 36px;
  padding: 0 10px;
  border-radius: var(--radius-button);
  border: 1px solid var(--line);
  background: var(--surface-2);
  color: var(--muted);
  font-size: var(--font-size-mini);
  font-weight: 500;
  cursor: pointer;

  &:hover {
    color: var(--blue);
    border-color: var(--blue-light-7);
    background: var(--blue-pale);
  }
}

@media (max-width: 960px) {
  .form-actionbar {
    left: 0;
  }
}

@media (max-width: 760px) {
  .form-actionbar {
    padding: 12px 16px;
    padding-right: calc(16px + var(--oa-safe-area-right));
    padding-bottom: calc(12px + var(--oa-safe-area-bottom));
    padding-left: calc(16px + var(--oa-safe-area-left));
    min-height: 70px;
  }

  .action-hint,
  .action-divider {
    display: none;
  }

  .form-actions {
    width: 100%;
    justify-content: flex-end;
    gap: 8px;
  }

  .action-group-danger + .action-group-primary {
    margin-left: 0;
  }

  .action-group-primary {
    flex: 1;
    justify-content: flex-end;

    .button-secondary,
    .button-primary {
      min-width: 0;
      flex: 1;
    }
  }

  /* 移动端 H5 默认不展示打印按钮（D14） */
  .action-btn-print {
    display: none !important;
  }

  .mobile-feedback-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }
}

@media print {
  .form-actionbar {
    display: none !important;
  }
}
</style>
