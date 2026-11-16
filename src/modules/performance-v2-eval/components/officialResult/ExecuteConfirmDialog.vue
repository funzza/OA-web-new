<script setup lang="ts">
/**
 * 确认执行对话框（T-0039）
 * 对照旧 OfficialResult.vue:356-398：核对摘要（目标部门/周期/新等级/新评语/
 * 更正原因/expectedVersion/resultVersionId）、确认 checkbox 与底部动作。
 * 确认按钮在未知命令重试态（action==='execute'）下无需勾选即可点；
 * 文案随未知命令重试态切换为「重试执行」。
 */
import type { OfficialResultPage } from '../../composables/useOfficialResultPage'

defineProps<{ page: OfficialResultPage }>()
</script>

<template>
  <el-dialog
    :model-value="page.executeModal.visible"
    title="确认执行部门正式结果更正"
    width="560px"
    :close-on-click-modal="false"
    append-to-body
    @update:model-value="page.setExecuteModalVisible"
  >
    <div v-if="page.openItem && page.preview" class="submit-dialog-content">
      <el-alert
        type="warning"
        :closable="false"
        show-icon
        title="更正将生成新的正式结果并级联已计算员工，请仔细核对"
        class="mb-15"
      ></el-alert>
      <div class="submit-summary-box">
        <div class="summary-row">
          <span class="label">目标部门：</span
          ><span class="val"
            ><strong>{{ page.openItem.orgName }}</strong></span
          >
        </div>
        <div class="summary-row">
          <span class="label">考核周期：</span
          ><span class="val">{{ page.formatPeriodLabel(page.selectedPeriod) }}</span>
        </div>
        <div class="summary-row">
          <span class="label">新等级：</span
          ><span class="val"
            ><strong>{{ page.formLevelCode }}</strong></span
          >
        </div>
        <div class="summary-row">
          <span class="label">新评语：</span><span class="val">{{ page.formComment }}</span>
        </div>
        <div class="summary-row">
          <span class="label">更正原因：</span><span class="val">{{ page.formReason }}</span>
        </div>
        <div class="summary-row">
          <span class="label">expectedVersion：</span
          ><span class="val">{{ page.preview.sourceVersions.deptPeriodVersion }}</span>
        </div>
        <div class="summary-row">
          <span class="label">resultVersionId：</span
          ><span class="val">{{ page.openItem.deptResultVersion }}</span>
        </div>
      </div>
      <div class="confirm-checkbox-container mt-15">
        <el-checkbox
          :model-value="page.executeModal.confirmed"
          :disabled="!!page.unknownCommand"
          @change="page.setExecuteConfirmed"
          >我已核对预览影响范围，确认执行本次更正</el-checkbox
        >
      </div>
    </div>
    <template #footer>
      <span class="dialog-footer">
        <el-button :disabled="page.executing" @click="page.setExecuteModalVisible(false)"
          >取消</el-button
        >
        <el-button
          type="success"
          :loading="page.executing"
          :disabled="
            !page.executeModal.confirmed &&
            (!page.unknownCommand || page.unknownCommand.action !== 'execute')
          "
          @click="page.confirmExecuteAction()"
        >
          {{
            page.unknownCommand && page.unknownCommand.action === 'execute'
              ? '重试执行'
              : '确认执行'
          }}
        </el-button>
      </span>
    </template>
  </el-dialog>
</template>

<style scoped lang="scss">
.submit-summary-box {
  background: var(--bg);
  padding: 15px;
  border-radius: var(--radius-card);
}
.summary-row {
  margin-bottom: 8px;
  font-size: var(--font-size-caption);
}
.summary-row .label {
  color: var(--muted);
  width: 150px;
  display: inline-block;
}
.summary-row .val {
  color: var(--text);
}
.mt-15 {
  margin-top: 15px;
}
.mb-15 {
  margin-bottom: 15px;
}
</style>
