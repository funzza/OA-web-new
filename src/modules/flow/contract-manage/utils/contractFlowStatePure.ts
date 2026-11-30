/**
 * 合同管理流程状态与会话防串单共享纯函数（T-0099）
 * 统一收口后端 finishState 终态判定（防 Jackson2Object null -> "" 与 '0' 陷阱）、
 * 仅带 wfInstId 的归档/签章裸链接识别，以及切单过期会话哨兵错误码。
 */
import type { FlowQueryStateParams } from '@/flow'

/** 切单后过期异步加载抛出的统一哨兵错误码（供表单 composables 识别并静默丢弃） */
export const STALE_FLOW_SESSION_ERROR = 'STALE_FLOW_SESSION' as const

function hasNonEmptyQueryWfInstId(
  raw: number | string | null | undefined | Array<string | null>
): boolean {
  if (Array.isArray(raw)) {
    return raw.some((item) => item !== null && item.trim() !== '')
  }
  if (raw === null || raw === undefined) return false
  return String(raw).trim() !== ''
}

/**
 * 判断合同/流程记录是否已处于终态（如 finishState = 1 已完结 / 2 已终止等非 0 值）
 * 严格防御后端 Jackson2Object 全局将 null 序列化为 "" 以及字符串 '0' 的场景
 */
export function isContractRecordFinished(finishState?: number | string | null): boolean {
  if (finishState === '' || finishState === null || finishState === undefined) return false
  if (typeof finishState === 'string' && finishState.trim() === '') return false
  const parsed = Number(finishState)
  return !Number.isNaN(parsed) && parsed !== 0
}

/**
 * 判断路由查询参数是否为仅传 wfInstId 的裸归档/签章记录查看链接
 * 仅当 wfInstId 非空且 isH / tacheCode / procInstId / taskId 均未透传（=== undefined）时返回 true，
 * 避免误伤“我的请求”草稿链接（显式携带 isH=0、procInstId='' 等参数）及待办审批链接
 */
export function isBareContractArchiveLink(query?: FlowQueryStateParams | null): boolean {
  if (!query) return false
  if (!hasNonEmptyQueryWfInstId(query.wfInstId)) return false
  return (
    query.isH === undefined &&
    query.tacheCode === undefined &&
    query.procInstId === undefined &&
    query.taskId === undefined
  )
}

/**
 * 归一化合同流程状态机输入查询参数：
 * 若记录已进入终态或来自裸归档/签章查看链接，则强制叠加 isH: '1' 收口为只读归档态
 */
export function resolveEffectiveContractFlowQuery(
  query: FlowQueryStateParams | null | undefined,
  finishState?: number | string | null
): FlowQueryStateParams {
  const base: FlowQueryStateParams = query ?? {}
  if (isContractRecordFinished(finishState) || isBareContractArchiveLink(base)) {
    return {
      ...base,
      isH: '1'
    }
  }
  return base
}
