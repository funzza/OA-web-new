/**
 * 流程图设计器与查看器共享的 SVG 几何计算与节点样式令牌纯函数
 * D28 / P0-4：工作环节节点宽度改为按节点文本字数自适应（clamp 84~160px），
 * 无缝兼容旧 GoJS 存量紧凑 loc 坐标，避免节点贴死叠压与连线箭头被吞没。
 */

import type { ModFlowNode } from '@/api/flow/engineManage'
import {
  formatNodeLoc,
  getNodeFigure,
  normalizeStepType,
  parseNodeLoc,
  WfStepType
} from './wfDiagramPure'

/** 工作环节节点矩形自适应尺寸边界与高度 */
export const NODE_RECT_MIN_WIDTH = 84
export const NODE_RECT_MAX_WIDTH = 160
/** 默认矩形参考宽（向后兼容旧常量导出，实际渲染与连线裁剪一律走 getNodeRectWidth） */
export const NODE_RECT_WIDTH = 120
export const NODE_RECT_HEIGHT = 40
/** 开始/结束节点圆半径 */
export const NODE_CIRCLE_RADIUS = 26
/** 分支/聚合节点菱形半宽半高 */
export const NODE_DIAMOND_RX = 30
export const NODE_DIAMOND_RY = 30
/** 画布基础逻辑尺寸（SVG 用户单位与 CSS 像素 1:1，容器溢出滚动） */
export const DIAGRAM_CANVAS_WIDTH = 1200
export const DIAGRAM_CANVAS_HEIGHT = 560

/** 单字符估算宽度（12px 中文约 13px，英文/数字按 0.6 倍折算）与水平内边距 */
const CHAR_ESTIMATE_PX = 13
const RECT_HORIZONTAL_PAD = 24
const MAX_RECT_TEXT_WEIGHT = (NODE_RECT_MAX_WIDTH - RECT_HORIZONTAL_PAD) / CHAR_ESTIMATE_PX

/** 二维坐标点 */
export type DiagramPoint = { x: number; y: number }

/** 节点半宽/半高 */
export type DiagramHalfSize = { rx: number; ry: number }

/** 计算文本视觉等效长度（全角/汉字计 1，半角 ASCII 计 0.6） */
function measureWeightedTextLength(text: string): number {
  let weight = 0
  for (const ch of text) {
    weight += ch.charCodeAt(0) > 127 ? 1 : 0.6
  }
  return weight
}

/**
 * 按节点文本字数自适应计算工作环节矩形宽度（84px ~ 160px）
 * 兼容旧 GoJS 存量 100~148px 紧凑中心距，短文本（如“出纳”）收窄至 84px 保留清晰连线与箭头。
 */
export function getNodeRectWidth(text?: unknown): number {
  const raw = String(text ?? '').trim()
  if (!raw) return NODE_RECT_MIN_WIDTH
  const estimated = Math.round(
    measureWeightedTextLength(raw) * CHAR_ESTIMATE_PX + RECT_HORIZONTAL_PAD
  )
  return Math.max(NODE_RECT_MIN_WIDTH, Math.min(NODE_RECT_MAX_WIDTH, estimated))
}

/** 超长工作节点文本在最大宽度 160px 内优雅截断，避免溢出矩形边框（完整文本由 SVG title 承接） */
export function formatNodeDisplayText(text: unknown, stepType?: unknown): string {
  const raw = String(text ?? '')
  const figure = getNodeFigure(stepType)
  if (figure === 'Circle' || figure === 'Diamond') return raw
  if (measureWeightedTextLength(raw) <= MAX_RECT_TEXT_WEIGHT) return raw

  const limit = MAX_RECT_TEXT_WEIGHT - 1
  let weight = 0
  let result = ''
  for (const ch of raw) {
    const chWeight = ch.charCodeAt(0) > 127 ? 1 : 0.6
    if (weight + chWeight > limit) break
    weight += chWeight
    result += ch
  }
  return `${result}…`
}

/** 取节点对应图形的半宽与半高 */
export function getNodeHalfSize(node: Pick<ModFlowNode, 'stepType' | 'text'>): DiagramHalfSize {
  const figure = getNodeFigure(node.stepType)
  if (figure === 'Circle') {
    return { rx: NODE_CIRCLE_RADIUS, ry: NODE_CIRCLE_RADIUS }
  }
  if (figure === 'Diamond') {
    return { rx: NODE_DIAMOND_RX, ry: NODE_DIAMOND_RY }
  }
  return { rx: getNodeRectWidth(node.text) / 2, ry: NODE_RECT_HEIGHT / 2 }
}

/**
 * 获取节点填充色令牌（D18：严禁硬编码色值，一律 CSS 变量）
 * 开始 --flow-mod-start / 结束 --flow-mod-end / 分支与聚合 --flow-mod-branch / 工作 --flow-node-wait
 */
export function getNodeFillVar(stepType: unknown): string {
  const value = normalizeStepType(stepType)
  if (value === WfStepType.START) return 'var(--flow-mod-start)'
  if (value === WfStepType.END) return 'var(--flow-mod-end)'
  if (value === WfStepType.BRANCH || value === WfStepType.MERGE) return 'var(--flow-mod-branch)'
  return 'var(--flow-node-wait)'
}

/** 节点文本样式（菱形文本置于图形下方，避免挤压） */
export function getNodeTextAttr(stepType: unknown): { y: number; fill: string } {
  const figure = getNodeFigure(stepType)
  if (figure === 'Diamond') return { y: NODE_DIAMOND_RY + 16, fill: 'var(--text)' }
  return { y: figure === 'Circle' ? 4 : 5, fill: 'var(--flow-node-text)' }
}

/** 各类节点的默认列坐标（确定性布局，避免随机坐标导致测试不稳定） */
const DEFAULT_LOC_COLUMN: Record<string, number> = {
  [WfStepType.START]: 60,
  [WfStepType.TASK]: 260,
  [WfStepType.BRANCH]: 460,
  [WfStepType.MERGE]: 460,
  [WfStepType.END]: 660
}

/** 计算新节点默认定位（同类型节点按 3 个一行向下排列） */
export function getDefaultNodeLoc(stepType: unknown, nodes: ModFlowNode[]): string {
  const target = normalizeStepType(stepType)
  const sameTypeCount = nodes.filter((item) => normalizeStepType(item.stepType) === target).length
  const x = DEFAULT_LOC_COLUMN[target] ?? 260
  const y = 60 + Math.floor(sameTypeCount / 3) * 110
  return formatNodeLoc(x, y)
}

/** 取节点中心坐标（loc 为 "x y" 字符串，语义为图形中心） */
export function getNodeCenter(node: ModFlowNode): DiagramPoint {
  return parseNodeLoc(node.loc)
}

/** 计算节点图形边界上朝目标点方向的交点（用于连线裁剪，避免箭头被节点遮盖） */
export function getNodeBorderPoint(node: ModFlowNode, toward: DiagramPoint): DiagramPoint {
  const center = getNodeCenter(node)
  const dx = toward.x - center.x
  const dy = toward.y - center.y
  if (dx === 0 && dy === 0) return center

  const figure = getNodeFigure(node.stepType)
  if (figure === 'Circle') {
    const length = Math.hypot(dx, dy)
    return {
      x: center.x + (dx / length) * NODE_CIRCLE_RADIUS,
      y: center.y + (dy / length) * NODE_CIRCLE_RADIUS
    }
  }
  if (figure === 'Diamond') {
    const scale = 1 / (Math.abs(dx) / NODE_DIAMOND_RX + Math.abs(dy) / NODE_DIAMOND_RY)
    return { x: center.x + dx * scale, y: center.y + dy * scale }
  }
  // 工作环节矩形：使用按节点文本自适应的宽度
  const rectWidth = getNodeRectWidth(node.text)
  const scale = Math.min(rectWidth / 2 / Math.abs(dx), NODE_RECT_HEIGHT / 2 / Math.abs(dy))
  return { x: center.x + dx * scale, y: center.y + dy * scale }
}

/** 计算连线起止端点（已按节点图形裁剪） */
export function getLinkEndpoints(
  fromNode: ModFlowNode,
  toNode: ModFlowNode
): { x1: number; y1: number; x2: number; y2: number } {
  const from = getNodeCenter(fromNode)
  const to = getNodeCenter(toNode)
  const start = getNodeBorderPoint(fromNode, to)
  const end = getNodeBorderPoint(toNode, from)
  return { x1: start.x, y1: start.y, x2: end.x, y2: end.y }
}

/** 箭头三角尺寸（用户单位） */
const ARROW_SIZE = 8

/** 数值保留 1 位小数，保证渲染属性稳定 */
function round1(value: number): number {
  return Math.round(value * 10) / 10
}

/**
 * 计算连线渲染几何：起止坐标（末端按箭头长度回缩）与箭头三角路径
 * 设计器与查看器共用，箭头以 SVG path 绘制（避免各画布重复声明 marker）。
 */
export function getLinkRenderGeometry(
  fromNode: ModFlowNode,
  toNode: ModFlowNode
): { x1: number; y1: number; x2: number; y2: number; arrow: string } {
  const { x1, y1, x2, y2 } = getLinkEndpoints(fromNode, toNode)
  const length = Math.hypot(x1 - x2, y1 - y2)
  const safeLen = length || 1
  const arrowSize = length > 0 ? Math.min(ARROW_SIZE, Math.max(4, length * 0.7)) : ARROW_SIZE
  const ux = (x1 - x2) / safeLen
  const uy = (y1 - y2) / safeLen
  const baseX = round1(x2 + ux * arrowSize)
  const baseY = round1(y2 + uy * arrowSize)
  const offsetX = round1(uy * (arrowSize / 2))
  const offsetY = round1(ux * (arrowSize / 2))
  return {
    x1: round1(x1),
    y1: round1(y1),
    x2: round1(x2 + ux * arrowSize),
    y2: round1(y2 + uy * arrowSize),
    arrow: `M${round1(x2)},${round1(y2)} L${baseX - offsetX},${baseY + offsetY} L${baseX + offsetX},${baseY - offsetY} Z`
  }
}

/** 节点图形路径（菱形与自适应宽度圆角矩形统一为 path；圆形仍用 circle 元素） */
export function getNodeShapePath(stepType: unknown, text?: unknown): string {
  if (getNodeFigure(stepType) === 'Diamond') {
    return `M0,${-NODE_DIAMOND_RY} L${NODE_DIAMOND_RX},0 L0,${NODE_DIAMOND_RY} L${-NODE_DIAMOND_RX},0 Z`
  }
  const rectWidth = getNodeRectWidth(text)
  const w = rectWidth / 2
  const h = NODE_RECT_HEIGHT / 2
  const r = 6
  const innerW = rectWidth - 2 * r
  const innerH = NODE_RECT_HEIGHT - 2 * r
  return `M${-w + r},${-h} h${innerW} a${r},${r} 0 0 1 ${r},${r} v${innerH} a${r},${r} 0 0 1 ${-r},${r} h${-innerW} a${r},${r} 0 0 1 ${-r},${-r} v${-innerH} a${r},${r} 0 0 1 ${r},${-r} Z`
}

/** 计算连线文本锚点（起止端点中点） */
export function getLinkTextPoint(fromNode: ModFlowNode, toNode: ModFlowNode): DiagramPoint {
  const { x1, y1, x2, y2 } = getLinkEndpoints(fromNode, toNode)
  return { x: (x1 + x2) / 2, y: (y1 + y2) / 2 - 4 }
}
