/**
 * 个人考核系数方案编辑器（新建/编辑/复制）composable（T-0038 G1 移植）
 *
 * 自旧 `src/views/performance/v2/schemes/PersonalSchemeEditor.vue`（只读
 * 参照基准 commit 76d3468，332 行）的 script 段（:133-319）等价改写：
 * Vue3 `<script setup>` 无 options API，表单态/计算属性/提交管道拆入本
 * composable，弹窗外壳与等级表模板留在 PersonalSchemeEditorDialog.vue。
 * 行为零改动，逐条对照行号见 docs/checklists/fragments-t0038/G1.md。
 *
 * 幂等键语义（旧 :173-176 注释与 :211）：一个编辑器会话 = 一个逻辑命令，
 * 弹窗打开（initForm）时生成一次，之后的每次提交尝试沿用同一键——网络超时
 * 重试重放完全相同的 method/path/scope/payload/key。
 *
 * 错误处理（旧 :297-309）：版本冲突（isStaleVersionError）→ 警告提示要求
 * 关闭重开；其余 → 错误提示 + 批量校验 details 经 validationDetailsOf 渲染
 * 进表单错误列表（最终契约在 error.data.details，绝不在 error.details）。
 * rejected 先经共享层 normalizeWriteError 归一化为旧链路口径的原始 Result
 * （见 usePersonalSchemes.ts 头注释；实现在 performance-shared/
 * resultEnvelope.ts，T-0043 单一来源）。
 */
import { computed, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import {
  createPersonalScheme,
  generateIdempotencyKey,
  getPersonalScheme,
  updatePersonalScheme
} from '@/api/performance-v2-settings'
import type {
  PeriodRef,
  PersonalSchemeCreateBody,
  PersonalSchemeUpdateBody
} from '@/api/performance-v2-settings'
import {
  isStaleVersionError,
  messageOf,
  normalizeWriteError,
  validatePersonalSchemeItems,
  validateSchemeName,
  validationDetailsOf
} from '@/modules/performance-shared'
import type { PersonalSchemeItem } from '@/modules/performance-shared'
import {
  PERSONAL_SCHEME_COLUMN_LABELS,
  PERSONAL_SCHEME_COLUMN_WIDTHS,
  PERSONAL_SCHEME_USAGE_NOTES,
  SCHEME_EDITOR_DIALOG_WIDTH
} from '../models/scheme-editor-layout'
import { isPresentValue } from '../models/valueGuards'

/** 表单内的区间行（旧 data form.items 行形状） */
export interface PersonalSchemeFormItem {
  minInclusive: number | null
  maxInclusive: number | null
  grade: string
  coefficient: string
  description: string
  sort: number
}

/** 默认区间行（旧 :163-166 与 :244）：0~120 单行、等级/系数留空、sort 1 */
function defaultFormItem(): PersonalSchemeFormItem {
  return {
    minInclusive: 0,
    maxInclusive: 120,
    grade: '',
    coefficient: '',
    description: '',
    sort: 1
  }
}

/** 提交载荷区间项（旧 handleSubmit :265-274 的 map 输出；description 显式 null） */
export interface EditorIntervalItem {
  minInclusive: number
  maxInclusive: number
  grade: string
  coefficient: string
  description: string | null
  sort: number
}

/** 创建载荷（旧 body 形状，契约零改动） */
export interface EditorSaveBody {
  effectiveFromPeriod: PeriodRef
  name: string
  items: EditorIntervalItem[]
}

/** 更新载荷：创建体 + 根的权威 rootVersion（旧 body.expectedVersion） */
export interface EditorUpdateBody extends EditorSaveBody {
  expectedVersion: number
}

/** 校验错误项（模板 error-list 渲染形状，message 允许透传后端 code） */
export interface EditorValidationError {
  message: unknown
}

/** 提示面（结构兼容 ElMessage，单测注入 spy） */
export interface EditorMessager {
  success(message: string): void
  warning(message: string): void
  error(message: string): void
}

/** usePersonalSchemeEditor 注入选项 */
export interface UsePersonalSchemeEditorOptions {
  /** 当前周期（父层保证 hasValidPeriod 后才可能打开编辑器） */
  period: () => PeriodRef
  /** 编辑目标根 id（null=非编辑） */
  schemeId: () => string | number | null
  /** 复制来源根 id（null=非复制） */
  copyFromId: () => string | number | null
  /** 保存成功回调（旧 $emit('saved')：父层关弹窗并重载列表） */
  onSaved: () => void
  /** 关闭回调（旧 $emit('update:visible', false)） */
  onClose: () => void
  /** 提示注入（缺省 ElMessage；单测注入 spy 断言文案） */
  message?: EditorMessager
  /** 幂等键生成注入（缺省 api 层实现；单测注入序列 spy 断言会话复用） */
  generateIdempotencyKey?: () => string
}

/** usePersonalSchemeEditor 返回面（弹窗模板消费） */
export function usePersonalSchemeEditor(options: UsePersonalSchemeEditorOptions) {
  const messager: EditorMessager = options.message || {
    success: (msg) => {
      ElMessage.success(msg)
    },
    warning: (msg) => {
      ElMessage.warning(msg)
    },
    error: (msg) => {
      ElMessage.error(msg)
    }
  }
  const generateKey = options.generateIdempotencyKey || generateIdempotencyKey

  const loading = ref(false)
  const submitting = ref(false)
  /** 表单（旧 data form :161-166） */
  const form = reactive<{ name: string; items: PersonalSchemeFormItem[] }>({
    name: '',
    items: [defaultFormItem()]
  })
  /** 区间校验错误列表（旧 data validationErrors） */
  const validationErrors = ref<EditorValidationError[]>([])
  /** 编辑目标的根权威版本（旧 data rootVersion；expectedVersion 唯一来源） */
  const rootVersion = ref<number | null>(null)
  /** 编辑目标载入时的状态（旧 data loadedStatus；DISABLED → 编辑新版本语义） */
  const loadedStatus = ref<string | null>(null)
  /**
   * 本编辑器会话的幂等键（旧 data idempotencyKey）：initForm 时生成一次，
   * 每次提交尝试沿用。
   */
  let idempotencyKey: string | null = null
  /** 单调请求序号，防止上一会话的迟到详情请求覆盖当前会话 */
  let loadSeq = 0

  // 布局常量（旧 data :157-160；展示冻结值来自 models/scheme-editor-layout）
  const dialogWidth = SCHEME_EDITOR_DIALOG_WIDTH
  const columnWidths = PERSONAL_SCHEME_COLUMN_WIDTHS
  const columnLabels = PERSONAL_SCHEME_COLUMN_LABELS
  const usageNotes = PERSONAL_SCHEME_USAGE_NOTES

  /** 复制模式（旧 computed :185；null/undefined 之外一律视为复制意图） */
  const isCopy = computed(() => options.copyFromId() != null)
  /** 编辑模式（旧 computed :184：schemeId 非空哨兵且非复制） */
  const isEdit = computed(() => options.schemeId() != null && options.copyFromId() == null)
  /** 源标识非法（如 Jackson null -> "" 导致的空串主键）：显式阻断，绝不退化为新建 */
  const invalidSource = computed(
    () =>
      (isEdit.value && !isPresentValue(options.schemeId())) ||
      (isCopy.value && !isPresentValue(options.copyFromId()))
  )
  /** 编辑已停用方案 = 生成本期之后的另一份草稿（旧 computed :187-189） */
  const editingDisabledScheme = computed(() => isEdit.value && loadedStatus.value === 'DISABLED')

  /** 弹窗标题（旧 computed :190-195） */
  const modalTitle = computed(() => {
    if (isCopy.value) return '复制个人考核系数方案'
    if (isEdit.value && editingDisabledScheme.value) return '编辑新版本（个人考核系数方案）'
    if (isEdit.value) return '编辑个人考核系数方案'
    return '新建个人考核系数方案'
  })

  /** 覆盖可视化（旧 computed :196-198）：无校验错误且至少一行 → 完整覆盖 */
  const coverageValid = computed(() => validationErrors.value.length === 0 && form.items.length > 0)

  /**
   * 打开/重置表单（旧 watch visible → initForm :200-202 与 :204-248）：清
   * 校验/rootVersion/loadedStatus/form，生成会话幂等键；编辑/复制先读源方案预填
   * （复制名追加「 (副本)」），新建落默认单行。
   */
  function initForm(): void {
    const seq = ++loadSeq
    loading.value = false
    submitting.value = false
    validationErrors.value = []
    rootVersion.value = null
    loadedStatus.value = null
    form.name = ''
    form.items = [defaultFormItem()]
    idempotencyKey = generateKey()

    if (invalidSource.value) {
      validationErrors.value = [{ message: '方案标识无效，请关闭后重试' }]
      return
    }
    if (isEdit.value || isCopy.value) {
      const sourceId = isEdit.value ? options.schemeId() : options.copyFromId()
      if (!isPresentValue(sourceId)) return
      loading.value = true
      const period = options.period()
      getPersonalScheme(sourceId, {
        periodType: period.periodType,
        periodKey: period.periodKey
      }).then(
        function (data) {
          if (seq !== loadSeq) return
          const baseName = data.name || ''
          form.name = isCopy.value ? baseName + ' (副本)' : baseName
          form.items = (data.items || []).map(function (item) {
            return {
              minInclusive: item.minInclusive,
              maxInclusive: item.maxInclusive,
              grade: item.grade,
              coefficient: item.coefficient,
              description: item.description ? String(item.description) : '',
              sort: item.sort
            }
          })
          if (isEdit.value) {
            rootVersion.value =
              typeof data.rootVersion === 'number' && Number.isFinite(data.rootVersion)
                ? data.rootVersion
                : null
          }
          if (isEdit.value) loadedStatus.value = data.status || null
          loading.value = false
        },
        function () {
          if (seq !== loadSeq) return
          // 普通读：公共拦截器已提示一次后端 message；本页不重复 toast
          // （旧 :235-239 注释），仅结束 loading。
          loading.value = false
        }
      )
    }
  }

  /** 追加区间行：sort 取现有最大值 + 1（旧 :249-252） */
  function addItem(): void {
    const maxSort = form.items.reduce(function (max, item) {
      return Math.max(max, item.sort || 0)
    }, 0)
    form.items.push({
      minInclusive: null,
      maxInclusive: null,
      grade: '',
      coefficient: '',
      description: '',
      sort: maxSort + 1
    })
  }

  /** 删除区间行（旧 :253；删除按钮在仅剩一行时禁用） */
  function removeItem(index: number): void {
    form.items.splice(index, 1)
  }

  /** 区间即时校验（旧 :254-258） */
  function validateIntervals(): boolean {
    const result = validatePersonalSchemeItems(form.items as PersonalSchemeItem[])
    validationErrors.value = result.errors.map(function (error) {
      return { message: error.message }
    })
    return result.valid
  }

  /**
   * 提交（旧 :259-309 handleSubmit）：名称/区间前端校验通过才发请求；编辑
   * 携带 expectedVersion=rootVersion（乐观锁）并走 PUT，否则 POST 创建；
   * 会话幂等键原样回传。
   */
  function handleSubmit(): void {
    if (invalidSource.value) {
      messager.error('方案标识无效，请关闭后重试')
      return
    }
    const nameResult = validateSchemeName(form.name)
    const period = options.period()
    const body: EditorSaveBody = {
      effectiveFromPeriod: { periodType: period.periodType, periodKey: period.periodKey },
      name: form.name.trim(),
      items: form.items.map(function (item) {
        return {
          minInclusive: item.minInclusive as number,
          maxInclusive: item.maxInclusive as number,
          grade: item.grade.trim(),
          coefficient: String(item.coefficient).trim(),
          description: item.description ? item.description.trim() : null,
          sort: item.sort
        }
      })
    }
    // 复用会话键，使未知结果的重试重放同一命令（旧 :276-277 注释）
    const key = idempotencyKey as string
    if (!nameResult.valid) {
      messager.warning(nameResult.message as string)
      return
    }
    if (!validateIntervals()) {
      messager.warning('请修正区间配置错误')
      return
    }

    submitting.value = true
    const schemeId = options.schemeId()
    const updateBody: PersonalSchemeUpdateBody = {
      ...body,
      expectedVersion: rootVersion.value as number
    }
    const createBody: PersonalSchemeCreateBody = body
    const promise = isEdit.value
      ? updatePersonalScheme(schemeId as string | number, updateBody, key)
      : createPersonalScheme(createBody, key)
    promise.then(
      function () {
        submitting.value = false
        if (isEdit.value && editingDisabledScheme.value) {
          messager.success('已保存新的草稿版本，可在列表中执行启用')
        } else {
          messager.success(isEdit.value ? '保存成功' : '创建成功')
        }
        options.onSaved()
      },
      function (error: unknown) {
        submitting.value = false
        const result = normalizeWriteError(error)
        if (isStaleVersionError(result)) {
          messager.warning('数据已被他人更新，请关闭后重新打开编辑')
          return
        }
        messager.error(messageOf(result))
        // 最终 Result 契约：批量校验 details 在 Result.data.details
        // （error.data.details），绝不在 error.details（旧 :303-308 注释）
        validationErrors.value = validationDetailsOf(result).map(function (detail) {
          const record = detail as { message?: unknown; code?: unknown }
          return { message: record.message || record.code }
        })
      }
    )
  }

  /** 关闭弹窗（旧 :311 handleClose → update:visible false） */
  function handleClose(): void {
    options.onClose()
  }

  return {
    loading,
    submitting,
    form,
    validationErrors,
    dialogWidth,
    columnWidths,
    columnLabels,
    usageNotes,
    isEdit,
    isCopy,
    invalidSource,
    editingDisabledScheme,
    modalTitle,
    coverageValid,
    initForm,
    addItem,
    removeItem,
    validateIntervals,
    handleSubmit,
    handleClose
  }
}
