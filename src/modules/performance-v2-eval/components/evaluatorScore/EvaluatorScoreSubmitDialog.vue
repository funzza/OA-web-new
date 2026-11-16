<template>
  <el-dialog
    title="确认报送评分"
    :model-value="page.submitModal.visible"
    width="600px"
    :close-on-click-modal="false"
    @update:model-value="page.submitModal.visible = $event"
  >
    <p v-if="page.isSubmitReplay">
      上次报送结果未知：重试会按刚才的报送范围再次提交（{{
        page.frozenSubmitItems.length
      }}人），人数与刚才一致。
    </p>
    <p v-else-if="page.submitModal.mode === 'single'">本次只报送当前员工，不会带上其他员工。</p>
    <p v-else>
      本次报送范围为已勾选的合法待报员工（{{ page.submitItems.length }}／{{
        page.submitCandidates.length
      }}
      人）：未勾选的员工保持待办，其未完成评分不阻塞本次报送。
    </p>
    <template v-if="!page.isSubmitReplay && page.submitModal.mode !== 'single'">
      <p class="submit-save-hint">
        候选名单是当前全部待报送员工，不受上方筛选影响；只能从该名单中勾选，空选不能报送。
      </p>
      <p class="submit-save-hint">
        员工尚未提交自评的，本次不纳入报送；其提交自评后会形成新的待办，届时再次报送即可。
      </p>
      <p v-if="page.submitFlowWillSaveFirst" class="submit-save-hint">
        当前员工评分有未保存的修改：本次报送会先保存该评分，再重新读取必报任务并报送；保存成功后以重新计算的分数为准。
      </p>
      <p v-else-if="page.dirty && !page.currentStaffSelected" class="submit-save-hint">
        当前员工评分有未保存的修改：这些修改不属于本次报送，也不会被保存；报送完成后将保留在当前页面。
      </p>
    </template>
    <template v-else-if="!page.isSubmitReplay && page.submitModal.mode === 'single'">
      <p v-if="page.submitFlowWillSaveFirst" class="submit-save-hint">
        当前员工评分有未保存的修改：本次报送会先保存该评分，再报送；保存成功后以重新计算的分数为准。
      </p>
    </template>
    <template v-if="page.unknownCommand && page.unknownCommand.action === 'submit'">
      <ul class="submit-list">
        <li
          v-for="item in page.frozenSubmitItems"
          :key="'frozen-' + item.staffId + '|' + item.scoreCopyId"
        >
          {{ page.formatAssigneeName(item) }}（刚才的报送范围）
        </li>
      </ul>
    </template>
    <template v-else-if="page.submitModal.mode !== 'single'">
      <div class="submit-list-head">
        <el-checkbox
          :model-value="page.allSubmitCandidatesSelected"
          :disabled="page.submitCandidates.length === 0"
          @change="page.toggleAllSubmitStaff($event)"
          >全选（{{ page.submitCandidates.length }}人）</el-checkbox
        >
      </div>
      <ul class="submit-list">
        <li v-for="item in page.submitCandidates" :key="item.staffId + '|' + item.scoreCopyId">
          <el-checkbox
            :model-value="page.submitModal.selectedStaffIds.indexOf(item.staffId) !== -1"
            @change="page.toggleSubmitStaff(item.staffId, $event)"
            >{{ page.formatAssigneeName(item) }}（{{ copyStatusLabel(item.status) }}）</el-checkbox
          >
        </li>
      </ul>
    </template>
    <el-alert
      v-if="page.unknownCommand && page.unknownCommand.action === 'submit'"
      type="warning"
      :closable="false"
      show-icon
      title="上次报送结果未知"
      class="page-alert"
    >
      <p class="frozen-hint">重试会再次提交刚才的报送。</p>
    </el-alert>
    <el-checkbox
      :model-value="page.submitModal.confirmed"
      :disabled="!!page.unknownCommand || !page.canConfirmSubmit"
      class="confirm-checkbox"
      @update:model-value="onConfirmChange"
      >{{ page.submitConfirmLabel }}</el-checkbox
    >
    <template #footer>
      <span>
        <el-button @click="page.submitModal.visible = false">取消</el-button>
        <el-button
          type="success"
          :loading="page.submitting"
          :disabled="!page.canConfirmSubmit"
          @click="page.confirmSubmit()"
        >
          {{
            page.unknownCommand && page.unknownCommand.action === 'submit' ? '重试报送' : '确认报送'
          }}
        </el-button>
      </span>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
/**
 * 考核人评分报送确认弹窗（T-0039）
 *
 * 对应旧 `EvaluatorScore.vue` 模板报送 el-dialog 段（基准
 * 76d3468578c79a71bf2c14c58f364049fc76109a :421-484）。冻结重放时范围/计数/
 * 提示全部来自冻结命令体；候选恒为完整必报集合（不受列表筛选影响）、初始
 * 全选、空选不能确认。
 */
import { copyStatusLabel } from '../../composables/evaluatorScoreOverview'
import { injectEvaluatorScorePage } from '../../composables/useEvaluatorScore'

const page = injectEvaluatorScorePage()

/** 确认复选框回写（EP checkbox 无自定义取值时恒发 boolean，同旧 v-model 语义） */
function onConfirmChange(checked: unknown): void {
  page.submitModal.confirmed = checked === true
}
</script>

<style scoped lang="scss">
.page-alert {
  margin-top: 12px;
}
.frozen-hint {
  margin: 8px 0 0;
  color: var(--perf-neutral-text);
  font-size: var(--font-size-caption);
}
.submit-list-head {
  margin: 8px 0 0;
}
.submit-list {
  margin: 8px 0;
  padding-left: 20px;
  color: var(--perf-muted-title);
}
.submit-save-hint {
  color: var(--perf-neutral-text);
  font-size: var(--font-size-caption);
}
.confirm-checkbox {
  margin-top: 12px;
}
</style>
