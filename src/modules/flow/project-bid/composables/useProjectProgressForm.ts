/**
 * 项目进度登记表单 composable
 * 对照旧前端 ProjectProgressRegistration.vue（759 行）
 * 接口：/busi/projectProgress/{info,submit,save}
 */

import { reactive, ref, computed, watch, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import { useFlowState } from '@/flow/composables/useFlowState'
import { resolveFlowActions } from '@/flow/composables/resolveFlowActions'
import { useFlowActionController } from '@/flow/composables/useFlowActionController'
import { printWithFallback } from '@/core/lodop'
import {
  getProjectProgressInfoApi,
  saveProjectProgressApi,
  submitProjectProgressApi,
  type BuildProjectSelectItem
} from '@/api/flow/project-bid'
import type { UploadedFileItem } from '@/api/file'
import {
  mergeDeclaredValues,
  buildDefaultWfTitle,
  formatDateText,
  todayDateText
} from '../utils/projectBidPure'
import {
  applyWfBaseMsgValues,
  buildProjectProgressPayload,
  validateProjectProgressForm
} from '../utils/certProgressPure'
import type { FlowSectionItem } from '@/flow/types'

/** 项目进度登记表单模型 */
export type ProjectProgressFormModel = {
  nextStaffId: string | number | null
  wfInstId: string | number | null
  wfId: string | number | null
  wfTitle: string
  importance: string | number
  isHide: string | number
  applyManName: string
  applyMan: string | number
  orgName: string
  applyDate: string
  projectId: string | number
  projectName: string
  projectCode: string
  completeProducation: string | number
  measuredAmount: string
  totalCost: string
  allocateFund: string
  remark: string
}

function createInitialForm(): ProjectProgressFormModel {
  return {
    nextStaffId: '',
    wfInstId: '',
    wfId: '',
    wfTitle: '',
    importance: '1',
    isHide: '0',
    applyManName: '',
    applyMan: '',
    orgName: '',
    applyDate: '',
    projectId: '',
    projectName: '',
    projectCode: '',
    completeProducation: '',
    measuredAmount: '',
    totalCost: '',
    allocateFund: '',
    remark: ''
  }
}

export function useProjectProgressForm() {
  const route = useRoute()
  const router = useRouter()
  const authStore = useAuthStore()

  const switchType = ref(1)
  const opinion = ref('')
  const attachs = ref<UploadedFileItem[]>([])
  const projectSelectVisible = ref(false)

  const form = reactive<ProjectProgressFormModel>(createInitialForm())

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

  const defaultWfTitle = computed(() =>
    buildDefaultWfTitle(
      form.projectName,
      form.applyManName || authStore.userInfo?.userName || '',
      '项目进度登记'
    )
  )

  watch(
    defaultWfTitle,
    (val) => {
      if (isFormEdit.value || !route.query.wfInstId || !form.wfTitle) {
        form.wfTitle = val
      }
    },
    { immediate: true }
  )

  const sections: FlowSectionItem[] = [
    {
      id: 'section-base',
      number: '01',
      title: '流程基础信息',
      subtitle: '流程标题由系统按规则自动生成'
    },
    {
      id: 'section-progress',
      number: '02',
      title: '进度登记信息',
      subtitle: '选择在建项目并填写上报计量产值与进度说明'
    },
    { id: 'section-attach', number: '03', title: '附件区域', subtitle: '相关证明材料上传与查看' }
  ]

  async function loadDetail() {
    if (form.wfInstId && Number(form.wfInstId) > 0) {
      const detail = await getProjectProgressInfoApi({ wfInstId: String(form.wfInstId) })
      applyWfBaseMsgValues(form, detail?.wfBaseMsg)
      mergeDeclaredValues(form, detail?.stmProjectProgressExtend)
      attachs.value = (detail?.attachList || []).map((item) => ({
        fileId: item.fileId ?? '',
        fileName: String(item.fileName ?? ''),
        filePath: item.filePath,
        url: item.url
      }))
      if (form.applyDate !== undefined && form.applyDate !== null && form.applyDate !== '') {
        form.applyDate = formatDateText(form.applyDate)
      }
    } else {
      form.wfId = (route.query.wfId as string) || ''
      form.applyDate = todayDateText()
      form.applyManName = authStore.userInfo?.userName || ''
      form.applyMan = authStore.userInfo?.userId ?? ''
      form.orgName = authStore.userInfo?.orgName || ''
      form.wfTitle = defaultWfTitle.value
    }
  }

  async function initForm() {
    Object.assign(form, createInitialForm())
    attachs.value = []
    opinion.value = ''
    switchType.value = 1
    projectSelectVisible.value = false
    form.wfInstId = (route.query.wfInstId as string) || ''
    await loadDetail()
  }

  function openProjectSelect() {
    if (!isFormEdit.value) return
    projectSelectVisible.value = true
  }

  function handleProjectConfirm(project: BuildProjectSelectItem) {
    projectSelectVisible.value = false
    form.projectId = project.projectId ?? ''
    form.projectName = project.projectName ?? ''
    form.projectCode = String(project.projectCode ?? '')
  }

  function handleProjectCancel() {
    projectSelectVisible.value = false
  }

  function checkBeforeSubmit(): boolean {
    const res = validateProjectProgressForm(form)
    if (!res.valid) {
      ElMessage.warning(res.message)
      return false
    }
    return true
  }

  const handleSave = () =>
    actionController.saveProcess({
      onSave: async () => {
        const newInstId = await saveProjectProgressApi(
          buildProjectProgressPayload({
            form,
            attachs: attachs.value,
            defaultWfTitle: defaultWfTitle.value
          })
        )
        if (newInstId !== null && newInstId !== undefined && newInstId !== '') {
          form.wfInstId = String(newInstId)
        }
      }
    })

  const handleSubmit = () =>
    actionController.submitProcess({
      taskId: route.query.taskId as string,
      wfId: form.wfId,
      validate: checkBeforeSubmit,
      onSubmit: async (staffId) => {
        if (staffId !== undefined && staffId !== null) {
          form.nextStaffId = staffId
        }
        await submitProjectProgressApi(
          buildProjectProgressPayload({
            form,
            attachs: attachs.value,
            defaultWfTitle: defaultWfTitle.value,
            nextStaffId: staffId
          })
        )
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

  watch(
    () => [route.query.wfInstId, route.query.wfId, route.query.isH, route.query.taskId],
    () => {
      initForm()
    }
  )

  onMounted(() => {
    initForm()
  })

  return {
    form,
    attachs,
    opinion,
    switchType,
    defaultWfTitle,
    sections,
    flowState,
    isFormEdit,
    flowActions,
    actionController,
    projectSelectVisible,
    openProjectSelect,
    handleProjectConfirm,
    handleProjectCancel,
    handleSave,
    handleSubmit,
    handleFinishProc,
    handleBackDirect,
    handleRecall,
    handleCancel,
    handlePrint
  }
}
