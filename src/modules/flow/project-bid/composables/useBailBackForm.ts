/**
 * 保证金返还申请表单状态与流程动作编排
 * 对照旧前端 BailBackApply.vue（636 行，基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
 * 落实：D15 六状态承接、D18 单文件 ≤400 行、接口契约零改动
 */

import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import { getDictValuesApi } from '@/api/sys/dict'
import {
  getDepBackApi,
  saveDepBackApi,
  submitDepBackApi,
  type BidProjectSelectItem,
  type ProjectBidFlowPayload
} from '@/api/flow/project-bid'
import type { FlowSectionItem } from '@/flow/types'
import { useFlowState } from '@/flow/composables/useFlowState'
import { resolveFlowActions } from '@/flow/composables/resolveFlowActions'
import { useFlowActionController } from '@/flow/composables/useFlowActionController'
import { printWithFallback } from '@/core/lodop'
import type { ProjectBidDictItem } from '../types'
import {
  assignFormValues,
  buildDefaultWfTitle,
  formatDateText,
  mergeDeclaredValues
} from '../utils/projectBidPure'
import {
  buildBailBackPayload,
  toLegacyEditDate,
  validateBailBackForm
} from '../utils/bailGuaranteePure'
import { useWanAmountPrompt } from './useWanAmountPrompt'

/** 保证金返还申请表单模型（旧 BailBackApply.vue:164-247 data.form 扁平化，无 applyDate） */
export type BailBackFormModel = {
  wfInstId: string | number
  wfId: string | number
  wfTitle: string
  importance: string | number
  nextStaffId: string | number
  applyMan: string | number
  applyManName: string
  bidId: string | number
  bidName: string
  projectCode: string | number
  projectCateName: string
  depositType: string | number
  depositTypeName: string
  backAmount: string | number
  backDate: string | Date
  remark: string
}

function createForm(): BailBackFormModel {
  return {
    wfInstId: '',
    wfId: '',
    wfTitle: '',
    importance: '1',
    nextStaffId: '',
    applyMan: '',
    applyManName: '',
    bidId: '',
    bidName: '',
    projectCode: '',
    projectCateName: '',
    depositType: '',
    depositTypeName: '',
    backAmount: '',
    backDate: '',
    remark: ''
  }
}

export function useBailBackForm() {
  const route = useRoute()
  const router = useRouter()
  const authStore = useAuthStore()

  const switchType = ref(1)
  const opinion = ref('')
  const depositTypeList = ref<ProjectBidDictItem[]>([])
  const showProjectModal = ref(false)
  const form = reactive<BailBackFormModel>(createForm())
  const wanPrompt = useWanAmountPrompt()
  let hydratingCount = 0

  const flowState = useFlowState({
    query: computed(() => route.query),
    currentUser: computed(() => authStore.userInfo),
    creatorUserId: computed(() => form.applyMan),
    formWfInstId: computed(() => form.wfInstId),
    switchType
  })
  const isFormEdit = computed(() => flowState.value.isFormEdit)

  const flowActions = computed(() => resolveFlowActions(flowState.value, { canPrint: true }))
  const actionController = useFlowActionController({ onNavigateBack: () => router.back() })

  const defWfTitle = computed(() =>
    buildDefaultWfTitle(
      form.applyManName || authStore.userInfo?.userName,
      form.bidName,
      '保证金返还申请'
    )
  )
  const resolvedWfTitle = computed(() => (isFormEdit.value ? defWfTitle.value : form.wfTitle))

  const sections: FlowSectionItem[] = [
    { id: 'section-base', number: '01', title: '流程基础信息', subtitle: '流程标题' },
    {
      id: 'section-bail-back',
      number: '02',
      title: '保证金返还信息',
      subtitle: '选择投标项目并填写返还金额与返还日期'
    }
  ]

  watch(
    () => form.backAmount,
    (val) => {
      if (hydratingCount > 0) return
      wanPrompt.checkAmount('backAmount', val, isFormEdit.value)
    }
  )

  watch(resolvedWfTitle, (title) => {
    if (isFormEdit.value) {
      form.wfTitle = title
    }
  })

  async function initForm() {
    hydratingCount += 1
    try {
      Object.assign(form, createForm())
      opinion.value = ''
      switchType.value = 1
      wanPrompt.reset()

      try {
        const dictRes = await getDictValuesApi('depositType')
        depositTypeList.value = dictRes || []
      } catch {
        depositTypeList.value = []
      }

      const instId = route.query.wfInstId
      if (instId) {
        form.wfInstId = String(instId)
        try {
          const detail = await getDepBackApi({ wfInstId: String(instId) })
          const data = detail || {}
          mergeDeclaredValues(form, data.wfBaseMsg)
          mergeDeclaredValues(form, data)
          form.depositType =
            form.depositType === null || form.depositType === undefined || form.depositType === ''
              ? ''
              : String(form.depositType)
          if (form.backDate) {
            form.backDate = isFormEdit.value
              ? toLegacyEditDate(form.backDate)
              : formatDateText(form.backDate)
          }
        } catch {
          ElMessage.error('获取保证金返还申请详情失败')
        }
      } else {
        form.wfId = (route.query.wfId as string) || ''
        form.applyManName = authStore.userInfo?.userName || ''
        form.applyMan = (authStore.userInfo?.userId as string) || ''
      }
      await nextTick()
    } finally {
      hydratingCount = Math.max(0, hydratingCount - 1)
    }
  }

  function openProjectModal() {
    if (!isFormEdit.value) return
    showProjectModal.value = true
  }

  function handleProjectConfirm(project: BidProjectSelectItem) {
    showProjectModal.value = false
    form.bidId = project.bidId ?? ''
    form.bidName = project.projectName ?? ''
    form.projectCode = project.projectCode ?? ''
    form.projectCateName = project.projectCateName ?? ''
  }

  function buildPayload(): ProjectBidFlowPayload {
    return buildBailBackPayload(form, resolvedWfTitle.value)
  }

  function mergeFormUpdate(next: object) {
    assignFormValues(form, next)
  }

  const handleSave = () =>
    actionController.saveProcess({
      onSave: async () => {
        const newInstId = await saveDepBackApi(buildPayload())
        if (newInstId !== undefined && newInstId !== null && newInstId !== '') {
          form.wfInstId = String(newInstId)
        }
      }
    })

  const handleSubmit = () =>
    actionController.submitProcess({
      taskId: route.query.taskId as string,
      wfId: form.wfId,
      validate: () => {
        const result = validateBailBackForm(form)
        if (!result.valid) {
          ElMessage.warning(result.message)
          return false
        }
        return true
      },
      onSubmit: (staffId) => {
        if (staffId !== undefined && staffId !== null) {
          form.nextStaffId = staffId
        }
        return submitDepBackApi(buildPayload())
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
      wfInstId: form.wfInstId,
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
      route.query.branch
    ],
    () => {
      initForm()
    }
  )

  onMounted(() => {
    initForm()
  })

  return {
    form,
    opinion,
    switchType,
    depositTypeList,
    sections,
    flowState,
    isFormEdit,
    flowActions,
    actionController,
    wanPrompt,
    defWfTitle,
    resolvedWfTitle,
    showProjectModal,
    openProjectModal,
    handleProjectConfirm,
    mergeFormUpdate,
    handleSave,
    handleSubmit,
    handleFinishProc,
    handleBackDirect,
    handleRecall,
    handleCancel,
    handlePrint
  }
}
