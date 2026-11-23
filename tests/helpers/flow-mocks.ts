/**
 * 流程核心六状态量、审批动作显隐、复合提交载荷与标准三件套 API 强类型桩工厂
 * 对齐契约：src/flow/types.ts、src/api/flow/form-factory.ts、src/api/flow/inst.ts
 */

import { vi, type MockedObject } from 'vitest'
import type {
  FlowDefaultSaveResult,
  FlowFormApi,
  FlowSubmitPayload,
  WfBaseMsgPayload
} from '@/api/flow/form-factory'
import type { FlowTaskLogItem, RefundableActItem } from '@/api/flow/inst'
import type { FlowActionVisibility, FlowState } from '@/flow/types'

/** 流程预设场景：新建拟稿 | 发起人重填 | 审批人待办 | 发起人可撤回 | 管理员干预 | 已归档只读 */
export type FlowStatePreset =
  | 'draft-new'
  | 'applicant-edit'
  | 'approver-pending'
  | 'applicant-recallable'
  | 'admin-operate'
  | 'archived-readonly'

const FLOW_STATE_PRESET_MAP: Record<FlowStatePreset, FlowState> = {
  'draft-new': {
    isAdmin: false,
    isH: false,
    isFormEdit: true,
    isRecall: false,
    isOprate: false,
    isCancel: false,
    statusBadgeText: '填写中',
    showOpinionBox: false
  },
  'applicant-edit': {
    isAdmin: false,
    isH: false,
    isFormEdit: true,
    isRecall: false,
    isOprate: false,
    isCancel: true,
    statusBadgeText: '填写中',
    showOpinionBox: true
  },
  'approver-pending': {
    isAdmin: false,
    isH: false,
    isFormEdit: false,
    isRecall: false,
    isOprate: true,
    isCancel: true,
    statusBadgeText: '待办理',
    showOpinionBox: true
  },
  'applicant-recallable': {
    isAdmin: false,
    isH: false,
    isFormEdit: false,
    isRecall: true,
    isOprate: false,
    isCancel: false,
    statusBadgeText: '查看中',
    showOpinionBox: false
  },
  'admin-operate': {
    isAdmin: true,
    isH: false,
    isFormEdit: false,
    isRecall: false,
    isOprate: true,
    isCancel: true,
    statusBadgeText: '待办理',
    showOpinionBox: true
  },
  'archived-readonly': {
    isAdmin: false,
    isH: true,
    isFormEdit: false,
    isRecall: false,
    isOprate: false,
    isCancel: false,
    statusBadgeText: '已归档',
    showOpinionBox: false
  }
}

/** 按预设角色场景生成完整合法的六状态量 FlowState（支持细粒度布尔覆盖） */
export function createFlowStateMock(
  preset: FlowStatePreset = 'draft-new',
  overrides?: Partial<FlowState>
): FlowState {
  return {
    ...FLOW_STATE_PRESET_MAP[preset],
    ...overrides
  }
}

/** 生成审批动作栏显隐状态 FlowActionVisibility 默认桩 */
export function createFlowActionVisibilityMock(
  overrides?: Partial<FlowActionVisibility>
): FlowActionVisibility {
  return {
    showSave: true,
    showSubmit: true,
    showFinishProc: false,
    showBackDirect: false,
    showRecall: false,
    showCancel: false,
    showPrint: false,
    ...overrides
  }
}

/** 生成后端 WfBaseMsg 标准基础载荷桩 */
export function createWfBaseMsgMock(overrides?: Partial<WfBaseMsgPayload>): WfBaseMsgPayload {
  return {
    wfInstId: 1001,
    wfId: 10,
    wfTitle: '测试流程审批单',
    importance: 1,
    isHide: 0,
    nextStaffId: null,
    applyMan: '测试发起人',
    applyManId: 101,
    applyDate: '2026-11-23',
    procInstId: 2001,
    ...overrides
  }
}

function buildSingleKeyEntityRecord<TKey extends string, TEntity>(
  key: TKey,
  value: TEntity
): Record<TKey, TEntity> {
  const entries: Array<readonly [TKey, TEntity]> = [[key, value]]
  return Object.fromEntries(entries) as Record<TKey, TEntity>
}

/** 生成标准流程保存/提交复合载荷 FlowSubmitPayload<TEntity, TKey> */
export function createFlowSubmitPayloadMock<TEntity extends object, TKey extends string = 'entity'>(
  entityKey: TKey,
  entity: TEntity,
  overrides?: Partial<Omit<FlowSubmitPayload<TEntity, TKey>, TKey>>
): FlowSubmitPayload<TEntity, TKey> {
  const baseEnvelope = {
    wfBaseMsg: createWfBaseMsgMock(),
    attachs: []
  }
  return Object.assign({}, baseEnvelope, overrides, buildSingleKeyEntityRecord(entityKey, entity))
}

function resolveDefaultResult<T>(value: T | undefined, present: boolean, fallback: unknown): T {
  const candidate: unknown = present ? value : fallback
  return candidate as T
}

/** 生成带 vi.fn() 强类型签名的标准流程三件套 FlowFormApi<TInfo, TSavePayload, TSaveResult, TSubmitResult> 实例 */
export function createFlowFormApiMock<
  TInfo,
  TSavePayload = TInfo,
  TSaveResult = FlowDefaultSaveResult,
  TSubmitResult = TSaveResult
>(defaults: {
  info: TInfo
  saveResult?: TSaveResult
  submitResult?: TSubmitResult
}): MockedObject<FlowFormApi<TInfo, TSavePayload, TSaveResult, TSubmitResult>> {
  const saveValue = resolveDefaultResult(defaults.saveResult, 'saveResult' in defaults, '')
  const submitValue = resolveDefaultResult(
    defaults.submitResult,
    'submitResult' in defaults,
    saveValue
  )

  type TargetApi = FlowFormApi<TInfo, TSavePayload, TSaveResult, TSubmitResult>

  return {
    getInfo: vi.fn<TargetApi['getInfo']>(() => Promise.resolve(defaults.info)),
    save: vi.fn<TargetApi['save']>(() => Promise.resolve(saveValue)),
    submit: vi.fn<TargetApi['submit']>(() => Promise.resolve(submitValue))
  }
}

/** 生成标准流程任务日志项夹具（对齐 FmTaskLogExtend.java） */
export function createFlowTaskLogItemMock(overrides?: Partial<FlowTaskLogItem>): FlowTaskLogItem {
  return {
    id: 5001,
    taskId: 3001,
    procInstId: 2001,
    actInstId: 4001,
    action: 1,
    actionName: '提交审批',
    actName: '部门主管审批',
    userId: 1001,
    dealUserName: '测试审批人',
    suggest: '同意',
    createTime: '2026-11-23 09:00:00',
    dealTime: '2026-11-23 09:30:00',
    useTime: '30分钟',
    ...overrides
  }
}

/** 生成标准可退回环节节点项夹具（对齐 ProcessServiceImpl.getRefundableAct） */
export function createRefundableActItemMock(
  overrides?: Partial<RefundableActItem>
): RefundableActItem {
  return {
    key: 'wfApply',
    label: '发起申请',
    actInstId: 4000,
    actName: '发起申请',
    ...overrides
  }
}
