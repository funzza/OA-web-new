/**
 * 入退宿申请表单状态与流程动作编排（任务卡 T-0050 · 分片 C）
 * 对照旧前端：StateOutApply.vue
 * - :240-315 表单模型；:339-342 标题生成；:398-417 初始化；:438-459 详情合并
 * - :518-542 载荷组装；:544-603 提交/保存（旧 validateForm 均被整体注释，不迁移）
 * - :606-703 撤销/撤回/回退/调度/打印
 */

import { reactive, ref, computed, watch, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { getStayInfoApi, saveStayApi, submitStayApi } from '@/api/flow/admin-general'
import type { UploadedFileItem } from '@/api/file'
import { useFlowState } from '@/flow/composables/useFlowState'
import { resolveFlowActions } from '@/flow/composables/resolveFlowActions'
import { useFlowActionController } from '@/flow/composables/useFlowActionController'
import { printWithFallback } from '@/core/lodop'
import type { FlowSectionItem, FlowSectionStatusMap } from '@/flow/types'
import {
  IN_OUT_STAY_OPTIONS,
  IS_CONTINUE_OPTIONS,
  STAY_SEX_OPTIONS,
  type StayFormModel
} from '../types'
import { buildStayPayload, createInitialStayForm } from './finPayStayPure'
import {
  buildAdminGeneralSaveHint,
  buildNowDate,
  buildStayWfTitle,
  formatDateStr,
  hasNonEmptyText,
  mergeDetailFields,
  resolveOptionLabel
} from '../utils/adminGeneralPure'

export function useStateOutApplyForm() {
  const route = useRoute()
  const router = useRouter()
  const authStore = useAuthStore()

  const switchType = ref(1)
  const opinion = ref('')

  const form = reactive<StayFormModel>(
    createInitialStayForm(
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

  /** 附件列表（旧 StateOutApply.vue:316 attachs 为 form 之外的独立 data，载荷走 fileInfos 键） */
  const attachFiles = ref<UploadedFileItem[]>([])

  // 选项值变化时同步只读回显名（旧 StateOutApply.vue 从不赋值 *Name 字段，仅详情回填；
  // 此处按仓内既有范式 useHolidayForm.handleHolidayTypeChange，仅在用户选择时同步，
  // 不覆盖详情合并回来的后端回显值）
  function handleFieldChange(key: string) {
    if (key === 'sex') {
      form.sexName = resolveOptionLabel(STAY_SEX_OPTIONS, form.sex)
    } else if (key === 'inOutStay') {
      form.inOutStayName = resolveOptionLabel(IN_OUT_STAY_OPTIONS, form.inOutStay)
    } else if (key === 'isContinue') {
      form.isContinueName = resolveOptionLabel(IS_CONTINUE_OPTIONS, form.isContinue)
    }
  }

  // 流程标题随申请人重算（复刻旧 computed ok() :339-342，仅编辑态被访问）
  watch(
    () => form.applyManName,
    () => {
      if (isFormEdit.value) form.wfTitle = buildStayWfTitle(form.applyManName)
    }
  )

  async function initForm() {
    const instId = route.query.wfInstId
    Object.assign(
      form,
      createInitialStayForm((instId as string) || null, (route.query.wfId as string) || null)
    )
    attachFiles.value = []
    opinion.value = ''
    switchType.value = 1

    if (instId && Number(instId) > 0) {
      const detail = await getStayInfoApi(instId as string)
      const wfBaseMsg = detail.wfBaseMsg || {}
      const stay = detail.stay || {}
      // 详情合并守卫（旧 getDetail :445-454：仅合并表单已声明键）
      mergeDetailFields(form, wfBaseMsg, stay)
      if (form.sex !== undefined && form.sex !== null && form.sex !== '') {
        form.sex = String(form.sex)
        if (!form.sexName) form.sexName = resolveOptionLabel(STAY_SEX_OPTIONS, form.sex)
      }
      if (form.inOutStay !== undefined && form.inOutStay !== null && form.inOutStay !== '') {
        form.inOutStay = String(form.inOutStay)
        if (!form.inOutStayName) {
          form.inOutStayName = resolveOptionLabel(IN_OUT_STAY_OPTIONS, form.inOutStay)
        }
      }
      if (form.isContinue !== undefined && form.isContinue !== null && form.isContinue !== '') {
        form.isContinue = String(form.isContinue)
        if (!form.isContinueName) {
          form.isContinueName = resolveOptionLabel(IS_CONTINUE_OPTIONS, form.isContinue)
        }
      }
      attachFiles.value = detail.fileInfos || []
      form.applyDate = formatDateStr(form.applyDate)
      if (isFormEdit.value) form.wfTitle = buildStayWfTitle(form.applyManName)
    } else {
      const userInfo = authStore.userInfo
      form.wfId = (route.query.wfId as string) || null
      form.applyDate = buildNowDate()
      form.applyMan = userInfo?.userId ?? ''
      form.applyManName = userInfo?.userName || ''
      form.orgName = userInfo?.orgName || ''
      form.wfTitle = buildStayWfTitle(form.applyManName)
    }
  }

  /** 保存流程（旧 onSave :583-603：validateForm 整体被注释，不跑字段校验） */
  const handleSave = () =>
    actionController.saveProcess({
      onSave: async () => {
        const newInstId = await saveStayApi(buildStayPayload(form, attachFiles.value))
        if (newInstId) form.wfInstId = newInstId as string
      }
    })

  /** 提交流程（旧 onSubmit :544-571：validateForm 整体被注释，不跑字段校验） */
  const handleSubmit = () =>
    actionController.submitProcess({
      taskId: route.query.taskId as string,
      wfId: form.wfId,
      onSubmit: (staffId) => {
        // 旧 selDealManOk :638-643：选人后先回写 nextStaffId 再组包提交
        if (staffId !== undefined && staffId !== null) {
          form.nextStaffId = staffId
        }
        return submitStayApi(buildStayPayload(form, attachFiles.value))
      }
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

  const sections: FlowSectionItem[] = [
    {
      id: 'section-base',
      number: '01',
      title: '流程基础信息',
      subtitle: '流程标题、申请人与申请部门'
    },
    { id: 'section-stay', number: '02', title: '入退宿信息', subtitle: '入住人、宿舍与联系方式' },
    { id: 'section-attach', number: '03', title: '附件区域', subtitle: '相关证明材料上传与查看' }
  ]

  /* ---------------- 填写进度状态联动（W3-02 P1-2，保持无强制校验兼容） ---------------- */

  const stayFilledCount = computed(() => {
    const candidates = [
      form.stayPerson,
      form.sex,
      form.stayNumber,
      form.inOutStay,
      form.isContinue,
      form.phone,
      form.remark
    ]
    return candidates.filter((val) => hasNonEmptyText(val)).length
  })

  const stayStatusText = computed(() =>
    stayFilledCount.value > 0 ? `已填 ${stayFilledCount.value} 项` : '待填写'
  )

  const sectionStatus = computed<FlowSectionStatusMap>(() => ({
    'section-base': hasNonEmptyText(form.applyManName) ? 'done' : 'todo',
    'section-stay': stayFilledCount.value > 0 ? 'done' : 'todo',
    'section-attach': 'optional'
  }))

  const saveHint = computed(() => {
    const readyText =
      stayFilledCount.value > 0
        ? '入退宿信息已填写，可保存或提交申请。'
        : '建议补充入住人、宿舍号等入退宿信息后保存或提交申请。'
    return buildAdminGeneralSaveHint(flowState.value, [], readyText)
  })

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
    attachFiles,
    opinion,
    switchType,
    sections,
    sectionStatus,
    stayStatusText,
    saveHint,
    flowState,
    isFormEdit,
    flowActions,
    actionController,
    handleFieldChange,
    handleSave,
    handleSubmit,
    handleFinishProc,
    handleBackDirect,
    handleRecall,
    handleCancel,
    handlePrint
  }
}
