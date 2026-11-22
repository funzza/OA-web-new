/**
 * 流程图模型类型定义
 * 依据：
 * - WfInstShow.vue:33（实例数据结构）
 * - static/js/workflow/flow-desinger.js:4-28（WfConstants）
 * - WfDraw.vue:152-195, 329-336（模板数据结构与保存格式）
 * - LI-028 裁定：按真实渲染注释语义取值
 */

/** 活动（节点）类型，对应 WfConstants.ACT_TYPE_* */
export const ActType = {
  START: '0', // 流程启动
  END: '1', // 流程结束
  TASK: '2', // 任务活动
  AUTO: '3', // 自动活动
  BRANCH: '4', // 与分支
  MERGE: '5', // 与汇集
  SUBFLOW: '6', // 子流程
  PLAN: '7',
  FREE: '8',
  TURN: '9',
  LINK: '10',
  SUBFLOW_START: '20',
  SUBFLOW_STOP: '21'
} as const

export type ActTypeValue = (typeof ActType)[keyof typeof ActType]

/**
 * 活动状态数值。
 * 严守 LI-028 真实渲染注释语义（flow-instshow.js:856-878）：
 * 1 已过 PASSED / 2 正处理 CURRENT / 3 跳过 SKIPPED / 4 取消 CANCELED /
 * 5 释放 FREEED / 6 未过 WAIT / 7 补偿等待 FREEWAIT
 */
export const ActState = {
  PASSED: 1, // 已过（已完成）
  CURRENT: 2, // 正处理（当前节点）
  SKIPPED: 3, // 跳过
  CANCELED: 4, // 取消
  FREEED: 5, // 释放
  WAIT: 6, // 未过（尚未抵达）
  FREEWAIT: 7 // 补偿等待
} as const

export type ActStateValue = (typeof ActState)[keyof typeof ActState]

/** 实例流程活动节点（/process/inst/getProcess 返回 flowInfo.actInfos[]） */
export interface InstActInfo {
  actId: number | string
  actTplId?: number | string
  actNodeId?: number | string
  actType: string | number
  actName: string
  actState: number
  compensate?: number // 1 表示补偿
  subInfos?: unknown[]
  backNum?: number
  xvalue?: number
  yvalue?: number
  [key: string]: unknown
}

/** 实例流程跳转（flowInfo.moveInfos[]） */
export interface InstMoveInfo {
  moveId: number | string
  fromActId: number | string
  toActId: number | string
  [key: string]: unknown
}

/** 实例流程数据（GET /process/inst/getProcess 返回数据结构） */
export interface InstFlowData {
  procInstId?: number | string
  wfInstId?: number | string
  flowInfo?: {
    id?: number | string
    type?: number | string
    actInfos?: InstActInfo[]
    moveInfos?: InstMoveInfo[]
    [key: string]: unknown
  }
  [key: string]: unknown
}

/** 模板流程节点（/process/mod/infoDetail 返回 nodeDataArray JSON 字符串解析后） */
export interface ModFlowNode {
  key: string
  stepType: string
  text?: string
  tacheId?: string
  figure?: string // Circle / Diamond / RoundedRectangle
  fill?: string
  loc?: string // "x y"
  remark?: string
  [key: string]: unknown
}

/** 模板流程连线（linkDataArray JSON 字符串解析后） */
export interface ModFlowLink {
  lineId: string
  from: string
  to: string
  text?: string
  [key: string]: unknown
}

/** 模板流程数据（GET /process/mod/infoDetail 返回数据，数组字段为 JSON 字符串） */
export interface ModFlowData {
  modId?: number | string
  modName?: string
  nodeDataArray?: string
  linkDataArray?: string
  [key: string]: unknown
}

/** LogicFlow 节点（GraphData.nodes 元素，2.x 结构） */
export interface LfNode {
  id: string
  type: string
  x: number
  y: number
  /** 文本配置 */
  text: { value: string; x?: number; y?: number }
  /** 节点属性 */
  properties?: Record<string, unknown>
}

/** LogicFlow 边（GraphData.edges 元素，2.x 结构） */
export interface LfEdge {
  id: string
  /** LogicFlow 2.x 边类型（缺省时由画布兜底为 'polyline'） */
  type?: string
  sourceNodeId: string
  targetNodeId: string
  text?: string
  properties?: Record<string, unknown>
}

/** LogicFlow GraphData */
export interface LfGraphData {
  nodes: LfNode[]
  edges: LfEdge[]
}

/** 旧模板保存格式（POST /process/mod/saveDetail 入参载荷，WfDraw.vue:329-336） */
export interface ModSavePayload {
  class: string
  modelData: string
  modId: string
  nodeDataArray: string
  linkDataArray: string
  [key: string]: unknown
}
