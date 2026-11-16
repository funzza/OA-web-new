<script setup lang="ts">
/**
 * 版本化更正面板（T-0039）
 * 对照旧 OfficialResult.vue:238-328：无更正权限 info 提示、等级选项错误
 * warning、三输入更正表单（等级/评语/原因，required 视觉标记，真正校验在
 * buildPreviewBody）与预览结果卡。三输入任一变化即弃预览授权；输入与
 * 预览/执行按钮在 reviewRequired/未知命令冻结时全部禁用。
 */
import type { OfficialResultPage } from '../../composables/useOfficialResultPage'

defineProps<{ page: OfficialResultPage }>()
</script>

<template>
  <div class="section-card">
    <div class="section-card-title">版本化更正</div>
    <el-alert
      v-if="!page.canCorrect"
      type="info"
      :closable="false"
      show-icon
      class="mb-15"
      title="当前账号没有 perf:final:correct，只能查看正式结果"
    ></el-alert>
    <el-alert
      v-else-if="page.gradeOptionsError"
      :title="page.gradeOptionsError"
      type="warning"
      :closable="false"
      show-icon
      class="mb-15"
    ></el-alert>
    <el-form label-position="top" size="small">
      <el-form-item label="新评定等级" required>
        <el-select
          :model-value="page.formLevelCode"
          placeholder="请选择新的评定等级"
          style="width: 100%"
          :disabled="!page.canCorrect || !!page.unknownCommand || page.reviewRequired"
          @change="page.setFormLevelCode"
        >
          <el-option
            v-for="opt in page.gradeOptions"
            :key="opt.code"
            :label="page.formatGradeOptionLabel(opt)"
            :value="opt.code"
          ></el-option>
        </el-select>
      </el-form-item>
      <el-form-item label="新评语" required>
        <el-input
          :model-value="page.formComment"
          type="textarea"
          :rows="3"
          placeholder="请填写新的正式评语"
          :disabled="!page.canCorrect || !!page.unknownCommand || page.reviewRequired"
          @input="page.setFormComment"
        ></el-input>
      </el-form-item>
      <el-form-item label="更正原因" required>
        <el-input
          :model-value="page.formReason"
          type="textarea"
          :rows="3"
          placeholder="请填写更正原因"
          :disabled="!page.canCorrect || !!page.unknownCommand || page.reviewRequired"
          @input="page.setFormReason"
        ></el-input>
      </el-form-item>
    </el-form>

    <div v-if="page.preview" class="preview-card mt-15">
      <div class="section-card-title">预览结果</div>
      <el-tag :type="page.preview.executable ? 'success' : 'danger'" size="small">
        {{ page.preview.executable ? '可执行' : '不可执行' }}
      </el-tag>
      <span v-if="page.preview.reasonCode" class="ml-5">{{ page.preview.reasonCode }}</span>
      <div class="summary-row mt-15">
        <span class="label">deptPeriodVersion：</span>
        <span class="val">{{ page.preview.sourceVersions.deptPeriodVersion }}</span>
      </div>
      <div class="summary-row">
        <span class="label">sourceResultVersion：</span>
        <span class="val">{{ page.preview.sourceVersions.sourceResultVersion }}</span>
      </div>
      <div class="summary-row">
        <span class="label">受影响员工：</span>
        <span class="val">{{ page.preview.affectedSet.affectedCount }}</span>
      </div>
      <div class="summary-row">
        <span class="label">已锁定人数：</span>
        <span class="val"
          >{{ page.preview.hardLockConflictSummary.lockedCount }} / anyLocked={{
            page.preview.hardLockConflictSummary.anyLocked
          }}</span
        >
      </div>
      <div class="summary-row">
        <span class="label">发布组 / 确认：</span>
        <span class="val"
          >{{ page.preview.publicationGroups.length }} /
          {{ page.preview.confirmations.length }}</span
        >
      </div>
      <div v-if="page.preview.safePostStateSummary" class="summary-row">
        <span class="label">更正后连续：</span>
        <span class="val">
          {{
            page.preview.safePostStateSummary.streakAfter
              ? page.preview.safePostStateSummary.streakAfter.category +
                ' / ' +
                page.preview.safePostStateSummary.streakAfter.streakCount
              : '-'
          }}
        </span>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.section-card {
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  padding: 15px;
}
.section-card-title {
  font-size: var(--font-size-small);
  font-weight: 600;
  color: var(--text);
  margin-bottom: 12px;
}
.preview-card {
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
.ml-5 {
  margin-left: 5px;
}
.mt-15 {
  margin-top: 15px;
}
.mb-15 {
  margin-bottom: 15px;
}
</style>
