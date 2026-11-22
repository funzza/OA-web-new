/**
 * 流程模型 → LogicFlow GraphData 纯函数转换及反向转换
 * 依据：
 * - 实例图：flow-instshow.js:856-878（actState 状态映射）
 *   与 flowdraw.css:19,68-111（各类节点底色与边框）
 * - 实例图例：WfInstShow.vue:8-17
 * - 模板图：WfDraw.vue:152-195（Circle/Diamond/Rect 形状与色彩映射）
 * - 保存格式：WfDraw.vue:329-336（五字段 JSON 字符串保存载荷）
 * - 严守 D18 颜色门禁：本文件零硬编码色值，统一走 CSS 变量令牌
 */

import { ensureArray } from '@/core/utils/safeArray'
import {
  ActState,
  ActType,
  type InstActInfo,
  type InstFlowData,
  type InstMoveInfo,
  type LfEdge,
  type LfGraphData,
  type LfNode,
  type ModFlowData,
  type ModFlowLink,
  type ModFlowNode,
  type ModSavePayload
} from './types'

/** 流程图设计令牌 CSS 变量映射（D18：严禁出现十六进制与 rgb 字面量） */
export const FLOW_TOKENS = {
  PASSED: 'var(--flow-node-passed)',
  CURRENT: 'var(--flow-node-current)',
  WAIT: 'var(--flow-node-wait)',
  SKIPPED: 'var(--flow-node-skipped)',
  CANCELED: 'var(--flow-node-canceled)',
  FREEWAIT: 'var(--flow-node-freewait)',
  FREEED_BG: 'var(--flow-node-freeed-bg)',
  FREEED_STROKE: 'var(--flow-node-freeed-stroke)',
  TEXT: 'var(--flow-node-text)',
  STROKE: 'var(--flow-node-stroke)',
  MOD_START: 'var(--flow-mod-start)',
  MOD_END: 'var(--flow-mod-end)',
  MOD_BRANCH: 'var(--flow-mod-branch)',
  MOD_DEFAULT: 'var(--flow-node-wait)',
  EDGE_STROKE: 'var(--flow-edge-stroke)',
  EDGE_TEXT: 'var(--flow-edge-text)'
} as const

/** 布局参数（层间距、层内间距与基准原点） */
export const FLOW_LAYOUT = {
  colGap: 190,
  rowGap: 110,
  originX: 110,
  originY: 60
} as const

/** 各类节点的尺寸（LogicFlow 2.x 从 properties 读取：rect 宽高 / circle r / diamond rx,ry） */
export const NODE_SIZE = {
  rectW: 150,
  rectH: 40,
  circleR: 26,
  diamondRx: 30,
  diamondRy: 30
} as const

/** 活动类型映射为 LogicFlow 基础形状 */
export function actTypeToLfType(actType: string | number): 'circle' | 'diamond' | 'rect' {
  const t = String(actType)
  if (t === ActType.START || t === ActType.END) return 'circle'
  if (t === ActType.BRANCH || t === ActType.MERGE) return 'diamond'
  return 'rect'
}

/** 按节点类型生成 LogicFlow properties（含 style、textStyle 与尺寸） */
export function nodeProperties(
  lfType: string,
  extra: Record<string, unknown>
): Record<string, unknown> {
  const p: Record<string, unknown> = { ...extra }
  const style: Record<string, string> = {
    fill: (extra.fill as string) ?? FLOW_TOKENS.WAIT,
    stroke: (extra.stroke as string) ?? FLOW_TOKENS.STROKE
  }
  if (extra.strokeDasharray) {
    style.strokeDasharray = extra.strokeDasharray as string
  }
  p.style = style

  // 旧版流程节点文字统一为白色（flowdraw.css:68-111 color: #FFF）
  p.textStyle = {
    fill: FLOW_TOKENS.TEXT,
    color: FLOW_TOKENS.TEXT,
    fontSize: 12
  }

  if (lfType === 'rect') {
    p.width = NODE_SIZE.rectW
    p.height = NODE_SIZE.rectH
  } else if (lfType === 'circle') {
    p.r = NODE_SIZE.circleR
  } else if (lfType === 'diamond') {
    p.rx = NODE_SIZE.diamondRx
    p.ry = NODE_SIZE.diamondRy
  }
  return p
}

/**
 * actState → 填充色、描边色与状态标签
 * 严格对齐 LI-028 真实渲染注释与 flowdraw.css:19,68-111
 */
export function actStateStyle(actState: number): {
  fill: string
  stroke: string
  strokeDasharray?: string
  stateLabel: string
} {
  switch (actState) {
    case ActState.PASSED:
      return { fill: FLOW_TOKENS.PASSED, stroke: FLOW_TOKENS.PASSED, stateLabel: '已过' }
    case ActState.CURRENT:
      return { fill: FLOW_TOKENS.CURRENT, stroke: FLOW_TOKENS.CURRENT, stateLabel: '正处理' }
    case ActState.SKIPPED:
      return { fill: FLOW_TOKENS.SKIPPED, stroke: FLOW_TOKENS.SKIPPED, stateLabel: '跳过' }
    case ActState.CANCELED:
      return { fill: FLOW_TOKENS.CANCELED, stroke: FLOW_TOKENS.CANCELED, stateLabel: '取消' }
    case ActState.WAIT:
      return { fill: FLOW_TOKENS.WAIT, stroke: FLOW_TOKENS.WAIT, stateLabel: '未过' }
    case ActState.FREEWAIT:
      return { fill: FLOW_TOKENS.FREEWAIT, stroke: FLOW_TOKENS.FREEWAIT, stateLabel: '补偿等待' }
    case ActState.FREEED:
      // 旧版 .WFNODE 白底，.FREEED 加红色虚线边框（flowdraw.css:19 与 :98-101）
      return {
        fill: FLOW_TOKENS.FREEED_BG,
        stroke: FLOW_TOKENS.FREEED_STROKE,
        strokeDasharray: '5,4',
        stateLabel: '释放'
      }
    default:
      return { fill: FLOW_TOKENS.WAIT, stroke: FLOW_TOKENS.WAIT, stateLabel: '未知' }
  }
}

/**
 * 实例流程图 → LogicFlow GraphData
 * 采用 BFS 分层拓扑自动布局（起点优先 actType=0 否则入度为 0，防环重入死循环，忽略悬空连线）
 */
export function instFlowToGraphData(data?: InstFlowData | null): LfGraphData {
  if (!data?.flowInfo) return { nodes: [], edges: [] }

  const acts = ensureArray<InstActInfo>(data.flowInfo.actInfos)
  const moves = ensureArray<InstMoveInfo>(data.flowInfo.moveInfos)
  if (acts.length === 0) return { nodes: [], edges: [] }

  // 1. 构建邻接表与入度统计
  const outMap = new Map<string, string[]>()
  const inDeg = new Map<string, number>()
  for (const a of acts) {
    outMap.set(String(a.actId), [])
    inDeg.set(String(a.actId), 0)
  }
  for (const m of moves) {
    const from = String(m.fromActId)
    const to = String(m.toActId)
    if (!outMap.has(from) || !outMap.has(to)) continue // 过滤悬空连线
    outMap.get(from)!.push(to)
    inDeg.set(to, (inDeg.get(to) ?? 0) + 1)
  }

  // 2. 查找起点：优先 actType=0 开始节点，否则首个入度为 0 节点，兜底第一个
  const startAct =
    acts.find((a) => String(a.actType) === ActType.START) ??
    acts.find((a) => (inDeg.get(String(a.actId)) ?? 0) === 0) ??
    acts[0]

  // 3. BFS 分层拓扑编号（同层同列，已访问节点不重复压栈，彻底防止环路死循环）
  const depth = new Map<string, number>()
  const queue: string[] = [String(startAct.actId)]
  depth.set(String(startAct.actId), 0)
  while (queue.length > 0) {
    const cur = queue.shift()!
    const d = depth.get(cur)!
    for (const next of outMap.get(cur) ?? []) {
      if (!depth.has(next)) {
        depth.set(next, d + 1)
        queue.push(next)
      }
    }
  }

  // 不可达散落孤立节点兜底置于第 0 层
  for (const a of acts) {
    const id = String(a.actId)
    if (!depth.has(id)) depth.set(id, 0)
  }

  // 4. 按层分组并纵向排布
  const byLayer = new Map<number, InstActInfo[]>()
  for (const a of acts) {
    const d = depth.get(String(a.actId))!
    if (!byLayer.has(d)) byLayer.set(d, [])
    byLayer.get(d)!.push(a)
  }
  const layerIndexes = [...byLayer.keys()].sort((x, y) => x - y)

  const nodes: LfNode[] = []
  for (const d of layerIndexes) {
    const list = byLayer.get(d)!
    const totalH = (list.length - 1) * FLOW_LAYOUT.rowGap
    list.forEach((a, i) => {
      const style = actStateStyle(a.actState)
      const id = String(a.actId)
      const x = FLOW_LAYOUT.originX + d * FLOW_LAYOUT.colGap
      const y = FLOW_LAYOUT.originY + i * FLOW_LAYOUT.rowGap - totalH / 2
      const lfType = actTypeToLfType(a.actType)
      const props: Record<string, unknown> = {
        actType: String(a.actType),
        actState: a.actState,
        stateLabel: style.stateLabel,
        fill: style.fill,
        stroke: style.stroke,
        backNum: a.backNum ?? 0,
        compensate: a.compensate ?? 0,
        rawAct: a
      }

      if (style.strokeDasharray) {
        props.strokeDasharray = style.strokeDasharray
      }

      // compensate=1 叠加红色虚线边框（flow-instshow.js:880-882）
      if (a.compensate === 1) {
        props.strokeDasharray = '5,4'
        props.stroke = FLOW_TOKENS.FREEED_STROKE
      }

      nodes.push({
        id,
        type: lfType,
        x,
        y,
        text: { value: a.actName },
        properties: nodeProperties(lfType, props)
      })
    })
  }

  // 5. 组装有效连线（LogicFlow 2.x 须显式携带边 type，否则视图层跳过渲染）
  const edges: LfEdge[] = moves
    .filter((m) => outMap.has(String(m.fromActId)) && outMap.has(String(m.toActId)))
    .map((m) => ({
      id: String(m.moveId),
      type: 'polyline',
      sourceNodeId: String(m.fromActId),
      targetNodeId: String(m.toActId),
      properties: {}
    }))

  return { nodes, edges }
}

/**
 * 模板流程图 → LogicFlow GraphData
 * 解析 nodeDataArray 与 linkDataArray JSON 字符串
 */
export function modFlowToGraphData(data?: ModFlowData | null): LfGraphData {
  if (!data) return { nodes: [], edges: [] }

  let nodes: ModFlowNode[] = []
  let links: ModFlowLink[] = []
  try {
    nodes = JSON.parse(data.nodeDataArray || '[]') as ModFlowNode[]
    links = JSON.parse(data.linkDataArray || '[]') as ModFlowLink[]
  } catch {
    return { nodes: [], edges: [] }
  }

  const lfNodes: LfNode[] = nodes.map((n) => {
    const loc = String(n.loc ?? '0 0')
      .split(/\s+/)
      .map(Number)
    const stepType = String(n.stepType)
    const lfType: 'circle' | 'diamond' | 'rect' =
      stepType === ActType.START || stepType === ActType.END
        ? 'circle'
        : stepType === ActType.BRANCH || stepType === ActType.MERGE
          ? 'diamond'
          : 'rect'

    let fill: string = FLOW_TOKENS.MOD_DEFAULT
    const rawFill = n.fill
    if (stepType === ActType.START) {
      fill = FLOW_TOKENS.MOD_START
    } else if (stepType === ActType.END) {
      fill = FLOW_TOKENS.MOD_END
    } else if (stepType === ActType.BRANCH || stepType === ActType.MERGE) {
      fill = FLOW_TOKENS.MOD_BRANCH
    } else if (n.fill) {
      fill = n.fill
    }

    return {
      id: String(n.key),
      type: lfType,
      x: Number.isFinite(loc[0]) ? loc[0] : 0,
      y: Number.isFinite(loc[1]) ? loc[1] : 0,
      text: { value: n.text ?? '' },
      properties: nodeProperties(lfType, {
        stepType,
        tacheId: n.tacheId ?? '',
        fill,
        rawFill,
        figure: n.figure ?? '',
        remark: n.remark ?? ''
      })
    }
  })

  const lfEdges: LfEdge[] = links.map((l) => ({
    id: String(l.lineId),
    type: 'polyline',
    sourceNodeId: String(l.from),
    targetNodeId: String(l.to),
    text: l.text ?? '',
    properties: {}
  }))

  return { nodes: lfNodes, edges: lfEdges }
}

/**
 * LogicFlow GraphData → 旧版模板保存载荷（POST /process/mod/saveDetail 入参）
 * 严格保留 class, modelData, modId, nodeDataArray, linkDataArray 五大 JSON 字符串字段
 */
export function graphDataToModSavePayload(graphData: LfGraphData, modId: string): ModSavePayload {
  const nodeDataArray: ModFlowNode[] = graphData.nodes.map((n) => {
    const stepType = String(n.properties?.stepType ?? lfTypeToStepType(n.type))
    const node: ModFlowNode = {
      key: String(n.id),
      stepType,
      text: n.text?.value ?? '',
      loc: `${n.x} ${n.y}`
    }

    const tacheId = n.properties?.tacheId
    if (tacheId) {
      node.tacheId = String(tacheId)
    }

    if (stepType === ActType.START || stepType === ActType.END) {
      node.figure = 'Circle'
      node.fill = resolveModNodeFill(stepType, n.properties)
    } else if (stepType === ActType.BRANCH || stepType === ActType.MERGE) {
      node.figure = 'Diamond'
      node.fill = resolveModNodeFill(stepType, n.properties)
    }

    return node
  })

  const linkDataArray: ModFlowLink[] = graphData.edges.map((e) => ({
    lineId: String(e.id),
    from: String(e.sourceNodeId),
    to: String(e.targetNodeId)
  }))

  return {
    class: JSON.stringify('go.GraphLinksModel'),
    modelData: JSON.stringify({ position: '-5 -5' }),
    modId: String(modId),
    nodeDataArray: JSON.stringify(nodeDataArray),
    linkDataArray: JSON.stringify(linkDataArray)
  }
}

function resolveModNodeFill(stepType: string, properties?: Record<string, unknown>): string {
  if (typeof properties?.rawFill === 'string' && properties.rawFill) {
    return properties.rawFill
  }

  const tokenName =
    stepType === ActType.START
      ? '--flow-mod-start'
      : stepType === ActType.END
        ? '--flow-mod-end'
        : '--flow-mod-branch'

  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    const val = getComputedStyle(document.documentElement).getPropertyValue(tokenName).trim()
    if (val) return val
  }
  return `var(${tokenName})`
}

function lfTypeToStepType(type: string): string {
  if (type === 'circle') return ActType.START
  if (type === 'diamond') return ActType.BRANCH
  return ActType.TASK
}
