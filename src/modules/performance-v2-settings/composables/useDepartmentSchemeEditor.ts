/**
 * 部门考核系数方案弹窗表单状态与提交编排 composable
 */
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage, type FormRules } from 'element-plus'
import {
  createDepartmentScheme,
  generateIdempotencyKey,
  getDepartmentScheme,
  updateDepartmentScheme,
  type PeriodRef,
  type SchemeLevelItem
} from '@/api/performance-v2-settings'
import {
  isStaleVersionError,
  isUnknownResultError,
  messageOf,
  validateDepartmentSchemeItems,
  validateSchemeName,
  validationDetailsOf,
  type SchemeValidationError
} from '@/modules/performance-shared'
import { isPresentValue } from '../models/valueGuards'

/** 等级行的编辑态形状（表单内均为字符串输入） */
export interface EditorLevelItem {
  code: string
  name: string
  coefficient: string
  category: string
  description: string
  sort: number
}

export interface DepartmentSchemeEditorProps {
  visible: boolean
  schemeId: string | number | null
  copyFromId: string | number | null
  period: PeriodRef
}

/** 新建等级行默认值 */
export function createDefaultLevelItem(sort = 1): EditorLevelItem {
  return { code: '', name: '', coefficient: '', category: 'NEUTRAL', description: '', sort }
}

function finiteOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

export function useDepartmentSchemeEditor(props: DepartmentSchemeEditorProps, onSaved: () => void) {
  const loading = ref(false)
  const submitting = ref(false)
  const validationErrors = ref<SchemeValidationError[]>([])
  /** 根的权威版本：编辑提交时作为 expectedVersion */
  const rootVersion = ref<number | null>(null)
  /** 会话幂等键：initForm 生成一次，提交重试复用 */
  let idempotencyKey: string | null = null
  /** 单调请求序号，防止上一会话的迟到详情请求覆盖当前会话 */
  let loadSeq = 0

  const form = reactive({
    name: '',
    threshold: null as number | null,
    items: [createDefaultLevelItem()] as EditorLevelItem[]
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

  const modalTitle = computed(() => {
    if (isCopy.value) return '复制部门考核系数方案'
    if (isEdit.value) return '编辑部门考核系数方案'
    return '新建部门考核系数方案'
  })

  function initForm(): void {
    const seq = ++loadSeq
    loading.value = false
    submitting.value = false
    validationErrors.value = []
    rootVersion.value = null
    form.name = ''
    form.threshold = null
    form.items = [createDefaultLevelItem()]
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
        (data) => {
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
        () => {
          if (seq !== loadSeq) return
          loading.value = false
        }
      )
    }
  }

  watch(
    () => props.visible,
    (visible) => {
      if (visible) initForm()
    }
  )

  function addItem(): void {
    const maxSort = form.items.reduce((max, item) => Math.max(max, item.sort || 0), 0)
    form.items.push(createDefaultLevelItem(maxSort + 1))
  }

  function removeItem(index: number): void {
    form.items.splice(index, 1)
  }

  function validateLevels(): boolean {
    const result = validateDepartmentSchemeItems(form.items, form.threshold)
    validationErrors.value = result.errors
    return result.valid
  }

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

    const items: SchemeLevelItem[] = form.items.map((item) => ({
      code: item.code.trim(),
      name: item.name.trim(),
      coefficient: String(item.coefficient).trim(),
      category: item.category,
      description: item.description ? item.description.trim() : null,
      sort: item.sort
    }))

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
      onSaved()
    } catch (e) {
      submitting.value = false
      if (isStaleVersionError(e)) {
        ElMessage.warning('数据已被他人更新，请关闭后重新打开编辑')
      } else if (isUnknownResultError(e)) {
        ElMessage.error(
          isEdit.value
            ? '网络中断，保存结果未知；请检查网络后重试'
            : '网络中断，创建结果未知；请检查网络后重试'
        )
      } else {
        ElMessage.error(messageOf(e))
        validationErrors.value = validationDetailsOf(e).map((entry) => {
          const detail = entry as { message?: string; code?: string }
          return { index: -1, field: 'items', message: detail.message || detail.code || null }
        })
      }
    }
  }

  return {
    loading,
    submitting,
    validationErrors,
    form,
    rules,
    isEdit,
    invalidSource,
    modalTitle,
    addItem,
    removeItem,
    handleSubmit
  }
}
