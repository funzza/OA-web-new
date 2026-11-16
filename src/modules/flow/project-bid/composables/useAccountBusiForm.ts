/**
 * 项目开销续户申请表单 composable
 * 对照旧前端 AccountBusi.vue（963 行，基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
 * 接口：/busi/accoutbusi/{info,save,submit}（旧后端路径拼写少一个 n，契约零改动原样保留）
 * 落实：万元金额五位数提示（旧 :544-551 watch bidPrice）、多选字典三组
 * （accountDatum/openType/accountType）、保存后回写 wfInstId（旧 :852）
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

/** 开销续户表单模型（旧 data.form 扁平化；type 别名以获得隐式索引签名） */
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
    // 旧 data.form 两个多选默认空数组（AccountBusi.vue:334-355）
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

  // 三组字典：所需资料 / 开户类型 / 流程类型（旧 init:567-577）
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

  // 旧 ok computed（:479-500）：wfTitle = 用户名_项目名_类型名拼接申请（纯函数化）
  const defaultWfTitle = computed(() =>
    buildAccountBusiWfTitle(
      form.applyManName,
      form.projectName,
      form.accoutTypeList,
      accoutTypeOptions.value
    )
  )

  // 旧 ok computed 副作用：模板渲染即把生成标题写回 form.wfTitle（旧 :498），
  // 因此详情回填的 wfTitle 会被覆盖；此处以 watch 原样复刻该行为
  watch(
    defaultWfTitle,
    (val) => {
      form.wfTitle = val
    },
    { immediate: true }
  )

  // 万元金额五位数提示（旧 :544-551 watch + :242-244 b-modal）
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

  /** 旧 init（:566-594）：三组字典 + 详情/新建分支 */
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

  /** 旧 getDetail（:615-654）：wfBaseMsg/accoutBusi 回填 + attaches + 多选 split */
  async function loadDetail() {
    if (form.wfInstId && Number(form.wfInstId) > 0) {
      const detail = await getAccountBusiInfoApi({ wfInstId: form.wfInstId as string })
      applyWfBaseMsgValues(
        form as unknown as Record<string, unknown>,
        detail?.wfBaseMsg as Record<string, unknown> | undefined
      )
      mergeDeclaredValues(
        form as unknown as Record<string, unknown>,
        detail?.accoutBusi as Record<string, unknown> | undefined
      )
      // 旧代码附件读取键为 attaches（:621），与提交键一致
      attachs.value = (detail?.attaches as UploadedFileItem[]) || []

      // 所需资料多选统一规整为字符串（旧 getDetail:632-637 parseInt 后回填；
      // 新实现提交侧统一转数字，见 buildAccountBusiPayload）
      form.accountDatumList = (form.accountDatumList || []).map((item) => String(item))

      // 流程类型/开户类型多选 split（旧 :640-649）
      const accoutType = (detail?.accoutBusi as Record<string, unknown> | undefined)?.accoutType
      if (accoutType !== undefined && accoutType !== null && accoutType !== '') {
        form.accoutTypeList = String(accoutType).split(',')
      }
      const openType = (detail?.accoutBusi as Record<string, unknown> | undefined)?.openType
      if (openType !== undefined && openType !== null && openType !== '') {
        form.openTypeList = String(openType).split(',')
      }
    } else {
      form.wfId = (route.query.wfId as string) || ''
      form.applyDate = todayDateText()
      form.applyManName = authStore.userInfo?.userName || ''
      form.applyMan = (authStore.userInfo?.userId as string) || ''
      form.orgName = authStore.userInfo?.orgName || ''
    }
  }

  function openProjectSelect() {
    if (!isFormEdit.value) return
    projectSelectVisible.value = true
  }

  /** 旧 onProjectOk（:699-708）：项目所在地 = provinceName + cityName */
  function handleProjectConfirm(project: BuildProjectSelectItem) {
    projectSelectVisible.value = false
    form.projectId = (project.projectId ?? '') as string | number
    form.projectName = (project.projectName ?? '') as string
    form.bidDate = (project.bidDate ?? '') as string | number
    form.bidPrice = (project.bidPrice ?? '') as string | number
    form.projectAddress = joinProvinceCity(project.provinceName, project.cityName)
    form.contractor = (project.contractor ?? '') as string
    form.contractorPhone = (project.contractorPhone ?? '') as string | number
  }

  function handleProjectCancel() {
    projectSelectVisible.value = false
  }

  /** 旧 onSubmit（:772-831）：validateForm + 注销分公司分支三项补充校验 */
  function checkBeforeSubmit(): boolean {
    const res = validateAccountBusiForm(form as unknown as Record<string, unknown>)
    if (!res.valid) {
      ElMessage.warning(res.message)
      return false
    }
    return true
  }

  const handleSave = () =>
    actionController.saveProcess({
      // 旧 onSave（:843-856）保存前不校验，原样保留
      onSave: async () => {
        const newInstId = await saveAccountBusiApi(
          buildAccountBusiPayload({
            form: form as unknown as Record<string, unknown>,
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
        // 旧 selDealManOk:894 选中人写回 form.nextStaffId（业务体与 wfBaseMsg 两处均携带）
        if (staffId !== undefined && staffId !== null) {
          form.nextStaffId = staffId
        }
        await submitAccountBusiApi(
          buildAccountBusiPayload({
            form: form as unknown as Record<string, unknown>,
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

  onMounted(async () => {
    form.wfInstId = (route.query.wfInstId as string) || ''
    await loadDicts()
    await loadDetail()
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
