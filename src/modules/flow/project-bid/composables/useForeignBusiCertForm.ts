/**
 * 外地经营证明开具/注销申请表单（共享工厂 + 开具入口）
 * 对照旧前端 ForeignBusiCert.vue 与 ForeignBusiCancel.vue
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
  getFurtherOperInfoApi,
  saveFurtherOperApi,
  submitFurtherOperApi,
  getBuildProjectDetailApi,
  type BuildProjectSelectItem
} from '@/api/flow/project-bid'
import {
  mergeDeclaredValues,
  buildDefaultWfTitle,
  joinProvinceCity,
  todayDateText
} from '../utils/projectBidPure'
import {
  applyWfBaseMsgValues,
  buildForeignOperPayload,
  validateForeignOperForm
} from '../utils/certProgressPure'
import type { FlowSectionItem } from '@/flow/types'

/** 开具/注销差异化配置 */
export interface ForeignOperFormConfig {
  wfCode: string
  wfTitleSuffix: string
}

/** 外经证表单模型 */
export type ForeignOperFormModel = {
  importance: string | number
  wfTitle: string
  wfId: string | number | null
  nextStaffId: string | number | null
  wfInstId: string | number | null
  projectName: string
  projectId: string | number
  applyMan: string | number
  applyManName: string
  applyDate: string
  bidDate: string | number
  applyPrice: string | number
  bidPrice: string | number
  contractor: string
  contractorPhone: string | number
  address: string
}

function createInitialForm(): ForeignOperFormModel {
  return {
    importance: '1',
    wfTitle: '',
    wfId: '',
    nextStaffId: '',
    wfInstId: '',
    projectName: '',
    projectId: '',
    applyMan: '',
    applyManName: '',
    applyDate: '',
    bidDate: '',
    applyPrice: '',
    bidPrice: '',
    contractor: '',
    contractorPhone: '',
    address: ''
  }
}

export function useForeignOperForm(config: ForeignOperFormConfig) {
  const route = useRoute()
  const router = useRouter()
  const authStore = useAuthStore()

  const switchType = ref(1)
  const opinion = ref('')
  const projectSelectVisible = ref(false)

  const form = reactive<ForeignOperFormModel>(createInitialForm())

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
      form.applyManName || authStore.userInfo?.userName || '',
      form.projectName,
      config.wfTitleSuffix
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
      id: 'section-project',
      number: '02',
      title: '项目信息',
      subtitle: '点击选择在建项目后自动回填项目基础信息'
    }
  ]

  async function loadProjectMsg(projectId: string | number) {
    if (projectId === '' || projectId === null || projectId === undefined) return
    const detail = await getBuildProjectDetailApi(projectId)
    const base = detail?.projectBase
    if (!base) return
    form.bidDate = base.bidDate ?? ''
    form.bidPrice = base.bidPrice ?? ''
    form.contractor = base.contractor ?? ''
    form.contractorPhone = base.contractorPhone ?? ''
    form.address = joinProvinceCity(base.provinceName, base.cityName)
  }

  async function loadDetail() {
    if (form.wfInstId && Number(form.wfInstId) > 0) {
      const detail = await getFurtherOperInfoApi({ wfInstId: String(form.wfInstId) })
      applyWfBaseMsgValues(form, detail?.wfBaseMsg)
      mergeDeclaredValues(form, detail?.furtherOper)
      await loadProjectMsg(form.projectId)
    } else {
      form.wfId = (route.query.wfId as string) || ''
      form.applyDate = todayDateText()
      form.applyManName = authStore.userInfo?.userName || ''
      form.applyMan = authStore.userInfo?.userId ?? ''
      form.wfTitle = defaultWfTitle.value
    }
  }

  async function initForm() {
    Object.assign(form, createInitialForm())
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
    form.bidDate = project.bidDate ?? ''
    form.bidPrice = project.bidPrice ?? ''
    form.contractor = project.contractor ?? ''
    form.contractorPhone = project.contractorPhone ?? ''
    form.address = joinProvinceCity(project.provinceName, project.cityName)
  }

  function handleProjectCancel() {
    projectSelectVisible.value = false
  }

  function checkBeforeSubmit(): boolean {
    if (!form.projectName) {
      ElMessage.warning('请选择项目！')
      return false
    }
    const res = validateForeignOperForm(form)
    if (!res.valid) {
      ElMessage.warning(res.message)
      return false
    }
    return true
  }

  const handleSave = () =>
    actionController.saveProcess({
      onSave: async () => {
        const newInstId = await saveFurtherOperApi(
          buildForeignOperPayload({
            form,
            wfCode: config.wfCode,
            defaultWfTitle: defaultWfTitle.value
          })
        )
        if (newInstId !== null && newInstId !== undefined && newInstId !== '') {
          form.wfInstId = String(newInstId)
        }
        await loadDetail()
      }
    })

  const handleSubmit = () =>
    actionController.submitProcess({
      taskId: route.query.taskId as string,
      wfId: form.wfId,
      validate: checkBeforeSubmit,
      onSubmit: async (staffId) => {
        await submitFurtherOperApi(
          buildForeignOperPayload({
            form,
            wfCode: config.wfCode,
            defaultWfTitle: defaultWfTitle.value,
            nextStaffId: staffId
          })
        )
        form.wfInstId = ''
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

export function useForeignBusiCertForm() {
  return useForeignOperForm({
    wfCode: 'furtherOper',
    wfTitleSuffix: '外地经营证明审批申请'
  })
}
