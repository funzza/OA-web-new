/**
 * 流程中心顶层大厅模块类型定义
 * 对照旧前端：
 * - src/views/flow/Index.vue:195-224, 286-328
 */

import type { FlowCenterQueryParams } from '@/api/flow/center'
import type { FlowTaskItem, FlowTaskPageResult } from '@/api/flow/task'

/**
 * 流程中心五合一类型枚举
 * 1: 我的请求
 * 2: 已办事项
 * 3: 待办事项
 * 4: 流程查询
 * 5: 流程监控
 */
export type FlowCenterType = 1 | 2 | 3 | 4 | 5

/** 日期类型筛选项 */
export interface FlowDateTypeOption {
  text: string
  value: string | number
}

/** 日期类型下拉选项列表 */
export const DATE_TYPE_OPTIONS: readonly FlowDateTypeOption[] = [
  { text: '全部', value: '' },
  { text: '今天', value: 1 },
  { text: '本周', value: 2 },
  { text: '本月', value: 3 },
  { text: '本季度', value: 4 },
  { text: '本年', value: 5 },
  { text: '指定日期范围', value: 6 }
] as const

/** 默认流程中心列表查询参数（对照 Index.vue:196-209） */
export const DEFAULT_FLOW_QUERY_PARAM: Readonly<FlowCenterQueryParams> = {
  importance: '',
  beginDate: '',
  endDate: '',
  wfCateId: '',
  wfId: '',
  createTimeType: '',
  isH: null,
  wfTitle: '',
  pageNo: 1,
  pageSize: 10,
  thisYear: true
}

/** 催办任务参数模型（对照 Index.vue:320-324） */
export interface FlowUrgeTaskModel {
  isSendSms: number | string
  content: string
  urgeMsgs: FlowTaskItem[]
  [key: string]: unknown
}

/** 流程详情跳转行的基本参数契约（对照 Index.vue:561-574） */
export interface FlowDetailRowLike {
  baseUrl?: string
  wfInstId?: number | string
  procInstId?: number | string
  tacheCode?: string
  taskId?: number | string
  isH?: number | string | null
  userId?: number | string
  [key: string]: unknown
}

export type { FlowCenterQueryParams, FlowTaskItem, FlowTaskPageResult }
