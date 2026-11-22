/**
 * 用车申请表单状态与流程动作编排
 * 对照旧前端：UseCarApply.vue（754 行，基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
 * 关键复刻点：
 * - 新建态默认值（旧 :451-457）：wfId/wfInstId 取路由、applyDate=当天、申请人取当前用户
 * - 详情合并（旧 :484-530）：wfBaseMsg + carUse 逐键 hasOwnProperty 守卫合并，日期格式化
 * - wfTitle 生成式覆盖（旧 :370-375 computed ok() 渲染即覆盖）：useReason 变化与详情回填后均覆盖
 * - 日期联动 watch（旧 :340-368，含旧文案错位保真复刻）
 * - 保存不校验（旧 :631-640 校验被注释）；提交走 validateForm 文案链（旧 :603-629）
 * 依据：T-0050 分片 A、AGENTS.md §6（逻辑与视图分离、单文件 ≤ 400 行）
 */

import { reactive, ref, computed, watch, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import {
  getCarUserTypeDictApi,
  getUseCarInfoApi,
  listCanUseCarApi,
  saveUseCarApi,
  submitUseCarApi,
  type CanUseCarItem
} from '@/api/flow/admin-general'
import { useFlowState } from '@/flow/composables/useFlowState'
import { resolveFlowActions } from '@/flow/composables/resolveFlowActions'
import { useFlowActionController } from '@/flow/composables/useFlowActionController'
import { printWithFallback } from '@/core/lodop'
import type { FlowSectionItem, FlowSectionStatusMap } from '@/flow/types'
import type { UseCarFormModel } from '../types'
import {
  buildAdminGeneralSaveHint,
  buildNowDate,
  buildUseCarWfTitle,
  formatDateStr,
  hasNonEmptyText,
  mergeDetailFields
} from '../utils/adminGeneralPure'
import {
  buildUseCarPayload,
  checkUseCarBeginTimeLink,
  checkUseCarEndTimeLink,
  checkUseCarExpectBackTimeLink,
  createInitialUseCarForm,
  validateUseCarForm
} from './carFlowsPure'

/** 用车类型字典选项（旧 UseCarApply.vue:437-438 getDictValByKeyCode('carUserType')） */
export interface UseCarTypeOption {
  keyValue: string | number
  valueName: string
}

export function useUseCarForm() {
  const route = useRoute()
  const router = useRouter()
  const authStore = useAuthStore()

  const switchType = ref(1)
  const opinion = ref('')
  const useTypeList = ref<UseCarTypeOption[]>([])
  const carList = ref<CanUseCarItem[]>([])
  let isBackfilling = false

  const form = reactive<UseCarFormModel>(
    createInitialUseCarForm(
      (route.query.wfInstId as string) || null,
      (route.query.wfId as string) || null
    )
  )

  const flowState = useFlowState({
    query: computed(() => route.query),
    currentUser: computed(() => authStore.userInfo),
    creatorUserId: computed(() => form.applyMan),
    formWfInstId: computed(() => form.wfInstId),
    switchType
  })

  const isFormEdit = computed(() => flowState.value.isFormEdit)

  const flowActions = computed(() => resolveFlowActions(flowState.value, { canPrint: true }))

  const actionController = useFlowActionController({
    onNavigateBack: () => router.back()
  })

  const sections: FlowSectionItem[] = [
    { id: 'section-base', number: '01', title: '流程基础信息', subtitle: '流程标题与申请信息' },
    { id: 'section-car', number: '02', title: '用车信息', subtitle: '用途、车辆、路线与里程' }
  ]

  /* ---------------- 填写进度状态联动（W3-02 P1-2） ---------------- */

  const carMissingLabels = computed<string[]>(() => {
    const missing: string[] = []
    if (!hasNonEmptyText(form.useType)) missing.push('申请用途')
    if (!hasNonEmptyText(form.destination)) missing.push('目的地')
    if (!hasNonEmptyText(form.beginTime)) missing.push('出发时间')
    if (!hasNonEmptyText(form.expectBackTime)) missing.push('预计返回时间')
    if (!hasNonEmptyText(form.useReason)) missing.push('用车事由')
    return missing
  })

  const carPendingCount = computed(() => carMissingLabels.value.length)

  const sectionStatus = computed<FlowSectionStatusMap>(() => ({
    'section-base':
      hasNonEmptyText(form.applyManName) && hasNonEmptyText(form.applyDate) ? 'done' : 'todo',
    'section-car': carPendingCount.value === 0 ? 'done' : 'todo'
  }))

  const saveHint = computed(() =>
    buildAdminGeneralSaveHint(flowState.value, carMissingLabels.value)
  )

  /**
   * 流程标题生成式覆盖（旧 UseCarApply.vue:371-375）
   * 优先取详情回填或新建态已赋值的申请人姓名，避免审批人查看时覆盖申请人姓名。
   */
  function refreshWfTitle() {
    const applicantName = form.applyManName || String(authStore.userInfo?.userName ?? '')
    form.wfTitle = buildUseCarWfTitle(applicantName, form.useReason)
  }

  watch(
    () => form.useReason,
    () => refreshWfTitle()
  )

  // 日期联动 watch（旧 UseCarApply.vue:340-368，逐条复刻含旧文案；详情回填期间跳过未格式化的原始时间戳互检）
  watch(
    () => form.beginTime,
    () => {
      if (isBackfilling) return
      const errMsg = checkUseCarBeginTimeLink(form.beginTime, form.endTime)
      if (errMsg) {
        ElMessage.warning(errMsg)
        form.beginTime = ''
      }
    }
  )

  watch(
    () => form.endTime,
    () => {
      if (isBackfilling) return
      const errMsg = checkUseCarEndTimeLink(form.beginTime, form.endTime)
      if (errMsg) {
        ElMessage.warning(errMsg)
        form.endTime = ''
      }
    }
  )

  watch(
    () => form.expectBackTime,
    () => {
      if (isBackfilling) return
      const errMsg = checkUseCarExpectBackTimeLink(form.beginTime, form.expectBackTime)
      if (errMsg) {
        ElMessage.warning(errMsg)
        form.expectBackTime = ''
      }
    }
  )

  /** 申请用途切换同步用途名称回显（旧代码编辑态无 change 同步，按任务卡要求补齐） */
  function handleUseTypeChange(val: string | number | null) {
    if (val === null || val === undefined || val === '') {
      form.useTypeName = ''
      return
    }
    const matched = useTypeList.value.find((item) => String(item.keyValue) === String(val))
    form.useTypeName = matched ? matched.valueName : ''
  }

  /** 详情回填（旧 UseCarApply.vue:484-530 getDetail） */
  async function loadDetail(instId: string) {
    const detail = await getUseCarInfoApi(instId)
    const wfBaseMsg = detail.wfBaseMsg || {}
    const carUse = detail.carUse || {}
    isBackfilling = true
    try {
      mergeDetailFields(form, wfBaseMsg, carUse)
      // 后端 StmCarUseServiceImpl:83 未选车保存 0L，回填时归一为空串以防下拉错显 0
      if (form.carId === 0 || form.carId === '0') {
        form.carId = ''
      }
      if (form.useType !== undefined && form.useType !== null && form.useType !== '') {
        form.useType = String(form.useType)
      }
      form.applyDate = formatDateStr(form.applyDate)
      form.beginTime = formatDateStr(form.beginTime)
      form.expectBackTime = formatDateStr(form.expectBackTime)
      form.endTime = formatDateStr(form.endTime)
      // 复刻旧 computed ok() 的覆盖行为：详情回填后 wfTitle 仍以生成式覆盖
      refreshWfTitle()
    } finally {
      isBackfilling = false
    }
  }

  async function initForm() {
    const instId = route.query.wfInstId
    Object.assign(
      form,
      createInitialUseCarForm((instId as string) || null, (route.query.wfId as string) || null)
    )
    opinion.value = ''
    switchType.value = 1

    const user = authStore.userInfo
    // 字典与可用车辆列表（旧 UseCarApply.vue:434-445，失败时保持空列表）
    try {
      const [dictRes, carRes] = await Promise.all([getCarUserTypeDictApi(), listCanUseCarApi()])
      useTypeList.value = (dictRes || []).map((item) => ({
        keyValue:
          item.keyValue !== undefined && item.keyValue !== null ? String(item.keyValue) : '',
        valueName: item.valueName ?? ''
      }))
      carList.value = carRes || []
    } catch {
      useTypeList.value = []
      carList.value = []
    }

    if (instId && Number(instId) > 0) {
      form.wfInstId = instId as string
      try {
        await loadDetail(instId as string)
      } catch {
        // 详情拉取失败保持默认值（旧代码 .catch 仅关闭 loading）
      }
    } else {
      // 新建态默认（旧 UseCarApply.vue:451-457）
      form.wfId = (route.query.wfId as string) || null
      form.applyDate = buildNowDate()
      form.applyManName = user?.userName || ''
      form.applyMan = user?.userId ?? ''
      refreshWfTitle()
    }
  }

  const handleSave = () =>
    actionController.saveProcess({
      // 旧 onSave 的 validateForm 被注释（UseCarApply.vue:634-640）：保存不校验
      onSave: async () => {
        const newInstId = await saveUseCarApi(buildUseCarPayload(form, carList.value))
        if (newInstId) form.wfInstId = newInstId as string
      }
    })

  const handleSubmit = () =>
    actionController.submitProcess({
      taskId: route.query.taskId as string,
      wfId: form.wfId,
      validate: () => {
        const errMsg = validateUseCarForm(form)
        if (errMsg) {
          ElMessage.warning(errMsg)
          return false
        }
        return true
      },
      onSubmit: (staffId) => submitUseCarApi(buildUseCarPayload(form, carList.value, staffId))
    })

  const handleFinishProc = () =>
    actionController.finishProcess({
      taskId: route.query.taskId as string,
      wfId: form.wfId,
      note: opinion.value
    })

  const handleBackDirect = () => actionController.openBackDirect()
  const handleRecall = () => actionController.recallProcess(route.query.taskId as string)
  const handleCancel = () =>
    actionController.cancelProcess({
      wfInstId: form.wfInstId as string,
      note: opinion.value,
      taskId: route.query.taskId as string
    })
  const handlePrint = () => printWithFallback()

  watch(
    () => [
      route.query.wfInstId,
      route.query.wfId,
      route.query.isH,
      route.query.taskId,
      route.query.tacheCode
    ],
    () => {
      void initForm()
    }
  )

  onMounted(() => {
    void initForm()
  })

  return {
    form,
    initForm,
    useTypeList,
    carList,
    opinion,
    switchType,
    sections,
    sectionStatus,
    carPendingCount,
    saveHint,
    flowState,
    isFormEdit,
    flowActions,
    actionController,
    handleUseTypeChange,
    handleSave,
    handleSubmit,
    handleFinishProc,
    handleBackDirect,
    handleRecall,
    handleCancel,
    handlePrint
  }
}
