/**
 * 请款单申请表单状态与流程动作编排（任务卡 T-0050 · 分片 C）
 * 对照旧前端：FinancialInvitationApply.vue
 * - :370-498 表单模型；:572-600 标题生成与页面标题；:689-716 详情合并
 * - :734-748 项目选择回填；:781-799 附件上传；:823-869 载荷组装与提交校验
 * - :935-961 保存（旧校验整体被注释，不迁移）；:650-667,904-933 保存/提交/撤销/撤回/回退/打印
 */

import { reactive, ref, computed, watch, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import { getDictValuesApi, type DictValueItem } from '@/api/sys/dict'
import type { BuildProjectItem } from '@/api/project/build'
import { getFinPayInfoApi, saveFinPayApi, submitFinPayApi } from '@/api/flow/admin-general'
import type { UploadedFileItem } from '@/api/file'
import { useFlowState } from '@/flow/composables/useFlowState'
import { resolveFlowActions } from '@/flow/composables/resolveFlowActions'
import { useFlowActionController } from '@/flow/composables/useFlowActionController'
import { ensureArray } from '@/core/utils/safeArray'
import { printWithFallback } from '@/core/lodop'
import type { FlowSectionItem, FlowSectionStatusMap } from '@/flow/types'
import { FIN_PAY_DEPOSIT_TYPE, type FinPayFormModel } from '../types'
import {
  buildFinPayPayload,
  createInitialFinPayForm,
  normalizeAttachFileType,
  validateFinPaySave,
  validateFinPaySubmit
} from './finPayStayPure'
import {
  buildAdminGeneralSaveHint,
  buildFinPayWfTitle,
  buildNowDate,
  formatDateStr,
  hasNonEmptyText,
  isPositiveValue,
  mergeDetailFields,
  resolveFinPayFlowTitle
} from '../utils/adminGeneralPure'

/** 申请金额输入框占位提示（旧 :93，中文引号逐字保留） */
export const DEPOSIT_DISPLAY_PLACEHOLDER = '请注意，现单位已改为“元”！'

/** 转账信息输入框占位提示（旧 :153） */
export const ZZ_INFO_PLACEHOLDER = '**年**月**日中行****付款**万'

export function useFinancialInvitationForm() {
  const route = useRoute()
  const router = useRouter()
  const authStore = useAuthStore()

  const switchType = ref(1)
  const opinion = ref('')
  const showProjectDialog = ref(false)
  const showNewAttach = ref(0)
  const contantList = ref<DictValueItem[]>([])
  const hasShowTransfer = ref(false)
  // 合同备案初值类型标记（复刻旧 b-form-checkbox 类型相关语义，旧 :168）：
  // 字符串初态呈单选（后选替换先选），数组初态（详情回填）呈多选
  const contantIsArray = ref(false)

  const form = reactive<FinPayFormModel>(
    createInitialFinPayForm(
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

  /** 页面标题（旧 flow_title :592-600，payType==1 为自营项目支付请款单） */
  const flowTitle = computed(() => resolveFinPayFlowTitle(route.query.payType))

  /** 流程标题生成（旧 ok() :572-575，注意"申请金额:  "与"转出账号名称:  "各含两个半角空格） */
  const finPayWfTitle = computed(() =>
    buildFinPayWfTitle({
      userName: form.applyManName,
      depositDisplay: form.depositDisplay,
      orgname: form.orgname,
      flowTitle: flowTitle.value
    })
  )

  /** 附件分区类型（旧 showNewAttach :198-291：=1 四分区，=0 单一附件上传） */
  const attachTypes = computed<number[]>(() =>
    Number(showNewAttach.value) === 1 ? [1, 2, 3, 4] : [5]
  )

  /** 附件列表桥接 */
  const attachFiles = computed<UploadedFileItem[]>({
    get: () => form.attachs,
    set: (val) => {
      form.attachs = val
    }
  })

  // 累计付款金额达到 5 位数的一次性提示（旧 :548-555；旧为 b-modal ok-only，
  // 新实现用 ElMessageBox.alert，hasShowTransfer 守卫只弹一次）
  watch(
    () => form.transferAmount,
    (val) => {
      if (!val) return
      if (Number(val) >= 10000 && isFormEdit.value && !hasShowTransfer.value) {
        hasShowTransfer.value = true
        void ElMessageBox.alert('金额单位为万元，您确定输入金额正确吗？', '提示', {
          confirmButtonText: '我知道了',
          closeOnClickModal: false,
          closeOnPressEscape: false
        })
      }
    }
  )

  // 流程标题随申请人/申请金额/转出账号变化重算（复刻旧 computed ok() 副作用；
  // 旧模板仅在 isFormEdit 渲染绑定 !ok 的按钮，故仅编辑态重算）
  watch([() => form.applyManName, () => form.depositDisplay, () => form.orgname], () => {
    if (isFormEdit.value) form.wfTitle = finPayWfTitle.value
  })

  async function initForm() {
    const instId = route.query.wfInstId
    Object.assign(
      form,
      createInitialFinPayForm((instId as string) || null, (route.query.wfId as string) || null)
    )
    showNewAttach.value = 0
    hasShowTransfer.value = false
    contantIsArray.value = false
    opinion.value = ''
    switchType.value = 1

    // 合同备案字典（旧 init :649-651，getDictValByKeyCode('contant')）
    try {
      const dictRes = await getDictValuesApi('contant')
      contantList.value = Array.isArray(dictRes) ? dictRes : []
    } catch {
      contantList.value = []
    }

    if (instId && Number(instId) > 0) {
      const detail = await getFinPayInfoApi(instId as string)
      const wfBaseMsg = detail.wfBaseMsg || {}
      const finPay = detail.finPay || {}
      // 详情合并守卫（旧 getDetail :694-703：仅合并表单已声明键）
      mergeDetailFields(form, wfBaseMsg, finPay)
      attachFiles.value = ensureArray<UploadedFileItem>(detail.attachs).map(normalizeAttachFileType)
      form.applyDate = formatDateStr(form.applyDate)
      // 详情回填后按回填值类型确定合同备案的多选/单选语义（复刻旧 :168 类型相关行为）
      contantIsArray.value = Array.isArray(form.contant)
      const rawShowNewAttach = finPay.showNewAttach
      showNewAttach.value =
        rawShowNewAttach === undefined || rawShowNewAttach === null ? 0 : Number(rawShowNewAttach)
      if (isFormEdit.value) form.wfTitle = finPayWfTitle.value
    } else {
      const userInfo = authStore.userInfo
      form.wfId = (route.query.wfId as string) || null
      form.applyDate = buildNowDate()
      form.applyMan = userInfo?.userId ?? ''
      form.applyManName = userInfo?.userName || ''
      form.importance = '1'
      form.depositType = FIN_PAY_DEPOSIT_TYPE
      form.wfTitle = finPayWfTitle.value
      // 新建态 contant 初值为 ''（字符串），呈旧单选语义
      contantIsArray.value = Array.isArray(form.contant)
    }
  }

  function checkFormBeforeSave(): boolean {
    const result = validateFinPaySave(form)
    if (!result.valid) {
      ElMessage.warning(result.message)
      return false
    }
    return true
  }

  function checkFormBeforeSubmit(): boolean {
    const result = validateFinPaySubmit(form)
    if (!result.valid) {
      ElMessage.warning(result.message)
      return false
    }
    return true
  }

  /** 保存流程（LI-080：前置校验申请金额非空且为有效数值，避免后端 500 NPE） */
  const handleSave = () =>
    actionController.saveProcess({
      validate: checkFormBeforeSave,
      onSave: async () => {
        const newInstId = await saveFinPayApi(buildFinPayPayload(form, attachFiles.value))
        if (newInstId) form.wfInstId = newInstId as string
      }
    })

  /** 提交流程（旧 onSubmit :850-920：项目手检 + validateForm → checkManTask → doSubmit） */
  const handleSubmit = () =>
    actionController.submitProcess({
      taskId: route.query.taskId as string,
      wfId: form.wfId,
      validate: checkFormBeforeSubmit,
      onSubmit: (staffId) => {
        // 旧 selDealManOk :995-999：选人后先回写 nextStaffId 再组包提交
        if (staffId !== undefined && staffId !== null) {
          form.nextStaffId = staffId
        }
        return submitFinPayApi(buildFinPayPayload(form, attachFiles.value))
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

  /** 打开项目选择弹窗（旧 doSelectProject :734-739：非编辑态不弹） */
  function openProjectDialog() {
    if (!isFormEdit.value) return
    showProjectDialog.value = true
  }

  /** 项目选择确认回填（旧 onProjectOk :743-748） */
  function handleProjectConfirm(project: BuildProjectItem) {
    form.projectId = project.projectId
    form.projectName = project.projectName
    form.projectCode = String(project.projectCode ?? '')
    showProjectDialog.value = false
  }

  const sections: FlowSectionItem[] = [
    {
      id: 'section-base',
      number: '01',
      title: '流程基础信息',
      subtitle: '流程标题、申请人与申请日期'
    },
    {
      id: 'section-project',
      number: '02',
      title: '项目与金额信息',
      subtitle: '关联项目与请款金额'
    },
    { id: 'section-transfer', number: '03', title: '转出单位信息', subtitle: '转出账户与转账信息' },
    { id: 'section-attach', number: '04', title: '附件区域', subtitle: '分类上传与查看请款附件' }
  ]

  /* ---------------- 填写进度状态联动（W3-02 P1-2） ---------------- */

  const projectMissingLabels = computed<string[]>(() => {
    const missing: string[] = []
    if (!hasNonEmptyText(form.projectName)) missing.push('项目名称')
    if (!hasNonEmptyText(form.depositDisplay) || !Number.isFinite(Number(form.depositDisplay))) {
      missing.push('申请金额')
    }
    if (!hasNonEmptyText(form.transferAmount) || !isPositiveValue(form.transferAmount)) {
      missing.push('累计付款金额')
    }
    return missing
  })

  const transferMissingLabels = computed<string[]>(() =>
    hasNonEmptyText(form.outBank) ? [] : ['转出开户行']
  )

  const projectPendingCount = computed(() => projectMissingLabels.value.length)
  const transferPendingCount = computed(() => transferMissingLabels.value.length)

  const sectionStatus = computed<FlowSectionStatusMap>(() => ({
    'section-base':
      hasNonEmptyText(form.applyManName) && hasNonEmptyText(form.applyDate) ? 'done' : 'todo',
    'section-project': projectPendingCount.value === 0 ? 'done' : 'todo',
    'section-transfer': transferPendingCount.value === 0 ? 'done' : 'todo',
    'section-attach': 'optional'
  }))

  const saveHint = computed(() =>
    buildAdminGeneralSaveHint(flowState.value, [
      ...projectMissingLabels.value,
      ...transferMissingLabels.value
    ])
  )

  watch(
    () => [
      route.query.wfInstId,
      route.query.wfId,
      route.query.isH,
      route.query.taskId,
      route.query.tacheCode,
      route.query.payType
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
    attachTypes,
    contantList,
    contantIsArray,
    flowTitle,
    showProjectDialog,
    showNewAttach,
    opinion,
    switchType,
    sections,
    sectionStatus,
    projectPendingCount,
    transferPendingCount,
    saveHint,
    flowState,
    isFormEdit,
    flowActions,
    actionController,
    openProjectDialog,
    handleProjectConfirm,
    handleSave,
    handleSubmit,
    handleFinishProc,
    handleBackDirect,
    handleRecall,
    handleCancel,
    handlePrint
  }
}
