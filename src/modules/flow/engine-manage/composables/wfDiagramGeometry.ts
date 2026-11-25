/**
 * 流程图设计器与查看器共享的 SVG 几何计算与节点样式令牌纯函数
 */

import type { ModFlowNode } from '@/api/flow/engineManage'
import {
  formatNodeLoc,
  getNodeFigure,
  normalizeStepType,
  parseNodeLoc,
  WfStepType
} from './wfDiagramPure'

/** 工作环节节点矩形尺寸 */
export const NODE_RECT_WIDTH = 150
export const NODE_RECT_HEIGHT = 40
/** 开始/结束节点圆半径 */
export const NODE_CIRCLE_RADIUS = 26
/** 分支/聚合节点菱形半宽半高 */
export const NODE_DIAMOND_RX = 30
export const NODE_DIAMOND_RY = 30
/** 画布逻辑尺寸（SVG 用户单位与 CSS 像素 1:1，容器溢出滚动） */
export const DIAGRAM_CANVAS_WIDTH = 1200
export const DIAGRAM_CANVAS_HEIGHT = 560

/** 二维坐标点 */
export type DiagramPoint = { x: number; y: number }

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
  // 默认矩形（工作环节节点）
  const scale = Math.min(NODE_RECT_WIDTH / 2 / Math.abs(dx), NODE_RECT_HEIGHT / 2 / Math.abs(dy))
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
  const length = Math.hypot(x1 - x2, y1 - y2) || 1
  const ux = (x1 - x2) / length
  const uy = (y1 - y2) / length
  const baseX = round1(x2 + ux * ARROW_SIZE)
  const baseY = round1(y2 + uy * ARROW_SIZE)
  const offsetX = round1(uy * (ARROW_SIZE / 2))
  const offsetY = round1(ux * (ARROW_SIZE / 2))
  return {
    x1: round1(x1),
    y1: round1(y1),
    x2: round1(x2 + ux * ARROW_SIZE),
    y2: round1(y2 + uy * ARROW_SIZE),
    arrow: `M${round1(x2)},${round1(y2)} L${baseX - offsetX},${baseY + offsetY} L${baseX + offsetX},${baseY - offsetY} Z`
  }
}

/** 节点图形路径（菱形与圆角矩形统一为 path；圆形仍用 circle 元素） */
export function getNodeShapePath(stepType: unknown): string {
  if (getNodeFigure(stepType) === 'Diamond') {
    return `M0,${-NODE_DIAMOND_RY} L${NODE_DIAMOND_RX},0 L0,${NODE_DIAMOND_RY} L${-NODE_DIAMOND_RX},0 Z`
  }
  const w = NODE_RECT_WIDTH / 2
  const h = NODE_RECT_HEIGHT / 2
  const r = 6
  const innerW = NODE_RECT_WIDTH - 2 * r
  const innerH = NODE_RECT_HEIGHT - 2 * r
  return `M${-w + r},${-h} h${innerW} a${r},${r} 0 0 1 ${r},${r} v${innerH} a${r},${r} 0 0 1 ${-r},${r} h${-innerW} a${r},${r} 0 0 1 ${-r},${-r} v${-innerH} a${r},${r} 0 0 1 ${r},${-r} Z`
}

/** 计算连线文本锚点（起止端点中点） */
export function getLinkTextPoint(fromNode: ModFlowNode, toNode: ModFlowNode): DiagramPoint {
  const { x1, y1, x2, y2 } = getLinkEndpoints(fromNode, toNode)
  return { x: (x1 + x2) / 2, y: (y1 + y2) / 2 - 4 }
}
