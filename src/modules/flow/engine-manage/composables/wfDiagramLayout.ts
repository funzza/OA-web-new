/**
 * 流程图画布视口边界计算、缩放夹紧与非破坏性横向拓扑一键整理布局纯函数（D28 / P0-4）
 * 约束：
 * - 纯函数零副作用，绝不在加载时自动改动存量库 loc 坐标；
 * - 仅在用户主动触发「一键整理布局」时返回新坐标映射，且仅当用户点击保存后才落库。
 */

import type { ModFlowLink, ModFlowNode } from '@/api/flow/engineManage'
import { formatNodeLoc, getNodeFigure, normalizeStepType, WfStepType } from './wfDiagramPure'
import {
  DIAGRAM_CANVAS_HEIGHT,
  DIAGRAM_CANVAS_WIDTH,
  getNodeCenter,
  getNodeHalfSize
} from './wfDiagramGeometry'

export const DIAGRAM_ZOOM_MIN = 0.5
export const DIAGRAM_ZOOM_MAX = 1.6
export const DIAGRAM_ZOOM_STEP = 0.1

/** 横向拓扑重排安全间距参数 */
const LAYOUT_START_X = 80
const LAYOUT_COL_GAP = 76
const LAYOUT_ROW_STEP = 112
const LAYOUT_MIN_TOP_Y = 72
const CANVAS_PAD_X = 64
const CANVAS_PAD_Y = 64

export interface DiagramViewportBounds {
  minX: number
  minY: number
  width: number
  height: number
  contentCenterX: number
  contentCenterY: number
}

/** 将画布缩放比夹紧至合法区间并保留两位小数 */
export function clampDiagramZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) return 1
  const clamped = Math.max(DIAGRAM_ZOOM_MIN, Math.min(DIAGRAM_ZOOM_MAX, zoom))
  return Math.round(clamped * 100) / 100
}

/**
 * 计算自适应画布视口边界（兼容负坐标与超出 1200×560 的超宽模板，常规范围保持 0 0 1200 560）
 */
export function computeDiagramBounds(nodes: ModFlowNode[]): DiagramViewportBounds {
  if (nodes.length === 0) {
    return {
      minX: 0,
      minY: 0,
      width: DIAGRAM_CANVAS_WIDTH,
      height: DIAGRAM_CANVAS_HEIGHT,
      contentCenterX: DIAGRAM_CANVAS_WIDTH / 2,
      contentCenterY: DIAGRAM_CANVAS_HEIGHT / 2
    }
  }

  let contentMinX = Infinity
  let contentMaxX = -Infinity
  let contentMinY = Infinity
  let contentMaxY = -Infinity

  for (const node of nodes) {
    const center = getNodeCenter(node)
    const { rx, ry } = getNodeHalfSize(node)
    const labelExtraBottom = getNodeFigure(node.stepType) === 'Diamond' ? 24 : 0
    contentMinX = Math.min(contentMinX, center.x - rx)
    contentMaxX = Math.max(contentMaxX, center.x + rx)
    contentMinY = Math.min(contentMinY, center.y - ry)
    contentMaxY = Math.max(contentMaxY, center.y + ry + labelExtraBottom)
  }

  const minX = Math.min(0, Math.floor(contentMinX - CANVAS_PAD_X))
  const minY = Math.min(0, Math.floor(contentMinY - CANVAS_PAD_Y))
  const maxX = Math.max(minX + DIAGRAM_CANVAS_WIDTH, Math.ceil(contentMaxX + CANVAS_PAD_X))
  const maxY = Math.max(minY + DIAGRAM_CANVAS_HEIGHT, Math.ceil(contentMaxY + CANVAS_PAD_Y))

  return {
    minX,
    minY,
    width: maxX - minX,
    height: maxY - minY,
    contentCenterX: (contentMinX + contentMaxX) / 2,
    contentCenterY: (contentMinY + contentMaxY) / 2
  }
}

/**
 * 非破坏性横向拓扑层次布局算法：
 * 按「开始 → 中间审批/分支/聚合 → 结束」从左至右分层，
 * 结合每个节点自适应宽度与安全水平/垂直间距计算无叠压新坐标（key -> "x y"）。
 */
export function computeAutoLayoutLocs(
  nodes: ModFlowNode[],
  links: ModFlowLink[]
): Map<string, string> {
  const result = new Map<string, string>()
  if (nodes.length === 0) return result

  const nodeMap = new Map<string, ModFlowNode>()
  const indexMap = new Map<string, number>()
  nodes.forEach((node, idx) => {
    const key = String(node.key)
    nodeMap.set(key, node)
    indexMap.set(key, idx)
  })

  const outMap = new Map<string, string[]>()
  const inMap = new Map<string, string[]>()
  for (const key of nodeMap.keys()) {
    outMap.set(key, [])
    inMap.set(key, [])
  }

  for (const link of links) {
    const from = String(link.from ?? '')
    const to = String(link.to ?? '')
    if (!from || !to || from === to) continue
    if (!nodeMap.has(from) || !nodeMap.has(to)) continue
    const outs = outMap.get(from)
    const ins = inMap.get(to)
    if (outs && !outs.includes(to)) outs.push(to)
    if (ins && !ins.includes(from)) ins.push(from)
  }

  // 起点优先开始节点，其次所有零入度节点，若全环则取首节点
  const startKeys = nodes
    .filter((node) => normalizeStepType(node.stepType) === WfStepType.START)
    .map((node) => String(node.key))
  const zeroInKeys = nodes
    .map((node) => String(node.key))
    .filter((key) => (inMap.get(key)?.length ?? 0) === 0 && !startKeys.includes(key))
  const roots =
    startKeys.length > 0
      ? [...startKeys, ...zeroInKeys]
      : zeroInKeys.length > 0
        ? zeroInKeys
        : [String(nodes[0].key)]

  // 通过 DFS 识别并跳过回边，构建无环前向边集用于最长路径分层
  const color = new Map<string, 0 | 1 | 2>()
  const dagOut = new Map<string, string[]>()
  for (const key of nodeMap.keys()) {
    color.set(key, 0)
    dagOut.set(key, [])
  }

  function dfsBuildDag(u: string) {
    color.set(u, 1)
    for (const v of outMap.get(u) ?? []) {
      const state = color.get(v) ?? 0
      if (state === 1) continue // 跳过回边防止成环死循环
      dagOut.get(u)?.push(v)
      if (state === 0) {
        dfsBuildDag(v)
      }
    }
    color.set(u, 2)
  }

  for (const root of roots) {
    if (color.get(root) === 0) dfsBuildDag(root)
  }
  for (const key of nodeMap.keys()) {
    if (color.get(key) === 0) dfsBuildDag(key)
  }

  // 基于无环前向边计算每节点的最长路径层级
  const layerMap = new Map<string, number>()
  const visited = new Set<string>()
  for (const root of roots) {
    layerMap.set(root, 0)
    visited.add(root)
  }

  const queue: string[] = [...roots]
  while (queue.length > 0) {
    const u = queue.shift() as string
    const curLayer = layerMap.get(u) ?? 0
    for (const v of dagOut.get(u) ?? []) {
      const nextLayer = curLayer + 1
      if ((layerMap.get(v) ?? -1) < nextLayer) {
        layerMap.set(v, nextLayer)
        visited.add(v)
        queue.push(v)
      }
    }
  }

  // 孤立或未触达节点顺排至最末层
  let maxLayer = 0
  for (const lv of layerMap.values()) {
    if (lv > maxLayer) maxLayer = lv
  }
  for (const node of nodes) {
    const key = String(node.key)
    if (!visited.has(key)) {
      maxLayer += 1
      layerMap.set(key, maxLayer)
    }
  }

  // 结束节点（无出边）固定归置最右侧层
  const endNodes = nodes.filter(
    (node) =>
      normalizeStepType(node.stepType) === WfStepType.END &&
      (dagOut.get(String(node.key))?.length ?? 0) === 0
  )
  if (endNodes.length > 0) {
    let maxNonEndLayer = 0
    for (const [key, lv] of layerMap.entries()) {
      if (normalizeStepType(nodeMap.get(key)?.stepType) !== WfStepType.END && lv > maxNonEndLayer) {
        maxNonEndLayer = lv
      }
    }
    for (const endNode of endNodes) {
      const key = String(endNode.key)
      const current = layerMap.get(key) ?? 0
      if (current <= maxNonEndLayer && nodes.length > endNodes.length) {
        layerMap.set(key, maxNonEndLayer + 1)
      }
    }
  }

  // 按层归组，层内依原始 Y（或前驱 Y）排序以减少交叉
  const columns = new Map<number, ModFlowNode[]>()
  for (const node of nodes) {
    const lv = layerMap.get(String(node.key)) ?? 0
    const bucket = columns.get(lv) ?? []
    bucket.push(node)
    columns.set(lv, bucket)
  }

  const sortedLayers = Array.from(columns.keys()).sort((a, b) => a - b)
  const placedY = new Map<string, number>()

  // 预计算每层最大宽度与列中心 X 坐标
  const colCenterX = new Map<number, number>()
  let cursorX = LAYOUT_START_X
  for (const lv of sortedLayers) {
    const bucket = columns.get(lv) ?? []
    let maxWidth = 0
    for (const node of bucket) {
      const width = getNodeHalfSize(node).rx * 2
      if (width > maxWidth) maxWidth = width
    }
    const centerX = cursorX + maxWidth / 2
    colCenterX.set(lv, centerX)
    cursorX += maxWidth + LAYOUT_COL_GAP
  }

  for (const lv of sortedLayers) {
    const bucket = columns.get(lv) ?? []
    bucket.sort((a, b) => {
      const score = (node: ModFlowNode): number => {
        const preds = (inMap.get(String(node.key)) ?? []).filter((pk) => placedY.has(pk))
        if (preds.length > 0) {
          const sum = preds.reduce((acc, pk) => acc + (placedY.get(pk) ?? 0), 0)
          return sum / preds.length
        }
        return getNodeCenter(node).y
      }
      const diff = score(a) - score(b)
      if (diff !== 0) return diff
      return (indexMap.get(String(a.key)) ?? 0) - (indexMap.get(String(b.key)) ?? 0)
    })

    const count = bucket.length
    const totalSpan = (count - 1) * LAYOUT_ROW_STEP
    const startY = Math.max(LAYOUT_MIN_TOP_Y, Math.round((DIAGRAM_CANVAS_HEIGHT - totalSpan) / 2))
    const x = colCenterX.get(lv) ?? LAYOUT_START_X

    bucket.forEach((node, rowIdx) => {
      const y = startY + rowIdx * LAYOUT_ROW_STEP
      const key = String(node.key)
      placedY.set(key, y)
      result.set(key, formatNodeLoc(x, y))
    })
  }

  return result
}
