<template>
  <el-dialog
    title="确认发布"
    :model-value="visible"
    width="640px"
    :close-on-click-modal="false"
    append-to-body
    @update:model-value="emit('update:visible', $event)"
  >
    <div v-if="readySetPresent" class="submit-dialog-content">
      <el-alert
        type="warning"
        :closable="false"
        show-icon
        title="发布为整批操作：任一项校验失败则全部不发布，不会出现部分成功"
        class="mb-15"
      />
      <div class="submit-summary-box">
        <div class="summary-row">
          <span class="label">考核周期：</span><span class="val">{{ periodLabel }}</span>
        </div>
        <div class="summary-row">
          <span class="label">发布组：</span><span class="val">{{ groupName }}</span>
        </div>
        <div class="summary-row">
          <span class="label">方式：</span
          ><span class="val">{{ mode === 'ALL_READY' ? '全部就绪发布' : '选中发布' }}</span>
        </div>
        <div class="summary-row">
          <span class="label">选择：</span><span class="val">{{ selectedCount }} 人</span>
        </div>
      </div>
      <el-form v-if="hasAbnormalSelected" label-position="top" size="small" class="mt-15">
        <el-form-item label="异常发布原因" required>
          <el-input
            type="textarea"
            :model-value="abnormalReason"
            :rows="3"
            placeholder="所选员工包含异常发布项，必须填写异常发布原因（在确认框内完成）"
            :disabled="previewing || executing || hasUnknownExecute"
            @update:model-value="emit('update:abnormalReason', String($event ?? ''))"
            @input="emit('reason-input')"
          />
        </el-form-item>
      </el-form>
      <p v-else-if="preview" class="empty-hint">所选员工均为正常发布，无需填写异常原因。</p>

      <div class="drawer-footer mt-15">
        <el-button size="small" :disabled="executing" @click="emit('update:visible', false)"
          >取消</el-button
        >
        <el-button
          size="small"
          type="primary"
          plain
          :loading="previewing"
          :disabled="
            executing ||
            hasUnknownExecute ||
            !canPreviewButton ||
            (hasAbnormalSelected && !abnormalReasonPresent)
          "
          @click="emit('preview')"
          >执行预览</el-button
        >
      </div>

      <div v-if="preview" class="preview-card mt-15">
        <div class="section-card-title">预览结果</div>
        <el-tag :type="preview.executable ? 'success' : 'danger'" size="small">
          {{ preview.executable ? '可以发布' : '暂时不能发布' }}
        </el-tag>
        <div class="summary-row mt-15">
          <span class="label">影响人数：</span>
          <span class="val">{{ preview.affectedCount != null ? preview.affectedCount : '-' }}</span>
        </div>
        <div class="summary-row">
          <span class="label">人员构成：</span><span class="val">{{ compositionText }}</span>
        </div>
        <div v-if="matchesContract" class="summary-row">
          <span class="label">发布后：</span>
          <span class="val"
            >员工可查看本人本期考核结果，并需在本期完成结果确认；发布同时为每名员工生成一条站内待确认提醒。</span
          >
        </div>
        <div v-if="preview.items && preview.items.length" class="preview-items mt-15">
          <h6 class="items-title">将发布的员工</h6>
          <el-table :data="preview.items" size="small" border>
            <el-table-column prop="staffId" label="员工编号" width="110" />
            <el-table-column label="发布方式" min-width="140">
              <template #default="scope">
                <el-tag
                  :type="scope.row.publicationMode === 'ABNORMAL' ? 'warning' : 'success'"
                  size="small"
                >
                  {{
                    scope.row.publicationMode === 'ABNORMAL' ? '异常发布（需填写原因）' : '正常发布'
                  }}
                </el-tag>
              </template>
            </el-table-column>
          </el-table>
        </div>
        <div class="preview-hint">
          发布时按本次预览的内容执行；预览后名单或状态发生变化时会整体拒绝发布，需重新预览并确认，不会出现部分发布。
        </div>
      </div>

      <div v-if="preview && preview.executable" class="confirm-checkbox-container mt-15">
        <el-checkbox
          :model-value="confirmed"
          :disabled="hasUnknownExecute"
          @update:model-value="emit('update:confirmed', Boolean($event))"
          >我已核对预览影响范围与逐项版本，确认整批发布</el-checkbox
        >
      </div>

      <el-alert
        v-if="executeBlockerText"
        type="warning"
        :closable="false"
        show-icon
        class="page-alert mt-15"
        :title="executeBlockerText"
      >
        <p class="frozen-hint">本次不会发布任何结果。请点击“执行预览”重新核对后再确认发布。</p>
      </el-alert>
    </div>
    <template #footer>
      <span class="dialog-footer">
        <el-button :disabled="executing" @click="emit('update:visible', false)">关闭</el-button>
        <el-button
          type="success"
          :loading="executing"
          :disabled="!canExecuteButton || (!confirmed && !hasUnknownExecute)"
          @click="emit('execute')"
        >
          {{ hasUnknownExecute ? '重试执行' : '确认发布' }}
        </el-button>
      </span>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
/**
 * 确认发布对话框（T-0040，移植旧 Publication.vue:250-355 模板，行为零改动）
 *
 * 整批操作警示、汇总、异常原因（仅所选含 ABNORMAL 必填）、执行预览、
 * 预览结果卡（含契约一致时的“发布后”说明与逐项发布方式）、核对勾选、
 * executeBlocker 可见原因与确认/重试执行按钮。
 * Element Plus 适配：:visible.sync → :model-value + update:model-value；
 * slot="footer"/slot-scope → #footer/#default。
 */
import type { PublicationPreview } from '../composables/publicationReceipts'
import type { PublicationModeValue } from '@/api/performance-v2-hr/publication'

defineProps<{
  /** 对话框可见（旧 dialog.visible） */
  visible: boolean
  /** ready-set 已加载（旧对话框主体 v-if="readySet"） */
  readySetPresent: boolean
  /** 考核周期文案（页面已格式化） */
  periodLabel: string
  /** 发布组名 */
  groupName: string
  /** 发布模式（SELECTED | ALL_READY） */
  mode: PublicationModeValue
  /** 选择人数（旧 selectedResultIds.length） */
  selectedCount: number
  /** 所选含异常发布项 */
  hasAbnormalSelected: boolean
  /** 异常发布原因（textarea 受控值） */
  abnormalReason: string
  /** 异常原因已填写 */
  abnormalReasonPresent: boolean
  /** 预览结果（null 表示未预览） */
  preview: PublicationPreview | null
  /** 预览兑现简单发布契约 */
  matchesContract: boolean
  /** 人员构成文案 */
  compositionText: string
  /** 可执行预览被拒的可见原因（空串不渲染） */
  executeBlockerText: string
  /** 发布预览按钮可用（canPreviewButton） */
  canPreviewButton: boolean
  /** 确认发布按钮可用（canExecuteButton） */
  canExecuteButton: boolean
  /** 预览在途 */
  previewing: boolean
  /** 执行在途 */
  executing: boolean
  /** 未知命令冻结（action==='execute'，按钮文案切“重试执行”） */
  hasUnknownExecute: boolean
  /** 核对勾选（旧 dialog.confirmed） */
  confirmed: boolean
}>()

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void
  (e: 'update:abnormalReason', value: string): void
  (e: 'update:confirmed', value: boolean): void
  (e: 'reason-input'): void
  (e: 'preview'): void
  (e: 'execute'): void
}>()
</script>

<style scoped lang="scss">
.submit-summary-box,
.preview-card {
  background: var(--bg);
  padding: 15px;
  border-radius: var(--radius-card);
}

.section-card-title {
  font-size: var(--font-size-small);
  font-weight: 600;
  color: var(--text);
  margin-bottom: 12px;
}

.summary-row {
  margin-bottom: 8px;
  font-size: var(--font-size-caption);
}

.summary-row .label {
  color: var(--perf-muted-title);
  width: 190px;
  display: inline-block;
}

.summary-row .val {
  color: var(--text);
}

.items-title {
  margin: 0 0 8px;
  font-size: var(--font-size-caption);
  font-weight: 600;
  color: var(--text);
}

.preview-hint {
  margin-top: 10px;
  font-size: var(--font-size-mini);
  color: var(--perf-neutral-text);
}

.empty-hint {
  font-size: var(--font-size-mini);
  color: var(--perf-neutral-text);
  margin-top: 5px;
}

.frozen-hint {
  margin: 5px 0 8px;
  font-size: var(--font-size-caption);
}

.confirm-checkbox-container {
  padding: 12px 0 4px;
}

.drawer-footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

.page-alert {
  margin-bottom: 15px;
}

.mb-15 {
  margin-bottom: 15px;
}

.mt-15 {
  margin-top: 15px;
}
</style>
