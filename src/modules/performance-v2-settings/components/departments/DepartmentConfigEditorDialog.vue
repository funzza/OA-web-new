<template>
  <el-dialog
    :model-value="visible"
    :title="dialogTitle"
    width="min(860px, calc(100% - 32px))"
    append-to-body
    :close-on-click-modal="false"
    :close-on-press-escape="canDismiss"
    :show-close="canDismiss"
    class="department-config-editor"
    @update:model-value="handleVisibleChange"
  >
    <div v-if="row" class="editor-heading">
      <div>
        <strong>{{ row.orgName }}</strong>
        <span v-if="row.orgCode" class="org-code">{{ row.orgCode }}</span>
      </div>
      <el-tag size="small" type="info">根版本 {{ row.expectedVersion }}</el-tag>
    </div>

    <el-alert
      v-if="errors.length"
      :title="errors.join('；')"
      type="error"
      :closable="false"
      show-icon
      class="editor-alert"
    ></el-alert>
    <el-alert
      v-if="unknownResult"
      title="保存结果未知，请保持当前内容不变"
      type="warning"
      :closable="false"
      show-icon
      class="editor-alert"
    ></el-alert>

    <el-form label-position="top" size="small" :disabled="formDisabled">
      <template v-if="mode === 'participation'">
        <el-form-item
          label="参与状态"
          :error="fieldErrors.organization ? '请检查组织状态与上下级冲突' : ''"
        >
          <el-switch v-model="draft.enabled" active-text="参与" inactive-text="不参与"></el-switch>
        </el-form-item>
        <el-form-item
          label="部门系数方案"
          :required="draft.enabled"
          :error="fieldErrors.scheme ? '请重新选择当前周期可用的部门方案' : ''"
        >
          <el-select
            v-model="draft.schemeId"
            placeholder="请选择方案"
            filterable
            clearable
            :disabled="!draft.enabled || formDisabled"
            class="scheme-select"
          >
            <el-option
              v-for="option in schemeOptions"
              :key="String(option.key)"
              :label="option.label"
              :value="option.value"
              :disabled="!option.selectable"
            >
              <span>{{ option.name }}</span>
              <span v-if="isPresentValue(option.version)" class="scheme-version"
                >v{{ option.version }}</span
              >
            </el-option>
          </el-select>
        </el-form-item>
      </template>

      <el-form-item
        label="未来考评人"
        :required="mode === 'evaluators' || draft.enabled"
        :error="fieldErrors.evaluators ? '请检查标记的考评人并重新选择' : ''"
      >
        <div class="evaluator-list" :class="{ 'has-error': fieldErrors.evaluators }">
          <div v-if="draft.evaluators.length === 0" class="evaluator-empty">暂未选择考评人</div>
          <div
            v-for="(evaluator, index) in draft.evaluators"
            :key="String(evaluator.staffId)"
            class="evaluator-row"
            :class="{ 'affected-evaluator': isAffectedEvaluator(evaluator.staffId) }"
          >
            <span class="order-index">{{ index + 1 }}</span>
            <span class="evaluator-name">{{ evaluator.name || '员工 ' + evaluator.staffId }}</span>
            <span class="evaluator-meta">{{
              evaluator.orgName || evaluator.stationName || ''
            }}</span>
            <div class="row-actions">
              <el-tooltip content="上移" placement="top">
                <el-button
                  :icon="Top"
                  circle
                  size="small"
                  :disabled="formDisabled || index === 0"
                  @click="moveEvaluator(index, -1)"
                ></el-button>
              </el-tooltip>
              <el-tooltip content="下移" placement="top">
                <el-button
                  :icon="Bottom"
                  circle
                  size="small"
                  :disabled="formDisabled || index === draft.evaluators.length - 1"
                  @click="moveEvaluator(index, 1)"
                ></el-button>
              </el-tooltip>
              <el-tooltip content="移除" placement="top">
                <el-button
                  :icon="Delete"
                  circle
                  size="small"
                  type="danger"
                  :disabled="formDisabled"
                  @click="removeEvaluator(index)"
                ></el-button>
              </el-tooltip>
            </div>
          </div>
        </div>
      </el-form-item>

      <EvaluatorCandidatePicker
        v-if="evaluatorEditingEnabled"
        ref="candidatePickerRef"
        :form-disabled="formDisabled"
        :evaluators="draft.evaluators"
        @add="handleCandidateAdd"
      ></EvaluatorCandidatePicker>
    </el-form>

    <template #footer>
      <template v-if="unknownResult">
        <el-button :disabled="saving" @click="emit('refresh-unknown')">放弃并刷新</el-button>
        <el-button type="warning" :loading="saving" @click="emit('retry-unknown')"
          >重试原请求</el-button
        >
      </template>
      <template v-else>
        <el-button :disabled="saving" @click="handleVisibleChange(false)">取消</el-button>
        <el-button type="primary" :loading="saving" :disabled="!canWrite" @click="submit"
          >保存</el-button
        >
      </template>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
/**
 * 部门配置编辑器弹窗（T-0038 移植）
 *
 * 自旧 `src/views/performance/v2/departments/DepartmentConfigEditor.vue`
 * （只读参照 76d3468 基准，408 行）整体拆出为独立组件；候选人选择区再拆至
 * EvaluatorCandidatePicker.vue。模板文案/校验错误绑定/排序维护口径零改动。
 *
 * 提交词表（旧 :243-250 注释口径）：方案选项 value 只允许 enabledVersionId
 * （mapDepartmentSchemeOptions 的 selectable 项），根 schemeId 仅作 v-for
 * key/展示身份；不可用行携带唯一 disabled 哨兵值，untouched null 草稿永不
 * 命中；列表数据异常时无任何选项（fail closed）。
 *
 * 交互（旧 :261-348）：visible→initialize（initialDraft 即 stale 复核回填
 * 的 seedDraft，否则取行上持久化值）；draft 深度上报 draft-change（副本）；
 * draft.enabled→true 且候选为空时经 picker 懒加载（旧 :271-273）；初始化时
 * 复位候选错误与分页（旧 :285-286）；上移/下移/移除后重编号 sortNo；
 * unknownResult 期间表单全禁、弹窗不可 esc/遮罩/关闭钮取消。
 */
import { computed, ref, watch } from 'vue'
import { Bottom, Delete, Top } from '@element-plus/icons-vue'
import { cloneEvaluators } from '../../models/department-shared'
import { isPresentValue } from '../../models/valueGuards'
import {
  mapDepartmentSchemeOptions,
  type DepartmentSchemeRow
} from '../../models/department-config-tree'
import type { DirectoryRow } from '../../models/department-config-tree'
import type {
  DepartmentFieldErrors,
  ParticipationDraft
} from '../../models/department-config-validate'
import type {
  DepartmentEditorMode,
  EditorSubmitPayload
} from '../../composables/useDepartmentEditor'
import EvaluatorCandidatePicker from './EvaluatorCandidatePicker.vue'

const props = defineProps<{
  /** 弹窗可见性（v-model:visible） */
  visible: boolean
  /** 编辑模式：participation=参与+方案+考评人；evaluators=仅考评人 */
  mode: DepartmentEditorMode
  /** 目标部门行（heading 展示 orgName/orgCode/根版本） */
  row: DirectoryRow | null
  /** 当前周期（旧组件 prop 契约原样保留；展示词表由行与草稿承载） */
  period: { periodType: string | null; periodKey: string | null }
  /** 部门方案名册（enabledVersionId 提交词表） */
  schemes: DepartmentSchemeRow[]
  /** 写权限（false 时保存禁用 + 表单禁用） */
  canWrite: boolean
  /** 提交中（保存按钮 loading + 表单禁用 + 不可取消） */
  saving: boolean
  /** 页面级错误列表（"；"拼接展示） */
  errors: string[]
  /** 字段错误（organization/scheme/evaluators + evaluatorIds 标记） */
  fieldErrors: DepartmentFieldErrors
  /** 初始化草稿（stale 复核"基于最新版本重新编辑"回填） */
  initialDraft: ParticipationDraft | null
  /** 保存结果未知（footer 切换重试/放弃并刷新） */
  unknownResult: boolean
}>()

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void
  (e: 'draft-change', draft: ParticipationDraft): void
  (e: 'submit', payload: EditorSubmitPayload): void
  (e: 'retry-unknown'): void
  (e: 'refresh-unknown'): void
}>()

const candidatePickerRef = ref<InstanceType<typeof EvaluatorCandidatePicker> | null>(null)

/** 编辑草稿（旧 :227 draft；schemeId 运行时恒为 option.value（string|number）或 null） */
const draft = ref<{
  enabled: boolean
  schemeId: string | number | null
  evaluators: ReturnType<typeof cloneEvaluators>
}>({
  enabled: false,
  schemeId: null,
  evaluators: []
})

const dialogTitle = computed(function (): string {
  return props.mode === 'evaluators' ? '配置未来考评人' : '配置部门参与'
})

// 提交词表 = enabledVersionId（旧 :247-250 schemeOptions）；value 收窄为
// el-option 可接受的 string | number（内容身份不变）
const schemeOptions = computed(function () {
  const mapped = mapDepartmentSchemeOptions(props.schemes)
  if (!mapped.ok) return []
  return mapped.options.map(function (option) {
    return {
      key: option.key,
      name: option.name,
      version: option.version,
      label: option.label,
      value: option.value as string | number,
      selectable: option.selectable
    }
  })
})

const formDisabled = computed(function (): boolean {
  return props.saving || props.unknownResult || !props.canWrite
})

const canDismiss = computed(function (): boolean {
  return !props.saving && !props.unknownResult
})

const evaluatorEditingEnabled = computed(function (): boolean {
  return !formDisabled.value && (props.mode === 'evaluators' || draft.value.enabled === true)
})

watch(
  () => props.visible,
  function (value) {
    if (value) initialize()
  }
)

watch(
  draft,
  function () {
    if (props.visible) emit('draft-change', copyDraft())
  },
  { deep: true }
)

watch(
  () => draft.value.enabled,
  function (value) {
    if (value && props.visible) candidatePickerRef.value?.ensureLoaded()
  }
)

/** 初始化草稿（旧 :276-288 initialize）：seedDraft 优先，其次行上持久化值 */
function initialize(): void {
  if (!props.row) return
  const source = props.initialDraft || props.row
  draft.value = {
    enabled: source.enabled === true,
    schemeId: isPresentValue(source.schemeId) ? source.schemeId : null,
    evaluators: cloneEvaluators(source.evaluators)
  }
  if (props.mode === 'evaluators' || draft.value.enabled === true) {
    // 旧 :287：初始化即无条件复位分页并加载第一页
    candidatePickerRef.value?.resetAndLoad()
  }
}

/** 草稿副本（旧 :289-295 copyDraft） */
function copyDraft(): ParticipationDraft {
  return {
    enabled: draft.value.enabled === true,
    schemeId: draft.value.schemeId,
    evaluators: cloneEvaluators(draft.value.evaluators)
  }
}

/** 接住候选区的添加事件（旧 :322-331 直接 push 草稿，行为等价） */
function handleCandidateAdd(evaluator: ReturnType<typeof cloneEvaluators>[number]): void {
  draft.value.evaluators.push(evaluator)
}

function removeEvaluator(index: number): void {
  draft.value.evaluators.splice(index, 1)
  renumber()
}

function moveEvaluator(index: number, delta: number): void {
  const target = index + delta
  if (target < 0 || target >= draft.value.evaluators.length) return
  const moved = draft.value.evaluators.splice(index, 1)[0]
  draft.value.evaluators.splice(target, 0, moved)
  renumber()
}

/** 重编号（旧 :346-348 renumber） */
function renumber(): void {
  draft.value.evaluators.forEach(function (item, index) {
    item.sortNo = index + 1
  })
}

/** 后端校验标记的受影响考评人高亮（旧 :349-352） */
function isAffectedEvaluator(staffId: unknown): boolean {
  const affected = props.fieldErrors.evaluatorIds || []
  return affected.some(function (id) {
    return String(id) === String(staffId)
  })
}

function handleVisibleChange(value: boolean): void {
  emit('update:visible', value)
}

function submit(): void {
  emit('submit', {
    mode: props.mode,
    row: props.row,
    draft: copyDraft()
  })
}
</script>

<style>
.department-config-editor .el-dialog__body {
  padding-top: 12px;
  max-height: calc(100vh - 170px);
  max-height: calc(100dvh - 170px);
  overflow-y: auto;
}
</style>

<style scoped>
/* 弹窗内容区顶部留白与视口内滚动 */
.department-config-editor :deep(.el-dialog__body) {
  padding-top: 12px;
  max-height: calc(100vh - 170px);
  max-height: calc(100dvh - 170px);
  overflow-y: auto;
}
.editor-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 36px;
  margin-bottom: 14px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--line);
}
.org-code {
  margin-left: 10px;
  color: var(--perf-neutral-text);
  font-size: var(--font-size-mini);
}
.editor-alert {
  margin-bottom: 12px;
}
.scheme-select {
  width: 100%;
}
.scheme-version {
  float: right;
  color: var(--perf-neutral-text);
  font-size: var(--font-size-mini);
}
.evaluator-list {
  border: 1px solid var(--form-table-border);
  min-height: 48px;
}
.evaluator-list.has-error {
  border-color: var(--red);
}
.evaluator-empty {
  padding: 14px;
  color: var(--perf-neutral-text);
  text-align: center;
}
.evaluator-row {
  display: grid;
  grid-template-columns: 34px minmax(120px, 1fr) minmax(120px, 1fr) 116px;
  align-items: center;
  min-height: 48px;
  padding: 0 10px;
  border-bottom: 1px solid var(--line);
}
.evaluator-row:last-child {
  border-bottom: 0;
}
.affected-evaluator {
  background: var(--red-light-9);
}
.order-index {
  color: var(--perf-neutral-text);
}
.evaluator-name {
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.evaluator-meta {
  color: var(--perf-muted-title);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.row-actions {
  display: flex;
  justify-content: flex-end;
  gap: 4px;
}
@media (max-width: 700px) {
  .evaluator-row {
    grid-template-columns: 30px minmax(100px, 1fr) 106px;
  }
  .evaluator-meta {
    display: none;
  }
}
</style>
