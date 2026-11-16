<script setup lang="ts">
/**
 * 流程表单底部审批动作栏
 * 依据：T-0007 §3.3、D14
 * 样式对齐：styles.css:12,55 .form-actionbar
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
      <el-icon class="hint-icon"
        ><svg viewBox="0 0 1024 1024">
          <path
            fill="currentColor"
            d="M512 64a448 448 0 1 1 0 896 448 448 0 0 1 0-896m0 832a384 384 0 0 0 0-768 384 384 0 0 0 0 768m-48-288h96v96h-96zm0-352h96v256h-96z"
          /></svg
      ></el-icon>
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
  left: var(--sidebar-width);
  right: 0;
  bottom: 0;
  z-index: 35;
  background: var(--form-actionbar-bg);
  backdrop-filter: blur(12px);
  border-top: 1px solid var(--form-actionbar-border);
  box-shadow: var(--form-actionbar-shadow);
  min-height: 70px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  padding: 14px 30px;
  padding-bottom: max(14px, env(safe-area-inset-bottom));
  transition: left 0.2s ease;
}

.action-hint {
  font-size: var(--font-size-mini);
  color: var(--action-hint-text);
  display: flex;
  align-items: center;
  gap: 7px;

  .hint-icon {
    font-size: var(--font-size-small);
    color: var(--action-hint-icon);
  }
}

.form-actions {
  display: flex;
  align-items: center;
  gap: 10px;

  .button-secondary {
    min-width: 95px;
    height: 40px;
    border-radius: var(--radius-button);
    border-color: var(--input-border);
    color: var(--muted);

    &:hover {
      border-color: var(--input-border-hover);
      color: var(--blue);
      background: var(--pale);
    }
  }

  .button-primary {
    min-width: 132px;
    height: 40px;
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
    padding-bottom: max(12px, env(safe-area-inset-bottom));
    min-height: 73px;
  }

  .action-hint {
    display: none;
  }

  .form-actions {
    width: 100%;
    justify-content: flex-end;

    .button-secondary {
      min-width: 0;
      flex: 1;
    }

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
