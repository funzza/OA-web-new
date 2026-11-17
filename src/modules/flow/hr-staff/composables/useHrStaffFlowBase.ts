/**
 * 人事类流程表单公共基座 Composable
 * 任务卡：docs/tasks/T-0048.md §2.2（主 Agent 统筹建立，4 个分片 Subagent 共用）
 *
 * 把 4 个分片（求职+招聘 / 入职+合同签署 / 转正+社保 / 离职）重复的编排收成一处：
 * 当前用户默认值、流程 6 状态机、审批动作控制器、动作栏按钮显隐、wfBaseMsg 组装与打印。
 * 目的是让每个具体表单的 composable 都能压在 400 有效行内（D18 机器门禁）。
 *
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - 6 状态判定：JobApply.vue:524-548、RecruitApply.vue:578-600、StaffEntryApply.vue:776-835、
 *   StaffContractSignApply.vue:411-471、RegularWorkerApply.vue:411-470、
 *   ResignApply.vue:952-977、SocialSecurityTransfer.vue:446-494（各表单口径一致）
 * - 新建态默认值：JobApply.vue:574-578、ResignApply.vue:1032-1038 等
 * - wfBaseMsg 组装：JobApply.vue:725-731、RecruitApply.vue:827-834、
 *   StaffEntryApply.vue:1380-1387、ResignApply.vue:1215-1222
 * - 打印：winprint.doWinPrint → 新框架统一 printWithFallback（D6.5/D14）
 */

import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useFlowState } from '@/flow/composables/useFlowState'
import { useFlowActionController } from '@/flow/composables/useFlowActionController'
import type { WfBaseMsgPayload } from '@/api/flow/form-factory'
import type { FlowActionVisibility } from '@/flow/types'
import { getTodayDateText } from '../types'

/** 人事类流程表单的公共元信息字段（各表单 form 均含这些键） */
export type HrStaffFormMeta = {
  wfInstId?: number | string | null
  wfId?: number | string | null
  wfTitle?: string
  importance?: number | string
  isHide?: number | string
  nextStaffId?: number | string | null
  applyMan?: number | string | null
  applyManName?: string
  applyDate?: string
  orgName?: string
}

/** 动作栏覆盖项：供具体表单按 tacheCode 等条件微调按钮显隐 */
export interface HrStaffActionOverrides {
  /** 是否显示打印按钮 */
  showPrint?: boolean
  /** 是否显示保存按钮（默认 isFormEdit && !isH） */
  showSave?: boolean
  /** 是否显示提交按钮（默认 isFormEdit && !isH） */
  showSubmit?: boolean
  /** 是否显示调度提交按钮（默认 isOprate && !isH） */
  showFinishProc?: boolean
  /** 是否显示回退按钮（默认 isOprate && !isH） */
  showBackDirect?: boolean
  /** 是否显示撤回按钮（默认 isRecall && !isH） */
  showRecall?: boolean
  /** 是否显示撤销按钮（默认 isCancel && !isH） */
  showCancel?: boolean
}

/**
 * 从保存接口响应中提取新建的流程实例 ID
 * 旧前端 7 个表单一致取 `res.data` 本身作为 wfInstId（响应体即 ID，非对象），
 * 例：JobApply.vue:635、RecruitApply.vue:860、StaffEntryApply.vue:1233、
 *     StaffContractSignApply.vue:681、RegularWorkerApply.vue:766、
 *     SocialSecurityTransfer.vue:846、ResignApply.vue:1344。
 * 为兼容后端偶发返回 `{ wfInstId }` 形态，两种都接受；取不到返回 null。
 */
export function extractSavedWfInstId(res: unknown): number | string | null {
  if (typeof res === 'number' || typeof res === 'string') {
    return res === '' ? null : res
  }
  if (res && typeof res === 'object') {
    const id = (res as { wfInstId?: number | string | null }).wfInstId
    if (typeof id === 'number' || typeof id === 'string') return id === '' ? null : id
  }
  return null
}

/**
 * 人事类流程表单公共基座
 * @param form 具体表单的响应式对象（需含 HrStaffFormMeta 各字段）
 * @param overrides 动作栏按钮显隐覆盖项
 */
export function useHrStaffFlowBase<T extends HrStaffFormMeta>(
  form: T,
  overrides?: () => HrStaffActionOverrides
) {
  const route = useRoute()
  const authStore = useAuthStore()

  /** 三页签当前选中项：1 流程表单 / 2 流程图 / 3 流程日志 */
  const switchType = ref(1)
  /** 审批意见 */
  const opinion = ref('')

  const currentUserId = computed(() => String(authStore.userInfo?.userId ?? ''))
  const currentUserName = computed(() => authStore.userInfo?.userName ?? '')
  const currentOrgName = computed(() => authStore.userInfo?.orgName ?? '')
  const currentStationName = computed(() => authStore.userInfo?.stationName ?? '')

  /** 流程公共 6 状态量（D15：原样承接旧 6 状态判定，不设无依据的“草稿”态） */
  const flowState = useFlowState({
    query: computed(() => route.query),
    currentUser: computed(() => authStore.userInfo),
    creatorUserId: computed(() => form.applyMan),
    formWfInstId: computed(() => form.wfInstId),
    switchType
  })

  const actionController = useFlowActionController({
    onNavigateBack: () => {
      if (typeof window !== 'undefined' && window.history) {
        window.history.go(-1)
      }
    }
  })

  /** 当前环节编码（离职申请等多环节表单按此决定交接区块可编辑性） */
  const tacheCode = computed(() => String(route.query.tacheCode ?? ''))

  /**
   * 派生 FlowShell 动作栏按钮显隐
   * 旧模板口径：`v-if='!isH'` 包裹撤销/撤回/回退/调度/保存/提交，打印恒显（D14：H5 端由框架隐藏）
   */
  const shellActions = computed<FlowActionVisibility>(() => {
    const state = flowState.value
    const ov = overrides?.() ?? {}
    return {
      showPrint: ov.showPrint ?? true,
      showSave: ov.showSave ?? (!state.isH && state.isFormEdit),
      showSubmit: ov.showSubmit ?? (!state.isH && state.isFormEdit),
      showFinishProc: ov.showFinishProc ?? (!state.isH && state.isOprate),
      showBackDirect: ov.showBackDirect ?? (!state.isH && state.isOprate),
      showRecall: ov.showRecall ?? (!state.isH && state.isRecall),
      showCancel: ov.showCancel ?? (!state.isH && state.isCancel)
    }
  })

  /** 新建态默认值填充
   * 对齐旧 init() 的 else 分支：申请时间取当天、申请人/部门取当前登录用户、wfId 取路由参数
   */
  function fillCreateDefaults() {
    form.applyDate = getTodayDateText()
    form.applyMan = currentUserId.value
    form.applyManName = currentUserName.value
    form.orgName = currentOrgName.value
    form.wfId = (route.query.wfId as string) ?? ''
  }

  /** 重置基座状态（跨单切换时清空意见与页签选中态） */
  function resetBaseState() {
    switchType.value = 1
    opinion.value = ''
  }

  /**
   * 从路由查询参数读取流程实例 ID 与任务 ID
   */
  const routeWfInstId = computed(() => (route.query.wfInstId as string) ?? '')
  const routeTaskId = computed(() => (route.query.taskId as string) ?? '')

  /**
   * 组装 wfBaseMsg
   * 对齐旧 JobApply.vue:725-731 / RecruitApply.vue:827-834 / StaffEntryApply.vue:1380-1387 /
   * ResignApply.vue:1215-1222（各表单键集合一致：wfInstId/wfId/wfTitle/importance/isHide/nextStaffId）
   */
  function buildWfBaseMsg(): WfBaseMsgPayload {
    return {
      wfInstId: form.wfInstId ?? undefined,
      wfId: form.wfId ?? undefined,
      wfTitle: form.wfTitle,
      importance: form.importance,
      isHide: form.isHide,
      nextStaffId: form.nextStaffId
    }
  }

  /** 保存成功后回写流程实例 ID（旧代码 `this.form.wfInstId.value = res.data`） */
  function applySavedWfInstId(savedWfInstId: number | string | null | undefined) {
    if (savedWfInstId !== null && savedWfInstId !== undefined && savedWfInstId !== '') {
      form.wfInstId = savedWfInstId
    }
  }

  /** 保存动作（统一走控制器的保存编排：校验 → 保存 → 成功提示） */
  const handleSave = (options: {
    validate?: () => boolean
    onSave: () => Promise<unknown> | unknown
  }) =>
    actionController.saveProcess({
      validate: options.validate,
      onSave: options.onSave,
      successMessage: '保存成功！'
    })

  /**
   * 发起提交动作（校验 → 检查是否需人工选人 → 提交 → 返回）
   * 对齐旧 onSubmit/doSubmit 两段式：先 checkManTask，需要选人时弹 SelDealManDialog
   */
  const handleSubmit = (options: {
    taskId?: number | string | null
    validate?: () => boolean
    onSubmit: (nextStaffId?: number | string | null) => Promise<unknown> | unknown
  }) =>
    actionController.submitProcess({
      taskId: options.taskId,
      wfId: form.wfId,
      validate: options.validate,
      onSubmit: options.onSubmit
    })

  /** 审批调度（意见必填 → 选人判定 → finishTask） */
  const handleFinishProc = () =>
    actionController.finishProcess({
      taskId: routeTaskId.value,
      wfId: form.wfId,
      note: opinion.value
    })

  /** 回退 */
  const handleBackDirect = () => actionController.openBackDirect()

  /** 发起人撤回 */
  const handleRecall = () => actionController.recallProcess(routeTaskId.value)

  /** 撤销流程 */
  const handleCancel = () =>
    actionController.cancelProcess({
      wfInstId: (form.wfInstId ?? '') as number | string,
      note: opinion.value,
      taskId: routeTaskId.value
    })

  /** 打印（D6.5/D14：框架统一 window.print() 主通道 + C-Lodop 可选兜底） */
  const handlePrint = () => actionController.printProcess()

  return {
    route,
    authStore,
    switchType,
    opinion,
    flowState,
    actionController,
    tacheCode,
    shellActions,
    currentUserId,
    currentUserName,
    currentOrgName,
    currentStationName,
    routeWfInstId,
    routeTaskId,
    fillCreateDefaults,
    resetBaseState,
    buildWfBaseMsg,
    applySavedWfInstId,
    handleSave,
    handleSubmit,
    handleFinishProc,
    handleBackDirect,
    handleRecall,
    handleCancel,
    handlePrint
  }
}
