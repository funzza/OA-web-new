<script setup lang="ts">
/**
 * 流程表单底部吸底玻璃审批动作栏（方向 ① 澄空升级）
 * 依据：T-0007 §3.3、D14、opus-design-system-spec.md §5.5
 * 契约：六状态量 useFlowState 与全部按钮显隐逻辑零改动；
 *       left 自动绑定 --sidebar-current-width，随侧栏 236px ↔ 72px 折展同步滑动。
 */

import type { FlowActionVisibility } from '../types'

const props = withDefaults(
  defineProps<{
    actions: FlowActionVisibility
    submitting?: boolean
    saveHint?: string
  }>(),
  {
    submitting: false,
    saveHint: '填写完成后，可保存或提交申请。'
  }
)

defineEmits<{
  (e: 'save'): void
  (e: 'submit'): void
  (e: 'finishProc'): void
  (e: 'backDirect'): void
  (e: 'recall'): void
  (e: 'cancel'): void
  (e: 'print'): void
}>()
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
      <span>{{ props.saveHint }}</span>
    </div>

    <div class="form-actions">
      <slot name="extra-actions-left" />

      <!-- 打印按钮（桌面端显示，手机 H5 <= 760px 默认隐藏，D14） -->
      <el-button
        v-if="props.actions.showPrint"
        class="button-secondary action-btn-print"
        @click="$emit('print')"
      >
        打印
      </el-button>

      <!-- 撤回按钮 -->
      <el-button
        v-if="props.actions.showRecall"
        class="action-btn-recall"
        type="warning"
        plain
        :disabled="props.submitting"
        @click="$emit('recall')"
      >
        撤回
      </el-button>

      <!-- 撤销按钮 -->
      <el-button
        v-if="props.actions.showCancel"
        class="action-btn-cancel"
        type="danger"
        plain
        :disabled="props.submitting"
        @click="$emit('cancel')"
      >
        撤销
      </el-button>

      <!-- 回退按钮 -->
      <el-button
        v-if="props.actions.showBackDirect"
        class="action-btn-back"
        type="warning"
        plain
        :disabled="props.submitting"
        @click="$emit('backDirect')"
      >
        回退
      </el-button>

      <!-- 保存草稿 -->
      <el-button
        v-if="props.actions.showSave"
        class="button-secondary btn-save"
        :disabled="props.submitting"
        @click="$emit('save')"
      >
        保存
      </el-button>

      <!-- 发起提交 -->
      <el-button
        v-if="props.actions.showSubmit"
        type="primary"
        class="button-primary btn-submit"
        :loading="props.submitting"
        @click="$emit('submit')"
      >
        提交申请
      </el-button>

      <!-- 审批提交调度 -->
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
    background: var(--form-actionbar-bg);
    backdrop-filter: blur(16px) saturate(1.5);
    -webkit-backdrop-filter: blur(16px) saturate(1.5);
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

  span {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
}

.form-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;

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

  .action-hint {
    display: none;
  }

  .form-actions {
    width: 100%;
    justify-content: flex-end;

    .button-secondary,
    .button-primary {
      min-width: 0;
      flex: 1;
    }

    /* 移动端 H5 默认不展示打印按钮（D14） */
    .action-btn-print {
      display: none !important;
    }
  }
}

@media print {
  .form-actionbar {
    display: none !important;
  }
}
</style>
