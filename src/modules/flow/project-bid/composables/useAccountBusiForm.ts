/**
 * 项目开销续户申请表单 composable
 * 对照旧前端 AccountBusi.vue（963 行）
 * 接口：/busi/accoutbusi/{info,save,submit}
 */

import { reactive, ref, computed, watch, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import { useFlowState } from '@/flow/composables/useFlowState'
import { resolveFlowActions } from '@/flow/composables/resolveFlowActions'
import { useFlowActionController } from '@/flow/composables/useFlowActionController'
import { printWithFallback } from '@/core/lodop'
import { getDictValuesApi } from '@/api/sys/dict'
import {
  getAccountBusiInfoApi,
  saveAccountBusiApi,
  submitAccountBusiApi,
  type BuildProjectSelectItem
} from '@/api/flow/project-bid'
import type { UploadedFileItem } from '@/api/file'
import { mergeDeclaredValues, joinProvinceCity, todayDateText } from '../utils/projectBidPure'
import { useWanAmountPrompt } from './useWanAmountPrompt'
import {
  applyWfBaseMsgValues,
  buildAccountBusiPayload,
  buildAccountBusiWfTitle,
  validateAccountBusiForm
} from '../utils/certProgressPure'
import type { ProjectBidDictItem } from '../types'
import type { FlowSectionItem } from '@/flow/types'

/** 开销续户表单模型 */
export type AccountBusiFormModel = {
  nextStaffId: string | number | null
  wfInstId: string | number | null
  wfId: string | number | null
  wfTitle: string
  accoutTypeList: string[]
  openTypeList: string[]
  importance: string | number
  applyManName: string
  applyMan: string | number
  applyDate: string
  orgName: string
  accountDatumList: string[]
  reason: string
  projectName: string
  projectId: string | number
  bidDate: string | number
  bidPrice: string | number
  openbankAddress: string
  projectAddress: string
  contractor: string
  contractorPhone: string | number
  practiceSeal: string
}

function createInitialForm(): AccountBusiFormModel {
  return {
    nextStaffId: '',
    wfInstId: '',
    wfId: '',
    wfTitle: '',
    accoutTypeList: [],
    openTypeList: [],
    importance: '1',
    applyManName: '',
    applyMan: '',
    applyDate: '',
    orgName: '',
    accountDatumList: [],
    reason: '',
    projectName: '',
    projectId: '',
    bidDate: '',
    bidPrice: '',
    openbankAddress: '',
    projectAddress: '',
    contractor: '',
    contractorPhone: '',
    practiceSeal: ''
  }
}

export function useAccountBusiForm() {
  const route = useRoute()
  const router = useRouter()
  const authStore = useAuthStore()

  const switchType = ref(1)
  const opinion = ref('')
  const attachs = ref<UploadedFileItem[]>([])
  const projectSelectVisible = ref(false)

  const accountDatumOptions = ref<ProjectBidDictItem[]>([])
  const openTypeOptions = ref<ProjectBidDictItem[]>([])
  const accoutTypeOptions = ref<ProjectBidDictItem[]>([])

  const form = reactive<AccountBusiFormModel>(createInitialForm())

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
    buildAccountBusiWfTitle(
      form.applyManName || authStore.userInfo?.userName || '',
      form.projectName,
      form.accoutTypeList,
      accoutTypeOptions.value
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

  const wanAmount = useWanAmountPrompt()
  watch(
    () => form.bidPrice,
    (val) => {
      wanAmount.checkAmount('bidPrice', val, isFormEdit.value)
    }
  )

  const sections: FlowSectionItem[] = [
    {
      id: 'section-base',
      number: '01',
      title: '流程基础信息',
      subtitle: '流程标题由系统按规则自动生成'
    },
    {
      id: 'section-busi',
      number: '02',
      title: '开销续户信息',
      subtitle: '选择在建项目并填写开户/销户与所需资料'
    },
    { id: 'section-attach', number: '03', title: '附件区域', subtitle: '相关证明材料上传与查看' }
  ]

  async function loadDicts() {
    const [datum, openType, accoutType] = await Promise.all([
      getDictValuesApi('accountDatum'),
      getDictValuesApi('openType'),
      getDictValuesApi('accountType')
    ])
    accountDatumOptions.value = datum || []
    openTypeOptions.value = openType || []
    accoutTypeOptions.value = accoutType || []
  }

  async function loadDetail() {
    if (form.wfInstId && Number(form.wfInstId) > 0) {
      const detail = await getAccountBusiInfoApi({ wfInstId: String(form.wfInstId) })
      applyWfBaseMsgValues(form, detail?.wfBaseMsg)
      mergeDeclaredValues(form, detail?.accoutBusi)
      attachs.value = (detail?.attaches || []).map((item) => ({
        fileId: item.fileId ?? '',
        fileName: String(item.fileName ?? ''),
        filePath: item.filePath,
        url: item.url
      }))

      // 规整后端 StmAccountBusiServiceImpl List.toString() 拆分产生的首尾空格
      form.accountDatumList = (form.accountDatumList || [])
        .map((item) => String(item).trim())
        .filter(Boolean)

      const accoutType = detail?.accoutBusi?.accoutType
      if (accoutType !== undefined && accoutType !== null && accoutType !== '') {
        form.accoutTypeList = String(accoutType)
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean)
      }
      const openType = detail?.accoutBusi?.openType
      if (openType !== undefined && openType !== null && openType !== '') {
        form.openTypeList = String(openType)
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean)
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
    wanAmount.reset()
    form.wfInstId = (route.query.wfInstId as string) || ''
    await loadDicts()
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
    form.projectAddress = joinProvinceCity(project.provinceName, project.cityName)
    form.contractor = project.contractor ?? ''
    form.contractorPhone = project.contractorPhone ?? ''
  }

  function handleProjectCancel() {
    projectSelectVisible.value = false
  }

  function checkBeforeSubmit(): boolean {
    const res = validateAccountBusiForm(form)
    if (!res.valid) {
      ElMessage.warning(res.message)
      return false
    }
    return true
  }

  const handleSave = () =>
    actionController.saveProcess({
      onSave: async () => {
        const newInstId = await saveAccountBusiApi(
          buildAccountBusiPayload({
            form,
            attachs: attachs.value,
            wfTitle: defaultWfTitle.value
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
        await submitAccountBusiApi(
          buildAccountBusiPayload({
            form,
            attachs: attachs.value,
            wfTitle: defaultWfTitle.value,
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
    accountDatumOptions,
    openTypeOptions,
    accoutTypeOptions,
    wanAmount,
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
