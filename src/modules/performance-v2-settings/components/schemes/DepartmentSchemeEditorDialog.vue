<template>
  <el-dialog
    :model-value="visible"
    :title="modalTitle"
    :width="dialogWidth"
    append-to-body
    :close-on-click-modal="false"
    :destroy-on-close="true"
    @update:model-value="handleVisibleChange"
  >
    <div v-loading="loading">
      <el-form :model="form" :rules="rules" label-width="160px" size="small">
        <el-form-item label="方案名称" prop="name">
          <el-input
            v-model="form.name"
            placeholder="请输入方案名称"
            maxlength="100"
            show-word-limit
            style="width: 400px"
          ></el-input>
        </el-form-item>

        <el-form-item label="生效周期">
          <el-input
            :model-value="formatPeriodLabel(period)"
            disabled
            style="width: 400px"
          ></el-input>
        </el-form-item>

        <el-form-item label="全员生效连续月阈值" prop="threshold">
          <el-input-number
            v-model="form.threshold"
            :min="1"
            :precision="0"
            placeholder="正整数"
            style="width: 200px"
          ></el-input-number>
        </el-form-item>

        <el-form-item label="等级配置">
          <div class="level-editor">
            <div class="editor-usage-notes">
              <div class="editor-usage-notes-title">使用说明</div>
              <ul>
                <li v-for="(note, idx) in usageNotes" :key="'department-note-' + idx">
                  {{ note }}
                </li>
              </ul>
            </div>
            <el-table :data="form.items" border size="small">
              <el-table-column :label="columnLabels.name" :width="columnWidths.name">
                <template #default="scope">
                  <el-input v-model="scope.row.name" placeholder="等级名称" size="small"></el-input>
                </template>
              </el-table-column>
              <el-table-column :label="columnLabels.code" :width="columnWidths.code">
                <template #default="scope">
                  <el-input v-model="scope.row.code" placeholder="编码" size="small"></el-input>
                </template>
              </el-table-column>
              <el-table-column :label="columnLabels.category" :width="columnWidths.category">
                <template #default="scope">
                  <el-select v-model="scope.row.category" size="small" style="width: 100%">
                    <el-option label="奖励" value="REWARD"></el-option>
                    <el-option label="中性" value="NEUTRAL"></el-option>
                    <el-option label="惩罚" value="PENALTY"></el-option>
                  </el-select>
                </template>
              </el-table-column>
              <el-table-column :label="columnLabels.coefficient" :width="columnWidths.coefficient">
                <template #default="scope">
                  <el-input
                    v-model="scope.row.coefficient"
                    placeholder="0~9.9999"
                    size="small"
                  ></el-input>
                </template>
              </el-table-column>
              <el-table-column :label="columnLabels.description" :width="columnWidths.description">
                <template #default="scope">
                  <el-input
                    v-model="scope.row.description"
                    placeholder="说明（可选）"
                    size="small"
                  ></el-input>
                </template>
              </el-table-column>
              <el-table-column :label="columnLabels.sort" :width="columnWidths.sort">
                <template #default="scope">
                  <el-input-number
                    v-model="scope.row.sort"
                    :min="1"
                    size="small"
                    controls-position="right"
                    class="level-sort-input"
                  ></el-input-number>
                </template>
              </el-table-column>
              <el-table-column :label="columnLabels.delete" :width="columnWidths.delete">
                <template #default="scope">
                  <el-button
                    type="danger"
                    link
                    size="small"
                    :disabled="form.items.length <= 1"
                    @click="removeItem(scope.$index)"
                  >
                    <el-icon><delete /></el-icon>
                  </el-button>
                </template>
              </el-table-column>
            </el-table>
            <el-button size="small" class="add-level-button" @click="addItem">
              <el-icon><plus /></el-icon>
              添加等级
            </el-button>
          </div>
        </el-form-item>

        <el-alert
          v-if="validationErrors.length > 0"
          type="error"
          :closable="false"
          show-icon
          class="error-alert"
        >
          <template #title>请修正以下错误</template>
          <ul class="error-list">
            <li v-for="(err, idx) in validationErrors" :key="idx">{{ err.message }}</li>
          </ul>
        </el-alert>
      </el-form>
    </div>

    <template #footer>
      <el-button @click="handleClose">取消</el-button>
      <el-button
        type="primary"
        :loading="submitting"
        :disabled="invalidSource"
        @click="handleSubmit"
      >
        {{ isEdit ? '保存' : '创建' }}
      </el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
/**
 * 部门考核系数方案编辑弹窗（T-0038 G2 移植）
 *
 * 自旧 `src/views/performance/v2/schemes/DepartmentSchemeEditor.vue`（只读
 * 参照基准 commit 76d3468，269 行）等价改写，校验复用 performance-shared
 * 的 validateDepartmentSchemeItems / validateSchemeName（严禁复制函数体），
 * 列宽/列头/使用说明复用 models/scheme-editor-layout.ts（旧
 * schemeEditorLayout.js:36/57/94 的冻结值）。
 *
 * 行为要点（逐条对照旧文件）：
 * - 编辑/复制打开时 GET /schemes/department/{schemeId} 预填；复制名追加
 *   ' (副本)'；编辑记录 rootVersion 作为 expectedVersion 唯一来源（旧
 *   :161-191）。
 * - 幂等键语义（旧 :137-141,166-167,215-216）：弹窗打开（initForm）时生成
 *   一次会话键，每次提交尝试复用——网络中断等未知结果重试时同键重放，
 *   绝不产生重复方案。
 * - 校验时机（旧 :197-203 注释）：仅提交时运行 validateDepartmentSchemeItems，
 *   编辑中途不为未完成的兄弟空行抛阻断错误。
 * - 提交载荷（旧 :204-227）：effectiveFromPeriod = 当前周期；name/threshold/
 *   items 逐项 trim；description 为空显式发 null；编辑追加
 *   expectedVersion = rootVersion（乐观锁版本语义零改动）。
 * - 错误分流（旧 :232-249）：陈旧版本 → 警告引导重开；未知传输结果 →
 *   错误提示并保留会话键；其余 → 展示后端 message + Result.data.details
 *   批量校验明细。
 */
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import type { FormRules } from 'element-plus'
import { Delete, Plus } from '@element-plus/icons-vue'
import {
  generateIdempotencyKey,
  getDepartmentScheme,
  createDepartmentScheme,
  updateDepartmentScheme
} from '@/api/performance-v2-settings'
import type { PeriodRef, SchemeLevelItem } from '@/api/performance-v2-settings'
import {
  validateDepartmentSchemeItems,
  validateSchemeName,
  isStaleVersionError,
  isUnknownResultError,
  messageOf,
  validationDetailsOf
} from '@/modules/performance-shared'
import type { SchemeValidationError } from '@/modules/performance-shared'
import {
  SCHEME_EDITOR_DIALOG_WIDTH,
  DEPARTMENT_SCHEME_COLUMN_WIDTHS,
  DEPARTMENT_SCHEME_COLUMN_LABELS,
  DEPARTMENT_SCHEME_USAGE_NOTES
} from '../../models/scheme-editor-layout'
import { formatPeriodLabel } from '../../composables/useDepartmentSchemes'
import { isPresentValue } from '../../models/valueGuards'

/** 等级行的编辑态形状（表单内均为字符串输入） */
interface EditorLevelItem {
  code: string
  name: string
  coefficient: string
  category: string
  description: string
  sort: number
}

const props = defineProps<{
  /** 弹窗可见性（v-model:visible） */
  visible: boolean
  /** 编辑目标方案根 id（新建为 null） */
  schemeId: string | number | null
  /** 复制来源方案根 id（非复制为 null） */
  copyFromId: string | number | null
  /** 当前考核周期（periodType + periodKey） */
  period: PeriodRef
}>()

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void
  (e: 'saved'): void
}>()

const loading = ref(false)
const submitting = ref(false)
const dialogWidth = SCHEME_EDITOR_DIALOG_WIDTH
const columnWidths = DEPARTMENT_SCHEME_COLUMN_WIDTHS
const columnLabels = DEPARTMENT_SCHEME_COLUMN_LABELS
const usageNotes = DEPARTMENT_SCHEME_USAGE_NOTES
const validationErrors = ref<SchemeValidationError[]>([])
/** 根的权威版本：编辑提交时作为 expectedVersion（乐观锁零改动） */
const rootVersion = ref<number | null>(null)
/** 会话幂等键：initForm 生成一次，提交重试复用（非响应式内部值） */
let idempotencyKey: string | null = null
/** 单调请求序号，防止上一会话的迟到详情请求覆盖当前会话 */
let loadSeq = 0

/** 新建等级行默认值（旧 :130/:189/:194） */
function defaultItem(sort = 1): EditorLevelItem {
  return { code: '', name: '', coefficient: '', category: 'NEUTRAL', description: '', sort }
}

const form = reactive({
  name: '',
  threshold: null as number | null,
  items: [defaultItem()] as EditorLevelItem[]
})

const rules: FormRules = {
  name: [{ required: true, message: '请输入方案名称', trigger: 'blur' }],
  threshold: [{ required: true, message: '请输入连续月阈值', trigger: 'change' }]
}

const isCopy = computed(() => props.copyFromId != null)
const isEdit = computed(() => props.schemeId != null && !isCopy.value)
const invalidSource = computed(
  () =>
    (isEdit.value && !isPresentValue(props.schemeId)) ||
    (isCopy.value && !isPresentValue(props.copyFromId))
)

const modalTitle = computed(function () {
  if (isCopy.value) return '复制部门考核系数方案'
  if (isEdit.value) return '编辑部门考核系数方案'
  return '新建部门考核系数方案'
})

function finiteOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

watch(
  () => props.visible,
  function (visible) {
    if (visible) initForm()
  }
)

/** 打开时初始化（旧 :161-191）：重置表单并生成会话键；编辑/复制预填详情 */
function initForm(): void {
  const seq = ++loadSeq
  loading.value = false
  submitting.value = false
  validationErrors.value = []
  rootVersion.value = null
  form.name = ''
  form.threshold = null
  form.items = [defaultItem()]
  idempotencyKey = generateIdempotencyKey()
  if (invalidSource.value) {
    validationErrors.value = [{ index: -1, field: 'name', message: '方案标识无效，请关闭后重试' }]
    return
  }
  const sourceId = isEdit.value ? props.schemeId : isCopy.value ? props.copyFromId : null
  if (isPresentValue(sourceId)) {
    loading.value = true
    getDepartmentScheme(sourceId, {
      periodType: props.period.periodType,
      periodKey: props.period.periodKey
    }).then(
      function (data) {
        if (seq !== loadSeq) return
        const baseName = data.name || ''
        form.name = isCopy.value ? baseName + ' (副本)' : baseName
        form.threshold = finiteOrNull(data.threshold)
        form.items = (data.levels || []).map((item) => ({
          code: item.code,
          name: item.name,
          coefficient: item.coefficient,
          category: item.category,
          description: item.description || '',
          sort: item.sort
        }))
        if (isEdit.value) rootVersion.value = finiteOrNull(data.rootVersion)
        loading.value = false
      },
      function () {
        if (seq !== loadSeq) return
        // 普通读：全局拦截器已提示一次后端 message，弹窗不重复提示
        loading.value = false
      }
    )
  }
}

/** 添加等级：sort 取现有最大值 + 1，类别默认中性（旧 :192-195） */
function addItem(): void {
  const maxSort = form.items.reduce((max, item) => Math.max(max, item.sort || 0), 0)
  form.items.push(defaultItem(maxSort + 1))
}

function removeItem(index: number): void {
  form.items.splice(index, 1)
}

/**
 * 等级配置校验（旧 :197-203）：仅提交时运行，避免编辑中途对尚未完成的
 * 兄弟空行抛阻断错误。
 */
function validateLevels(): boolean {
  const result = validateDepartmentSchemeItems(form.items, form.threshold)
  validationErrors.value = result.errors
  return result.valid
}

/** 提交（旧 :204-249）：校验 → 组装载荷 → 创建/更新 → 错误分流 */
async function handleSubmit(): Promise<void> {
  if (invalidSource.value) {
    ElMessage.error('方案标识无效，请关闭后重试')
    return
  }
  const nameResult = validateSchemeName(form.name)
  if (!nameResult.valid) {
    ElMessage.warning(nameResult.message || '方案名称不能为空')
    return
  }
  if (!validateLevels()) {
    ElMessage.warning('请修正等级配置错误')
    return
  }

  // 契约零改动：description 为空时显式发 null（旧 :212）
  const items: SchemeLevelItem[] = form.items.map((item) => ({
    code: item.code.trim(),
    name: item.name.trim(),
    coefficient: String(item.coefficient).trim(),
    category: item.category,
    description: item.description ? item.description.trim() : null,
    sort: item.sort
  }))

  // 复用会话键：未知结果重试重放同一命令（旧 :215-216）
  const key = idempotencyKey as string
  const payloadBase = {
    effectiveFromPeriod: {
      periodType: props.period.periodType,
      periodKey: props.period.periodKey
    },
    name: form.name.trim(),
    threshold: form.threshold as number,
    items
  }
  submitting.value = true
  try {
    if (isEdit.value) {
      await updateDepartmentScheme(
        props.schemeId as string | number,
        { ...payloadBase, expectedVersion: rootVersion.value as number },
        key
      )
    } else {
      await createDepartmentScheme(payloadBase, key)
    }
    submitting.value = false
    ElMessage.success(isEdit.value ? '保存成功' : '创建成功')
    emit('saved')
  } catch (e) {
    submitting.value = false
    if (isStaleVersionError(e)) {
      ElMessage.warning('数据已被他人更新，请关闭后重新打开编辑')
    } else if (isUnknownResultError(e)) {
      // 传输失败业务结果未知：保留会话幂等键，重试同键重放（旧 :236-240）
      ElMessage.error(
        isEdit.value
          ? '网络中断，保存结果未知；请检查网络后重试'
          : '网络中断，创建结果未知；请检查网络后重试'
      )
    } else {
      ElMessage.error(messageOf(e))
      // 批量校验明细在 Result.data.details（旧 :243-248），逐条渲染
      validationErrors.value = validationDetailsOf(e).map(function (entry) {
        const detail = entry as { message?: string; code?: string }
        return { index: -1, field: 'items', message: detail.message || detail.code || null }
      })
    }
  }
}

function handleClose(): void {
  emit('update:visible', false)
}

function handleVisibleChange(value: boolean): void {
  if (!value) handleClose()
}
</script>

<style scoped>
.level-editor {
  border: 1px solid var(--line);
  padding: 12px;
  border-radius: var(--radius-input);
}

.editor-usage-notes {
  color: var(--muted);
  font-size: var(--font-size-mini);
  line-height: 1.6;
  margin-bottom: 10px;
}

.editor-usage-notes-title {
  font-weight: 600;
  margin-bottom: 4px;
}

.editor-usage-notes ul {
  margin: 0;
  padding-left: 18px;
}

.level-sort-input {
  width: 100%;
}

.add-level-button {
  margin-top: 8px;
  width: 100%;
}

.error-alert {
  margin-bottom: 16px;
}

.error-list {
  margin: 8px 0;
  padding-left: 20px;
}
</style>
