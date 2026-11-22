/**
 * 车辆调配申请表单状态与流程动作编排
 * 对照旧前端：CarSpotting.vue（991 行，基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
 * 关键复刻点：
 * - 新建态默认值（旧 :546-553）：wfId 取路由、applyDate=当天、申请人/申请人姓名/所在部门取当前用户
 * - 详情合并（旧 :771-801）：wfBaseMsg + carSpottingExtend 逐键 hasOwnProperty 守卫合并，
 *   三个日期格式化，originalName/destinationName 由所在地取值映射（旧 formlocation）
 * - wfTitle 展示取生成式 defWfTitle（旧 :506-508，取申请人姓名而非当前用户），不回写模型
 * - 子公司列表（旧 :758-769 text/value 均取 fullName）；项目部弹窗仅回填项目名（旧 :743-755）
 * - 保存不校验（旧表单字段无 rules，validateForm 恒真）；提交跑 checkForm 13 步（旧 :920-983）
 * 依据：T-0050 分片 A、AGENTS.md §6（逻辑与视图分离、单文件 ≤ 400 行）
 */

import { reactive, ref, computed, watch, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import {
  getCarSpottingInfoApi,
  listCarSpottingSubCompanyApi,
  saveCarSpottingApi,
  submitCarSpottingApi,
  type CarSpottingSubCompanyItem
} from '@/api/flow/admin-general'
import type { UploadedFileItem } from '@/api/file'
import type { BuildProjectItem } from '@/api/project/build'
import { useFlowState } from '@/flow/composables/useFlowState'
import { resolveFlowActions } from '@/flow/composables/resolveFlowActions'
import { useFlowActionController } from '@/flow/composables/useFlowActionController'
import { printWithFallback } from '@/core/lodop'
import type { FlowSectionItem, FlowSectionStatusMap } from '@/flow/types'
import type { CarSpottingFormModel } from '../types'
import {
  buildAdminGeneralSaveHint,
  buildNowDate,
  buildCarSpottingWfTitle,
  formatDateStr,
  hasNonEmptyText,
  mergeDetailFields,
  resolveCarLocationName
} from '../utils/adminGeneralPure'
import {
  buildCarSpottingPayload,
  createInitialCarSpottingForm,
  validateCarSpottingForm
} from './carFlowsPure'

export function useCarSpottingForm() {
  const route = useRoute()
  const router = useRouter()
  const authStore = useAuthStore()

  const switchType = ref(1)
  const opinion = ref('')
  const subCompanyList = ref<CarSpottingSubCompanyItem[]>([])
  const attaches = ref<UploadedFileItem[]>([])
  const originalProjectDialogVisible = ref(false)
  const destinationProjectDialogVisible = ref(false)

  const form = reactive<CarSpottingFormModel>(
    createInitialCarSpottingForm(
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
    {
      id: 'section-spotting',
      number: '02',
      title: '车辆调配信息',
      subtitle: '借调双方、路线与交接安排'
    },
    { id: 'section-attach', number: '03', title: '附件区域', subtitle: '相关证明材料上传与查看' }
  ]

  /** 流程标题展示（旧 CarSpotting.vue:506-508 defWfTitle，取申请人姓名） */
  const defWfTitle = computed(() => buildCarSpottingWfTitle(form.applyManName))

  /** 子公司下拉（旧 CarSpotting.vue:758-769：text/value 均取 fullName） */
  const subCompanyOptions = computed(() =>
    subCompanyList.value.map((item) => ({
      label: item.fullName || '',
      value: item.fullName || ''
    }))
  )

  // 所在地/目的地联动显隐（旧 CarSpotting.vue:510-521）
  const isOriginalCompany = computed(() => String(form.original) === '2')
  const isOriginalProject = computed(() => String(form.original) === '3')
  const isDestinationCompany = computed(() => String(form.destination) === '2')
  const isDestinationProject = computed(() => String(form.destination) === '3')

  /* ---------------- 填写进度状态联动（W3-02 P1-2） ---------------- */

  const spottingMissingLabels = computed<string[]>(() => {
    const missing: string[] = []
    if (!hasNonEmptyText(form.borrower)) missing.push('借用人')
    if (!hasNonEmptyText(form.recipient)) missing.push('接收人')
    if (!hasNonEmptyText(form.original)) missing.push('车辆原所在地')
    if (isOriginalCompany.value && !hasNonEmptyText(form.originalCompany)) {
      missing.push('车辆所在分公司')
    }
    if (isOriginalProject.value && !hasNonEmptyText(form.originalProject)) {
      missing.push('车辆所在项目部')
    }
    if (!hasNonEmptyText(form.destination)) missing.push('调配目的地')
    if (isDestinationCompany.value && !hasNonEmptyText(form.destinationCompany)) {
      missing.push('调配分公司')
    }
    if (isDestinationProject.value && !hasNonEmptyText(form.destinationProject)) {
      missing.push('调配项目部')
    }
    if (!hasNonEmptyText(form.handoverTime)) missing.push('交接时间')
    if (!hasNonEmptyText(form.licensePlate)) missing.push('车牌号')
    if (!hasNonEmptyText(form.annualInspectionTime)) missing.push('年检时间')
    if (!hasNonEmptyText(form.durationInsurance)) missing.push('保险到期时间')
    if (!hasNonEmptyText(form.remark)) missing.push('借调事由')
    return missing
  })

  const spottingPendingCount = computed(() => spottingMissingLabels.value.length)

  const sectionStatus = computed<FlowSectionStatusMap>(() => ({
    'section-base':
      hasNonEmptyText(form.applyManName) && hasNonEmptyText(form.applyDate) ? 'done' : 'todo',
    'section-spotting': spottingPendingCount.value === 0 ? 'done' : 'todo',
    'section-attach': 'optional'
  }))

  const saveHint = computed(() =>
    buildAdminGeneralSaveHint(flowState.value, spottingMissingLabels.value)
  )

  /** 详情回填（旧 CarSpotting.vue:771-801 getDetail） */
  async function loadDetail(instId: string) {
    const detail = await getCarSpottingInfoApi(instId)
    const wfBaseMsg = detail.wfBaseMsg || {}
    const carSpottingExtend = detail.carSpottingExtend || {}
    attaches.value = detail.attaches || []
    mergeDetailFields(form, wfBaseMsg, carSpottingExtend)
    if (
      form.original !== '' &&
      form.original !== null &&
      form.original !== undefined &&
      !Number.isNaN(Number(form.original))
    ) {
      form.original = Number(form.original)
    }
    if (
      form.destination !== '' &&
      form.destination !== null &&
      form.destination !== undefined &&
      !Number.isNaN(Number(form.destination))
    ) {
      form.destination = Number(form.destination)
    }
    form.applyDate = formatDateStr(form.applyDate)
    form.handoverTime = formatDateStr(form.handoverTime)
    form.annualInspectionTime = formatDateStr(form.annualInspectionTime)
    form.durationInsurance = formatDateStr(form.durationInsurance)
    // 旧 formlocation（CarSpotting.vue:794-795,803-813）：由所在地取值映射名称
    form.originalName = resolveCarLocationName(form.original)
    form.destinationName = resolveCarLocationName(form.destination)
  }

  async function initForm() {
    const instId = route.query.wfInstId
    Object.assign(
      form,
      createInitialCarSpottingForm((instId as string) || null, (route.query.wfId as string) || null)
    )
    attaches.value = []
    opinion.value = ''
    switchType.value = 1

    const user = authStore.userInfo
    if (instId && Number(instId) > 0) {
      form.wfInstId = instId as string
      try {
        await loadDetail(instId as string)
      } catch {
        // 详情拉取失败保持默认值（旧代码 .catch 仅关闭 loading）
      }
    } else {
      // 新建态默认（旧 CarSpotting.vue:546-553）
      form.wfId = (route.query.wfId as string) || null
      form.applyDate = buildNowDate()
      form.applyManName = user?.userName || ''
      form.applyMan = user?.userId ?? ''
      form.orgName = user?.orgName || ''
    }
    await loadSubCompany()
  }

  async function loadSubCompany() {
    try {
      const list = await listCarSpottingSubCompanyApi()
      subCompanyList.value = Array.isArray(list) ? list : []
    } catch {
      subCompanyList.value = []
    }
  }

  function openOriginalProjectDialog() {
    originalProjectDialogVisible.value = true
  }

  function openDestinationProjectDialog() {
    destinationProjectDialogVisible.value = true
  }

  /** 原所在项目部确认（旧 CarSpotting.vue:743-747：仅回填项目名，不回填 id，保真复刻） */
  function handleOriginalProjectConfirm(project: BuildProjectItem) {
    originalProjectDialogVisible.value = false
    form.originalProject = project.projectName || ''
  }

  /** 调配项目部确认（旧 CarSpotting.vue:752-755：仅回填项目名，不回填 id，保真复刻） */
  function handleDestinationProjectConfirm(project: BuildProjectItem) {
    destinationProjectDialogVisible.value = false
    form.destinationProject = project.projectName || ''
  }

  const handleSave = () =>
    actionController.saveProcess({
      // 旧 CarSpotting 表单字段无 rules，validateForm 恒真：保存不校验
      onSave: async () => {
        const newInstId = await saveCarSpottingApi(buildCarSpottingPayload(form, attaches.value))
        if (newInstId) form.wfInstId = newInstId as string
      }
    })

  const handleSubmit = () =>
    actionController.submitProcess({
      taskId: route.query.taskId as string,
      wfId: form.wfId,
      validate: () => {
        const errMsg = validateCarSpottingForm(form)
        if (errMsg) {
          ElMessage.warning(errMsg)
          return false
        }
        return true
      },
      onSubmit: (staffId) =>
        submitCarSpottingApi(buildCarSpottingPayload(form, attaches.value, staffId))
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
    defWfTitle,
    attaches,
    subCompanyOptions,
    originalProjectDialogVisible,
    destinationProjectDialogVisible,
    isOriginalCompany,
    isOriginalProject,
    isDestinationCompany,
    isDestinationProject,
    openOriginalProjectDialog,
    openDestinationProjectDialog,
    handleOriginalProjectConfirm,
    handleDestinationProjectConfirm,
    opinion,
    switchType,
    sections,
    sectionStatus,
    spottingPendingCount,
    saveHint,
    flowState,
    isFormEdit,
    flowActions,
    actionController,
    handleSave,
    handleSubmit,
    handleFinishProc,
    handleBackDirect,
    handleRecall,
    handleCancel,
    handlePrint
  }
}
