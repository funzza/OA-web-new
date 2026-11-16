<template>
  <el-dialog
    :model-value="visible"
    title="确认提交部门最终评定正式结果"
    width="520px"
    :close-on-click-modal="false"
    append-to-body
    @update:model-value="onVisibleChange"
  >
    <div v-if="openDraft" class="submit-dialog-content">
      <el-alert
        type="warning"
        :closable="false"
        show-icon
        title="最终评定提交为正式生效操作，请仔细核对"
        class="block-gap"
      >
        <p>提交后将生成正式部门考核结果，并同步级联计算全部受影响员工成绩。正式结果无法撤回。</p>
      </el-alert>

      <div class="submit-summary-box">
        <div class="summary-row">
          <span class="label">目标部门：</span>
          <span class="val"
            ><strong>{{ openDraft.orgName }}</strong></span
          >
        </div>
        <div class="summary-row">
          <span class="label">考核周期：</span>
          <span class="val">{{ periodLabel }}</span>
        </div>
        <div class="summary-row">
          <span class="label">评定等级：</span>
          <span class="val"
            ><strong>{{
              openDraft.currentDraft ? openDraft.currentDraft.levelCode : formLevelCode
            }}</strong></span
          >
        </div>
        <div class="summary-row">
          <span class="label">评定意见：</span>
          <span class="val">{{
            openDraft.currentDraft ? openDraft.currentDraft.comment : formComment
          }}</span>
        </div>
        <div class="summary-row">
          <span class="label">草稿版本：</span>
          <span class="val">{{
            openDraft.currentDraft ? openDraft.currentDraft.draftVersion : '-'
          }}</span>
        </div>
        <div class="summary-row">
          <span class="label">部门版本：</span>
          <span class="val">{{
            (openDraft.deptPeriod && openDraft.deptPeriod.version) || '-'
          }}</span>
        </div>
      </div>

      <div class="confirm-checkbox-container block-gap">
        <el-checkbox
          :model-value="confirmed"
          :disabled="!!unknownAction"
          @update:model-value="onConfirmedChange"
          >我已确认该部门评定等级与意见完整无误，确认正式提交</el-checkbox
        >
      </div>
    </div>
    <template #footer>
      <span class="dialog-footer">
        <el-button :disabled="submitting" @click="emit('cancel')">取消</el-button>
        <el-button
          type="success"
          :loading="submitting"
          :disabled="!confirmed && unknownAction !== 'submit'"
          @click="emit('confirm')"
        >
          {{ unknownAction === 'submit' ? '重试提交' : '确认提交' }}
        </el-button>
      </span>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
/**
 * 部门最终评定 —— 提交正式结果确认弹窗（T-0039）
 *
 * 对照旧 `FinalRating.vue:344-407` 模板块等价改写：六行摘要（等级与意见取
 * currentDraft，缺省回落表单值）；确认复选框勾选后才可用「确认提交」；
 * unknownCommand.action==='submit' 的重试场景免勾选（文案变「重试提交」）；
 * 弹窗不可点遮罩关闭（close-on-click-modal=false）且 append-to-body。
 */
import type { FinalDraftDetail } from '../../composables/finalRatingDraftModel'

defineProps<{
  /** 弹窗可见（submitModal.visible 双向绑定） */
  visible: boolean
  /** 确认复选框（submitModal.confirmed 双向绑定） */
  confirmed: boolean
  /** 当前打开的详情（摘要数据源；无详情时弹窗体为空） */
  openDraft: FinalDraftDetail | null
  /** 考核周期展示标签 */
  periodLabel: string
  /** 表单等级（无草稿时回退展示） */
  formLevelCode: string
  /** 表单评语（无草稿时回退展示） */
  formComment: string
  /** 提交进行中（取消按钮禁用、确认按钮 loading） */
  submitting: boolean
  /** 冻结命令的 action（'submit' 重试场景免勾选，其余冻结禁用复选框） */
  unknownAction: 'save' | 'submit' | null
}>()

const emit = defineEmits<{
  /** 弹窗可见变更（X 关闭/遮罩等） */
  (e: 'update:visible', value: boolean): void
  /** 确认复选框变更 */
  (e: 'update:confirmed', value: boolean): void
  /** 取消 */
  (e: 'cancel'): void
  /** 确认提交/重试提交 */
  (e: 'confirm'): void
}>()

function onVisibleChange(value: unknown) {
  emit('update:visible', Boolean(value))
}

function onConfirmedChange(value: unknown) {
  emit('update:confirmed', Boolean(value))
}
</script>

<style scoped lang="scss">
.block-gap {
  margin-bottom: 15px;
}

.submit-summary-box {
  background: var(--table-header-bg);
  padding: 15px;
  border-radius: 4px;
}

.summary-row {
  margin-bottom: 8px;
  font-size: var(--font-size-caption);
}

.summary-row .label {
  color: var(--perf-muted-title);
  width: 90px;
  display: inline-block;
}

.summary-row .val {
  color: var(--text);
}
</style>
