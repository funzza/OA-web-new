<template>
  <el-dialog
    :model-value="modelValue"
    title="查看考核明细"
    width="80%"
    center
    append-to-body
    @update:model-value="onVisibleChange"
    @opened="handleOpened"
    @closed="handleClosed"
  >
    <VFormJsonRenderer v-if="showInner" ref="rendererRef" :form-json="formDoc" />
  </el-dialog>
</template>

<script setup lang="ts">
/**
 * 考核详情弹窗（T-0037 result-progress 组）
 *
 * 对照旧 src/views/performance/resultManagement/EmployeeAssessmentResult.vue:
 * - 弹窗壳 :129-142（标题「查看考核明细」width 80%，opened 加载 / closed 清空）
 * - loadFormJson :488-502：GET /performance/formBuilder/getJson {staffId,entId}
 *   （entId 取 userInfo.entId 兜底 1）；formJson 经 normalizeVFormDocument 归一
 *   后传入 VFormJsonRenderer（旧直传 v-form-render，空串渲染空白 → 新仓按空文档等价）
 * - loadFormData :504-525：按员工自身考核周期分流——月度
 *   getNonOwnedProjectTeamEvaluationData 附 month(yyyy-MM)，季度
 *   getOwnedProjectTeamEvaluationData 附 year+quarter
 * - LI-046 :540-543：performance_evaluation_grade int → String 后回填
 * - :545-546：setFormData 后 disableWidgets(getFieldWidgets()) 全字段只读
 */
import { nextTick, ref } from 'vue'
import { ElLoading, ElMessage } from 'element-plus'
import VFormJsonRenderer from '@/flow/dynamic-form/VFormJsonRenderer.vue'
import { tryNormalizeVFormDocument, type VFormDocument } from '@/flow/dynamic-form'
import { useAuthStore } from '@/stores/auth'
import {
  getJson,
  getNonOwnedProjectTeamEvaluationData,
  getOwnedProjectTeamEvaluationData,
  type EmployeeAssessmentResultItem,
  type EvaluationFormDataMap,
  type ProjectTeamEvaluationParams
} from '@/api/performance-v1'
import { PERFORMANCE_CYCLE } from '@/modules/performance-shared'
import { normalizeEnumNumber, normalizeGradeFieldValue } from '../composables/assessmentResultPure'

const props = defineProps<{
  modelValue: boolean
  /** 「查看」目标行（旧 pendingItem） */
  item: EmployeeAssessmentResultItem | null
  /** 筛选栏当前月份 yyyy-MM（月度详情数据源，旧 selectedMonth） */
  selectedMonth: string
  /** 筛选栏当前年份（季度详情数据源，旧 queryForm.year） */
  year: number | string | null
  /** 筛选栏当前季度（季度详情数据源，旧 queryForm.quarter） */
  quarter: number | string | null
}>()

const emit = defineEmits<{ (e: 'update:modelValue', value: boolean): void }>()

const rendererRef = ref<InstanceType<typeof VFormJsonRenderer> | null>(null)
/** opened 后才挂载渲染层（旧 showDetail） */
const showInner = ref(false)
/** 归一后的 formJson（旧 formJson） */
const formDoc = ref<VFormDocument | null>(null)

function onVisibleChange(value: boolean): void {
  emit('update:modelValue', value)
}

/** 旧 handleDialogOpened :462-486：显示渲染层 → loading → 载入结构 → 载入数据 */
async function handleOpened(): Promise<void> {
  if (!props.item) return
  let loadingInstance: { close(): void } | null = null
  try {
    showInner.value = true
    await nextTick()
    loadingInstance = ElLoading.service({ lock: true, text: '数据加载中...' })
    await loadFormJson()
    await loadFormData()
    await nextTick()
  } catch (error) {
    ElMessage.error((error as Error)?.message || '数据加载失败')
  } finally {
    loadingInstance?.close()
  }
}

/** 旧 handleDialogClosed :550-555：清空渲染层与表单数据 */
function handleClosed(): void {
  showInner.value = false
  formDoc.value = null
}

/** 旧 loadFormJson :488-502 */
async function loadFormJson(): Promise<void> {
  const item = props.item as EmployeeAssessmentResultItem
  const authStore = useAuthStore()
  const entId = authStore.userInfo?.entId ? authStore.userInfo.entId : 1
  const res = await getJson({ staffId: item.staffId as number | string, entId })
  if (res === '') {
    // 旧页把空串直接交给 v-form-render 渲染空白；新仓渲染层要求归一，空数据按空文档处理
    formDoc.value = null
    return
  }
  const attempt = tryNormalizeVFormDocument(res)
  if (!attempt.ok) {
    throw new Error(attempt.error?.message || '数据加载失败')
  }
  formDoc.value = attempt.document
  await nextTick()
  if (!rendererRef.value) {
    throw new Error('表单组件未正确初始化')
  }
}

/** 旧 loadFormData :504-548（含 LI-046 回填转换与全字段禁用） */
async function loadFormData(): Promise<void> {
  const item = props.item as EmployeeAssessmentResultItem
  const cycle = normalizeEnumNumber(item.performanceCycle, PERFORMANCE_CYCLE.MONTHLY)
  const params: ProjectTeamEvaluationParams = { staffId: item.staffId as number | string }

  // 月度模式传 month 参数（yyyy-MM），季度模式不传 month（旧 :509-517）
  if (cycle !== PERFORMANCE_CYCLE.QUARTERLY && props.selectedMonth) {
    params.month = props.selectedMonth
  }
  // 季度模式传 year + quarter（取筛选栏当前值）
  if (cycle === PERFORMANCE_CYCLE.QUARTERLY) {
    params.year = props.year as number | string
    params.quarter = props.quarter as number | string
  }

  // 按员工自己的考核周期取数据，兼容 Jackson2Object 空串与字符串 '0'/'1'（旧 :519-525）
  const res =
    cycle === PERFORMANCE_CYCLE.QUARTERLY
      ? await getOwnedProjectTeamEvaluationData(params)
      : await getNonOwnedProjectTeamEvaluationData(params)
  if (!res) return

  let parsedData: EvaluationFormDataMap
  try {
    parsedData = JSON.parse(res) as EvaluationFormDataMap
  } catch (parseErr) {
    throw new Error(`数据解析失败: ${(parseErr as Error).message}`)
  }

  await nextTick()
  const renderer = rendererRef.value
  if (!renderer) return
  // LI-046：等级字段 int 与 radio 字符串 value 不匹配不回填，统一转字符串后再回填
  normalizeGradeFieldValue(parsedData)
  renderer.setFormData(parsedData)
  // 全字段只读（旧 :545-546）
  renderer.disableWidgets(renderer.getFieldWidgets())
}

defineExpose({ handleOpened })
</script>
