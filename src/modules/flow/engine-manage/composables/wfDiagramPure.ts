/**
 * 流程图模型纯函数：GraphLinksModel 解析/序列化与拓扑校验
 * 依据（接口契约 100% 兼容，严禁改动字段名与取值语义）：
 * - 旧 static/js/workflow/flow-desinger.js:6-18（WfConstants 步骤类型）
 *   与 :106-343（checkData 拓扑校验规则）、:415-421（GUID 生成格式）
 * - 旧 src/views/flow/base/draw/WfDraw.vue:152-195, 319-336（加载整理与保存五字段载荷）
 * - 后端 ProcessModController.java:368-382（infoDetail 返回结构示例）
 *   与 FmProcessModServiceImpl.java:76-117（modSave 按 stepType  int 解析）
 * - 后端 workflow-engine Activity 常量（javap 实测）：
 *   TYPE_START=0 / TYPE_END=1 / TYPE_HUMAN=2 / TYPE_BRANCH=4 / TYPE_MERGE=5
 *
 * 注意：任务卡 T-0019 §4.2.2 与 LI-081 中“开始 1 / 工作 2 / 分支 3 / 聚合 4 / 结束 5”的编号
 * 与旧前端、后端引擎、stage 2 src/flow/diagram/types.ts 的运行时契约（0/1/2/4/5）冲突；
 * 按“接口契约零改动”以旧契约为准，详见审查汇报。
 */

import type {
  ModFlowLink,
  ModFlowNode,
  ModSavePayload,
  ProcModDetailData
} from '@/api/flow/engineManage'

/** 流程步骤类型（字符串形态，与旧 WfConstants 及保存数据保持一致） */
export const WfStepType = {
  START: '0', // 开始节点
  END: '1', // 结束节点
  TASK: '2', // 工作环节节点
  BRANCH: '4', // 分支节点
  MERGE: '5' // 聚合（汇聚）节点
} as const

/** 解析后的流程图模型 */
export interface GraphLinksModel {
  nodes: ModFlowNode[]
  links: ModFlowLink[]
}

/** 归一化步骤类型为字符串（兼容后端返回的 number 与旧数据的 string） */
export function normalizeStepType(value: unknown): string {
  if (value === undefined || value === null || value === '') return ''
  return String(value)
}

/** 生成节点 key（对齐旧 flow-desinger.js:415-421 的 GEN- 前缀 GUID 格式） */
export function createDiagramNodeKey(): string {
  return 'GEN-xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

/** 生成连线 lineId（同一 GUID 格式，避免与节点 key 混淆由调用方区分） */
export function createDiagramLineId(): string {
  return createDiagramNodeKey()
}

/** 各步骤类型节点默认文本（对齐旧 initToolbar/调色板文案） */
export const DIAGRAM_NODE_DEFAULTS: Record<string, { text: string; figure: string }> = {
  [WfStepType.START]: { text: '开始', figure: 'Circle' },
  [WfStepType.END]: { text: '结束', figure: 'Circle' },
  [WfStepType.TASK]: { text: '工作节点', figure: '' },
  [WfStepType.BRANCH]: { text: '分支', figure: 'Diamond' },
  [WfStepType.MERGE]: { text: '汇聚', figure: 'Diamond' }
}

/** 获取步骤类型对应的图形（Circle / Diamond / 空串表示默认矩形） */
export function getNodeFigure(stepType: unknown): string {
  return DIAGRAM_NODE_DEFAULTS[normalizeStepType(stepType)]?.figure ?? ''
}

/** 获取步骤类型对应的默认文本 */
export function getNodeDefaultText(stepType: unknown): string {
  return DIAGRAM_NODE_DEFAULTS[normalizeStepType(stepType)]?.text ?? '工作节点'
}

/** 步骤类型中文名（校验提示与图例使用） */
export function getStepTypeLabel(stepType: unknown): string {
  switch (normalizeStepType(stepType)) {
    case WfStepType.START:
      return '开始'
    case WfStepType.END:
      return '结束'
    case WfStepType.TASK:
      return '工作环节'
    case WfStepType.BRANCH:
      return '分支'
    case WfStepType.MERGE:
      return '聚合'
    default:
      return '未知'
  }
}

/** 创建新节点（key/stepType/text/loc，其余字段按旧调色板数据取舍） */
export function createDiagramNode(stepType: string, loc: string, key?: string): ModFlowNode {
  const normalized = normalizeStepType(stepType)
  const node: ModFlowNode = {
    key: key ?? createDiagramNodeKey(),
    stepType: normalized,
    text: getNodeDefaultText(normalized),
    loc
  }
  const figure = getNodeFigure(normalized)
  if (figure) {
    node.figure = figure
  }
  if (normalized === WfStepType.START || normalized === WfStepType.END) {
    node.remark = normalized === WfStepType.START ? '流程开始节点' : '流程结束节点'
  }
  return node
}

/** 解析 loc 坐标字符串为数值（容错非数字与缺失） */
export function parseNodeLoc(loc: unknown): { x: number; y: number } {
  const parts = String(loc ?? '')
    .trim()
    .split(/\s+/)
    .map(Number)
  const x = Number.isFinite(parts[0]) ? parts[0] : 0
  const y = Number.isFinite(parts[1]) ? parts[1] : 0
  return { x, y }
}

/** 格式化坐标为旧版 loc 字符串（"x y"，对齐 GoJS Point.stringify） */
export function formatNodeLoc(x: number, y: number): string {
  return `${Math.round(x)} ${Math.round(y)}`
}

/** 安全解析 JSON 字符串数组字段，失败返回 [] */
function parseJsonArray<T>(raw: unknown): T[] {
  if (Array.isArray(raw)) return raw as T[]
  if (typeof raw !== 'string' || raw.trim() === '') return []
  try {
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? (parsed as T[]) : []
  } catch {
    return []
  }
}

/**
 * 解析流程图详情为节点/连线模型
 * 对齐旧 WfDraw.vue:152-195 与 WfModShow.vue:172-205 的 doFormatFlowData：
 * key/stepType/lineId/from/to 统一转字符串，其余原样保留。
 */
export function parseGraphLinksModel(detail?: ProcModDetailData | null): GraphLinksModel {
  if (!detail) return { nodes: [], links: [] }

  const rawNodes = parseJsonArray<Partial<ModFlowNode>>(detail.nodeDataArray)
  const rawLinks = parseJsonArray<Partial<ModFlowLink>>(detail.linkDataArray)

  const nodes: ModFlowNode[] = rawNodes.map((raw) => {
    const item: Partial<ModFlowNode> = raw ?? {}
    return {
      ...item,
      key: String(item.key ?? ''),
      stepType: normalizeStepType(item.stepType)
    }
  })

  const links: ModFlowLink[] = rawLinks.map((raw) => {
    const item: Partial<ModFlowLink> = raw ?? {}
    return {
      ...item,
      lineId: String(item.lineId ?? ''),
      from: String(item.from ?? ''),
      to: String(item.to ?? '')
    }
  })

  return { nodes, links }
}

/**
 * 序列化为旧版保存载荷（POST /process/mod/saveDetail 入参）
 * 严格保留 class / modelData / modId / nodeDataArray / linkDataArray 五大 JSON 字符串字段，
 * 对齐旧 WfDraw.vue:329-336：key/lineId/from/to/stepType 均为字符串，loc 为 "x y" 字符串。
 */
export function serializeGraphLinksModel(
  nodes: ModFlowNode[],
  links: ModFlowLink[],
  modId: number | string
): ModSavePayload {
  const nodeDataArray: ModFlowNode[] = nodes.map((node) => ({
    ...node,
    key: String(node.key ?? ''),
    stepType: normalizeStepType(node.stepType)
  }))

  const linkDataArray: ModFlowLink[] = links.map((link) => ({
    ...link,
    lineId: String(link.lineId ?? ''),
    from: String(link.from ?? ''),
    to: String(link.to ?? '')
  }))

  return {
    class: JSON.stringify('go.GraphLinksModel'),
    modelData: JSON.stringify({ position: '-5 -5' }),
    modId: String(modId),
    nodeDataArray: JSON.stringify(nodeDataArray),
    linkDataArray: JSON.stringify(linkDataArray)
  }
}

/** 统计入度/出度映射（内部使用） */
function buildDegreeMaps(
  nodes: ModFlowNode[],
  links: ModFlowLink[]
): { inDeg: Map<string, number>; outDeg: Map<string, number> } {
  const inDeg = new Map<string, number>()
  const outDeg = new Map<string, number>()
  for (const node of nodes) {
    inDeg.set(String(node.key), 0)
    outDeg.set(String(node.key), 0)
  }
  for (const link of links) {
    const from = String(link.from ?? '')
    const to = String(link.to ?? '')
    if (from) outDeg.set(from, (outDeg.get(from) ?? 0) + 1)
    if (to) inDeg.set(to, (inDeg.get(to) ?? 0) + 1)
  }
  return { inDeg, outDeg }
}

/** 按步骤类型筛选节点 */
function filterByStepType(nodes: ModFlowNode[], stepType: string): ModFlowNode[] {
  return nodes.filter((node) => normalizeStepType(node.stepType) === stepType)
}

/**
 * 流程图拓扑合法性校验（保存前调用）
 * 规则 100% 对齐旧 flow-desinger.js:106-343 checkData()：
 * 1. 必须有节点与连线；2. 工作节点必绑 tacheId；3. 有且仅有 1 个开始/结束节点；
 * 4. 开始节点无入线且有且仅有 1 条出线；5. 结束节点无出线且有且仅有 1 条入线；
 * 6. 工作节点恰有 1 入 1 出；7. 分支节点恰 1 入、至少 1 出；
 * 8. 聚合节点至少 1 入、恰 1 出；9. 连线 from/to 必须闭合。
 * @returns 校验信息，空字符串表示通过
 */
export function checkFlowDiagramData(nodes: ModFlowNode[], links: ModFlowLink[]): string {
  // 1. 无节点
  if (!nodes || nodes.length <= 0) {
    return '请绘制流程图'
  }

  // 2. 工作节点未配置环节 / 开始、工作、结束节点存在性
  let hasStartNode = false
  let hasWorkNode = false
  let hasEndNode = false
  for (const item of nodes) {
    const stepType = normalizeStepType(item.stepType)
    const rawTacheId =
      item.tacheId !== undefined && item.tacheId !== null ? String(item.tacheId).trim() : ''
    if (stepType === WfStepType.TASK && (!rawTacheId || rawTacheId === '0')) {
      return '有工作节点未配置环节，请双击该节点配置环节。'
    }
    if (stepType === WfStepType.START) hasStartNode = true
    if (stepType === WfStepType.TASK) hasWorkNode = true
    if (stepType === WfStepType.END) hasEndNode = true
  }

  if (!hasStartNode) return '流程没有开始节点，请配置开始节点。'
  if (!hasWorkNode) return '流程没有工作节点，请配置工作节点。'
  if (!hasEndNode) return '流程没有结束节点，请配置结束节点。'

  // 3. 无连线 / 连线未闭合
  if (!links || links.length <= 0) {
    return '请绘制流程连线'
  }
  for (const item of links) {
    if (!item.from || !item.to) {
      return '流程节点间连线未闭合，请检查。'
    }
  }

  const { inDeg, outDeg } = buildDegreeMaps(nodes, links)

  // 4. 开始节点：唯一、无入线、恰一条出线
  const startNodes = filterByStepType(nodes, WfStepType.START)
  if (startNodes.length > 1) {
    return '流程只能配置一个开始节点，请检查。'
  }
  const startKey = String(startNodes[0].key)
  if ((inDeg.get(startKey) ?? 0) > 0) {
    return '开始节点不能有入口连线，请检查。'
  }
  if ((outDeg.get(startKey) ?? 0) < 1) {
    return '开始节点没有出口连线，请检查。'
  }
  if ((outDeg.get(startKey) ?? 0) > 1) {
    return '开始节点只能有一个出口，多个出口请添加分支节点。'
  }

  // 5. 结束节点：唯一、无出线、恰一条入线
  const endNodes = filterByStepType(nodes, WfStepType.END)
  if (endNodes.length > 1) {
    return '流程只能配置一个结束节点，请检查。'
  }
  const endKey = String(endNodes[0].key)
  if ((outDeg.get(endKey) ?? 0) > 0) {
    return '结束节点不能有出口连线，请检查。'
  }
  if ((inDeg.get(endKey) ?? 0) < 1) {
    return '结束节点没有入口连线，请检查。'
  }
  if ((inDeg.get(endKey) ?? 0) > 1) {
    return '结束节点只能有一个入口连线，多个入口请添加汇聚节点。'
  }

  // 6. 工作节点：恰一条入线与一条出线
  for (const node of filterByStepType(nodes, WfStepType.TASK)) {
    const key = String(node.key)
    const nodeName = `【${node.text ?? '工作节点'}】`
    if ((inDeg.get(key) ?? 0) < 1) {
      return `${nodeName}没有入口连线，请检查。`
    }
    if ((inDeg.get(key) ?? 0) > 1) {
      return `${nodeName}只能有一个入口连线，多个入口请添加汇聚节点。`
    }
    if ((outDeg.get(key) ?? 0) < 1) {
      return `${nodeName}没有出口连线，请检查。`
    }
    if ((outDeg.get(key) ?? 0) > 1) {
      return `${nodeName}只能有一个出口连线，多个请添加分支节点。`
    }
  }

  // 7. 分支节点：恰一条入线、至少一条出线
  for (const node of filterByStepType(nodes, WfStepType.BRANCH)) {
    const key = String(node.key)
    if ((inDeg.get(key) ?? 0) < 1) {
      return '分支节点没有入口连线，请检查。'
    }
    if ((inDeg.get(key) ?? 0) > 1) {
      return '分支节点只能有一个入口连线，多个入口请添加汇聚节点。'
    }
    if ((outDeg.get(key) ?? 0) < 1) {
      return '分支节点没有出口连线，请检查。'
    }
  }

  // 8. 聚合节点：至少一条入线、恰一条出线
  for (const node of filterByStepType(nodes, WfStepType.MERGE)) {
    const key = String(node.key)
    if ((inDeg.get(key) ?? 0) < 1) {
      return '汇聚节点没有入口连线，请检查。'
    }
    if ((outDeg.get(key) ?? 0) < 1) {
      return '汇聚节点没有出口连线，请检查。'
    }
    if ((outDeg.get(key) ?? 0) > 1) {
      return '汇聚节点只能有一个出口，多个请添加分支节点。'
    }
  }

  return ''
}
