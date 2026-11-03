/**
 * 流程 6 状态机与派生态计算
 * 严格对齐旧前端：HolidayApply.vue:361-386、CarSpotting.vue:481-502
 * 落实决策：D15（原样承接 6 状态量，不设旧代码无依据的独立“草稿”态）与 LI-030
 */

import { computed, type Ref, type ComputedRef, unref } from 'vue'
import type { FlowQueryStateParams, FlowUserState, FlowState } from '../types'

/** computeFlowState 输入参数 */
export interface ComputeFlowStateParams {
  query?: FlowQueryStateParams | null
  currentUser?: FlowUserState | null
  creatorUserId?: number | string | null
  formWfInstId?: number | string | null
  switchType?: number
}

/**
 * 纯函数：精确计算流程 6 核心状态量与派生态
 * 状态机逻辑严格对照 HolidayApply.vue:361-386
 */
export function computeFlowState(params: ComputeFlowStateParams): FlowState {
  const query = params.query ?? {}
  const currentUser = params.currentUser ?? {}
  const switchType = params.switchType ?? 1

  const userType = Number(currentUser.userType)
  const currUserId =
    currentUser.userId !== undefined && currentUser.userId !== null
      ? String(currentUser.userId)
      : ''
  const creatorUserId =
    params.creatorUserId !== undefined && params.creatorUserId !== null
      ? String(params.creatorUserId)
      : ''
  const routeUserId =
    query.userId !== undefined && query.userId !== null ? String(query.userId) : ''

  const effectiveWfInstId = Number(query.wfInstId ?? params.formWfInstId ?? 0)
  const tacheCode = query.tacheCode ? String(query.tacheCode) : ''

  // 是否存在已发起的流程实例 ID (HolidayApply.vue:374: procInstId != '' && procInstId >= 0)
  const rawProcInstId = query.procInstId
  const hasProcInstId =
    rawProcInstId !== undefined &&
    rawProcInstId !== null &&
    String(rawProcInstId).trim() !== '' &&
    Number(rawProcInstId) >= 0

  // 1. isAdmin: userInfo.userType == 1 || userInfo.userType == 2
  const isAdmin = userType === 1 || userType === 2

  // 2. isH: $route.query.isH == 1
  const isH = String(query.isH) === '1'

  // 3. isFormEdit: 未归档 && 当前用户 == 创建人 && (未发起流程 || 发起环节 wfApply)
  const isCreator = currUserId !== '' && creatorUserId !== '' && currUserId === creatorUserId
  const isFormEdit = !isH && isCreator && (!hasProcInstId || tacheCode === 'wfApply')

  // 4. isRecall: 未归档 && 流程已发起 && 当前用户 == 创建人 && 离开编辑环节
  const isRecall = !isH && hasProcInstId && isCreator && tacheCode !== 'wfApply'

  // 5. isOprate: 未归档 && 流程已发起 && 离开编辑环节 && (当前用户 == 处理人 || 管理员)
  const isAssignee = currUserId !== '' && routeUserId !== '' && currUserId === routeUserId
  const isOprate = !isH && hasProcInstId && tacheCode !== 'wfApply' && (isAssignee || isAdmin)

  // 6. isCancel: 四分支或判定 (HolidayApply.vue:382-385)
  // 分支 ①: 未归档 && 处于发起环节 && wfInstId > 0 && 当前用户 == 创建人
  const cancelBranch1 = !isH && tacheCode === 'wfApply' && effectiveWfInstId > 0 && isCreator
  // 分支 ②: 具有当前审批调度权限 isOprate
  const cancelBranch2 = isOprate
  // 分支 ③: 未归档 && 流程未发起 && wfInstId > 0 && (当前用户 == 处理人 || 管理员 || 当前用户 == 创建人)
  const cancelBranch3 =
    !isH && !hasProcInstId && effectiveWfInstId > 0 && (isAssignee || isAdmin || isCreator)
  // 分支 ④: 管理员兜底
  const cancelBranch4 = isAdmin

  const isCancel = cancelBranch1 || cancelBranch2 || cancelBranch3 || cancelBranch4

  // 派生状态徽标文案（严格对齐 D15，不设独立“草稿”态）
  let statusBadgeText = '查看中'
  if (isH) {
    statusBadgeText = '已归档'
  } else if (isFormEdit) {
    statusBadgeText = '填写中'
  } else if (isOprate) {
    statusBadgeText = '待办理'
  }

  // 意见填写框显隐 (HolidayApply.vue:158: switchType == 1 && !isH && (isCancel || isOprate))
  const showOpinionBox = switchType === 1 && !isH && (isCancel || isOprate)

  return {
    isAdmin,
    isH,
    isFormEdit,
    isRecall,
    isOprate,
    isCancel,
    statusBadgeText,
    showOpinionBox
  }
}

/** 响应式 useFlowState 输入 */
export interface UseFlowStateOptions {
  query:
    | Ref<FlowQueryStateParams | null | undefined>
    | ComputedRef<FlowQueryStateParams | null | undefined>
    | FlowQueryStateParams
  currentUser:
    | Ref<FlowUserState | null | undefined>
    | ComputedRef<FlowUserState | null | undefined>
    | FlowUserState
  creatorUserId?:
    | Ref<number | string | null | undefined>
    | ComputedRef<number | string | null | undefined>
    | number
    | string
  formWfInstId?:
    | Ref<number | string | null | undefined>
    | ComputedRef<number | string | null | undefined>
    | number
    | string
  switchType?: Ref<number> | ComputedRef<number> | number
}

/**
 * 响应式 useFlowState Composable
 */
export function useFlowState(options: UseFlowStateOptions): ComputedRef<FlowState> {
  return computed(() => {
    return computeFlowState({
      query: unref(options.query),
      currentUser: unref(options.currentUser),
      creatorUserId: unref(options.creatorUserId),
      formWfInstId: unref(options.formWfInstId),
      switchType: unref(options.switchType)
    })
  })
}
