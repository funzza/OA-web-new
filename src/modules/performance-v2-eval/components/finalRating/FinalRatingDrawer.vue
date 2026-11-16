<template>
  <!-- 详情抽屉：旧 Element UI Drawer 只消费 title 与 default 插槽，操作行必须留在 default body 内 -->
  <el-drawer
    v-model="visibleModel"
    :title="drawerTitle"
    size="650px"
    direction="rtl"
    :before-close="onBeforeClose"
    custom-class="final-rating-drawer"
  >
    <div
      v-if="loading"
      v-loading="true"
      class="drawer-loading"
      element-loading-text="加载评定详情..."
    ></div>
    <div v-else-if="error" class="drawer-error">
      <el-alert :title="error" type="error" :closable="false" show-icon>
        <el-button size="small" @click="emit('retry')">重试</el-button>
      </el-alert>
    </div>
    <div v-else-if="openDraft" class="drawer-content">
      <div class="detail-header-card">
        <div class="header-main-row">
          <h5 class="target-name">{{ openDraft.orgName }}</h5>
          <el-tag :type="targetStatusTagType(openDraft)" size="small">
            {{ targetStatusLabel(openDraft) }}
          </el-tag>
        </div>
        <div class="header-meta-row">
          <span class="meta-item">
            部门周期版本 deptPeriod.version:
            {{ (openDraft.deptPeriod && openDraft.deptPeriod.version) || '-' }}
          </span>
          <span v-if="openDraft.currentDraft" class="meta-item meta-gap">
            草稿版本 draftVersion: {{ openDraft.currentDraft.draftVersion }}
          </span>
        </div>
      </div>

      <el-alert
        v-if="isTargetOfficial(openDraft)"
        type="success"
        :closable="false"
        show-icon
        class="block-gap"
        title="该部门已有正式生效评定结果，处于只读状态"
      >
        <p v-if="openDraft.officialResult">
          生效等级: <strong>{{ openDraft.officialResult.levelCode || '已生效' }}</strong>
          <span v-if="openDraft.officialResult.deptResultVersion">
            (v{{ openDraft.officialResult.deptResultVersion }})
          </span>
        </p>
      </el-alert>

      <el-alert
        v-else-if="
          openDraft.writeWindow &&
          !openDraft.writeWindow.saveLegal &&
          !openDraft.writeWindow.submitLegal
        "
        type="info"
        :closable="false"
        show-icon
        class="block-gap"
        :title="openDraft.writeWindow.blockedReason || '当前评定窗口已关闭，只能查看'"
      ></el-alert>

      <FinalEvidenceSection :summary="openDraft.mutualEvidenceSummary"></FinalEvidenceSection>

      <div class="section-card form-card">
        <div class="section-card-title">
          <span>评定意见填写</span>
        </div>
        <el-form label-position="top" size="small">
          <el-form-item label="评定等级" required>
            <el-select
              :model-value="formLevelCode"
              placeholder="请选择评定等级"
              style="width: 100%"
              :disabled="isTargetReadOnlyForm"
              @update:model-value="onLevelChange"
              @change="emit('input-changed')"
            >
              <el-option
                v-for="opt in openDraft.gradeOptions"
                :key="opt.code"
                :label="formatGradeOptionLabel(opt)"
                :value="opt.code"
              ></el-option>
            </el-select>
          </el-form-item>
          <el-form-item label="评定评语" required>
            <el-input
              :model-value="formComment"
              type="textarea"
              :rows="4"
              placeholder="请填写最终评定意见及评价说明"
              :disabled="isTargetReadOnlyForm"
              @update:model-value="onCommentChange"
              @input="emit('input-changed')"
            ></el-input>
          </el-form-item>
        </el-form>
      </div>
    </div>

    <div v-if="openDraft" class="drawer-footer">
      <el-button size="small" :disabled="savingDraft || submitting" @click="emit('close')"
        >关闭</el-button
      >
      <el-button
        v-if="canSaveDraftButton"
        size="small"
        type="primary"
        plain
        :loading="savingDraft"
        :disabled="submitting || !!unknownCommand || reviewRequired"
        @click="emit('save')"
        >保存草稿</el-button
      >
      <el-button
        v-if="canSubmitFinalButton"
        size="small"
        type="success"
        :loading="submitting"
        :disabled="savingDraft || isDrawerDirty || !!unknownCommand || reviewRequired"
        @click="emit('submit')"
        >提交正式结果</el-button
      >
    </div>
  </el-drawer>
</template>

<script setup lang="ts">
/**
 * 部门最终评定 —— 详情抽屉（T-0039）
 *
 * 对照旧 `FinalRating.vue:171-341` 抽屉块等价改写：头部信息卡（部门周期版本
 * 与草稿版本）、只读双警示（已生效正式结果 / 写窗口全关）、互评依据参考区、
 * 评定表单（等级 + 评语，dirty 经 input-changed 上报）与操作行（关闭/保存
 * 草稿/提交正式结果，全部留在 default body 内）。
 * 提交按钮的 isDrawerDirty 禁用项经独立 prop 传入（旧 :337 行为一致）。
 */
import { computed } from 'vue'
import FinalEvidenceSection from './FinalEvidenceSection.vue'
import {
  formatGradeOptionLabel,
  isTargetOfficial,
  targetStatusLabel,
  targetStatusTagType
} from '../../composables/finalRatingGates'
import type { FinalDraftDetail } from '../../composables/finalRatingDraftModel'
import type { FinalUnknownCommand } from '../../composables/finalRatingPageState'

const props = defineProps<{
  /** 抽屉可见（drawerVisible 双向绑定） */
  visible: boolean
  /** 抽屉标题（部门最终评定 - {orgName}） */
  drawerTitle: string
  /** 详情加载中 */
  loading: boolean
  /** 详情加载失败文案 */
  error: string | null
  /** 已解析的详情（解析与防陈旧由页面编排层负责） */
  openDraft: FinalDraftDetail | null
  /** 整表单只读判定 */
  isTargetReadOnlyForm: boolean
  /** 保存进行中 */
  savingDraft: boolean
  /** 提交进行中 */
  submitting: boolean
  /** 陈旧版本复核警示（保存/提交按钮禁用） */
  reviewRequired: boolean
  /** 未知结果冻结命令（按钮禁用） */
  unknownCommand: FinalUnknownCommand | null
  /** 保存按钮门（canSaveDraftNow 计算结果） */
  canSaveDraftButton: boolean
  /** 提交按钮门（canSubmitFinalNow 计算结果） */
  canSubmitFinalButton: boolean
  /** 表单等级（formLevelCode 双向绑定） */
  formLevelCode: string
  /** 表单评语（formComment 双向绑定） */
  formComment: string
  /** 草稿脏标记（仅用于提交按钮禁用） */
  isDrawerDirty: boolean
}>()

const emit = defineEmits<{
  /** 抽屉可见变更 */
  (e: 'update:visible', value: boolean): void
  /** 等级变更 */
  (e: 'update:formLevelCode', value: string): void
  /** 评语变更 */
  (e: 'update:formComment', value: string): void
  /** before-close 守卫（页面经 page.handleDrawerClose 处理） */
  (e: 'before-close', done: () => void): void
  /** 详情错误「重试」（reloadOpenDraft） */
  (e: 'retry'): void
  /** 页脚「关闭」（旧行为：直写 drawerVisible=false，不经 before-close） */
  (e: 'close'): void
  /** 「保存草稿」 */
  (e: 'save'): void
  /** 「提交正式结果」 */
  (e: 'submit'): void
  /** 表单任一输入（置 dirty） */
  (e: 'input-changed'): void
}>()

const visibleModel = computed({
  get: () => props.visible,
  set: (value: boolean) => emit('update:visible', value)
})

function onBeforeClose(done: () => void) {
  emit('before-close', done)
}

function onLevelChange(value: unknown) {
  emit('update:formLevelCode', value == null ? '' : String(value))
}

function onCommentChange(value: unknown) {
  emit('update:formComment', value == null ? '' : String(value))
}
</script>

<style scoped lang="scss">
.detail-header-card {
  background: var(--table-header-bg);
  padding: 15px;
  border-radius: 4px;
  margin-bottom: 15px;
}

.header-main-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.target-name {
  margin: 0;
  font-size: var(--font-size-medium);
  font-weight: 600;
  color: var(--text);
}

.header-meta-row {
  margin-top: 8px;
  font-size: var(--font-size-mini);
  color: var(--perf-neutral-text);
}

.meta-gap {
  margin-left: 15px;
}

.block-gap {
  margin-bottom: 15px;
}

.section-card {
  border: 1px solid var(--line);
  border-radius: 4px;
  padding: 15px;
}

.form-card {
  margin-top: 15px;
}

.section-card-title {
  font-size: var(--font-size-small);
  font-weight: 600;
  color: var(--text);
  margin-bottom: 12px;
}

.drawer-loading,
.drawer-error {
  padding: 40px 20px;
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
  border-top: 1px solid var(--line);
}
</style>
