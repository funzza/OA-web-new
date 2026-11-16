<template>
  <!-- 旧 MutualWithdraw.vue:169-280 el-drawer；Element Plus 下 action row 走
       #footer slot 等价承接（旧库 2.15.10 slot 锁定注释，行为不变） -->
  <el-drawer
    :model-value="visible"
    :title="title"
    size="560px"
    direction="rtl"
    class="mutual-withdraw-drawer"
    @update:model-value="emit('update:visible', $event as boolean)"
  >
    <div v-if="item" class="drawer-content">
      <div class="detail-header-card">
        <div class="header-main-row">
          <h5 class="target-name">{{ item.evaluatingOrgName }}</h5>
          <span class="batch-state-text">{{ item.batchState }}</span>
        </div>
        <div class="header-meta-row">
          <span class="meta-item">orgId：{{ item.evaluatingOrgId }}</span>
          <span class="meta-item ml-15"
            >考评人：{{ item.evaluatorName }} ({{ item.evaluatorId }})</span
          >
        </div>
        <div class="header-meta-row">
          <span class="meta-item">batchId：{{ item.batchId }}</span>
          <span class="meta-item ml-15">batchVersion：{{ item.batchVersion }}</span>
          <span class="meta-item ml-15"
            >deptPeriod：{{ item.deptPeriod.id }} / v{{ item.deptPeriod.version }}</span
          >
          <span class="meta-item ml-15">stageState：{{ item.stageState }}</span>
        </div>
      </div>

      <div class="section-card">
        <div class="section-card-title">撤回确认</div>
        <el-form label-position="top" size="small">
          <el-form-item label="撤回原因" required>
            <el-input
              type="textarea"
              :model-value="reason"
              :rows="3"
              placeholder="请填写撤回原因（必填）"
              :disabled="reasonDisabled"
              @update:model-value="emit('update:reason', $event as string)"
              @input="emit('reason-input')"
            ></el-input>
          </el-form-item>
        </el-form>

        <WithdrawPreviewPanel v-if="preview" class="mt-15" :preview="preview" />
      </div>
    </div>

    <template #footer>
      <div v-if="item" class="drawer-footer">
        <el-button size="small" :disabled="previewing || executing" @click="emit('close')"
          >关闭</el-button
        >
        <el-button
          v-if="canPreviewButton"
          size="small"
          type="primary"
          plain
          :loading="previewing"
          :disabled="executing || unknownCommand || reviewRequired"
          @click="emit('preview')"
          >预览撤回</el-button
        >
        <el-button
          v-if="canExecuteButton"
          size="small"
          type="success"
          :loading="executing"
          :disabled="previewing || unknownCommand || reviewRequired"
          @click="emit('open-execute-modal')"
          >确认执行</el-button
        >
      </div>
    </template>
  </el-drawer>
</template>

<script setup lang="ts">
/**
 * 部门互评撤回 —— 候选明细抽屉（任务卡 T-0039）
 *
 * 移植自旧 `src/views/performance/v2/mutualWithdraw/MutualWithdraw.vue`
 * 抽屉（只读参照 76d3468 基准，:169-280），行为零改动；视图薄化拆分。
 * 适配差异（旧库锁定注释 :257-259）：Element UI 2.15.10 Drawer 只消费 title
 * 与 default body slot，action row 必须留在 body；Element Plus 提供 footer
 * slot，等价迁移、行为不变。硬编码色值改走设计令牌（D18）。
 */
import WithdrawPreviewPanel from './WithdrawPreviewPanel.vue'
import type {
  WithdrawalCandidateRow,
  WithdrawPreviewNormalized
} from '../../composables/mutualWithdrawModel'

defineProps<{
  /** 抽屉显隐（v-model:visible） */
  visible: boolean
  /** 抽屉标题（互评撤回 - 部门名） */
  title: string
  /** 当前打开的候选行；null 时仅渲染空抽屉 */
  item: WithdrawalCandidateRow | null
  /** 撤回原因（v-model:reason） */
  reason: string
  /** 原因输入禁用（未知命令/重核对冻结） */
  reasonDisabled: boolean
  /** 已解析预览投影（存在时渲染预览结果区） */
  preview: WithdrawPreviewNormalized | null
  /** 「预览撤回」按钮可用（canPreviewNow 全链） */
  canPreviewButton: boolean
  /** 「确认执行」按钮可用（canExecuteNow 全链，含 scope 一致性） */
  canExecuteButton: boolean
  /** 预览请求在途 */
  previewing: boolean
  /** 执行命令在途 */
  executing: boolean
  /** 未知命令冻结 */
  unknownCommand: boolean
  /** 重核对冻结（预览/执行禁用） */
  reviewRequired: boolean
}>()

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void
  (e: 'update:reason', value: string): void
  /** 原因任意输入即弃预览授权（旧 onReasonInputChanged） */
  (e: 'reason-input'): void
  (e: 'close'): void
  (e: 'preview'): void
  (e: 'open-execute-modal'): void
}>()
</script>

<style scoped lang="scss">
.ml-15 {
  margin-left: 15px;
}

.mt-15 {
  margin-top: 15px;
}

.drawer-content {
  padding: 20px;
}

.drawer-footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin: 15px 20px 20px 20px;
  padding-top: 15px;
  border-top: 1px solid var(--table-border);
}

.detail-header-card {
  padding: 15px;
  margin-bottom: 15px;
  background: var(--table-header-bg);
  border-radius: 4px;
}

.header-main-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.target-name {
  margin: 0;
  font-size: var(--font-size-medium);
  font-weight: 600;
  color: var(--text);
}

.batch-state-text {
  font-size: var(--font-size-caption);
  color: var(--text);
}

.header-meta-row {
  margin-top: 8px;
  font-size: var(--font-size-mini);
  color: var(--perf-neutral-text);
}

.meta-item {
  margin-right: 4px;
}

.section-card {
  padding: 15px;
  border: 1px solid var(--table-border);
  border-radius: 4px;
}

.section-card-title {
  margin-bottom: 12px;
  font-size: var(--font-size-small);
  font-weight: 600;
  color: var(--text);
}
</style>
